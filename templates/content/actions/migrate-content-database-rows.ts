import { defineAction } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { isLocalDatabase } from "@agent-native/core/db";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { syncAnalyticsChartCitations } from "../server/lib/analytics-chart-citations.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { syncPageLinks } from "../server/lib/page-links.js";
import { chunks } from "./_batch-utils.js";
import {
  assertNoColumnRuleOn,
  toColumnRuleDefinition,
} from "./_column-rules.js";
import {
  lockContentDatabaseMutation,
  touchContentDatabase,
  withContentDatabaseMutationLock,
} from "./_content-database-mutation-lock.js";
import {
  applyMigration,
  deterministicId,
  digest,
  migrationPlanSchema,
  snapshotBodyRevisionDigest,
  snapshotDigest,
  snapshotMigration,
  serializeMigrationValue,
  validatePlan,
} from "./_content-database-row-migration.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { assertAgentsMayEditPagesText } from "./_document-agent-lock.js";
import { flushOpenDocumentEditorToSql } from "./_document-flush.js";
import { assertLocalFolderAllowsPagesEdit } from "./_document-source.js";

const validateSchema = z.object({
  phase: z.literal("validate"),
  plan: migrationPlanSchema,
});
const applySchema = z.object({
  phase: z.literal("apply"),
  plan: migrationPlanSchema,
});
const verifySchema = z.object({
  phase: z.literal("verify"),
  databaseId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  expectedPostDigest: z.string().min(1),
});
const rollbackSchema = z.object({
  phase: z.literal("rollback"),
  databaseId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  expectedPostDigest: z.string().min(1),
});
const finalizeSchema = z.object({
  phase: z.literal("finalize"),
  databaseId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  expectedPostDigest: z.string().min(1),
});

export const operationalSchema = z.discriminatedUnion("phase", [
  validateSchema,
  applySchema,
  verifySchema,
  rollbackSchema,
  finalizeSchema,
]);
export const safeOperationalSchema = z.discriminatedUnion("phase", [
  validateSchema,
  applySchema,
  verifySchema,
]);
export const approvalOperationalSchema = z.discriminatedUnion("phase", [
  rollbackSchema,
  finalizeSchema,
]);
export type MigrationInput = z.infer<typeof operationalSchema>;

function parseJson(text: string) {
  try {
    return JSON.parse(text) as any;
  } catch {
    throw new Error("Migration receipt is corrupt.");
  }
}

function migrationStateMatches(
  snapshot: Awaited<ReturnType<typeof snapshotMigration>>,
  receipt: { postDigest: string; resultJson: string },
) {
  const result = parseJson(receipt.resultJson);
  if (!("bodyRevisionDigest" in result))
    return snapshotDigest(snapshot) === receipt.postDigest;
  if (typeof result.bodyRevisionDigest !== "string")
    throw new Error("Migration receipt body revision guard is corrupt.");
  return (
    snapshotBodyRevisionDigest(snapshot) === result.bodyRevisionDigest &&
    snapshotDigest(snapshot) === receipt.postDigest
  );
}
function receiptResult(receipt: any, replayed: boolean) {
  const {
    plan: _plan,
    transitionExpectedPostDigest: _transitionExpectedPostDigest,
    ...result
  } = parseJson(receipt.resultJson);
  return {
    ...result,
    receiptId: receipt.id,
    state: receipt.state,
    preDigest: receipt.preDigest,
    postDigest: receipt.postDigest,
    replayed,
    verified: result.verified === true,
  };
}

async function lockCurrentDatabaseMemberships(tx: any, databaseId: string) {
  const memberships = await tx
    .select({ id: schema.contentDatabaseItems.id })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
  await lockDatabaseMemberships(
    tx,
    memberships.map((membership: { id: string }) => membership.id),
  );
}

export const MAX_MIGRATION_FLUSH_CONCURRENCY = 20;

