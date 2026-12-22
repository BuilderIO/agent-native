import { expect, type Locator, type Page, test } from "@playwright/test";

import { checkInspectorGrid } from "../storybook/inspector-geometry";

export const STUDIO_CARD = `<!doctype html><html lang="en"><body>
    <section data-agent-native-node-id="card" data-agent-native-layer-name="Grid card"
      style="position:absolute;left:128px;top:64px;display:flex;flex-direction:column;gap:8px;width:320px;min-width:200px;max-width:1440px;height:220px;min-height:100px;max-height:1080px;padding:16px">
      <h2>Card heading</h2>
    </section>
  </body></html>`;

export async function resizeInspector(
  page: Page,
  rightPanel: Locator,
  targetPanelWidth: number,
) {
  const separator = page.locator(
    '[data-design-chrome-region="right-panel"] > [role="separator"]',
  );
  const separatorGeometry = await separator.boundingBox();
  const currentPanelGeometry = await rightPanel.boundingBox();
  if (!separatorGeometry || !currentPanelGeometry)
    throw new Error("Missing inspector resize handle or panel");
  const dragStartX = separatorGeometry.x + separatorGeometry.width / 2;
  await page.mouse.move(
    dragStartX,
    separatorGeometry.y + separatorGeometry.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    dragStartX - (targetPanelWidth - currentPanelGeometry.width),
    separatorGeometry.y + separatorGeometry.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(rightPanel).toHaveCSS("width", `${targetPanelWidth}px`);
}

export async function assertStudioInspector(page: Page) {
  const panel = page
    .locator('[data-design-chrome-region="right-panel"]')
    .first();
  const maxWidth = panel.getByRole("combobox", {
    name: "Max width",
    exact: true,
  });
  await expect(maxWidth).toHaveValue("1440");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const width of [280, 240, 320]) {
    if (width !== 280) await resizeInspector(page, panel, width);
    const inspector = panel.locator(".design-property-inspector");
    await page.mouse.move(0, 0);
    await test.info().attach(`studio-inspector-${width}.png`, {
      body: await inspector.screenshot({ animations: "disabled" }),
      contentType: "image/png",
    });
    await inspector.evaluate(checkInspectorGrid, width);
    if (width === 240) {
      await maxWidth.click();
      await expect(page.getByRole("option", { name: /Remove/i })).toBeVisible();
      await page.keyboard.press("Escape");
    }
  }
}
