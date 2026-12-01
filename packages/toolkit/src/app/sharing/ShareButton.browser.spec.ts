import { describe, expect, it } from "vitest";

import {
  reportedQuery,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness";

const fixture = useShareBrowserFixture();

describe("share invite suggestions", () => {
  it.each([
    { width: 1440, height: 900 },
    { width: 360, height: 720 },
    { width: 360, height: 400 },
  ])(
    "keeps General access clickable at $width × $height while a long suggestion list is open",
    async (viewport) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("response", (response) => {
          if (response.status() >= 400)
            errors.push(`${response.status()} ${response.url()}`);
        });
        await goto();
        const input = page.getByRole("combobox", {
          name: "Add people by email",
        });
        const list = page.getByRole("listbox");
        try {
          await list.waitFor({ timeout: 7000 });
        } catch (error) {
          console.error("Share fixture state:", {
            body: await page.locator("body").innerText(),
            errors,
            url: page.url(),
          });
          throw error;
        }
        expect(
          await input.evaluate((el) => document.activeElement === el),
        ).toBe(true);
        expect(
          await list.evaluate((el) => getComputedStyle(el).maxHeight),
        ).toBe("224px");
        expect(
          await list.evaluate((el) => el.scrollHeight > el.clientHeight),
        ).toBe(true);
        const panel = page
          .locator("[data-radix-popper-content-wrapper]")
          .first();
        const bounds = await panel.boundingBox();
        if (!bounds) throw new Error("Missing panel bounds");
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
        await input.press("End");
        await input.press("ArrowUp");
        expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
        await page
          .getByRole("combobox", { name: "General access" })
          .click({ timeout: 3000 });
        await page
          .getByRole("option", { name: "Anyone with the link" })
          .waitFor({ timeout: 3000 });
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    },
  );

  it("selects and scrolls to a suggestion from the keyboard", async () => {
    const { page, goto } = await fixture.newPage();
    try {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      await goto();
      const input = page.getByRole("combobox", { name: "Add people by email" });
      const list = page.getByRole("listbox");
      await list.waitFor();
      await input.press("ArrowUp");
      expect(await list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await input.press("Enter");
      expect(await input.inputValue()).toBe("person24@example.test");
      expect(await list.count()).toBe(0);
      await input.fill("");
      await list.waitFor();
      await input.press("ArrowUp");
      expect(await input.getAttribute("aria-activedescendant")).not.toBeNull();
      await input.press("Escape");
      expect(await list.count()).toBe(0);
      expect(await input.getAttribute("aria-activedescendant")).toBeNull();
      expect(await input.isVisible()).toBe(true);
      expect(
        await page
          .getByRole("combobox", { name: "General access" })
          .isVisible(),
      ).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });
});

describe("share invite chips", () => {
  it.each([
    { width: 1440, height: 900, sheet: false },
    { width: 360, height: 720, sheet: false },
    { width: 360, height: 720, sheet: true },
    { width: 320, height: 720, sheet: false },
    { width: 320, height: 720, sheet: true },
  ])(
    "shows full long email addresses inside the field at $width px (mobile sheet: $sheet)",
    async ({ sheet, ...viewport }) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        await goto(reportedQuery(sheet));
        const input = page.locator('input[role="combobox"]');
        await input.waitFor();
        await page.getByRole("listbox").waitFor();
        const field = input.locator("xpath=..");
        const longChip = `${"x".repeat(62)}@example.test`;
        const secondAddress = "second.realistic.long.address@example.test";
        for (const address of [longChip, secondAddress]) {
          await input.fill(address);
          await input.press("Enter");
          await page
            .getByRole("button", { name: `Remove ${address}` })
            .waitFor();
        }
        const fieldBox = await field.boundingBox();
        if (!fieldBox) throw new Error("Missing field box");
        for (const address of [longChip, secondAddress]) {
          const text = page.getByText(address, { exact: true });
          expect(
            await text.evaluate((el) => el.scrollWidth <= el.clientWidth),
          ).toBe(true);
          const box = await text.boundingBox();
          if (!box) throw new Error("Missing chip text box");
          expect(box.x).toBeGreaterThanOrEqual(fieldBox.x - 0.5);
          expect(box.x + box.width).toBeLessThanOrEqual(
            fieldBox.x + fieldBox.width + 0.5,
          );
          expect(box.y + box.height).toBeLessThanOrEqual(
            fieldBox.y + fieldBox.height + 0.5,
          );
        }
      } finally {
        await page.close();
      }
    },
  );
});
