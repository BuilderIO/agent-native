import { type Locator, type Page } from "@playwright/test";

import { appPath, pickFrameMode } from "./helpers";
import { expect, test } from "./rails";

const FIRST_SCREEN_HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:400px;height:300px"><h1 data-agent-native-node-id="first-title" style="margin:20px">First screen</h1></body></html>`;
const ABSOLUTE_PAIR_HTML = `<!doctype html><html><head><script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.15.11/dist/cdn.min.js"></script></head><body x-data="{ open: true }" style="margin:0;width:320px;height:200px">
      <section x-show="open" style="position:absolute;left:12px;top:16px;width:80px;height:40px">Alpha</section>
      <section style="position:absolute;left:112px;top:16px;width:80px;height:40px">Beta</section>
    </body></html>`;

type DesignRecord = {
  data?: unknown;
  files?: Array<{ id: string; filename?: string; content?: string }>;
};

function designData(record: DesignRecord): Record<string, any> {
  return typeof record.data === "string"
    ? JSON.parse(record.data || "{}")
    : ((record.data ?? {}) as Record<string, any>);
}

async function readDesign(page: Page, designId: string) {
  const response = await page.request.get(
    appPath(`/_agent-native/actions/get-design?id=${designId}`),
  );
  if (!response.ok()) throw new Error(await response.text());
  return (await response.json()) as DesignRecord;
}

/** The inspector's Gap field shows exactly this value, not a clipped prefix of it. */
async function expectGapField(layout: Locator, value: string) {
  // oracle-change: Gap is a token field with the combobox role
  const gap = layout.getByRole("combobox", { name: "Gap", exact: true });
  await expect(gap).toHaveValue(value);
  expect(
    await gap.evaluate(
      (input: HTMLInputElement) => input.scrollWidth <= input.clientWidth,
    ),
    `the Gap field clips "${value}"`,
  ).toBe(true);
}

async function emptyBoardPoint(page: Page) {
  const point = await page.evaluate(() => {
    const world = document.querySelector("[data-multi-screen-canvas-world]");
    const surface = (world?.parentElement ?? world) as HTMLElement | null;
    if (!surface) return null;
    const rect = surface.getBoundingClientRect();
    const cards = Array.from(
      document.querySelectorAll("[data-screen-card]"),
    ).map((element) => element.getBoundingClientRect());
    for (let y = rect.top + 60; y < rect.bottom - 60; y += 40) {
      for (let x = rect.left + 60; x < rect.right - 60; x += 40) {
        if (
          cards.some(
            (card) =>
              x >= card.left - 24 &&
              x <= card.right + 24 &&
              y >= card.top - 24 &&
              y <= card.bottom + 24,
          )
        ) {
          continue;
        }
        const hit = document.elementFromPoint(x, y);
        if (hit && surface.contains(hit)) return { x, y };
      }
    }
    return null;
  });
  if (!point) throw new Error("no empty canvas point found");
  return point;
}

// oracle-change: the toolbar no longer draws Pages, so the Page-creation test that was here is removed.
function designFrameForScreen(page: Page, screenId: string) {
  return page
    .locator(
      `iframe[data-design-preview-iframe][data-screen-iframe-id="${screenId}"]`,
    )
    .contentFrame();
}

test("Screen Shift+A saves inferred padding with layout in one undoable edit", async ({
  app,
  page,
}) => {
  const designId = await app.seed(ABSOLUTE_PAIR_HTML);
  const screenId = (await readDesign(page, designId)).files![0]!.id;
  const savedSource = async () =>
    (await readDesign(page, designId)).files?.find(
      (file) => file.id === screenId,
    )?.content;
  await app.open(designId);
  await app.settled();
  const beforeLayout = await savedSource();
  const shell = page.locator(
    `[data-screen-shell][data-frame-id="${screenId}"]`,
  );
  const frame = designFrameForScreen(page, screenId);
  await expect(frame.getByText("Alpha", { exact: true })).toBeVisible();
  await shell.locator("[data-frame-title]").click();
  await page.keyboard.press("Shift+a");
  const expectLayout = async () => {
    await expect(frame.locator("body")).toHaveCSS("display", "flex");
    await expect(frame.locator("body")).toHaveCSS("gap", "20px");
    await expect(frame.locator("body")).toHaveCSS("padding", "12px");
    await expect
      .poll(
        async () =>
          (await readDesign(page, designId)).files?.find(
            (file) => file.id === screenId,
          )?.content,
      )
      .toMatch(/padding:\s*12px/);
  };
  await expectLayout();
  const primary = process.platform === "darwin" ? "Meta" : "Control";
  await page.keyboard.press(`${primary}+z`);
  await expect(frame.locator("body")).toHaveCSS("display", "block");
  await expect(frame.getByText("Alpha", { exact: true })).toHaveCSS(
    "position",
    "absolute",
  );
  await expect
    .poll(savedSource, {
      message: "one undo restores the saved source, padding included",
    })
    .toBe(beforeLayout);
  await page.keyboard.press(`${primary}+Shift+z`);
  await expectLayout();
  await page.reload();
  await expectLayout();
  const saved = (await readDesign(page, designId)).files?.find(
    (file) => file.id === screenId,
  )?.content;
  expect(saved).toContain('x-data="{ open: true }"');
  expect(saved).toContain('x-show="open"');
  await shell.locator("[data-frame-title]").click();
  await expectGapField(
    page
      // oracle-change: the Auto layout section merged into the Layout section
      .getByRole("heading", { name: "Layout", exact: true })
      .locator("xpath=ancestor::section"),
    "20",
  );
});
