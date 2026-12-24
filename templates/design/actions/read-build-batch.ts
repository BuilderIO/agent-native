import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq, gt, isNotNull, type SQL } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  APP_RUN_MAX_WAIT_MS,
  readAppRunOutcome,
} from "../server/lib/app-runs.js";
import { readStatusByKey } from "../server/lib/build-frame-changes.js";
import { BUILD_STATUSES } from "../shared/build-status.js";
import { itemAt } from "../shared/item-at.js";
import { changeKey, type PendingChange } from "../shared/pending-changes.js";

const MAX_ROWS = 200;

const rowSchema = z.object({
  key: z.string(),
  frameId: z.string(),
  file: z.string(),
  property: z.string(),
  status: z.enum(BUILD_STATUSES),
});

export default defineAction({
  description:
    "Read the design's latest Build: each change's status (unconfirmed = in the running Build, or not confirmed after it ended; sent = waiting for its frame to be refreshed; landed; missed), how its run ended (null before the run is recorded) and the files the run changed (null when unknown).",
  schema: z.object({ designId: z.string(), frameId: z.string().optional() }),
  outputSchema: z.object({
    batch: z
      .object({
        batchId: z.string(),
        changedFiles: z.array(z.string()).nullable(),
        changes: z.array(rowSchema),
        outcome: z.enum(schema.designAppRuns.outcome.enumValues).nullable(),
      })
      .nullable(),
    statusByKey: z.record(z.string(), rowSchema.shape.status),
    running: z.boolean(),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId, frameId }) => {
    await requireAnStudio();
    await assertAccess("design", designId, "viewer");
    const db = getDb();
    const latestScope: SQL[] = [
      eq(schema.designFusionEdits.designId, designId),
      isNotNull(schema.designFusionEdits.change),
      isNotNull(schema.designFusionEdits.batchId),
    ];
    if (frameId !== undefined) {
      latestScope.push(
        eq(schema.designFusionEdits.frameId, frameId),
        eq(schema.designFusionEdits.status, "sent"),
      );
    }
    const latest = itemAt(
      await db
        .select({ batchId: schema.designFusionEdits.batchId })
        .from(schema.designFusionEdits)
        .where(and(...latestScope))
        .orderBy(desc(schema.designFusionEdits.sentAt))
        .limit(1),
      0,
    );
    const running = itemAt(
      await db
        .select({ id: schema.designAppRuns.id })
        .from(schema.designAppRuns)
        .where(
          and(
            eq(schema.designAppRuns.designId, designId),
            eq(schema.designAppRuns.kind, "build"),
            eq(schema.designAppRuns.outcome, "running"),
            gt(
              schema.designAppRuns.startedAt,
              new Date(Date.now() - APP_RUN_MAX_WAIT_MS).toISOString(),
            ),
          ),
        )
        .limit(1),
      0,
    );
    const statusByKey = await readStatusByKey(designId, frameId);
    if (!latest?.batchId)
      return { batch: null, statusByKey, running: running !== undefined };

    const rows = await db
      .select({
        frameId: schema.designFusionEdits.frameId,
        change: schema.designFusionEdits.change,
        status: schema.designFusionEdits.status,
      })
      .from(schema.designFusionEdits)
      .where(
        and(
          eq(schema.designFusionEdits.designId, designId),
          eq(schema.designFusionEdits.batchId, latest.batchId),
          frameId === undefined
            ? undefined
            : eq(schema.designFusionEdits.frameId, frameId),
        ),
      )
      .limit(MAX_ROWS);
    const run = itemAt(
      await db
        .select({
          changedFiles: schema.designAppRuns.changedFiles,
          outcome: schema.designAppRuns.outcome,
          startedAt: schema.designAppRuns.startedAt,
        })
        .from(schema.designAppRuns)
        .where(eq(schema.designAppRuns.buildBatchId, latest.batchId))
        .limit(1),
      0,
    );
    return {
      batch: {
        batchId: latest.batchId,
        changedFiles: run?.changedFiles ?? null,
        outcome: run ? readAppRunOutcome(run) : null,
        changes: rows.flatMap((row) => {
          const change = JSON.parse(
            row.change ?? "null",
          ) as PendingChange | null;
          const status = rowSchema.shape.status.safeParse(row.status);
          return change && row.frameId && status.success
            ? [
                {
                  key: changeKey(change),
                  frameId: row.frameId,
                  file: change.anchor?.file ?? "",
                  property: change.property,
                  status: status.data,
                },
              ]
            : [];
        }),
      },
      statusByKey,
      running: running !== undefined,
    };
  },
});
