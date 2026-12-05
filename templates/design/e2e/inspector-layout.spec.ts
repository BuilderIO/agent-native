import { expect, test, type Locator, type Page } from "@playwright/test";

import { waitForEditorBoot } from "./editor-boot";
import {
  appPath,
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

test("opens on the element header, then the sections in order, with no tab row", async ({
  page,
}) => {
  await gotoEditor(page, designId);
  await selectByText(page, "E2E Hero Heading");

  await expectHeaderThenSections(page);
});

for (const tab of ["comments", "tweaks", "code"]) {
  test(`ignores ?inspector=${tab} and stays on the design inspector`, async ({
    page,
  }) => {
    await page.goto(appPath(`/design/${designId}?inspector=${tab}`), {
      waitUntil: "domcontentloaded",
    });
    await waitForEditorBoot(page);
    await expect(
      page.getByRole("button", { name: "Move", exact: true }),
    ).toBeVisible();
    await selectByText(page, "E2E Hero Heading");

    await expectHeaderThenSections(page);
  });
}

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
  const firstEdge = titleEdges.at(0);
  const firstWidth = sectionWidths.at(0);
  if (firstEdge === undefined || firstWidth === undefined) {
    throw new Error("no inspector section headers were measured");
  }
  for (const edge of titleEdges) {
    expect(edge).toBeCloseTo(firstEdge, 0);
  }
  for (const width of sectionWidths) {
    expect(width).toBeCloseTo(firstWidth, 0);
  }
});
