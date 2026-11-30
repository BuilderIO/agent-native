import { expect, test, type Locator } from "@playwright/test";

import { enterInteract } from "./interact-helpers";

const cornerOf = (element: Locator) =>
  element.evaluate((node) => {
    const style = getComputedStyle(node);
    return { radius: style.borderTopLeftRadius, overflow: style.overflow };
  });

test("the Interact frame is rounded for its device and clips the page to it", async ({
  page,
}) => {
  await enterInteract(page);
  const card = page.locator(
    '[data-screen-interact-mode="true"] [data-screen-card]',
  );
  const radius = async () => (await cornerOf(card)).radius;
  const device = page.locator(
    "[data-design-bottom-toolbar] [data-design-interact-device]",
  );
  // oracle-change: the device is a toolbar button that opens a panel; presets are a dropdown in it.
  // oracle-change: the preset dropdown lists only the current device kind's presets, so the kind is picked first; a kind's first preset is picked with it.
  const pick = async (kind: "Tablet" | "Mobile", name?: RegExp) => {
    await device.click();
    await page
      .locator(
        `[data-design-interact-device-panel] [data-design-interact-device-kind] [aria-label="${kind}"]`,
      )
      .click();
    if (name) await pickPreset(name);
    await page.keyboard.press("Escape");
    await expect(
      page.locator("[data-design-interact-device-panel]"),
    ).toHaveCount(0);
  };
  const pickPreset = async (name: RegExp) => {
    await page
      .locator(
        "[data-design-interact-device-panel] [data-design-interact-device-preset]",
      )
      .click();
    await page.getByRole("option", { name }).click();
  };

  // A screen that matches no preset reads by its width: a desktop's slight corner.
  await expect.poll(radius).toBe("12px");

  await pick("Tablet");
  await expect.poll(radius).toBe("24px");

  await pick("Mobile", /iPhone 17\b(?! P)/);
  await expect.poll(radius).toBe("32px");

  // The page is cut to that corner, not painted over it.
  expect(await cornerOf(card.locator("[data-screen-content]"))).toEqual({
    radius: "32px",
    overflow: "clip",
  });
});
