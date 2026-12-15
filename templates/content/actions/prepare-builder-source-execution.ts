import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import type {
  ContentDatabaseResponsePayload,
  PrepareBuilderSourceExecutionRequest,
} from "../shared/api.js";
import {
  builderExecutionPayloadReference,
  cleanupBuilderPrivatePayload,
  enqueueBuilderPrivatePayloadCleanup,
  readBuilderExecutionPayload,
  storeBuilderExecutionPayload,
} from "./_builder-cms-blob-custody.js";
import {
  buildBuilderCmsExecutionPlan,
  validateBuilderCmsExecutionDryRun,
} from "./_builder-cms-write-adapter.js";
import { claimBuilderSourceExecutionGate } from "./_builder-source-execution-claim.js";
import { shouldPreserveBuilderExecution } from "./_builder-source-execution-preservation.js";
import { createBuilderSourceTiming } from "./_builder-source-timings.js";
import {
  getContentDatabaseSourceSnapshotForWrite,
  resolveDatabaseForSourceMutation,
} from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";

export default defineAction({
  description:
    "Prepare a local Builder CMS execution gate for an approved change set. This records the write plan and idempotency key, but never calls Builder APIs.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceId: z
      .string()
      .optional()
      .describe("Target source ID (defaults to the primary source)"),
    changeSetId: z.string().describe("Approved source change-set ID"),
    pushModeConfirmation: z
      .enum(["autosave", "draft", "publish"])
      .optional()
      .describe("Explicit push mode confirmation for the planned write"),
    publicationTransition: z
      .enum(["publish", "unpublish"])
      .optional()
      .describe("Explicit publication transition to validate at write time"),
    confirmUnpublish: z
      .boolean()
      .optional()
      .describe("Required explicit confirmation for unpublish transitions"),
  }),
  mcpTool: "search",
  run: async (
    args: PrepareBuilderSourceExecutionRequest,
    context,
  ): Promise<ContentDatabaseResponsePayload> => {
    const timing = createBuilderSourceTiming(
      "prepare_builder_source_execution",
    );
    try {
      const { database, source } = await timing.measure(
        "snapshot_read_and_diff_load",
        async () => {
          const database = await resolveDatabaseForSourceMutation(args);
          if (!database) throw new Error("Database not found.");
          await assertAccess("document", database.documentId, "editor");
          const source = await getContentDatabaseSourceSnapshotForWrite(
            database,
            args.sourceId,
          );
          return { database, source };
        },
      );
      if (!source || source.sourceType !== "builder-cms") {
        throw new Error(
          "Attach a Builder CMS source before preparing execution.",
        );
      }

      const gateStartedAt = timing.start();
      const changeSet = source.changeSets.find(
        (candidate) => candidate.id === args.changeSetId,
      );
      if (!changeSet) throw new Error("Source change-set not found.");
      if (args.publicationTransition && changeSet.documentId) {
        await assertAccess("document", changeSet.documentId, "editor");
      }

      const plan = buildBuilderCmsExecutionPlan({
        source,
        changeSet,
        pushModeConfirmation: args.pushModeConfirmation,
        publicationTransition: args.publicationTransition,
        confirmUnpublish: args.confirmUnpublish,
      });
      const now = new Date().toISOString();
      const db = getDb();
      const executionId = await claimBuilderSourceExecutionGate({
        ownerEmail: database.ownerEmail,
        sourceId: source.id,
        idempotencyKey: plan.idempotencyKey,
        now,
      });
      let nextReference: string | null = null;
      let previousReference: string | null = null;
      let attemptedPayloadJson: string | null = null;
      let observedPayloadJson: string | null | undefined;
      let replacementCommitted = false;
      let replacementPrepared = false;
      try {
        await db.transaction(async (tx) => {
          const [existing] = await tx
            .select()
            .from(schema.contentDatabaseSourceExecutions)
            .where(eq(schema.contentDatabaseSourceExecutions.id, executionId))
            .limit(1);
          observedPayloadJson = existing?.payloadJson ?? null;

          const preserve =
            existing &&
            shouldPreserveBuilderExecution({
              state: existing.state,
              payloadJson: existing.payloadJson,
            });

          if (existing && !preserve) {
            const storedPayload = await readBuilderExecutionPayload({
              payloadJson: existing.payloadJson,
              binding: {
                ownerEmail: database.ownerEmail,
                sourceId: source.id,
                changeSetId: changeSet.id,
                executionId: existing.id,
                idempotencyKey: plan.idempotencyKey,
              },
            });
            const existingDryRun = validateBuilderCmsExecutionDryRun({
              storedPayload,
              plan,
              now,
            }).dryRun;
            if (existingDryRun?.status === "stale") {
              fail(
                "Builder execution changed since this change was reviewed. Refresh and review it again.",
                {
                  errorCode: "builder_execution_stale",
                  statusCode: 409,
                  details: { mismatches: existingDryRun.mismatches },
                },
              );
            }

            const payloadJson = await storeBuilderExecutionPayload({
              payload: plan.payload as unknown as Record<string, unknown>,
              binding: {
                ownerEmail: database.ownerEmail,
                sourceId: source.id,
                changeSetId: changeSet.id,
                executionId: existing.id,
                idempotencyKey: plan.idempotencyKey,
              },
            });
            attemptedPayloadJson = payloadJson;
            nextReference = builderExecutionPayloadReference(payloadJson);
            previousReference = builderExecutionPayloadReference(
              existing.payloadJson,
            );
            const [updated] = await tx
              .update(schema.contentDatabaseSourceExecutions)
              .set({
                state: plan.state,
                summary: plan.summary,
                payloadJson,
                attemptToken: null,
                lastError: plan.lastError,
                updatedAt: now,
              })
              .where(
                and(
                  eq(schema.contentDatabaseSourceExecutions.id, existing.id),
                  eq(
                    schema.contentDatabaseSourceExecutions.payloadJson,
                    existing.payloadJson,
                  ),
                  eq(
                    schema.contentDatabaseSourceExecutions.state,
                    existing.state,
                  ),
                  existing.attemptToken
                    ? eq(
                        schema.contentDatabaseSourceExecutions.attemptToken,
                        existing.attemptToken,
                      )
                    : isNull(
                        schema.contentDatabaseSourceExecutions.attemptToken,
                      ),
                ),
              )
              .returning({ id: schema.contentDatabaseSourceExecutions.id });
            if (!updated) {
              fail("Builder execution changed during prepare.", {
                errorCode: "builder_execution_changed",
                statusCode: 409,
              });
            }
            if (previousReference && previousReference !== nextReference) {
              await enqueueBuilderPrivatePayloadCleanup(
                tx as unknown as ReturnType<typeof getDb>,
                previousReference,
              );
            }
            replacementPrepared = true;
          } else if (!existing) {
            const payloadJson = await storeBuilderExecutionPayload({
              payload: plan.payload as unknown as Record<string, unknown>,
              binding: {
                ownerEmail: database.ownerEmail,
                sourceId: source.id,
                changeSetId: changeSet.id,
                executionId,
                idempotencyKey: plan.idempotencyKey,
              },
            });
            attemptedPayloadJson = payloadJson;
            nextReference = builderExecutionPayloadReference(payloadJson);
            await tx.insert(schema.contentDatabaseSourceExecutions).values({
              id: executionId,
              ownerEmail: database.ownerEmail,
              sourceId: source.id,
              changeSetId: changeSet.id,
              adapter: plan.adapter,
              pushMode: plan.pushMode,
              state: plan.state,
              idempotencyKey: plan.idempotencyKey,
              summary: plan.summary,
              payloadJson,
              lastError: plan.lastError,
              createdAt: now,
              updatedAt: now,
            });
            replacementPrepared = true;
          }

          if (!preserve) {
            await tx
              .update(schema.contentDatabaseSources)
              .set({ updatedAt: now })
              .where(eq(schema.contentDatabaseSources.id, source.id));
          }
        });
        replacementCommitted = replacementPrepared;
      } catch (error) {
        let winner: { id: string; payloadJson: string } | null | undefined;
        try {
          [winner] = await db
            .select({
              id: schema.contentDatabaseSourceExecutions.id,
              payloadJson: schema.contentDatabaseSourceExecutions.payloadJson,
            })
            .from(schema.contentDatabaseSourceExecutions)
            .where(eq(schema.contentDatabaseSourceExecutions.id, executionId))
            .limit(1);
        } catch {
          // Inconclusive readback retains both refs.
        }
        if (winner?.payloadJson === attemptedPayloadJson) {
          replacementCommitted = true;
        } else if (winner) {
          if (nextReference) {
            await cleanupBuilderPrivatePayload(
              nextReference,
              "uncommitted prepared execution",
            );
          }
          // Only a row another prepare changed is a won race to reuse; an
          // unchanged row means this prepare's own failure must surface.
          if (
            observedPayloadJson === undefined ||
            winner.payloadJson === observedPayloadJson
          ) {
            throw error;
          }
        } else {
          throw error;
        }
      }
      if (
        replacementCommitted &&
        previousReference &&
        previousReference !== nextReference
      ) {
        await cleanupBuilderPrivatePayload(
          previousReference,
          "superseded prepared execution",
        );
      }
      timing.record("gate_preparation_and_dry_run_validation", gateStartedAt);

      const response = await timing.measure("response_load", () =>
        getContentDatabaseResponse(database.id, { limit: 100, offset: 0 }),
      );
      const result = { ...response, timings: timing.finish() };
      timing.log("succeeded");
      return contentDatabaseResponseForCaller(result, context);
    } catch (error) {
      timing.ensure("gate_preparation_and_dry_run_validation");
      timing.log("failed");
      throw error;
    }
  },
});
