import { randomUUID } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { getUserLabEnabled } from "@agent-native/core/labs/server";
import {
  getRequestOrgId,
  isAgentChatAiSetupReady,
  recordChange,
  runWithRequestContext,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import {
  accessFilter,
  assertAccess,
  ForbiddenError,
} from "@agent-native/core/sharing";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import {
  CONTENT_WEBHOOK_MAX_ATTEMPTS,
  CONTENT_WEBHOOK_RETRY_DELAYS_MS,
  withOwnContentWebhookDelivery,
} from "../../actions/_content-webhooks.js";
import {
  getDatabaseMutationContract,
  loadContext,
  revisionPropertyIds,
  rowSnapshot,
  strictValue,
  updateDatabaseRow,
} from "../../actions/_database-row-mutation.js";
import { getDatabaseById } from "../../actions/_property-utils.js";
import {
  CONTENT_RULE_DAILY_FILL_LIMIT,
  CONTENT_RULE_FILL_CONCURRENCY,
  CONTENT_RULE_FILL_WINDOW_MS,
  CONTENT_RULE_MAX_PER_COLLECTION,
  CONTENT_RULE_RUNS_LIMIT,
  contentRuleActionSchema,
  contentRuleChoiceMatches,
  contentRuleConditionSchema,
  contentRuleTriggerSchema,
  isContentRuleChoiceType,
  isContentRuleFillType,
  isContentRuleSetType,
  type ContentRule,
  type ContentRuleAction,
  type ContentRuleCondition,
  type ContentRuleDailyFills,
  type ContentRuleEventType,
  type ContentRuleFilledValue,
  type ContentRulePausedReason,
  type ContentRuleRun,
  type ContentRuleRunStatus,
  type ContentRuleSkipReason,
  type ContentRuleTrigger,
} from "../../shared/content-rules.js";
import { CONTENT_RULES } from "../../shared/labs.js";
import {
  isEmptyPropertyValue,
  parsePropertyOptions,
  parsePropertyValue,
} from "../../shared/properties.js";
import { getDb, schema } from "../db/index.js";
import {
  advanceColumnFill,
  insertRuleColumnFill,
  ruleFillIdForRun,
} from "./column-fill.js";
import {
  ContentRuleRunSuperseded,
  runAsContentRuleWrite,
} from "./content-rule-outbox.js";
import { documentChangeResource } from "./document-change-resource.js";
import { firstRow } from "./first-row.js";

type ContentDatabaseRow = typeof schema.contentDatabases.$inferSelect;
type RuleRow = typeof schema.contentRules.$inferSelect;
type RunRow = typeof schema.contentRuleRuns.$inferSelect;
type DefinitionRow = typeof schema.documentPropertyDefinitions.$inferSelect;
type SetAction = Extract<ContentRuleAction, { kind: "set" }>;
type FillAction = Extract<ContentRuleAction, { kind: "fill-ai" }>;

const LEASE_MS = 60_000;
const CLAIM_BATCH = 20;
const SETTLED_RETENTION_MS = 7 * 24 * 60 * 60_000;
const FAILED_RETENTION_MS = 30 * 24 * 60 * 60_000;
const PURGE_BATCH = 1_000;
const MAX_ERROR_CHARS = 500;
const FILL_PACE_MS = 20_000;
const FILLING_RECONCILE_AFTER_MS = 2 * 60_000;
const FILLING_RECONCILE_BATCH = 50;

function nowIso() {
  return new Date().toISOString();
}

function ruleNotFound(): ActionContractError {
  return new ActionContractError("That rule doesn't exist.", {
    errorCode: "CONTENT_RULE_NOT_FOUND",
    statusCode: 404,
  });
}

function invalidRule(message: string): ActionContractError {
  return new ActionContractError(message, {
    errorCode: "CONTENT_RULE_INVALID",
    statusCode: 400,
  });
}

async function requireAiSetup(): Promise<void> {
  if (await isAgentChatAiSetupReady()) return;
  throw new ActionContractError(
    "Set up AI before saving a rule that fills a column with AI.",
    { errorCode: "AI_SETUP_REQUIRED", statusCode: 403 },
  );
}

function currentUserEmail(): string {
  const email = getRequestUserEmail();
  if (!email) {
    throw new ActionContractError("Sign in to change rules.", {
      errorCode: "AUTH_REQUIRED",
      statusCode: 401,
    });
  }
  return email;
}

function parseJson<T>(
  json: string | null,
  parse: (value: unknown) => { success: boolean; data?: T },
): T | null {
  if (json === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(json);
    // coercion-ok: stored rule JSON that won't parse reads as an unreadable rule, which every caller skips or refuses by name
  } catch {
    return null;
  }
  const parsed = parse(value);
  return parsed.success ? (parsed.data ?? null) : null;
}

interface ParsedRule {
  row: RuleRow;
  trigger: ContentRuleTrigger;
  condition: ContentRuleCondition | null;
  action: ContentRuleAction;
}

function parseRule(row: RuleRow): ParsedRule | null {
  const trigger = parseJson(row.triggerJson, (value) =>
    contentRuleTriggerSchema.safeParse(value),
  );
  const action = parseJson(row.actionJson, (value) =>
    contentRuleActionSchema.safeParse(value),
  );
  const condition = parseJson(row.conditionJson, (value) =>
    contentRuleConditionSchema.safeParse(value),
  );
  if (!trigger || !action) return null;
  if (row.conditionJson !== null && !condition) return null;
  return { row, trigger, condition, action };
}

function serializeContentRule(
  parsed: ParsedRule,
  dailyFills: ContentRuleDailyFills | null = null,
): ContentRule {
  return {
    id: parsed.row.id,
    databaseId: parsed.row.databaseId,
    databaseDocumentId: parsed.row.databaseDocumentId,
    enabled: parsed.row.enabled,
    version: parsed.row.version,
    trigger: parsed.trigger,
    condition: parsed.condition,
    action: parsed.action,
    pausedReason: (parsed.row.pausedReason ??
      null) as ContentRulePausedReason | null,
    dailyFills,
    createdBy: parsed.row.createdBy,
    createdAt: parsed.row.createdAt,
    updatedAt: parsed.row.updatedAt,
  };
}

function mutationTarget(database: ContentDatabaseRow) {
  return {
    authorityScope: database.orgId
      ? { kind: "organization" as const, id: database.orgId }
      : { kind: "personal" as const, id: database.ownerEmail },
    spaceId: database.spaceId ?? "",
    databaseId: database.id,
    databaseDocumentId: database.documentId,
  };
}

async function canEditDocument(documentId: string): Promise<boolean> {
  try {
    await assertAccess("document", documentId, "editor");
    return true;
  } catch (error) {
    if (error instanceof ForbiddenError) return false;
    throw error;
  }
}

async function loadCollection(databaseId: string, role: "viewer" | "editor") {
  const database = await getDatabaseById(databaseId);
  if (!database) {
    throw new ActionContractError("Content collection not found.", {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  await assertAccess("document", database.documentId, role);
  return database;
}

async function loadDefinitions(databaseId: string): Promise<DefinitionRow[]> {
  return getDb()
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
}

function choiceIsValid(definition: DefinitionRow, choice: string): boolean {
  if (definition.type === "checkbox") {
    return choice === "true" || choice === "false";
  }
  const options = parsePropertyOptions(definition.optionsJson).options ?? [];
  return options.some((option) => option.id === choice);
}

function requireChoiceColumn(
  definitions: DefinitionRow[],
  propertyId: string,
  choices: readonly string[],
  what: string,
): void {
  const definition = definitions.find((entry) => entry.id === propertyId);
  if (!definition) throw invalidRule(`The ${what} column doesn't exist.`);
  if (!isContentRuleChoiceType(definition.type)) {
    throw invalidRule(
      `The ${what} column must be a status, select or checkbox column.`,
    );
  }
  const unknown = choices.filter(
    (choice) => !choiceIsValid(definition, choice),
  );
  if (unknown.length) {
    throw invalidRule(
      `The ${what} column has no option ${unknown.map((choice) => `"${choice}"`).join(", ")}.`,
    );
  }
}

async function validateRule(
  database: ContentDatabaseRow,
  rule: {
    trigger: ContentRuleTrigger;
    condition: ContentRuleCondition | null;
    action: ContentRuleAction;
  },
): Promise<void> {
  const source = firstRow(
    await getDb()
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.databaseId, database.id))
      .limit(1),
  );
  if (source) {
    throw invalidRule(
      "Rules don't run on a collection synced from another source yet.",
    );
  }
  const definitions = await loadDefinitions(database.id);
  const trigger = rule.trigger;
  if (trigger.kind === "property.changed") {
    const watched = definitions.find(
      (entry) => entry.id === trigger.propertyId,
    );
    if (!watched) throw invalidRule("The column to watch doesn't exist.");
    if (trigger.to?.length) {
      requireChoiceColumn(
        definitions,
        trigger.propertyId,
        trigger.to,
        "watched",
      );
    }
  }
  if (rule.condition) {
    requireChoiceColumn(
      definitions,
      rule.condition.propertyId,
      rule.condition.anyOf,
      "condition",
    );
  }
  const action = rule.action;
  const target = definitions.find((entry) => entry.id === action.propertyId);
  if (!target) {
    throw invalidRule(
      action.kind === "fill-ai"
        ? "The column to fill doesn't exist."
        : "The column to set doesn't exist.",
    );
  }
  const contract = await getDatabaseMutationContract(mutationTarget(database));
  const writable = contract.properties.find(
    (property) => property.id === target.id,
  )?.writable;
  if (action.kind === "fill-ai") {
    if (!writable || target.systemRole || !isContentRuleFillType(target.type)) {
      throw invalidRule(
        `Fill with AI fills text, number, URL, select and multi-select columns, so a rule can't fill the "${target.name}" column.`,
      );
    }
    return;
  }
  if (!writable || !isContentRuleSetType(target.type)) {
    throw invalidRule(`A rule can't set the "${target.name}" column.`);
  }
  const value = action.value;
  if (value.kind === "today" && target.type !== "date") {
    throw invalidRule("Only a date column can be set to today.");
  }
  if (value.kind === "actor" && target.type !== "person") {
    throw invalidRule(
      "Only a person column can be set to the person who made the change.",
    );
  }
  if (value.kind === "fixed") await strictValue(target, value.value);
}

async function loadRuleRow(ruleId: string): Promise<RuleRow | null> {
  return (
    firstRow(
      await getDb()
        .select()
        .from(schema.contentRules)
        .where(eq(schema.contentRules.id, ruleId)),
    ) ?? null
  );
}

function requireParsed(row: RuleRow): ParsedRule {
  const parsed = parseRule(row);
  // guard:allow-bare-error — invariant: only the rule actions write these columns, from validated input
  if (!parsed) throw new Error("A stored rule could not be read.");
  return parsed;
}

export async function listContentRules(databaseId: string) {
  const database = await loadCollection(databaseId, "viewer");
  const rows = await getDb()
    .select()
    .from(schema.contentRules)
    .where(eq(schema.contentRules.databaseId, database.id))
    .orderBy(asc(schema.contentRules.createdAt), asc(schema.contentRules.id));
  const result: ContentRule[] = [];
  for (const row of rows) {
    const parsed = parseRule(row);
    if (!parsed) continue;
    result.push(
      serializeContentRule(
        parsed,
        parsed.action.kind === "fill-ai" ? await ruleDailyFills(row.id) : null,
      ),
    );
  }
  return result;
}

async function ruleDailyFills(
  ruleId: string,
  db: ReturnType<typeof getDb> = getDb(),
): Promise<ContentRuleDailyFills> {
  const fills = schema.contentColumnFills;
  const recent = await db
    .select({ createdAt: fills.createdAt })
    .from(fills)
    .where(
      and(
        eq(fills.ruleId, ruleId),
        gt(
          fills.createdAt,
          new Date(Date.now() - CONTENT_RULE_FILL_WINDOW_MS).toISOString(),
        ),
      ),
    )
    .orderBy(desc(fills.createdAt))
    .limit(CONTENT_RULE_DAILY_FILL_LIMIT);
  const oldest =
    recent.length >= CONTENT_RULE_DAILY_FILL_LIMIT
      ? recent[recent.length - 1]
      : undefined;
  return {
    used: recent.length,
    limit: CONTENT_RULE_DAILY_FILL_LIMIT,
    resumesAt: oldest
      ? new Date(
          Date.parse(oldest.createdAt) + CONTENT_RULE_FILL_WINDOW_MS,
        ).toISOString()
      : null,
  };
}

export async function createContentRule(input: {
  databaseId: string;
  trigger: ContentRuleTrigger;
  condition?: ContentRuleCondition | null | undefined;
  action: ContentRuleAction;
  enabled?: boolean | undefined;
}): Promise<ContentRule> {
  const email = currentUserEmail();
  const database = await loadCollection(input.databaseId, "editor");
  const rule = {
    trigger: input.trigger,
    condition: input.condition ?? null,
    action: input.action,
  };
  await validateRule(database, rule);
  if (rule.action.kind === "fill-ai" && (input.enabled ?? true)) {
    await requireAiSetup();
  }
  const counted = firstRow(
    await getDb()
      .select({ count: sql<number>`count(*)` })
      .from(schema.contentRules)
      .where(eq(schema.contentRules.databaseId, database.id)),
  );
  if (Number(counted?.count ?? 0) >= CONTENT_RULE_MAX_PER_COLLECTION) {
    throw new ActionContractError(
      `A collection can have up to ${CONTENT_RULE_MAX_PER_COLLECTION} rules.`,
      { errorCode: "CONTENT_RULE_LIMIT", statusCode: 409 },
    );
  }
  const now = nowIso();
  const orgId = getRequestOrgId() ?? null;
  const row: RuleRow = {
    id: `rule_${randomUUID().replace(/-/g, "")}`,
    ownerEmail: email,
    orgId,
    databaseId: database.id,
    databaseDocumentId: database.documentId,
    enabled: input.enabled ?? true,
    version: 1,
    triggerJson: JSON.stringify(rule.trigger),
    conditionJson: rule.condition ? JSON.stringify(rule.condition) : null,
    actionJson: JSON.stringify(rule.action),
    pausedReason: null,
    createdBy: email,
    createdAt: now,
    updatedAt: now,
  };
  await getDb().insert(schema.contentRules).values(row);
  const parsed = requireParsed(row);
  return serializeContentRule(
    parsed,
    parsed.action.kind === "fill-ai" ? await ruleDailyFills(row.id) : null,
  );
}

export async function updateContentRule(input: {
  ruleId: string;
  expectedVersion?: number | undefined;
  enabled?: boolean | undefined;
  trigger?: ContentRuleTrigger | undefined;
  condition?: ContentRuleCondition | null | undefined;
  action?: ContentRuleAction | undefined;
}): Promise<ContentRule> {
  const email = currentUserEmail();
  const existing = await loadRuleRow(input.ruleId);
  if (!existing) throw ruleNotFound();
  const database = await loadCollection(existing.databaseId, "editor");
  const current = requireParsed(existing);
  if (
    input.expectedVersion !== undefined &&
    input.expectedVersion !== existing.version
  ) {
    throw new ActionContractError(
      "This rule changed since you read it. Read it again and retry.",
      {
        errorCode: "CONTENT_RULE_VERSION_CONFLICT",
        statusCode: 409,
        details: { currentVersion: existing.version },
      },
    );
  }
  const next = {
    trigger: input.trigger ?? current.trigger,
    condition:
      input.condition === undefined ? current.condition : input.condition,
    action: input.action ?? current.action,
  };
  const definitionChanged =
    input.trigger !== undefined ||
    input.condition !== undefined ||
    input.action !== undefined;
  if (definitionChanged) await validateRule(database, next);
  if (next.action.kind === "fill-ai" && (input.enabled ?? existing.enabled)) {
    await requireAiSetup();
  }
  const now = nowIso();
  const row = firstRow(
    await getDb()
      .update(schema.contentRules)
      .set({
        ownerEmail: email,
        orgId: getRequestOrgId() ?? null,
        enabled: input.enabled ?? existing.enabled,
        version: sql`${schema.contentRules.version} + 1`,
        triggerJson: JSON.stringify(next.trigger),
        conditionJson: next.condition ? JSON.stringify(next.condition) : null,
        actionJson: JSON.stringify(next.action),
        pausedReason: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.contentRules.id, existing.id),
          eq(schema.contentRules.version, existing.version),
        ),
      )
      .returning(),
  );
  if (!row) {
    throw new ActionContractError(
      "This rule changed while you were saving it. Read it again and retry.",
      { errorCode: "CONTENT_RULE_VERSION_CONFLICT", statusCode: 409 },
    );
  }
  const parsed = requireParsed(row);
  return serializeContentRule(
    parsed,
    parsed.action.kind === "fill-ai" ? await ruleDailyFills(row.id) : null,
  );
}

export async function deleteContentRule(ruleId: string): Promise<void> {
  const existing = await loadRuleRow(ruleId);
  if (!existing) throw ruleNotFound();
  await loadCollection(existing.databaseId, "editor");
  await getDb().transaction(async (tx) => {
    await tx
      .delete(schema.contentRules)
      .where(eq(schema.contentRules.id, existing.id));
    await tx
      .delete(schema.contentRuleRuns)
      .where(eq(schema.contentRuleRuns.ruleId, existing.id));
  });
}

function runValue(run: RunRow): ContentRuleFilledValue | null {
  if (!run.resultJson) return null;
  let value: unknown;
  try {
    value = JSON.parse(run.resultJson);
    // coercion-ok: a value this module wrote that won't parse shows as no value; the run's status still says what happened
  } catch {
    return null;
  }
  if (typeof value === "string" || typeof value === "number") return value;
  if (
    Array.isArray(value) &&
    value.every((entry) => typeof entry === "string")
  ) {
    return value;
  }
  return null;
}

function serializeRun(run: RunRow, rowTitle: string | null): ContentRuleRun {
  return {
    id: run.id,
    ruleId: run.ruleId,
    ruleVersion: run.ruleVersion,
    documentId: run.documentId,
    rowTitle,
    eventType: run.eventType as ContentRuleEventType,
    actorEmail: run.actorEmail,
    actorKind: run.actorKind === "agent" ? "agent" : "human",
    status: run.status as ContentRuleRunStatus,
    reason: (run.reason ?? null) as ContentRuleSkipReason | null,
    error: run.lastError,
    value: runValue(run),
    repeat: run.repeat,
    attempts: run.attempts,
    nextAttemptAt: run.status === "pending" ? run.nextAttemptAt : null,
    createdAt: run.createdAt,
    settledAt: run.settledAt,
  };
}

export async function listContentRuleRuns(input: {
  databaseId: string;
  ruleId?: string | undefined;
  limit?: number | undefined;
}): Promise<ContentRuleRun[]> {
  const database = await loadCollection(input.databaseId, "editor");
  const runs = await getDb()
    .select()
    .from(schema.contentRuleRuns)
    .where(
      and(
        eq(schema.contentRuleRuns.databaseId, database.id),
        input.ruleId
          ? eq(schema.contentRuleRuns.ruleId, input.ruleId)
          : undefined,
      ),
    )
    .orderBy(
      desc(schema.contentRuleRuns.createdAt),
      desc(schema.contentRuleRuns.id),
    )
    .limit(
      Math.min(input.limit ?? CONTENT_RULE_RUNS_LIMIT, CONTENT_RULE_RUNS_LIMIT),
    );
  const documentIds = [...new Set(runs.map((run) => run.documentId))];
  const pages = documentIds.length
    ? await getDb()
        .select({ id: schema.documents.id, title: schema.documents.title })
        .from(schema.documents)
        .where(
          and(
            inArray(schema.documents.id, documentIds),
            accessFilter(schema.documents, schema.documentShares),
          ),
        )
    : [];
  const titles = new Map(pages.map((page) => [page.id, page.title]));
  return runs
    .filter((run) => titles.has(run.documentId))
    .map((run) => serializeRun(run, titles.get(run.documentId) ?? null));
}

type RunOutcome =
  | { status: "done"; repeat: boolean }
  | { status: "skipped"; reason: ContentRuleSkipReason }
  | { status: "failed"; error: string }
  | { status: "filling" }
  | { status: "waiting"; until: string; reason: ContentRuleSkipReason | null };

function columnMissing(message: string): ActionContractError {
  return new ActionContractError(message, {
    errorCode: "CONTENT_RULE_COLUMN_MISSING",
    statusCode: 409,
  });
}

function skip(reason: ContentRuleSkipReason): RunOutcome {
  return { status: "skipped", reason };
}

export function contentRuleIdempotencyKey(runId: string): string {
  return `content-rule:${runId}`;
}

function eventDate(run: Pick<RunRow, "createdAt" | "timezone">): string {
  const at = new Date(run.createdAt);
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: run.timezone ?? "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

async function receiptExists(run: RunRow) {
  const receipts = schema.contentDatabaseRowMutationReceipts;
  const receipt = firstRow(
    await getDb()
      .select({ id: receipts.id })
      .from(receipts)
      .where(
        and(
          eq(receipts.databaseId, run.databaseId),
          eq(receipts.idempotencyKey, contentRuleIdempotencyKey(run.id)),
          eq(receipts.documentId, run.documentId),
          eq(receipts.operation, "update"),
        ),
      ),
  );
  return Boolean(receipt);
}

async function pauseRule(rule: RuleRow, reason: ContentRulePausedReason) {
  await getDb()
    .update(schema.contentRules)
    .set({ pausedReason: reason, updatedAt: nowIso() })
    .where(
      and(
        eq(schema.contentRules.id, rule.id),
        eq(schema.contentRules.version, rule.version),
      ),
    );
}

function ruleValue(action: SetAction, run: RunRow): { value: unknown } | null {
  switch (action.value.kind) {
    case "fixed":
      return { value: action.value.value };
    case "today":
      return { value: { start: eventDate(run) } };
    case "actor":
      return run.actorEmail ? { value: [run.actorEmail] } : null;
    case "empty":
      return { value: null };
  }
}

async function applyRule(parsed: ParsedRule, run: RunRow): Promise<RunOutcome> {
  const rule = parsed.row;
  const idempotencyKey = contentRuleIdempotencyKey(run.id);
  if (!(await canEditDocument(rule.databaseDocumentId))) {
    await pauseRule(rule, "owner-lost-access");
    return skip("owner-lost-access");
  }
  const database = await getDatabaseById(run.databaseId);
  if (!database) return skip("row-gone");
  const target = mutationTarget(database);
  const item = firstRow(
    await getDb()
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentDatabaseItems.documentId),
      )
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, database.id),
          eq(schema.contentDatabaseItems.documentId, run.documentId),
          isNull(schema.documents.trashedAt),
        ),
      ),
  );
  if (!item) return skip("row-gone");
  if (!(await canEditDocument(run.documentId))) {
    return skip("owner-lost-access");
  }
  const context = await loadContext(target, "editor");
  const snapshot = await rowSnapshot(
    getDb(),
    database.id,
    item.id,
    run.documentId,
    revisionPropertyIds(context),
  );
  if (!snapshot) return skip("row-gone");
  const condition = parsed.condition;
  if (condition) {
    const checked = context.definitions.find(
      (entry) => entry.id === condition.propertyId,
    );
    if (!checked)
      throw columnMissing("The column this rule checks was deleted.");
    const current = parsePropertyValue(
      snapshot.values.get(condition.propertyId) ?? null,
    );
    if (!contentRuleChoiceMatches(checked.type, current, condition.anyOf)) {
      return skip("condition-false");
    }
  }
  const action = parsed.action;
  const definition = context.definitions.find(
    (entry) => entry.id === action.propertyId,
  );
  if (!definition) {
    throw columnMissing(
      action.kind === "fill-ai"
        ? "The column this rule fills was deleted."
        : "The column this rule sets was deleted.",
    );
  }
  if (action.kind === "fill-ai") {
    const stored = parsePropertyValue(
      snapshot.values.get(definition.id) ?? null,
    );
    if (!isEmptyPropertyValue(stored)) return skip("already-set");
    if (definition.systemRole || !isContentRuleFillType(definition.type)) {
      return {
        status: "failed",
        error: `Fill with AI can't fill the "${definition.name}" column.`,
      };
    }
    if (!(await isAgentChatAiSetupReady())) {
      return {
        status: "failed",
        error: "AI isn't set up for the person who saved this rule.",
      };
    }
    return startRuleFill(parsed, action, run, database);
  }
  const resolved = ruleValue(action, run);
  if (!resolved) return skip("no-actor");
  const normalized = await strictValue(definition, resolved.value);
  const stored = snapshot.values.get(definition.id) ?? "null";
  if (JSON.stringify(normalized) === stored) return skip("already-set");
  const contract = await getDatabaseMutationContract(target);
  const write = {
    kind: "set" as const,
    ruleId: rule.id,
    ruleVersion: rule.version,
    runId: run.id,
    leaseToken: run.leaseToken ?? "",
  };
  await runAsContentRuleWrite(write, () =>
    withOwnContentWebhookDelivery(undefined, () =>
      updateDatabaseRow({
        target: contract.target,
        expectedSchemaRevision: contract.schemaRevision,
        idempotencyKey,
        itemId: item.id,
        documentId: run.documentId,
        expectedRowRevision: snapshot.revision,
        propertyValues: { [definition.id]: resolved.value },
      }),
    ),
  );
  for (const documentId of [target.databaseDocumentId, run.documentId]) {
    recordChange({
      source: "action",
      type: "change",
      key: "update-database-item",
      owner: database.ownerEmail,
      ...documentChangeResource(documentId),
    });
  }
  return { status: "done", repeat: false };
}

