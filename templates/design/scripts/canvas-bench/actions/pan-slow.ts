import {
  MIN_CAMERA_TRAVEL_PX,
  countInWindows,
  measureSettleMs,
  pageNow,
  readCamera,
  readVisibleScreens,
  round,
  trackScreenLoads,
  type ActionContext,
  type ActionResult,
  type CanvasBenchAction,
} from "../lib.ts";
import { calibratePxPerTick } from "./pan.ts";

// A slow hand pan: short trackpad-sized bursts with pauses longer than the
// canvas's 120 ms view commit, so screens are admitted while the pan goes on.
// Nothing waits for loading. About 330 px/s averaged over burst and pause.
// Each leg covers this share of the board's vertical extent; the pan goes down
// and then back to the start.
const LEG_FRACTION = 0.25;
const WHEEL_DELTA = 12;
const TICK_INTERVAL_MS = 16;
const BURST_TICKS = 10;
const PAUSE_MS = 200;
const MAX_TICKS_PER_LEG = 4000;
const MIN_TRAVEL_VIEWPORT_FRACTION = 0.5;
const MIN_LEG_TRAVEL_FRACTION = 0.8;
const RETURN_TOLERANCE_FRACTION = 0.1;
const END_TAIL_MS = 300;
const SETTLE_BUDGET_MS = 30_000;
const LONG_FRAME_REPORT_MS = 50;
const CAUSE_FRAME_MS = 100;
const CAUSE_WINDOW_MS = 500;

type Pause = { from: number; to: number };
type Burst = { from: number; to: number };

// Frames over CAUSE_FRAME_MS that end within CAUSE_WINDOW_MS after a load
// start, against what chance gives: the share of the run covered by those
// windows times the number of long frames.
function causeCheck(
  frameEnds: { end: number; ms: number }[],
  loadStarts: number[],
  runFrom: number,
  runTo: number,
) {
  const long = frameEnds.filter((f) => f.ms > CAUSE_FRAME_MS);
  const near = long.filter((f) =>
    loadStarts.some((t) => f.end >= t && f.end <= t + CAUSE_WINDOW_MS),
  );
  let covered = 0;
  let reach = runFrom;
  for (const t of [...loadStarts].sort((a, b) => a - b)) {
    const from = Math.max(t, reach, runFrom);
    const to = Math.min(t + CAUSE_WINDOW_MS, runTo);
    if (to > from) {
      covered += to - from;
      reach = to;
    }
  }
  const share = runTo > runFrom ? covered / (runTo - runFrom) : 0;
  return {
    longFramesTotal: long.length,
    longFramesNearLoads: near.length,
    nearLoadTimeShare: Math.round(share * 1000) / 1000,
    longFramesNearLoadsExpected: Math.round(long.length * share * 100) / 100,
  };
}

async function slowLeg(
  ctx: ActionContext,
  ticks: number,
  sign: 1 | -1,
  pauses: Pause[],
  bursts: Burst[],
) {
  const { page } = ctx;
  let sent = 0;
  while (sent < ticks) {
    const burst = Math.min(BURST_TICKS, ticks - sent);
    const burstFrom = await pageNow(page);
    for (let tick = 0; tick < burst; tick += 1) {
      await page.mouse.wheel(0, sign * WHEEL_DELTA);
      await page.waitForTimeout(TICK_INTERVAL_MS);
    }
    sent += burst;
    const from = await pageNow(page);
    bursts.push({ from: burstFrom, to: from });
    await page.waitForTimeout(PAUSE_MS);
    pauses.push({ from, to: await pageNow(page) });
  }
}

