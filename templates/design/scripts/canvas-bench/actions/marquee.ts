import {
  LONG_FRAME_MS,
  SETTLE_AFTER_LEG_MS,
  median,
  percentile,
  readCamera,
  round,
  waitForCameraRest,
  type ActionContext,
  type ActionResult,
  type CanvasBenchAction,
} from "../lib.ts";

// Pinned to one real design: drag a marquee around the narrow breakpoint frame
// on the right of the Home screen and check it gets selected. Run with
// `--design HWQT49x1B75KY8b-Hn3EV`.
const DESIGN_ID = "HWQT49x1B75KY8b-Hn3EV";
const SCREEN_ID = "Sh0n0AG2CKasqvrOmMss-";
const OPEN_QUERY = `editorView=overview&screen=${SCREEN_ID}&zoom=3.78`;

const PAD_PX = 6;
const DRAG_STEPS = 40;
const DRAG_STEP_INTERVAL_MS = 16;
const SIZE_TOLERANCE_PX = 4;
const SELECTION_TIMEOUT_MS = 4000;
const SELECTION_POLL_MS = 50;
const SELECTION_QUIET_MS = 300;
const POSITION_TOLERANCE = 0.5;

type Rect = { left: number; top: number; right: number; bottom: number };
type Point = { x: number; y: number };

const readRects = (ctx: ActionContext, selector: string) =>
  ctx.page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }),
    selector,
  );

const readScreenRects = async (ctx: ActionContext) => ({
  clear: await ctx.page.evaluate(() => window.__bench?.clearArea() ?? null),
  copies: await readRects(
    ctx,
    `[data-screen-shell][data-frame-id="${SCREEN_ID}"] [data-screen-content]`,
  ),
});

