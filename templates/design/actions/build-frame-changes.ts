import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { createFusionAgentFeed } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, gt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { APP_RUN_MAX_WAIT_MS, runFusionAgent } from "../server/lib/app-runs.js";
import {
  buildPrompt,
  collectPendingChanges,
  describeChange,
} from "../server/lib/build-frame-changes.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Build: send every pending change on the design's captured frames (the frame compared with its capture) to the app's coding agent in one run, so it writes them into the draft. Returns how many changes were sent and which files changed. Changes that did not land stay pending.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
  }),
  outputSchema: z.object({
    sentCount: z.number(),
    batchId: z.string().optional(),
    changedFiles: z.array(z.string()),
    message: z.string(),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ designId }, ctx) => {
    await requireAnStudio();
    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no Builder app.", {
        errorCode: "fusion_app_linkage_required",
      });
    }

    const changes = await collectPendingChanges(designId);
    if (changes.length === 0) {
      return {
        sentCount: 0,
        changedFiles: [],
        message: "There are no pending changes to build.",
      };
    }

    const db = getDb();
    const inFlight = await db
      .select({ id: schema.designFusionEdits.id })
      .from(schema.designFusionEdits)
      .where(
        and(
          eq(schema.designFusionEdits.designId, designId),
          eq(schema.designFusionEdits.status, "unconfirmed"),
          gt(
            schema.designFusionEdits.updatedAt,
            new Date(Date.now() - APP_RUN_MAX_WAIT_MS).toISOString(),
          ),
        ),
      )
      .limit(1);
    if (inFlight.length > 0) {
      fail("A Build is already running for this design.", {
        errorCode: "build_in_progress",
        statusCode: 409,
      });
    }

    const batchId = nanoid();
    const startedAt = new Date().toISOString();
    const rows = changes.map((change) => ({
      id: nanoid(),
      designId,
      screenFileId: change.frameId,
      frameId: change.frameId,
      instruction: describeChange(change),
      change: JSON.stringify(change),
      status: "unconfirmed" as const,
      batchId,
      sentAt: startedAt,
      updatedAt: startedAt,
    }));
    await db.insert(schema.designFusionEdits).values(rows);

    const feed = createFusionAgentFeed({
      send: ctx?.send,
      agent: "Builder",
      agentCallId: `fusion-${nanoid(10)}`,
    });
    const result = await runFusionAgent(
      { designId, kind: "build", buildBatchId: batchId },
      {
        projectId: fusionApp.projectId,
        branchName: fusionApp.branchName,
        prompt: buildPrompt(changes),
        fireAndForget: false,
        timeoutMs: APP_RUN_MAX_WAIT_MS,
        onEvent: feed.onEvent,
      },
    ).catch(async (error: unknown) => {
      await markBatch(batchId, "error", String(error));
      throw error;
    });
    const summary = feed.finish(result);

    if (!result.completed) {
      const unconfirmed = result.unconfirmed === true;
      const reason =
        result.error ??
        (result.sent
          ? "Builder did not finish applying these changes"
          : "Send failed");
      await markBatch(batchId, unconfirmed ? "unconfirmed" : "error", reason);
      fail(
        unconfirmed
          ? `${reason}. Builder may still be applying them: check the app before building again.`
          : reason,
        {
          errorCode: unconfirmed
            ? "build_unconfirmed"
            : "build_dispatch_failed",
          statusCode: unconfirmed ? 504 : 502,
        },
      );
    }

    await markBatch(batchId, "sent");
    return {
      sentCount: changes.length,
      batchId,
      changedFiles: summary.changedFiles,
      message:
        summary.changedFiles.length > 0
          ? `Builder changed ${summary.changedFiles.length} file(s) for ${changes.length} change(s).`
          : `Builder finished without changing files.`,
    };
  },
});

async function markBatch(
  batchId: string,
  status: "sent" | "unconfirmed" | "error",
  error?: string,
): Promise<void> {
  await getDb()
    .update(schema.designFusionEdits)
    .set({
      status,
      error: error ?? null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.designFusionEdits.batchId, batchId));
}
