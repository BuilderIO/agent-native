import { expect, test } from "@playwright/test";

import { enterInteract } from "./interact-helpers";

test("Select picks a layer in Interact, and Escape hands the page back", async ({
  page,
}) => {
  const { inner } = await enterInteract(page);
  const toolbar = page.locator("[data-design-bottom-toolbar]");

  await toolbar.locator('button[aria-label="Select to edit"]').click();
  await inner.locator("#go").click();

  const tag = page.locator("[data-interact-pick-tag]");
  await expect(tag).toBeVisible();
  await expect(tag.locator("button[aria-current='true']")).toHaveCount(1);
  await expect(inner.locator("#out")).toHaveText("idle");
  await expect(page).toHaveURL(/mode=interact/);

  await page.keyboard.press("Escape");
  await expect(tag).toHaveCount(0);
  await inner.locator("#go").click();
  await expect(inner.locator("#out")).toHaveText("clicked");
});

test("Capture to the canvas saves the running page as a new screen", async ({
  page,
}) => {
  const { inner } = await enterInteract(page);
  await inner.locator("#go").click();
  await expect(inner.locator("#out")).toHaveText("clicked");

  await page
    .locator(
      '[data-design-bottom-toolbar] button[aria-label="Capture to the canvas"]',
    )
    .click();
  await page.getByRole("menuitem", { name: "Whole page" }).click();

  await expect(
    page.getByText("Captured to the canvas as index-capture.html"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Show on canvas" }).click();
  await expect(
    page.locator('[data-design-bottom-toolbar] button[aria-label="Design"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page).not.toHaveURL(/mode=interact/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __designSelection?: { activeFilename?: string | null };
            }
          ).__designSelection?.activeFilename ?? null,
      ),
    )
    .toBe("index-capture.html");
});
