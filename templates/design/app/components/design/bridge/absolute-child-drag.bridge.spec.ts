import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

const FIXTURE = `<!doctype html><html><body style="margin:0;height:1400px">
  <div data-agent-native-node-id="outer" data-an-primitive="frame"
       style="position:absolute;left:40px;top:40px;width:600px;height:400px;background:#fff">
    <div data-agent-native-node-id="row" data-an-primitive="frame"
         style="position:absolute;left:20px;top:20px;width:240px;height:40px;display:flex;gap:10px">
      <div data-agent-native-node-id="pinned" style="position:absolute;left:0px;top:0px;width:80px;height:30px;background:#3b82f6"></div>
      <div data-agent-native-node-id="flow" style="width:80px;height:30px;background:#f59e0b"></div>
    </div>
  </div>
</body></html>`;

describe("an absolutely positioned child of an auto-layout frame", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("stays absolute in its parent when dragged, even past the parent's edge", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="pinned"]',
          },
          "*",
        );
      });
      const frame = () =>
        page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(null))),
        );
      for (let i = 0; i < 4; i++) await frame();
      const state = () =>
        page.evaluate(() => {
          const layer = document.querySelector<HTMLElement>(
            '[data-agent-native-node-id="pinned"]',
          );
          if (!layer) throw new Error("pinned layer missing");
          return {
            parent: layer.parentElement?.getAttribute(
              "data-agent-native-node-id",
            ),
            position: getComputedStyle(layer).position,
            left: layer.style.left,
            top: layer.style.top,
          };
        });

      await page.mouse.move(100, 75);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) {
        await page.mouse.move(100 + i * 10, 75 + i * 10);
        await frame();
      }
      await page.mouse.up();
      for (let i = 0; i < 3; i++) await frame();

      expect(await state()).toEqual({
        parent: "row",
        position: "absolute",
        left: "120px",
        top: "120px",
      });
    } finally {
      await page.close();
    }
  }, 60000);
});
