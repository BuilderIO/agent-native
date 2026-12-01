import { appPath, selectTool } from "./helpers";
import { expect, test } from "./rails";

test("canvas stays drawable while the first screen is generating", async ({
  app,
  page,
}) => {
  const created = await page.request.post(
    appPath("/_agent-native/actions/create-design"),
    {
      data: {
        title: "generation-keeps-canvas-live",
        projectType: "prototype",
      },
    },
  );
  expect(created.ok()).toBe(true);
  const { id: designId } = (await created.json()) as { id: string };
  app.adopt(designId);
  app.allowFailure(
    new RegExp(`unexpected page load: .*/design/${designId}`),
    "the generation marker is seeded before the first load",
  );

  await page.addInitScript((id) => {
    if (window !== window.top) return;
    const key = `design.pending-generation.${id}`;
    if (sessionStorage.getItem(key)) return;
    const now = Date.now();
    sessionStorage.setItem(
      key,
      JSON.stringify({
        prompt: "a coffee shop landing page",
        createdAt: now,
        startedAt: now,
        runTabId: "e2e-run-tab",
        attempt: 1,
      }),
    );
  }, designId);
  await page.goto(appPath(`/design/${designId}`), {
    waitUntil: "domcontentloaded",
  });

  const canvas = page.locator("[data-design-canvas-container]");
  await expect(canvas).toBeVisible();
  await expect(page.locator("[data-generating-screen-ghost]")).toBeVisible();

  const box = (await canvas.boundingBox())!;
  const ghostTracksCanvas = () =>
    page.evaluate(() => {
      const ghost = document
        .querySelector("[data-generating-screen-ghost]")!
        .getBoundingClientRect();
      const world = document.querySelector("[data-multi-screen-canvas-world]")!;
      const origin = world.getBoundingClientRect();
      const camera = new DOMMatrix(getComputedStyle(world).transform);
      return {
        scale: camera.a,
        panX: camera.e,
        panY: camera.f,
        offsetX: ghost.x - origin.x - 240 * camera.a,
        offsetY: ghost.y - origin.y - (240 - 24) * camera.a,
        width: ghost.width - 1440 * camera.a,
      };
    });
  const resting = await ghostTracksCanvas();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
  await page.mouse.wheel(60, 90);
  await page.waitForTimeout(40);
  const mid = await ghostTracksCanvas();
  expect(
    Math.abs(mid.panX - resting.panX) + Math.abs(mid.panY - resting.panY),
    "the wheel moved the camera",
  ).toBeGreaterThan(5);
  expect(Math.abs(mid.offsetX)).toBeLessThan(1.5);
  expect(Math.abs(mid.offsetY)).toBeLessThan(1.5);
  expect(Math.abs(mid.width)).toBeLessThan(1.5);

  await selectTool(page, "Rectangle");
  const from = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.45 };
  await page.waitForTimeout(250);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 120, from.y + 90, { steps: 12 });
  await page.waitForTimeout(300);
  await page.mouse.up();

  const rectangleLayer = page.getByText("Rectangle", { exact: true }).first();
  await expect(rectangleLayer).toBeVisible();
  await expect(page.locator("[data-generating-screen-ghost]")).toBeVisible();

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "File", exact: true }).click();
  await expect(rectangleLayer).toBeVisible();
});

