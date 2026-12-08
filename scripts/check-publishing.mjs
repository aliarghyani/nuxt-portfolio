import assert from "node:assert/strict";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import puppeteer from "puppeteer";
import { readCatalog } from "./publishing/catalog.mjs";
import { analyzeBody } from "./publishing/validate.mjs";
import {
  projectAnchor,
  publicationProjects,
} from "../shared/publishing/projects.mjs";
import { checkPublicationNavigation } from "./publishing/check-navigation.mjs";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3100");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
const files = readCatalog(resolve(process.argv[3] ?? ".", "content"));
const visible = files.filter((f) => !f.data.draft);
const origin = "https://aliarghyani.ir";
const get = (path) =>
  fetch(new URL(path, base), { signal: AbortSignal.timeout(60000) });
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
});
try {
  const page = await browser.newPage();
  const analytics = [];
  page.on("request", (r) => {
    if (/plausible\.io|\/stats\/(api|js)\/|\/_vercel\/insights/.test(r.url()))
      analytics.push(r.url());
  });
  const sitemap = await (await get("/sitemap.xml")).text();
  const sitemapUrls = await page.evaluate(
    (xml) =>
      [
        ...new DOMParser()
          .parseFromString(xml, "application/xml")
          .querySelectorAll("url > loc"),
      ].map((el) => el.textContent),
    sitemap,
  );
  assert.deepEqual(
    sitemapUrls.sort(),
    ["/", "/fa", "/blog", "/fa/blog", ...visible.map((f) => f.route)]
      .map((p) => origin + p)
      .sort(),
  );
  for (const locale of ["en", "fa"]) {
    const prefix = locale === "fa" ? "/fa" : "";
    const rss = await (await get(prefix + "/blog/rss.xml")).text();
    const members = await page.evaluate(
      (xml) =>
        [
          ...new DOMParser()
            .parseFromString(xml, "application/xml")
            .querySelectorAll("item > link"),
        ].map((el) => el.textContent),
      rss,
    );
    assert.deepEqual(
      members.sort(),
      visible
        .filter((f) => f.locale === locale && f.kind === "blog")
        .map((f) => origin + f.route)
        .sort(),
    );
  }
  const dump = await get("/__nuxt_content/blog/sql_dump.txt");
  assert.equal(dump.status, 200);
  const sql = gunzipSync(Buffer.from(await dump.text(), "base64")).toString();
  const query = await fetch(new URL("/__nuxt_content/blog/query", base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sql: 'SELECT "path" FROM _content_blog ORDER BY stem ASC',
    }),
  });
  assert.equal(query.status, 200, "public metadata query");
  assert.deepEqual(
    (await query.json()).map((row) => row.path).sort(),
    visible.map((f) => "/" + f.path.slice(0, -3)).sort(),
  );
  for (const locale of ["en", "fa"]) {
    const home = await (await get(locale === "en" ? "/" : "/fa")).text();
    for (const project of Object.values(publicationProjects)) {
      const links = await page.evaluate(
        (source, anchor) => {
          const doc = new DOMParser().parseFromString(source, "text/html");
          const cards = doc.querySelectorAll("#" + anchor);
          if (cards.length !== 1)
            throw Error(anchor + " card count " + cards.length);
          return [
            ...cards[0].querySelectorAll('a[href*="/case-studies/"]'),
          ].map((a) => a.getAttribute("href"));
        },
        home,
        projectAnchor(project),
      );
      assert.deepEqual(
        links,
        visible
          .filter(
            (f) =>
              f.locale === locale &&
              f.kind === "case-studies" &&
              f.data.project === project,
          )
          .map((f) => f.route),
      );
    }
  }
  for (const file of files) {
    const response = await get(file.route + "?utm_source=linkedin");
    assert.equal(response.status, file.data.draft ? 404 : 200, file.route);
    if (file.data.draft) {
      assert.ok(
        !sql.includes(file.data.title) &&
          !sql.includes(file.body.trim()) &&
          !sql.includes("/" + file.path.slice(0, -3)),
        file.route + " draft in SQL dump",
      );
      continue;
    }
    const html = await response.text();
    const observed = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      const prop = (name) =>
        doc.querySelector('meta[property="' + name + '"]')?.content;
      const link = (rel) =>
        doc.querySelector('link[rel="' + rel + '"]')?.getAttribute("href");
      const structured = [
        ...doc.querySelectorAll('script[type="application/ld+json"]'),
      ]
        .map((e) => JSON.parse(e.textContent))
        .find((x) => ["BlogPosting", "Article"].includes(x["@type"]));
      const article = doc.querySelector("article.blog-content");
      const diagrams = [...doc.querySelectorAll("[data-publication-flow]")];
      return {
        canonical: link("canonical"),
        h1: [...doc.querySelectorAll("h1")].map((n) => n.textContent.trim()),
        lang: doc.documentElement.lang,
        dir: doc.documentElement.dir,
        rss: doc
          .querySelector('link[type="application/rss+xml"]')
          ?.getAttribute("href"),
        alternates: [...doc.querySelectorAll("link[hreflang]")]
          .map((n) => n.getAttribute("href"))
          .sort(),
        social: prop("og:title"),
        description: prop("og:description"),
        image: prop("og:image"),
        twitter: doc.querySelector('meta[name="twitter:image"]')?.content,
        structured,
        steps: [...doc.querySelectorAll("figure summary")].map((el) =>
          el.textContent.trim(),
        ),
        flow: diagrams.map((figure) => ({
          mode: figure.getAttribute("data-publication-flow"),
          inside: article?.contains(figure) ?? false,
          title: figure.querySelector("figcaption")?.textContent.trim(),
          text: figure.textContent,
        })),
        body: article?.textContent.trim().length ?? 0,
      };
    }, html);
    assert.equal(observed.canonical, origin + file.route);
    assert.deepEqual(observed.h1, [file.data.title]);
    assert.ok(observed.body > 0, file.route + " SSR body");
    assert.equal(observed.lang, file.locale === "fa" ? "fa-IR" : "en-US");
    assert.equal(observed.dir, file.locale === "fa" ? "rtl" : "ltr");
    assert.equal(observed.flow.length, file.data.flow ? 1 : 0, file.route);
    assert.equal(
      observed.rss,
      origin + (file.locale === "fa" ? "/fa" : "") + "/blog/rss.xml",
    );
    const peers = visible.filter(
      (f) =>
        f === file ||
        (file.data.translationId &&
          f.data.translationId === file.data.translationId),
    );
    assert.deepEqual(
      observed.alternates,
      peers.map((f) => origin + f.route).sort(),
    );
    assert.equal(observed.social, file.data.socialTitle ?? file.data.title);
    assert.equal(
      observed.description,
      file.data.socialDescription ?? file.data.description,
    );
    const image =
      file.data.socialImage ?? file.data.image ?? "/img/portfolio-og.png";
    assert.equal(observed.image, origin + image);
    assert.equal(observed.twitter, observed.image);
    const media = await get(image);
    assert.equal(media.status, 200);
    assert.match(media.headers.get("content-type"), /^image\//);
    await media.body.cancel();
    assert.equal(
      observed.structured["@type"],
      file.kind === "blog" ? "BlogPosting" : "Article",
    );
    assert.equal(observed.structured.datePublished, file.data.date);
    assert.equal(
      observed.structured.dateModified,
      file.data.updatedAt ?? file.data.date,
    );
    if (file.data.related?.length) {
      for (const path of file.data.related.slice(0, 3))
        assert.ok(
          html.includes('href="' + path + '"'),
          "missing editorial relationship " + path,
        );
    }
    if (file.kind === "case-studies" && file.data.project) {
      const prefix = file.locale === "fa" ? "/fa" : "";
      assert.ok(
        html.includes(
          'href="' +
            (prefix || "/") +
            "#" +
            projectAnchor(file.data.project) +
            '"',
        ),
        "missing study-to-project link",
      );
    }
    if (
      file.data.author === "Editorial rehearsal" ||
      file.route.endsWith("getting-started-with-nuxt-content") ||
      file.route.endsWith("nuxt-content-introduction") ||
      file.route.endsWith("nuxt-ui-components")
    ) {
      for (const width of [390, 1280]) {
        await page.setViewport({ width, height: 840 });
        await page.emulateMediaFeatures([
          {
            name: "prefers-color-scheme",
            value: width === 390 ? "dark" : "light",
          },
          { name: "prefers-reduced-motion", value: "reduce" },
        ]);
        await page.goto(new URL(file.route, base).href, {
          waitUntil: "domcontentloaded",
        });
        await page.waitForSelector(".language-select:not([disabled])");
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          file.route + " responsive overflow " + width,
        );
      }
    }
    if (file.data.flow) {
      const contextual = analyzeBody(file).flowMarkers === 1;
      const [flow] = observed.flow;
      assert.equal(flow.mode, contextual ? "contextual" : "legacy");
      assert.equal(flow.inside, contextual);
      assert.equal(flow.title, file.data.flow.title);
      for (const step of file.data.flow.steps) {
        assert.ok(
          flow.text.includes(step.description),
          file.route + " SSR explanation",
        );
        if (contextual) {
          for (const input of step.inputs ?? [])
            assert.ok(flow.text.includes(input));
          for (const branch of step.branches ?? []) {
            assert.ok(flow.text.includes(branch.title));
            assert.ok(flow.text.includes(branch.destination));
          }
        }
      }
      assert.deepEqual(
        observed.steps,
        file.data.flow.steps.map((s) => s.title),
      );
      for (const width of [390, 1280]) {
        await page.setViewport({ width, height: 840 });
        await page.emulateMediaFeatures([
          { name: "prefers-reduced-motion", value: "reduce" },
        ]);
        await page.goto(new URL(file.route, base).href, {
          waitUntil: "domcontentloaded",
        });
        await page.waitForSelector(".language-select:not([disabled])");
        const summary = await page.waitForSelector(
          "[data-publication-flow] summary",
        );
        await summary.focus();
        await page.keyboard.press("Enter");
        assert.ok(
          await summary.evaluate(
            (el) =>
              el.parentElement.open &&
              getComputedStyle(el).outlineStyle !== "none",
          ),
        );
        await page.keyboard.press("Space");
        assert.ok(await summary.evaluate((el) => !el.parentElement.open));
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
      }
    }
  }
  for (const locale of ["", "/fa"])
    assert.equal((await get(locale + "/case-studies")).status, 404);
  await checkPublicationNavigation(page, base, visible);
  assert.deepEqual(analytics, []);
  console.log(
    "PASS",
    visible.length,
    "published SSR pages;",
    files.length - visible.length,
    "excluded drafts; exact sitemap and feeds; images, directions, dates, canonical and reciprocal alternates; visual flow pages",
    visible.filter((f) => f.data.flow).length,
  );
} finally {
  await browser.close();
}
