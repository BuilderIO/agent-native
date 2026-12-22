import { chromium } from "playwright";
import { describe, expect, it } from "vitest";

import {
  reportedQuery,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness.e2e-host";

const fixture = useShareBrowserFixture(chromium);

describe("share invite input with staged chips", () => {
  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: false },
    { width: 360, height: 720, sheet: true },
    { width: 320, height: 720, sheet: false },
    { width: 320, height: 720, sheet: true },
  ])(
    "keeps the invite input usable after staging chips at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        await goto(reportedQuery(sheet));
        const input = page.locator('input[role="combobox"]');
        await input.waitFor();
        await page.getByRole("listbox").waitFor();
        const role = page.getByRole("combobox", { name: "Role" });
        const first = "first.fake.person@example.test";
        const second = "second.fake.person@example.test";

        await input.fill(first);
        await input.press("Enter");
        const removeFirst = page.getByRole("button", {
          name: `Remove ${first}`,
        });
        await removeFirst.waitFor();
        await input.fill(second);
        expect((await input.boundingBox())?.width).toBeGreaterThanOrEqual(120);
        await input.press("Enter");
        const removeSecond = page.getByRole("button", {
          name: `Remove ${second}`,
        });
        await removeSecond.waitFor();
        expect(await input.inputValue()).toBe("");
        expect(
          await page.getByRole("button", { name: /^Remove / }).count(),
        ).toBe(2);
        const share = page.getByRole("button", { name: "Share", exact: true });
        expect(await share.isEnabled()).toBe(true);
        expect(await role.innerText()).toBe("Explorer");

        await removeFirst.click();
        await removeFirst.waitFor({ state: "detached" });
        expect(await removeSecond.isVisible()).toBe(true);
      } finally {
        await page.close();
      }
    },
  );
});
