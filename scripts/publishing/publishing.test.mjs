import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readDocument, readCatalog } from "./catalog.mjs";
import { validateCatalog } from "./validate.mjs";
import {
  publicationProjects,
  projectAnchor,
} from "../../shared/publishing/projects.mjs";

function article(
  locale = "en",
  slug = "one",
  data = {},
  body = "## Evidence\n\nObserved result.",
) {
  return {
    locale,
    kind: "blog",
    path: locale + "/blog/" + slug + ".md",
    route: (locale === "en" ? "" : "/fa") + "/blog/" + slug,
    body,
    data: {
      author: "Rehearsal editor",
      title: "A measured change",
      description: "A worked comparison.",
      tags: ["systems"],
      date: "2026-10-12",
      ...data,
    },
  };
}
const errors = (files) =>
  validateCatalog(files)
    .filter((i) => i.level === "error")
    .map((i) => i.code);

const flow = {
  title: "Publishing flow",
  steps: [
    { title: "Sources", description: "Two localized files." },
    { title: "Output", description: "A public destination." },
  ],
};
const marker = "::publication-flow\n::";
for (const locale of ["en", "fa"]) {
  test(`contextual flow in ${locale}`, () => {
    const body = `## Context\n\n${marker}\n\n## Conclusion`;
    assert.deepEqual(errors([article(locale, "flow", { flow }, body)]), []);
  });
}
test("legacy flow and optional absence remain valid", () => {
  assert.deepEqual(
    errors([article("en", "flow", { flow }), article("en", "plain")]),
    [],
  );
  assert.deepEqual(
    errors([article("en", "example", {}, `\`\`\`md\n${marker}\n\`\`\``)]),
    [],
  );
});

for (const [label, body, data, code] of [
  ["missing flow", marker, {}, "flow-placement"],
  ["duplicate flow", `${marker}\n\n${marker}`, { flow }, "flow-placement"],
  ["nested flow", "> ::publication-flow\n> ::", { flow }, "flow-placement"],
  ["inline flow", ":publication-flow", { flow }, "flow-placement"],
  [
    "flow attribute",
    '::publication-flow{title="Unapproved"}\n::',
    { flow },
    "attribute",
  ],
  [
    "flow child",
    "::publication-flow\nReplacement text\n::",
    { flow },
    "flow-placement",
  ],
  [
    "flow YAML",
    "::publication-flow\n---\ntitle: Replacement\n---\n::",
    { flow },
    "markup",
  ],
]) {
  test(label, () =>
    assert.ok(errors([article("en", "flow", data, body)]).includes(code)),
  );
}
const en = article(),
  fa = article("fa", "two", {
    title: "یک آزمایش",
    description: "یادداشت آزمایش.",
  });
const pair = [
  article("en", "two-paths", { translationId: "linked" }),
  article("fa", "do-masir", { translationId: "linked" }),
];
const draft = article("en", "unreleased", { draft: true });
const study = {
  ...en,
  kind: "case-studies",
  path: "en/case-studies/measured.md",
  route: "/case-studies/measured",
  data: { ...en.data, project: "nuxt-portfolio" },
};
for (const [name, files] of Object.entries({
  standaloneEnglish: [en],
  standalonePersian: [fa],
  asymmetric: pair,
  caseStudy: [study],
  draft: [draft],
  update: [article("en", "one", { updatedAt: "2026-11-05" }), fa],
  localAnchor: [
    article("en", "anchor", {}, "## Evidence\n\n[Read](#evidence)"),
  ],
})) {
  test(name, () => assert.deepEqual(errors(files), []));
}
for (const [name, files, code] of [
  ["duplicate route", [en, en], "duplicate-route"],
  [
    "invalid calendar date",
    [article("en", "one", { date: "2026-02-30" })],
    "schema",
  ],
  [
    "modified before published",
    [article("en", "one", { updatedAt: "2026-09-10" })],
    "date-order",
  ],
  [
    "missing image",
    [article("en", "one", { image: "/img/missing.png", imageAlt: "Diagram" })],
    "asset",
  ],
  [
    "missing alternative text",
    [article("en", "one", { image: "/img/portfolio-og.png" })],
    "cover-alt",
  ],
  [
    "numeric heading matches renderer",
    [article("en", "one", {}, "## 2 steps\n\n[Read](#2-steps)")],
    "anchor",
  ],
  [
    "hidden repeated title",
    [
      article(
        "en",
        "one",
        {},
        "# A measured change\n\n[Read](#a-measured-change)",
      ),
    ],
    "anchor",
  ],
  [
    "GFM legacy URL",
    [article("en", "one", {}, "Read https://aliarghyani.vercel.app/articles")],
    "legacy-domain",
  ],
  [
    "broken reference",
    [article("en", "one", {}, "[More](/blog/gone)")],
    "internal-link",
  ],
  [
    "broken anchor",
    [article("en", "one", {}, "## Evidence\n\n[Read](#missing)")],
    "anchor",
  ],
  ["missing translation", [pair[0]], "translation"],
  ["duplicate locale", [pair[0], pair[0]], "translation"],
  [
    "draft translation",
    [pair[0], { ...pair[1], data: { ...pair[1].data, draft: true } }],
    "draft-translation",
  ],
  [
    "draft destination",
    [draft, article("en", "one", { related: [draft.route] })],
    "draft-reference",
  ],
  [
    "unapproved component",
    [article("en", "one", {}, "::unknown-card\nHello\n::")],
    "component",
  ],
  [
    "unexpected attribute",
    [article("en", "one", {}, "::alert{unknown=hello}\nHello\n::")],
    "attribute",
  ],
  [
    "component YAML props",
    [article("en", "one", {}, "::alert\n---\ntitle: Hello\n---\nHello\n::")],
    "markup",
  ],
  [
    "non-public metadata",
    [article("en", "one", { editorNotes: "Private" })],
    "schema",
  ],
  [
    "project reference",
    [article("en", "one", { project: "missing" })],
    "schema",
  ],
  ["fixture in release", [article("en", "rehearsal-notes")], "fixture"],
  [
    "duplicate project study",
    [
      study,
      {
        ...study,
        path: "en/case-studies/second.md",
        route: "/case-studies/second",
      },
    ],
    "project-study",
  ],
])
  test(name, () =>
    assert.ok(errors(files).includes(code), name + " must report " + code),
  );

