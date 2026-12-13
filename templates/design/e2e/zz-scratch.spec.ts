import { writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { gotoEditor, readSeedDesignId, selectByText } from "./helpers";
test.use({
  viewport: { width: 1440, height: 600 },
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
});
test("scratch", async ({ page }) => {
  const id = await readSeedDesignId();
  await gotoEditor(page, id);
  await selectByText(page, "E2E Hero Heading");
  const s = page.locator('[data-design-chrome-region="right-panel"] .design-property-inspector').first();
  await s.waitFor();
  await page.keyboard.press("Tab");
  const m = await s.evaluate((el) => ({
    gutter: el.offsetWidth - el.clientWidth,
    pseudoWidth: getComputedStyle(el, "::-webkit-scrollbar").width,
    sbWidth: getComputedStyle(el).scrollbarWidth,
    supports: CSS.supports("selector(::-webkit-scrollbar)"),
    sbColor: getComputedStyle(el).scrollbarColor,
    rootSb: getComputedStyle(document.documentElement).scrollbarWidth,
  }));
  writeFileSync(`/root/app/code/.tmp/scratch-${process.env.SCRATCH_LABEL}.json`, JSON.stringify(m));
  const box = await s.boundingBox();
  await page.screenshot({ path: `/root/app/code/.tmp/scratch-${process.env.SCRATCH_LABEL}.png`, clip: { x: box!.x, y: box!.y, width: box!.width, height: box!.height } });
});
