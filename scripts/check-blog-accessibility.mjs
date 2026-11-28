import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3136");
const baseline = process.argv.includes("--baseline");
assert.ok(
  ["127.0.0.1", "localhost"].includes(base.hostname) ||
    (baseline && base.origin === "https://aliarghyani.ir"),
  "Use the built Nitro app, or explicitly sample the public baseline",
);

const audit = JSON.parse(
  await readFile(
    new URL("../docs/content/st06-content-inventory.json", import.meta.url),
  ),
);
const articles = audit.articles.filter(
  (article) => article.state === "published",
);
const references = new Map(
  articles.map((article) => [article.candidatePath, article]),
);
const articleTitles = new Map();
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
  args: ["--disable-extensions", "--no-proxy-server"],
});
const mobileTrigger = 'main [class~="lg:hidden"] button[aria-expanded]';
const palette = [];
const headings = [];
const interactions = [];
const failures = [];
const scans = [];
const probe = async (label, test) => {
  try {
    await test();
  } catch (error) {
    failures.push({ label, message: error.message });
  }
};

async function open(page, path) {
  const response = await page.goto(new URL(path, base).href, {
    waitUntil: "domcontentloaded",
    timeout: 25000,
  });
  assert.equal(response.status(), 200, path);
}

function readArticle(expectedLabels) {
  const article = document.querySelector("article.blog-content");
  const headings = [
    ...document.querySelectorAll("main h1"),
    ...article.querySelectorAll("h2,h3,h4,h5,h6"),
  ].map(({ tagName, textContent, id }) => ({
    level: Number(tagName[1]),
    label: textContent.trim(),
    id,
  }));
  const jumps = headings.filter(
    (heading, index) =>
      index > 0 && heading.level > headings[index - 1].level + 1,
  );
  const labels = [...article.querySelectorAll(".blog-callout-title,h4")]
    .filter(
      (element) =>
        element.classList.contains("blog-callout-title") ||
        expectedLabels.includes(element.textContent.trim()),
    )
    .map((element) => {
      const style = getComputedStyle(element);
      return {
        tag: element.tagName,
        label: element.textContent.trim(),
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        color: style.color,
        marginTop: style.marginTop,
      };
    });
  const hrefs = [...document.querySelectorAll("main aside a[href^='#']")].map(
    (a) => decodeURIComponent(a.hash.slice(1)),
  );
  return {
    headings,
    jumps,
    labels,
    missingTargets: hrefs.filter(
      (id) => !article.contains(document.getElementById(id)),
    ),
    availableAnchors: [...article.querySelectorAll("[id]")].map(
      (element) => element.id,
    ),
    direction: article.dir,
  };
}

function readCodePalette() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const color = (value) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data];
  };
  const composite = (over, under) => {
    const a = over[3] / 255;
    return under
      .slice(0, 3)
      .map((channel, index) => over[index] * a + channel * (1 - a))
      .concat(255);
  };
  const luminance = (rgb) =>
    rgb
      .slice(0, 3)
      .map((x) => x / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
  const combinations = {};
  const blocks = [...document.querySelectorAll("article.blog-content pre")];
  const inline = [
    ...document.querySelectorAll("article.blog-content code:not(pre code)"),
  ];
  for (const code of [...blocks, ...inline]) {
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const token = node.parentElement;
      const style = getComputedStyle(token);
      if (style.display === "none" || style.visibility !== "visible") continue;
      const layers = [];
      let backdrop;
      for (let element = token; element; element = element.parentElement) {
        const computed = getComputedStyle(element);
        const value = computed.backgroundColor;
        const rgba = color(value);
        if (computed.backgroundImage !== "none")
          throw new Error("Code token uses an image backdrop");
        layers.push(rgba);
        if (rgba[3] === 255) {
          backdrop = value;
          break;
        }
      }
      if (!backdrop)
        throw new Error("Unable to determine an opaque code backdrop");
      const background = layers.reduceRight((under, over) =>
        composite(over, under),
      );
      const foreground = composite(color(style.color), background);
      const light = luminance(foreground);
      const dark = luminance(background);
      const ratio =
        (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05);
      const kind = code.tagName === "PRE" ? "block" : "inline";
      const key = JSON.stringify([
        kind,
        style.color,
        background,
        style.fontSize,
      ]);
      combinations[key] ??= {
        kind,
        foreground: style.color,
        backdrop,
        background: background.slice(0, 3),
        ratio,
        sample: node.textContent.trim().slice(0, 60),
        fontSize: style.fontSize,
        shikiLight: style.getPropertyValue("--shiki-light").trim() || null,
        shikiDark: style.getPropertyValue("--shiki-dark").trim() || null,
      };
    }
  }
  return {
    blocks: blocks.length,
    inline: inline.length,
    combinations: Object.values(combinations).sort((a, b) => a.ratio - b.ratio),
  };
}

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    const classes = document.documentElement.classList;
    classes.remove("dark", "light");
    classes.add(value);
  }, theme);
}

