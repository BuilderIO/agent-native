import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import { platformWaitUntil } from "@agent-native/core/server";
import {
  getRequestDateTimezone,
  getRequestRunContext,
} from "@agent-native/core/server/request-context";
import { and, eq, isNull } from "drizzle-orm";

import {
  currentContentChangeActor,
  type ContentChangeActor,
  type PropertyChangeForWebhooks,
} from "../../actions/_content-webhooks.js";
import {
  contentRuleChoiceMatches,
  contentRuleTriggerSchema,
  type ContentRuleEventType,
  type ContentRuleTrigger,
} from "../../shared/content-rules.js";
import { parsePropertyValue } from "../../shared/properties.js";
import { getDb, schema } from "../db/index.js";

type Db = ReturnType<typeof getDb>;

export type ContentRuleWrite =
  | {
      kind: "set";
      ruleId: string;
      ruleVersion: number;
      runId: string;
      leaseToken: string;
    }
  | { kind: "fill"; runId: string };

const ruleWriteScope = new AsyncLocalStorage<ContentRuleWrite>();

const enqueueScope = new AsyncLocalStorage<{ enqueued: boolean }>();

const RUN_INSERT_CHUNK = 500;

export class ContentRuleRunSuperseded extends Error {
  constructor() {
    super("This rule run is no longer this worker's to make.");
    this.name = "ContentRuleRunSuperseded";
  }
}

export function runAsContentRuleWrite<T>(
  write: ContentRuleWrite,
  run: () => Promise<T>,
): Promise<T> {
  return ruleWriteScope.run(write, run);
}

async function assertRuleRunHeld(db: Db, write: ContentRuleWrite) {
  if (write.kind === "fill") {
    const filling = await db
      .select({ id: schema.contentRuleRuns.id })
      .from(schema.contentRuleRuns)
      .where(
        and(
          eq(schema.contentRuleRuns.id, write.runId),
          eq(schema.contentRuleRuns.status, "filling"),
        ),
      )
      .for("update");
    if (!filling.length) throw new ContentRuleRunSuperseded();
    return;
  }
  const rule = await db
    .select({ id: schema.contentRules.id })
    .from(schema.contentRules)
    .where(
      and(
        eq(schema.contentRules.id, write.ruleId),
        eq(schema.contentRules.version, write.ruleVersion),
        eq(schema.contentRules.enabled, true),
        isNull(schema.contentRules.pausedReason),
      ),
    )
    .for("update");
  const run = await db
    .select({ id: schema.contentRuleRuns.id })
    .from(schema.contentRuleRuns)
    .where(
      and(
        eq(schema.contentRuleRuns.id, write.runId),
        eq(schema.contentRuleRuns.leaseToken, write.leaseToken),
        eq(schema.contentRuleRuns.status, "pending"),
      ),
    )
    .for("update");
  if (!rule.length || !run.length) throw new ContentRuleRunSuperseded();
}

export async function withContentRuleRuns<T>(
  run: () => Promise<T>,
): Promise<T> {
  if (enqueueScope.getStore()) return run();
  const scope = { enqueued: false };
  const result = await enqueueScope.run(scope, run);
  if (scope.enqueued) scheduleContentRuleRuns();
  return result;
}

export function scheduleContentRuleRuns(): void {
  const work = import("./content-rules.js")
    .then(({ drainContentRuleRuns }) =>
      drainContentRuleRuns({ deadlineAt: Date.now() + 30_000 }),
    )
    .catch((error) => {
      console.warn(
        "[content-rules] immediate run failed; the sweep will retry:",
        error instanceof Error ? error.message : String(error),
      );
    });
  const waitUntil = getRequestRunContext()?.waitUntil ?? platformWaitUntil();
  if (waitUntil) waitUntil(work);
}

type RuleRow = typeof schema.contentRules.$inferSelect;

