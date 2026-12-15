import { chromium } from "@playwright/test";
import { expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

it("keeps the host modifier registry in the host realm after a preview closes", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(
      '<iframe srcdoc="<main>Screen preview</main>"></iframe>',
    );
    const preview = await page.waitForSelector("iframe");
    const frame = await preview.contentFrame();
    if (!frame) throw new Error("Screen preview did not mount");
    await frame.addScriptTag({
      content: editorChromeBridgeScript
        .replace("__READ_ONLY__", "false")
        .replace("__TEXT_EDITING_ENABLED__", "false")
        .replace("__EDITOR_CHROME_SCALE_X__", "1")
        .replace("__EDITOR_CHROME_SCALE_Y__", "1")
        .replace("__DESIGN_CANVAS_SCREEN_ID__", '"modifier-preview"')
        .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
        .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
        .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
        .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
        .replace(/__INITIAL_SOURCE_HEAD__/g, '""'),
    });
    await frame.waitForSelector('[data-agent-native-edit-overlay="shield"]');
    await preview.evaluate((element) => element.remove());

    const ownsRegistry = await page.evaluate(() => {
      const hostDocument = document as Document & {
        __agentNativeDesignModifierListeners?: WeakMap<Window, unknown>;
      };
      const registry = hostDocument.__agentNativeDesignModifierListeners;
      return registry instanceof WeakMap;
    });
    expect(ownsRegistry).toBe(true);
  } finally {
    await browser.close();
  }
});
