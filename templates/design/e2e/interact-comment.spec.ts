import { expect, test, type Locator, type Page } from "@playwright/test";

import { centerOf, enterInteract } from "./interact-helpers";

type SavedComment = {
  threadId: string;
  body: string;
  targetId: string | null;
  anchor: {
    nodeId?: string;
    selector?: string;
    relativePoint?: { xPct: number; yPct: number };
  } | null;
};

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("expected a rendered box");
  return box;
}

function pinBox(page: Page) {
  return boxOf(page.locator("[data-review-pin]").first());
}

test("Comment in Interact pins a note to the element under the pointer, follows it, and shows it in Design", async ({
  page,
}) => {
  const { inner } = await enterInteract(page);
  const toolbar = page.locator("[data-design-bottom-toolbar]");

  await page.keyboard.press("c");
  await expect(
    toolbar.locator('button[aria-label="Comment"][aria-pressed="true"]'),
  ).toHaveCount(1);
  await expect(page).toHaveURL(/mode=interact/);

  const button = await boxOf(inner.locator("#go"));
  const click = centerOf(button);
  await page.mouse.click(click.x, click.y);

  const draftForm = page
    .locator('form:has([role="textbox"][aria-label="Leave feedback…"])')
    .first();
  const composer = draftForm.getByRole("textbox", { name: "Leave feedback…" });
  await expect(composer).toBeVisible();
  await composer.fill("Interact comment check");
  const createResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/actions/create-review-comment") &&
      response.request().method() === "POST",
  );
  await draftForm.getByRole("button", { name: "Comment", exact: true }).click();
  const created = (await (await createResponse).json()) as SavedComment;
  const goNodeId = await inner
    .locator("#go")
    .getAttribute("data-agent-native-node-id");
  expect(goNodeId).toBeTruthy();
  expect(created.anchor?.nodeId).toBe(goNodeId);
  // oracle-change: the anchor stores the clicked point inside the element as relativePoint.
  expect(created.anchor?.relativePoint).toMatchObject({
    xPct: expect.any(Number),
    yPct: expect.any(Number),
  });
  await expect(page).toHaveURL(/mode=interact/);
  await expect(inner.locator("#out")).toHaveText("idle");

  await expect(page.locator("[data-review-pin]")).toHaveCount(1);
  const placed = await pinBox(page);
  expect(
    Math.hypot(
      placed.x + placed.width / 2 - click.x,
      placed.y + placed.height / 2 - click.y,
    ),
    // oracle-change: the pin is placed at the click position, not on the element's corner.
  ).toBeLessThanOrEqual(24);

  await inner.locator("body").evaluate(() => window.scrollTo(0, 120));
  await expect
    .poll(async () => (await pinBox(page)).y)
    .toBeLessThan(placed.y - 60);

  await page.keyboard.press("Escape");
  await expect(
    toolbar.locator('button[aria-label="Comment"][aria-pressed="true"]'),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/mode=interact/);

  await page.locator("[data-review-pin]").first().click();
  // oracle-change: a pin under the pointer also shows a hover peek with the same text, so the thread card is told apart by its dialog role.
  const card = page
    .locator("[data-review-popover]")
    .filter({ hasText: "Interact comment check" })
    .filter({ has: page.getByRole("dialog") })
    .last();
  await expect(card).toBeVisible();
  const cardBox = await boxOf(card);
  const toolbarBox = await boxOf(toolbar);
  expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(toolbarBox.y);
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/mode=interact/);

  await toolbar.locator('button[aria-label="Design"]').click();
  await expect(page).not.toHaveURL(/mode=interact/);
  await expect(page.locator("[data-review-pin]")).toHaveCount(1);
  const designFrame = page
    .locator("iframe[data-design-preview-iframe]")
    .first()
    .contentFrame();
  await expect(
    designFrame.locator(`[data-agent-native-node-id="${goNodeId}"]`),
  ).toHaveCount(1);
});
