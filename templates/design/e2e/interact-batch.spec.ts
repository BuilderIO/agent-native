import { expect, test } from "@playwright/test";

import { e2eBaseURL } from "./base-url";
import { enterInteract } from "./interact-helpers";

test("Select shows a toolbar for the picked text; a change pins it, and Save writes the batch to the screen", async ({
  page,
}) => {
  const { inner } = await enterInteract(page);
  const toolbar = page.locator("[data-design-bottom-toolbar]");
  await toolbar.locator('button[aria-label="Select to edit"]').click();
  await inner.locator("h1").click();

  const selection = page.locator("[data-interact-selection-toolbar]");
  await expect(selection).toBeVisible();
  await expect(selection).toHaveAttribute(
    "data-interact-selection-kind",
    "text",
  );
  await expect(selection.locator("[data-interact-toolbar-note]")).toBeVisible();
  await expect(
    selection.locator("[data-interact-toolbar-edit-in-design]"),
  ).toBeVisible();

  const heading = inner.locator("h1");
  const weightBefore = await heading.evaluate(
    (element) => getComputedStyle(element).fontWeight,
  );
  await selection.locator("[data-interact-toolbar-weight]").click();
  await page.getByRole("option", { name: /Black/ }).click();
  await expect
    .poll(() =>
      heading.evaluate((element) => getComputedStyle(element).fontWeight),
    )
    .toBe("900");
  expect(weightBefore).not.toBe("900");

  const pin = page.locator('[data-interact-pin="1"]');
  await expect(pin).toBeVisible();
  const headingBox = await heading.boundingBox();
  const pinBox = await pin.boundingBox();
  if (!headingBox || !pinBox)
    throw new Error("the heading or its pin has no box");
  expect(Math.abs(pinBox.x + pinBox.width / 2 - headingBox.x)).toBeLessThan(4);

  const summary = page.locator(
    '[data-design-agent-panel] [data-agent-composer-slot="header-row"] [data-interact-batch]',
  );
  await expect(summary).toContainText("1 change");
  await expect(page.locator("[data-interact-batch]")).toHaveCount(1);
  await expect(
    page.locator("[data-design-bottom-toolbar-dock] [data-interact-batch]"),
  ).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(selection).toHaveCount(0);
  await summary.getByRole("button", { name: /^Change 1: / }).click();
  await expect(selection).toBeVisible();
  await expect(selection).toHaveAttribute(
    "data-interact-selection-kind",
    "text",
  );
  await expect(summary.locator("[data-interact-batch-list]")).toHaveCount(0);

  await summary.locator("[data-interact-batch-toggle]").click();
  await expect(summary.locator("[data-interact-batch-list] li")).toHaveCount(1);
  await expect(summary.locator("[data-interact-batch-list]")).toContainText(
    "Weight",
  );

  await summary.locator("[data-interact-batch-save]").click();
  await expect(page.getByText("Saved 1 change")).toBeVisible();
  await expect(summary).toHaveCount(0);
  await expect(pin).toHaveCount(0);

  const designId = new URL(page.url()).pathname.split("/").pop();
  const snapshot = await page.request.get(
    `${e2eBaseURL()}/_agent-native/actions/get-design-snapshot?designId=${designId}`,
  );
  expect(await snapshot.text()).toMatch(/font-weight:\s*900/);
});

test("removing a pin puts the page back, and Escape closes the toolbar", async ({
  page,
}) => {
  const { inner } = await enterInteract(page);
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Select to edit"]')
    .click();
  await inner.locator("#go").click();
  const selection = page.locator("[data-interact-selection-toolbar]");
  await expect(selection).toBeVisible();

  const go = inner.locator("#go");
  const weight = () =>
    go.evaluate((element) => getComputedStyle(element).fontWeight);
  const before = await weight();
  await selection.locator("[data-interact-toolbar-weight]").click();
  await page.getByRole("option", { name: /Thin/ }).click();
  await expect.poll(weight).toBe("100");

  const summary = page.locator(
    '[data-design-agent-panel] [data-agent-composer-slot="header-row"] [data-interact-batch]',
  );
  await summary.locator("[data-interact-batch-toggle]").click();
  await summary.getByRole("button", { name: "Remove change 1" }).click();
  await expect.poll(weight).toBe(before);
  await expect(summary).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(selection).toHaveCount(0);
  await expect(page).toHaveURL(/mode=interact/);
});
