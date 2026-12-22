import { chromium, type Page } from "@playwright/test";
import { describe, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../.generated/bridge/editor-chrome.generated";

interface TextHistoryMessage {
  type: "design-hotkey" | "text-content-change";
  key?: string;
  value?: string;
}

const primary = process.platform === "darwin" ? "Meta" : "Control";

async function withTextEdit(
  originalText: string,
  isTextCreation: boolean,
  verify: (page: Page, messages: TextHistoryMessage[]) => Promise<void>,
) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const messages: TextHistoryMessage[] = [];
    await page.setContent(
      `<!doctype html><html><body><p data-agent-native-node-id="text" style="min-height:24px">${originalText}</p></body></html>`,
    );
    await page.exposeFunction(
      "receiveTextHistoryMessage",
      (message: TextHistoryMessage) => messages.push(message),
    );
    await page.evaluate(() => {
      const receive = (
        window as Window & {
          receiveTextHistoryMessage?: (message: TextHistoryMessage) => void;
        }
      ).receiveTextHistoryMessage;
      if (!receive) throw new Error("Text history message recorder missing");
      window.addEventListener("message", ({ data }) => {
        if (
          data.type === "design-hotkey" ||
          data.type === "text-content-change"
        )
          receive(data);
      });
    });
    await page.addScriptTag({
      content: editorChromeBridgeScript
        .replace("__READ_ONLY__", "false")
        .replace("__TEXT_EDITING_ENABLED__", "true")
        .replace("__EDITOR_CHROME_SCALE_X__", "1")
        .replace("__EDITOR_CHROME_SCALE_Y__", "1")
        .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("text-history"))
        .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
        .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
        .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
        .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
        .replace(/__INITIAL_SOURCE_HEAD__/g, '""'),
    });
    await page.evaluate((isTextCreation) => {
      window.postMessage(
        {
          type: "begin-text-edit",
          nodeId: "text",
          force: true,
          isTextCreation,
        },
        "*",
      );
    }, isTextCreation);
    await page.locator('[data-agent-native-text-editing="true"]').waitFor();
    await verify(page, messages);
  } finally {
    await browser.close();
  }
}

describe("inline text undo bridge", () => {
  it("cancels a new text layer's draft and forwards one shortcut to design history", async () => {
    await withTextEdit("", true, async (page, messages) => {
      await page.keyboard.insertText("Uncommitted");
      const text = page.locator('[data-agent-native-node-id="text"]');
      expect(await text.textContent()).toBe("Uncommitted");

      await page.keyboard.press(`${primary}+z`);

      expect(await text.getAttribute("contenteditable")).toBeNull();
      expect(await text.textContent()).toBe("");
      await expect
        .poll(() => messages)
        .toMatchObject([{ type: "design-hotkey", key: "z" }]);
    });
  });

  it("reports an abandoned empty creation so the host removes the layer", async () => {
    await withTextEdit("", true, async (page, messages) => {
      await page.keyboard.press("Escape");

      expect(await page.locator('[contenteditable="true"]').count()).toBe(0);
      await expect
        .poll(() => messages)
        .toMatchObject([{ type: "text-content-change", value: "" }]);
    });
  });

  it("undoes and redoes an existing layer's draft inside the text editor before committing", async () => {
    await withTextEdit("Saved headline", false, async (page, messages) => {
      const text = page.locator('[data-agent-native-node-id="text"]');
      await page.keyboard.press(`${primary}+a`);
      await page.keyboard.insertText("New draft");
      expect(await text.textContent()).toBe("New draft");

      await page.keyboard.press(`${primary}+z`);
      expect(await text.getAttribute("contenteditable")).toBe("true");
      expect(await text.textContent()).toBe("Saved headline");

      await page.keyboard.press(`${primary}+Shift+Z`);
      expect(await text.getAttribute("contenteditable")).toBe("true");
      expect(await text.textContent()).toBe("New draft");

      await page.keyboard.press(`${primary}+Enter`);
      expect(await text.getAttribute("contenteditable")).toBeNull();
      await expect
        .poll(() => messages)
        .toMatchObject([{ type: "text-content-change", value: "New draft" }]);
    });
  });
});