async function flushMigrationDocuments(rows: Array<{ documentId: string }>) {
  const accesses: Awaited<ReturnType<typeof assertAccess>>[] = [];
  for (const batch of chunks(rows, MAX_MIGRATION_FLUSH_CONCURRENCY)) {
    accesses.push(
      ...(await Promise.all(
        batch.map((row) => assertAccess("document", row.documentId, "editor")),
      )),
    );
  }
  for (
    let offset = 0;
    offset < rows.length;
    offset += MAX_MIGRATION_FLUSH_CONCURRENCY
  ) {
    const batch = rows.slice(offset, offset + MAX_MIGRATION_FLUSH_CONCURRENCY);
    const flushes = await Promise.allSettled(
      batch.map((row, index) =>
        flushOpenDocumentEditorToSql({
          documentId: row.documentId,
          ownerEmail: accesses[offset + index]?.resource.ownerEmail,
        }),
      ),
    );
    const failed = flushes.find(
      (flush): flush is PromiseRejectedResult => flush.status === "rejected",
    );
    if (failed) throw failed.reason;
  }
}

export async function runMigration(
  args: MigrationInput,
  ctx?: ActionRunContext,
) {
  const db = getDb();
  const databaseId =
    args.phase === "apply" || args.phase === "validate"
      ? args.plan.databaseId
      : args.databaseId;
  const localDatabase = isLocalDatabase();
  const flushUnderDurableLock = true && !localDatabase;
  return withContentDatabaseMutationLock(databaseId, async () => {
    const [database] = await db
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, databaseId));
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "admin");
    if (args.phase === "apply") {
      const replay = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(schema.contentDatabaseMigrationReceipts)
          .where(
            and(
              eq(
                schema.contentDatabaseMigrationReceipts.databaseId,
                args.plan.databaseId,
              ),
              eq(
                schema.contentDatabaseMigrationReceipts.idempotencyKey,
                args.plan.idempotencyKey,
              ),
            ),
          );
        const planHash = digest(args.plan);
        if (existing) {
          if (existing.planHash !== planHash)
            throw new Error(
              "Idempotency key was already used with a different migration plan.",
            );
          if (existing.state !== "applied" && existing.state !== "verified")
            throw new Error(`Migration receipt is already ${existing.state}.`);
          if (
            !migrationStateMatches(
              await snapshotMigration(tx, args.plan.databaseId),
              existing,
            )
          )
            throw new Error(
              "Applied migration has drifted; replay is refused.",
            );
          return receiptResult(existing, true);
        }
        validatePlan(
          args.plan,
          await snapshotMigration(tx, args.plan.databaseId),
          { ctx },
        );
        return null;
      });
      if (replay) return replay;
      if (!localDatabase && !flushUnderDurableLock) {
        throw new Error(
          "Database row migration requires PostgreSQL or local PGlite so live editor saves can be serialized safely.",
        );
      }
      if (!flushUnderDurableLock) {
        await flushMigrationDocuments(args.plan.rows);
      }
    }
    if (args.phase === "rollback") {
      const preflight = await db.transaction(async (tx) => {
        const [receipt] = await tx
          .select()
          .from(schema.contentDatabaseMigrationReceipts)
          .where(
            and(
              eq(
                schema.contentDatabaseMigrationReceipts.databaseId,
                args.databaseId,
              ),
              eq(
                schema.contentDatabaseMigrationReceipts.idempotencyKey,
                args.idempotencyKey,
              ),
            ),
          );
        if (!receipt) throw new Error("Migration receipt not found.");
        const result = parseJson(receipt.resultJson);
        const current = await snapshotMigration(tx, args.databaseId);
        if (receipt.state === "rolled_back") {
          if (
            result.transitionExpectedPostDigest !== args.expectedPostDigest ||
            !migrationStateMatches(current, receipt)
          )
            throw new Error(
              "Terminal migration result has drifted; replay is refused.",
            );
          return { replay: receiptResult(receipt, true), versions: [] };
        }
        if (receipt.state !== "applied" && receipt.state !== "verified")
          throw new Error(`Migration receipt is already ${receipt.state}.`);
        if (
          receipt.postDigest !== args.expectedPostDigest ||
          !migrationStateMatches(current, receipt)
        )
          throw new Error(
            "Migration has drifted; guarded operation is refused.",
          );
        return {
          replay: null,
          versions: parseJson(receipt.rollbackJson).versions ?? [],
        };
      });
      if (preflight.replay) return preflight.replay;
      if (!localDatabase && !flushUnderDurableLock) {
        throw new Error(
          "Database row migration requires PostgreSQL or local PGlite so live editor saves can be serialized safely.",
        );
      }
      if (!flushUnderDurableLock) {
        await flushMigrationDocuments(preflight.versions);
      }
    }
    if (args.phase === "verify" || args.phase === "finalize") {
      const [receipt] = await db
        .select()
        .from(schema.contentDatabaseMigrationReceipts)
        .where(
          and(
            eq(
              schema.contentDatabaseMigrationReceipts.databaseId,
              args.databaseId,
            ),
            eq(
              schema.contentDatabaseMigrationReceipts.idempotencyKey,
              args.idempotencyKey,
            ),
          ),
        );
      if (!receipt) throw new Error("Migration receipt not found.");
      if (receipt.state === "applied" || receipt.state === "verified") {
        const plan = parseJson(receipt.resultJson).plan;
        if (!plan)
          throw new Error("Migration receipt lacks its verification plan.");
        for (const row of plan.rows)
          await assertAccess(
            "document",
            row.documentId,
            args.phase === "finalize" ? "editor" : "viewer",
          );
      }
    }
    if (args.phase === "verify" || args.phase === "finalize") {
      const replay = await db.transaction(async (tx) => {
        const [receipt] = await tx
          .select()
          .from(schema.contentDatabaseMigrationReceipts)
          .where(
            and(
              eq(
                schema.contentDatabaseMigrationReceipts.databaseId,
                args.databaseId,
              ),
              eq(
                schema.contentDatabaseMigrationReceipts.idempotencyKey,
                args.idempotencyKey,
              ),
            ),
          );
        if (!receipt) throw new Error("Migration receipt not found.");
        const storedResult = parseJson(receipt.resultJson);
        const isTerminalReplay =
          (args.phase === "verify" && receipt.state === "verified") ||
          (args.phase === "finalize" && receipt.state === "finalized");
        if (!isTerminalReplay) return null;
        const expectedDigest =
          args.phase === "verify"
            ? receipt.postDigest
            : storedResult.transitionExpectedPostDigest;
        if (expectedDigest !== args.expectedPostDigest)
          throw new Error(
            "Expected post-migration digest does not match receipt.",
          );
        if (
          !migrationStateMatches(
            await snapshotMigration(tx, args.databaseId),
            receipt,
          )
        )
          throw new Error(
            args.phase === "verify"
              ? "Migration has drifted; verification is refused."
              : "Terminal migration result has drifted; replay is refused.",
          );
        return receiptResult(receipt, true);
      });
      if (replay) return replay;
    }
    let mutated = false;
    const result = await db.transaction(async (tx) => {
      if (args.phase !== "validate") {
        await lockContentDatabaseMutation(
          tx as unknown as ReturnType<typeof getDb>,
          databaseId,
        );
        await lockCurrentDatabaseMemberships(tx, databaseId);
      }
      if (args.phase === "validate" || args.phase === "apply") {
        const planHash = digest(args.plan);
        if (args.phase === "apply") {
          const [existing] = await tx
            .select()
            .from(schema.contentDatabaseMigrationReceipts)
            .where(
              and(
                eq(
                  schema.contentDatabaseMigrationReceipts.databaseId,
                  args.plan.databaseId,
                ),
                eq(
                  schema.contentDatabaseMigrationReceipts.idempotencyKey,
                  args.plan.idempotencyKey,
                ),
              ),
            );
          if (existing) {
            if (existing.planHash !== planHash)
              throw new Error(
                "Idempotency key was already used with a different migration plan.",
              );
            if (existing.state !== "applied" && existing.state !== "verified")
              throw new Error(
                `Migration receipt is already ${existing.state}.`,
              );
            const current = await snapshotMigration(tx, args.plan.databaseId);
            if (!migrationStateMatches(current, existing))
              throw new Error(
                "Applied migration has drifted; replay is refused.",
              );
            return receiptResult(existing, true);
          }
          if (flushUnderDurableLock) {
            validatePlan(
              args.plan,
              await snapshotMigration(tx, args.plan.databaseId),
              { ctx },
            );
            await flushMigrationDocuments(args.plan.rows);
          }
        }
        const snapshot = await snapshotMigration(tx, args.plan.databaseId);
        validatePlan(args.plan, snapshot, { ctx });
        const preDigest = snapshotDigest(snapshot);
        const orderedIds = snapshot.rows.map((row: any) => ({
          itemId: row.item.id,
          documentId: row.document.id,
        }));
        if (args.phase === "validate")
          return {
            phase: "validate",
            planHash,
            preDigest,
            counts: {
              rows: snapshot.rows.length,
              properties: args.plan.propertyDefinitions.length,
            },
            orderedIds,
            written: 0,
            replayed: false,
            verified: false,
          };
        const receiptId = deterministicId(
          "migration_receipt",
          args.plan.databaseId,
          args.plan.idempotencyKey,
        );
        const now = new Date().toISOString();
        await tx.insert(schema.contentDatabaseMigrationReceipts).values({
          id: receiptId,
          ownerEmail: snapshot.database.ownerEmail,
          orgId: snapshot.database.orgId,
          databaseId: args.plan.databaseId,
          databaseDocumentId: args.plan.databaseDocumentId,
          idempotencyKey: args.plan.idempotencyKey,
          planHash,
          state: "applying",
          preDigest,
          postDigest: preDigest,
          rollbackJson: "{}",
          resultJson: JSON.stringify({ phase: "apply", plan: args.plan }),
          createdAt: now,
          updatedAt: now,
        });
        const rollback = await applyMigration(
          tx,
          args.plan,
          snapshot,
          receiptId,
          now,
          ctx,
        );
        const current = await snapshotMigration(tx, args.plan.databaseId);
        const postDigest = snapshotDigest(current);
        const resultJson = {
          phase: "apply",
          planHash,
          legacyPropertyIds: args.plan.legacyPropertyIds,
          counts: {
            rows: args.plan.rows.length,
            properties: args.plan.propertyDefinitions.length,
          },
          orderedIds,
          written: args.plan.rows.length,
          verified: false,
          bodyRevisionDigest: snapshotBodyRevisionDigest(current),
          plan: args.plan,
        };
        const claimed = await tx
          .update(schema.contentDatabaseMigrationReceipts)
          .set({
            state: "applied",
            postDigest,
            rollbackJson: JSON.stringify(rollback),
            resultJson: JSON.stringify(resultJson),
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.contentDatabaseMigrationReceipts.id, receiptId),
              eq(schema.contentDatabaseMigrationReceipts.state, "applying"),
            ),
          )
          .returning({ id: schema.contentDatabaseMigrationReceipts.id });
        if (claimed.length !== 1)
          throw new Error("Migration receipt claim was lost.");
        mutated = true;
        return {
          phase: "apply",
          planHash,
          legacyPropertyIds: args.plan.legacyPropertyIds,
          counts: resultJson.counts,
          orderedIds,
          written: args.plan.rows.length,
          verified: false,
          receiptId,
          state: "applied",
          preDigest,
          postDigest,
          replayed: false,
        };
      }
      const [receipt] = await tx
        .select()
        .from(schema.contentDatabaseMigrationReceipts)
        .where(
          and(
            eq(
              schema.contentDatabaseMigrationReceipts.databaseId,
              args.databaseId,
            ),
            eq(
              schema.contentDatabaseMigrationReceipts.idempotencyKey,
              args.idempotencyKey,
            ),
          ),
        );
      if (!receipt) throw new Error("Migration receipt not found.");
      const storedResult = parseJson(receipt.resultJson);
      if (args.phase === "verify" && receipt.state === "verified") {
        if (receipt.postDigest !== args.expectedPostDigest)
          throw new Error(
            "Expected post-migration digest does not match receipt.",
          );
        if (
          !migrationStateMatches(
            await snapshotMigration(tx, args.databaseId),
            receipt,
          )
        )
          throw new Error("Migration has drifted; verification is refused.");
        return receiptResult(receipt, true);
      }
      if (
        (args.phase === "rollback" && receipt.state === "rolled_back") ||
        (args.phase === "finalize" && receipt.state === "finalized")
      ) {
        if (
          storedResult.transitionExpectedPostDigest !== args.expectedPostDigest
        )
          throw new Error(
            "Expected post-migration digest does not match receipt.",
          );
        if (
          !migrationStateMatches(
            await snapshotMigration(tx, args.databaseId),
            receipt,
          )
        )
          throw new Error(
            "Terminal migration result has drifted; replay is refused.",
          );
        return receiptResult(receipt, true);
      }
      if (args.phase === "verify") {
        if (receipt.state !== "applied" && receipt.state !== "verified")
          throw new Error(`Migration receipt is already ${receipt.state}.`);
        if (receipt.postDigest !== args.expectedPostDigest)
          throw new Error(
            "Expected post-migration digest does not match receipt.",
          );
        const current = await snapshotMigration(tx, args.databaseId);
        if (!migrationStateMatches(current, receipt))
          throw new Error("Migration has drifted; verification is refused.");
        const plan = parseJson(receipt.resultJson).plan;
        if (!plan)
          throw new Error("Migration receipt lacks its verification plan.");
        const newDefinitions = new Map(
          plan.propertyDefinitions.map((definition: any) => [
            definition.id,
            definition,
          ]),
        );
        if (
          current.definitions.filter((definition: any) =>
            newDefinitions.has(definition.id),
          ).length !== plan.propertyDefinitions.length
        )
          throw new Error(
            "Migration verification found a property definition count mismatch.",
          );
        for (const definition of plan.propertyDefinitions) {
          const actual = current.definitions.find(
            (candidate: any) => candidate.id === definition.id,
          );
          const optionsJson = JSON.stringify(
            definition.type === "multi_select"
              ? { options: definition.options }
              : {},
          );
          if (
            !actual ||
            actual.name !== definition.name.trim() ||
            actual.type !== definition.type ||
            actual.visibility !== definition.visibility ||
            actual.optionsJson !== optionsJson
          )
            throw new Error(
              "Migration verification found a property definition mismatch.",
            );
        }
        for (const row of plan.rows) {
          const persisted = current.rows.find(
            (candidate: any) =>
              candidate.item.id === row.itemId &&
              candidate.document.id === row.documentId,
          );
          if (!persisted || persisted.document.content !== row.content)
            throw new Error(
              "Migration verification found a row body mismatch.",
            );
          for (const value of row.propertyValues) {
            const actual = current.values.find(
              (candidate: any) =>
                candidate.documentId === row.documentId &&
                candidate.propertyId === value.propertyId,
            )?.valueJson;
            if (
              actual !==
              serializeMigrationValue(
                newDefinitions.get(value.propertyId) as any,
                value.value,
              )
            )
              throw new Error(
                "Migration verification found a new property mismatch.",
              );
          }
          for (const protectedValue of row.protectedPropertyValues) {
            const actual =
              current.values.find(
                (candidate: any) =>
                  candidate.documentId === row.documentId &&
                  candidate.propertyId === protectedValue.propertyId,
              )?.valueJson ?? "null";
            if (actual !== protectedValue.valueJson)
              throw new Error(
                "Migration verification found a protected property mismatch.",
              );
          }
        }
        const now = new Date().toISOString();
        const resultJson = {
          ...parseJson(receipt.resultJson),
          phase: "verify",
          verified: true,
        };
        const transitioned = await tx
          .update(schema.contentDatabaseMigrationReceipts)
          .set({
            state: "verified",
            resultJson: JSON.stringify(resultJson),
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.contentDatabaseMigrationReceipts.id, receipt.id),
              eq(schema.contentDatabaseMigrationReceipts.state, "applied"),
            ),
          )
          .returning({ id: schema.contentDatabaseMigrationReceipts.id });
        if (transitioned.length !== 1)
          throw new Error("Migration receipt state changed during verify.");
        mutated = true;
        return {
          receiptId: receipt.id,
          state: "verified",
          preDigest: receipt.preDigest,
          postDigest: receipt.postDigest,
          replayed: false,
          verified: true,
        };
      }
      if (args.phase === "finalize" && receipt.state !== "verified")
        throw new Error(
          "Migration receipt must be verified before finalization.",
        );
      if (
        args.phase === "rollback" &&
        receipt.state !== "applied" &&
        receipt.state !== "verified"
      )
        throw new Error(`Migration receipt is already ${receipt.state}.`);
      if (receipt.postDigest !== args.expectedPostDigest)
        throw new Error(
          "Expected post-migration digest does not match receipt.",
        );
      if (args.phase === "rollback" && flushUnderDurableLock) {
        await flushMigrationDocuments(
          parseJson(receipt.rollbackJson).versions ?? [],
        );
      }
      const current = await snapshotMigration(tx, args.databaseId);
      if (!migrationStateMatches(current, receipt))
        throw new Error("Migration has drifted; guarded operation is refused.");
      const rollback = parseJson(receipt.rollbackJson);
      const now = new Date().toISOString();
      if (args.phase === "rollback") {
        const priors: Array<{
          documentId: string;
          versionId: string;
          appliedUpdatedAt: string;
        }> = rollback.versions ?? [];
        const versions = new Map<
          string,
          typeof schema.documentVersions.$inferSelect
        >();
        for (const prior of priors) {
          const [version] = await tx
            .select()
            .from(schema.documentVersions)
            .where(eq(schema.documentVersions.id, prior.versionId));
          if (!version) throw new Error("Rollback snapshot is missing.");
          versions.set(prior.versionId, version);
        }
        const legacy = await lockLegacyBodyWrites(
          tx,
          priors.map((prior) => prior.documentId),
          {
            operation: "migrate-content-database-rows",
            content: new Map(
              priors.map((prior) => [
                prior.documentId,
                versions.get(prior.versionId)!.content,
              ]),
            ),
          },
        );
        // Under the row locks, which a person's switch has to wait for.
        await assertAgentsMayEditPagesText(
          tx as unknown as ReturnType<typeof getDb>,
          priors.map((prior) => prior.documentId),
          ctx,
        );
        await assertLocalFolderAllowsPagesEdit(
          tx as unknown as ReturnType<typeof getDb>,
          priors.map((prior) => prior.documentId),
        );
        for (const prior of priors) {
          const version = versions.get(prior.versionId)!;
          const [applied] = await tx
            .select({ content: schema.documents.content })
            .from(schema.documents)
            .where(eq(schema.documents.id, prior.documentId));
          const restoredRows = await tx
            .update(schema.documents)
            .set({
              title: version.title,
              content: version.content,
              bodyRevision: legacy.bodyRevision(version.content),
              updatedAt: now,
            })
            .where(
              and(
                eq(schema.documents.id, prior.documentId),
                eq(schema.documents.updatedAt, prior.appliedUpdatedAt),
              ),
            )
            .returning({ id: schema.documents.id });
          if (restoredRows.length !== 1)
            throw new Error(
              `Rollback row ${prior.documentId} changed concurrently.`,
            );
          await syncAnalyticsChartCitations(
            tx as unknown as ReturnType<typeof getDb>,
            {
              documentId: prior.documentId,
              before: applied.content,
              after: version.content,
            },
          );
          await syncPageLinks(tx as unknown as ReturnType<typeof getDb>, {
            documentId: prior.documentId,
            after: version.content,
          });
        }
        const ids = rollback.createdPropertyIds ?? [];
        if (ids.length) {
          await tx
            .delete(schema.documentPropertyValues)
            .where(inArray(schema.documentPropertyValues.propertyId, ids));
          // After the values: deleting them records a tombstone for each one.
          await tx
            .delete(schema.documentPropertyValueTombstones)
            .where(
              inArray(schema.documentPropertyValueTombstones.propertyId, ids),
            );
          await tx
            .delete(schema.documentPropertyDefinitions)
            .where(inArray(schema.documentPropertyDefinitions.id, ids));
        }
        await tx
          .update(schema.contentDatabases)
          .set({ updatedAt: now })
          .where(eq(schema.contentDatabases.id, args.databaseId));
        const restored = await snapshotMigration(tx, args.databaseId);
        const postDigest = snapshotDigest(restored);
        if (postDigest !== receipt.preDigest)
          throw new Error("Rollback verification failed.");
        const resultJson = {
          phase: "rollback",
          transitionExpectedPostDigest: receipt.postDigest,
          bodyRevisionDigest: snapshotBodyRevisionDigest(restored),
          counts: {
            rows: (rollback.versions ?? []).length,
            properties: ids.length,
          },
          verified: true,
        };
        const transitioned = await tx
          .update(schema.contentDatabaseMigrationReceipts)
          .set({
            state: "rolled_back",
            postDigest,
            resultJson: JSON.stringify(resultJson),
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.contentDatabaseMigrationReceipts.id, receipt.id),
              inArray(schema.contentDatabaseMigrationReceipts.state, [
                "applied",
                "verified",
              ]),
            ),
          )
          .returning({ id: schema.contentDatabaseMigrationReceipts.id });
        if (transitioned.length !== 1)
          throw new Error("Migration receipt state changed during rollback.");
        mutated = true;
        return {
          receiptId: receipt.id,
          state: "rolled_back",
          preDigest: receipt.preDigest,
          postDigest,
          counts: {
            rows: (rollback.versions ?? []).length,
            properties: ids.length,
          },
          replayed: false,
          verified: true,
        };
      }
      const planResult = parseJson(receipt.resultJson);
      const legacyIds: string[] = planResult.legacyPropertyIds ?? [];
      const legacy = current.definitions.filter((definition: any) =>
        legacyIds.includes(definition.id),
      );
      if (
        legacy.length !== legacyIds.length ||
        legacy.some(
          (definition: any) =>
            definition.systemRole || definition.type === "blocks",
        )
      )
        throw new Error("Legacy property is missing or unsafe to finalize.");
      // A rule set since the plan was checked still holds its columns.
      const ruleDefinitions = current.definitions.map(toColumnRuleDefinition);
      for (const propertyId of legacyIds)
        assertNoColumnRuleOn(ruleDefinitions, propertyId, "delete");
      if (legacyIds.length) {
        await tx
          .delete(schema.documentPropertyValues)
          .where(inArray(schema.documentPropertyValues.propertyId, legacyIds));
        // After the values: deleting them records a tombstone for each one.
        await tx
          .delete(schema.documentPropertyValueTombstones)
          .where(
            inArray(
              schema.documentPropertyValueTombstones.propertyId,
              legacyIds,
            ),
          );
        await tx
          .delete(schema.documentPropertyDefinitions)
          .where(inArray(schema.documentPropertyDefinitions.id, legacyIds));
      }
      await touchContentDatabase(
        tx as unknown as ReturnType<typeof getDb>,
        args.databaseId,
        now,
      );
      const finalized = await snapshotMigration(tx, args.databaseId);
      if (
        finalized.definitions.some((definition: any) =>
          legacyIds.includes(definition.id),
        ) ||
        finalized.values.some((value: any) =>
          legacyIds.includes(value.propertyId),
        )
      )
        throw new Error("Legacy property finalization verification failed.");
      const postDigest = snapshotDigest(finalized);
      const resultJson = {
        phase: "finalize",
        transitionExpectedPostDigest: receipt.postDigest,
        bodyRevisionDigest: snapshotBodyRevisionDigest(finalized),
        counts: { rows: 0, properties: legacyIds.length },
        verified: true,
      };
      const transitioned = await tx
        .update(schema.contentDatabaseMigrationReceipts)
        .set({
          state: "finalized",
          postDigest,
          resultJson: JSON.stringify(resultJson),
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.contentDatabaseMigrationReceipts.id, receipt.id),
            eq(schema.contentDatabaseMigrationReceipts.state, "verified"),
          ),
        )
        .returning({ id: schema.contentDatabaseMigrationReceipts.id });
      if (transitioned.length !== 1)
        throw new Error("Migration receipt state changed during finalize.");
      mutated = true;
      return {
        receiptId: receipt.id,
        state: "finalized",
        preDigest: receipt.preDigest,
        postDigest,
        counts: { rows: 0, properties: legacyIds.length },
        replayed: false,
        verified: true,
      };
    });
    if (mutated)
      await writeAppState("refresh-signal", { ts: Date.now() }).catch(() => {
        // The receipt is already committed; polling reconciles this optional
        // UI hint when a concurrent Postgres writer briefly holds the database.
      });
    return result;
  });
}

export const migrationAudit = {
  recordInputs: false,
  target: (args: MigrationInput) => ({
    type: "content-database",
    id:
      args.phase === "apply" || args.phase === "validate"
        ? args.plan.databaseId
        : args.databaseId,
    visibility: "private" as const,
  }),
};

export default defineAction({
  description:
    "Validate, apply, or verify an atomic Content collection row migration. Rollback and legacy-property finalization use manage-content-database-migration and require approval.",
  mcpTool: true,
  mcpApp: { structuredContent: true },
  schema: safeOperationalSchema,
  audit: migrationAudit,
  // Only apply writes rows; validate and verify read them.
  changeResource: (input) =>
    input.phase === "apply"
      ? documentChangeResource(input.plan.databaseDocumentId)
      : null,
  run: (args, ctx) => runMigration(args as MigrationInput, ctx),
});
