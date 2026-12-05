// Run from a disposable exported copy. This command never targets a Git checkout.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { stringify } from "yaml";
import { readDocument } from "./catalog.mjs";
import {
  isRehearsalExport,
  inspectPublications,
} from "./publication-input.mjs";
assert.ok(
  isRehearsalExport(),
  "Use a fresh st10b-rehearsal-* export under your OS temporary directory",
);
const handoff = JSON.parse(
  readFileSync(new URL("./rehearsal-handoff.json", import.meta.url)),
);
assert.equal(handoff.approval, "local-rehearsal-only");
// Exercise the two later project destinations with neutral, disposable text.
for (const project of ["elara-panel", "artemis-clinics"]) {
  for (const locale of ["en", "fa"]) {
    const fa = locale === "fa";
    handoff.documents.push({
      path: `${locale}/case-studies/rehearsal-${project}-${locale}.md`,
      metadata: {
        title: (fa ? "نمونهٔ تمرینی " : "Synthetic routing example ") + project,
        description: fa
          ? "آزمون محلی پیوند کارت."
          : "Local project-card relationship check.",
        date: handoff.updateDate,
        author: "Editorial rehearsal",
        tags: ["verification"],
        project,
        translationId: "rehearsal-" + project,
      },
      body: fa
        ? "## روش\n\nنمونهٔ ساختگی برای آزمون مسیر."
        : "## Method\n\nDisposable routing example.",
    });
  }
}
handoff.documents.push({
  path: "en/case-studies/zz-rehearsal-withdrawn.md",
  metadata: {
    title: "Withdrawn routing example",
    description: "Synthetic draft for link checks.",
    date: handoff.updateDate,
    author: "Editorial rehearsal",
    tags: ["verification"],
    project: "elara-panel",
    draft: true,
  },
  body: "Excluded rehearsal study body.",
});
for (const { path, metadata, body } of handoff.documents) {
  assert.match(path, /^(en|fa)\/(blog|case-studies)\/[a-z0-9-]+\.md$/);
  const target = resolve("content", path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    "---\n" + stringify(metadata) + "---\n\n" + body + "\n",
    { flag: "wx" },
  );
}
const prior = join("content", "en", "blog", "nuxt-ui-components.md");
const original = readDocument(readFileSync(prior, "utf8"));
writeFileSync(
  prior,
  "---\n" +
    stringify({ ...original.data, updatedAt: handoff.updateDate }) +
    "---\n" +
    original.body +
    "\n\n## Rehearsal correction\n\nThe local example now describes keyboard verification.\n",
);
const { issues } = inspectPublications();
assert.deepEqual(
  issues.filter((i) => i.level === "error"),
  [],
);
console.log(
  "Validated temporary publication candidate",
  handoff.documents.length,
  "synthetic files plus one existing article update. Original route and date",
  prior,
  original.data.date,
);
