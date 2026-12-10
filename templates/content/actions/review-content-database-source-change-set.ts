import { defineAction, fail } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess, currentAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import type {
  ContentDatabaseResponsePayload,
  ReviewContentDatabaseSourceChangeSetRequest,
} from "../shared/api.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  getExistingSourceForWrite,
  resolveDatabaseForSourceMutation,
  sourceChangeSetReviewBasis,
} from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";

const reviewableStates = new Set([
  "proposed",
  "pending_push",
  "staged_revision",
  "approved",
]);

export default defineAction({
  description:
    "Approve or reject a local source change-set review record. This only records review state and never calls external providers.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceId: z
      .string()
      .optional()
      .describe("Target source ID (defaults to the primary source)"),
    changeSetId: z.string().describe("Source change-set ID"),
    decision: z
      .enum(["approve", "reject"])
      .describe("Local review decision to record"),
    note: z.string().optional().describe("Optional local review note"),
  }),
  mcpTool: "search",
  run: async (
    args: ReviewContentDatabaseSourceChangeSetRequest,
    context,
  ): Promise<ContentDatabaseResponsePayload> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "editor");

    const source = await getExistingSourceForWrite(database.id, args.sourceId);
    if (!source) throw new Error("Attach a source before reviewing changes.");

    const [changeSet] = await getDb()
      .select()
      .from(schema.contentDatabaseSourceChangeSets)
      .where(
        and(
          eq(schema.contentDatabaseSourceChangeSets.id, args.changeSetId),
          eq(schema.contentDatabaseSourceChangeSets.sourceId, source.id),
        ),
      );
    if (!changeSet) throw new Error("Source change-set not found.");
    if (!reviewableStates.has(changeSet.state)) {
      throw new Error(`Change-set state is not reviewable: ${changeSet.state}`);
    }

    const reviewBasis =
      args.decision === "approve"
        ? await sourceChangeSetReviewBasis(getDb(), changeSet)
        : null;
    const now = new Date().toISOString();
    const stateTo = args.decision === "approve" ? "approved" : "rejected";
    const reviewerEmail =
      getRequestUserEmail() ?? "agent-runtime@agent-native.local";

    await getDb().transaction(async (tx) => {
      const db = tx as unknown as ReturnType<typeof getDb>;
      // Staging and pushes change review items under this lock. The decision
      // applies only to the item as the reviewer read it.
      await lockContentDatabaseMutation(db, database.id);
      // The lock can be held a while, so access is checked again.
      await assertAccess("document", database.documentId, "editor", {
        ...currentAccess(),
        transaction: getDbExec(),
      });
      // A refresh can record a conflict on the item's row while the decision
      // waits; the item's own columns don't show it.
      if (
        reviewBasis !== null &&
        (await sourceChangeSetReviewBasis(db, changeSet)) !== reviewBasis
      ) {
        fail(
          "This entry changed at its source while it was being reviewed. Review it again.",
          { errorCode: "source_changed_during_review", statusCode: 409 },
        );
      }
      // A push claims an approved item under this lock, so a gate prepared
      // after this check can't be claimed once the item is rejected.
      if (changeSet.state === "approved" && args.decision === "reject") {
        const [execution = null] = await db
          .select({ id: schema.contentDatabaseSourceExecutions.id })
          .from(schema.contentDatabaseSourceExecutions)
          .where(
            and(
              eq(schema.contentDatabaseSourceExecutions.sourceId, source.id),
              eq(
                schema.contentDatabaseSourceExecutions.changeSetId,
                changeSet.id,
              ),
            ),
          )
          .limit(1);
        if (execution) {
          fail(
            "Cannot reject an approved change-set after an execution gate has been prepared.",
            { errorCode: "source_change_set_push_prepared", statusCode: 409 },
          );
        }
      }
      const [decided = null] = await db
        .update(schema.contentDatabaseSourceChangeSets)
        .set({
          state: stateTo,
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.contentDatabaseSourceChangeSets.id, changeSet.id),
            eq(schema.contentDatabaseSourceChangeSets.state, changeSet.state),
            eq(
              schema.contentDatabaseSourceChangeSets.updatedAt,
              changeSet.updatedAt,
            ),
            eq(
              schema.contentDatabaseSourceChangeSets.fieldChangesJson,
              changeSet.fieldChangesJson,
            ),
            changeSet.bodyChangeJson === null
              ? isNull(schema.contentDatabaseSourceChangeSets.bodyChangeJson)
              : eq(
                  schema.contentDatabaseSourceChangeSets.bodyChangeJson,
                  changeSet.bodyChangeJson,
                ),
          ),
        )
        .returning({ id: schema.contentDatabaseSourceChangeSets.id });
      if (!decided) {
        fail(
          "This change set changed while it was being reviewed. Review it again.",
          { errorCode: "source_change_set_changed", statusCode: 409 },
        );
      }

      await db.insert(schema.contentDatabaseSourceChangeReviews).values({
        id: crypto.randomUUID(),
        ownerEmail: database.ownerEmail,
        sourceId: source.id,
        changeSetId: changeSet.id,
        reviewerEmail,
        decision: stateTo,
        stateFrom: changeSet.state,
        stateTo,
        note: args.note?.trim() || null,
        createdAt: now,
      });

      await db
        .update(schema.contentDatabaseSources)
        .set({ updatedAt: now })
        .where(eq(schema.contentDatabaseSources.id, source.id));
    });

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(database.id, { limit: 100, offset: 0 }),
      context,
    );
  },
});
