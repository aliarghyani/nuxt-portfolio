import assert from "node:assert/strict";

export async function inspectCopyLayout(pre) {
  const layout = await pre.evaluate((block) => {
    const button = block.previousElementSibling;
    const code = block.querySelector(":scope > code");
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const line = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent.search(/\S/);
      if (start < 0) continue;
      const end = node.textContent.indexOf("\n", start);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end < 0 ? node.length : end);
      for (const rect of range.getClientRects()) {
        if (
          rect.width &&
          (!line.length || Math.abs(rect.top - line[0].top) < 1)
        )
          line.push(rect.toJSON());
      }
      if (
        end >= 0 ||
        (line.length && range.getBoundingClientRect().top > line[0].top + 1)
      )
        break;
    }
    const control = button.getBoundingClientRect().toJSON();
    const overlaps = (rect) =>
      Math.min(control.right, rect.right) > Math.max(control.left, rect.left) &&
      Math.min(control.bottom, rect.bottom) > Math.max(control.top, rect.top);
    const header = button.previousElementSibling;
    const range = document.createRange();
    if (header) range.selectNodeContents(header);
    return {
      control,
      line,
      filename: header?.textContent.trim() ?? null,
      filenameOverlap: header
        ? [...range.getClientRects()].some(overlaps)
        : false,
      overlaps: line.some(overlaps),
      focused: button.matches(":focus-visible"),
      opacity: getComputedStyle(button).opacity,
      position: getComputedStyle(button).position,
      blockTop: block.getBoundingClientRect().top,
      parentTop: block.parentElement.getBoundingClientRect().top,
      preMargin: getComputedStyle(block).marginBlockStart,
      prePadding: getComputedStyle(block).paddingBlockStart,
      outline: getComputedStyle(button).outline,
      shadow: getComputedStyle(button).boxShadow,
      siblings: [...block.parentElement.children].map((el) => el.tagName),
      rootClasses: block.parentElement.className,
      hover: matchMedia("(hover: hover)").matches,
      direction: getComputedStyle(block.parentElement).direction,
    };
  });
  return layout;
}

export function assertCopyLayout(layout) {
  assert.ok(
    layout.line.length,
    "First readable code line has no text rectangles",
  );
  assert.equal(layout.opacity, "1", "Copy control must be visible");
  assert.equal(
    layout.focused,
    true,
    "Copy control needs keyboard-visible focus",
  );
  assert.equal(
    layout.overlaps,
    false,
    "Copy control overlaps the first code line",
  );
  assert.equal(
    layout.filenameOverlap,
    false,
    "Copy control overlaps the filename",
  );
}
