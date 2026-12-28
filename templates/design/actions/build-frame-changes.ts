import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { createFusionAgentFeed } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, lt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  APP_RUN_MAX_WAIT_MS,
  runFusionAgent,
  trackAppRunFinished,
  trackedAppRunColumns,
} from "../server/lib/app-runs.js";
import {
  buildPrompt,
  collectPendingChanges,
  describeChange,
  MAX_CHANGES_PER_BUILD,
} from "../server/lib/build-frame-changes.js";
import { readFusionApp } from "../shared/full-app.js";
import { itemAt } from "../shared/item-at.js";
import { isAnchored } from "../shared/pending-changes.js";

const ONE_BUILD_INDEX = "design_app_runs_one_running_build";

function lostTheBuildClaim(error: unknown): boolean {
  let link: unknown = error;
  while (link instanceof Error) {
    if (link.message.includes(ONE_BUILD_INDEX)) return true;
    link = (link as { cause?: unknown }).cause;
  }
  return false;
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Builds the pending canvas edits of the chosen captured frames (or all when frameIds is omitted) and asks the app's coding agent to apply them and report what it did. Returns how many changes were sent and which files changed (null when the run's files are unknown). Only copies carry edits; the live frame is the running app and has none.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    frameIds: z
      .array(z.string())
      .optional()
      .describe(
        "Build only these captured frames' pending changes. Omit to build every frame.",
      ),
  }),
  outputSchema: z.object({
    sentCount: z.number(),
    batchId: z.string().optional(),
    outcome: z
      .enum(["finished", "timed_out", "failed"])
      .optional()
      .describe("How the build ended. Absent when there was nothing to build."),
    changedFiles: z.array(z.string()).nullable(),
    message: z.string(),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: false,
  run: async ({ designId, frameIds }, ctx) => {
    await requireAnStudio();
    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no Builder app.", {
        errorCode: "fusion_app_linkage_required",
      });
    }

    const chosen = frameIds ? new Set(frameIds) : null;
    const wanted = (await collectPendingChanges(designId)).filter(
      (change) => !chosen || chosen.has(change.frameId),
    );
    const pending = wanted.filter(isAnchored);
    const leftOut = wanted.length - pending.length;
    const leftOutNote = leftOut
      ? ` ${leftOut} edit(s) were left out: they have no source location, so Build can't find where to apply them.`
      : "";
    if (pending.length === 0) {
      return {
        sentCount: 0,
        changedFiles: [],
        message: `There are no pending changes to build.${leftOutNote}`,
      };
    }
    const changes = pending.slice(0, MAX_CHANGES_PER_BUILD);

    const db = getDb();
    const startedAt = new Date().toISOString();
    const swept = await db
      .update(schema.designAppRuns)
      .set({ outcome: "unconfirmed", finishedAt: startedAt })
      .where(
        and(
          eq(schema.designAppRuns.designId, designId),
          eq(schema.designAppRuns.kind, "build"),
          eq(schema.designAppRuns.outcome, "running"),
          lt(
            schema.designAppRuns.startedAt,
            new Date(Date.now() - APP_RUN_MAX_WAIT_MS).toISOString(),
          ),
        ),
      )
      .returning(trackedAppRunColumns());
    for (const row of swept)
      trackAppRunFinished(
        row,
        design.ownerEmail,
        "unconfirmed",
        undefined,
        ctx?.omitFromPersistedHistory === true,
      );

    const batchId = nanoid();
    const forBatch = eq(schema.designFusionEdits.batchId, batchId);
    const editorEmail = getRequestUserEmail();
    if (!editorEmail) {
      fail("Sign in to edit.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await db.insert(schema.designFusionEdits).values(
      changes.map((change) => ({
        id: nanoid(),
        designId,
        screenFileId: change.frameId,
        frameId: change.frameId,
        instruction: describeChange(change),
        change: JSON.stringify(change),
        status: "unconfirmed" as const,
        batchId,
        ownerEmail: editorEmail,
        orgId: getRequestOrgId(),
        sentAt: startedAt,
        updatedAt: startedAt,
      })),
    );

    const feed = createFusionAgentFeed({
      ...(ctx?.send ? { send: ctx.send } : {}),
      agent: "Builder",
      agentCallId: `fusion-${nanoid(10)}`,
    });
    let result: Awaited<ReturnType<typeof runFusionAgent>>;
    try {
      result = await runFusionAgent(
        { designId, kind: "build", buildBatchId: batchId, ctx },
        {
          projectId: fusionApp.projectId,
          branchName: fusionApp.branchName,
          prompt: await buildPrompt(designId, changes),
          fireAndForget: false,
          timeoutMs: APP_RUN_MAX_WAIT_MS,
          onEvent: feed.onEvent,
        },
      );
    } catch (error) {
      if (lostTheBuildClaim(error)) {
        await db.delete(schema.designFusionEdits).where(forBatch);
        fail("A Build is already running for this design.", {
          errorCode: "build_in_progress",
          statusCode: 409,
        });
      }
      await markBatch(batchId, "error", String(error)).catch(
        (markError: unknown) =>
          console.error(
            "[design:build] could not record the failure",
            markError,
          ),
      );
      throw error;
    }
    feed.finish(result);

    if (!result.completed) {
      const unconfirmed = result.unconfirmed === true;
      const reason =
        result.error ??
        (result.sent
          ? "Builder did not finish applying these changes"
          : "Send failed");
      await markBatch(batchId, unconfirmed ? "unconfirmed" : "error", reason);
      if (result.errorCode) {
        fail(reason, { errorCode: result.errorCode });
      }
      // The agent's reply names the ending, so a timeout is a result, not an error.
      return {
        sentCount: unconfirmed || result.sent ? changes.length : 0,
        batchId,
        outcome: unconfirmed ? ("timed_out" as const) : ("failed" as const),
        changedFiles: null,
        message: unconfirmed
          ? `Build not confirmed: ${reason}. Builder may still be applying these changes: check the app before building again.`
          : `Build failed: ${reason}.`,
      };
    }

    await markBatch(batchId, "sent");
    const run = itemAt(
      await db
        .select({ changedFiles: schema.designAppRuns.changedFiles })
        .from(schema.designAppRuns)
        .where(eq(schema.designAppRuns.buildBatchId, batchId))
        .limit(1),
      0,
    );
    const changedFiles = run?.changedFiles ?? null;
    const more =
      pending.length > changes.length
        ? ` ${pending.length - changes.length} more are still pending: Build again to send them.`
        : "";
    return {
      sentCount: changes.length,
      batchId,
      outcome: "finished" as const,
      changedFiles,
      message:
        (changedFiles === null
          ? `Sent ${changes.length} change(s) to the app's draft branch (not live); which files Builder changed isn't known.`
          : changedFiles.length > 0
            ? `Sent ${changes.length} change(s) to the app's draft branch (not live); Builder changed ${changedFiles.length} file(s).`
            : `Sent ${changes.length} change(s) to the app's draft branch (not live); Builder finished without changing files.`) +
        more +
        leftOutNote,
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
