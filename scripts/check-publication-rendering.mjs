import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer";
import { readCatalog } from "./publishing/catalog.mjs";
import {
  assertCopyLayout,
  inspectCopyLayout,
} from "./publishing/code-copy-layout.mjs";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3100");
assert.ok(base.protocol === "http:" && base.hostname === "127.0.0.1");
const output = process.env.PUBLICATION_QA_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const fixture = "/fa/blog/qa-code-rendering";
const enCase = "/case-studies/nuxt-portfolio";
const faCase = "/fa/case-studies/nuxt-portfolio";
const enCode = "/blog/getting-started-with-nuxt-content";
const faCode = "/fa/blog/tailwind-rtl-tips";
const article = "article.blog-content";
const mounted = ".language-select:not([disabled])";
const files = readCatalog().filter(({ data }) => data.draft !== true);
const inventory = new Map(files.map((file) => [file.route, file.locale]));
for (const path of [enCase, faCase, enCode, faCode]) {
  assert.ok(inventory.has(path), `Missing inventory route ${path}`);
}
if (process.argv.includes("--fixture")) assert.ok(inventory.has(fixture));
else
  assert.ok(
    !inventory.has(fixture),
    "Remove the local fixture before release checks",
  );

const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
  args: ["--disable-extensions", "--no-proxy-server"],
});
const results = [];
const external = new Set();
const blockInParagraph =
  /<(?:div|pre|section|article|ul|ol|table|blockquote|h[1-6])(?:\s|>)/i;

async function open(page, path, javascript = true) {
  await page.setJavaScriptEnabled(javascript);
  const response = await page.goto(new URL(path, base).href, {
    waitUntil: "load",
  });
  assert.equal(response.status(), 200, path);
  await page.waitForSelector(article);
  if (javascript) await page.waitForSelector(mounted);
  return response;
}

function rawArticle(html) {
  const body = html.match(
    /<article\b[^>]*\bclass="blog-content[^>]*>[\s\S]*?<\/article>/i,
  )?.[0];
  assert.ok(body, "Missing server-rendered publication article");
  const paragraphs = [...body.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)];
  assert.ok(paragraphs.length, "Missing server-rendered paragraphs");
  for (const [paragraph] of paragraphs) {
    assert.ok(
      !blockInParagraph.test(paragraph),
      `Invalid block inside SSR paragraph: ${paragraph.slice(0, 245)}`,
    );
  }
  const fences = [...body.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi)];
  for (const [, children] of fences) {
    assert.match(
      children.replace(/<!--[\s\S]*?-->/g, "").trim(),
      /^<code\b[^>]*>[\s\S]*<\/code>$/i,
    );
  }
  return {
    inlineCount: (body.match(/<code\b/gi) ?? []).length - fences.length,
    fences: fences.length,
  };
}

