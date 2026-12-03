import {
  GESTURE_END_TAIL_MS,
  SETTLE_AFTER_LEG_MS,
  measureSettleMs,
  VIEWPORT,
  readCamera,
  readVisibleScreens,
  round,
  type ActionContext,
  type CanvasBenchAction,
} from "../lib.ts";
import {
  parseTraceWindow,
  readTraceInput,
  type TraceInput,
} from "../trace-input.ts";

const PINCH_DELTA = 10;
const SETTLE_BUDGET_MS = 30_000;

const traceCache = new Map<string, Promise<TraceInput>>();

const action: CanvasBenchAction = {
  name: "replay-trace",
  mutatesDesign: true,
  leavesDesignDirty: true,
  async run(ctx: ActionContext) {
    const { page, run } = ctx;
    const { trace, traceWindow, traceWheelDelta } = ctx.options;
    if (!trace)
      ctx.fail("replay-trace needs --trace <Chrome DevTools trace.json>");
    const range = parseTraceWindow(traceWindow);
    const cacheKey = `${trace}|${traceWindow ?? ""}`;
    let loading = traceCache.get(cacheKey);
    if (!loading) {
      loading = readTraceInput(trace, range);
      traceCache.set(cacheKey, loading);
    }
    const input = await loading;
    const clamp = (x: number, y: number) => ({
      x: Math.min(Math.max(x, 0), VIEWPORT.width - 1),
      y: Math.min(Math.max(y, 0), VIEWPORT.height - 1),
    });

    const start = await ctx.checkpoint("start");
    if (!start.visible) ctx.fail(`run ${run}: start shows no screens`);
    const cameraBefore = await readCamera(page);
    const first = clamp(input.first.x, input.first.y);
    let at: { x: number; y: number } | null = null;
    const moveTo = async (x: number, y: number) => {
      if (at?.x === x && at.y === y) return;
      await page.mouse.move(x, y);
      at = { x, y };
    };
    await moveTo(first.x, first.y);
    await page.evaluate(() => {
      const seen = { wheel: 0, pointerdown: 0, pointermove: 0 };
      window.__replayInput = seen;
      for (const type of Object.keys(seen) as (keyof typeof seen)[]) {
        document.addEventListener(type, () => (seen[type] += 1), {
          capture: true,
          passive: true,
        });
      }
      window.addEventListener("message", (event: MessageEvent<unknown>) => {
        const data = event.data as { type?: unknown } | null;
        if (data?.type === "embedded-canvas-wheel") seen.wheel += 1;
      });
    });
    await page.waitForTimeout(300);

    let ctrlHeld = false;
    const setCtrl = async (wanted: boolean) => {
      if (wanted === ctrlHeld) return;
      if (wanted) await page.keyboard.down("Control");
      else await page.keyboard.up("Control");
      ctrlHeld = wanted;
    };
    let maxBehindMs = 0;
    let elapsedMs = 0;
    let lastInputAt = 0;
    try {
      await ctx.sampler.start();
      const startedAt = performance.now();
      for (const step of input.steps) {
        const wait = step.tMs - (performance.now() - startedAt);
        if (wait > 1) await page.waitForTimeout(wait);
        else maxBehindMs = Math.max(maxBehindMs, -wait);
        const { x, y } = clamp(step.x, step.y);
        await setCtrl(step.kind === "pinch");
        if (step.kind === "move") await moveTo(x, y);
        else if (step.kind === "down") {
          await moveTo(x, y);
          await page.mouse.down();
        } else if (step.kind === "up") {
          await moveTo(x, y);
          await page.mouse.up();
        } else if ("sign" in step) {
          await moveTo(x, y);
          await page.mouse.wheel(
            0,
            step.sign * (step.kind === "pinch" ? PINCH_DELTA : traceWheelDelta),
          );
        }
      }
      lastInputAt = performance.now();
      elapsedMs = lastInputAt - startedAt;
    } finally {
      await setCtrl(false);
      await page.mouse.up().catch(() => {});
    }
    const tailLeft = GESTURE_END_TAIL_MS - (performance.now() - lastInputAt);
    if (tailLeft > 0) await page.waitForTimeout(tailLeft);
    const [sampled, settleMs] = await Promise.all([
      ctx.sampler.stop(),
      measureSettleMs(page, lastInputAt, SETTLE_BUDGET_MS),
    ]);
    if (settleMs === null) {
      const visible = await readVisibleScreens(page);
      ctx.fail(
        `run ${run}: ${visible.loaded}/${visible.visible} visible screens were loaded ${SETTLE_BUDGET_MS}ms after the last input; the replay must end with screens in view`,
      );
    }
    const seen = await page.evaluate(() => window.__replayInput);
    if (!seen || seen.wheel + seen.pointerdown + seen.pointermove === 0) {
      ctx.fail(`run ${run}: none of the replayed input reached the page`);
    }
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
    const cameraAfter = await readCamera(page);
    const end = await ctx.checkpoint("end");
    if (!sampled.frames.length) ctx.fail(`run ${run} sampled no frames`);
    return {
      frames: sampled.frames,
      longFrames: sampled.longFrames,
      extra: {
        trace: {
          sha256: input.sha256,
          window: range,
          wheelDelta: traceWheelDelta,
          pinchDelta: PINCH_DELTA,
        },
        traceFile: trace,
        replayedSteps: input.counts,
        eventsReachedPage: seen,
        traceSpanMs: round(input.spanMs),
        replayElapsedMs: round(elapsedMs),
        settleMs: round(settleMs),
        maxBehindScheduleMs: round(maxBehindMs),
        cameraBefore,
        cameraAfter,
        visibleScreenCount: start.visible,
        endVisibleScreens: end.visible,
        approximations: [
          "wheel and pinch direction alternates per burst; the trace does not record it, so the camera can end away from where it started",
          `wheel delta is ${traceWheelDelta}, pinch delta ${PINCH_DELTA} (under the canvas's 40 px pinch threshold); the trace does not record magnitude`,
          "positions come from renderer hit tests and hold between them; moves handled off the main thread have no position",
          `positions are clamped to the ${VIEWPORT.width}x${VIEWPORT.height} replay viewport`,
        ],
      },
    };
  },
};

export default action;