async function startRuleFill(
  parsed: ParsedRule,
  action: FillAction,
  run: RunRow,
  database: ContentDatabaseRow,
): Promise<RunOutcome> {
  const rule = parsed.row;
  const fills = schema.contentColumnFills;
  const runs = schema.contentRuleRuns;
  const started = await getDb().transaction(
    async (tx): Promise<RunOutcome | { status: "started"; fillId: string }> => {
      const held = await tx
        .select({ id: schema.contentRules.id })
        .from(schema.contentRules)
        .where(
          and(
            eq(schema.contentRules.id, rule.id),
            eq(schema.contentRules.version, rule.version),
            eq(schema.contentRules.enabled, true),
            isNull(schema.contentRules.pausedReason),
          ),
        )
        .for("update");
      const claimed = await tx
        .select({ id: runs.id })
        .from(runs)
        .where(
          and(
            eq(runs.id, run.id),
            eq(runs.leaseToken, run.leaseToken ?? ""),
            eq(runs.status, "pending"),
          ),
        )
        .for("update");
      if (!held.length || !claimed.length) {
        throw new ContentRuleRunSuperseded();
      }
      const active = firstRow(
        await tx
          .select({ count: sql<number>`count(*)` })
          .from(fills)
          .where(
            and(
              eq(fills.ruleId, rule.id),
              inArray(fills.status, ["running", "stopping"]),
            ),
          ),
      );
      if (Number(active?.count ?? 0) >= CONTENT_RULE_FILL_CONCURRENCY) {
        return {
          status: "waiting",
          until: new Date(Date.now() + FILL_PACE_MS).toISOString(),
          reason: null,
        };
      }
      const daily = await ruleDailyFills(
        rule.id,
        tx as unknown as ReturnType<typeof getDb>,
      );
      if (daily.resumesAt) {
        return {
          status: "waiting",
          until: daily.resumesAt,
          reason: "daily-limit",
        };
      }
      const fillId = await insertRuleColumnFill(
        tx as unknown as ReturnType<typeof getDb>,
        {
          ruleId: rule.id,
          runId: run.id,
          ownerEmail: rule.ownerEmail,
          orgId: rule.orgId,
          databaseId: database.id,
          databaseDocumentId: database.documentId,
          propertyId: action.propertyId,
          instruction: action.instruction,
          documentId: run.documentId,
        },
      );
      await tx
        .update(runs)
        .set({
          status: "filling",
          reason: null,
          lastError: null,
          leaseToken: null,
          leaseExpiresAt: null,
          updatedAt: nowIso(),
        })
        .where(eq(runs.id, run.id));
      return { status: "started", fillId };
    },
  );
  if (started.status !== "started") return started;
  await advanceColumnFill(started.fillId);
  for (const documentId of [database.documentId, run.documentId]) {
    recordChange({
      source: "action",
      type: "change",
      key: "start-column-fill",
      owner: database.ownerEmail,
      ...documentChangeResource(documentId),
    });
  }
  return { status: "filling" };
}

