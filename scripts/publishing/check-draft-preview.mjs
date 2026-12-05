import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { isRehearsalExport } from "./publication-input.mjs";
import { readDocument } from "./catalog.mjs";
import { stringify } from "yaml";

assert.ok(isRehearsalExport(), "Run inside the disposable rehearsal export");
const base = new URL(process.argv[2] ?? "http://127.0.0.1:3147");
assert.equal(base.hostname, "127.0.0.1");
const file = "content/en/blog/rehearsal-flow.md";
const original = readFileSync(file);
const { data } = readDocument(original.toString());
assert.equal(data.author, "Editorial rehearsal");
const canary = "ST10B-HOT-DRAFT-BODY";
async function observe(visible) {
  const end = Date.now() + 240000;
  let last = "";
  while (Date.now() < end) {
    try {
      const page = await fetch(new URL("/blog/rehearsal-flow", base), {
        signal: AbortSignal.timeout(25000),
      });
      const html = await page.text();
      assert.ok(!html.includes(canary), "draft body entered preview HTML");
      const dump = await fetch(
        new URL("/__nuxt_content/blog/sql_dump.txt", base),
        { signal: AbortSignal.timeout(25000) },
      );
      const sql = gunzipSync(
        Buffer.from(await dump.text(), "base64"),
      ).toString();
      assert.ok(!sql.includes(canary), "draft body entered preview database");
      last = JSON.stringify({
        status: page.status,
        documentInDump: sql.includes(data.title),
      });
      if (
        page.status === (visible ? 200 : 404) &&
        sql.includes(data.title) === visible &&
        (!visible || html.includes(data.title))
      )
        return last;
    } catch (e) {
      if (e.code === "ERR_ASSERTION") throw e;
      last = e.message;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw Error("Dev preview did not settle: " + last);
}
console.log("Initial", await observe(true));
try {
  writeFileSync(
    file,
    "---\n" + stringify({ ...data, draft: true }) + "---\n\n" + canary + "\n",
  );
  console.log("Withdrawn", await observe(false));
} finally {
  writeFileSync(file, original);
}
console.log("Restored synthetic source", await observe(true));
