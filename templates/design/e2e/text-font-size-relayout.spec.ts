import { designFrame, selectTool } from "./helpers";
import { expect, test } from "./rails";

const BLANK =
  '<!doctype html><html><body style="margin:0"><main data-agent-native-node-id="canvas" style="position:relative;margin:40px;width:800px;height:500px;background:#fff"></main></body></html>';

for (const mode of ["click", "drag"] as const) {
  test(`a ${mode}-created text layer grows its box when the font size grows`, async ({
    app,
    page,
  }) => {
    const id = await app.seed(BLANK);
    await app.open(id);
    await app.zoomToFit();
    await app.settled();
    await selectTool(page, "Text");
    const a = await app.pagePoint(200, 200);
    if (mode === "click") {
      await page.mouse.click(a.x, a.y);
    } else {
      const b = await app.pagePoint(380, 240);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 6 });
      await page.mouse.up();
    }
    await expect(
      designFrame(page).locator(
        '[data-an-primitive="text"][contenteditable="true"]',
      ),
    ).toHaveCount(1);
    await page.keyboard.insertText("Testing");
    await page.keyboard.press("Escape");
    await app.settled();
    const info = () =>
      designFrame(page)
        .locator('[data-an-primitive="text"]')
        .first()
        .evaluate((n) => ({
          w: (n as HTMLElement).offsetWidth,
          h: (n as HTMLElement).offsetHeight,
        }));
    const before = await info();
    const size = page.getByLabel("Size", { exact: true }).first();
    await size.fill("64");
    await size.press("Enter");
    await app.settled();
    const after = await info();
    // 64px type at line-height 1.2 needs ~77px; the 16px box was at most 42px.
    expect(after.h).toBeGreaterThanOrEqual(76);
    expect(after.h).toBeGreaterThan(before.h);
  });
}

test("an empty dragged text box can be typed into and stays selectable", async ({
  app,
  page,
}) => {
  const id = await app.seed(BLANK);
  await app.open(id);
  await app.zoomToFit();
  await app.settled();
  await selectTool(page, "Text");
  const a = await app.pagePoint(200, 200);
  const b = await app.pagePoint(380, 240);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  const editing = designFrame(page).locator(
    '[data-an-primitive="text"][contenteditable="true"]',
  );
  await expect(editing).toHaveCount(1);
  // Empty, the box is still tall enough to hold the caret.
  expect(
    await editing.evaluate((n) => (n as HTMLElement).offsetHeight),
  ).toBeGreaterThan(0);
  await page.keyboard.insertText("Hi");
  await expect(editing).toHaveText("Hi");
  await page.keyboard.press("Escape");
  await app.settled();
  const text = designFrame(page).locator('[data-an-primitive="text"]').first();
  expect(
    await text.evaluate((n) => (n as HTMLElement).offsetHeight),
  ).toBeGreaterThan(0);
});
