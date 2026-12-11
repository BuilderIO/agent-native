import {
  getThread,
  resolveThreadAccess,
  type ChatThread,
} from "../chat-threads/store.js";
import {
  SKILL_MARKS_SETTING_KEY,
  SKILL_SWITCHES_SETTING_KEY,
} from "../resources/skill-choices.js";
import {
  ensureRequestRunContext,
  getRequestContext,
  getRequestRunContext,
  type RequestRunContext,
} from "../server/request-context.js";
import { orgSettingKey } from "../settings/org-settings.js";
import { getSettingsRaw } from "../settings/store.js";
import { userSettingKey } from "../settings/user-settings.js";
import type { ContextDirective } from "../shared/context-xray.js";
import { agentAppModelDefaultSettingsKey } from "./app-model-defaults.js";
import { loadContextDirectives } from "./context-xray/directives-store.js";
import { DEFAULT_AGENT_ENGINE_SETTING_KEY } from "./default-agent-engine.js";
import { AGENT_LOOP_SETTINGS_KEY } from "./loop-settings.js";

export interface RunScope {
  owner: string | undefined;
  orgId: string | undefined;
  personal: boolean;
  appId: string | undefined;
}

/**
 * What a chat turn reads before its model call, loaded together. Values are
 * as stored: a `null` setting is an absent row.
 */
export interface RunContext {
  readonly scope: Readonly<RunScope>;
  readonly settings: ReadonlyMap<string, string | null>;
}

/**
 * Every settings row a turn reads before the model call, for its scope. A key
 * missing here still reads correctly, one statement later; a key here that
 * nothing reads costs nothing extra.
 */
export function runSettingKeys(scope: RunScope): string[] {
  const { owner, orgId, personal, appId } = scope;
  const scoped = (key: string): string | undefined => {
    if (orgId) return orgSettingKey(orgId, key);
    return owner && personal ? userSettingKey(owner, key) : undefined;
  };
  return [
    DEFAULT_AGENT_ENGINE_SETTING_KEY,
    scoped(DEFAULT_AGENT_ENGINE_SETTING_KEY),
    orgId
      ? orgSettingKey(orgId, AGENT_LOOP_SETTINGS_KEY)
      : owner && userSettingKey(owner, AGENT_LOOP_SETTINGS_KEY),
    owner && userSettingKey(owner, SKILL_SWITCHES_SETTING_KEY),
    orgId && orgSettingKey(orgId, SKILL_MARKS_SETTING_KEY),
    appId ? scoped(agentAppModelDefaultSettingsKey(appId)) : undefined,
  ].filter((key): key is string => typeof key === "string" && key.length > 0);
}

/**
 * Loads the run's context for the request in scope. Reads go through the
 * stores' request caches, so the handler's own reads of the same rows are
 * answered without another statement.
 */
export async function resolveRunContext(options: {
  appId: string | undefined;
}): Promise<RunContext> {
  const request = getRequestContext();
  const scope: RunScope = {
    owner: request?.userEmail,
    orgId: request?.orgId,
    personal: request?.orgScope === "personal",
    appId: options.appId,
  };
  const settings = await getSettingsRaw(runSettingKeys(scope));
  const run = ensureRequestRunContext();
  if (run) {
    turnStartReads.set(run, {
      threads: new Map(),
      editableThreads: new Map(),
      directives: new Map(),
    });
  }
  return { scope, settings };
}

interface TurnStartReads {
  threads: Map<string, Promise<ChatThread | null>>;
  editableThreads: Map<string, Promise<ChatThread | null>>;
  directives: Map<string, Promise<Map<string, ContextDirective>>>;
}

const turnStartReads = new WeakMap<RequestRunContext, TurnStartReads>();

function currentTurnStartReads(): TurnStartReads | undefined {
  const run = getRequestRunContext();
  return run ? turnStartReads.get(run) : undefined;
}

function sharedRead<V>(
  reads: Map<string, Promise<V>>,
  key: string,
  load: () => Promise<V>,
): Promise<V> {
  const existing = reads.get(key);
  if (existing) return existing;
  const pending = load();
  reads.set(key, pending);
  void pending.catch(() => {
    if (reads.get(key) === pending) reads.delete(key);
  });
  return pending;
}

/**
 * The thread row as the turn found it. In a resolved turn every caller shares
 * one read, so call this only before the turn writes the thread; after that,
 * read it with `getThread`.
 */
export function readThreadAtTurnStart(
  threadId: string,
): Promise<ChatThread | null> {
  const reads = currentTurnStartReads();
  return reads
    ? sharedRead(reads.threads, threadId, () => getThread(threadId))
    : getThread(threadId);
}

/**
 * `resolveThreadAccess(owner, threadId, "editor", { orgId })` as the turn
 * found it, sharing the row with `readThreadAtTurnStart`. Same rule: only
 * before the turn writes the thread.
 */
export async function resolveEditableThreadAtTurnStart(
  ownerEmail: string,
  threadId: string,
  orgId: string | undefined,
): Promise<ChatThread | null> {
  const load = async () =>
    resolveThreadAccess(
      ownerEmail,
      threadId,
      "editor",
      orgId ? { orgId } : {},
      (await readThreadAtTurnStart(threadId)) ?? undefined,
    );
  const reads = currentTurnStartReads();
  return reads
    ? sharedRead(
        reads.editableThreads,
        `${threadId}\u0000${ownerEmail}\u0000${orgId ?? ""}`,
        load,
      )
    : load();
}

/** The thread's active context directives as the turn found them. */
export function readContextDirectivesAtTurnStart(
  threadId: string,
  ownerEmail: string,
): Promise<Map<string, ContextDirective>> {
  const reads = currentTurnStartReads();
  const load = () => loadContextDirectives(threadId, { ownerEmail });
  return reads
    ? sharedRead(reads.directives, `${threadId}\u0000${ownerEmail}`, load)
    : load();
}

/**
 * Hands the turn-start directives to the loop's first iteration and forgets
 * them, so every later iteration reads directives a tool call may have
 * changed. `undefined` when the turn read none.
 */
export function takeContextDirectivesAtTurnStart(
  threadId: string,
  ownerEmail: string,
): Promise<Map<string, ContextDirective>> | undefined {
  const reads = currentTurnStartReads();
  const key = `${threadId}\u0000${ownerEmail}`;
  const pending = reads?.directives.get(key);
  if (pending) reads?.directives.delete(key);
  return pending;
}