const action: CanvasBenchAction = {
  name: "pan-slow",
  async run(ctx: ActionContext): Promise<ActionResult> {
    const { page, run } = ctx;
    const extent = await ctx.readBoardExtent();
    if (!extent) ctx.fail(`run ${run}: no board or canvas surface found`);
    const viewportH = extent.clear.bottom - extent.clear.top;
    if (extent.columnBottom === null) {
      ctx.fail(`run ${run}: no screen lies in the canvas area's column`);
    }
    const boardTravelPx = extent.columnBottom - extent.clear.bottom;
    if (boardTravelPx < MIN_TRAVEL_VIEWPORT_FRACTION * viewportH) {
      ctx.fail(
        `run ${run}: the board barely extends past the view (travel ${Math.round(boardTravelPx)}px, canvas area ${Math.round(viewportH)}px)`,
      );
    }
    const travelPx = Math.min(
      boardTravelPx,
      LEG_FRACTION * (extent.boardBottom - extent.boardTop),
    );
    const pxPerTick = await calibratePxPerTick(ctx, {
      tickIntervalMs: TICK_INTERVAL_MS,
      wheelDelta: WHEEL_DELTA,
    });
    const ticks = Math.floor(travelPx / pxPerTick);
    if (ticks > MAX_TICKS_PER_LEG) {
      ctx.fail(
        `run ${run}: ${ticks} ticks needed to cross the board, over the ${MAX_TICKS_PER_LEG} limit`,
      );
    }
    const plannedPx = ticks * pxPerTick;
    console.log(
      `run ${run} pan-slow: travel ${Math.round(travelPx)}px = ${ticks} ticks x ${round(pxPerTick)}px, bursts of ${BURST_TICKS} ticks (delta ${WHEEL_DELTA} every ${TICK_INTERVAL_MS}ms) with ${PAUSE_MS}ms pauses`,
    );

    const start = await ctx.checkpoint("start");
    if (!start.visible) ctx.fail(`run ${run}: start shows no screens`);
    const startCamera = await readCamera(page);
    if (!startCamera) ctx.fail(`run ${run}: canvas camera is unavailable`);

    const loadTracker = await trackScreenLoads(ctx);
    const pauses: Pause[] = [];
    const bursts: Burst[] = [];
    await ctx.sampler.start();
    const samplerStart = await pageNow(page);
    const startedAt = performance.now();
    await slowLeg(ctx, ticks, 1, pauses, bursts);
    const atFarEnd = await readCamera(page);
    if (!atFarEnd) ctx.fail(`run ${run}: canvas camera vanished mid-pan`);
    const forwardLoadsEnd = await pageNow(page);
    await slowLeg(ctx, ticks, -1, pauses, bursts);
    const elapsedMs = performance.now() - startedAt;
    const lastInputAt = performance.now();
    const lastWheelPageMs = pauses[pauses.length - 1]?.from ?? 0;
    const settleMs = await measureSettleMs(page, lastInputAt, END_TAIL_MS);
    const tailLeft = END_TAIL_MS - (performance.now() - lastInputAt);
    if (tailLeft > 0) await page.waitForTimeout(tailLeft);
    const lateSettle =
      settleMs === null
        ? measureSettleMs(page, lastInputAt, SETTLE_BUDGET_MS)
        : null;
    const sampled = await ctx.sampler.stop();
    const firstFrameAt = await page.evaluate(
      () => window.__bench?.firstFrameAt ?? null,
    );
    if (firstFrameAt === null) {
      ctx.fail(`run ${run}: the sampler recorded no first frame time`);
    }
    const loads = await loadTracker.finish();
    const settledMs = settleMs ?? (await lateSettle);
    if (settledMs === null) {
      const visible = await readVisibleScreens(page);
      const unloaded = visible.screens.filter((screen) => !screen.loaded);
      const detail = await page.evaluate(
        (ids) => {
          const clear = window.__bench?.clearArea();
          return ids.map((id) => {
            const shell = document.querySelector(
              `[data-screen-shell][data-frame-id="${CSS.escape(id)}"]`,
            );
            return {
              id,
              copies: [
                ...(shell?.querySelectorAll("[data-screen-content]") ?? []),
              ].map((content) => {
                const rect = content.getBoundingClientRect();
                return {
                  rect: [rect.left, rect.top, rect.width, rect.height].map(
                    Math.round,
                  ),
                  inClear: Boolean(
                    clear &&
                    rect.width > 24 &&
                    rect.right > clear.left &&
                    rect.bottom > clear.top &&
                    rect.left < clear.right &&
                    rect.top < clear.bottom,
                  ),
                  iframes: [...content.querySelectorAll("iframe")].map(
                    (frame) =>
                      frame.hasAttribute("data-bench-loaded")
                        ? "loaded"
                        : "pending",
                  ),
                };
              }),
            };
          });
        },
        unloaded.map((screen) => screen.frameId),
      );
      ctx.fail(
        `run ${run}: visible screens were still not loaded ${SETTLE_BUDGET_MS}ms after the last wheel input: ${visible.loaded}/${visible.visible} loaded, unloaded ${JSON.stringify(detail)}`,
      );
    }

    const endCamera = await readCamera(page);
    if (!endCamera)
      ctx.fail(`run ${run}: canvas camera vanished after the pan`);
    const forwardPx = Math.hypot(
      atFarEnd.x - startCamera.x,
      atFarEnd.y - startCamera.y,
    );
    const returnErrorPx = Math.hypot(
      endCamera.x - startCamera.x,
      endCamera.y - startCamera.y,
    );
    if (forwardPx < MIN_CAMERA_TRAVEL_PX) {
      ctx.fail(`run ${run}: camera did not move on the forward leg`);
    }
    if (forwardPx < MIN_LEG_TRAVEL_FRACTION * plannedPx) {
      ctx.fail(
        `run ${run}: the forward leg moved the camera ${Math.round(forwardPx)}px, under ${MIN_LEG_TRAVEL_FRACTION * 100}% of the ${Math.round(plannedPx)}px planned`,
      );
    }
    if (returnErrorPx > RETURN_TOLERANCE_FRACTION * forwardPx) {
      ctx.fail(
        `run ${run}: the camera ended ${Math.round(returnErrorPx)}px from where it started, over ${RETURN_TOLERANCE_FRACTION * 100}% of the ${Math.round(forwardPx)}px leg`,
      );
    }
    const screenLoads = loads.extra.screenLoadsDuringAction ?? 0;
    if (screenLoads === 0) {
      ctx.fail(
        `run ${run}: no screen iframe started loading during the pan, so it tested nothing (zoom out or use a board with screens to reveal)`,
      );
    }
    const end = await ctx.checkpoint("end");
    if (!end.visible) ctx.fail(`run ${run}: end shows no screens`);
    if (end.loaded < end.visible) {
      ctx.fail(
        `run ${run}: ${end.visible - end.loaded} of ${end.visible} visible screens are not loaded after the settle`,
      );
    }
    if (!sampled.frames.length) ctx.fail(`run ${run} sampled no frames`);

    const loadsPerPause = pauses.map((p) =>
      countInWindows(loads.added, [{ from: p.from, to: p.to }]),
    );
    let clock = firstFrameAt;
    const frameEnds = sampled.frames.map((ms) => {
      clock += ms;
      return { end: clock, ms };
    });
    const rel = (t: number) => round(t - samplerStart);
    const cause = causeCheck(frameEnds, loads.added, firstFrameAt, clock);
    const sortedPerPause = [...loadsPerPause].sort((a, b) => a - b);
    return {
      frames: sampled.frames,
      longFrames: sampled.longFrames,
      extra: {
        ...loads.extra,
        screenLoadsBeforeLastWheel: loads.added.filter(
          (t) => t <= lastWheelPageMs,
        ).length,
        screenLoadsForwardLeg: loads.added.filter((t) => t <= forwardLoadsEnd)
          .length,
        pauses: pauses.length,
        pausesWithLoads: loadsPerPause.filter((n) => n > 0).length,
        maxScreenLoadsPerPause: sortedPerPause[sortedPerPause.length - 1] ?? 0,
        loadsPerPause,
        samplerStartPageMs: round(samplerStart),
        screenLoadStartsMs: loads.added.map(rel),
        wheelBurstsMs: bursts.flatMap((b) => [rel(b.from), rel(b.to)]),
        framesOver50EndMs: frameEnds
          .filter((f) => f.ms > LONG_FRAME_REPORT_MS)
          .map((f) => rel(f.end)),
        ...cause,
        settleMs: round(settledMs),
        wheelDelta: WHEEL_DELTA,
        tickIntervalMs: TICK_INTERVAL_MS,
        burstTicks: BURST_TICKS,
        pauseMs: PAUSE_MS,
        pxPerTick: round(pxPerTick),
        ticksPerLeg: ticks,
        plannedLegPx: round(plannedPx),
        forwardPx: round(forwardPx),
        cameraDistancePx:
          forwardPx +
          Math.hypot(endCamera.x - atFarEnd.x, endCamera.y - atFarEnd.y),
        wheelElapsedMs: round(elapsedMs),
        returnedErrorPx: returnErrorPx,
        liveIframesAtEnd: await page
          .locator("iframe[data-design-preview-iframe]")
          .count(),
      },
    };
  },
};

export default action;