async function snapshot(page) {
  return page.$eval(article, (el) => ({
    dir: el.dir,
    text: el.textContent.replace(/\s+/g, " ").trim(),
    inline: Array.from(el.querySelectorAll("code:not(pre code)"), (code) => ({
      text: code.textContent,
      paragraph: code.closest("p")?.textContent ?? null,
      direction: getComputedStyle(code).direction,
      bidi: getComputedStyle(code).unicodeBidi,
    })),
    blocks: Array.from(el.querySelectorAll("pre"), (pre) => ({
      text: pre.querySelector(":scope > code")?.textContent ?? null,
      language:
        Array.from(pre.classList).find((name) =>
          name.startsWith("language-"),
        ) ?? null,
      highlights: Array.from(
        pre.querySelectorAll(".line.highlight"),
        (line) => line.textContent,
      ),
      dir: getComputedStyle(pre).direction,
      overflow: getComputedStyle(pre).overflowX,
    })),
    badParagraphs: el.querySelectorAll(
      "p :is(div, pre, section, article, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6)",
    ).length,
    documentOverflows:
      document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
}

async function verifyCopy(page, testFailure, row) {
  const pre = await page.waitForSelector(`${article} pre:has(> code)`);
  const button = await pre.evaluateHandle((el) =>
    el.parentElement.querySelector("button"),
  );
  assert.ok(button.asElement(), "Fenced code needs a copy button");
  assert.match(
    await button.evaluate((el) => el.getAttribute("aria-label")),
    /copy|کپی/i,
  );
  const expected = await pre.$eval("code", (el) => el.textContent.trimEnd());
  const idleShadow =
    row && (await button.evaluate((el) => getComputedStyle(el).boxShadow));
  for (let tab = 0; tab < 120; tab++) {
    if (await button.evaluate((el) => document.activeElement === el)) break;
    await page.keyboard.press("Tab");
  }
  const initialIcon = await button.evaluate(
    (el) => el.firstElementChild?.className,
  );
  await page.waitForFunction(
    (el) =>
      document.activeElement === el && getComputedStyle(el).opacity === "1",
    {},
    button,
  );
  if (row) {
    await button.evaluate((el) =>
      Promise.allSettled(
        el.getAnimations().map((animation) => animation.finished),
      ).then(() => undefined),
    );
    row.copyLayout = await inspectCopyLayout(pre);
    assert.notEqual(
      row.copyLayout.shadow,
      idleShadow,
      "Keyboard focus ring must be visible",
    );
  }
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.copiedCode.length === 1);
  await page.waitForFunction(
    (el, icon) => el.firstElementChild?.className !== icon,
    {},
    button,
    initialIcon,
  );
  assert.equal(
    await page.evaluate(() => window.copiedCode[0].trimEnd()),
    expected,
  );
  if (row) {
    const source = await pre.$eval("code", (el) => el.textContent);
    assert.equal(await page.evaluate(() => window.copiedCode[0]), source);
  }

  if (testFailure) {
    await page.evaluate(() => Object.assign(window, { rejectClipboard: true }));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.clipboardFallback.length === 1);
    assert.equal(await page.evaluate(() => window.clipboardRejections), 1);
    assert.equal(
      await page.evaluate(() => window.clipboardFallback[0].trimEnd()),
      expected,
    );
    assert.equal(await page.evaluate(() => window.copiedCode.length), 1);
    await page.evaluate(() =>
      Object.assign(window, { rejectClipboard: false }),
    );
    await button.asElement().focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.copiedCode.length === 2);
  }
}

