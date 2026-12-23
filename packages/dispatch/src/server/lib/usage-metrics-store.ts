import { fail } from "@agent-native/core/action";
import {
  detectEngineFromEnv,
  detectEngineFromUserSecrets,
  getAgentEngineEntry,
  isAgentEngineSettingConfigured,
  isStoredEngineUsable,
  readDefaultAgentEngineSetting,
  registerBuiltinEngines,
} from "@agent-native/core/agent/engine";
import { getDbExec } from "@agent-native/core/db";
import { isOrgMember } from "@agent-native/core/org";
import { readOrgMemberRole } from "@agent-native/core/server";
import { ForbiddenError } from "@agent-native/core/sharing";
import {
  builderCreditsFromCostCents,
  deploymentUsageBilling,
  getUsageSummary,
  isSelfScopedUsageRead,
  MIXED_USAGE_BILLING,
  UNKNOWN_USAGE_BILLING,
  usageBillingForEngine,
  usageOrgScope,
  type UsageBillingMode,
} from "@agent-native/core/usage";

import { isDispatchEnvironmentAdmin } from "./admin-config.js";
import {
  listWorkspaceApps,
  type WorkspaceAppSummary,
} from "./app-creation-store.js";
import { currentOrgId, currentOwnerEmail } from "./dispatch-store.js";

const DAY_MS = 86_400_000;

registerBuiltinEngines();

export interface UsageMetricBucket {
  key: string;
  label: string;
  costCents: number;
  calls: number;
  chatCalls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  activeUsers: number;
  lastActiveAt: number | null;
}

export interface UserUsageMetric extends UsageMetricBucket {
  ownerEmail: string;
  chatThreads: number;
  chatMessages: number;
  lastChatAt: number | null;
  topApp: string | null;
  role: string | null;
}

export interface AppAdoptionActionMetric {
  key: string;
  label: string;
  calls: number;
  activeUsers: number;
  lastActiveAt: number | null;
}

export interface AppAccessMetric {
  id: string;
  name: string;
  path: string;
  status: WorkspaceAppSummary["status"];
  statusLabel?: string;
  isDispatch: boolean;
  accessModel: "workspace" | "solo";
  accessLabel: string;
  accessUsers: number;
  ownerEmail: string | null;
  isOwnedByViewer: boolean;
  canViewUsage: boolean;
  usersWithUsage: number;
  dailyActiveUsers: number;
  weeklyActiveUsers: number;
  usageCalls: number;
  chatCalls: number;
  costCents: number;
  lastActiveAt: number | null;
  actionMetrics: AppAdoptionActionMetric[];
}

export interface DailyUsageMetric {
  date: string;
  costCents: number;
  calls: number;
  chatCalls: number;
  activeUsers: number;
  dailyActiveUsers: number;
  weeklyActiveUsers: number | null;
}

