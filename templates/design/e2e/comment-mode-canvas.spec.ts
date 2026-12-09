import { type Locator } from "@playwright/test";

import { expect, test } from "./rails";

test.use({ viewport: { width: 1440, height: 1000 } });

const COMMENT_SCREEN = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:40px;font-family:system-ui;background:#ffffff">
  <section data-agent-native-node-id="card" data-agent-native-layer-name="Card" style="width:480px;padding:24px;background:#eef2f7">
    <button data-agent-native-node-id="deep-button" data-agent-native-layer-name="Deep button" style="width:200px;height:48px">Deep Layer Button</button>
  </section>
  <p class="plain-copy" style="margin:24px 0 0;font-size:20px">Plain copy</p>
</body></html>`;

test("keyboard placement moves the comment target and restores focus after cancellation", async ({
  app,
}) => {
  const { page } = app;
  await app.open(await app.seed(COMMENT_SCREEN));
  await app.zoomToFit();
  const comment = page.locator(
    '[data-design-bottom-toolbar] button[aria-label="Comment"]',
  );
  await comment.press("Enter");
  const threads = page.locator("[data-design-comments-panel]");
  await expect(threads).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(threads).toBeHidden();
  const plane = page.locator("[data-review-click-plane]:focus");
  await expect(plane).toHaveCount(1);
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect(plane).toHaveText("60%, 49%");
  await page.keyboard.press("Enter");
  const draft = page.getByRole("textbox", { name: "Leave feedback…" });
  await expect(draft).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(draft).toBeHidden();
  await expect(plane).toHaveText("60%, 49%");
  await page.keyboard.press("Escape");
  await expect(comment).toBeFocused();
  await expect(comment).toHaveAttribute("aria-pressed", "false");
  expect(await app.selectedLayers()).toEqual([]);
});

test("comment mode keeps pan, hover and popover focus off the design below", async ({
  app,
}) => {
  const page = app.page;
  await app.open(await app.seed(COMMENT_SCREEN));
  await app.zoomToFit();
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Comment"]')
    .click();

  const frame = page.locator("iframe").first();
  const surface = (await page
    .locator("[data-multi-screen-canvas-surface]")
    .first()
    .boundingBox())!;
  const frameTopBefore = (await frame.boundingBox())!.y;
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92,
  );
  await page.mouse.wheel(0, 200);
  await expect
    .poll(async () => (await frame.boundingBox())!.y)
    .toBeLessThan(frameTopBefore);

  // A middle-button drag starts on the click plane and pans until it is released.
  const dragStartY = (await frame.boundingBox())!.y;
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92,
  );
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92 + 60,
    { steps: 6 },
  );
  await page.mouse.up({ button: "middle" });
  const dragEndY = (await frame.boundingBox())!.y;
  expect(dragEndY).toBeGreaterThan(dragStartY);
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92 + 120,
    { steps: 4 },
  );
  expect((await frame.boundingBox())!.y).toBe(dragEndY);

  const liveFrame = page
    .frameLocator("iframe[data-design-preview-iframe]")
    .first();
  const highlight = page.locator("[data-review-hover-highlight]");
  const center = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  // The highlight is drawn a frame after the pointer moves, so alignment is polled.
  const highlightAligned = async (target: Locator) => {
    const box = await target.boundingBox();
    const highlightBox = await highlight.boundingBox();
    if (!box || !highlightBox) return false;
    return [
      [highlightBox.x, box.x],
      [highlightBox.y, box.y],
      [highlightBox.width, box.width],
      [highlightBox.height, box.height],
    ].every(([actual, expected]) => Math.abs(actual - expected) < 3);
  };

  const button = liveFrame.locator('[data-agent-native-node-id="deep-button"]');
  const buttonCenter = await center(button);
  await page.mouse.move(buttonCenter.x, buttonCenter.y);
  await expect(highlight).toHaveCount(1);
  await expect.poll(() => highlightAligned(button)).toBe(true);
  expect(await app.selectedLayers()).toEqual([]);

  // Plain copy has no node id, so its hit comes back as a selector with the box the bridge reported.
  const copy = liveFrame.locator(".plain-copy");
  const copyCenter = await center(copy);
  await page.mouse.move(copyCenter.x, copyCenter.y);
  await expect(highlight).toHaveCount(1);
  await expect.poll(() => highlightAligned(copy)).toBe(true);

  await page.mouse.move(buttonCenter.x, buttonCenter.y);
  await expect.poll(() => highlightAligned(button)).toBe(true);
  await page.mouse.click(buttonCenter.x, buttonCenter.y);
  const composer = page.getByRole("textbox", { name: "Leave feedback…" });
  await expect(composer).toBeVisible();
  // A middle-button pan over the plane must leave the open composer focused.
  await expect(composer).toBeFocused();
  const composerDragStartY = (await frame.boundingBox())!.y;
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92,
  );
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92 - 40,
    { steps: 4 },
  );
  await page.mouse.up({ button: "middle" });
  expect((await frame.boundingBox())!.y).toBeLessThan(composerDragStartY);
  await expect(composer).toBeFocused();
  // The highlight stays on the element while its composer is open, including when the pointer moves onto it.
  const popover = page.locator("[data-review-popover]").last();
  const popoverBox = (await popover.boundingBox())!;
  await page.mouse.move(
    popoverBox.x + popoverBox.width / 2,
    popoverBox.y + popoverBox.height / 2,
  );
  await expect.poll(() => highlightAligned(button)).toBe(true);
  await page.mouse.click(
    popoverBox.x + popoverBox.width / 2,
    popoverBox.y + popoverBox.height / 2,
  );
  expect(await app.selectedLayers()).toEqual([]);
});

const REPEATED_SCREEN = `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:40px;font-family:system-ui;background:#ffffff">
  <p data-loc="repeat.tsx:1" class="repeat" style="margin:0 0 24px;font-size:20px">Repeated instance</p>
  <p data-loc="repeat.tsx:1" class="repeat" style="margin:0;font-size:20px">Repeated instance</p>
