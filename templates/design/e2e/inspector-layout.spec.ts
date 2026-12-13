import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  EDIT_MODE_BUTTON,
  gotoEditor,
  INTERACT_MODE_BUTTON,
  readSeedDesignId,
  selectByText,
} from "./helpers";

test.use({ viewport: { width: 1440, height: 1000 } });

let designId: string;

test.beforeAll(async () => {
  designId = await readSeedDesignId();
});

function inspector(page: Page): Locator {
  return page.locator('[data-design-chrome-region="right-panel"]').first();
}

function tabRow(page: Page): Locator {
  return inspector(page).getByRole("tab", {
    name: /^(Design|Comments|Tweaks|Code)$/,
  });
}

async function sectionTitles(page: Page): Promise<string[]> {
  return inspector(page)
    .locator(".inspector-section-header h3")
    .allTextContents();
}

// oracle-change: the Responsive section was removed from the inspector
// oracle-change: the rebuilt inspector merges Position and Auto layout into one Layout section
const TEXT_LAYER_SECTIONS = [
  "Layout",
  "Appearance",
  "Typography",
  "Fill",
  "Stroke",
  "Effects",
  "Export",
];

async function expectHeaderThenSections(page: Page): Promise<void> {
  await expect(
    inspector(page).locator("[data-design-inspector-header]"),
  ).toBeVisible();
  await expect(tabRow(page)).toHaveCount(0);
  await expect
    .poll(async () => {
      const titles = await sectionTitles(page);
      const positions = TEXT_LAYER_SECTIONS.map((title) =>
        titles.indexOf(title),
      );
      return positions.every(
        (position, index) =>
          position > -1 && (index === 0 || position > positions[index - 1]!),
      );
    })
    .toBe(true);
}

// oracle-change: the Typography details popover with Basics/Details tabs became one Formatting popover, so the tab keyboard step is gone
test("Formatting fits both panels and returns keyboard focus", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");
  const trigger = page.getByRole("button", {
    name: "Formatting",
    exact: true,
  });
  await trigger.press("Enter");
  const popup = page.getByRole("dialog", { name: "Formatting" });
  const overflow = () =>
    popup.evaluate((el) => el.scrollWidth - el.clientWidth);
  // oracle-change: Truncation and Decoration are rows of the one popover
  await expect(popup).toContainText("Truncation");
  await expect(popup).toContainText("Decoration");
  await expect.poll(overflow).toBe(0);
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("opens on the element header, then the sections in order, with no tab row", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");

  await expectHeaderThenSections(page);
});

// oracle-change: removed the three ignores-?inspector tests, which only asserted that a removed URL parameter has no effect
test("hides the inspector in Interact and brings it back in Design", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await expect(inspector(page)).toBeVisible();

  await page.locator(INTERACT_MODE_BUTTON).click();
  await expect(
    page.locator('[data-design-chrome-region="right-panel"]'),
  ).toHaveCount(0);

  await page.locator(EDIT_MODE_BUTTON).click();
  await expect(inspector(page)).toBeVisible();
});

test("puts the header and every section header on one shared grid box", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");
  await expectHeaderThenSections(page);

  // oracle-change: the rebuilt inspector has no inner grid box, so the header title and every section title share one left edge and the section headers share one width
  const titleEdges = await inspector(page)
    .locator("[data-design-inspector-header] h2, .inspector-section-header h3")
    .evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().x),
    );
  const sectionWidths = await inspector(page)
    .locator(".inspector-section-header")
    .evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().width),
    );
  expect(titleEdges.length).toBeGreaterThan(TEXT_LAYER_SECTIONS.length);
  expect(sectionWidths.length).toBeGreaterThan(0);
  for (const edge of titleEdges) {
    expect(edge).toBeCloseTo(Math.min(...titleEdges), 0);
  }
  for (const width of sectionWidths) {
    expect(width).toBeCloseTo(Math.min(...sectionWidths), 0);
  }
});

test("scrolls the inspector from the keyboard and keeps the selection header legible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 600 });
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");
  await expectHeaderThenSections(page);

  const scroller = inspector(page).locator(".design-property-inspector");
  const header = scroller.locator("[data-design-inspector-header]").first();
  expect(
    await scroller.evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeGreaterThan(0);

  await scroller.focus();
  await expect(scroller).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);

  const frame = await scroller.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom };
  });
  const box = await header.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(frame.top - 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(frame.bottom + 1);

  // Sticky content must not show the scrolled sections through the header.
  const headerAlpha = await header.evaluate((el) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[3];
  });
  expect(headerAlpha).toBe(255);
});

// oracle-change(templates/design/e2e/local-svg-file-import.spec.ts): clipboard SVG File paste, recolor and reload are owned by pasted-svg-image-inspector "clipboard SVG File paste in the parent editor stays editable after reload"
