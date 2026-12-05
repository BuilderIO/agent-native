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

const FIXTURE = `<!doctype html><html><body style="margin:0;height:600px">
  <div data-agent-native-node-id="box" data-an-primitive="frame"
       style="position:absolute;left:30px;top:80px;width:240px;height:160px;background:#3b82f6"></div>
</body></html>`;

describe("a press inside the board iframe", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser.close();
  }, 60_000);

  it("is reported to the host once per pointerdown, from trusted input only", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(FIXTURE);
      await page.evaluate(() => {
        const seen: unknown[] = [];
        (window as unknown as { __seen: unknown[] }).__seen = seen;
        const post = window.postMessage.bind(window);
        window.postMessage = ((
          message: { type?: string },
          ...rest: unknown[]
        ) => {
          if (message.type === "agent-native:board-pointer-down") {
            seen.push(message);
          }
          return post(message, ...(rest as unknown as [string]));
        }) as typeof window.postMessage;
      });
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      const seen = () =>
        page.evaluate(
          () => (window as unknown as { __seen: unknown[] }).__seen,
        );

      await page.mouse.click(400, 400);
      expect(await seen()).toEqual([
        { type: "agent-native:board-pointer-down", pointerType: "mouse" },
      ]);

      await page.evaluate(() =>
        document.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true }),
        ),
      );
      expect(await seen()).toHaveLength(1);

      await page.mouse.move(100, 120);
      await page.mouse.down();
      await page.mouse.move(160, 180);
      await page.mouse.up();
      expect(await seen()).toHaveLength(2);
    } finally {
      await page.close();
    }
  }, 30_000);
});
