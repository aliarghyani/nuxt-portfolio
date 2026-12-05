import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, isAbsolute, relative } from "node:path";
import { tmpdir } from "node:os";
import { readCatalog } from "./catalog.mjs";
import { validateCatalog } from "./validate.mjs";

export function isRehearsalExport() {
  const root = realpathSync(".");
  const within = relative(realpathSync(tmpdir()), root);
  return Boolean(
    within &&
      !within.startsWith("..") &&
      !isAbsolute(within) &&
      basename(root).startsWith("st10b-rehearsal-") &&
      !existsSync(".git") &&
      !process.env.VERCEL &&
      !process.env.CI,
  );
}

export function inspectPublications() {
  const files = readCatalog();
  const inventory = JSON.parse(
    readFileSync(
      new URL(
        "../../docs/content/st06-content-inventory.json",
        import.meta.url,
      ),
    ),
  );
  const legacyImages = new Map(
    inventory.articles
      .filter((a) => a.coverImage)
      .map((a) => [a.source.replace(/^content\//, ""), a.coverImage]),
  );
  const issues = validateCatalog(files, {
    legacyImages,
    rehearsal: isRehearsalExport(),
  });
  return { files, issues };
}