export async function reconcileFillingContentRuleRuns(): Promise<number> {
  const runs = schema.contentRuleRuns;
  const stale = await getDb()
    .select({ id: runs.id })
    .from(runs)
    .where(
      and(
        eq(runs.status, "filling"),
        lt(
          runs.updatedAt,
          new Date(Date.now() - FILLING_RECONCILE_AFTER_MS).toISOString(),
        ),
      ),
    )
    .orderBy(asc(runs.updatedAt))
    .limit(FILLING_RECONCILE_BATCH);
  for (const run of stale) {
    const fillId = await ruleFillIdForRun(run.id);
    if (fillId) {
      await advanceColumnFill(fillId);
      continue;
    }
    const now = nowIso();
    await getDb()
      .update(runs)
      .set({
        status: "failed",
        lastError: "The fill this run started is gone.",
        settledAt: now,
        updatedAt: now,
      })
      .where(and(eq(runs.id, run.id), eq(runs.status, "filling")));
  }
  return stale.length;
}

async function ruleGate(
  run: RunRow,
): Promise<{ skip: ContentRuleSkipReason } | { parsed: ParsedRule }> {
  const row = await loadRuleRow(run.ruleId);
  if (!row) return { skip: "rule-deleted" };
  if (!row.enabled) return { skip: "rule-off" };
  if (row.pausedReason) return { skip: "rule-paused" };
  if (row.version !== run.ruleVersion) return { skip: "rule-changed" };
  const parsed = parseRule(row);
  if (!parsed) return { skip: "rule-changed" };
  const scope = row.orgId ? { orgId: row.orgId } : {};
  if (!(await getUserLabEnabled(row.ownerEmail, CONTENT_RULES.key, scope))) {
    return { skip: "lab-off" };
  }
  return { parsed };
}