export interface MonthlyUserUsageMetric {
  month: string;
  ownerEmail: string;
  costCents: number;
  credits: number | null;
  calls: number;
  chatCalls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

type MonthlyUsageAggregate = Omit<MonthlyUserUsageMetric, "credits"> & {
  builderCredits: number;
  builderEstimatedCostX100: number;
  unclassifiedCalls: number;
  unpricedBuilderCalls: number;
};

export interface WorkspaceAppCreationMetric {
  month: string;
  ownerEmail: string;
  count: number;
  appIds: string[];
}

export interface RecentUsageMetric {
  id: number;
  createdAt: number;
  ownerEmail: string;
  app: string;
  label: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costCents: number;
  prompt: string | null;
  promptSource: "thread" | "thread-preview" | "not-captured" | "unavailable";
  threadId: string | null;
  runId: string | null;
  taskId: string | null;
  sourcePlatform: string | null;
  sourceId: string | null;
}

export type UsageMetricsScope = "me" | "workspace" | "app";

export interface UsageUserOption {
  email: string;
  role: string | null;
}

export interface DispatchUsageMetrics {
  billing: UsageBillingMode;
  viewScope: UsageMetricsScope;
  selectedUserEmail: string | null;
  selectedAppId: string | null;
  availableUsers: UsageUserOption[];
  sinceMs: number;
  sinceDays: number;
  generatedAt: number;
  access: {
    viewerEmail: string;
    orgId: string | null;
    role: string | null;
    scope: "organization" | "solo";
    totalUsers: number;
    canViewWorkspace: boolean;
  };
  totals: {
    costCents: number;
    calls: number;
    chatCalls: number;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
    activeUsers: number;
    chatThreads: number;
    chatMessages: number;
    workspaceApps: number;
  };
  byApp: UsageMetricBucket[];
  byUser: UserUsageMetric[];
  byLabel: UsageMetricBucket[];
  byModel: UsageMetricBucket[];
  daily: DailyUsageMetric[];
  dailyAvailable: boolean;
  monthlyByUser: MonthlyUserUsageMetric[];
  workspaceAppCreationsByUserMonth: WorkspaceAppCreationMetric[];
  appAccess: AppAccessMetric[];
  recent: RecentUsageMetric[];
}

interface MemberRecord {
  email: string;
  role: string | null;
  joinedAt: number | null;
}

interface ChatStats {
  threads: number;
  messages: number;
  lastChatAt: number | null;
}

function numberField(row: Record<string, unknown>, key: string): number {
  return Number(row[key] ?? 0) || 0;
}

function stringField(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : value == null
      ? ""
      : JSON.stringify(value);
}

function nullableNumberField(
  row: Record<string, unknown>,
  key: string,
): number | null {
  const value = row[key];
  if (value == null) return null;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function nullableStringField(
  row: Record<string, unknown>,
  key: string,
): string | null {
  const value = row[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

type ParsedThreadData =
  | { status: "absent"; value: null }
  | { status: "invalid"; value: null }
  | { status: "parsed"; value: Record<string, unknown> };

function parseJson(value: unknown): ParsedThreadData {
  if (typeof value !== "string" || !value.trim()) {
    return { status: "absent", value: null };
  }
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object"
      ? { status: "parsed", value: parsed as Record<string, unknown> }
      : { status: "invalid", value: null };
  } catch {
    return { status: "invalid", value: null };
  }
}

function textFromPromptContent(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!Array.isArray(value)) return "";
  return value
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      const item = part as Record<string, unknown>;
      return item.type === "text" && typeof item.text === "string"
        ? item.text.trim()
        : "";
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function truncatePrompt(value: string, maxLength = 360): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function firstUserPrompt(threadData: unknown): string | null {
  const parsed = parseJson(threadData);
  if (parsed.status !== "parsed") return null;
  const messages = parsed.value.messages;
  if (!Array.isArray(messages)) return null;

  for (const entry of messages) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const message =
      record.message && typeof record.message === "object"
        ? (record.message as Record<string, unknown>)
        : record;
    const role = typeof message.role === "string" ? message.role : "";
    if (role !== "user" && role !== "human") continue;
    const text = textFromPromptContent(message.content);
    if (text) return truncatePrompt(text);
  }
  return null;
}

interface ThreadPromptRow {
  id?: unknown;
  preview?: unknown;
  thread_data?: unknown;
}

async function hydrateRecentPrompts(
  rows: Array<Record<string, unknown>>,
): Promise<RecentUsageMetric[]> {
  const threadIds = [
    ...new Set(
      rows
        .map((row) => nullableStringField(row, "thread_id"))
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const threads = new Map<string, ThreadPromptRow>();
  let threadQueryUnavailable = false;

  if (threadIds.length > 0) {
    try {
      const result = await getDbExec().execute({
        sql: `SELECT id, preview, thread_data FROM chat_threads WHERE id IN (${threadIds.map(() => "?").join(", ")})`,
        args: threadIds,
      });
      for (const row of result.rows as ThreadPromptRow[]) {
        const id = typeof row.id === "string" ? row.id : "";
        if (id) threads.set(id, row);
      }
    } catch {
      threadQueryUnavailable = true;
    }
  }

  return rows.map((row) => {
    const threadId = nullableStringField(row, "thread_id");
    const thread = threadId ? threads.get(threadId) : undefined;
    const prompt = thread ? firstUserPrompt(thread.thread_data) : null;
    const preview =
      typeof thread?.preview === "string" ? thread.preview.trim() : "";
    const promptSource = prompt
      ? "thread"
      : preview
        ? "thread-preview"
        : threadQueryUnavailable && threadId
          ? "unavailable"
          : "not-captured";

    return {
      id: numberField(row, "id"),
      createdAt: numberField(row, "created_at"),
      ownerEmail: stringField(row, "owner_email"),
      app: stringField(row, "app") || "unattributed",
      label: stringField(row, "label") || "chat",
      model: stringField(row, "model") || "unknown",
      inputTokens: numberField(row, "input_tokens"),
      outputTokens: numberField(row, "output_tokens"),
      cacheReadTokens: numberField(row, "cache_read_tokens"),
      cacheWriteTokens: numberField(row, "cache_write_tokens"),
      costCents: numberField(row, "cost_cents_x100") / 100,
      prompt: prompt ?? (preview ? truncatePrompt(preview) : null),
      promptSource,
      threadId,
      runId: nullableStringField(row, "run_id"),
      taskId: nullableStringField(row, "task_id"),
      sourcePlatform: nullableStringField(row, "source_platform"),
      sourceId: nullableStringField(row, "source_id"),
    } satisfies RecentUsageMetric;
  });
}

function labelForKey(value: string): string {
  const trimmed = value.trim();
  return trimmed || "Unattributed";
}

function appUsageKey(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase();
  return raw || "unattributed";
}

function appOwner(app: WorkspaceAppSummary): string | null {
  const owner = app.owner?.trim();
  return owner || null;
}

async function detectUsageEngineName(): Promise<string | null> {
  try {
    const stored = (await readDefaultAgentEngineSetting()) as {
      engine?: string;
    } | null;
    if (isAgentEngineSettingConfigured(stored)) {
      return (stored as { engine: string }).engine;
    }
    if (stored && typeof stored.engine === "string") {
      const entry = getAgentEngineEntry(stored.engine);
      if (entry && isStoredEngineUsable(stored, entry)) {
        return stored.engine;
      }
    }

    const detectedFromUser = await detectEngineFromUserSecrets();
    if (detectedFromUser) return detectedFromUser.name;

    return detectEngineFromEnv()?.name ?? null;
  } catch {
    return null;
  }
}

async function queryRows<T extends Record<string, unknown>>(
  sql: string,
  args: unknown[] = [],
): Promise<T[]> {
  try {
    const result = await getDbExec().execute({ sql, args });
    return result.rows as T[];
  } catch {
    return [];
  }
}

async function initializeUsageMetricsTable(sinceMs: number): Promise<void> {
  try {
    await getUsageSummary({ ownerEmail: "__dispatch_metrics_init__", sinceMs });
  } catch {
    // Metrics should still render an empty state if usage storage is locked,
    // stale, or unavailable; each aggregate read below is already best-effort.
  }
}

async function listOrgMembers(orgId: string | null): Promise<MemberRecord[]> {
  if (!orgId) return [];
  const result = await getDbExec().execute({
    sql: `SELECT email, role, joined_at AS joined_at FROM org_members
          WHERE org_id = ? AND federation_removal_pending_at IS NULL
          ORDER BY joined_at ASC`,
    args: [orgId],
  });
  const rows = result.rows as Record<string, unknown>[];
  return rows
    .map((row) => ({
      email: stringField(row, "email").trim(),
      role: stringField(row, "role") || null,
      joinedAt: nullableNumberField(row, "joined_at"),
    }))
    .filter((member) => member.email);
}

function usageScope(
  sinceMs: number,
  memberEmails: string[],
): { where: string; args: unknown[] } {
  if (memberEmails.length === 0) {
    return { where: "created_at >= ?", args: [sinceMs] };
  }
  const placeholders = memberEmails.map(() => "?").join(", ");
  return {
    where: `created_at >= ? AND LOWER(owner_email) IN (${placeholders})`,
    args: [sinceMs, ...memberEmails.map((email) => email.toLowerCase())],
  };
}

function withOrgUsageScope(
  scope: { where: string; args: unknown[] },
  orgId: string | null,
  selfScoped: boolean,
): { where: string; args: unknown[] } {
  const org = usageOrgScope({ orgId, selfScoped });
  return {
    where: `${scope.where} AND ${org.where || "org_id IS NULL"}`,
    args: [...scope.args, ...org.args],
  };
}

function threadScope(
  sinceMs: number,
  memberEmails: string[],
): { where: string; args: unknown[] } {
  if (memberEmails.length === 0) {
    return { where: "updated_at >= ?", args: [sinceMs] };
  }
  const placeholders = memberEmails.map(() => "?").join(", ");
  return {
    where: `updated_at >= ? AND LOWER(owner_email) IN (${placeholders})`,
    args: [sinceMs, ...memberEmails.map((email) => email.toLowerCase())],
  };
}

function ownerScope(
  sinceMs: number,
  ownerEmail: string,
): {
  where: string;
  args: unknown[];
} {
  return {
    where: "created_at >= ? AND LOWER(owner_email) = ?",
    args: [sinceMs, ownerEmail.toLowerCase()],
  };
}

function ownerThreadScope(
  sinceMs: number,
  ownerEmail: string,
): {
  where: string;
  args: unknown[];
} {
  return {
    where: "updated_at >= ? AND LOWER(owner_email) = ?",
    args: [sinceMs, ownerEmail.toLowerCase()],
  };
}

function appUsageScope(
  sinceMs: number,
  memberEmails: string[],
  appId: string,
  orgId: string | null,
  viewerEmail: string,
): { where: string; args: unknown[] } {
  const scope = withOrgUsageScope(
    usageScope(sinceMs, memberEmails),
    orgId,
    isSelfScopedUsageRead(memberEmails, viewerEmail),
  );
  return {
    where: `${scope.where} AND LOWER(app) = ?`,
    args: [...scope.args, appUsageKey(appId)],
  };
}

function workspaceAppCreationScope(
  sinceMs: number,
  orgId: string | null,
  memberEmails: string[],
): { where: string; args: unknown[] } {
  const filters = ["created_at >= ?", "action = ?"];
  const args: unknown[] = [sinceMs, "workspace-app.pending"];

  if (orgId) {
    filters.push("org_id = ?");
    args.push(orgId);
  }
  if (memberEmails.length > 0) {
    filters.push(
      `LOWER(owner_email) IN (${memberEmails.map(() => "?").join(", ")})`,
    );
    args.push(...memberEmails.map((email) => email.toLowerCase()));
  }

  return { where: filters.join(" AND "), args };
}

function bucketFromRow(row: Record<string, unknown>): UsageMetricBucket {
  const key = stringField(row, "k");
  return {
    key,
    label: labelForKey(key),
    costCents: numberField(row, "cost_x100") / 100,
    calls: numberField(row, "calls"),
    chatCalls: numberField(row, "chat_calls"),
    inputTokens: numberField(row, "input_tokens"),
    outputTokens: numberField(row, "output_tokens"),
    cacheReadTokens: numberField(row, "cache_read_tokens"),
    cacheWriteTokens: numberField(row, "cache_write_tokens"),
    activeUsers: numberField(row, "active_users"),
    lastActiveAt: nullableNumberField(row, "last_active_at"),
  };
}

async function usageBuckets(
  columnExpression: string,
  where: string,
  args: unknown[],
  limit: number,
): Promise<UsageMetricBucket[]> {
  const rows = await queryRows<Record<string, unknown>>(
    `SELECT ${columnExpression} AS k,
        COALESCE(SUM(cost_cents_x100), 0) AS cost_x100,
        COUNT(*) AS calls,
        SUM(CASE WHEN label = 'chat' THEN 1 ELSE 0 END) AS chat_calls,
        COALESCE(SUM(input_tokens), 0) AS input_tokens,
        COALESCE(SUM(output_tokens), 0) AS output_tokens,
        COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens,
        COALESCE(SUM(cache_write_tokens), 0) AS cache_write_tokens,
        COUNT(DISTINCT owner_email) AS active_users,
        MAX(created_at) AS last_active_at
      FROM token_usage
      WHERE ${where}
      GROUP BY ${columnExpression}
      ORDER BY cost_x100 DESC
      LIMIT ?`,
    [...args, limit],
  );
  return rows.map(bucketFromRow);
}

const adoptionActionKeySql = `CASE
  WHEN LOWER(TRIM(label)) = 'chat' THEN 'chat'
  WHEN LOWER(TRIM(label)) IN ('automation', 'manual-automation')
    OR LOWER(TRIM(label)) LIKE 'automation:%'
    OR LOWER(TRIM(label)) LIKE 'manual-automation:%'
    OR LOWER(TRIM(label)) LIKE 'recurring-job:%' THEN 'automation'
  WHEN LOWER(TRIM(label)) = 'custom-agent'
    OR LOWER(TRIM(label)) LIKE 'custom-agent:%' THEN 'custom-agent'
  ELSE 'other'
END`;

interface AppAdoptionAggregate {
  calls: number;
  costCents: number;
  chatCalls: number;
  activeUsers: number;
  dailyActiveUsers: number;
  weeklyActiveUsers: number;
  lastActiveAt: number | null;
  actions: Map<
    string,
    { calls: number; activeUsers: number; lastActiveAt: number | null }
  >;
}

function emptyAppAdoptionAggregate(): AppAdoptionAggregate {
  return {
    calls: 0,
    costCents: 0,
    chatCalls: 0,
    activeUsers: 0,
    dailyActiveUsers: 0,
    weeklyActiveUsers: 0,
    lastActiveAt: null,
    actions: new Map(),
  };
}

async function loadAppAdoption(
  usage: { where: string; args: unknown[] },
  adoptionUsage: { where: string; args: unknown[] },
  generatedAt: number,
): Promise<Map<string, AppAdoptionAggregate>> {
  const appExpression = "COALESCE(NULLIF(app, ''), 'unattributed')";
  const [selectedRows, adoptionRows, actionRows] = await Promise.all([
    queryRows<Record<string, unknown>>(
      `SELECT ${appExpression} AS app,
          COALESCE(SUM(cost_cents_x100), 0) AS cost_x100,
          COUNT(*) AS calls,
          SUM(CASE WHEN label = 'chat' THEN 1 ELSE 0 END) AS chat_calls,
          COUNT(DISTINCT owner_email) AS active_users,
          MAX(created_at) AS last_active_at
        FROM token_usage
        WHERE ${usage.where}
        GROUP BY ${appExpression}`,
      usage.args,
    ),
    queryRows<Record<string, unknown>>(
      `SELECT ${appExpression} AS app,
          COUNT(DISTINCT CASE WHEN created_at >= ? THEN owner_email END) AS daily_active_users,
          COUNT(DISTINCT CASE WHEN created_at >= ? THEN owner_email END) AS weekly_active_users
        FROM token_usage
        WHERE ${adoptionUsage.where}
        GROUP BY ${appExpression}`,
      [generatedAt - DAY_MS, generatedAt - 7 * DAY_MS, ...adoptionUsage.args],
    ),
    queryRows<Record<string, unknown>>(
      `SELECT ${appExpression} AS app,
          ${adoptionActionKeySql} AS action_key,
          COUNT(*) AS calls,
          COUNT(DISTINCT owner_email) AS active_users,
          MAX(created_at) AS last_active_at
        FROM token_usage
        WHERE ${usage.where}
        GROUP BY ${appExpression}, ${adoptionActionKeySql}`,
      usage.args,
    ),
  ]);

  const adoptionByApp = new Map<string, AppAdoptionAggregate>();
  const getAdoption = (app: string): AppAdoptionAggregate => {
    const key = appUsageKey(app);
    const existing = adoptionByApp.get(key);
    if (existing) return existing;
    const created = emptyAppAdoptionAggregate();
    adoptionByApp.set(key, created);
    return created;
  };

  for (const row of selectedRows) {
    const adoption = getAdoption(stringField(row, "app"));
    adoption.calls = numberField(row, "calls");
    adoption.costCents = numberField(row, "cost_x100") / 100;
    adoption.chatCalls = numberField(row, "chat_calls");
    adoption.activeUsers = numberField(row, "active_users");
    adoption.lastActiveAt = nullableNumberField(row, "last_active_at");
  }
  for (const row of adoptionRows) {
    const adoption = getAdoption(stringField(row, "app"));
    adoption.dailyActiveUsers = numberField(row, "daily_active_users");
    adoption.weeklyActiveUsers = numberField(row, "weekly_active_users");
  }
  for (const row of actionRows) {
    const adoption = getAdoption(stringField(row, "app"));
    adoption.actions.set(stringField(row, "action_key"), {
      calls: numberField(row, "calls"),
      activeUsers: numberField(row, "active_users"),
      lastActiveAt: nullableNumberField(row, "last_active_at"),
    });
  }

  return adoptionByApp;
}

async function loadDailyAndMonthlyUsage(usage: {
  where: string;
  args: unknown[];
}): Promise<{
  daily: DailyUsageMetric[];
  dailyAvailable: boolean;
  monthlyByUser: MonthlyUsageAggregate[];
  usersByDay: Map<string, Set<string>>;
}> {
  const dayBucketExpression = `CAST(created_at / ${DAY_MS} AS INTEGER)`;
  let result;
  try {
    result = await getDbExec().execute({
      sql: `SELECT ${dayBucketExpression} AS day_bucket,
          owner_email,
          COALESCE(SUM(cost_cents_x100), 0) AS cost_x100,
          COALESCE(SUM(builder_credits_used), 0) AS builder_credits,
          COALESCE(SUM(CASE
            WHEN engine_name = 'builder' AND builder_credits_used IS NULL
            THEN cost_cents_x100 ELSE 0
          END), 0) AS builder_estimated_cost_x100,
          COUNT(*) FILTER (
            WHERE NULLIF(engine_name, '') IS NULL AND builder_credits_used IS NULL
          ) AS unclassified_calls,
          COUNT(*) FILTER (
            WHERE engine_name = 'builder' AND builder_credits_used IS NULL
              AND cost_source = 'unavailable' AND cost_cents_x100 <= 0
          ) AS unpriced_builder_calls,
          COUNT(*) AS calls,
          SUM(CASE WHEN label = 'chat' THEN 1 ELSE 0 END) AS chat_calls,
          COALESCE(SUM(input_tokens), 0) AS input_tokens,
          COALESCE(SUM(output_tokens), 0) AS output_tokens,
          COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens,
          COALESCE(SUM(cache_write_tokens), 0) AS cache_write_tokens
        FROM token_usage
        WHERE ${usage.where}
        GROUP BY ${dayBucketExpression}, owner_email
        ORDER BY ${dayBucketExpression} ASC`,
      args: usage.args,
    });
  } catch {
    return {
      daily: [],
      dailyAvailable: false,
      monthlyByUser: [],
      usersByDay: new Map(),
    };
  }
  const rows = result.rows as Record<string, unknown>[];
  const dailyMap = new Map<
    string,
    { costX100: number; calls: number; chatCalls: number; users: Set<string> }
  >();
  const monthlyByUserMap = new Map<string, MonthlyUsageAggregate>();
  const usersByDay = new Map<string, Set<string>>();

  for (const row of rows) {
    const date = new Date(
      numberField(row, "day_bucket") * DAY_MS,
    ).toISOString();
    const day = date.slice(0, 10);
    const ownerEmail = stringField(row, "owner_email");
    const daily = dailyMap.get(day) ?? {
      costX100: 0,
      calls: 0,
      chatCalls: 0,
      users: new Set<string>(),
    };
    daily.costX100 += numberField(row, "cost_x100");
    daily.calls += numberField(row, "calls");
    daily.chatCalls += numberField(row, "chat_calls");
    daily.users.add(ownerEmail.toLowerCase());
    dailyMap.set(day, daily);
    const users = usersByDay.get(day) ?? new Set<string>();
    users.add(ownerEmail.toLowerCase());
    usersByDay.set(day, users);

    const month = day.slice(0, 7);
    const monthlyKey = `${ownerEmail}\u0000${month}`;
    const monthly = monthlyByUserMap.get(monthlyKey) ?? {
      month,
      ownerEmail,
      costCents: 0,
      builderCredits: 0,
      builderEstimatedCostX100: 0,
      unclassifiedCalls: 0,
      unpricedBuilderCalls: 0,
      calls: 0,
      chatCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    };
    monthly.costCents += numberField(row, "cost_x100") / 100;
    monthly.builderCredits += numberField(row, "builder_credits");
    monthly.builderEstimatedCostX100 += numberField(
      row,
      "builder_estimated_cost_x100",
    );
    monthly.unclassifiedCalls += numberField(row, "unclassified_calls");
    monthly.unpricedBuilderCalls += numberField(row, "unpriced_builder_calls");
    monthly.calls += numberField(row, "calls");
    monthly.chatCalls += numberField(row, "chat_calls");
    monthly.inputTokens += numberField(row, "input_tokens");
    monthly.outputTokens += numberField(row, "output_tokens");
    monthly.cacheReadTokens += numberField(row, "cache_read_tokens");
    monthly.cacheWriteTokens += numberField(row, "cache_write_tokens");
    monthlyByUserMap.set(monthlyKey, monthly);
  }

  return {
    daily: [...dailyMap.entries()]
      .map(([date, value]) => ({
        date,
        costCents: value.costX100 / 100,
        calls: value.calls,
        chatCalls: value.chatCalls,
        activeUsers: value.users.size,
        dailyActiveUsers: value.users.size,
        weeklyActiveUsers: null,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    dailyAvailable: true,
    monthlyByUser: [...monthlyByUserMap.values()].sort(
      (a, b) =>
        a.month.localeCompare(b.month) ||
        a.ownerEmail.localeCompare(b.ownerEmail),
    ),
    usersByDay,
  };
}

async function loadWeeklyActiveUsers(
  usage: { where: string; args: unknown[] },
  visibleUsersByDay: Map<string, Set<string>>,
  startDate: string,
  endDate: string,
): Promise<Map<string, number> | null> {
  const dayBucketExpression = `CAST(created_at / ${DAY_MS} AS INTEGER)`;
  let result;
  try {
    result = await getDbExec().execute({
      sql: `SELECT ${dayBucketExpression} AS day_bucket, owner_email
          FROM token_usage
          WHERE ${usage.where}
          GROUP BY ${dayBucketExpression}, owner_email
          ORDER BY ${dayBucketExpression} ASC`,
      args: usage.args,
    });
    // coercion-ok: null distinguishes an unavailable optional trend from empty activity.
  } catch {
    return null;
  }
  const rows = result.rows as Record<string, unknown>[];
  const usersByDay = new Map(
    [...visibleUsersByDay.entries()].map(([day, users]) => [
      day,
      new Set(users),
    ]),
  );
  for (const row of rows) {
    const day = new Date(numberField(row, "day_bucket") * DAY_MS)
      .toISOString()
      .slice(0, 10);
    const users = usersByDay.get(day) ?? new Set<string>();
    users.add(stringField(row, "owner_email").toLowerCase());
    usersByDay.set(day, users);
  }

  const activityByDay = new Map<string, number>();
  const firstDay = Date.parse(`${startDate}T00:00:00Z`);
  const lastDay = Date.parse(`${endDate}T00:00:00Z`);
  for (let dayStart = firstDay; dayStart <= lastDay; dayStart += DAY_MS) {
    const day = new Date(dayStart).toISOString().slice(0, 10);
    const weeklyUsers = new Set<string>();
    for (
      let previousDayStart = dayStart;
      previousDayStart >= dayStart - 6 * DAY_MS;
      previousDayStart -= DAY_MS
    ) {
      const previousDay = new Date(previousDayStart).toISOString().slice(0, 10);
      for (const user of usersByDay.get(previousDay) ?? []) {
        weeklyUsers.add(user);
      }
    }
    activityByDay.set(day, weeklyUsers.size);
  }
  return activityByDay;
}

async function loadChatStats(
  where: string,
  args: unknown[],
): Promise<Map<string, ChatStats>> {
  const rows = await queryRows<Record<string, unknown>>(
    `SELECT owner_email AS owner_email,
        COUNT(*) AS threads,
        COALESCE(SUM(message_count), 0) AS messages,
        MAX(updated_at) AS last_chat_at
      FROM chat_threads
      WHERE ${where}
      GROUP BY owner_email`,
    args,
  );
  return new Map(
    rows.map((row) => [
      stringField(row, "owner_email"),
      {
        threads: numberField(row, "threads"),
        messages: numberField(row, "messages"),
        lastChatAt: nullableNumberField(row, "last_chat_at"),
      },
    ]),
  );
}

async function assertCanViewMetrics(viewScope: UsageMetricsScope): Promise<{
  viewerEmail: string;
  orgId: string | null;
  role: string | null;
}> {
  const viewerEmail = currentOwnerEmail();
  const orgId = currentOrgId();
  const role = orgId ? await readOrgMemberRole(orgId, viewerEmail) : null;
  if (
    viewScope === "me" ||
    isDispatchEnvironmentAdmin(viewerEmail) ||
    role === "owner" ||
    role === "admin"
  ) {
    return { viewerEmail, orgId, role };
  }
  if (!orgId) {
    return { viewerEmail, orgId, role };
  }
  throw new ForbiddenError(
    "Only organization owners and admins can view workspace usage metrics.",
  );
}

function failUserNotOrgMember(email: string): never {
  fail(
    `${email} is not a member of this organization, so list-dispatch-usage-metrics has no data on them. For a customer's or account's usage or credits, use this app's own customer or billing actions if it has any, or find the app that owns that data with describe-workspace-apps query="<what you need>" and delegate with call-agent.`,
    { errorCode: "usage_user_not_org_member", statusCode: 404 },
  );
}

export async function listDispatchUsageMetrics(input: {
  sinceDays?: number;
  scope?: UsageMetricsScope;
  userEmail?: string | null;
  appId?: string | null;
}): Promise<DispatchUsageMetrics> {
  const viewScope: UsageMetricsScope =
    input.scope === "me" ? "me" : input.scope === "app" ? "app" : "workspace";
  // Another person's usage: unauthorized callers get one answer whether or not
  // the email is a member, so the lookup cannot probe the roster; authorized
  // callers asking about an outside email are pointed at the owning app.
  const requestedEmail =
    viewScope === "workspace" ? input.userEmail?.trim() || null : null;
  const callerEmail = currentOwnerEmail();
  const callerOrgId = currentOrgId();
  if (
    requestedEmail &&
    callerOrgId &&
    requestedEmail.toLowerCase() !== callerEmail.toLowerCase()
  ) {
    const callerRole = await readOrgMemberRole(callerOrgId, callerEmail);
    if (
      !isDispatchEnvironmentAdmin(callerEmail) &&
      callerRole !== "owner" &&
      callerRole !== "admin"
    ) {
      fail(
        `list-dispatch-usage-metrics cannot answer this. For a teammate in this organization, only owners and admins can look up their usage. For a customer or other external user, list-dispatch-usage-metrics has no data: use this app's own customer or billing actions if it has any, or find the app that owns that data with describe-workspace-apps query="<what you need>" and delegate with call-agent.`,
        { errorCode: "usage_user_lookup_forbidden", statusCode: 403 },
      );
    }
    if (!(await isOrgMember(callerOrgId, requestedEmail))) {
      failUserNotOrgMember(requestedEmail);
    }
  }
  const { viewerEmail, orgId, role } = await assertCanViewMetrics(
    viewScope === "app" ? "me" : viewScope,
  );
  const sinceDays = Math.max(1, Math.min(365, input.sinceDays ?? 30));
  const generatedAt = Date.now();
  const sinceMs = generatedAt - sinceDays * DAY_MS;
  const apps = await listWorkspaceApps({ includeAgentCards: false });
  const requestedAppId = input.appId?.trim() || null;
  const selectedApp =
    viewScope === "app" && requestedAppId
      ? apps.find((app) => app.id === requestedAppId)
      : null;
  if (viewScope === "app" && !requestedAppId) {
    throw new Error("App metrics require an appId.");
  }
  if (viewScope === "app" && !selectedApp) {
    throw new ForbiddenError(
      "You do not have access to metrics for this workspace app.",
    );
  }
  const selectedAppOwner = selectedApp ? appOwner(selectedApp) : null;
  const isMetricsAdmin = Boolean(
    isDispatchEnvironmentAdmin(viewerEmail) ||
    role === "owner" ||
    role === "admin",
  );
  if (
    viewScope === "app" &&
    !isMetricsAdmin &&
    selectedAppOwner?.toLowerCase() !== viewerEmail.toLowerCase()
  ) {
    throw new ForbiddenError(
      "Only the app owner or an organization owner or admin can view app metrics.",
    );
  }

  await initializeUsageMetricsTable(sinceMs);

  const rawMembers =
    viewScope === "me"
      ? [{ email: viewerEmail, role, joinedAt: null }]
      : orgId
        ? await listOrgMembers(orgId)
        : [{ email: viewerEmail, role: null, joinedAt: null }];
  const members =
    viewScope !== "me" && orgId && rawMembers.length === 0
      ? [{ email: viewerEmail, role, joinedAt: null }]
      : rawMembers;
  const requestedUserEmail =
    viewScope === "app" ? null : input.userEmail?.trim() || null;
  const selectedUserEmail =
    viewScope === "me"
      ? viewerEmail
      : requestedUserEmail
        ? (members.find(
            (member) =>
              member.email.toLowerCase() === requestedUserEmail.toLowerCase(),
          )?.email ?? null)
        : null;
  if (viewScope === "workspace" && requestedUserEmail && !selectedUserEmail) {
    failUserNotOrgMember(requestedUserEmail);
  }
  const memberEmails = selectedUserEmail
    ? [selectedUserEmail]
    : members.map((member) => member.email);
  const selfScopedUsage = isSelfScopedUsageRead(memberEmails, viewerEmail);
  const memberByEmail = new Map(
    members.map((member) => [member.email.toLowerCase(), member]),
  );
  const usage =
    viewScope === "app" && selectedApp
      ? appUsageScope(sinceMs, memberEmails, selectedApp.id, orgId, viewerEmail)
      : withOrgUsageScope(
          selectedUserEmail
            ? ownerScope(sinceMs, selectedUserEmail)
            : usageScope(sinceMs, memberEmails),
          orgId,
          selfScopedUsage,
        );
  const visibleSinceMs = Math.floor(sinceMs / DAY_MS) * DAY_MS;
  const adoptionSinceMs = Math.min(
    visibleSinceMs - 6 * DAY_MS,
    generatedAt - 7 * DAY_MS,
  );
  const adoptionUsage =
    viewScope === "app" && selectedApp
      ? appUsageScope(
          adoptionSinceMs,
          memberEmails,
          selectedApp.id,
          orgId,
          viewerEmail,
        )
      : withOrgUsageScope(
          selectedUserEmail
            ? ownerScope(adoptionSinceMs, selectedUserEmail)
            : usageScope(adoptionSinceMs, memberEmails),
          orgId,
          selfScopedUsage,
        );
  const weeklyLookbackUsage = {
    where: `${adoptionUsage.where} AND created_at < ?`,
    args: [...adoptionUsage.args, sinceMs],
  };
  const threads = selectedUserEmail
    ? ownerThreadScope(sinceMs, selectedUserEmail)
    : threadScope(sinceMs, memberEmails);

  const workspaceAppCreation = workspaceAppCreationScope(
    sinceMs,
    orgId,
    memberEmails,
  );

  const [
    totalsRows,
    byApp,
    byUserBase,
    byLabel,
    byModel,
    chatStats,
    workspaceAppCreationRows,
  ] = await Promise.all([
    queryRows<Record<string, unknown>>(
      `SELECT
            COALESCE(SUM(cost_cents_x100), 0) AS cost_x100,
            COUNT(*) AS calls,
            SUM(CASE WHEN label = 'chat' THEN 1 ELSE 0 END) AS chat_calls,
            COALESCE(SUM(input_tokens), 0) AS input_tokens,
            COALESCE(SUM(output_tokens), 0) AS output_tokens,
            COALESCE(SUM(cache_read_tokens), 0) AS cache_read_tokens,
            COALESCE(SUM(cache_write_tokens), 0) AS cache_write_tokens,
            COUNT(*) FILTER (WHERE engine_name = 'builder' OR builder_credits_used IS NOT NULL) AS builder_calls,
            COUNT(*) FILTER (WHERE NULLIF(engine_name, '') IS NOT NULL AND NULLIF(engine_name, '') <> 'builder' AND builder_credits_used IS NULL) AS provider_calls,
            COUNT(*) FILTER (WHERE NULLIF(engine_name, '') IS NULL AND builder_credits_used IS NULL) AS unknown_calls,
            COUNT(DISTINCT owner_email) AS active_users
          FROM token_usage
          WHERE ${usage.where}`,
      usage.args,
    ),
    usageBuckets(
      `COALESCE(NULLIF(app, ''), 'unattributed')`,
      usage.where,
      usage.args,
      20,
    ),
    viewScope === "app"
      ? Promise.resolve([] as UsageMetricBucket[])
      : usageBuckets("owner_email", usage.where, usage.args, 50),
    viewScope === "app"
      ? Promise.resolve([] as UsageMetricBucket[])
      : usageBuckets(
          `COALESCE(NULLIF(label, ''), 'chat')`,
          usage.where,
          usage.args,
          20,
        ),
    usageBuckets(
      `COALESCE(NULLIF(model, ''), 'unknown')`,
      usage.where,
      usage.args,
      20,
    ),
    viewScope === "app"
      ? Promise.resolve(new Map<string, ChatStats>())
      : loadChatStats(threads.where, threads.args),
    viewScope === "app"
      ? Promise.resolve([])
      : queryRows<Record<string, unknown>>(
          `SELECT owner_email, actor, target_id, created_at
              FROM dispatch_audit_events
              WHERE ${workspaceAppCreation.where}
              ORDER BY created_at ASC`,
          workspaceAppCreation.args,
        ),
  ]);

  const totals = totalsRows[0] ?? {};
  const builderCalls = numberField(totals, "builder_calls");
  const providerCalls = numberField(totals, "provider_calls");
  const unknownCalls = numberField(totals, "unknown_calls");
  const billing = unknownCalls
    ? UNKNOWN_USAGE_BILLING
    : builderCalls > 0 && providerCalls > 0
      ? deploymentUsageBilling(MIXED_USAGE_BILLING)
      : builderCalls > 0
        ? usageBillingForEngine("builder")
        : providerCalls > 0
          ? usageBillingForEngine("external")
          : usageBillingForEngine(await detectUsageEngineName());

  const topAppRows =
    viewScope === "app"
      ? []
      : await queryRows<Record<string, unknown>>(
          `SELECT owner_email AS owner_email,
              COALESCE(NULLIF(app, ''), 'unattributed') AS app,
              COALESCE(SUM(cost_cents_x100), 0) AS cost_x100
            FROM token_usage
            WHERE ${usage.where}
            GROUP BY owner_email, COALESCE(NULLIF(app, ''), 'unattributed')
            ORDER BY owner_email ASC, cost_x100 DESC`,
          usage.args,
        );
  const topAppByUser = new Map<string, string>();
  for (const row of topAppRows) {
    const email = stringField(row, "owner_email");
    if (!topAppByUser.has(email)) {
      topAppByUser.set(email, stringField(row, "app"));
    }
  }

  const byUserMap = new Map<string, UserUsageMetric>();
  for (const bucket of byUserBase) {
    const ownerEmail = bucket.key;
    const stats = chatStats.get(ownerEmail) ?? {
      threads: 0,
      messages: 0,
      lastChatAt: null,
    };
    const member = memberByEmail.get(ownerEmail.toLowerCase());
    byUserMap.set(ownerEmail, {
      ...bucket,
      ownerEmail,
      chatThreads: stats.threads,
      chatMessages: stats.messages,
      lastChatAt: stats.lastChatAt,
      topApp: topAppByUser.get(ownerEmail) ?? null,
      role: member?.role ?? null,
    });
  }
  for (const [ownerEmail, stats] of chatStats) {
    if (byUserMap.has(ownerEmail)) continue;
    const member = memberByEmail.get(ownerEmail.toLowerCase());
    byUserMap.set(ownerEmail, {
      key: ownerEmail,
      label: ownerEmail,
      ownerEmail,
      costCents: 0,
      calls: 0,
      chatCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      activeUsers: 1,
      lastActiveAt: stats.lastChatAt,
      chatThreads: stats.threads,
      chatMessages: stats.messages,
      lastChatAt: stats.lastChatAt,
      topApp: null,
      role: member?.role ?? null,
    });
  }

  const [
    {
      daily: usageDaily,
      dailyAvailable,
      monthlyByUser: monthlyUsage,
      usersByDay,
    },
    appAdoptionMap,
  ] = await Promise.all([
    loadDailyAndMonthlyUsage(usage),
    loadAppAdoption(usage, adoptionUsage, generatedAt),
  ]);
  const usageByDate = new Map(usageDaily.map((row) => [row.date, row]));
  const weeklyActiveUsers = dailyAvailable
    ? await loadWeeklyActiveUsers(
        weeklyLookbackUsage,
        usersByDay,
        new Date(visibleSinceMs).toISOString().slice(0, 10),
        new Date(generatedAt).toISOString().slice(0, 10),
      )
    : null;
  const daily = !dailyAvailable
    ? []
    : weeklyActiveUsers
      ? [...weeklyActiveUsers.entries()].map(([date, weeklyUsers]) => ({
          ...(usageByDate.get(date) ?? {
            date,
            costCents: 0,
            calls: 0,
            chatCalls: 0,
            activeUsers: 0,
            dailyActiveUsers: 0,
            weeklyActiveUsers: 0,
          }),
          weeklyActiveUsers: weeklyUsers,
        }))
      : usageDaily.map((row) => ({ ...row, weeklyActiveUsers: null }));

  const monthlyByUser =
    viewScope === "app"
      ? []
      : monthlyUsage.map(
          ({
            builderCredits,
            builderEstimatedCostX100,
            unclassifiedCalls,
            unpricedBuilderCalls,
            ...row
          }) => ({
            ...row,
            credits:
              billing.unit === "usd" ||
              billing.unit === "unknown" ||
              unclassifiedCalls > 0 ||
              unpricedBuilderCalls > 0
                ? null
                : builderCredits +
                  builderCreditsFromCostCents(builderEstimatedCostX100 / 100),
          }),
        );

  const workspaceAppCreationMap = new Map<
    string,
    { month: string; ownerEmail: string; count: number; appIds: Set<string> }
  >();
  for (const row of workspaceAppCreationRows) {
    const month = new Date(numberField(row, "created_at"))
      .toISOString()
      .slice(0, 7);
    const ownerEmail =
      stringField(row, "owner_email") || stringField(row, "actor");
    if (!ownerEmail) continue;
    const key = `${ownerEmail}\u0000${month}`;
    const current = workspaceAppCreationMap.get(key) ?? {
      month,
      ownerEmail,
      count: 0,
      appIds: new Set<string>(),
    };
    current.count += 1;
    const appId = stringField(row, "target_id");
    if (appId) current.appIds.add(appId);
    workspaceAppCreationMap.set(key, current);
  }
  const workspaceAppCreationsByUserMonth = [...workspaceAppCreationMap.values()]
    .map(({ appIds, ...row }) => ({
      ...row,
      appIds: [...appIds].sort(),
    }))
    .sort(
      (a, b) =>
        a.month.localeCompare(b.month) ||
        a.ownerEmail.localeCompare(b.ownerEmail),
    );

  const recentRows =
    viewScope === "app"
      ? []
      : await queryRows<Record<string, unknown>>(
          `SELECT id, created_at, owner_email, app, label, model,
              input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
              cost_cents_x100, thread_id, run_id, task_id, source_platform, source_id
            FROM token_usage
            WHERE ${usage.where}
            ORDER BY created_at DESC
            LIMIT 50`,
          usage.args,
        );
  const recent =
    viewScope === "app" ? [] : await hydrateRecentPrompts(recentRows);

  const appUsageByKey = new Map(
    byApp.map((bucket) => [appUsageKey(bucket.key), bucket]),
  );
  const accessUsers = members.length || byUserMap.size;
  const accessModel =
    viewScope === "me" ? "solo" : orgId ? "workspace" : "solo";
  const accessLabel =
    viewScope === "me"
      ? "Your account"
      : orgId
        ? "Workspace members"
        : "Signed-in users";
  const appRows = selectedApp ? [selectedApp] : apps;
  const appAccess = appRows.map((app) => {
    const usageBucket = appUsageByKey.get(appUsageKey(app.id));
    const adoption = appAdoptionMap.get(appUsageKey(app.id));
    const ownerEmail = appOwner(app);
    const isOwnedByViewer =
      ownerEmail?.toLowerCase() === viewerEmail.toLowerCase();
    const canViewUsage = isMetricsAdmin || isOwnedByViewer;
    const visibleUsageBucket = canViewUsage ? usageBucket : undefined;
    const visibleAdoption = canViewUsage ? adoption : undefined;
    return {
      id: app.id,
      name: app.name,
      path: app.path,
      status: app.status,
      statusLabel: app.statusLabel,
      isDispatch: app.isDispatch,
      accessModel,
      accessLabel,
      accessUsers,
      ownerEmail: canViewUsage ? ownerEmail : null,
      isOwnedByViewer,
      canViewUsage,
      usersWithUsage:
        visibleAdoption?.activeUsers ?? visibleUsageBucket?.activeUsers ?? 0,
      dailyActiveUsers: visibleAdoption?.dailyActiveUsers ?? 0,
      weeklyActiveUsers: visibleAdoption?.weeklyActiveUsers ?? 0,
      usageCalls: visibleAdoption?.calls ?? visibleUsageBucket?.calls ?? 0,
      chatCalls:
        visibleAdoption?.chatCalls ?? visibleUsageBucket?.chatCalls ?? 0,
      costCents:
        visibleAdoption?.costCents ?? visibleUsageBucket?.costCents ?? 0,
      lastActiveAt:
        visibleAdoption?.lastActiveAt ??
        visibleUsageBucket?.lastActiveAt ??
        null,
      actionMetrics: visibleAdoption
        ? [...visibleAdoption.actions.entries()]
            .map(([key, action]) => ({
              key,
              label: key,
              calls: action.calls,
              activeUsers: action.activeUsers,
              lastActiveAt: action.lastActiveAt,
            }))
            .sort((a, b) => b.calls - a.calls)
        : [],
    } satisfies AppAccessMetric;
  });

  const chatThreadTotals = [...chatStats.values()].reduce(
    (acc, value) => ({
      threads: acc.threads + value.threads,
      messages: acc.messages + value.messages,
    }),
    { threads: 0, messages: 0 },
  );

  return {
    billing,
    viewScope,
    selectedUserEmail,
    selectedAppId: selectedApp?.id ?? null,
    availableUsers:
      viewScope === "app"
        ? []
        : members
            .map(({ email, role }) => ({ email, role }))
            .sort((a, b) => a.email.localeCompare(b.email)),
    sinceMs,
    sinceDays,
    generatedAt,
    access: {
      viewerEmail,
      orgId,
      role,
      scope: orgId ? "organization" : "solo",
      totalUsers: accessUsers,
      canViewWorkspace: isMetricsAdmin || !orgId,
    },
    totals: {
      costCents: numberField(totals, "cost_x100") / 100,
      calls: numberField(totals, "calls"),
      chatCalls: numberField(totals, "chat_calls"),
      inputTokens: numberField(totals, "input_tokens"),
      outputTokens: numberField(totals, "output_tokens"),
      cacheReadTokens: numberField(totals, "cache_read_tokens"),
      cacheWriteTokens: numberField(totals, "cache_write_tokens"),
      activeUsers: numberField(totals, "active_users"),
      chatThreads: chatThreadTotals.threads,
      chatMessages: chatThreadTotals.messages,
      workspaceApps: apps.filter((app) => !app.isDispatch).length,
    },
    byApp,
    byUser:
      viewScope === "app"
        ? []
        : [...byUserMap.values()].sort((a, b) => {
            if (b.costCents !== a.costCents) return b.costCents - a.costCents;
            return (b.lastActiveAt ?? 0) - (a.lastActiveAt ?? 0);
          }),
    byLabel,
    byModel,
    daily,
    dailyAvailable,
    monthlyByUser,
    workspaceAppCreationsByUserMonth,
    appAccess,
    recent,
  };
}
