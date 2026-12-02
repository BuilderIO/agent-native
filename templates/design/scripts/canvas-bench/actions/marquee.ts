import {
  LONG_FRAME_MS,
  SETTLE_AFTER_LEG_MS,
  VIEWPORT,
  median,
  percentile,
  readCamera,
  round,
  waitForCameraRest,
  type ActionContext,
  type ActionResult,
  type CanvasBenchAction,
} from "../lib.ts";

const MEASURE_ZOOM = 10;
const FIT_FRACTION = 0.6;
const FIT_TOLERANCE = 0.1;
const FIT_ATTEMPTS = 5;

const PAD_PX = 6;
const MARQUEE_PADS_PX = [PAD_PX, 16, 32, 64];
const HOVER_SETTLE_MS = 100;
const SHELL = "[data-screen-shell]";
// The board surface layer holds an iframe that takes presses on empty canvas
// and runs its own element marquee, so the canvas marquee never starts there.
const PRESS_BLOCKERS = [
  SHELL,
  "[data-rotate-handle]",
  "[data-resize-handle]",
  "[data-board-surface-layer]",
];
const FRAME_LABEL_PX = 28;
const DRAG_STEPS = 40;
const DRAG_STEP_INTERVAL_MS = 16;
const SIZE_TOLERANCE_PX = 4;
const SELECTION_TIMEOUT_MS = 4000;
const SELECTION_POLL_MS = 50;
const SELECTION_QUIET_MS = 300;
const POSITION_TOLERANCE = 0.5;
const EDGE_TOLERANCE_PX = 3;
const PAN_PROBE_DELTA = 120;
const PAN_ATTEMPTS = 3;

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

// Hovering a frame reveals rotate and resize handles whose hit areas reach past
// its corners, so a press point is probed after the pointer has moved onto it.
// Returns the selector that would take the press, or null when it is empty.
const pointBlocker = async (
  ctx: ActionContext,
  x: number,
  y: number,
  blockers: string[],
) => {
  await ctx.page.mouse.move(x, y);
  await ctx.page.waitForTimeout(HOVER_SETTLE_MS);
  return ctx.page.evaluate(
    ({ x, y, blockers }) => {
      const hit = document.elementFromPoint(x, y);
      if (!hit) return "nothing";
      return blockers.find((selector) => hit.closest(selector)) ?? null;
    },
    { x, y, blockers },
  );
};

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
  const rects = await readRects(ctx, "[data-canvas-marquee]");
  const rect = rects.length > 0 ? rects[0] : undefined;
  return rect
    ? {
        left: rect.left,
        top: rect.top,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
      }
    : null;
};

const readScreenRects = async (ctx: ActionContext, screenId: string) => ({
  clear: await ctx.page.evaluate(() => {
    if (!window.__bench) throw new Error("canvas bench hook is not installed");
    return window.__bench.clearArea();
  }),
  copies: await readRects(
    ctx,
    `[data-screen-shell][data-frame-id="${screenId}"] [data-screen-content]`,
  ),
  all: await readRects(ctx, "[data-screen-content]"),
});

const primaryFrame = (copies: Rect[]) =>
  copies.reduce<Rect | undefined>(
    (best, copy) => (!best || copy.left < best.left ? copy : best),
    undefined,
  );

const intersects = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const readSelection = async (ctx: ActionContext, target: Rect) => {
  const boxes = await readRects(ctx, "[data-frame-selection-box]");
  const box = boxes.length === 1 ? boxes[0] : undefined;
  return {
    count: boxes.length,
    boxes,
    targetSelected:
      box !== undefined &&
      Math.abs(box.left - target.left) < EDGE_TOLERANCE_PX &&
      Math.abs(box.top - target.top) < EDGE_TOLERANCE_PX &&
      Math.abs(box.right - target.right) < EDGE_TOLERANCE_PX &&
      Math.abs(box.bottom - target.bottom) < EDGE_TOLERANCE_PX,
  };
};

