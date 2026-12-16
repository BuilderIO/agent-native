import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";

import { normalizePath, samePath } from "../../shared/file-paths.js";
import { getDb, schema } from "../db/index.js";
import { readAppRunOutcome } from "./app-runs.js";

export const MAX_STATUS_FRAMES = 200;
const MAX_RUNS = 500;

const SHARED_FILE_RE =
  /\.(?:css|scss|sass|less|styl|pcss)$|(?:^|\/)(?:tailwind|postcss|vite|next|nuxt|svelte|astro|webpack|tsconfig|package|components)(?:\.[^/]*)?$|(?:^|\/)[^/]*(?:tokens?|theme)[^/]*$/i;

export function codeChangedFor(
  anchorFiles: ReadonlySet<string>,
  runs: ReadonlyArray<{ changedFiles: string[] | null }>,
): boolean {
  const anchors = [...anchorFiles].map(normalizePath);
  return runs.some(
    ({ changedFiles }) =>
      changedFiles
        ?.map(normalizePath)
        .some(
          (changed) =>
            SHARED_FILE_RE.test(changed) ||
            anchors.some((anchor) => samePath(anchor, changed)),
        ) ?? false,
  );
}

// A run whose files we couldn't list is unknown, not a change: calling it
// "Code changed" flags every frame after any ordinary agent run.
export function codeStatusUnknownFor(
  runs: ReadonlyArray<{ changedFiles: string[] | null }>,
): boolean {
  return runs.some(({ changedFiles }) => changedFiles === null);
}

export interface FrameStatuses {
  frames: Record<string, { codeChanged: boolean; statusUnknown: boolean }>;
  truncated: boolean;
}

export async function readFrameStatuses(
  designId: string,
  now = Date.now(),
): Promise<FrameStatuses> {
  await assertAccess("design", designId, "viewer");
  const db = getDb();
  const captures = await db
    .selectDistinctOn([schema.designFrameCaptures.frameId], {
      frameId: schema.designFrameCaptures.frameId,
      capturedAt: schema.designFrameCaptures.capturedAt,
      anchorFiles: sql<
        string[]
        // guard:allow-unbounded-read — walks one capture row's elements JSON, not a table
      >`(SELECT coalesce(array_agg(DISTINCT element.value->'anchor'->>'file'), '{}') FROM jsonb_each(${schema.designFrameCaptures.elements}) AS element)`,
    })
    .from(schema.designFrameCaptures)
    .where(eq(schema.designFrameCaptures.designId, designId))
    .orderBy(
      schema.designFrameCaptures.frameId,
      desc(schema.designFrameCaptures.capturedAt),
    )
    .limit(MAX_STATUS_FRAMES + 1);
  const truncated = captures.length > MAX_STATUS_FRAMES;
  captures.length = Math.min(captures.length, MAX_STATUS_FRAMES);
  if (captures.length === 0) return { frames: {}, truncated };
  const oldest = captures.reduce(
    (min, capture) => (capture.capturedAt < min ? capture.capturedAt : min),
    captures[0]?.capturedAt ?? "",
  );
  const runs = await db
    .select({
      startedAt: schema.designAppRuns.startedAt,
      finishedAt: schema.designAppRuns.finishedAt,
      outcome: schema.designAppRuns.outcome,
      changedFiles: schema.designAppRuns.changedFiles,
    })
    .from(schema.designAppRuns)
    .where(
      and(
        eq(schema.designAppRuns.designId, designId),
        or(
          isNull(schema.designAppRuns.finishedAt),
          gt(schema.designAppRuns.finishedAt, oldest),
        ),
      ),
    )
    .orderBy(desc(schema.designAppRuns.startedAt))
    .limit(MAX_RUNS + 1);
  const tooManyRuns = runs.length > MAX_RUNS;
  const settled = runs.flatMap((run) => {
    const outcome = readAppRunOutcome(run, now);
    if (outcome === "running") return [];
    return [
      {
        endedAt: run.finishedAt ?? run.startedAt,
        changedFiles: run.finishedAt ? run.changedFiles : null,
      },
    ];
  });
  return {
    truncated,
    frames: Object.fromEntries(
      captures.map((capture) => {
        const since = settled.filter((run) => run.endedAt > capture.capturedAt);
        const codeChanged = codeChangedFor(new Set(capture.anchorFiles), since);
        return [
          capture.frameId,
          {
            codeChanged,
            statusUnknown:
              !codeChanged && (tooManyRuns || codeStatusUnknownFor(since)),
          },
        ];
      }),
    ),
  };
}
