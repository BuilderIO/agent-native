import { chromium, type Page } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function hydratedEditorChromeBridgeScript(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "true")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("board-file"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace("__LIVE_REFLOW_ENABLED__", "false")
    .replace("__SELECTED_LAYER_DRAG_PRIORITY__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

async function editParagraph(page: Page): Promise<void> {
  await page.setContent(
    '<!doctype html><html><head></head><body data-agent-native-node-id="an-body">' +
      '<p data-agent-native-node-id="para" style="position:absolute;left:20px;top:20px;width:400px">First</p>' +
      "</body></html>",
  );
  await page.addScriptTag({ content: hydratedEditorChromeBridgeScript() });
  await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
  await page.evaluate(() =>
    window.postMessage(
      { type: "begin-text-edit", nodeId: "para", force: true },
      "*",
    ),
  );
  await page.waitForFunction(() =>
    document.activeElement?.hasAttribute("data-agent-native-text-editing"),
  );
  await page.keyboard.press("End");
}

function reparsedParagraphs(page: Page) {
  return page.evaluate(() => {
    const doc = new DOMParser().parseFromString(
      document.body.outerHTML,
      "text/html",
    );
    return Array.from(
      doc.body.querySelectorAll(
        ":scope > :not([data-agent-native-edit-overlay])",
      ),
    ).map((el) => ({
      tag: el.tagName,
      html: el.innerHTML,
    }));
  });
}

describe("line breaks typed or pasted into a text layer", () => {
  it("keeps Enter and multi-line paste inside the paragraph that was edited", async () => {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await editParagraph(page);
      await page.keyboard.press("Enter");
      await page.keyboard.type("Second");
      await page.evaluate(() => {
        const editing = document.querySelector(
          "[data-agent-native-text-editing]",
        );
        if (!editing) throw new Error("no active text edit");
        const data = new DataTransfer();
        data.setData("text/plain", " pasted\r\nThird");
        editing.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      await page.keyboard.press("Escape");

      const paragraph = page.locator('[data-agent-native-node-id="para"]');
      expect(await paragraph.evaluate((el) => el.querySelector("div"))).toBe(
        null,
      );
      expect(await reparsedParagraphs(page)).toEqual([
        { tag: "P", html: "First<br>Second pasted<br>Third" },
      ]);
    } finally {
      await browser.close();
    }
  });
});