test("generating preview grows to the streamed document instead of clipping at the viewport", async ({
  app,
  page,
}) => {
  const created = await page.request.post(
    appPath("/_agent-native/actions/create-design"),
    {
      data: {
        title: "generation-preview-grows",
        projectType: "prototype",
      },
    },
  );
  expect(created.ok()).toBe(true);
  const { id: designId } = (await created.json()) as { id: string };
  app.adopt(designId);
  app.allowFailure(
    new RegExp(`unexpected page load: .*/design/${designId}`),
    "the generation marker is seeded before the first load",
  );

  await page.addInitScript((id) => {
    if (window !== window.top) return;
    const key = `design.pending-generation.${id}`;
    if (sessionStorage.getItem(key)) return;
    const now = Date.now();
    sessionStorage.setItem(
      key,
      JSON.stringify({
        prompt: "a coffee shop landing page",
        createdAt: now,
        startedAt: now,
        runTabId: "e2e-run-tab",
        attempt: 1,
      }),
    );
  }, designId);
  await page.goto(appPath(`/design/${designId}`), {
    waitUntil: "domcontentloaded",
  });

  const ghost = page.locator("[data-generating-screen-ghost]");
  await expect(ghost).toBeVisible();

  // A `100vh` hero (900px on the desktop viewport) plus a 700px section below
  // it: the preview must reach the full height and stop, not chase its own vh.
  const documentHeight = 1600;
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><section style="height:100vh;background:#eee">Hero</section><section id="lower" style="height:700px;background:#ccc">Lower section</section></body></html>`;
  await page.evaluate(
    ({ id, content }) => {
      window.dispatchEvent(
        new CustomEvent("agent-native:tool-input", {
          detail: {
            phase: "start",
            tool: "generate-design",
            id: "e2e-generate-call",
            argsText: JSON.stringify({
              designId: id,
              files: [{ filename: "index.html", content }],
            }),
          },
        }),
      );
    },
    { id: designId, content: html },
  );

  const status = ghost.locator(".an-generating");
  await expect(status).toHaveAttribute("data-status", "streaming");

  const sizes = () =>
    page.evaluate(() => {
      const world = document.querySelector("[data-multi-screen-canvas-world]")!;
      const scale = new DOMMatrix(getComputedStyle(world).transform).a;
      const surface = document
        .querySelector("[data-generating-screen-ghost] .an-generating-surface")!
        .getBoundingClientRect();
      const frame = document
        .querySelector("[data-generating-screen-ghost] iframe")!
        .getBoundingClientRect();
      return {
        scale,
        surfaceHeight: surface.height / scale,
        frameHeight: frame.height / scale,
        surfaceBottom: surface.bottom,
        frameBottom: frame.bottom,
      };
    });
  // The streamed entrance animation can add a few px to the bridge's reading,
  // so the full page is 1600 to 1610, never the fixed 900px frame.
  const fullHeight = { min: documentHeight, max: documentHeight + 10 };
  await expect
    .poll(async () => (await sizes()).frameHeight, {
      message: "the iframe grew to the full streamed document",
    })
    .toBeGreaterThanOrEqual(fullHeight.min);
  await expect(status).toHaveAttribute("data-status", "streaming");

  // Let the streamed-in entrance of the lower section finish, so the height
  // sampled below is the settled one rather than one mid-animation. With no
  // animation running (reduced motion, drafting) this resolves at once.
  const lowerSection = page
    .frameLocator("[data-generating-screen-ghost] iframe")
    .locator("#lower");
  await lowerSection.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const grown = await sizes();
  expect(grown.frameHeight).toBeLessThanOrEqual(fullHeight.max);
  expect(grown.surfaceHeight).toBeGreaterThanOrEqual(fullHeight.min);
  expect(grown.surfaceHeight).toBeLessThanOrEqual(fullHeight.max);
  expect(grown.frameBottom).toBeLessThanOrEqual(grown.surfaceBottom + 1);

  // A runaway `100vh` feedback loop keeps growing frame after frame.
  const sampled = await page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const world = document.querySelector(
          "[data-multi-screen-canvas-world]",
        )!;
        const frame = document.querySelector(
          "[data-generating-screen-ghost] iframe",
        )!;
        const heights: number[] = [];
        const sample = () => {
          const scale = new DOMMatrix(getComputedStyle(world).transform).a;
          heights.push(frame.getBoundingClientRect().height / scale);
          if (heights.length === 40) resolve(heights);
          else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }),
  );
  for (const height of sampled) {
    expect(Math.abs(height - sampled[0]!)).toBeLessThan(0.5);
    expect(height).toBeLessThanOrEqual(fullHeight.max);
  }
  const settled = await sizes();
  expect(settled.surfaceHeight).toBeLessThanOrEqual(fullHeight.max);

  await expect(status).toHaveAttribute("data-status", "streaming");
  const lower = await lowerSection.boundingBox();
  expect(lower, "the lower section rendered").not.toBeNull();
  expect(
    lower!.y + lower!.height,
    "the lower section sits inside the preview surface, not clipped below it",
  ).toBeLessThanOrEqual(settled.surfaceBottom + 1);
});