</body></html>`;

test("a pin on a repeated instance stays on that instance when the canvas pans", async ({
  app,
}) => {
  const page = app.page;
  await app.open(await app.seed(REPEATED_SCREEN));
  await app.zoomToFit();
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Comment"]')
    .click();

  const liveFrame = page
    .frameLocator("iframe[data-design-preview-iframe]")
    .first();
  const second = liveFrame.locator(".repeat").nth(1);
  const center = async () => {
    const box = (await second.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const pinOffset = async () => {
    const pin = (await page
      .locator("[data-review-pin]")
      .first()
      .boundingBox())!;
    const target = (await second.boundingBox())!;
    return {
      x: pin.x + pin.width / 2 - (target.x + target.width / 2),
      y: pin.y + pin.height / 2 - (target.y + target.height / 2),
    };
  };

  const secondCenter = await center();
  await page.mouse.click(secondCenter.x, secondCenter.y);
  const composer = page.getByRole("textbox", { name: "Leave feedback…" });
  await composer.fill("Repeat check");
  await page
    .locator('form:has([role="textbox"][aria-label="Leave feedback…"])')
    .first()
    .getByRole("button", { name: "Comment", exact: true })
    .click();
  await expect(page.locator("[data-review-pin]")).toHaveCount(1);
  const before = await pinOffset();
  expect(Math.abs(before.y)).toBeLessThan(6);

  const surface = (await page
    .locator("[data-multi-screen-canvas-surface]")
    .first()
    .boundingBox())!;
  await page.mouse.move(
    surface.x + surface.width * 0.5,
    surface.y + surface.height * 0.92,
  );
  await page.mouse.wheel(0, 120);
  await expect
    .poll(async () => {
      const offset = await pinOffset();
      return Math.hypot(offset.x - before.x, offset.y - before.y) < 4;
    })
    .toBe(true);
});
