import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { chromium, webkit } from "@playwright/test";

const {
  values: { browser: engine },
} = parseArgs({
  options: { browser: { type: "string", default: "chromium" } },
});
assert.ok(engine === "chromium" || engine === "webkit");
const browser = await { chromium, webkit }[engine].launch();
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const button =
    '<button class="button" data-size="md" data-color="accent" data-variant="solid">Save</button>';
  await page.setContent(`
    <main>${button}</main>
    <section data-design-system>
      ${button}
      <div data-design-content>${button}</div>
    </section>
    <aside data-design-system class="dark" data-density="compact" data-radius="full" dir="rtl">
      ${button}
      <div data-design-system class="light" dir="ltr">${button}</div>
    </aside>
  `);
  const read = () =>
    page.locator("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const css = getComputedStyle(button);
        return {
          height: css.height,
          radius: css.borderRadius,
          foreground: css.color,
          background: css.backgroundColor,
          canvas: css.getPropertyValue("--surface-canvas"),
          density: css.getPropertyValue("--density"),
          direction: css.getPropertyValue("--_inline-direction"),
        };
      }),
    );
  const before = await read();
  const hostBefore = before.at(0),
    artBefore = before.at(2);
  await page.addStyleTag({
    path: resolve(import.meta.dirname, "../dist/editor.css"),
  });
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
  const after = await read();
  const host = after.at(0),
    light = after.at(1),
    art = after.at(2),
    dark = after.at(3),
    inherited = after.at(4);
  assert.ok(host && light && art && dark && inherited && artBefore);
  assert.deepEqual(host, hostBefore);
  assert.equal(art.height, artBefore.height);
  assert.equal(art.background, artBefore.background);
  assert.equal(light.height, "24px");
  assert.ok(light.canvas && dark.canvas);
  assert.notEqual(dark.canvas, light.canvas);
  assert.notEqual(light.background, host.background);
  assert.notEqual(dark.radius, light.radius);
  assert.equal(dark.direction, "-1");
  assert.equal(dark.density, "compact");
  assert.equal(inherited.direction, "1");
  assert.equal(inherited.canvas, light.canvas);
  assert.equal(inherited.radius, dark.radius);
  assert.equal(inherited.density, dark.density);
  const ratios = await page.evaluate(() => {
    const ctx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Missing 2D canvas");
    function luminance(css: string) {
      if (!ctx || !CSS.supports("color", css))
        throw new Error("Invalid color: " + css);
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const pixel = ctx.getImageData(0, 0, 1, 1).data;
      const r = pixel.at(0),
        g = pixel.at(1),
        b = pixel.at(2),
        a = pixel.at(3);
      if (r === undefined || g === undefined || b === undefined || a !== 255)
        throw new Error("Expected opaque color: " + css);
      const lin = (n: number) =>
        n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4;
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    }
    function contrast(a: string, b: string) {
      const x = luminance(a),
        y = luminance(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    }
    return ["light", "dark"].map((mode) => {
      const region = document.createElement("div");
      region.className = mode;
      region.setAttribute("data-design-system", "");
      region.style.backgroundColor = "var(--surface-nav)";
      region.innerHTML =
        '<span class="switch" data-variant="surface" data-checked><span class="switch-thumb" data-checked></span></span><span style="color:var(--line-focus)"></span><span style="color:var(--fg-subtle)"></span>';
      document.body.append(region);
      const track = region.children.item(0),
        ring = region.children.item(1),
        muted = region.children.item(2);
      const thumb = track?.firstElementChild;
      if (!track || !thumb || !ring || !muted)
        throw new Error("Incomplete contrast fixture");
      const surface = getComputedStyle(region).backgroundColor;
      const result = {
        mode,
        focus: contrast(getComputedStyle(ring).color, surface),
        secondary: contrast(getComputedStyle(muted).color, surface),
        thumb: contrast(
          getComputedStyle(track).backgroundColor,
          getComputedStyle(thumb).backgroundColor,
        ),
      };
      region.remove();
      return result;
    });
  });
  for (const row of ratios) {
    const detail = JSON.stringify(row);
    assert(row.focus >= 3, detail);
    assert(row.secondary >= 4.5, detail);
    assert(row.thumb >= 3, detail);
  }
  console.log(ratios);
  const full = await read();
  const focused = resolve(import.meta.dirname, "../dist/editor");
  const css =
    readFileSync(resolve(focused, "base.css"), "utf8") +
    readFileSync(resolve(focused, "components/button.css"), "utf8").replaceAll(
      /@import "(.+?)";/g,
      (_, path: string) =>
        readFileSync(resolve(focused, "components", path), "utf8"),
    );
  await page
    .locator("style")
    .evaluateAll((styles) => styles.forEach((style) => style.remove()));
  await page.addStyleTag({ content: css });
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
  assert.deepEqual(await read(), full);
  assert.deepEqual(errors, []);
  console.log(
    `${engine} verified host isolation, artwork, direction and nested editor themes.`,
  );
} finally {
  await browser.close();
}
