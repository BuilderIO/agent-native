import { expect, test } from "@playwright/test";

import { enterInteract } from "./interact-helpers";

test("the wheel, a pinch, a middle or Space drag and the zoom keys leave the Interact frame where it is", async ({
  page,
}) => {
  const { frame, inner } = await enterInteract(page);
  const before = (await frame.boundingBox())!;
  const onPage = { x: before.x + before.width / 2, y: before.y + 150 };
  const onMargin = { x: before.x - 80, y: before.y + before.height / 2 };

  const frameIsUnmoved = async (gesture: string) => {
    const after = (await frame.boundingBox())!;
    for (const key of ["x", "y", "width", "height"] as const) {
      expect(after[key], `${gesture}: ${key}`).toBeCloseTo(before[key], 1);
    }
  };

  for (const at of [onPage, onMargin]) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, 240);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -240);
    await page.keyboard.up("Control");
    await page.keyboard.down("Meta");
    await page.mouse.wheel(0, -240);
    await page.keyboard.up("Meta");
  }
  await page.waitForTimeout(300);
  await frameIsUnmoved("wheel and pinch");

  for (const at of [onPage, onMargin]) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(at.x + 120, at.y + 90, { steps: 4 });
    await page.mouse.up({ button: "middle" });
  }
  await page.keyboard.down("Space");
  await page.mouse.move(onPage.x, onPage.y);
  await page.mouse.down();
  await page.mouse.move(onPage.x + 120, onPage.y + 90, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  await frameIsUnmoved("middle and Space drag");

  await inner.locator("#go").focus();
  for (const chord of [
    "Control+Equal",
    "Control+Minus",
    "Control+Digit0",
    "Meta+Equal",
    "Meta+Minus",
    "Meta+Digit0",
    "Shift+Digit1",
    "Shift+Digit2",
    "Equal",
    "Minus",
  ]) {
    await page.keyboard.press(chord);
  }
  await page.waitForTimeout(300);
  await frameIsUnmoved("zoom keys");
  // Still in Interact: the gestures did not leave it either.
  await expect(
    page.locator('[data-design-bottom-toolbar] button[aria-label="Interact"]'),
  ).toHaveAttribute("aria-pressed", "true");
});

// oracle-change: the zoom control is gone; the preview always fits, so this checks the fit for Responsive and for a rotated phone instead of chosen percentages
test("the preview always fits: Responsive fills the space, a phone shows its own aspect, and Rotate turns it", async ({
  page,
}) => {
  const { frame } = await enterInteract(page);
  await expect(page.locator("[data-design-interact-zoom]")).toHaveCount(0);
  const box = async () => {
    const found = await frame.boundingBox();
    if (!found) throw new Error("the Interact frame has no box");
    return found;
  };
  const responsive = await box();

  await page
    .locator("[data-design-bottom-toolbar] [data-design-interact-device]")
    .click();
  const panel = page.locator("[data-design-interact-device-panel]");
  await expect(
    panel.locator("[data-design-interact-responsive]"),
  ).toHaveAttribute("aria-pressed", "true");
  await panel
    .locator('[data-design-interact-device-kind] [aria-label="Mobile"]')
    .click();
  await expect
    .poll(async () => {
      const { width, height } = await box();
      return Math.round((width / height) * 100);
    })
    .toBe(Math.round((320 / 568) * 100));
  expect((await box()).width).toBeLessThan(responsive.width);

  await panel.locator("[data-design-interact-rotate]").click();
  await expect
    .poll(async () => {
      const { width, height } = await box();
      return Math.round((width / height) * 100);
    })
    .toBe(Math.round((568 / 320) * 100));
  await expect(panel.locator('input[aria-label="Width"]')).toHaveValue("568");
});
