import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parse } from "yaml";

export function readDocument(source) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const end = lines.indexOf("---", 1);
  if (lines[0] !== "---" || end < 1) throw Error("Missing YAML frontmatter");
  const data = parse(lines.slice(1, end).join("\n"));
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error("Expected YAML mapping");
  return { data, body: lines.slice(end + 1).join("\n") };
}

export function readCatalog(root = resolve("content")) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isSymbolicLink())
        throw Error("Content sources must be local files: " + file);
      if (entry.isDirectory()) walk(file);
      else if (
        file.endsWith(".md") &&
        !["AGENTS.md", "README.md"].includes(relative(root, file))
      ) {
        const path = relative(root, file).replaceAll("\\", "/");
        const [locale, kind] = path.split("/");
        try {
          files.push({
            path,
            locale,
            kind,
            route: "/" + path.replace(/^en\//, "").slice(0, -3),
            ...readDocument(readFileSync(file, "utf8")),
          });
        } catch (error) {
          throw Error(path + ": " + error.message);
        }
      }
    }
  }
  walk(root);
  return files;
}
