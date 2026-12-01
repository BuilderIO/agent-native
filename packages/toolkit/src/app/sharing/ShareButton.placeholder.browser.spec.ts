import { describe, expect, it } from "vitest";

import {
  reportedQuery,
  useShareBrowserFixture,
} from "../__tests__/ShareButton.browser.harness";

const fixture = useShareBrowserFixture();

describe("share invite placeholder", () => {
  it.each([
    { width: 1440, height: 900, sheet: false, stacked: false },
    { width: 360, height: 720, sheet: false, stacked: false },
    { width: 360, height: 720, sheet: true, stacked: false },
    { width: 320, height: 720, sheet: false, stacked: true },
    { width: 320, height: 720, sheet: true, stacked: true },
  ])(
    "shows the full custom placeholder and keeps staged invites working at $width px (mobile sheet: $sheet)",
    async ({ sheet, stacked, ...viewport }) => {
      const { page, goto } = await fixture.newPage(viewport);
      try {
        await goto(reportedQuery(sheet));
        const placeholder = "Users, groups, or collections...";
        const input = page.getByRole("combobox", { name: placeholder });
        await input.waitFor();
        await page.getByRole("listbox").waitFor();
        await input.press("Escape");
        const role = page.getByRole("combobox", { name: "Role" });
        expect(await role.innerText()).toBe("Explorer");
        const needed = await input.evaluate((el: HTMLInputElement) => {
          const style = getComputedStyle(el);
          const ctx = document.createElement("canvas").getContext("2d");
          if (!ctx) throw new Error("No canvas context");
          ctx.font = style.font;
          return {
            text: ctx.measureText(el.placeholder).width,
            padding:
              parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
            available: el.clientWidth,
          };
        });
        expect(needed.text + needed.padding).toBeLessThanOrEqual(
          needed.available,
        );
        const share = page.getByRole("button", { name: "Share", exact: true });
        await share.waitFor();
        expect(await share.isDisabled()).toBe(true);
        const panel = sheet
          ? page.getByRole("dialog")
          : page.locator("[data-radix-popper-content-wrapper]").first();
        const panelBox = await panel.boundingBox();
        const shareBox = await share.boundingBox();
        const roleBox = await role.boundingBox();
        if (!panelBox || !shareBox || !roleBox) throw new Error("Missing box");
        const inputBox = await input.boundingBox();
        const fieldBox = await input.locator("xpath=..").boundingBox();
        if (!inputBox || !fieldBox) throw new Error("Missing field box");
        expect(roleBox.x).toBeGreaterThanOrEqual(fieldBox.x);
        expect(roleBox.x + roleBox.width).toBeLessThanOrEqual(
          fieldBox.x + fieldBox.width + 0.5,
        );
        expect(roleBox.y + roleBox.height).toBeLessThanOrEqual(
          fieldBox.y + fieldBox.height + 0.5,
        );
        expect(roleBox.y >= inputBox.y + inputBox.height - 0.5).toBe(stacked);
        for (const box of [shareBox, roleBox]) {
          expect(box.x).toBeGreaterThanOrEqual(panelBox.x);
          expect(box.x + box.width).toBeLessThanOrEqual(
            panelBox.x + panelBox.width + 0.5,
          );
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
        await input.fill("new.person@example.test");
        await input.press("Enter");
        await page
          .getByRole("button", { name: "Remove new.person@example.test" })
          .waitFor();
        expect(await share.isEnabled()).toBe(true);
        await role.click();
        await page.getByRole("option", { name: /Explorer/ }).waitFor();
      } finally {
        await page.close();
      }
    },
  );
});