async function centerFrame(ctx: ActionContext, screenId: string) {
  const { page } = ctx;
  const readCenter = async () => {
    const { clear, copies } = await readScreenRects(ctx, screenId);
    const frame = primaryFrame(copies);
    if (!clear || !frame) {
      ctx.fail(
        `run ${ctx.run}: cannot place screen ${screenId}; clear ${JSON.stringify(clear)}, copies ${JSON.stringify(copies)}`,
      );
    }
    return {
      clear,
      centerX: (frame.left + frame.right) / 2,
      centerY: (frame.top - FRAME_LABEL_PX + frame.bottom) / 2,
    };
  };
  const pan = async (dx: number, dy: number) => {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.wheel(dx, dy);
    await waitForCameraRest(page);
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
  };
  const probeStart = await readCenter();
  await pan(PAN_PROBE_DELTA, PAN_PROBE_DELTA);
  let at = await readCenter();
  const perDeltaX = (at.centerX - probeStart.centerX) / PAN_PROBE_DELTA;
  const perDeltaY = (at.centerY - probeStart.centerY) / PAN_PROBE_DELTA;
  if (!perDeltaX || !perDeltaY) {
    ctx.fail(
      `run ${ctx.run}: panning did not move the canvas: ${JSON.stringify({ probeStart, at })}`,
    );
  }
  for (let attempt = 0; attempt < PAN_ATTEMPTS; attempt += 1) {
    const wantX = (at.clear.left + at.clear.right) / 2 - at.centerX;
    const wantY = (at.clear.top + at.clear.bottom) / 2 - at.centerY;
    if (Math.abs(wantX) < 2 * PAD_PX && Math.abs(wantY) < 2 * PAD_PX) return;
    await pan(wantX / perDeltaX, wantY / perDeltaY);
    at = await readCenter();
  }
}

type Saved = { x: number; y: number; rotation: number };
type CanvasFrame = {
  x?: unknown;
  y?: unknown;
  width?: unknown;
  height?: unknown;
  rotation?: unknown;
};
type DesignData = { canvasFrames?: Record<string, CanvasFrame> };

async function readDesignData(
  ctx: ActionContext,
): Promise<{ data: DesignData } | { error: string }> {
  const response = await fetch(
    `${ctx.options.baseUrl}/_agent-native/actions/get-design?id=${ctx.designId}&includeFileContent=false`,
  );
  if (!response.ok) {
    return { error: `get-design answered ${response.status}` };
  }
  const design = (await response.json()) as { data?: string | null };
  if (!design.data) return { error: "the design has no saved data" };
  return { data: JSON.parse(design.data) as DesignData };
}

// The screen with the most room around its frame and title bar, ties by id:
// the marquee has to start past its corner handles without touching a
// neighbour, and frames on a grid can sit a few pixels apart on screen.
const pickScreen = (data: DesignData) => {
  const frames = Object.entries(data.canvasFrames ?? {}).flatMap(
    ([id, frame]) =>
      typeof frame.x === "number" &&
      typeof frame.y === "number" &&
      typeof frame.width === "number" &&
      typeof frame.height === "number"
        ? [{ id, x: frame.x, y: frame.y, w: frame.width, h: frame.height }]
        : [],
  );
  const room = (frame: (typeof frames)[number]) => {
    const label = (FRAME_LABEL_PX * frame.h) / VIEWPORT.height / FIT_FRACTION;
    return Math.min(
      Infinity,
      ...frames
        .filter((other) => other !== frame)
        .map((other) =>
          Math.hypot(
            Math.max(
              0,
              other.x - (frame.x + frame.w),
              frame.x - (other.x + other.w),
            ),
            Math.max(
              0,
              other.y - label - (frame.y + frame.h),
              frame.y - label - (other.y + other.h),
            ),
          ),
        ),
    );
  };
  return frames
    .map((frame) => ({ id: frame.id, room: room(frame) }))
    .sort((a, b) => b.room - a.room || (a.id < b.id ? -1 : 1))[0]?.id;
};

async function readPersistedPosition(
  ctx: ActionContext,
  screenId: string,
): Promise<Saved | { error: string }> {
  const design = await readDesignData(ctx);
  if ("error" in design) return design;
  const frame = design.data.canvasFrames?.[screenId];
  return typeof frame?.x === "number" && typeof frame?.y === "number"
    ? {
        x: frame.x,
        y: frame.y,
        rotation: typeof frame.rotation === "number" ? frame.rotation : 0,
      }
    : { error: `screen ${screenId} has no saved position` };
}