async function runOnce(run: RunRow): Promise<RunOutcome> {
  if (await receiptExists(run)) return { status: "done", repeat: true };
  const gate = await ruleGate(run);
  if ("skip" in gate) return skip(gate.skip);
  const { parsed } = gate;
  const row = parsed.row;
  return runWithRequestContext(
    { userEmail: row.ownerEmail, ...(row.orgId ? { orgId: row.orgId } : {}) },
    () => applyRule(parsed, run),
  );
}

function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, MAX_ERROR_CHARS);
}

async function settle(
  run: RunRow,
  values: Partial<typeof schema.contentRuleRuns.$inferInsert>,
) {
  await getDb()
    .update(schema.contentRuleRuns)
    .set({
      ...values,
      leaseToken: null,
      leaseExpiresAt: null,
      updatedAt: nowIso(),
    })
    .where(
      and(
        eq(schema.contentRuleRuns.id, run.id),
        eq(schema.contentRuleRuns.leaseToken, run.leaseToken ?? ""),
      ),
    );
}

export async function executeContentRuleRun(run: RunRow): Promise<void> {
  try {
    const outcome = await runOnce(run);
    const now = nowIso();
    switch (outcome.status) {
      case "filling":
        return;
      case "waiting":
        await settle(run, {
          status: "pending",
          reason: outcome.reason,
          lastError: null,
          attempts: Math.max(run.attempts - 1, 0),
          nextAttemptAt: outcome.until,
        });
        return;
      case "failed":
        await settle(run, {
          status: "failed",
          reason: null,
          lastError: errorText(outcome.error),
          settledAt: now,
        });
        return;
      case "done":
        await settle(run, {
          status: "done",
          reason: null,
          repeat: outcome.repeat,
          lastError: null,
          settledAt: now,
        });
        return;
      case "skipped":
        await settle(run, {
          status: "skipped",
          reason: outcome.reason,
          lastError: null,
          settledAt: now,
        });
        return;
    }
  } catch (error) {
    const gate = await ruleGate(run);
    if ("skip" in gate) {
      await settle(run, {
        status: "skipped",
        reason: gate.skip,
        lastError: null,
        settledAt: nowIso(),
      });
      return;
    }
    if (error instanceof ContentRuleRunSuperseded) return;
    const lastError = errorText(error);
    if (run.attempts >= CONTENT_WEBHOOK_MAX_ATTEMPTS) {
      await settle(run, { status: "failed", lastError, settledAt: nowIso() });
      return;
    }
    const delay =
      CONTENT_WEBHOOK_RETRY_DELAYS_MS[
        Math.min(run.attempts, CONTENT_WEBHOOK_RETRY_DELAYS_MS.length) - 1
      ] ?? CONTENT_WEBHOOK_RETRY_DELAYS_MS[0];
    await settle(run, {
      status: "pending",
      lastError,
      nextAttemptAt: new Date(Date.now() + delay).toISOString(),
    });
  }
}

