import { chromium } from "playwright";
import { describe, expect, it } from "vitest";

import {
  reportedQuery,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness.e2e-host";

const fixture = useShareBrowserFixture(chromium);

describe("share invite suggestions", () => {
  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: true },
  ])(
    "keeps Share in place while the suggestions are open at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        await goto(reportedQuery(sheet));
        const input = page.locator('input[role="combobox"]');
        const share = page.getByRole("button", { name: "Share", exact: true });
        const list = page.getByRole("listbox");
        const shareOffset = async () => {
          const field = await input.boundingBox();
          const button = await share.boundingBox();
          if (!field || !button) throw new Error("Missing box");
          return button.y - field.y;
        };
        await list.waitFor();
        const open = await shareOffset();
        const listBox = await list.boundingBox();
        const shareBox = await share.boundingBox();
        if (!listBox || !shareBox) throw new Error("Missing box");
        expect(listBox.y).toBeGreaterThanOrEqual(shareBox.y + shareBox.height);

        await input.press("Escape");
        await list.waitFor({ state: "detached" });
        expect(Math.abs((await shareOffset()) - open)).toBeLessThan(1);
      } finally {
        await page.close();
      }
    },
  );
});