async function run(
  path,
  locale,
  { width = 1280, theme = "light", mode = "cold" } = {},
) {
  const page = await browser.newPage();
  page.setDefaultTimeout(path === fixture ? 60000 : 10000);
  const row = { path, locale, width, theme, mode, console: [] };
  results.push(row);
  const failures = [];
  page.on("console", (message) => {
    if (
      ["error", "warn"].includes(message.type()) ||
      /hydrat|mismatch/i.test(message.text())
    ) {
      row.console.push({ type: message.type(), text: message.text() });
    }
  });
  page.on("pageerror", (error) =>
    row.console.push({ type: "pageerror", text: error.message }),
  );
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (
      url.origin === base.origin &&
      response.status() >= 400 &&
      response.request().resourceType() === "script"
    ) {
      row.console.push({
        type: "error",
        text: `Script ${url.pathname}: HTTP ${response.status()}`,
      });
    }
  });
  await page.setViewport({
    width,
    height: 900,
    isMobile: width <= 375,
    hasTouch: width <= 375,
  });
  await page.setCacheEnabled(false);
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (["data:", "blob:"].includes(url.protocol)) return request.continue();
    if (url.origin === base.origin) return request.continue();
    external.add(url.origin);
    return request.respond({
      status: 204,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  await page.evaluateOnNewDocument((theme) => {
    localStorage.setItem("nuxt-color-mode", theme);
    window.copiedCode = [];
    window.clipboardFallback = [];
    window.clipboardRejections = 0;
    const execCommand = document.execCommand.bind(document);
    document.execCommand = (command, ...args) => {
      if (command !== "copy") return execCommand(command, ...args);
      window.clipboardFallback.push(
        document.querySelector('textarea[style*="opacity: 0"]')?.value,
      );
      return true;
    };
    const writeText = async (text) => {
      if (window.rejectClipboard) {
        window.clipboardRejections++;
        throw new DOMException(
          "Controlled clipboard denial",
          "NotAllowedError",
        );
      }
      window.copiedCode.push(text);
    };
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText,
        write: async ([item]) =>
          writeText(await (await item.getType("text/plain")).text()),
      },
    });
  }, theme);

  try {
    if (mode === "layout") {
      await open(page, path);
      assert.equal(
        await page.$eval(
          "html",
          (el, theme) => el.classList.contains(theme),
          theme,
        ),
        true,
      );
      const state = await snapshot(page);
      assert.equal(state.dir, locale === "fa" ? "rtl" : "ltr");
      assert.equal(state.documentOverflows, false);
      await verifyCopy(page, false, row);
      assert.equal(
        Boolean(row.copyLayout.filename),
        path === fixture,
        "Expected representative filename state",
      );
      if (output && (width === 320 || width === 1440)) {
        await page.$eval(`${article} pre:has(> code)`, (el) =>
          el.scrollIntoView({ block: "center" }),
        );
        await page.screenshot({
          path: join(
            output,
            `${path.slice(1).replaceAll("/", "-")}-layout-${theme}-${width}.png`,
          ),
        });
      }
      assertCopyLayout(row.copyLayout);
      return;
    }
    const response = await open(page, path, false);
    const raw = await response.text();
    try {
      row.raw = rawArticle(raw);
    } catch (error) {
      failures.push(error.message);
    }
    const parsed = await snapshot(page);
    await open(page, path);
    if (mode === "reload") {
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector(mounted);
    }
    if (mode === "spa") {
      await page.goto(
        new URL(locale === "fa" ? "/fa/blog" : "/blog", base).href,
        { waitUntil: "load" },
      );
      await page.waitForSelector(mounted);
      await page.evaluate(() => {
        window.publicationNavigation = true;
      });
      await page.click(`main a[href="${path}"]`);
      await page.waitForFunction(
        (path) =>
          location.pathname === path &&
          document.querySelector("article.blog-content"),
        {},
        path,
      );
      assert.equal(
        await page.evaluate(() => window.publicationNavigation),
        true,
        "Expected client navigation",
      );
    }
    const hydrated = await snapshot(page);
    assert.equal(
      await page.$eval(
        "html",
        (el, theme) => el.classList.contains(theme),
        theme,
      ),
      true,
      `Expected ${theme} theme`,
    );
    assert.equal(hydrated.dir, locale === "fa" ? "rtl" : "ltr");
    assert.equal(
      hydrated.badParagraphs,
      0,
      "Hydrated paragraph contains block elements",
    );
    assert.equal(
      hydrated.documentOverflows,
      false,
      "Horizontal document overflow",
    );
    assert.equal(
      hydrated.text,
      parsed.text,
      "Parsed and hydrated publication text differs",
    );
    assert.deepEqual(
      hydrated.inline.map(({ text, paragraph }) => ({ text, paragraph })),
      parsed.inline.map(({ text, paragraph }) => ({ text, paragraph })),
      "Inline code moved during hydration",
    );
    assert.deepEqual(
      hydrated.blocks,
      parsed.blocks,
      "Fenced code changed during hydration",
    );
    if (row.raw) {
      assert.equal(
        hydrated.inline.length,
        row.raw.inlineCount,
        "SSR inline count differs from DOM",
      );
      assert.equal(
        hydrated.blocks.length,
        row.raw.fences,
        "SSR fence count differs from DOM",
      );
    }
    assert.ok(
      hydrated.blocks.every(
        ({ text, dir, overflow }) =>
          text !== null &&
          dir === "ltr" &&
          ["auto", "scroll"].includes(overflow),
      ),
      "Fenced code must be LTR and contained in an overflow-enabled pre > code",
    );
    if (path === enCase) {
      assert.ok(
        hydrated.inline.some(
          ({ text, paragraph }) =>
            text === "noindex" && paragraph?.includes("a noindex instruction"),
        ),
      );
      assert.ok(
        hydrated.inline.some(
          ({ text, paragraph }) =>
            text === "www" && paragraph?.includes("the www subdomain"),
        ),
      );
    }
    if ([enCode, faCode, fixture].includes(path)) {
      assert.ok(hydrated.blocks.some(({ language }) => language));
      if (locale === "fa")
        assert.ok(
          hydrated.inline.some(
            ({ paragraph, direction, bidi }) =>
              paragraph && direction === "ltr" && bidi === "isolate",
          ),
        );
      if (mode !== "cold" || path === fixture)
        await verifyCopy(page, path === fixture);
    }
    if (path === fixture) {
      const paragraph =
        "برای foo.bar()، مقدار pkg::module را بخوانید؛ سپس item[0].";
      assert.deepEqual(
        hydrated.inline.map((code) => code.text),
        ["foo.bar()", "pkg::module", "item[0]"],
      );
      assert.ok(hydrated.inline.every((code) => code.paragraph === paragraph));
      assert.match(
        raw.replace(/<!--[\s\S]*?-->/g, ""),
        /<code[^>]*>foo\.bar\(\)<\/code>،/,
      );
      assert.match(raw, /sample\.js/);
      assert.match(raw, /class="line highlight"/);
      assert.equal(hydrated.blocks[0].language, "language-js");
      assert.match(hydrated.blocks[0].highlights[0], /^const second = /);
      assert.equal(
        await page.$eval(`${article} pre`, (pre) =>
          pre.parentElement.textContent.includes("sample.js"),
        ),
        true,
      );
    }
    if (output && (mode !== "cold" || path === fixture)) {
      await page.$eval(
        `${article} ${hydrated.blocks.length ? "pre" : "p:has(code)"}`,
        (el) => el.scrollIntoView({ block: "center" }),
      );
      await page.screenshot({
        path: join(
          output,
          `${path.slice(1).replaceAll("/", "-")}-${theme}-${width}.png`,
        ),
      });
    }
    row.inline = hydrated.inline.length;
    row.fences = hydrated.blocks.length;
  } catch (error) {
    failures.push(error.message);
  } finally {
    await page.close();
    for (const entry of row.console) {
      if (
        ["error", "pageerror"].includes(entry.type) ||
        /hydrat|mismatch/i.test(entry.text)
      )
        failures.push(`${entry.type}: ${entry.text}`);
    }
    row.failures = failures;
    console.log(
      `${failures.length ? "FAIL" : "PASS"} ${path} ${mode} ${width}px ${theme}${failures.length ? `\n  ${failures.join("\n  ")}` : ""}`,
    );
  }
}

