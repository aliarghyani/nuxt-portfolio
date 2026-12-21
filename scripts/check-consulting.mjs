import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import puppeteer from "puppeteer";

const origin = process.argv[2] ?? "http://127.0.0.1:3100";
const url = new URL(origin);
assert.ok(
  url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname),
);
assert.equal(url.origin, origin);
const output = ".cache/consulting";
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH,
});
const issues = new Set();
let axeScans = 0;
const marker = "SyntheticQA";
const hasInquiryData = (text) =>
  [
    marker,
    "synthetic+test",
    "synthetic%2Btest",
    "extra@example.test",
    "extra%40example.test",
  ].some((value) => text.includes(value));
const serviceLink = '#services a[href$="#ai-consulting"]';
const request = "#consulting-request";
const dialog = '[role="dialog"]';
const form = "#consulting-form";
const submit = form + " button[type=submit]";
const copy = "[data-consulting-copy]";
const draftButton = "[data-consulting-email]";
const edit = "[data-consulting-edit]";
const lowerRequest = "#consulting-request-lower";
const recipient = "aliarghyani@gmail.com";

async function setup(context, width, theme) {
  const page = await context.newPage();
  await page.setCacheEnabled(false);
  page.setDefaultTimeout(15000);
  await page.setViewport({
    width,
    height: width < 768 ? 812 : 960,
    isMobile: width < 768,
    hasTouch: width < 768,
  });
  await page.emulateMediaFeatures([
    {
      name: "prefers-reduced-motion",
      value: width < 1000 ? "reduce" : "no-preference",
    },
  ]);
  await page.setRequestInterception(true);
  page.on("request", (r) => {
    const target = new URL(r.url());
    if (hasInquiryData(r.url() + r.postData()))
      issues.add("form data in request");
    if (/plausible\.io|\/stats\/(api|js)\/|\/_vercel\/insights/.test(r.url()))
      issues.add("analytics request");
    if (target.protocol === "data:" || target.protocol === "blob:")
      return r.continue();
    if (target.origin !== origin) return r.abort();
    // This unrelated widget normally calls an external GraphQL service.
    if (target.pathname === "/api/github/contributions")
      return r.respond({
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            user: {
              contributionsCollection: {
                contributionCalendar: { totalContributions: 0, weeks: [] },
              },
            },
          },
        }),
      });
    return r.continue();
  });
  const route = () => new URL(page.url()).pathname;
  page.on("requestfailed", (request) => {
    const target = new URL(request.url());
    if (request.failure()?.errorText === "net::ERR_FAILED")
      issues.add(
        route() +
          " failed request " +
          target.origin +
          " " +
          request.resourceType(),
      );
  });
  page.on("pageerror", (e) => issues.add(route() + " page error: " + e.name));
  page.on("console", (msg) => {
    if (hasInquiryData(msg.text())) issues.add("form data in console");
    else if (
      msg.type() === "error" ||
      /hydration|mismatch|not found.*key/i.test(msg.text())
    )
      issues.add(route() + " " + msg.text().slice(0, 130));
  });
  await page.evaluateOnNewDocument((mode) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem("nuxt-color-mode", mode);
    window.qa = { drafts: [], copies: [], events: [], mode: "ok" };
    document.addEventListener(
      "click",
      (event) => {
        const link = event.target.closest('a[href^="mailto:"]');
        if (link) {
          event.preventDefault();
          window.qa.drafts.push(link.href);
        }
      },
      true,
    );
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(text) {
          if (window.qa.mode === "denied") throw new Error("denied");
          window.qa.copies.push(text);
        },
      },
    });
  }, theme);
  return page;
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    let previous = -1,
      stable = 0;
    for (let i = 0; i < 120; i++) {
      await new Promise(requestAnimationFrame);
      stable = Math.abs(scrollY - previous) < 1 ? stable + 1 : 0;
      previous = scrollY;
      if (stable >= 8) return;
    }
    throw new Error("Scroll did not settle");
  });
}

async function ready(page, path) {
  const res =
    path === undefined
      ? await page.reload({ waitUntil: "domcontentloaded" })
      : await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  assert.equal(res.status(), 200, path);
  await page.waitForSelector("nav .language-select:not([disabled])");
  await settle(page);
}

