import assert from "node:assert/strict";
import puppeteer from "puppeteer";

const origins = process.argv.slice(2).map((s) => new URL(s));
assert.ok(
  origins.length === 2 && origins.every((url) => url.hostname === "127.0.0.1"),
);
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
});
const samples = [];
try {
  for (const path of [
    "/blog",
    "/blog/getting-started-with-nuxt-content",
    "/fa/blog/nuxt-content-introduction",
  ]) {
    for (let trial = 0; trial < 3; trial++) {
      for (const index of trial % 2 ? [1, 0] : [0, 1]) {
        const context = await browser.createBrowserContext();
        const page = await context.newPage();
        await page.setCacheEnabled(false);
        await page.setViewport({ width: 1280, height: 800 });
        await page.setRequestInterception(true);
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (
            /^https?:$/.test(url.protocol) &&
            url.origin !== origins[index].origin
          )
            return void r.abort();
          void r.continue();
        });
        await page.evaluateOnNewDocument(() => {
          window.__shifts = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              if (!entry.hadRecentInput) window.__shifts += entry.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        const response = await page.goto(new URL(path, origins[index]).href, {
          waitUntil: "domcontentloaded",
        });
        assert.equal(response.status(), 200);
        await page.waitForSelector(".language-select:not([disabled])");
        const ready = await page.evaluate(() => Math.round(performance.now()));
        await page.evaluate(() => document.fonts.ready);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const values = await page.evaluate(() => {
          const resources = performance.getEntriesByType("resource");
          const js = resources.filter((e) =>
            new URL(e.name).pathname.endsWith(".js"),
          );
          return {
            htmlBytes:
              performance.getEntriesByType("navigation")[0].decodedBodySize,
            jsBytes: js.reduce((n, e) => n + e.decodedBodySize, 0),
            jsRequests: js.length,
            fontRequests: resources.filter((e) =>
              /\.woff2?(?:\?|$)/i.test(e.name),
            ).length,
            imageRequests: resources.filter((e) => e.initiatorType === "img")
              .length,
            roobert: resources.some((e) => /roobert/i.test(e.name)),
            cls: window.__shifts,
          };
        });
        assert.equal(values.roobert, false);
        samples.push({
          build: ["base", "candidate"][index],
          path,
          trial,
          readyMs: ready,
          ...values,
        });
        await context.close();
      }
    }
  }
  console.log(
    JSON.stringify(
      {
        profile:
          "Desktop 1280x800, fresh context, no cache, loopback only, three alternating repetitions; ready = enabled language switcher; CLS sampled for one second after fonts",
        samples,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
