import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { chromium } from "playwright";

import type { OverscannedViewportBounds } from "../../app/components/design/multi-screen/culling";
import type {
  ScreenPaintCandidate,
  ScreenPaintTarget,
  bindScreenPaintTargets,
} from "../../app/components/design/multi-screen/paint-suppression";

type Viewport = OverscannedViewportBounds;
type PaintStep = (
  live: Viewport,
  nearby: Viewport,
  outset: number,
  duringGesture: boolean,
) => void;

interface BaselinePaint {
  resolveSuppressedScreenIds(
    candidates: readonly ScreenPaintCandidate[],
    live: Viewport,
    nearby: Viewport,
    outset: number,
  ): Set<string>;
  applyScreenPaintSuppression(
    targets: readonly ScreenPaintTarget[],
    suppressed: ReadonlySet<string>,
    options?: { deferHide: (id: string) => boolean },
  ): void;
}

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const source =
  "templates/design/app/components/design/multi-screen/paint-suppression.ts";
const baselineRef = process.argv[2] ?? "origin/main";
const git = (args: string[]) =>
  execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" });
const buildOptions = {
  absWorkingDir: repoRoot,
  tsconfig: "templates/design/tsconfig.json",
  bundle: true,
  write: false,
} as const;
const [baseline, optimized] = await Promise.all([
  build({
    ...buildOptions,
    globalName: "baselinePaint",
    stdin: {
      contents: git(["show", `${baselineRef}:${source}`]),
      resolveDir: resolve(repoRoot, dirname(source)),
      loader: "ts",
    },
  }),
  build({
    ...buildOptions,
    globalName: "optimizedPaint",
    entryPoints: [source],
  }),
]);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(
    '<style>[data-screen-paint-suppressed="true"] { visibility: hidden }</style>',
  );
  await page.addScriptTag({ content: "globalThis.__name = (fn) => fn;" });
  const baselineFile = baseline.outputFiles[0] as
    | (typeof baseline.outputFiles)[number]
    | undefined;
  const optimizedFile = optimized.outputFiles[0] as
    | (typeof optimized.outputFiles)[number]
    | undefined;
  const baselineScript = baselineFile?.text;
  const optimizedScript = optimizedFile?.text;
  if (!baselineScript || !optimizedScript)
    throw new Error("paint-suppression bench bundles were not emitted");
  await page.addScriptTag({ content: baselineScript });
  await page.addScriptTag({ content: optimizedScript });

  // Time synchronous JS + DOM bookkeeping. The production benchmark owns
  // layout/raster and frame pacing measurements.
  const results = await page.evaluate(() => {
    const { baselinePaint, optimizedPaint } = window as unknown as {
      baselinePaint: BaselinePaint;
      optimizedPaint: { bindScreenPaintTargets: typeof bindScreenPaintTargets };
    };
    const median = (samples: number[]) =>
      [...samples].sort((a, b) => a - b)[Math.floor(samples.length / 2)];

    return [180, 500].map((screens) => {
      const candidates: ScreenPaintCandidate[] = Array.from(
        { length: screens },
        (_, index) => ({
          id: String(index),
          tier:
            index % 17 === 0
              ? "visible"
              : index % 7 === 0
                ? "culled"
                : "placeholder",
          geometry: {
            x: (index % 20) * 1450,
            y: Math.floor(index / 20) * 1000,
            width: 1280,
            height: 900,
            ...(index % 23 === 0 ? { rotation: 15 } : {}),
          },
        }),
      );
      const nestedNodesPerShell = 100;
      const createBoard = () => {
        const board = document.createElement("section");
        const frames = candidates.map(({ id }) => {
          const element = document.createElement("div");
          element.dataset.screenShell = "";
          element.dataset.frameId = id;
          element.innerHTML = "<div>Element</div>".repeat(nestedNodesPerShell);
          board.append(element);
          return { screenId: id, element };
        });
        document.body.append(board);
        return { board, frames };
      };
      const baselineBoard = createBoard();
      const optimizedBoard = createBoard();
      const baselineStep: PaintStep = (live, nearby, outset, duringGesture) => {
        const culled = new Set<string>();
        if (duringGesture) {
          for (const { id, tier } of candidates) {
            if (tier === "culled") culled.add(id);
          }
        }
        baselinePaint.applyScreenPaintSuppression(
          baselineBoard.frames,
          baselinePaint.resolveSuppressedScreenIds(
            candidates,
            live,
            nearby,
            outset,
          ),
          duringGesture ? { deferHide: (id) => culled.has(id) } : undefined,
        );
      };
      const update = optimizedPaint.bindScreenPaintTargets(
        optimizedBoard.frames,
      );
      const optimizedStep: PaintStep = (...pose) => update(candidates, ...pose);
      const poses = Array.from(
        { length: 120 },
        (_, index): Parameters<PaintStep> => {
          const phase = (index / 120) * Math.PI * 2;
          const width = 5200 + Math.cos(phase) * 1600;
          const height = 3200 + Math.cos(phase) * 900;
          const left = 10_000 + Math.sin(phase) * 8000;
          const top = screens * 20 + Math.cos(phase) * 2400;
          const live = { left, top, right: left + width, bottom: top + height };
          const nearby = {
            left: live.left - width / 3,
            top: live.top - height / 3,
            right: live.right + width / 3,
            bottom: live.bottom + height / 3,
          };
          return [live, nearby, 100, index % 15 !== 0];
        },
      );
      for (const [poseIndex, pose] of poses.entries()) {
        baselineStep(...pose);
        optimizedStep(...pose);
        for (const [
          index,
          { element, screenId },
        ] of baselineBoard.frames.entries()) {
          const optimizedFrame = optimizedBoard.frames[index] as
            | (typeof optimizedBoard.frames)[number]
            | undefined;
          if (
            element.dataset.screenPaintSuppressed !==
            optimizedFrame?.element.dataset.screenPaintSuppressed
          ) {
            throw new Error(
              `Mismatched paint suppression at pose ${poseIndex}, screen ${screenId}`,
            );
          }
        }
      }

      const loops = 20;
      const measure = (step: PaintStep) => {
        const start = performance.now();
        for (let loop = 0; loop < loops; loop++) {
          for (const pose of poses) step(...pose);
        }
        return ((performance.now() - start) * 1000) / (loops * poses.length);
      };
      measure(baselineStep);
      measure(optimizedStep);
      const runs = Array.from({ length: 9 }, (_, index) => {
        if (index % 2 === 0) {
          return {
            baselineUs: measure(baselineStep),
            optimizedUs: measure(optimizedStep),
          };
        }
        const optimizedUs = measure(optimizedStep);
        return { baselineUs: measure(baselineStep), optimizedUs };
      });

      baselineBoard.board.remove();
      optimizedBoard.board.remove();
      return {
        screens,
        nestedNodesPerShell,
        poses: poses.length,
        loops,
        baselineUs: median(runs.map((run) => run.baselineUs)),
        optimizedUs: median(runs.map((run) => run.optimizedUs)),
        runs,
      };
    });
  });

  process.stdout.write(
    JSON.stringify(
      {
        baseline: git(["rev-parse", baselineRef]).trim(),
        browser: browser.version(),
        results,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
