import { describe, expect, it } from "vitest";

import {
  reportedQuery,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness";

const fixture = useShareBrowserFixture();

describe("share invite input with staged chips", () => {
  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: false },
    { width: 360, height: 720, sheet: true },
    { width: 320, height: 720, sheet: false },
    { width: 320, height: 720, sheet: true },
  ])(
    "keeps the invite input usable and long chips removable at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        await goto(reportedQuery(sheet));
        const input = page.locator('input[role="combobox"]');
        await input.waitFor();
        await page.getByRole("listbox").waitFor();
        const role = page.getByRole("combobox", { name: "Role" });
        const field = input.locator("xpath=..");
        const first = "first.fake.person@example.test";
        const second = "second.realistic.long.address@example.test";
        const longChip = `${"x".repeat(62)}@example.test`;

        await input.fill(first);
        await input.press("Enter");
        const removeFirst = page.getByRole("button", {
          name: `Remove ${first}`,
        });
        await removeFirst.waitFor();
        await input.fill(second);
        expect((await input.boundingBox())?.width).toBeGreaterThanOrEqual(120);
        await removeFirst.click();
        await input.fill("");

        await input.fill(longChip);
        await input.press("Enter");
        const removeLong = page.getByRole("button", {
          name: `Remove ${longChip}`,
        });
        await removeLong.waitFor();
        const removeSecond = page.getByRole("button", {
          name: `Remove ${second}`,
        });
        await input.pressSequentially(second);
        expect(await input.inputValue()).toBe(second);
        expect((await input.boundingBox())?.width).toBeGreaterThanOrEqual(120);
        await input.press("Enter");
        await removeSecond.waitFor();
        expect(await input.inputValue()).toBe("");
        expect(
          await page.getByRole("button", { name: /^Remove / }).count(),
        ).toBe(2);
        const share = page.getByRole("button", { name: "Share", exact: true });
        expect(await share.isEnabled()).toBe(true);
        expect(await role.innerText()).toBe("Explorer");

        const typed = "third.typed@example.test";
        await input.pressSequentially(typed);
        expect(await input.inputValue()).toBe(typed);

        const [inputBox, fieldBox, removeBox, removeSecondBox, roleBox] =
          await Promise.all([
            input.boundingBox(),
            field.boundingBox(),
            removeLong.boundingBox(),
            removeSecond.boundingBox(),
            role.boundingBox(),
          ]);
        if (
          !inputBox ||
          !fieldBox ||
          !removeBox ||
          !removeSecondBox ||
          !roleBox
        )
          throw new Error("Missing box");
        expect(inputBox.width).toBeGreaterThanOrEqual(120);
        for (const box of [inputBox, removeBox, removeSecondBox, roleBox]) {
          expect(box.x).toBeGreaterThanOrEqual(fieldBox.x - 0.5);
          expect(box.x + box.width).toBeLessThanOrEqual(
            fieldBox.x + fieldBox.width + 0.5,
          );
          expect(box.y + box.height).toBeLessThanOrEqual(
            fieldBox.y + fieldBox.height + 0.5,
          );
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);

        await removeLong.click();
        await removeLong.waitFor({ state: "detached" });
        expect(await removeSecond.isVisible()).toBe(true);
        expect(await input.inputValue()).toBe(typed);
      } finally {
        await page.close();
      }
    },
  );
});
