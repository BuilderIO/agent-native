import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  copyFileSync,
  appendFileSync,
} from "node:fs";
import path from "node:path";

import { chromium, webkit, type Locator } from "playwright";

import { APPEARANCES } from "./results.ts";
import { storyPage, story } from "./story-page.ts";

const [directory, output, baseline, engine = "chromium"] =
  process.argv.slice(2);
if (
  !directory ||
  !output ||
  !baseline ||
  !["chromium", "webkit"].includes(engine)
)
  throw new Error(
    "Expected static Storybook, output directory, baseline directory and optional engine",
  );
mkdirSync(output, { recursive: true });
const scenes = {
  layers: "Select Nav in Layers and inspect its frame",
  presets: "Choose a width preset in the inspector",
  resize: "Apply 50% and check the resized frame",
  mixed: "Inspect 100 layers with different widths",
  invalid: "Enter a width larger than the parent",
  recovered: "Correct the width and commit",
  narrow: "Focus Width in a narrow RTL workspace",
};
const changes: string[] = [];
const digest = createHash("sha256");
const rows: string[] = [];

async function visible(target: Locator) {
  await target.waitFor();
  const problem = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (
      r.left < 0 ||
      r.top < 0 ||
      r.bottom > innerHeight ||
      r.right > innerWidth
    )
      return "outside viewport";
    if (el.scrollWidth > el.clientWidth + 1) return "horizontal overflow";
    const hit = document.elementFromPoint(
      r.x + r.width / 2,
      r.y + r.height / 2,
    );
    return hit && el.contains(hit) ? null : "covered or clipped";
  });
  assert.equal(problem, null, target + " " + problem);
}

