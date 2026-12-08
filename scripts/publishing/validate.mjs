import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { unified } from "unified";
import markdown from "remark-parse";
import mdc from "remark-mdc";
import gfm from "remark-gfm";
import Slugger from "github-slugger";
import { publicationFlowMarker } from "../../shared/publishing/flow.mjs";
import { publicationSchema } from "../../shared/publishing/model.mjs";
import {
  projectAnchor,
  publicationProjects,
} from "../../shared/publishing/projects.mjs";

const parser = unified().use(markdown).use(gfm).use(mdc);
const allowed = {
  callout: ["type", "title"],
  "blog-callout": ["type", "title"],
  alert: ["type", "title"],
  "pull-quote": ["highlight", "author"],
  [publicationFlowMarker]: [],
};
const assetPath = /^\/img\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|avif)$/i;
const homeAnchors = new Set([
  "hero",
  "mentorship",
  "skills",
  "work",
  "projects",
  "contact",
  "main-content",
  "services",
  "react-next",
  "ai-stack",
  "github-activity",
  ...Object.values(publicationProjects).map(projectAnchor),
]);
const staticDestinations = new Map([
  ["/", homeAnchors],
  ["/blog", new Set(["main-content"])],
  ["/blog/rss.xml", new Set()],
  [
    "/resume",
    new Set([
      "resume-header",
      "resume-summary",
      "resume-skills",
      "resume-work",
      "resume-education",
      "resume-languages",
    ]),
  ],
]);
const getText = (node) =>
  node.value ?? (node.children ?? []).map(getText).join("");
function visit(node, fn, parent) {
  fn(node, parent);
  node.children?.forEach((child) => visit(child, fn, node));
}

export function analyzeBody(file) {
  const issues = [],
    links = [],
    images = [];
  const issue = (_file, code, detail) =>
    issues.push({ level: "error", path: file.path, code, detail });
  const headings = new Set(),
    slugger = new Slugger();

  const ast = parser.parse(file.body);
  let flowMarkers = 0;
  const definitions = new Map();
  visit(ast, (n) => {
    if (n.type === "definition") definitions.set(n.identifier, n.url);
  });
  visit(ast, (node, parent) => {
    if (node.type === "heading") {
      const text = getText(node);
      const id = slugger
        .slug(text)
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .replace(/^(\d)/, "_$1");
      if (node.depth !== 1 || text.trim() !== file.data.title?.trim())
        headings.add(id);
    }
    if (node.type === "html" || node.name === "binding" || node.rawData)
      issue(file, "markup", node.type);
    if (node.type?.endsWith("Component") && !Object.hasOwn(allowed, node.name))
      issue(file, "component", node.name);
    if (
      node.name === publicationFlowMarker &&
      node.type?.endsWith("Component")
    ) {
      flowMarkers++;
      if (
        flowMarkers > 1 ||
        !file.data.flow ||
        parent !== ast ||
        node.type !== "containerComponent" ||
        node.children?.length
      ) {
        issue(
          file,
          "flow-placement",
          "Use one empty top-level publication-flow block with flow frontmatter.",
        );
      }
    }
    for (const attr of Object.keys(node.attributes ?? {})) {
      const valid = Object.hasOwn(allowed, node.name)
        ? allowed[node.name]
        : node.type === "link"
          ? ["rel"]
          : [];
      if (!valid.includes(attr)) issue(file, "attribute", attr);
    }
    const url = node.url ?? definitions.get(node.identifier);
    if (node.type === "image" || node.type === "imageReference") {
      images.push(url ?? "");
      if (!node.alt?.trim()) issue(file, "image-alt", url);
    } else if (["link", "linkReference", "definition"].includes(node.type)) {
      links.push({ file, url });
    }
  });
  return { issues, links, images, headings, flowMarkers };
}

