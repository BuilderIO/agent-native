import { expect, test } from "@playwright/test";

import { appPath, gotoEditor, readSeedDesignId } from "./helpers";

test("a wrapped 320px toolbar consumes horizontal wheel navigation in both directions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(appPath("/home"));
  await gotoEditor(page, await readSeedDesignId());
  const dock = page.locator("[data-design-bottom-toolbar]");
  const zoom = dock.getByRole("button", { name: /^\d+%$/ });
  await expect(zoom).toBeVisible();
  const route = page.url();
  const historyLength = await page.evaluate(() => history.length);
  expect(
    await dock.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  await zoom.hover();
  for (const dx of [-300, 300]) {
    await dock.evaluate((node) => {
      node.removeAttribute("data-qa-wheel");
      node.addEventListener(
        "wheel",
        (event) => {
          node.setAttribute(
            "data-qa-wheel",
            JSON.stringify([event.isTrusted, event.defaultPrevented]),
          );
        },
        { once: true, passive: true },
      );
    });
    await page.mouse.wheel(dx, 0);
    await expect(dock).toHaveAttribute("data-qa-wheel", "[true,true]");
    await expect(page).toHaveURL(route);
  }
  await zoom.click();
  await expect(
    page.getByRole("textbox", { name: "Zoom percentage" }),
  ).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
});