const startPointIsEmpty = (ctx: ActionContext, x: number, y: number) =>
  ctx.page.evaluate(
    ({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return !!hit && !hit.closest("[data-screen-shell]");
    },
    { x, y },
  );

const installLatencyProbe = (ctx: ActionContext) =>
  ctx.page.evaluate(() => {
    const pending: number[] = [];
    const latencies: number[] = [];
    const onMove = (event: MouseEvent) => {
      if (event.buttons & 1) pending.push(event.timeStamp);
    };
    window.addEventListener("mousemove", onMove, true);
    let last = "";
    let frame: number;
    const tick = () => {
      const rect = document
        .querySelector("[data-canvas-marquee]")
        ?.getBoundingClientRect();
      const key = rect
        ? `${rect.left},${rect.top},${rect.width},${rect.height}`
        : "";
      if (key !== last) {
        last = key;
        const now = performance.now();
        for (const at of pending) latencies.push(now - at);
        pending.length = 0;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.__stopDragProbe = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("mousemove", onMove, true);
      delete window.__stopDragProbe;
      return latencies;
    };
  });

const collectLatencies = (ctx: ActionContext) =>
  ctx.page.evaluate(() => window.__stopDragProbe?.());

const readOverlay = async (ctx: ActionContext) => {
  const [rect] = await readRects(ctx, "[data-canvas-marquee]");
  return rect
    ? {
        left: rect.left,
        top: rect.top,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
      }
    : null;
};

// A selection box that matches the target frame's rectangle means that frame is
// selected; every box is returned so a failure shows what was selected instead.
const readSelection = async (ctx: ActionContext, target: Rect) => {
  const boxes = await readRects(ctx, "[data-frame-selection-box]");
  return {
    count: boxes.length,
    boxes,
    targetSelected: boxes.some(
      (b) =>
        Math.abs(b.left - target.left) < 3 &&
        Math.abs(b.top - target.top) < 3 &&
        Math.abs(b.right - target.right) < 3,
    ),
  };
};

type Saved = { x: number; y: number; rotation: number };

async function readPersistedPosition(
  ctx: ActionContext,
): Promise<Saved | null> {
  const response = await fetch(
    `${ctx.options.baseUrl}/_agent-native/actions/get-design?id=${ctx.designId}&includeFileContent=false`,
  );
  if (!response.ok) return null;
  const design = (await response.json()) as { data?: string | null };
  const frame = design.data
    ? JSON.parse(design.data)?.canvasFrames?.[SCREEN_ID]
    : null;
  return typeof frame?.x === "number" && typeof frame?.y === "number"
    ? { x: frame.x, y: frame.y, rotation: frame.rotation ?? 0 }
    : null;
}

const action: CanvasBenchAction = {
  name: "marquee",
  async run(ctx: ActionContext): Promise<ActionResult> {
    const { page, run } = ctx;
    if (ctx.designId !== DESIGN_ID) {
      ctx.fail(
        `marquee is pinned to design ${DESIGN_ID}; run it with --design ${DESIGN_ID}`,
      );
    }
    // The design is the user's own, so a press that lands on a screen would
    // move it. The saved position is checked at the end.
    const positionBefore = await readPersistedPosition(ctx);
    if (!positionBefore) {
      ctx.fail(`run ${run}: could not read the saved position of the screen`);
    }
    await page.goto(`${ctx.designUrl}?${OPEN_QUERY}`, {
      waitUntil: "domcontentloaded",
    });
    await ctx.waitReady();
    await waitForCameraRest(page);
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);

    const cameraBefore = await readCamera(page);
    if (!cameraBefore) ctx.fail(`run ${run}: canvas camera is unavailable`);
    const rects = await readScreenRects(ctx);
    if (!rects.clear) ctx.fail(`run ${run}: no canvas surface found`);
    if (rects.copies.length < 2) {
      ctx.fail(
        `run ${run}: screen ${SCREEN_ID} needs a desktop and a breakpoint copy, found ${rects.copies.length}`,
      );
    }
    const { clear, copies } = rects;
    const byWidth = [...copies].sort(
      (a, b) => a.right - a.left - (b.right - b.left),
    );
    const target = byWidth[0]!;
    const neighbour = copies
      .filter((copy) => copy !== target && copy.right <= target.left + 1)
      .sort((a, b) => b.right - a.right)[0];
    if (!neighbour) {
      ctx.fail(
        `run ${run}: no frame to the left of the narrow frame; copies ${JSON.stringify(copies)}`,
      );
    }
    if (
      target.left - PAD_PX < clear.left ||
      target.top - PAD_PX < clear.top ||
      target.right + PAD_PX > clear.right ||
      target.bottom + PAD_PX > clear.bottom
    ) {
      ctx.fail(
        `run ${run}: the narrow frame ${JSON.stringify(target)} does not fit inside the canvas area ${JSON.stringify(clear)}`,
      );
    }
    // Press above and right of the narrow frame, release below and left of it,
    // with the left edge in the gap so the marquee does not touch the neighbour.
    const gap = target.left - neighbour.right;
    if (gap <= 0.2) {
      ctx.fail(
        `run ${run}: only ${round(gap)}px between the narrow frame and its neighbour`,
      );
    }
    const from: Point = {
      x: target.right + PAD_PX,
      y: target.top - PAD_PX,
    };
    const to: Point = {
      x: neighbour.right + gap / 2,
      y: target.bottom + PAD_PX,
    };
    if (!(await startPointIsEmpty(ctx, from.x, from.y))) {
      ctx.fail(
        `run ${run}: the point ${round(from.x)},${round(from.y)} to start the marquee from is over a screen`,
      );
    }
    // Opening the design with `screen=` selects it; clear that so the marquee
    // has to do the selecting.
    await page.keyboard.press("Escape");
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
    let before = await readSelection(ctx, target);
    if (before.count !== 0) {
      await page.mouse.click(from.x, from.y);
      await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
      before = await readSelection(ctx, target);
    }
    if (before.count !== 0) {
      ctx.fail(
        `run ${run}: could not clear the selection before the marquee (${before.count} selection boxes)`,
      );
    }
    const start = await ctx.checkpoint("start");
    if (!start.visible) ctx.fail(`run ${run}: start shows no screens`);

    await installLatencyProbe(ctx);
    await page.mouse.move(from.x, from.y);
    await ctx.sampler.start();
    await page.mouse.down();
    for (let step = 1; step <= DRAG_STEPS; step += 1) {
      await page.mouse.move(
        from.x + ((to.x - from.x) * step) / DRAG_STEPS,
        from.y + ((to.y - from.y) * step) / DRAG_STEPS,
      );
      await page.waitForTimeout(DRAG_STEP_INTERVAL_MS);
    }
    const dragged = await ctx.sampler.stop();
    await page.waitForTimeout(150);
    const latencies = await collectLatencies(ctx);
    if (!latencies?.length) {
      ctx.fail(
        `run ${run}: the marquee rectangle never changed while dragging`,
      );
    }
    const overlay = await readOverlay(ctx);
    if (!overlay) {
      ctx.fail(`run ${run}: no marquee rectangle while the button was held`);
    }
    const want = {
      left: Math.min(from.x, to.x),
      top: Math.min(from.y, to.y),
      width: Math.abs(to.x - from.x),
      height: Math.abs(to.y - from.y),
    };
    if (
      Math.abs(overlay.width - want.width) > SIZE_TOLERANCE_PX ||
      Math.abs(overlay.height - want.height) > SIZE_TOLERANCE_PX ||
      Math.abs(overlay.left - want.left) > SIZE_TOLERANCE_PX ||
      Math.abs(overlay.top - want.top) > SIZE_TOLERANCE_PX
    ) {
      ctx.fail(
        `run ${run}: the marquee rectangle is ${JSON.stringify(overlay)}, expected ${JSON.stringify(want)}`,
      );
    }

    await ctx.sampler.start();
    const releasedAt = Date.now();
    await page.mouse.up();
    let selection = await readSelection(ctx, target);
    let lastChangeAt = releasedAt;
    while (Date.now() - releasedAt < SELECTION_TIMEOUT_MS) {
      await page.waitForTimeout(SELECTION_POLL_MS);
      const next = await readSelection(ctx, target);
      if (
        next.count !== selection.count ||
        next.targetSelected !== selection.targetSelected
      ) {
        lastChangeAt = Date.now();
      }
      selection = next;
      if (
        selection.targetSelected &&
        Date.now() - lastChangeAt >= SELECTION_QUIET_MS
      ) {
        break;
      }
    }
    const released = await ctx.sampler.stop();
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);

    const positionAfter = await readPersistedPosition(ctx);
    if (
      !positionAfter ||
      Math.hypot(
        positionAfter.x - positionBefore.x,
        positionAfter.y - positionBefore.y,
      ) > POSITION_TOLERANCE ||
      Math.abs(positionAfter.rotation - positionBefore.rotation) >
        POSITION_TOLERANCE
    ) {
      ctx.fail(
        `run ${run}: the screen's saved position or rotation changed from ${JSON.stringify(positionBefore)} to ${JSON.stringify(positionAfter)}; the press moved or rotated it instead of starting a marquee`,
      );
    }
    if (await readOverlay(ctx)) {
      ctx.fail(
        `run ${run}: the marquee rectangle stayed after the button was released`,
      );
    }
    if (!selection.targetSelected) {
      ctx.fail(
        `run ${run}: the narrow frame ${JSON.stringify(target)} was not selected ${SELECTION_TIMEOUT_MS / 1000}s after the marquee around it; selection boxes: ${JSON.stringify(selection.boxes)}`,
      );
    }
    const cameraAfter = await readCamera(page);
    if (
      !cameraAfter ||
      Math.abs(cameraAfter.x - cameraBefore.x) > 1 ||
      Math.abs(cameraAfter.y - cameraBefore.y) > 1 ||
      cameraAfter.scale !== cameraBefore.scale
    ) {
      ctx.fail(`run ${run}: the camera moved during the marquee`);
    }
    const end = await ctx.checkpoint("selected");
    if (!end.visible) ctx.fail(`run ${run}: end shows no screens`);

    const frames = [...dragged.frames, ...released.frames];
    if (!frames.length) ctx.fail(`run ${run} sampled no frames`);
    const sortedLatencies = [...latencies].sort((a, b) => a - b);
    const sortedRelease = [...released.frames].sort((a, b) => a - b);
    const releaseFramesOver50Ms = sortedRelease.filter(
      (ms) => ms > LONG_FRAME_MS,
    ).length;
    return {
      frames,
      longFrames: [...dragged.longFrames, ...released.longFrames],
      extra: {
        steps: DRAG_STEPS,
        screenId: SCREEN_ID,
        selectionBoxes: selection.count,
        inputToFrameMsMedian: median(latencies),
        inputToFrameMsMax: sortedLatencies[sortedLatencies.length - 1],
        latencySamples: latencies.length,
        releaseToSelectionMs: lastChangeAt - releasedAt,
        release: {
          frameCount: sortedRelease.length,
          frameP95Ms: sortedRelease.length
            ? percentile(sortedRelease, 0.95)
            : null,
          frameWorstMs: sortedRelease.length
            ? sortedRelease[sortedRelease.length - 1]
            : null,
          framesOver50Ms: releaseFramesOver50Ms,
          longAnimationFrames: released.longFrames.length,
        },
      },
    };
  },
};

export default action;
