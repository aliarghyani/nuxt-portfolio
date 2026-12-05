import assert from "node:assert/strict";
import { projectAnchor } from "../../shared/publishing/projects.mjs";

// Inspect the rendered document after a real navigation, including same-component transitions.
export async function checkPublicationNavigation(page, base, publications) {
  await page.setViewport({ width: 1280, height: 840 });
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  const ready = async (file) => {
    await page.waitForFunction(
      (path, title) =>
        location.pathname === path &&
        document.querySelector("h1")?.textContent.trim() === title &&
        document.querySelector(".language-select:not([disabled])") &&
        !document.documentElement.classList.contains("locale-switching"),
      {},
      file.route,
      file.data.title,
    );
  };
  const open = async (file) => {
    await page.goto(new URL(file.route, base).href, {
      waitUntil: "domcontentloaded",
    });
    await ready(file);
  };
  const clickLink = async (href) => {
    const link = await page.$('main a[href="' + href + '"]');
    assert.ok(link, "missing navigation link " + href);
    await link.evaluate((el) => el.click());
  };
  const article = publications.find(
    (f) => f.route === "/blog/nuxt-ui-components",
  );
  await open(article);
  const adjacent = await page.$("main nav.mt-12 a[href]");
  assert.ok(adjacent);
  const nextPath = await adjacent.evaluate((el) => el.getAttribute("href"));
  const next = publications.find((f) => f.route === nextPath);
  assert.ok(next);
  await adjacent.click();
  await ready(next);
  const contact = await page.$('main a[href="/resume"] + button');
  assert.ok(contact, "missing publication contact button");
  await contact.focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector('[role="dialog"]', { visible: true });
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    (el) =>
      document.activeElement === el &&
      !document.querySelector('[role="dialog"][data-state="open"]'),
    {},
    contact,
  );
  console.log("PASS article navigation and keyboard contact focus restoration");

  const flow = publications.find((f) => f.route === "/blog/rehearsal-flow");
  if (flow) {
    const study = publications.find(
      (f) => f.route === "/case-studies/nuxt-portfolio",
    );
    const peer = publications.find(
      (f) =>
        f.locale === "fa" && f.data.translationId === study.data.translationId,
    );
    await open(flow);
    await clickLink(study.route);
    await ready(study);
    for (const target of [peer, study]) {
      const trigger = await page.evaluateHandle(() =>
        [...document.querySelectorAll(".language-select:not([disabled])")].find(
          (el) => el.getBoundingClientRect().width > 0,
        ),
      );
      await trigger.asElement().focus();
      await page.keyboard.press("Enter");
      await page.waitForSelector('[role="listbox"] [role="option"]', {
        visible: true,
      });
      const listbox = await trigger
        .asElement()
        .evaluate((el) => el.getAttribute("aria-controls"));
      const options = await page.$$('[id="' + listbox + '"] [role="option"]');
      assert.equal(options.length, 2);
      // Wait for the listbox opening transition before reading pointer coordinates.
      await new Promise((resolve) => setTimeout(resolve, 200));
      const box = await options[target.locale === "fa" ? 1 : 0].boundingBox();
      assert.ok(box);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await ready(target);
    }
    for (const target of publications.filter(
      (f) => f.kind === "case-studies" && f.data.project,
    )) {
      await open(target);
      const anchor = projectAnchor(target.data.project);
      const home = target.locale === "fa" ? "/fa" : "/";
      await clickLink(home + "#" + anchor);
      await page.waitForFunction(
        (id, path) => {
          const card = document.getElementById(id)?.getBoundingClientRect();
          return (
            location.pathname === path &&
            location.hash === "#" + id &&
            card &&
            card.bottom > 0 &&
            card.top < innerHeight
          );
        },
        {},
        anchor,
        home,
      );
    }
    console.log(
      "PASS article to study, both study locale switches and visible project destination",
    );
    await open(study);
  }
  // Use Vue Router to exercise the in-app 404; a document reload would only test SSR.
  await page.evaluate(() =>
    document
      .getElementById("__nuxt")
      .__vue_app__.config.globalProperties.$router.push(
        "/blog/missing-publication-r1",
      ),
  );
  await page.waitForFunction(
    () =>
      location.pathname === "/blog/missing-publication-r1" &&
      document.querySelector("h1")?.textContent.trim() === "404",
  );
  console.log("PASS missing publication after client navigation");
}