const action: CanvasBenchAction = {
  name: "marquee",
  async run(ctx: ActionContext): Promise<ActionResult> {
    const { page, run } = ctx;
    const design = await readDesignData(ctx);
    if ("error" in design) {
      ctx.fail(`run ${run}: could not read the design: ${design.error}`);
    }
    const screenId = pickScreen(design.data);
    if (!screenId) {
      ctx.fail(
        `run ${run}: the design has no screen with room around its frame for a marquee`,
      );
    }
    const positionBefore = await readPersistedPosition(ctx, screenId);
    if ("error" in positionBefore) {
      ctx.fail(
        `run ${run}: could not read the saved position of the screen: ${positionBefore.error}`,
      );
    }
    const open = async (zoom: number) => {
      await page.goto(
        `${ctx.designUrl}?editorView=overview&screen=${screenId}&zoom=${zoom}`,
        { waitUntil: "domcontentloaded" },
      );
      await ctx.waitReady();
      await waitForCameraRest(page);
      await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
    };
    let zoom = MEASURE_ZOOM;
    let fit = 0;
    for (let attempt = 0; attempt < FIT_ATTEMPTS; attempt += 1) {
      await open(zoom);
      const measured = await readScreenRects(ctx, screenId);
      if (!measured.clear) ctx.fail(`run ${run}: no canvas surface found`);
      const frame = primaryFrame(measured.copies);
      if (!frame) {
        ctx.fail(`run ${run}: screen ${screenId} is not on the canvas`);
      }
      fit =
        FIT_FRACTION *
        Math.min(
          (measured.clear.right - measured.clear.left) /
            (frame.right - frame.left + 2 * PAD_PX),
          (measured.clear.bottom - measured.clear.top) /
            (frame.bottom - frame.top + FRAME_LABEL_PX + 2 * PAD_PX),
        );
      if (Math.abs(fit - 1) < FIT_TOLERANCE) break;
      zoom *= fit;
    }
    if (Math.abs(fit - 1) >= FIT_TOLERANCE) {
      ctx.fail(
        `run ${run}: could not size screen ${screenId} to the canvas after ${FIT_ATTEMPTS} tries (last zoom ${zoom}, fit ${round(fit)})`,
      );
    }
    await centerFrame(ctx, screenId);

    const cameraBefore = await readCamera(page);
    if (!cameraBefore) ctx.fail(`run ${run}: canvas camera is unavailable`);
    const rects = await readScreenRects(ctx, screenId);
    if (!rects.clear) ctx.fail(`run ${run}: no canvas surface found`);
    const { clear } = rects;
    const target = primaryFrame(rects.copies);
    if (!target)
      ctx.fail(`run ${run}: screen ${screenId} is not on the canvas`);
    const others = rects.all.filter(
      (other) =>
        !(
          other.left === target.left &&
          other.top === target.top &&
          other.right === target.right &&
          other.bottom === target.bottom
        ),
    );
    let from: Point | undefined;
    let to: Point | undefined;
    const refusals: string[] = [];
    // The press starts at one corner with growing margin, past its corner
    // handles; the drag ends just beyond the opposite corner.
    search: for (const startLeft of [true, false]) {
      for (const startTop of [true, false]) {
        for (const pad of MARQUEE_PADS_PX) {
          const start: Point = {
            x: startLeft ? target.left - pad : target.right + pad,
            y: startTop
              ? target.top - FRAME_LABEL_PX - pad
              : target.bottom + pad,
          };
          const end: Point = {
            x: startLeft ? target.right + PAD_PX : target.left - PAD_PX,
            y: startTop
              ? target.bottom + PAD_PX
              : target.top - FRAME_LABEL_PX - PAD_PX,
          };
          const area: Rect = {
            left: Math.min(start.x, end.x),
            top: Math.min(start.y, end.y),
            right: Math.max(start.x, end.x),
            bottom: Math.max(start.y, end.y),
          };
          const touched = others.filter((other) => intersects(area, other));
          if (
            area.left < clear.left ||
            area.top < clear.top ||
            area.right > clear.right ||
            area.bottom > clear.bottom
          ) {
            refusals.push(
              `the marquee ${JSON.stringify(area)} around the frame ${JSON.stringify(target)} does not fit inside the canvas area ${JSON.stringify(clear)}`,
            );
            continue;
          }
          if (touched.length > 0) {
            refusals.push(
              `enclosing screen ${screenId} with ${pad}px of margin would touch ${touched.length} other frames: ${JSON.stringify(touched)}`,
            );
            continue;
          }
          const blocker =
            (await pointBlocker(ctx, start.x, start.y, PRESS_BLOCKERS)) ??
            (await pointBlocker(ctx, end.x, end.y, [SHELL]));
          if (blocker) {
            refusals.push(
              `a marquee corner ${JSON.stringify({ start, end })} is over ${blocker}`,
            );
            continue;
          }
          from = start;
          to = end;
          break search;
        }
      }
    }
    if (!from || !to) ctx.fail(`run ${run}: ${refusals.join("; ")}`);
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

    const positionAfter = await readPersistedPosition(ctx, screenId);
    if (
      "error" in positionAfter ||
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
        `run ${run}: screen ${screenId} (frame ${JSON.stringify(target)}) was not the only selection ${SELECTION_TIMEOUT_MS / 1000}s after the marquee around it; selection boxes: ${JSON.stringify(selection.boxes)}`,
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
        screenId,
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