try {
  const layoutOnly = process.argv.includes("--layout-only");
  if (!layoutOnly && inventory.has(fixture)) {
    await run(fixture, "fa");
    await run(fixture, "fa", { width: 320, theme: "dark", mode: "reload" });
  } else if (!layoutOnly) {
    const fixtureResponse = await fetch(new URL(fixture, base));
    assert.equal(
      fixtureResponse.status,
      404,
      "Local fixture reached the served build",
    );
    for (const [path, locale] of inventory) await run(path, locale);
    await run(enCase, "en", { width: 375, theme: "dark", mode: "reload" });
    await run(enCode, "en", { theme: "dark", mode: "spa" });
    await run(faCode, "fa", { width: 320, theme: "dark", mode: "reload" });
  }
  const layoutRoutes = inventory.has(fixture) ? [fixture] : [enCode, faCode];
  for (const path of layoutRoutes) {
    for (const width of [320, 375, 768, 1440]) {
      for (const theme of ["light", "dark"]) {
        await run(path, inventory.get(path), { width, theme, mode: "layout" });
      }
    }
  }
} finally {
  await browser.close();
  if (output)
    await writeFile(
      join(output, "publication-routes.json"),
      JSON.stringify({ external: [...external], results }, null, 2) + "\n",
    );
}
console.log(
  `${new Set(results.map(({ path }) => path)).size} publication routes, ${results.length} browser scenarios`,
);
assert.ok(
  results.every(({ failures }) => !failures.length),
  "Publication rendering regression detected",
);
