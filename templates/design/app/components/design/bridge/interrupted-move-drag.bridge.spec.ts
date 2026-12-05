import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("live-screen"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const FIXTURE = `<!doctype html><html><body style="margin:0">
  <div data-agent-native-node-id="box-a"
       style="position:absolute;left:30px;top:280px;width:120px;height:80px;background:#3b82f6"></div>
</body></html>`;

describe("a move drag the browser interrupts leaves nothing painted", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("restores the layer and clears the chrome when the pointer is cancelled mid-drag", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      await page.evaluate(() => {
        window.postMessage(
          {
            type: "select-element",
            selector: '[data-agent-native-node-id="box-a"]',
          },
          "*",
        );
      });
      await page.evaluate(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => resolve(null))),
      );

      await page.mouse.move(90, 320);
      await page.mouse.down();
      await page.mouse.move(290, 420, { steps: 8 });
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLElement>(
            '[data-agent-native-node-id="box-a"]',
          )?.style.left !== "30px",
      );

      const movedLeft = await page
        .locator('[data-agent-native-node-id="box-a"]')
        .evaluate((el: HTMLElement) => el.style.left);
      expect(movedLeft, "the drag must be under way").not.toBe("30px");

      await page.evaluate(() => {
        document.dispatchEvent(
          new PointerEvent("pointercancel", {
            bubbles: true,
            pointerId: 1,
            pointerType: "mouse",
          }),
        );
      });
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLElement>(
            '[data-agent-native-node-id="box-a"]',
          )?.style.left === "30px",
      );

      const state = await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>(
          '[data-agent-native-node-id="box-a"]',
        );
        const visibleChrome = [
          "snap-guide",
          "transform-badge",
          "insertion-guide",
        ].filter((name) => {
          const overlay = document.querySelector<HTMLElement>(
            `[data-agent-native-edit-overlay="${name}"]`,
          );
          return (
            overlay !== null && getComputedStyle(overlay).display !== "none"
          );
        });
        return {
          left: box?.style.left,
          top: box?.style.top,
          visibleChrome,
        };
      });
      expect(state.left).toBe("30px");
      expect(state.top).toBe("280px");
      expect(state.visibleChrome).toEqual([]);
    } finally {
      await page.close();
    }
  });
});
