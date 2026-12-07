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

test("Typography details fits both panels and returns keyboard focus", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");
  const trigger = page.getByRole("button", {
    name: "Typography details",
    exact: true,
  });
  await trigger.press("Enter");
  const popup = page.locator(
    '[data-design-chrome-region="right-panel"][aria-label="Typography details"]',
  );
  const basics = popup.getByRole("tab", { name: "Basics" });
  const details = popup.getByRole("tab", { name: "Details" });
  const overflow = () =>
    popup.evaluate((el) => el.scrollWidth - el.clientWidth);
  await expect(basics).toHaveAttribute("aria-selected", "true");
  await expect(popup.getByRole("tabpanel")).toContainText("Truncate text");
  await expect.poll(overflow).toBe(0);
  await basics.press("ArrowRight");
  await expect(details).toBeFocused();
  await expect(details).toHaveAttribute("aria-selected", "true");
  await expect(popup.getByRole("tabpanel")).toContainText("Decoration");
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

// oracle-change(templates/design/e2e/local-svg-file-import.spec.ts): clipboard SVG File paste, recolor and reload are owned by pasted-svg-image-inspector "clipboard SVG File paste in the parent editor stays editable after reload"
