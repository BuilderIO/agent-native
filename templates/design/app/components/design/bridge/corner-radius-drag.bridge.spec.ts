import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("board"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "true")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const FIXTURE = `<!doctype html><html><head><style>:root{--canvas-accent:blue;--canvas-accent-contrast:white}</style></head><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="card" data-an-primitive="frame"
       style="position:absolute;left:40px;top:40px;width:412px;height:228px;background:#fff"></div>
</body></html>`;

async function dragRadius(dx: number, dy: number) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 900, height: 600 },
    });
    await page.setContent(FIXTURE);
    await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
    await page.evaluate(() => {
      window.postMessage(
        {
          type: "select-element",
          selector: '[data-agent-native-node-id="card"]',
        },
        "*",
      );
    });
    const frame = () =>
      page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => r(null))),
      );
    for (let i = 0; i < 4; i++) await frame();
    await page.mouse.move(120, 100);
    await page.mouse.move(70, 70);
    for (let i = 0; i < 3; i++) await frame();
    const handle = await page
      .locator('[data-agent-native-radius-handle="nw"]')
      .boundingBox();
    if (!handle) throw new Error("radius handle missing");
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
      await frame();
    }
    await page.mouse.up();
    return await page.evaluate(() => {
      const card = document.querySelector<HTMLElement>(
        '[data-agent-native-node-id="card"]',
      );
      if (!card) throw new Error("card missing");
      return {
        written: card.style.borderRadius,
        topLeft: getComputedStyle(card).borderTopLeftRadius,
      };
    });
  } finally {
    await browser.close();
  }
}

describe("dragging a frame's corner radius handle", () => {
  it("writes one circular radius however the pointer slants", async () => {
    expect(await dragRadius(40, 4)).toEqual({
      written: "22px",
      topLeft: "22px",
    });
  }, 60000);

  it("rounds the frame fully once the drag passes half its shorter side", async () => {
    expect(await dragRadius(400, 60)).toEqual({
      written: "9999px",
      topLeft: "9999px",
    });
  }, 60000);
});
