import { defineAction, fail } from "@agent-native/core/action";
import { isFusionDevServerServing } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import "../server/db/index.js";
import {
  listAppRuns,
  rejectableRunId,
  undoableRunIds,
} from "../server/lib/app-runs.js";
import { readFusionApp } from "../shared/full-app.js";

const RECENT_RUN_MS = 3 * 60_000;

async function probeAfterRun(
  runsNewestFirst: Awaited<ReturnType<typeof listAppRuns>>,
  previewUrl: string | undefined,
): Promise<boolean | null> {
  if (!previewUrl) return null;
  for (const run of runsNewestFirst.slice(0, 1)) {
    const finishedAt = run.finishedAt ? Date.parse(run.finishedAt) : NaN;
    if (run.outcome !== "completed" || Date.now() - finishedAt > RECENT_RUN_MS)
      return null;
    return (
      (await isFusionDevServerServing(previewUrl)) ||
      (await isFusionDevServerServing(previewUrl))
    );
  }
  return null;
}

export default defineAction({
  description:
    "List the app agent's recent turns on a full-app design, newest first, " +
    "with how each ended and the files it changed (null when unknown). " +
    "`rejectableRunId` is the latest turn reject-agent-turn can undo; older " +
    "turns go to undo-agent-turn. `appServing` is false when the draft's " +
    "app is not serving pages after the latest turn, which is the cue to " +
    "offer a reject.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    limit: z.number().int().min(1).max(50).default(20),
  }),
  outputSchema: z.object({
    runs: z.array(
      z.object({
        id: z.string(),
        designId: z.string(),
        kind: z.enum(["prompt", "build", "interact-chat", "reject"]),
        requestedBy: z.string(),
        startedAt: z.string(),
        finishedAt: z.string().nullable(),
        outcome: z.enum([
          "running",
          "completed",
          "failed",
          "unconfirmed",
          "stopped",
        ]),
        summary: z.string().nullable(),
        changedFiles: z.array(z.string()).nullable(),
        buildBatchId: z.string().nullable(),
        undoesRunId: z.string().nullable(),
      }),
    ),
    rejectableRunId: z.string().nullable(),
    undoableRunIds: z.array(z.string()),
    appServing: z.boolean().nullable(),
  }),
  mcpTool: false,
  readOnly: true,
  http: { method: "GET" },
  run: async ({ designId, limit }) => {
    await requireAnStudio();
    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no Builder app.", {
        errorCode: "builder_app_missing",
        statusCode: 412,
      });
    }
    const runs = await listAppRuns(designId, limit);

    const appServing = await probeAfterRun(runs, fusionApp.previewUrl);
    return {
      runs,
      rejectableRunId: rejectableRunId(runs),
      undoableRunIds: undoableRunIds(runs),
      appServing,
    };
  },
});