export async function claimContentRuleRuns(limit = CLAIM_BATCH) {
  const now = nowIso();
  const runs = schema.contentRuleRuns;
  const leaseOpen = or(
    isNull(runs.leaseExpiresAt),
    lt(runs.leaseExpiresAt, now),
  );
  const due = await getDb()
    .select({ id: runs.id })
    .from(runs)
    .where(
      and(eq(runs.status, "pending"), lte(runs.nextAttemptAt, now), leaseOpen),
    )
    .orderBy(asc(runs.createdAt), asc(runs.id))
    .limit(limit);
  if (!due.length) return [];
  const claimed = await getDb()
    .update(runs)
    .set({
      leaseToken: randomUUID(),
      leaseExpiresAt: new Date(Date.now() + LEASE_MS).toISOString(),
      attempts: sql`${runs.attempts} + 1`,
      updatedAt: now,
    })
    .where(
      and(
        inArray(
          runs.id,
          due.map((run) => run.id),
        ),
        eq(runs.status, "pending"),
        lte(runs.nextAttemptAt, now),
        leaseOpen,
      ),
    )
    .returning();
  return claimed.sort(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  );
}

export async function drainContentRuleRuns(context: {
  deadlineAt: number;
  signal?: AbortSignal;
}): Promise<number> {
  let settled = 0;
  while (Date.now() < context.deadlineAt && !context.signal?.aborted) {
    const claimed = await claimContentRuleRuns();
    if (!claimed.length) break;
    for (const [index, run] of claimed.entries()) {
      if (Date.now() >= context.deadlineAt || context.signal?.aborted) {
        await releaseContentRuleRuns(claimed.slice(index));
        break;
      }
      await executeContentRuleRun(run);
      settled += 1;
    }
  }
  return settled;
}