async function state(page, hash, position = true) {
  const id = hash === "#ai-consulting" ? "ai-consulting" : "mentorship";
  await page.waitForFunction(
    (id, hash) =>
      location.hash === hash &&
      document.getElementById(id + "-tab")?.ariaSelected === "true",
    {},
    id,
    hash,
  );
  await settle(page);
  const result = await page.evaluate(
    (id, position) => {
      const panel = document.getElementById(id + "-panel");
      const section = document.getElementById("mentorship");
      const top = section.getBoundingClientRect().top;
      const header = document
        .querySelector("nav[data-section-header]")
        .getBoundingClientRect().bottom;
      return {
        active: !!panel.offsetHeight && !panel.hidden,
        otherHidden:
          section.querySelectorAll("[role=tabpanel][hidden]").length === 1 &&
          !section.querySelector("[role=tabpanel][hidden]").offsetHeight,
        paired:
          document
            .getElementById(panel.getAttribute("aria-labelledby"))
            .getAttribute("aria-controls") === panel.id,
        visible: !position || (top >= header - 2 && top < innerHeight / 2),
        width: document.documentElement.scrollWidth <= innerWidth,
        translated: !/(consulting|nav)\.[a-z]/i.test(section.innerText),
        unique: ["ai-consulting", "mentorship"].every(
          (key) => document.querySelectorAll("#" + key).length === 1,
        ),
        tabStop:
          section.querySelectorAll('[role=tab][tabindex="0"]').length === 1,
      };
    },
    id,
    position,
  );
  for (const [key, value] of Object.entries(result))
    assert.ok(value, key + " " + hash);
}

async function raw(page, home, fa, labels) {
  const response = await fetch(origin + home);
  assert.equal(response.status, 200);
  const result = await page.evaluate(
    (html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const profile = JSON.parse(
        doc.querySelector('script[type="application/ld+json"]').textContent,
      );
      doc
        .querySelectorAll("script,template,noscript,style")
        .forEach((el) => el.remove());
      const text = (sel) => doc.querySelector(sel)?.textContent.trim();
      return {
        type: profile["@type"],
        person: profile.mainEntity["@type"],
        id: profile["@id"],
        canonical: doc.querySelector("link[rel=canonical]").href,
        h1: doc.querySelectorAll("h1").length,
        h2: text("h2#mentorship-title"),
        mentoring: text("#mentorship-panel h3"),
        consulting: text("#ai-consulting-panel h3"),
        intro: text("#ai-consulting-panel p"),
        existing: text("#mentorship-panel p"),
        href: doc
          .querySelector('#services a[href$="#ai-consulting"]')
          ?.getAttribute("href"),
        summary: text("#services"),
        hidden: doc.querySelector("#ai-consulting-panel").hidden,
        areas: doc.querySelectorAll("#ai-consulting-panel ul:first-of-type h4")
          .length,
        steps: doc.querySelectorAll("#ai-consulting-panel ol li").length,
        social:
          !!doc.querySelector(
            'meta[name="twitter:card"],meta[property="twitter:card"]',
          ) && !!doc.querySelector('meta[property="og:title"]'),
      };
    },
    await response.text(),
  );
  assert.equal(result.h1, 1);
  assert.equal(result.h2, labels.nav.mentorship);
  assert.match(
    result.mentoring,
    fa ? /منتورشیپ اختصاصی/ : /Personalized Mentorship/,
  );
  assert.match(
    result.existing,
    fa ? /برای دانشجوها/ : /students and early-career/,
  );
  assert.equal(
    result.consulting,
    fa ? labels.consulting.tab : "AI & Digital Productivity Consulting",
  );
  assert.match(
    result.intro,
    fa
      ? /جست‌وجوی اطلاعات، تهیه گزارش/
      : /finding information, preparing reports/,
  );
  assert.ok(result.summary.includes(labels.consulting.summary));
  assert.equal(result.href, home + "#ai-consulting");
  assert.ok(result.hidden && result.social);
  assert.equal(result.areas, 6);
  assert.equal(result.steps, 4);
  assert.equal(result.type, "ProfilePage");
  assert.equal(result.person, "Person");
  assert.equal(result.id, result.canonical + "#profile");
  assert.ok(!result.canonical.includes("#"));
  console.log("PASS raw HTML", home);
}

async function switchTo(page, lang) {
  await page.click("nav .language-select");
  const option = "[role=option]";
  await page.waitForSelector(option, { visible: true });
  await page.evaluate(async () => {
    await Promise.all(
      document
        .querySelector("[role=listbox]")
        .getAnimations({ subtree: true })
        .map((a) => a.finished),
    );
  });
  await (await page.$$(option))[lang === "fa" ? 1 : 0].click();
  await page.waitForFunction(
    (lang) =>
      document.documentElement.lang.startsWith(lang) &&
      !document.documentElement.classList.contains("locale-switching"),
    {},
    lang,
  );
  await settle(page);
}

async function activate(page, sel) {
  await page.$eval(sel, (el) => {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.focus({ preventScroll: true });
  });
  await page.keyboard.press("Enter");
}

