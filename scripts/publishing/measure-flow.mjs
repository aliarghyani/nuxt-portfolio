import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import puppeteer from "puppeteer";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3146");
assert.equal(origin.hostname, "127.0.0.1");
const buildDir = process.argv[3] ?? ".nuxt";
const outputDir = process.argv[4] ?? ".output";
const { default: manifest } = await import(
  pathToFileURL(resolve(buildDir, "dist/server/client.manifest.mjs")).href
);
const matches = Object.values(manifest).filter((entry) =>
  entry.src?.endsWith("/PublicationFlow.vue"),
);
assert.equal(matches.length, 1, "expected a separately built flow component");
const chunk = matches[0].file;
const bytes = await readFile(resolve(outputDir, "public/_nuxt", chunk));
const gzipped = gzipSync(bytes).length;
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
});
try {
  for (const [path, expected] of [
    ["/blog/rehearsal-method", false],
    ["/blog/rehearsal-flow", true],
  ]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setCacheEnabled(false);
    const chunkUrl = new URL("/_nuxt/" + chunk, origin).href;
    let requested = false;
    let chunkResponse;
    page.on("request", (req) => {
      if (req.url() === chunkUrl) requested = true;
    });
    page.on("response", (res) => {
      if (res.url() === chunkUrl) chunkResponse = res;
    });
    const response = await page.goto(new URL(path, origin).href, {
      waitUntil: "domcontentloaded",
    });
    assert.equal(response.status(), 200);
    await page.waitForSelector(".language-select:not([disabled])");
    if (expected) await page.waitForSelector("figure summary");
    await page.evaluate(() => document.fonts.ready);
    await new Promise((resolveWait) => setTimeout(resolveWait, 1000));
    assert.equal(requested, expected, path);
    assert.equal(Boolean(chunkResponse), expected, path);
    let encodedBodyBytes = 0;
    if (expected) {
      assert.equal(chunkResponse.status(), 200);
      assert.deepEqual(await chunkResponse.buffer(), bytes);
      encodedBodyBytes = await page.evaluate(
        (url) =>
          performance.getEntriesByName(url, "resource")[0].encodedBodySize,
        chunkUrl,
      );
      assert.ok(encodedBodyBytes > 0);
    }
    console.log(
      JSON.stringify({
        path,
        chunk,
        status: chunkResponse?.status() ?? null,
        decodedBytes: expected ? bytes.length : 0,
        encodedBodyBytes,
        gzipFileBytes: expected ? gzipped : 0,
      }),
    );
    await context.close();
  }
} finally {
  await browser.close();
}
