import { chromium, type Page } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedBridge(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("resize-anchor"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

function corners(page: Page, id = "layer") {
  return page.locator(`#${id}`).evaluate((layer) => {
    const box = layer.getBoundingClientRect();
    return {
      left: Math.round(box.left),
      top: Math.round(box.top),
      right: Math.round(box.right),
      bottom: Math.round(box.bottom),
    };
  });
}

async function drag(page: Page, handle: string, dx: number, dy: number) {
  const grip = await page.locator(handle).boundingBox();
  if (!grip) throw new Error(`no resize handle at ${handle}`);
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

async function resizeFromBottomRight(style: string) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;width:800px;height:600px">
        <div id="layer" data-agent-native-node-id="layer" style="position:absolute;left:300px;top:200px;width:200px;height:100px;background:#333;${style}"></div>
      </body></html>`,
    );
    await page.addScriptTag({ content: hydratedBridge() });
    await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
    const before = await corners(page);
    await page.mouse.click(
      (before.left + before.right) / 2,
      (before.top + before.bottom) / 2,
    );
    await drag(page, '[data-agent-native-edit-handle="se"]', 40, 30);
    return { before, after: await corners(page) };
  } finally {
    await browser.close();
  }
}

describe("resize keeps the opposite corner still", () => {
  it.each([
    ["an untransformed layer", ""],
    ["a layer centred with transform", "transform:translate(-50%,-50%)"],
    ["a layer centred with translate", "translate:-50% -50%"],
    ["a layer scaled with scale", "scale:2"],
    ["a layer scaled with transform", "transform:scale(1.5, 0.5)"],
    ["a mirrored layer", "scale:-1 1"],
    ["a centred, scaled layer", "translate:-50% -50%;scale:1.5"],
  ])("%s follows the pointer", async (_name, style) => {
    const { before, after } = await resizeFromBottomRight(style);
    const off = [
      after.left - before.left,
      after.top - before.top,
      after.right - before.right - 40,
      after.bottom - before.bottom - 30,
    ];
    expect(Math.max(...off.map(Math.abs))).toBeLessThanOrEqual(1);
  });
});

it.each([
  ["flex", "nw", 1, "resize"],
  ["flex", "nw", 1, "scale"],
  ["grid", "w", 2, "resize"],
  ["flex", "n", 2, "resize"],
] as const)(
  "anchors a centered %s item through a %s drag at %sx in %s mode",
  async (display, handle, scale, mode) => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent(
        `<body style="margin:0"><div style="display:${display};align-items:center;justify-content:center;width:400px;height:200px;transform-origin:0 0;transform:scale(${scale})">
        <button id="layer" data-agent-native-node-id="layer" style="width:95px;height:30px;border-radius:99px">REGISTER</button>
      </div></body>`,
      );
      await page.addScriptTag({ content: hydratedBridge() });
      await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
      const before = await corners(page);
      const centerX = (before.left + before.right) / 2;
      const centerY = (before.top + before.bottom) / 2;
      await page.mouse.click(centerX, centerY);
      if (mode === "scale") {
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              window.addEventListener("message", function delivered(event) {
                if (event.data?.type !== "scale-tool-mode") return;
                window.removeEventListener("message", delivered);
                resolve();
              });
              window.postMessage(
                { type: "scale-tool-mode", enabled: true },
                "*",
              );
            }),
        );
      }
      const west = handle.includes("w");
      const north = handle.includes("n");
      const x = west ? before.left - 2 : (before.left + centerX) / 2;
      const y = north ? before.top - 2 : (before.top + centerY) / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (const distance of [8, 32, 16]) {
        const dx = west ? -distance : 0;
        const dy =
          mode === "scale"
            ? -Math.round((distance * 30) / 95)
            : north
              ? -distance
              : 0;
        await page.mouse.move(x + dx, mode === "scale" ? y : y + dy);
        expect(await corners(page)).toEqual({
          ...before,
          left: before.left + dx,
          top: before.top + dy,
        });
      }
      const preview = await corners(page);
      await page.mouse.up();
      expect(await corners(page)).toEqual(preview);
    } finally {
      await browser.close();
    }
  },
);

it("a multi-selection resize keeps a centred layer in the group", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;width:800px;height:600px">
        <div id="layer" data-agent-native-node-id="layer" style="position:absolute;left:200px;top:150px;width:200px;height:100px;transform:translate(-50%,-50%);background:#333"></div>
        <div data-agent-native-node-id="other" style="position:absolute;left:400px;top:300px;width:200px;height:100px;background:#666"></div>
      </body></html>`,
    );
    await page.addScriptTag({ content: hydratedBridge() });
    await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
    await page.mouse.click(200, 150);
    await page.keyboard.down("Shift");
    await page.mouse.click(500, 350);
    await page.keyboard.up("Shift");
    await drag(
      page,
      "[data-agent-native-multi-selection-bounds] [data-corner='se']",
      100,
      60,
    );
    expect(await corners(page)).toEqual({
      left: 100,
      top: 100,
      right: 340,
      bottom: 220,
    });
  } finally {
    await browser.close();
  }
});

it("a multi-selection with a thin layer resizes by the drag and saves once", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 800, height: 600 },
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;width:800px;height:600px">
        <div id="layer" data-agent-native-node-id="layer" style="position:absolute;left:100px;top:100px;width:200px;height:100px;background:#333"></div>
        <div id="rule" data-agent-native-node-id="rule" style="position:absolute;left:100px;top:298px;width:200px;height:2px;background:#666"></div>
      </body></html>`,
    );
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      window.addEventListener("message", (event) => {
        if (String(event.data?.type).startsWith("visual-style")) {
          seen.push(event.data.type);
        }
      });
    });
    await page.addScriptTag({ content: hydratedBridge() });
    await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
    await page.mouse.click(200, 150);
    await page.keyboard.down("Shift");
    await page.mouse.click(200, 299);
    await page.keyboard.up("Shift");
    await drag(
      page,
      "[data-agent-native-multi-selection-bounds] [data-corner='se']",
      -20,
      -20,
    );
    expect(await corners(page)).toEqual({
      left: 100,
      top: 100,
      right: 280,
      bottom: 190,
    });
    expect(await corners(page, "rule")).toMatchObject({
      right: 280,
      top: 278,
      bottom: 280,
    });
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { seen: string[] }).seen),
      )
      .toEqual(["visual-style-batch-change"]);
  } finally {
    await browser.close();
  }
});
