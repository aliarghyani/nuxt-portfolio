import { inspectPublications } from "./publishing/publication-input.mjs";
const { files, issues } = inspectPublications();
for (const issue of issues.filter((x) => x.level !== "info"))
  console.log(issue.level, issue.path, issue.code, issue.detail);
console.log(
  files.length,
  "documents;",
  ...["error", "warning", "info"].map(
    (level) => issues.filter((x) => x.level === level).length + " " + level,
  ),
);
if (issues.some((i) => i.level === "error")) process.exitCode = 1;