async function releaseContentRuleRuns(unstarted: RunRow[]): Promise<void> {
  const token = unstarted[0]?.leaseToken;
  if (!token) return;
  const runs = schema.contentRuleRuns;
  await getDb()
    .update(runs)
    .set({
      leaseToken: null,
      leaseExpiresAt: null,
      attempts: sql`${runs.attempts} - 1`,
      updatedAt: nowIso(),
    })
    .where(
      and(
        inArray(
          runs.id,
          unstarted.map((run) => run.id),
        ),
        eq(runs.leaseToken, token),
        eq(runs.status, "pending"),
      ),
    );
}

export async function purgeSettledContentRuleRuns(): Promise<number> {
  const runs = schema.contentRuleRuns;
  const settledBefore = new Date(
    Date.now() - SETTLED_RETENTION_MS,
  ).toISOString();
  const failedBefore = new Date(Date.now() - FAILED_RETENTION_MS).toISOString();
  const old = await getDb()
    .select({ id: runs.id })
    .from(runs)
    .where(
      or(
        and(
          inArray(runs.status, ["done", "skipped"]),
          lt(runs.updatedAt, settledBefore),
        ),
        and(eq(runs.status, "failed"), lt(runs.updatedAt, failedBefore)),
      ),
    )
    .limit(PURGE_BATCH);
  if (old.length) {
    await getDb()
      .delete(runs)
      .where(
        inArray(
          runs.id,
          old.map((run) => run.id),
        ),
      );
  }
  const orphaned = await getDb()
    .select({ id: schema.contentRules.id })
    .from(schema.contentRules)
    .where(
      notExists(
        getDb()
          .select({ id: schema.contentDatabases.id })
          .from(schema.contentDatabases)
          .where(
            eq(schema.contentDatabases.id, schema.contentRules.databaseId),
          ),
      ),
    )
    .limit(PURGE_BATCH);
  if (orphaned.length) {
    const ids = orphaned.map((rule) => rule.id);
    await getDb().delete(runs).where(inArray(runs.ruleId, ids));
    await getDb()
      .delete(schema.contentRules)
      .where(inArray(schema.contentRules.id, ids));
  }
  return old.length + orphaned.length;
}

export async function sweepContentRuleRuns(context: {
  deadlineAt: number;
  signal?: AbortSignal;
}): Promise<void> {
  await drainContentRuleRuns(context);
  await reconcileFillingContentRuleRuns();
  await purgeSettledContentRuleRuns();
}

export async function nextContentRuleRunDueAt(): Promise<number | null> {
  const runs = schema.contentRuleRuns;
  const next = firstRow(
    await getDb()
      .select({ nextAttemptAt: runs.nextAttemptAt })
      .from(runs)
      .where(eq(runs.status, "pending"))
      .orderBy(asc(runs.nextAttemptAt))
      .limit(1),
  );
  const filling = firstRow(
    await getDb()
      .select({ updatedAt: runs.updatedAt })
      .from(runs)
      .where(eq(runs.status, "filling"))
      .orderBy(asc(runs.updatedAt))
      .limit(1),
  );
  const due = [
    next ? Date.parse(next.nextAttemptAt) : null,
    filling ? Date.parse(filling.updatedAt) + FILLING_RECONCILE_AFTER_MS : null,
  ].filter((at): at is number => at !== null);
  return due.length ? Math.max(Math.min(...due), Date.now()) : null;
}
