import {
  SETTLE_AFTER_LEG_MS,
  VIEWPORT,
  WHEEL_DELTA_Y,
  readCamera,
  round,
  type ActionContext,
  type CanvasBenchAction,
} from "../lib.ts";
import {
  parseTraceWindow,
  readTraceInput,
  type TraceInput,
} from "../trace-input.ts";

const traceCache = new Map<string, Promise<TraceInput>>();

const action: CanvasBenchAction = {
  name: "replay-trace",
  async run(ctx: ActionContext) {
    const { page, run } = ctx;
    const { trace, traceWindow, traceWheelDelta } = ctx.options;
    if (!trace)
      ctx.fail("replay-trace needs --trace <Chrome DevTools trace.json>");
    const window = parseTraceWindow(traceWindow);
    const cacheKey = `${trace}|${traceWindow ?? ""}`;
    let loading = traceCache.get(cacheKey);
    if (!loading) {
      loading = readTraceInput(trace, window);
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
    const first = clamp(input.steps[0].x, input.steps[0].y);
    await page.mouse.move(first.x, first.y);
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
    try {
      await ctx.sampler.start();
      const startedAt = performance.now();
      for (const step of input.steps) {
        const wait = step.tMs - (performance.now() - startedAt);
        if (wait > 1) await page.waitForTimeout(wait);
        else maxBehindMs = Math.max(maxBehindMs, -wait);
        const { x, y } = clamp(step.x, step.y);
        await setCtrl(step.kind === "pinch");
        if (step.kind === "move") await page.mouse.move(x, y);
        else if (step.kind === "down") {
          await page.mouse.move(x, y);
          await page.mouse.down();
        } else if (step.kind === "up") {
          await page.mouse.move(x, y);
          await page.mouse.up();
        } else if ("sign" in step) {
          await page.mouse.move(x, y);
          await page.mouse.wheel(
            0,
            step.sign *
              (step.kind === "pinch" ? WHEEL_DELTA_Y : traceWheelDelta),
          );
        }
      }
      elapsedMs = performance.now() - startedAt;
    } finally {
      await setCtrl(false);
      await page.mouse.up().catch(() => {});
    }
    const sampled = await ctx.sampler.stop();
    await page.waitForTimeout(SETTLE_AFTER_LEG_MS);
    const cameraAfter = await readCamera(page);
    const end = await ctx.checkpoint("end");
    if (!sampled.frames.length) ctx.fail(`run ${run} sampled no frames`);
    return {
      frames: sampled.frames,
      longFrames: sampled.longFrames,
      extra: {
        trace: { file: trace, window, ...input.counts },
        traceSpanMs: round(input.spanMs),
        replayElapsedMs: round(elapsedMs),
        maxBehindScheduleMs: round(maxBehindMs),
        cameraBefore,
        cameraAfter,
        endVisibleScreens: end.visible,
        approximations: [
          "wheel and pinch direction alternates per burst; the trace does not record it, so the camera can end away from where it started",
          `wheel delta is ${traceWheelDelta}, pinch delta ${WHEEL_DELTA_Y}; the trace does not record magnitude`,
          "positions come from renderer hit tests and hold between them; moves handled off the main thread have no position",
          `positions are clamped to the ${VIEWPORT.width}x${VIEWPORT.height} replay viewport`,
        ],
      },
    };
  },
};

export default action;