async function captureAssociation(page) {
  return page.$eval(mobileTrigger, (button) => {
    const panel = button.parentElement.nextElementSibling?.matches(
      "[role=region]",
    )
      ? button.parentElement.nextElementSibling
      : button.nextElementSibling;
    const control = button.getAttribute("aria-controls");
    return {
      control,
      panelId: panel?.id ?? null,
      expanded: button.getAttribute("aria-expanded"),
      listed: !!panel?.querySelector("a[href^='#']"),
      hidden: panel ? getComputedStyle(panel).display === "none" : true,
      matched: !!control && document.getElementById(control) === panel,
      unique:
        !!control &&
        [...document.querySelectorAll("[id]")].filter(
          (element) => element.id === control,
        ).length === 1,
      focusVisible:
        button.matches(":focus-visible") &&
        getComputedStyle(button).outlineWidth !== "0px",
    };
  });
}

async function verifyMobile(page, path, stages, allowBaseline = false) {
  const trigger = await page.waitForSelector(mobileTrigger, { visible: true });
  const query = new URL(page.url()).search;
  const initial = await captureAssociation(page);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    (selector) =>
      document.querySelector(selector)?.getAttribute("aria-expanded") ===
      "true",
    {},
    mobileTrigger,
  );
  const opened = await captureAssociation(page);
  const panel = await page.evaluateHandle((selector) => {
    const button = document.querySelector(selector);
    return button.nextElementSibling ?? button.parentElement.nextElementSibling;
  }, mobileTrigger);
  const link = await panel.asElement().$("a[href^='#']");
  const id = await link.evaluate((anchor) =>
    decodeURIComponent(anchor.hash.slice(1)),
  );
  await link.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    (target) => decodeURIComponent(location.hash.slice(1)) === target,
    {},
    id,
  );
  const target = await page.evaluate(
    (anchor) =>
      document
        .querySelector("article.blog-content")
        .contains(document.getElementById(anchor)),
    id,
  );
  await page.waitForFunction(
    (anchor) => {
      const top = document.getElementById(anchor)?.getBoundingClientRect().top;
      return Number.isFinite(top) && top >= 0 && top < innerHeight;
    },
    {},
    id,
  );
  assert.equal(new URL(page.url()).search, query);
  await trigger.focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(
    (selector) =>
      document.querySelector(selector)?.getAttribute("aria-expanded") ===
      "false",
    {},
    mobileTrigger,
  );
  const closed = await captureAssociation(page);
  await page.keyboard.press("Tab");
  const focusInCollapsedPanel = await panel.evaluate((element) =>
    element.contains(document.activeElement),
  );
  stages.push({
    path,
    initial,
    opened,
    closed,
    target,
    anchor: id,
    focusInCollapsedPanel,
  });
  assert.equal(target, true);
  if (!allowBaseline) {
    assert.ok(
      [initial, opened, closed].every((state) => state.matched && state.unique),
    );
    assert.ok(initial.expanded === "false" && initial.hidden);
    assert.ok(
      opened.expanded === "true" &&
        !opened.hidden &&
        opened.listed &&
        opened.focusVisible,
    );
    assert.ok(
      closed.expanded === "false" && closed.hidden && !focusInCollapsedPanel,
    );
  }
}

