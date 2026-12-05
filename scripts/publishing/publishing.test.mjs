import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readDocument, readCatalog } from "./catalog.mjs";
import { validateCatalog } from "./validate.mjs";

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