export function validateCatalog(
  files,
  {
    publicDir = resolve("public"),
    rehearsal = false,
    legacyImages = new Map(),
  } = {},
) {
  const issues = [],
    groups = new Map(),
    pages = new Map(),
    links = [];
  const issue = (file, code, detail, level = "error") =>
    issues.push({ level, path: file.path, code, detail });
  const checkAsset = (file, url) => {
    if (
      !assetPath.test(url) ||
      !existsSync(resolve(publicDir, "." + url)) ||
      !statSync(resolve(publicDir, "." + url)).isFile()
    )
      issue(file, "asset", url);
  };
  for (const file of files) {
    const { path, data, body, route } = file;
    if (
      !/^(en|fa)\/(blog|case-studies)\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(
        path,
      ) ||
      path.endsWith("/index.md") ||
      path.endsWith("/rss.md")
    )
      issue(file, "route", path);
    if (
      !rehearsal &&
      (data.author === "Editorial rehearsal" ||
        /(?:^|[-/])(?:fixture|synthetic|rehearsal)(?:[-.]|$)/i.test(path))
    )
      issue(file, "fixture", path);
    if (pages.has(route)) issue(file, "duplicate-route", route);
    const schema = publicationSchema.safeParse(data);
    if (!schema.success)
      for (const problem of schema.error.issues)
        issue(file, "schema", problem.path.join(".") + " " + problem.message);
    if (data.updatedAt && data.updatedAt < data.date)
      issue(file, "date-order", data.updatedAt);
    if (
      [data.title, data.description].some(
        (value) => typeof value === "string" && /^\[.+\]$/.test(value.trim()),
      ) ||
      /^(?:todo|tbd|placeholder|your (?:post )?title)$/i.test(data.title) ||
      /^(?:todo|tbd|placeholder)$/i.test(data.description)
    )
      issue(file, "placeholder", "metadata");
    if (!body.trim()) issue(file, "empty-body", route);
    if (data.draft)
      issue(
        file,
        "draft",
        "Excluded before content database generation",
        "info",
      );
    if (!data.topic && !data.draft)
      issue(file, "topic", "Optional editorial classification", "info");
    if (typeof data.image === "string") {
      checkAsset(file, data.image);
      if (!data.imageAlt)
        issue(
          file,
          "cover-alt",
          data.image,
          legacyImages.get(path) === data.image ? "warning" : "error",
        );
    }
    if (typeof data.socialImage === "string")
      checkAsset(file, data.socialImage);
    if (data.translationId) {
      const members = groups.get(data.translationId) ?? [];
      members.push(file);
      groups.set(data.translationId, members);
    }
    if (
      file.kind === "case-studies" &&
      data.project &&
      !data.draft &&
      files.some(
        (other) =>
          other !== file &&
          other.kind === file.kind &&
          other.locale === file.locale &&
          other.data.project === data.project &&
          !other.data.draft,
      )
    )
      issue(file, "project-study", data.project);
    const analysis = analyzeBody(file);
    issues.push(...analysis.issues);
    links.push(...analysis.links);
    analysis.images.forEach((url) => checkAsset(file, url));
    pages.set(route, { file, headings: analysis.headings });
    for (const target of Array.isArray(data.related) ? data.related : [])
      links.push({ file, url: target, related: true });
  }
  for (const [id, members] of groups) {
    if (
      members.length !== 2 ||
      new Set(members.map((f) => f.locale)).size !== 2 ||
      new Set(members.map((f) => f.kind)).size !== 1
    )
      issue(members[0], "translation", id);
    if (members.some((f) => f.data.draft) && members.some((f) => !f.data.draft))
      issue(members[0], "draft-translation", id);
  }
  for (const { file, url, related } of links) {
    if (
      typeof url !== "string" ||
      /[\\\u0000-\u0020]/.test(url) ||
      url.startsWith("//")
    ) {
      issue(file, "url", url);
      continue;
    }
    let target;
    try {
      decodeURI(url);
      target = new URL(url, "https://aliarghyani.ir" + file.route);
    } catch {
      issue(file, "url", url);
      continue;
    }
    if (target.hostname === "aliarghyani.vercel.app")
      issue(file, "legacy-domain", url);
    if (!["http:", "https:", "mailto:"].includes(target.protocol)) {
      issue(file, "url", url);
      continue;
    }
    if (target.hostname !== "aliarghyani.ir") continue;
    if (target.origin !== "https://aliarghyani.ir") {
      issue(file, "url", url);
      continue;
    }
    let pathname, fragment;
    try {
      // Check percent escapes before matching. An encoded separator is not a route boundary.
      pathname = decodeURI(target.pathname).replace(/\/+$/, "") || "/";
      fragment = decodeURIComponent(target.hash.slice(1));
    } catch {
      issue(file, "url", url);
      continue;
    }
    const dest = pages.get(pathname);
    if (
      related &&
      (!dest ||
        dest.file.locale !== file.locale ||
        dest.file.route === file.route)
    )
      issue(file, "related", url);
    if (dest) {
      if (dest.file.data.draft && !file.data.draft)
        issue(file, "draft-reference", url);
      if (
        fragment &&
        fragment !== "main-content" &&
        !dest.headings.has(fragment)
      )
        issue(file, "anchor", url);
    } else {
      const anchors = staticDestinations.get(
        pathname.replace(/^\/fa(?:\/|$)/, "/"),
      );
      if (!anchors) issue(file, "internal-link", url);
      else if (fragment && !anchors.has(fragment)) issue(file, "anchor", url);
    }
  }
  return issues;
}
