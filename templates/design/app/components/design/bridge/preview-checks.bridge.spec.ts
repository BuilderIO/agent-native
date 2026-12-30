import { chromium, type Browser } from "@playwright/test";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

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

describe("live screen checks", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser.close();
  });
  it("combines and clears both checks without changing the authored HTML", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(
        '<button style="width:32px;height:28px">Pay</button><a href="#" style="position:absolute;left:100px">Order</a>',
      );
      await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
      const button = page.locator("button").first();
      const initial = await button.evaluate((el) => el.outerHTML);
      const check = async (stress: boolean, targets: boolean) => {
        await page.evaluate(
          ({ stress, targets }) =>
            new Promise<void>((resolve) => {
              window.addEventListener("message", function done(e) {
                if (e.data?.type !== "agent-native:preview-checks") return;
                window.removeEventListener("message", done);
                resolve();
              });
              window.postMessage(
                { type: "agent-native:preview-checks", stress, targets },
                "*",
              );
            }),
          { stress, targets },
        );
        expect(
          await button.evaluate(
            (el) => getComputedStyle(el, "::after").content,
          ),
        ).toBe(stress ? '""' : "none");
        expect(
          await button.evaluate((el) => getComputedStyle(el).outlineStyle),
        ).toBe(targets ? "solid" : "none");
        expect(await button.evaluate((el) => el.outerHTML)).toBe(initial);
      };
      await check(false, false);
      await check(true, false);
      await check(false, true);
      await check(true, true);
      await page.keyboard.press("Escape");
      expect(
        await button.evaluate((el) => getComputedStyle(el, "::after").content),
      ).toBe("none");
      expect(
        await button.evaluate((el) => getComputedStyle(el).outlineStyle),
      ).toBe("none");
      await check(true, true);
      await check(false, false);
    } finally {
      await page.close();
    }
  });
});