async function waitForArticle(page, path) {
  const title = articleTitles.get(path);
  assert.ok(title, path);
  await page.waitForFunction(
    (title) => document.querySelector("main h1")?.textContent.trim() === title,
    {},
    title,
  );
}

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1350, height: 900 });
  const sitemap = await fetch(new URL("/sitemap.xml", base));
  assert.equal(sitemap.status, 200);
  const publishedPaths = await page.evaluate(
    (xml) =>
      [
        ...new DOMParser()
          .parseFromString(xml, "application/xml")
          .getElementsByTagName("loc"),
      ]
        .map((loc) => new URL(loc.textContent).pathname)
        .filter((path) => /^(?:\/fa)?\/blog\/[^/]+$/.test(path)),
    await sitemap.text(),
  );
  assert.ok(publishedPaths.length > 0, "Sitemap exposes published articles");
  for (const path of publishedPaths) {
    await probe(path, async () => {
      await open(page, path);
      const expectedLabels =
        references.get(path)?.live.headingJumps.map(([, label]) => label) ?? [];
      const outline = await page.evaluate(readArticle, expectedLabels);
      articleTitles.set(path, outline.headings[0]?.label);
      headings.push({ path, ...outline });
      for (const theme of ["light", "dark"]) {
        await setTheme(page, theme);
        const values = await page.evaluate(readCodePalette);
        palette.push({ path, theme, ...values });
      }
      assert.equal(outline.direction, path.startsWith("/fa/") ? "rtl" : "ltr");
      assert.equal(
        outline.headings.filter((heading) => heading.level === 1).length,
        1,
      );
      assert.deepEqual(outline.missingTargets, []);
      if (!baseline) {
        assert.deepEqual(outline.jumps, []);
        assert.ok(
          outline.labels.every(({ tag }) => tag === "DIV"),
          path,
        );
      }
      if (baseline) {
        assert.deepEqual(
          outline.labels.map(({ label }) => label),
          expectedLabels,
        );
      }
    });
  }

  const fa = "/fa/blog/nuxt-content-introduction";
  const en = "/blog/typescript-best-practices";
  const mobile = await browser.newPage();
  await mobile.setViewport({
    width: 390,
    height: 840,
    isMobile: true,
    hasTouch: true,
  });
  mobile.setDefaultTimeout(10000);
  for (const path of [fa, en]) {
    await probe("TOC " + path, async () => {
      await mobile.setJavaScriptEnabled(false);
      await open(mobile, path);
      const ssr = await captureAssociation(mobile);
      await mobile.setJavaScriptEnabled(true);
      await open(mobile, path);
      await mobile.waitForSelector(".language-select:not([disabled])", {
        visible: true,
      });
      const stages = [];
      const record = { path, ssr, stages };
      interactions.push(record);
      await verifyMobile(mobile, path, stages, baseline);
      if (!baseline) {
        assert.ok(ssr.matched && ssr.unique && ssr.expanded === "false");
        assert.equal(ssr.control, stages[0].opened.control);
      }
    });
  }

  if (!baseline) {
    await probe("article and locale transitions", async () => {
      await open(mobile, fa + "?source=st07#top");
      await mobile.waitForSelector(".language-select:not([disabled])", {
        visible: true,
      });
      const trigger = await mobile.$(".language-select:not([disabled])");
      await trigger.focus();
      await mobile.keyboard.press("Enter");
      const id = await trigger.evaluate((button) =>
        button.getAttribute("aria-controls"),
      );
      const english = await mobile.waitForSelector(
        '[id="' + id + '"] [role="option"]:first-child',
        { visible: true },
      );
      await english.click();
      await mobile.waitForFunction(
        () =>
          location.pathname === "/blog/getting-started-with-nuxt-content" &&
          document.documentElement.dir === "ltr",
      );
      await waitForArticle(mobile, "/blog/getting-started-with-nuxt-content");
      assert.equal(new URL(mobile.url()).search, "?source=st07");
      assert.equal(new URL(mobile.url()).hash, "#top");
      const stages = [];
      interactions.push({ transition: "locale and next/previous", stages });
      await verifyMobile(mobile, new URL(mobile.url()).pathname, stages);
      for (const [side, key] of [
        [1, "ArrowLeft"],
        [2, "ArrowRight"],
      ]) {
        const link = await mobile.waitForSelector(
          "main nav.mt-12 > div:nth-child(" + side + ") > a",
          { visible: true },
        );
        const target = await link.evaluate((element) => element.pathname);
        await probe("Scoped article transition to " + target, async () => {
          await link.focus();
          await mobile.keyboard.press(key);
          await mobile.waitForFunction(
            (path) => location.pathname === path,
            {},
            target,
          );
          await waitForArticle(mobile, target);
          await verifyMobile(mobile, target, stages);
        });
      }
    });

    await probe("theme selector, code copy and mobile scroll", async () => {
      await mobile.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator.clipboard, "write", {
          configurable: true,
          value: async ([item]) => {
            const text = await item.getType("text/plain");
            window.__st07CopiedCode = await text.text();
          },
        });
      });
      await open(mobile, en);
      await mobile.waitForSelector(".language-select:not([disabled])", {
        visible: true,
      });
      const themeState = await mobile.evaluate(() =>
        document.documentElement.classList.contains("dark"),
      );
      const toggle = await mobile.waitForSelector(
        'button[aria-label="Theme Customizer"]',
        { visible: true },
      );
      const interaction = { path: en, themeInitiallyDark: themeState };
      interactions.push(interaction);
      await toggle.click();
      const mode = await mobile.waitForSelector(
        'button[aria-label="' + (themeState ? "Light" : "Dark") + '"]',
        { visible: true },
      );
      await mode.click();
      await mobile.waitForFunction(
        (dark) => document.documentElement.classList.contains("dark") !== dark,
        {},
        themeState,
      );
      interaction.themeSwitched = true;

      const pre = await mobile.waitForSelector("article pre.shiki", {
        visible: true,
      });
      const code = await pre.evaluate((element) => element.textContent.trim());
      const copy = await mobile.$(
        "article :has(> pre.shiki) > button[aria-label]",
      );
      assert.ok(copy, "Copy control");
      await copy.focus();
      await mobile.keyboard.press("Enter");
      await mobile.waitForFunction(
        () => typeof window.__st07CopiedCode === "string",
      );
      const copied = await mobile.evaluate(() =>
        window.__st07CopiedCode?.trim(),
      );
      assert.ok(copied && code === copied);
      interaction.codeCopied = true;
      interaction.scroll = await pre.evaluate((element) => {
        const { overflowX, whiteSpace } = getComputedStyle(element);
        // At mobile width the real samples wrap. Force overflow in this probe
        // without changing the code panel's own styles or the published text.
        const wide = document.createElement("span");
        wide.textContent = "Horizontal scroll probe";
        wide.style.display = "block";
        wide.style.minWidth = element.clientWidth + 100 + "px";
        element.append(wide);
        const original = element.scrollLeft;
        element.scrollLeft = 25;
        const canScroll =
          element.scrollWidth > element.clientWidth && element.scrollLeft > 0;
        wide.remove();
        element.scrollLeft = original;
        return { overflowX, whiteSpace, canScroll };
      });
      assert.equal(interaction.scroll.overflowX, "auto");
      assert.equal(interaction.scroll.whiteSpace, "pre-wrap");
      assert.equal(interaction.scroll.canScroll, true);
    });
  }

  if (process.env.ST07_AXE_PATH) {
    for (const [path, theme] of [
      [en, "dark"],
      [fa, "light"],
      [fa, "dark"],
    ]) {
      await probe("axe " + path + " " + theme, async () => {
        await open(mobile, path);
        await setTheme(mobile, theme);
        await mobile.addScriptTag({ path: process.env.ST07_AXE_PATH });
        const scan = await mobile.evaluate(async () => {
          const report = await axe.run(document.querySelector("main"), {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          });
          const summarize = (rules) =>
            rules.map((rule) => ({
              id: rule.id,
              nodes: rule.nodes.length,
              codeNodes: rule.nodes.filter((node) =>
                /<pre|<code|span class="s[A-Za-z0-9]+"/.test(node.html),
              ).length,
            }));
          return {
            version: report.testEngine.version,
            passes: report.passes.length,
            violations: summarize(report.violations),
            incomplete: summarize(report.incomplete),
          };
        });
        scans.push({ path, theme, scope: "main", ...scan });
      });
    }
  }
} finally {
  await browser.close();
}

const belowAA = palette.flatMap(({ path, theme, combinations }) =>
  combinations
    .filter(({ ratio }) => ratio < 4.5)
    .map((x) => ({ path, theme, ...x })),
);
if (!baseline && belowAA.length)
  failures.push({
    label: "code token contrast",
    message: JSON.stringify(belowAA),
  });
const result = {
  baseline,
  origin: base.origin,
  headings,
  palette,
  interactions,
  scans,
  belowAA,
  failures,
};
if (process.env.ST07_A11Y_OUTPUT) {
  await writeFile(
    process.env.ST07_A11Y_OUTPUT,
    JSON.stringify(result, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify({
    baseline,
    outlines: headings.length,
    paletteVariants: palette.length,
    belowAA: belowAA.length,
    mobileCases: interactions.length,
    axe: scans.length,
    failures,
  }),
);
if (failures.length) process.exitCode = 1;