test("YAML parser preserves multiline text and rejects duplicate keys", () => {
  assert.equal(
    readDocument("---\ntitle: |\n  First\n  Second\n---\ntext").data.title,
    "First\nSecond\n",
  );
  assert.throws(() => readDocument("---\ntitle: One\ntitle: Two\n---\ntext"));
});
test("historical public URLs and confirmed translation identities", () => {
  const files = readCatalog();
  const inv = JSON.parse(
    readFileSync(
      new URL(
        "../../docs/content/st06-content-inventory.json",
        import.meta.url,
      ),
    ),
  );
  for (const original of inv.articles.filter(
    (a) => a.publicUrl && a.state === "published",
  )) {
    assert.ok(
      files.some(
        (f) =>
          !f.data.draft && f.route === new URL(original.publicUrl).pathname,
      ),
      original.source,
    );
  }
  for (const pair of inv.translationPairs) {
    const [en, fa] = [pair.en, pair.fa].map((url) =>
      files.find((f) => f.route === new URL(url).pathname),
    );
    assert.ok(en.data.translationId);
    assert.equal(en.data.translationId, fa.data.translationId);
  }
});

for (const locale of ["en", "fa"]) {
  const prefix = locale === "en" ? "" : "/fa";
  for (const id of Object.values(publicationProjects)) {
    test(locale + " publication and project anchor " + id, () => {
      const file = article(
        locale,
        "example",
        { project: id },
        "[Card](" + (prefix || "/") + "#" + projectAnchor(id) + ")",
      );
      assert.deepEqual(errors([file]), []);
    });
  }
}

for (const [url, expected] of [
  ["/fa/?utm_source=test#project%2Delara-panel", null],
  ["https://aliarghyani.ir/#project-artemis-clinics", null],
  ["/#services", null],
  ["/fa/blog/two/?view=article#%65vidence", null],
  ["/fa/blog/rss.xml/?source=test", null],
  ["/blog/rss.xml", null],
  ["/resume/#resume-summary", null],
  ["/case-studies/measured/#evidence", null],
  ["/#project-unlisted", "anchor"],
  ["/fa/blog/two/#absent", "anchor"],
  ["/fa/blog/two#%GG", "url"],
  ["/blog/rss.xml#absent", "anchor"],
  ["/resume#absent", "anchor"],
  ["/not-a-page/", "internal-link"],
  ["/blog/unreleased/?read=1", "draft-reference"],
  ["ftp://example.org/file", "url"],
  ["http://aliarghyani.ir/blog/unreleased", "url"],
]) {
  test("destination " + url, () => {
    const found = errors([
      article("en", "source", {}, "[Read](" + url + ")"),
      fa,
      study,
      draft,
    ]);
    if (expected) assert.ok(found.includes(expected), found.join(","));
    else assert.deepEqual(found, []);
  });
}

const originalCover = "/img/blog/big-career-change.webp";
const historical = article("en", "career-change-huawei-to-frontend");
const historicalImages = new Map([[historical.path, originalCover]]);
for (const [name, source, fields, expected] of [
  [
    "original cover",
    historical,
    { image: originalCover },
    ["warning:cover-alt"],
  ],
  [
    "replaced cover",
    historical,
    { image: "/img/portfolio-og.png" },
    ["error:cover-alt"],
  ],
  [
    "described replacement",
    historical,
    { image: "/img/portfolio-og.png", imageAlt: "Portfolio identity graphic" },
    [],
  ],
  [
    "new article cover",
    en,
    { image: "/img/portfolio-og.png" },
    ["error:cover-alt"],
  ],
  [
    "unrelated historical asset",
    en,
    { image: originalCover },
    ["error:cover-alt"],
  ],
  [
    "missing file",
    historical,
    { image: "/img/missing.png", imageAlt: "Example diagram" },
    ["error:asset"],
  ],
  ["no cover", historical, {}, []],
]) {
  test(name, () => {
    const issues = validateCatalog(
      [{ ...source, data: { ...source.data, ...fields } }],
      { legacyImages: historicalImages },
    );
    assert.deepEqual(
      issues
        .filter((i) => i.level !== "info")
        .map((i) => i.level + ":" + i.code),
      expected,
    );
  });
}
