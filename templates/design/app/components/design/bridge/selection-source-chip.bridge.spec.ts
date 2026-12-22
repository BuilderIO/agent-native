import { type Browser, chromium } from "@playwright/test";
import { beforeAll, expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../../.generated/bridge/editor-chrome.generated";

function must<T>(value: T | null | undefined, what: string): T {
  if (value == null) throw new Error(`missing ${what}`);
  return value;
}

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch({ headless: true });
  return () => browser.close();
}, 30_000);

function hydrated(): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", JSON.stringify("source-chip"))
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "false")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", "false")
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

const PAGE = `<!doctype html><html><head><style>
  html,body{margin:0;padding:60px}
  h1{font:24px sans-serif}
</style></head><body>
  <h1 data-agent-native-node-id="title">The app framework</h1>
</body></html>`;

it("shows the selection's source chip only while ⌥ is held, and reports a click", async () => {
  const page = await browser.newPage({ viewport: { width: 640, height: 320 } });
  try {
    await page.setContent(PAGE);
    await page.addScriptTag({ content: hydrated() });
    await page.waitForSelector('[data-agent-native-edit-overlay="shield"]');
    await page.evaluate(() => {
      (window as unknown as { __clicks: number }).__clicks = 0;
      window.addEventListener("message", (event) => {
        if (event.data?.type === "agent-native:selection-source-chip-click") {
          (window as unknown as { __clicks: number }).__clicks += 1;
        }
      });
    });
    const box = must(await page.locator("h1").boundingBox(), "heading box");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.evaluate(() =>
      window.postMessage(
        { type: "agent-native:selection-source-chip", text: "_index.tsx:16" },
        "*",
      ),
    );
    const chip = page.locator('[data-agent-native-edit-overlay="source-chip"]');
    await expect.poll(() => chip.isVisible()).toBe(false);

    await page.keyboard.down("Alt");
    await expect.poll(() => chip.isVisible()).toBe(true);
    expect(await chip.textContent()).toBe("_index.tsx:16");
    const chipBox = must(await chip.boundingBox(), "chip box");
    expect(chipBox.y + chipBox.height).toBeLessThanOrEqual(box.y);

    await chip.click();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __clicks: number }).__clicks,
        ),
      )
      .toBe(1);

    await page.keyboard.up("Alt");
    await expect.poll(() => chip.isVisible()).toBe(false);

    await page.evaluate(() =>
      window.postMessage(
        { type: "agent-native:selection-source-alt", held: true },
        "*",
      ),
    );
    await expect.poll(() => chip.isVisible()).toBe(true);
    await page.evaluate(() =>
      window.postMessage(
        { type: "agent-native:selection-source-chip", text: null },
        "*",
      ),
    );
    await expect.poll(() => chip.isVisible()).toBe(false);
  } finally {
    await page.close();
  }
});