function parseTrigger(rule: RuleRow): ContentRuleTrigger | null {
  let json: unknown;
  try {
    json = JSON.parse(rule.triggerJson);
    // coercion-ok: a trigger that won't parse matches no change, and the run it would have recorded can't be read either
  } catch {
    return null;
  }
  const parsed = contentRuleTriggerSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

async function activeRules(db: Db, databaseId: string) {
  const rules = await db
    .select()
    .from(schema.contentRules)
    .where(
      and(
        eq(schema.contentRules.databaseId, databaseId),
        eq(schema.contentRules.enabled, true),
        isNull(schema.contentRules.pausedReason),
      ),
    );
  if (!rules.length) return [];
  const source = await db
    .select({ id: schema.contentDatabaseSources.id })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.databaseId, databaseId))
    .limit(1);
  if (source.length) return [];
  return rules.flatMap((rule) => {
    const trigger = parseTrigger(rule);
    return trigger ? [{ rule, trigger }] : [];
  });
}

async function insertRuns(
  db: Db,
  runs: Array<{
    rule: RuleRow;
    documentId: string;
    eventType: ContentRuleEventType;
  }>,
  actor: ContentChangeActor,
) {
  if (!runs.length) return 0;
  const now = new Date().toISOString();
  const timezone = getRequestDateTimezone() ?? null;
  const values = runs.map((run) => ({
    id: `rrun_${randomUUID().replace(/-/g, "")}`,
    ruleId: run.rule.id,
    ruleVersion: run.rule.version,
    databaseId: run.rule.databaseId,
    documentId: run.documentId,
    eventType: run.eventType,
    actorEmail: actor.email,
    actorKind: actor.kind,
    timezone,
    status: "pending",
    attempts: 0,
    nextAttemptAt: now,
    createdAt: now,
    updatedAt: now,
  }));
  for (let start = 0; start < values.length; start += RUN_INSERT_CHUNK) {
    await db
      .insert(schema.contentRuleRuns)
      .values(values.slice(start, start + RUN_INSERT_CHUNK));
  }
  const scope = enqueueScope.getStore();
  if (scope) scope.enqueued = true;
  return runs.length;
}

export async function enqueuePropertyChangeRuleRuns(
  tx: Db,
  args: {
    databaseId: string;
    rows: Array<{ documentId: string; changes: PropertyChangeForWebhooks[] }>;
    actor?: ContentChangeActor;
  },
): Promise<number> {
  const write = ruleWriteScope.getStore();
  if (write) {
    await assertRuleRunHeld(tx, write);
    return 0;
  }
  const rows = args.rows
    .map((row) => ({
      documentId: row.documentId,
      changes: row.changes.filter(
        (change) => (change.oldValueJson ?? "null") !== change.newValueJson,
      ),
    }))
    .filter((row) => row.changes.length > 0);
  if (!rows.length) return 0;
  const rules = (await activeRules(tx, args.databaseId)).filter(
    ({ trigger }) => trigger.kind === "property.changed",
  );
  if (!rules.length) return 0;
  const runs = rows.flatMap(({ documentId, changes }) =>
    rules
      .filter(({ trigger }) =>
        changes.some(
          (change) =>
            trigger.kind === "property.changed" &&
            trigger.propertyId === change.definition.id &&
            (!trigger.to ||
              contentRuleChoiceMatches(
                change.definition.type,
                parsePropertyValue(change.newValueJson),
                trigger.to,
              )),
        ),
      )
      .map(({ rule }) => ({
        rule,
        documentId,
        eventType: "property.changed" as const,
      })),
  );
  return insertRuns(tx, runs, args.actor ?? currentContentChangeActor());
}

export async function enqueueRowAddedRuleRuns(
  tx: Db,
  args: {
    databaseId: string;
    documentIds: string[];
    actor?: ContentChangeActor;
  },
): Promise<number> {
  const write = ruleWriteScope.getStore();
  if (write) {
    await assertRuleRunHeld(tx, write);
    return 0;
  }
  if (!args.documentIds.length) return 0;
  const rules = (await activeRules(tx, args.databaseId)).filter(
    ({ trigger }) => trigger.kind === "row.added",
  );
  if (!rules.length) return 0;
  const runs = args.documentIds.flatMap((documentId) =>
    rules.map(({ rule }) => ({
      rule,
      documentId,
      eventType: "row.added" as const,
    })),
  );
  return insertRuns(tx, runs, args.actor ?? currentContentChangeActor());
}