async function navigation(page, home, fa, labels, width) {
  const path = home + "?source=qa";
  await ready(page, path);
  await state(page, "", false);
  const history = () => page.evaluate(() => window.history.length);
  const start = await history();
  assert.equal(
    await page.$eval(serviceLink, (e) => e.getAttribute("href")),
    path + "#ai-consulting",
  );
  await activate(page, serviceLink);
  await state(page, "#ai-consulting");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "ai-consulting-tab",
  );
  await page.$eval(serviceLink, (e) => e.scrollIntoView({ block: "center" }));
  await page.click(serviceLink);
  await state(page, "#ai-consulting");
  assert.equal(await history(), start + 1);
  await page.focus("#ai-consulting-tab");
  const focus = () => page.evaluate(() => document.activeElement.id);
  for (const [key, id] of [
    ["Home", "mentorship"],
    ["End", "ai-consulting"],
    [fa ? "ArrowRight" : "ArrowLeft", "mentorship"],
  ]) {
    await page.keyboard.press(key);
    assert.equal(await focus(), id + "-tab");
    assert.equal(new URL(page.url()).hash, "#ai-consulting");
  }
  await page.keyboard.press("Space");
  await state(page, "#mentorship");
  assert.equal(await focus(), "mentorship-tab");
  assert.ok(
    await page.$eval("#mentorship-tab", (tab) =>
      tab.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowLeft",
          altKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    ),
    "Browser history shortcut must remain available",
  );
  await page.keyboard.press(fa ? "ArrowLeft" : "ArrowRight");
  await page.keyboard.press("Enter");
  await state(page, "#ai-consulting");
  assert.equal(await focus(), "ai-consulting-tab");
  assert.equal(await history(), start + 3);
  for (const hash of ["#mentorship", "#ai-consulting", ""]) {
    await page.goBack();
    await state(page, hash, !!hash);
  }
  await page.goForward();
  await state(page, "#ai-consulting");
  await page.evaluate(() => {
    location.hash = "projects";
  });
  await state(page, "#projects", false);
  assert.ok(
    await page.$eval(
      "#projects",
      (el) =>
        el.getBoundingClientRect().top >= 65 &&
        el.getBoundingClientRect().top < innerHeight / 2,
    ),
  );
  await page.goBack();
  await state(page, "#ai-consulting");
  for (const id of [
    "mentorship",
    "ai-consulting",
    "mentorship",
    "ai-consulting",
  ]) {
    await page.$eval("#" + id + "-tab", (el) => el.click());
    await page.waitForFunction((id) => location.hash === "#" + id, {}, id);
  }
  await state(page, "#ai-consulting");
  await switchTo(page, fa ? "en" : "fa");
  await state(page, "#ai-consulting", false);
  // Locale switching restores the reading position. The section's empty top
  // padding may pass under the header while the actual heading and tabs stay visible.
  const readingPosition = await page.evaluate(() => ({
    header: document
      .querySelector("nav[data-section-header]")
      .getBoundingClientRect().bottom,
    heading: document.querySelector("#mentorship-title").getBoundingClientRect()
      .top,
    tab: document.querySelector("#ai-consulting-tab").getBoundingClientRect()
      .top,
    limit: innerHeight / 2,
  }));
  assert.ok(
    readingPosition.heading >= readingPosition.header - 2 &&
      readingPosition.tab >= readingPosition.header - 2 &&
      readingPosition.tab < readingPosition.limit,
    "Visible heading and tab after locale switch " +
      JSON.stringify(readingPosition),
  );
  assert.equal(new URL(page.url()).search, "?source=qa");
  await legacy(page, fa ? "en" : "fa");
  await page.$eval("#github-activity", (el) =>
    window.scrollBy({
      top: el.getBoundingClientRect().top - 90,
      behavior: "instant",
    }),
  );
  await switchTo(page, fa ? "fa" : "en");
  await state(page, "#ai-consulting", false);
  assert.ok(
    await page.$eval(
      "#github-activity",
      (el) => Math.abs(el.getBoundingClientRect().top - 90) < 65,
    ),
  );
  await legacy(page, fa ? "fa" : "en");
  for (const article of [
    "/blog/career-change-huawei-to-frontend",
    "/case-studies/nuxt-portfolio",
  ]) {
    await ready(page, (fa ? "/fa" : "") + article);
    const nav =
      width < 768
        ? 'nav [aria-controls="mentorship"]'
        : 'nav[data-section-header] button[aria-label="' +
          labels.nav.mentorship +
          '"]';
    await activate(page, nav);
    await state(page, "#mentorship");
  }
  console.log("PASS history, locale and publication navigation", home, width);
}
async function accessibility(page, selector) {
  const tree = await page.accessibility.snapshot({
    root: await page.$(selector),
    interestingOnly: false,
  });
  const roles = [];
  function collect(node) {
    roles.push(node.role);
    for (const child of node.children ?? []) collect(child);
  }
  collect(tree);
  if (selector === dialog) {
    assert.ok(roles.includes("dialog") && roles.includes("textbox"));
  } else {
    assert.equal(roles.filter((role) => role === "tab").length, 2);
    assert.equal(roles.filter((role) => role === "tabpanel").length, 1);
  }
  if (!process.env.ST07_AXE_PATH) return;
  if (!(await page.evaluate(() => !!window.axe)))
    await page.addScriptTag({ path: process.env.ST07_AXE_PATH });
  const violations = await page.evaluate(async (selector) => {
    const report = await window.axe.run(document.querySelector(selector), {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return report.violations.map((rule) => [
      rule.id,
      rule.nodes.map((node) => node.target),
    ]);
  }, selector);
  assert.deepEqual(violations, []);
  axeScans++;
}

async function contrast(page) {
  return page.evaluate(() => {
    const context = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    function rgba(color) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    }
    const luma = (rgb) =>
      rgb.slice(0, 3).reduce((sum, channel, i) => {
        const c = channel / 255;
        return (
          sum +
          [0.2126, 0.7152, 0.0722][i] *
            (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
        );
      }, 0);
    function over(front, back) {
      return back.map((channel, i) =>
        i === 3
          ? 255
          : front[i] * (front[3] / 255) + channel * (1 - front[3] / 255),
      );
    }
    return Object.fromEntries(
      [
        ["error", "#error-name"],
        ["placeholder", "#consulting-email", "::placeholder"],
        ["privacy", '[role="dialog"] [data-slot="description"]'],
        ["secondary", "#consulting-draft-instructions"],
        ["optional", 'label[for="consulting-familiarity"] span'],
      ].map(([label, selector, pseudo]) => {
        const el = document.querySelector(selector);
        if (!el || !el.getClientRects().length) return [label, null];
        const style = getComputedStyle(el, pseudo);
        const backgrounds = [];
        for (let node = el; node; node = node.parentElement) {
          const color = getComputedStyle(node).backgroundColor;
          const rgb = rgba(color);
          backgrounds.unshift(rgb);
          if (rgb[3] === 255) break;
        }
        const bg = backgrounds.reduce(
          (background, foreground) => over(foreground, background),
          [255, 255, 255, 255],
        );
        const color = rgba(style.color);
        color[3] *= Number(style.opacity);
        const fg = over(color, bg);
        const [dark, light] = [luma(fg), luma(bg)].sort((a, b) => a - b);
        return [
          label,
          {
            foreground: style.color,
            foregroundRgb: fg.slice(0, 3),
            backgroundRgb: bg.slice(0, 3),
            ratio: (light + 0.05) / (dark + 0.05),
          },
        ];
      }),
    );
  });
}

async function mobileDiscovery(page, labels, lang, width, theme) {
  const nav = 'nav button[aria-controls="mentorship"]';
  const state = await page.evaluate(
    (nav, lowerRequest) => {
      const item = document.querySelector(nav);
      const lower = document.querySelector(lowerRequest);
      return {
        visible: !!item.offsetWidth,
        cta: !!lower.offsetWidth,
        name: item.getAttribute("aria-label"),
        labels: [...item.querySelectorAll("span.block > span.block")].map(
          (el) => ({
            text: el.textContent.trim(),
            fits: el.scrollWidth <= el.clientWidth,
          }),
        ),
      };
    },
    nav,
    lowerRequest,
  );
  assert.equal(state.cta, width < 640, "lower CTA only on compact layouts");
  if (!state.visible) return;
  const expected = [
    labels.consulting.shortMentor,
    labels.consulting.shortConsult,
  ];
  assert.equal(state.name, expected.join(" "));
  assert.deepEqual(
    state.labels,
    expected.map((text) => ({ text, fits: true })),
  );
  if (!state.cta) return;
  await page.focus(request);
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement?.id),
    "consulting-request-lower",
  );
  await page.waitForFunction(
    (selector) => {
      const item = document.querySelector(selector);
      const r = item.getBoundingClientRect();
      return (
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest("button") === item &&
        document.querySelector("#consulting-request").getBoundingClientRect()
          .bottom < 0
      );
    },
    {},
    lowerRequest,
  );
  await settle(page);
  await page.screenshot({
    path: `${output}/${lang}-${width}-${theme}-lower-cta.png`,
  });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document.activeElement.closest("[role=dialog]"),
  );
  assert.equal(await page.$$(dialog).then((items) => items.length), 1);
  await page.keyboard.press("Escape");
  await page.waitForSelector(dialog, { hidden: true });
  await page.waitForFunction(
    () => document.activeElement?.id === "consulting-request-lower",
  );
  if (width === 375 && theme === "light") {
    await page.keyboard.press("Enter");
    await page.waitForFunction(() =>
      document.activeElement.closest("[role=dialog]"),
    );
    const viewport = page.viewport();
    await page.setViewport({ ...viewport, width: 768 });
    await page.waitForSelector(lowerRequest, { hidden: true });
    await page.keyboard.press("Escape");
    await page.waitForSelector(dialog, { hidden: true });
    await page.waitForFunction(
      () => document.activeElement?.id === "consulting-request",
    );
    await page.setViewport(viewport);
  }
  console.log("PASS R1 mobile labels and lower CTA", lang, width, theme);
}