const browser = await (engine === "webkit" ? webkit : chromium).launch();
try {
  assert.notEqual(
    path.resolve(output),
    path.resolve(baseline),
    "Review output would overwrite its own baseline",
  );
  const { page, errors } = await storyPage(browser, directory);
  const comparator = await browser.newPage();
  async function matches(previous: Buffer, current: Buffer) {
    if (previous.equals(current)) return true;
    return comparator.evaluate(
      async ([before, after]) => {
        const decode = async (encoded: string) => {
          const img = new Image();
          img.src = "data:image/png;base64," + encoded;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Missing 2D canvas");
          context.drawImage(img, 0, 0);
          return context.getImageData(0, 0, canvas.width, canvas.height);
        };
        const [a, b] = await Promise.all([decode(before), decode(after)]);
        if (a.width !== b.width || a.height !== b.height) return false;
        let rounding = 0;
        for (let i = 0; i < a.data.length; i += 4) {
          let delta = 0;
          for (let c = i; c < i + 4; c++)
            delta = Math.max(delta, Math.abs(a.data[c] - b.data[c]));
          if (delta > 8 || (delta && ++rounding > 25)) return false;
        }
        return true;
      },
      [previous.toString("base64"), current.toString("base64")],
    );
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  const width = page.getByRole("textbox", { name: "Width", exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (const appearance of APPEARANCES) {
    const globals = "appearance:" + appearance;
    const captured = new Set<string>();
    async function capture(scene: keyof typeof scenes) {
      assert(!captured.has(scene));
      const file = scene + "-" + appearance + ".png";
      await page.mouse.move(1, 1);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      });
      assert(
        await page
          .locator("[data-storybook-stage]")
          .evaluate(
            (stage, mode) =>
              stage.classList.contains(mode) &&
              document.documentElement.scrollWidth <= innerWidth,
            appearance,
          ),
        file + " theme or page overflow",
      );
      const png = await page.screenshot({
        animations: "disabled",
        caret: "hide",
        path: path.join(output, file),
      });
      const before = path.join(baseline, file);
      const found = existsSync(before);
      const changed = !found || !(await matches(readFileSync(before), png));
      if (changed) changes.push(file);
      if (found && changed)
        copyFileSync(before, path.join(output, "before-" + file));
      digest.update(file).update(png);
      rows.push(
        `<figure data-mode="${appearance}" data-scene="${scene}"><figcaption>${scenes[scene]} · ${appearance} · ${found ? (changed ? "changed" : "matched") : "new"}</figcaption><a href="${file}"><img src="${file}" alt="${scenes[scene]}"></a>${changed && found ? '<details><summary>Show previous</summary><img src="before-' + file + '" alt="Previous rendering"></details>' : ""}</figure>`,
      );
      captured.add(scene);
    }
    await page.setViewportSize({ width: 1280, height: 832 });
    await story(page, "patterns-editor-workspace--design", globals);
    const nav = page.getByRole("treeitem", { name: "Nav", exact: true });
    await nav.click();
    assert.equal(await nav.getAttribute("aria-selected"), "true");
    const frame = button("Select Nav");
    assert.equal(await frame.getAttribute("aria-pressed"), "true");
    assert.equal(await width.inputValue(), "1280");
    for (const el of [
      nav,
      width,
      button("Width presets"),
      button("Fill styles"),
    ])
      await visible(el);
    const initial = await frame.boundingBox();
    assert(initial);
    await capture("layers");
    await button("Width presets").click();
    const half = page.getByRole("menuitem", { name: "50%", exact: true });
    await visible(half);
    await visible(page.getByRole("menu"));
    const popup = await page.getByRole("menu").boundingBox();
    const field = await page
      .locator(".input")
      .filter({ has: width })
      .boundingBox();
    assert(
      popup &&
        field &&
        popup.x >= field.x - 1 &&
        popup.x + popup.width <= field.x + field.width + 1,
      "Preset menu covers adjacent properties " +
        JSON.stringify({ field, popup }),
    );
    await capture("presets");
    await half.click();
    await half.waitFor({ state: "hidden" });
    assert.equal(await width.inputValue(), "640");
    const resized = await frame.boundingBox();
    assert(resized && Math.abs(resized.width - initial.width / 2) < 1);
    const links = button("Select Links");
    const linksBounds = await links.boundingBox();
    const login = await frame.getByText("Log in").boundingBox();
    assert(
      linksBounds && login && linksBounds.x + linksBounds.width <= login.x,
      "Resized links overlap Log in",
    );
    await capture("resize");
    await button("Undo").click();
    assert.equal(await width.inputValue(), "1280");
    assert.deepEqual(await frame.boundingBox(), initial);

    await story(page, "patterns-editor-workspace--mixed-selection", globals);
    await width.waitFor();
    assert.equal(
      await page.getByTestId("selected-count").innerText(),
      "100 selected",
    );
    assert.equal(await width.getAttribute("placeholder"), "Mixed");
    await width.focus();
    await visible(width);
    await capture("mixed");
    await width.fill("512");
    await width.press("Enter");
    assert.equal(await width.inputValue(), "512");
    await button("Undo").click();
    assert.equal(await width.inputValue(), "");
    assert(await button("Undo").isDisabled());

    await page.setViewportSize({ width: 800, height: 520 });
    await story(page, "patterns-layout-properties--validation", globals);
    await width.fill("400");
    const alert = page.getByRole("alert");
    await visible(alert);
    assert.equal(
      await alert.innerText(),
      "Width exceeds the 320 px parent frame.",
    );
    assert.equal(await width.getAttribute("aria-invalid"), "true");
    await visible(width);
    const cover = page.getByRole("img", { name: "Layered paper cutout" });
    await cover.evaluate(async (el) => {
      if (!(el instanceof HTMLImageElement)) throw new Error("Missing cover");
      await el.decode();
    });
    assert.equal((await cover.boundingBox())?.width, 160);
    const gap = await alert.evaluate((el) => {
      const field = el.parentElement?.querySelector(".number-field");
      if (!field) throw new Error("Missing numeric field");
      return (
        el.getBoundingClientRect().top - field.getBoundingClientRect().bottom
      );
    });
    assert(gap >= 4, "Error touches the field border: " + gap);
    await capture("invalid");
    await width.fill("200");
    await width.press("Enter");
    assert.equal(await alert.textContent(), "");
    assert.equal(await width.inputValue(), "200");
    assert.equal(await width.getAttribute("aria-invalid"), null);
    assert.equal((await cover.boundingBox())?.width, 200);
    await capture("recovered");
    await button("Undo").click();
    assert.equal((await cover.boundingBox())?.width, 160);

    await page.setViewportSize({ width: 390, height: 844 });
    await story(
      page,
      "patterns-editor-workspace--dockable",
      globals + ";direction:rtl",
    );
    await page.getByRole("tab", { name: "Inspector", exact: true }).click();
    await width.focus();
    await width.scrollIntoViewIfNeeded();
    await visible(width);
    await visible(button("Width presets"));
    assert.equal(
      await width.evaluate((el) => {
        const inspector = el.closest(".workspace-inspector");
        if (!inspector) throw new Error("Width field is outside the inspector");
        return getComputedStyle(inspector).direction;
      }),
      "rtl",
    );
    assert(await width.evaluate((el) => el === document.activeElement));
    await capture("narrow");
    assert.deepEqual([...captured], Object.keys(scenes));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
const fingerprint = digest.digest("hex");
console.log(
  engine,
  rows.length,
  "captures",
  changes.length,
  "for review",
  fingerprint,
  changes,
);
writeFileSync(
  path.join(output, "index.html"),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Editor review</title><style>body{font:15px system-ui;margin:auto;max-width:1280px;color-scheme:dark;background:Canvas;color:CanvasText;padding:24px}figure{margin:32px 0}figcaption,summary{padding-block:12px}img{max-width:100%;display:block;margin:auto}code{overflow-wrap:anywhere}</style><h1>Editor review</h1><p>${changes.length} of ${rows.length} screens need review. Inspect focus, alignment, selection, overlay placement and recovery before approving.</p><code>${fingerprint}</code>${rows.join("")}</html>`,
);
if (process.env.GITHUB_OUTPUT)
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `editor_changes=${changes.length}\n`,
  );