async function inquiry(page, labels, lang, width, theme) {
  const f = labels.consulting.form;
  const press = (key) => page.keyboard.press(key);
  const focus = (sel) =>
    page.waitForFunction(
      (sel) => document.activeElement?.matches(sel),
      {},
      sel,
    );
  const field = (key) => "#consulting-" + key;
  const messages = () =>
    page.$eval(dialog + " [role=status]", (el) => el.textContent.trim());
  const drafts = () => page.evaluate(() => window.qa.drafts);
  await accessibility(page, "#mentorship");
  await page.focus("#ai-consulting-tab");
  await press("Tab");
  await focus("#ai-consulting-panel");
  await press("Tab");
  await focus(request);
  assert.ok(
    await page.$eval(request, (el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.top >= 65 &&
        rect.bottom < innerHeight - (innerWidth < 768 ? 72 : 0)
      );
    }),
    "CTA focus unobscured",
  );
  await press("Enter");
  await page.waitForSelector(form, { visible: true });
  await page.waitForFunction(() =>
    document.activeElement.closest("[role=dialog]"),
  );
  await page.evaluate(async () => {
    await Promise.all(
      document
        .querySelector("[role=dialog]")
        .getAnimations()
        .map((a) => a.finished),
    );
  });
  assert.equal(await page.$$(dialog).then((els) => els.length), 1);
  await accessibility(page, dialog);
  assert.ok(
    await page.$eval(
      dialog,
      (el, f) =>
        el.innerText.includes(f.privacy) &&
        el.scrollWidth <= el.clientWidth + 1,
      f,
    ),
  );
  if (width === 375 || width === 1440)
    await page.screenshot({
      path: output + "/" + lang + "-" + width + "-" + theme + "-form.png",
    });
  await page.focus(submit);
  await press("Tab");
  await focus(dialog + " button");
  assert.ok(
    await page.evaluate(
      () =>
        document.activeElement.closest("[role=dialog]") &&
        !document.activeElement.closest("form"),
    ),
  );
  await activate(page, submit);
  await focus(field("name"));
  assert.equal(
    await page.$$eval(
      form + " [aria-invalid=true]",
      (els) =>
        els.filter(
          (e) =>
            document
              .getElementById(e.getAttribute("aria-describedby"))
              ?.getClientRects().length,
        ).length,
    ),
    5,
  );
  await accessibility(page, dialog);
  const measured = await contrast(page);
  for (const part of ["error", "placeholder", "privacy", "optional"]) {
    assert.ok(measured[part]?.ratio >= 4.5, `${part} contrast in ${theme}`);
  }
  console.log("CONTRAST", JSON.stringify({ lang, width, theme, ...measured }));
  if (width === 375)
    await page.screenshot({
      path: `${output}/${lang}-${width}-${theme}-validation.png`,
    });
  const name = marker + " + تست";
  const body = "Plan + & # ? %\nفایل نمونه\nBcc: extra@example.test";
  const email = "synthetic+test@example.test";
  await page.keyboard.type("   ");
  await press("Enter");
  await focus(field("name"));
  await page.keyboard.sendCharacter(name);
  await press("Tab");
  await focus(field("email"));
  await page.keyboard.type("invalid");
  await press("Enter");
  await focus(field("email"));
  assert.equal(
    await page.$eval("#error-email", (el) => el.textContent.trim()),
    f.invalidEmail,
  );
  await accessibility(page, dialog);
  await page.keyboard.down("Control");
  await press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(email);
  await press("Tab");
  await focus(field("profession"));
  await page.keyboard.type("Research");
  await press("Tab");
  await focus(field("service"));
  assert.equal(
    await page.$$eval("#consulting-service option", (els) => els.length),
    8,
  );
  await press("End");
  assert.equal(await page.$eval(field("service"), (el) => el.value), "unsure");
  await press("Tab");
  await focus(field("challenge"));
  await page.keyboard.sendCharacter(body);
  for (const key of ["familiarity", "engagement", "context"]) {
    await press("Tab");
    await focus(field(key));
  }
  await press("Tab");
  await focus(submit);
  assert.ok(
    await page.$eval(submit, (el) => {
      const r = el.getBoundingClientRect();
      return (
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest("button") === el
      );
    }),
    "submit visible",
  );
  await press("Enter");
  await page.waitForSelector("#consulting-preview", { visible: true });
  await focus("#consulting-review h3");
  assert.deepEqual(await drafts(), []);
  assert.equal(await page.evaluate(() => window.qa.copies.length), 0);
  assert.equal(
    await page.$eval("#consulting-review bdi", (el) => el.textContent.trim()),
    recipient,
  );
  assert.ok(
    await page.$eval(
      "#consulting-draft-instructions",
      (el, manual) => el.textContent.includes(manual),
      f.manual,
    ),
  );
  await accessibility(page, dialog);
  const guidance = (await contrast(page)).secondary;
  assert.ok(guidance.ratio >= 4.5);
  console.log(
    "CONTRAST guidance",
    JSON.stringify({ lang, width, theme, ...guidance }),
  );
  if (width === 375) {
    await page.screenshot({
      path: `${output}/${lang}-${width}-${theme}-preview.png`,
    });
  }
  await page.keyboard.press("Tab");
  await focus("#consulting-preview");
  await page.keyboard.press("Tab");
  await focus(draftButton);
  await press("Enter");
  const links = await drafts();
  assert.equal(links.length, 1);
  const draft = new URL(links[0]);
  assert.equal(draft.protocol, "mailto:");
  assert.equal(draft.pathname, recipient);
  assert.deepEqual([...draft.searchParams.keys()], ["subject", "body"]);
  assert.equal(draft.searchParams.get("subject"), f.subject);
  const expected = [
    f.draftLabels.name + ": " + name,
    f.draftLabels.email + ": " + email,
    f.draftLabels.profession + ": Research",
    f.draftLabels.service + ": " + f.unsure,
    f.draftLabels.challenge + ": " + body,
  ].join("\n");
  assert.ok(
    draft.searchParams.get("body") === expected.replaceAll("\n", "\r\n"),
    "exact decoded body",
  );
  const preview = () => page.$eval("#consulting-preview", (el) => el.value);
  assert.ok((await preview()) === expected);
  assert.equal(await messages(), "");
  await activate(page, copy);
  assert.equal(await messages(), f.copied);
  assert.ok(
    await page.evaluate(
      () =>
        window.qa.copies[0].replaceAll("\r\n", "\n") ===
        document.querySelector("#consulting-preview").value,
    ),
  );
  await page.evaluate(() => {
    window.qa.mode = "denied";
  });
  await activate(page, copy);
  assert.equal(await messages(), f.failed);
  await accessibility(page, dialog);
  await activate(page, edit);
  await focus(field("name"));
  await page.$eval(field("service"), (el) => {
    el.add(new Option("Unknown", "invalid"));
    el.value = "invalid";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await activate(page, submit);
  await focus(field("service"));
  assert.equal(
    await page.$eval("#error-service", (el) => el.textContent.trim()),
    f.invalid,
  );
  await page.select(field("service"), "workflow");
  await page.select(field("familiarity"), "regular");
  await page.select(field("engagement"), "review");
  const fill = async (text) =>
    page.$eval(
      "#consulting-context",
      (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      },
      text,
    );
  const long =
    lang === "fa"
      ? "کار ".repeat(299) + "تمام"
      : "Plan & review ".repeat(85) + "all tasks.";
  await fill(long + "!");
  await activate(page, submit);
  await focus(field("context"));
  assert.equal(
    await page.$eval("#error-context", (el) => el.textContent.trim()),
    f.limit.replace("{max}", "1200"),
  );
  await fill(long);
  if (lang === "en")
    await page.$eval(
      field("challenge"),
      (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      },
      body + "\n" + long.slice(0, 800),
    );
  await activate(page, submit);
  assert.ok(
    await page.$eval(
      "#consulting-draft-instructions",
      (el, value) => el.textContent.includes(value),
      f.long,
    ),
  );
  assert.equal((await drafts()).length, 1);
  await accessibility(page, dialog);
  const full = await preview();
  const service = await page.$eval(field("service"), (el) =>
    el.selectedOptions[0].textContent.trim(),
  );
  const longBody = lang === "en" ? body + "\n" + long.slice(0, 800) : body;
  assert.equal(
    full,
    [
      f.draftLabels.name + ": " + name,
      f.draftLabels.email + ": " + email,
      f.draftLabels.profession + ": Research",
      f.draftLabels.service + ": " + service,
      f.draftLabels.challenge + ": " + longBody,
      f.draftLabels.familiarity + ": " + f.regular,
      f.draftLabels.engagement + ": " + f.review,
      f.draftLabels.context + ": " + long,
    ].join("\n"),
  );
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await activate(page, copy);
  assert.equal(await messages(), f.failed);
  await accessibility(page, dialog);
  assert.ok((await preview()) === full);
  assert.ok(
    await page.$eval("#consulting-preview", (el) => {
      el.select();
      return el.selectionEnd === el.value.length;
    }),
  );
  if (width === 375) {
    await page.$eval("#consulting-draft-instructions", (el) =>
      el.scrollIntoView({ block: "start" }),
    );
    await settle(page);
    await page.screenshot({
      path: `${output}/${lang}-${width}-${theme}-long-inquiry.png`,
    });
  }
  await activate(page, draftButton);
  const subjectOnly = new URL((await drafts())[1]);
  assert.equal(subjectOnly.protocol, "mailto:");
  assert.equal(subjectOnly.pathname, recipient);
  assert.deepEqual([...subjectOnly.searchParams], [["subject", f.subject]]);
  assert.ok((await preview()) === full);
  assert.ok(
    await page.$eval(
      "#consulting-name",
      (el, expected) => el.value.trim() === expected,
      name,
    ),
  );
  const surfaces = await page.evaluate(() =>
    JSON.stringify([
      location.href,
      localStorage,
      sessionStorage,
      window.qa.events,
    ]),
  );
  assert.ok(
    !hasInquiryData(surfaces),
    "Private input leaked outside the dialog",
  );
  assert.ok(
    await page.$eval(
      dialog,
      (el) =>
        !/submitted|message received|ارسال شد|دریافت شد/i.test(el.innerText),
    ),
  );
  await press("Escape");
  await page.waitForSelector(dialog, { hidden: true });
  await focus(request);
  console.log("PASS inquiry", lang, width);
}

async function realisticPersian(page, labels, theme) {
  const f = labels.consulting.form;
  const intro =
    "هر هفته چند فایل فروش را بررسی می‌کنم و گزارش واحدی برای تیم آماده می‌کنم. می‌خواهم زمان تهیه گزارش کمتر شود.";
  const details =
    " داده‌ها در قالب اکسل و ایمیل هستند. باید اختلاف ردیف‌ها مشخص شود و همکارم بتواند نتیجه را بازبینی کند.";
  const more =
    " ترجیح می‌دهم ابتدا روی یک گزارش آزمایشی کار کنیم. لازم است مراحل تهیه گزارش مستند باشد تا در صورت تغییر قالب فایل بتوانیم آن را به‌روزرسانی کنیم. داشتن فهرستی از خطاهای رایج هم برای آموزش همکاران مفید است. اگر روشی برای ثبت اصلاحات داشته باشیم، پیگیری تغییرات و کنترل نسخه‌ها هم ساده‌تر می‌شود.";
  await activate(page, request);
  await page.waitForSelector(submit, { visible: true });
  await page.evaluate(() => {
    window.qa.mode = "ok";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(text) {
          window.qa.copies.push(text);
        },
      },
    });
  });
  const start = await page.evaluate(() => window.qa.drafts.length);
  let count = start;
  for (const challenge of [intro, intro + details, intro + details + more]) {
    for (const optional of [false, true]) {
      const inputs = {
        name: "نمونه آزمایشی " + marker,
        email: "synthetic+test@example.test",
        profession: "مدیریت فروش",
        challenge,
        context: optional
          ? "ترجیح می‌دهم ابتدا ابزارهای فعلی تیم را بررسی کنیم."
          : "",
      };
      for (const [field, value] of Object.entries(inputs)) {
        await page.$eval(
          "#consulting-" + field,
          (el, value) => {
            el.value = value;
            el.dispatchEvent(new Event("input", { bubbles: true }));
          },
          value,
        );
      }
      await page.select("#consulting-service", "workflow");
      await page.select(
        "#consulting-familiarity",
        optional ? "occasional" : "",
      );
      await page.select("#consulting-engagement", optional ? "review" : "");
      const service = await page.$eval(
        "#consulting-service",
        (el) => el.selectedOptions[0].label,
      );
      const values = {
        name: inputs.name,
        email: inputs.email,
        profession: inputs.profession,
        service,
        challenge,
        ...(optional
          ? {
              familiarity: f.occasional,
              engagement: f.review,
              context: inputs.context,
            }
          : {}),
      };
      const makeBody = (labels) =>
        Object.entries(values)
          .map(([field, value]) => labels[field] + ": " + value)
          .join("\r\n");
      const expected = makeBody(f.draftLabels);
      const encodedLength = (subject, body) =>
        `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
          .length;
      const previousLength = encodedLength(
        "درخواست مشاوره هوش مصنوعی و بهره‌وری دیجیتال",
        makeBody(f),
      );
      const length = encodedLength(f.subject, expected);
      assert.ok(length < previousLength);
      const fits = length <= 2000;
      const copyCount = await page.evaluate(() => window.qa.copies.length);
      await activate(page, submit);
      await page.waitForSelector("#consulting-preview", { visible: true });
      assert.equal(await page.evaluate(() => window.qa.drafts.length), count);
      assert.equal(
        await page.evaluate(() => window.qa.copies.length),
        copyCount,
      );
      assert.equal(
        await page.$eval("#consulting-preview", (el) => el.value),
        expected.replaceAll("\r\n", "\n"),
      );
      assert.equal(
        await page.$eval(draftButton, (el) => el.textContent.trim()),
        fits ? f.open : f.openBlank,
      );
      assert.ok(
        await page.$eval(
          "#consulting-draft-instructions",
          (el, txt) => el.innerText.includes(txt),
          fits ? f.manual : f.long,
        ),
      );
      await activate(page, copy);
      assert.equal(
        await page.evaluate(() => window.qa.copies.at(-1)),
        expected,
      );
      await activate(page, draftButton);
      const drafts = await page.evaluate(() => window.qa.drafts);
      assert.equal(drafts.length, ++count);
      const uri = new URL(drafts.at(-1));
      assert.equal(uri.pathname, recipient);
      assert.deepEqual(
        [...uri.searchParams],
        [["subject", f.subject], ...(fits ? [["body", expected]] : [])],
      );
      console.log(
        "URI",
        JSON.stringify({
          theme,
          challengeChars: [...challenge].length,
          optional,
          previousLength,
          length,
          mailto: fits ? "full" : "subject-only",
        }),
      );
      await activate(page, edit);
    }
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(dialog, { hidden: true });
}

async function legacy(page, lang) {
  // Only the in-memory client config changes after hydration. The provider never loads.
  await page.evaluate(() => {
    const app =
      document.querySelector("#__nuxt").__vue_app__.config.globalProperties
        .$nuxt;
    app.$config.public.loadPlausible = "true";
    window.plausible = (...args) => window.qa.events.push(args);
  });
  await activate(page, "#mentorship-tab");
  await state(page, "#mentorship");
  await activate(page, '#mentorship-panel a[href^="mailto:"]');
  assert.deepEqual(await page.evaluate(() => window.qa.events), [
    ["Mentorship Inquiry", { props: { locale: lang } }],
  ]);
  await activate(page, "#hero button");
  await page.waitForSelector(dialog + ' a[href^="mailto:"]', { visible: true });
  await activate(page, dialog + ' a[href^="mailto:"]');
  const links = await page.evaluate(() => window.qa.drafts.slice(-2));
  for (const [index, subject] of [
    "Mentorship fit discussion",
    "Frontend project inquiry",
  ].entries()) {
    const url = new URL(links[index]);
    assert.equal(url.pathname, recipient);
    assert.equal(url.searchParams.get("subject"), subject);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(dialog, { hidden: true });
  await activate(page, "#ai-consulting-tab");
  await state(page, "#ai-consulting");
  await page.evaluate(() => {
    window.qa.drafts = [];
    window.qa.events = [];
  });
}

try {
  console.log(await browser.version());
  console.log(
    process.env.ST07_AXE_PATH
      ? "axe enabled for consulting states"
      : "axe NOT RUN (ST07_AXE_PATH not set)",
  );
  for (const path of ["/sitemap.xml", "/blog/rss.xml", "/fa/blog/rss.xml"]) {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200);
    assert.doesNotMatch(
      await res.text(),
      /#(?:ai-consulting|mentorship)(?:<|"|\s)/,
    );
  }
  for (const lang of ["en", "fa"]) {
    const fa = lang === "fa";
    const home = fa ? "/fa" : "/";
    const labels = JSON.parse(
      await readFile(
        new URL("../i18n/locales/" + lang + ".json", import.meta.url),
        "utf8",
      ),
    );
    for (const [width, theme] of [
      [1440, "light"],
      [375, "dark"],
      [320, "light"],
      [768, "dark"],
      [320, "dark"],
      [768, "light"],
      [375, "light"],
      [1440, "dark"],
    ]) {
      const context = await browser.createBrowserContext();
      try {
        const page = await setup(context, width, theme);
        if (width === 1440 && theme === "light")
          await raw(page, home, fa, labels);
        await ready(page, home + "#ai-consulting");
        await state(page, "#ai-consulting");
        await page.waitForFunction(() => {
          const icons = [
            ...document.querySelectorAll("#ai-consulting-panel ul h4 > span"),
          ];
          return (
            icons.length === 6 &&
            icons.every(
              (el) =>
                el.offsetWidth > 0 && getComputedStyle(el).maskImage !== "none",
            )
          );
        });
        assert.equal(
          await page.evaluate(() =>
            document.documentElement.classList.contains("dark"),
          ),
          theme === "dark",
        );
        assert.equal(
          await page.evaluate(() => typeof window.plausible),
          "undefined",
        );
        if (
          (width === 1440 && theme === "light") ||
          (width === 375 && theme === "dark")
        ) {
          await page.screenshot({
            path: output + "/" + lang + "-" + width + ".png",
          });
          await ready(page);
          await state(page, "#ai-consulting");
          await navigation(page, home, fa, labels, width);
          // Leave the document so this is a cold deep link, not a same-hash no-op.
          await page.goto("about:blank");
          await ready(page, home + "#mentorship");
          await state(page, "#mentorship");
          await legacy(page, lang);
        }
        await inquiry(page, labels, lang, width, theme);
        await mobileDiscovery(page, labels, lang, width, theme);
        if (fa && width === 375) await realisticPersian(page, labels, theme);
        assert.deepEqual(await page.evaluate(() => window.qa.events), []);
        console.log("PASS controls", lang, width, theme);
      } finally {
        await context.close();
      }
    }
  }
  console.log("AXE completed scans:", axeScans);
  if (process.env.ST07_AXE_PATH) assert.ok(axeScans > 0);
  assert.deepEqual([...issues], []);
} finally {
  await browser.close();
}
