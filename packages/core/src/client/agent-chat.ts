import {
  normalizeAgentActionScope,
  tryNormalizeAgentActionScope,
  type AgentActionScope,
  type AgentChatAttachment,
  type AgentChatReference,
  type MentionItemMedia,
} from "../agent/types.js";
import { parseAgentChatReferences } from "../shared/agent-chat-references.js";
import { formatAgentSelectionPreamble } from "../shared/agent-selection.js";
import { parseBase64DataUrl } from "../shared/data-url.js";
import type { ReasoningEffort } from "../shared/reasoning-effort.js";
import { trackEvent } from "./analytics.js";
import {
  compareAndSetClientAppState,
  readClientAppState,
  writeClientAppState,
} from "./application-state.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import {
  isInBuilderFrame,
  isTrustedBuilderMessage,
  sendToBuilderChat,
} from "./builder-frame.js";
import { trackRoutedTurnSubmitted } from "./chat/turn-submitted-telemetry.js";
import { DEFAULT_TURN_SURFACE } from "./chat/turn-submitted.js";
import {
  isEmbedAuthActive,
  isEmbedMcpChatBridgeActive,
  markEmbedMcpChatBridgeActive,
  readEmbedMcpChatBridgeFlagFromUrl,
} from "./embed-auth.js";
import {
  getFrameOrigin,
  getFramePostMessageTargetOrigin,
  isInFrame,
  isTrustedFrameMessage,
} from "./frame.js";
import { getHostChat, submitToHostChat } from "./host-chat.js";
import {
  isOpenAiMcpAppHost,
  sendMcpAppHostMessage,
  type McpAppModelContextContentPart,
} from "./mcp-app-host.js";
import { currentSessionScope } from "./session-identity.js";

export { appendAgentChatContextToMessage } from "../shared/agent-chat-context.js";

export type AgentChatRequestMode = "act" | "plan";

export interface AgentChatMessage {
  message: string;
  context?: string;
  /**
   * Chip label for `context` when `submit: false`. Without it the chip uses the
   * generic app-context title.
   */
  contextLabel?: string;
  actionScope?: AgentActionScope;
  submit?: boolean;
  projectSlug?: string;
  preset?: string;
  referenceImagePaths?: string[];
  uploadedReferenceImages?: string[];
  images?: string[];
  attachments?: AgentChatAttachment[];
  references?: AgentChatReference[];
  /** Stable tab identifier — auto-generated if omitted */
  tabId?: string;
  targetTabId?: string;
  type?: "content" | "code";
  /** @deprecated Use `type: "code"` instead. If true, treated as `type: "code"`. */
  requiresCode?: boolean;
  model?: string;
  engine?: string;
  effort?: ReasoningEffort;
  mode?: AgentChatRequestMode;
  /** @deprecated Use `mode` instead. */
  requestMode?: AgentChatRequestMode;
  instructions?: string;
  chatTarget?: "auto" | "local";
  openSidebar?: boolean;
  newTab?: boolean;
  reuseEmptyTab?: boolean;
  background?: boolean;
  /**
   * Stable id used to deduplicate a submit and correlate it with
   * {@link AGENT_CHAT_SUBMIT_RESULT_EVENT}. Auto-generated if omitted.
   */
  submitMessageId?: string;
  /** @internal Parent-frame chat confirmation is an explicit relay opt-in. */
  confirmParentFrame?: true;
  /** Drop a queued submit instead of handing it to chat after this time. */
  submissionExpiresAt?: number;
  usageLabel?: string;
  approvedToolCalls?: string[];
}

export interface AgentChatContextItem {
  key: string;
  title: string;
  context: string;
  contextNamespace?: string;
  /** Context is limited to one chat thread when present. */
  targetThreadId?: string;
  /**
   * When a composer staged the item. A replacement with the same key gets a
   * later time, so cleanup can tell them apart.
   */
  stagingId?: string;
}

export interface AgentChatContextSetOptions extends AgentChatContextItem {
  openSidebar?: boolean;
  focus?: boolean;
}

/** @deprecated Use `AgentChatContextSetOptions` instead. */
export type AgentChatContextMessage = AgentChatContextSetOptions;

export interface AgentChatContextState {
  items: AgentChatContextItem[];
  updatedAt: number;
}

export interface AgentChatOpenThreadRequest {
  threadId: string;
  newThread?: boolean;
  prefill?: string;
  onlyIfActiveThreadId?: string;
  openRequestId?: string;
}

export interface AgentChatOpenTaskRequest {
  threadId: string;
  parentThreadId?: string;
  description?: string;
  name?: string;
  openRequestId?: string;
}

export type BufferedAgentChatOpenRequest = {
  id: string;
  eventType: "agent-chat:open-thread" | "agent-task-open";
  detail: AgentChatOpenThreadRequest | AgentChatOpenTaskRequest;
};

export interface AgentComposerReference {
  label: string;
  icon?: string;
  media?: MentionItemMedia;
  source?: string;
  refType: string;
  refId?: string | null;
  refPath?: string | null;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: AgentComposerReference[];
}

export interface AgentComposerReferenceInsertOptions {
  openSidebar?: boolean;
}

export interface AgentComposerReferenceInsertPayload extends AgentComposerReference {
  insertMessageId: string;
}

export interface AgentChatContextMutationOptions {
  openSidebar?: boolean;
}

export interface AgentChatContextRemoveOptions extends AgentChatContextMutationOptions {
  key: string;
}

const AGENT_CHAT_MESSAGE_TYPE = "agentNative.submitChat";
export const AGENT_CHAT_CONTEXT_STATE_KEY = "agent-chat-context";
export const AGENT_CHAT_CONTEXT_CHANGED_EVENT =
  "agentNative.chatContextChanged";
export const AGENT_CHAT_SET_CONTEXT_MESSAGE_TYPE = "agentNative.setChatContext";
export const AGENT_CHAT_REMOVE_CONTEXT_MESSAGE_TYPE =
  "agentNative.removeChatContext";
export const AGENT_CHAT_CLEAR_CONTEXT_MESSAGE_TYPE =
  "agentNative.clearChatContext";
export const AGENT_CHAT_INSERT_REFERENCE_MESSAGE_TYPE =
  "agentNative.insertComposerReference";
export const AGENT_CHAT_INSERT_REFERENCE_EVENT =
  "agentNative:insert-composer-reference";
const AGENT_PANEL_PREPARE_EVENT = "agent-panel:prepare";

export const AGENT_CHAT_SUBMIT_RESULT_EVENT = "agentNative.chatSubmitResult";
export const AGENT_CHAT_SUBMIT_TARGET_EVENT = "agentNative.chatSubmitTarget";
export const AGENT_CHAT_COMPOSER_SUBMIT_EVENT =
  "agentNative.chatComposerSubmit";

export interface AgentChatSubmitResult {
  submitMessageId: string;
  delivered: boolean;
  reason?: string;
}

export interface AgentChatSubmitTarget {
  submitMessageId: string;
  tabId: string;
}

export interface AgentChatSubmitRoute {
  tabId: string;
  /** The conversation thread, when the chat that routed the submit knows it. */
  threadId: string | null;
}

const SUBMIT_ROUTE_HISTORY_LIMIT = 100;
const submitRoutes = new Map<string, AgentChatSubmitRoute>();

export function reportAgentChatSubmitTarget(
  submitMessageId: string | undefined,
  tabId: string,
  options: { threadId?: string } = {},
): void {
  if (!submitMessageId || !tabId || typeof window === "undefined") return;
  submitRoutes.delete(submitMessageId);
  submitRoutes.set(submitMessageId, {
    tabId,
    threadId: options.threadId?.trim() || null,
  });
  if (submitRoutes.size > SUBMIT_ROUTE_HISTORY_LIMIT) {
    const oldest = submitRoutes.keys().next().value;
    if (oldest !== undefined) submitRoutes.delete(oldest);
  }
  window.dispatchEvent(
    new CustomEvent<AgentChatSubmitTarget>(AGENT_CHAT_SUBMIT_TARGET_EVENT, {
      detail: { submitMessageId, tabId },
    }),
  );
}

/**
 * Where a submission was routed. The target event fires once, often before a
 * lazily loaded route that tracks the submission has mounted, so late
 * listeners read it here instead of waiting for an event that already passed.
 */
export function getAgentChatSubmitTarget(
  submitMessageId: string,
): AgentChatSubmitRoute | null {
  return submitRoutes.get(submitMessageId) ?? null;
}

export function reportAgentChatSubmitResult(
  submitMessageId: string | undefined,
  delivered: boolean,
  reason?: string,
): void {
  if (
    !submitMessageId ||
    cancelledSubmitIds.has(submitMessageId) ||
    typeof window === "undefined"
  ) {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<AgentChatSubmitResult>(AGENT_CHAT_SUBMIT_RESULT_EVENT, {
      detail: { submitMessageId, delivered, reason },
    }),
  );
}

export interface AgentChatComposerSubmit {
  /** Names this send for a later withdrawal. */
  id: string;
  text: string;
  tabId?: string | undefined;
  threadId?: string | null | undefined;
  /** The last few exchanges before this send, so a host can read follow-ups. */
  previousTurn?: string | undefined;
  /** Sent while a run was active, so it waits behind that run. */
  queued?: boolean | undefined;
  /** The send with this id never reached the thread. */
  withdrawn?: boolean | undefined;
}

let composerSubmitCount = 0;

/**
 * Announces a visible send before the agent client accepts it, so a host can
 * start work alongside the turn. Returns the send's id, or null when nothing
 * was announced.
 */
export function reportAgentChatComposerSubmit(
  detail: Omit<AgentChatComposerSubmit, "id" | "withdrawn">,
): string | null {
  if (typeof window === "undefined" || !detail.text.trim()) return null;
  composerSubmitCount += 1;
  const id = `composer-submit-${composerSubmitCount}`;
  window.dispatchEvent(
    new CustomEvent<AgentChatComposerSubmit>(AGENT_CHAT_COMPOSER_SUBMIT_EVENT, {
      detail: { ...detail, id },
    }),
  );
  return id;
}

/** Tells hosts that an announced send was rejected before it reached the thread. */
export function withdrawAgentChatComposerSubmit(id: string | null): void {
  if (typeof window === "undefined" || !id) return;
  window.dispatchEvent(
    new CustomEvent<AgentChatComposerSubmit>(AGENT_CHAT_COMPOSER_SUBMIT_EVENT, {
      detail: { id, text: "", withdrawn: true },
    }),
  );
}

export function subscribeAgentChatComposerSubmit(
  listener: (detail: AgentChatComposerSubmit) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handleEvent = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (
      typeof detail === "object" &&
      detail !== null &&
      typeof (detail as { id?: unknown }).id === "string" &&
      typeof (detail as { text?: unknown }).text === "string"
    ) {
      listener(detail as AgentChatComposerSubmit);
    }
  };
  window.addEventListener(AGENT_CHAT_COMPOSER_SUBMIT_EVENT, handleEvent);
  return () =>
    window.removeEventListener(AGENT_CHAT_COMPOSER_SUBMIT_EVENT, handleEvent);
}

const PREVIOUS_TURN_EXCHANGES = 3;
const PREVIOUS_TURN_MESSAGE_CHARS = 230;

/**
 * The last three exchanges as "User:"/"Assistant:" lines, clipped, or
 * undefined before the first reply.
 */
export function agentChatPreviousTurnText(
  messages: ReadonlyArray<{ readonly role: string; readonly text: string }>,
): string | undefined {
  const lines: string[] = [];
  let exchanges = 0;
  let awaitingAsk = false;
  for (const message of [...messages].reverse()) {
    const text = message.text.trim();
    if (message.role === "assistant") {
      if (exchanges >= PREVIOUS_TURN_EXCHANGES) break;
      exchanges += 1;
      awaitingAsk = true;
      if (text) {
        lines.unshift(
          `Assistant: ${text.slice(0, PREVIOUS_TURN_MESSAGE_CHARS)}`,
        );
      }
    } else if (message.role === "user" && text && awaitingAsk) {
      awaitingAsk = false;
      lines.unshift(`User: ${text.slice(0, PREVIOUS_TURN_MESSAGE_CHARS)}`);
    }
  }
  return lines.length ? lines.join("\n") : undefined;
}

let agentChatContextState: AgentChatContextState = {
  items: [],
  updatedAt: 0,
};
let pendingAgentChatContextPersistence: Promise<void> = Promise.resolve();
// Keys a synchronous call removed while a persisted write was in flight, so
// the write doesn't add them back. Only one persisted write runs at a time.
let agentChatContextRemovedMidWrite: Set<string> | "all" | null = null;
const agentChatContextListeners = new Set<() => void>();
let agentChatContextNotifyQueued = false;

function queueAgentChatContextPersistence<T>(
  operation: () => Promise<T>,
): Promise<T> {
  const mutation = pendingAgentChatContextPersistence.then(operation);
  pendingAgentChatContextPersistence = mutation.then(
    () => undefined,
    () => undefined,
  );
  return mutation;
}

if (typeof window !== "undefined") {
  window.addEventListener("message", (event) => {
    if (!isTrustedFrameMessage(event) && !isTrustedBuilderMessage(event)) {
      return;
    }
    if (event.data?.type === "agentNative.submitChatResult") {
      if (
        window.parent === window ||
        event.source !== window.parent ||
        event.origin !== getFrameOrigin()
      ) {
        return;
      }
      const data = event.data.data;
      if (
        data &&
        typeof data.submitMessageId === "string" &&
        typeof data.delivered === "boolean"
      ) {
        reportAgentChatSubmitResult(
          data.submitMessageId,
          data.delivered,
          typeof data.reason === "string" ? data.reason : undefined,
        );
      }
      return;
    }
    if (
      event.data?.type === "agentNative.chatRunning" ||
      event.data?.type === "builder.chatRunning"
    ) {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: event.data.detail ?? event.data.data,
        }),
      );
    }
  });
}

export function generateTabId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function generateAgentChatSubmitMessageId(): string {
  return `submit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface BufferedSelfSubmit {
  id: string;
  data: Record<string, unknown>;
  at: number;
}

const SELF_SUBMIT_BUFFER_TTL_MS = 8000;
const bufferedSelfSubmits: BufferedSelfSubmit[] = [];
const claimedSubmitIds = new Set<string>();
const cancelledSubmitIds = new Set<string>();

interface BufferedOpenRequest extends BufferedAgentChatOpenRequest {
  at: number;
}

const OPEN_REQUEST_BUFFER_TTL_MS = 8000;
const bufferedOpenRequests: BufferedOpenRequest[] = [];
const claimedOpenRequestIds = new Set<string>();

function pruneSelfSubmitBuffer(now: number): void {
  for (let i = bufferedSelfSubmits.length - 1; i >= 0; i -= 1) {
    if (now - bufferedSelfSubmits[i].at > SELF_SUBMIT_BUFFER_TTL_MS) {
      const [removed] = bufferedSelfSubmits.splice(i, 1);
      if (removed) claimedSubmitIds.delete(removed.id);
    }
  }
}

function bufferSelfSubmit(data: Record<string, unknown>): void {
  const id =
    typeof data.submitMessageId === "string" ? data.submitMessageId : undefined;
  if (!id) return;
  const now = Date.now();
  pruneSelfSubmitBuffer(now);
  bufferedSelfSubmits.push({ id, data, at: now });
}

export function cancelAgentChatSubmit(id: string | undefined): void {
  if (!id) return;
  cancelledSubmitIds.add(id);
  claimedSubmitIds.add(id);
  for (let index = bufferedSelfSubmits.length - 1; index >= 0; index -= 1) {
    if (bufferedSelfSubmits[index]?.id === id) {
      bufferedSelfSubmits.splice(index, 1);
    }
  }
}

export function isAgentChatSubmitCancelled(id: string | undefined): boolean {
  return Boolean(id && cancelledSubmitIds.has(id));
}

function pruneOpenRequestBuffer(now: number): void {
  for (let i = bufferedOpenRequests.length - 1; i >= 0; i -= 1) {
    if (now - bufferedOpenRequests[i].at > OPEN_REQUEST_BUFFER_TTL_MS) {
      const [removed] = bufferedOpenRequests.splice(i, 1);
      if (removed) claimedOpenRequestIds.delete(removed.id);
    }
  }
}

function bufferOpenRequest(
  eventType: BufferedAgentChatOpenRequest["eventType"],
  detail: AgentChatOpenThreadRequest | AgentChatOpenTaskRequest,
): BufferedOpenRequest {
  const now = Date.now();
  pruneOpenRequestBuffer(now);
  const id = `open-${now}-${Math.random().toString(36).slice(2, 8)}`;
  const entry: BufferedOpenRequest = {
    id,
    eventType,
    detail: { ...detail, openRequestId: id },
    at: now,
  };
  bufferedOpenRequests.push(entry);
  return entry;
}

export function drainBufferedAgentChatSubmits(): Array<
  Record<string, unknown>
> {
  pruneSelfSubmitBuffer(Date.now());
  return bufferedSelfSubmits
    .filter((entry) => !claimedSubmitIds.has(entry.id))
    .map((entry) => entry.data);
}

export function claimAgentChatSubmit(id: string | undefined): boolean {
  if (!id) return true;
  if (cancelledSubmitIds.has(id)) return false;
  if (claimedSubmitIds.has(id)) return false;
  claimedSubmitIds.add(id);
  return true;
}

export function drainBufferedAgentChatOpenRequests(): BufferedAgentChatOpenRequest[] {
  pruneOpenRequestBuffer(Date.now());
  return bufferedOpenRequests
    .filter((entry) => !claimedOpenRequestIds.has(entry.id))
    .map(({ id, eventType, detail }) => ({ id, eventType, detail }));
}

export function claimAgentChatOpenRequest(id: unknown): boolean {
  if (typeof id !== "string" || !id) return true;
  if (claimedOpenRequestIds.has(id)) return false;
  claimedOpenRequestIds.add(id);
  return true;
}

export function _resetAgentChatSubmitBufferForTests(): void {
  bufferedSelfSubmits.length = 0;
  claimedSubmitIds.clear();
  cancelledSubmitIds.clear();
  bufferedOpenRequests.length = 0;
  claimedOpenRequestIds.clear();
}

export function normalizeAgentChatContextItem(
  item: unknown,
): AgentChatContextItem | null {
  if (typeof item !== "object" || item === null) return null;
  const candidate = item as Partial<AgentChatContextItem>;
  if (
    typeof candidate.key !== "string" ||
    typeof candidate.context !== "string" ||
    typeof candidate.title !== "string"
  ) {
    return null;
  }
  const key = candidate.key.trim();
  const context = candidate.context.trim();
  if (!key || !context) return null;
  const contextNamespace =
    typeof candidate.contextNamespace === "string"
      ? candidate.contextNamespace.trim()
      : "";
  const targetThreadId =
    typeof candidate.targetThreadId === "string"
      ? candidate.targetThreadId.trim()
      : "";
  return {
    key,
    title: candidate.title.trim() || key,
    context,
    ...(contextNamespace ? { contextNamespace } : {}),
    ...(targetThreadId ? { targetThreadId } : {}),
    ...(typeof candidate.stagingId === "string"
      ? { stagingId: candidate.stagingId }
      : {}),
  };
}

export function filterAgentChatContextItems(
  items: readonly AgentChatContextItem[],
  contextNamespace?: string | null,
  threadId?: string | null,
): AgentChatContextItem[] {
  const namespace = contextNamespace?.trim();
  return items.filter(
    (item) =>
      (!item.targetThreadId || item.targetThreadId === threadId?.trim()) &&
      (!item.contextNamespace || item.contextNamespace.trim() === namespace),
  );
}

export function normalizeAgentChatContextItems(
  items: unknown,
): AgentChatContextItem[] {
  if (!Array.isArray(items)) return [];
  const deduped = new Map<string, AgentChatContextItem>();
  for (const rawItem of items) {
    const item = normalizeAgentChatContextItem(rawItem);
    if (!item) continue;
    deduped.set(item.key, item);
  }
  return [...deduped.values()];
}

function normalizeAgentChatContextState(
  value: unknown,
): AgentChatContextState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as {
    value?: unknown;
    items?: unknown;
    updatedAt?: unknown;
  };
  const candidate =
    raw.value && typeof raw.value === "object"
      ? (raw.value as { items?: unknown; updatedAt?: unknown })
      : raw;
  const items = normalizeAgentChatContextItems(candidate.items);
  return {
    items,
    updatedAt:
      typeof candidate.updatedAt === "number" ? candidate.updatedAt : 0,
  };
}

function withReplacedAgentChatContextItem(
  items: readonly AgentChatContextItem[],
  item: AgentChatContextItem,
): AgentChatContextItem[] {
  const index = items.findIndex((current) => current.key === item.key);
  if (index === -1) return [...items, item];
  return items.map((current, currentIndex) =>
    currentIndex === index ? item : current,
  );
}

function sameAgentChatContextItem(
  a: AgentChatContextItem | undefined,
  b: AgentChatContextItem | undefined,
): boolean {
  if (!a || !b) return a === b;
  return (
    a.key === b.key &&
    a.title === b.title &&
    a.context === b.context &&
    a.contextNamespace === b.contextNamespace &&
    a.targetThreadId === b.targetThreadId &&
    a.stagingId === b.stagingId
  );
}

function notifyAgentChatContextListeners(): void {
  if (agentChatContextNotifyQueued) return;
  agentChatContextNotifyQueued = true;
  const notify = () => {
    agentChatContextNotifyQueued = false;
    for (const listener of Array.from(agentChatContextListeners)) listener();
  };
  if (typeof queueMicrotask === "function") {
    queueMicrotask(notify);
  } else {
    setTimeout(notify, 0);
  }
}

// Saved through the ordered app-state writer, like the persisted calls, so a
// save made earlier can't land after a later one and replace it.
function persistAgentChatContextState(
  state: AgentChatContextState,
  unchanged: boolean,
): void {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  if (unchanged) {
    // A synchronous publish is best effort. Never fall back to a blind save.
    void persistUnchangedAgentChatContext(state).catch(() => {});
    return;
  }
  writeClientAppState(AGENT_CHAT_CONTEXT_STATE_KEY, state, {
    keepalive: true,
    requestSource: getBrowserTabId(),
  }).catch(() => {});
}

// A republish can be the first save after persist:false. Only fill in a
// missing or older snapshot, and never race a peer with an unconditional PUT.
async function persistUnchangedAgentChatContext(
  state: AgentChatContextState,
): Promise<void> {
  const scope = currentSessionScope();
  const stored = await readClientAppState<Record<string, unknown>>(
    AGENT_CHAT_CONTEXT_STATE_KEY,
  );
  if (scope !== currentSessionScope() || state !== agentChatContextState)
    return;
  if (
    stored !== null &&
    (!Array.isArray(stored.items) ||
      typeof stored.updatedAt !== "number" ||
      !Number.isFinite(stored.updatedAt) ||
      stored.updatedAt >= state.updatedAt)
  )
    return;
  await compareAndSetClientAppState(
    AGENT_CHAT_CONTEXT_STATE_KEY,
    stored,
    { ...state },
    { keepalive: true, requestSource: getBrowserTabId() },
  );
}

export function publishAgentChatContextItems(
  items: readonly AgentChatContextItem[],
  options?: { persist?: boolean; updatedAt?: number },
): AgentChatContextState {
  const next: AgentChatContextState = {
    items: normalizeAgentChatContextItems([...items]),
    updatedAt: options?.updatedAt ?? Date.now(),
  };
  if (next.updatedAt < agentChatContextState.updatedAt) {
    return agentChatContextState;
  }
  const unchanged =
    next.items.length === agentChatContextState.items.length &&
    next.items.every((item, index) =>
      sameAgentChatContextItem(item, agentChatContextState.items[index]),
    );
  if (unchanged) {
    if (
      options?.updatedAt === undefined ||
      next.updatedAt === agentChatContextState.updatedAt
    ) {
      if (options?.persist !== false) {
        persistAgentChatContextState(agentChatContextState, true);
      }
      return agentChatContextState;
    }
    next.items = agentChatContextState.items;
  }
  agentChatContextState = next;
  notifyAgentChatContextListeners();
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(AGENT_CHAT_CONTEXT_CHANGED_EVENT, {
        detail: next,
      }),
    );
  }
  if (options?.persist !== false) {
    persistAgentChatContextState(next, unchanged);
  }
  return next;
}

export function getAgentChatContextState(): AgentChatContextState {
  return agentChatContextState;
}

export function listAgentChatContext(): AgentChatContextItem[] {
  return [...agentChatContextState.items];
}

export function subscribeAgentChatContext(listener: () => void): () => void {
  agentChatContextListeners.add(listener);
  return () => {
    agentChatContextListeners.delete(listener);
  };
}

export async function refreshAgentChatContext(): Promise<AgentChatContextState> {
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return agentChatContextState;
  }
  try {
    const raw = await readClientAppState(AGENT_CHAT_CONTEXT_STATE_KEY);
    if (raw === null) return agentChatContextState;
    const state = normalizeAgentChatContextState(raw);
    if (!state) return agentChatContextState;
    return publishAgentChatContextItems(state.items, {
      persist: false,
      updatedAt: state.updatedAt,
    });
  } catch {
    return agentChatContextState;
  }
}

export function formatAgentChatContextItemsForPrompt(
  items: readonly AgentChatContextItem[],
): string {
  const normalized = items
    .map(normalizeAgentChatContextItem)
    .filter((item): item is AgentChatContextItem => item !== null);
  const preamble = formatAgentSelectionPreamble(normalized);
  return [
    ...(preamble ? [preamble] : []),
    ...normalized.map((item) => [`## ${item.title}`, item.context].join("\n")),
  ].join("\n\n");
}

function normalizeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const normalized = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeMetadata(
  value: unknown,
): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function normalizeMentionItemMedia(
  value: unknown,
): AgentComposerReference["media"] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const candidate = value as Record<string, unknown>;
  if (candidate.type === "none") return { type: "none" };
  const backgroundColor =
    typeof candidate.backgroundColor === "string"
      ? candidate.backgroundColor.trim()
      : "";
  if (candidate.type === "text") {
    const text =
      typeof candidate.text === "string" ? candidate.text.trim() : "";
    if (!text) return undefined;
    return {
      type: "text",
      text,
      ...(backgroundColor ? { backgroundColor } : {}),
    };
  }
  if (candidate.type === "image") {
    const src = typeof candidate.src === "string" ? candidate.src.trim() : "";
    if (!src) return undefined;
    const fit = candidate.fit === "cover" ? "cover" : "contain";
    return {
      type: "image",
      src,
      fit,
      ...(backgroundColor ? { backgroundColor } : {}),
    };
  }
  return undefined;
}

function normalizeAgentComposerReferenceInternal(
  value: unknown,
  depth: number,
): AgentComposerReference | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Partial<AgentComposerReference>;
  const label =
    typeof candidate.label === "string" ? candidate.label.trim() : "";
  const refType =
    typeof candidate.refType === "string" ? candidate.refType.trim() : "";
  if (!label || !refType) return null;
  const normalized: AgentComposerReference = {
    label,
    icon:
      typeof candidate.icon === "string" && candidate.icon.trim()
        ? candidate.icon.trim()
        : undefined,
    source:
      typeof candidate.source === "string" && candidate.source.trim()
        ? candidate.source.trim()
        : undefined,
    refType,
    refId:
      typeof candidate.refId === "string" && candidate.refId.trim()
        ? candidate.refId.trim()
        : null,
    refPath:
      typeof candidate.refPath === "string" && candidate.refPath.trim()
        ? candidate.refPath.trim()
        : null,
  };
  const slotKey =
    typeof candidate.slotKey === "string" ? candidate.slotKey.trim() : "";
  if (slotKey) normalized.slotKey = slotKey;
  const slotLabel =
    typeof candidate.slotLabel === "string" ? candidate.slotLabel.trim() : "";
  if (slotLabel) normalized.slotLabel = slotLabel;
  const media = normalizeMentionItemMedia(candidate.media);
  if (media) normalized.media = media;
  const metadata = normalizeMetadata(candidate.metadata);
  if (metadata) normalized.metadata = metadata;
  const clearsSlots = normalizeStringArray(candidate.clearsSlots);
  if (clearsSlots) normalized.clearsSlots = clearsSlots;
  if (depth < 3 && Array.isArray(candidate.relatedReferences)) {
    const relatedReferences = candidate.relatedReferences
      .map((item) => normalizeAgentComposerReferenceInternal(item, depth + 1))
      .filter((item): item is AgentComposerReference => item !== null);
    if (relatedReferences.length > 0) {
      normalized.relatedReferences = relatedReferences;
    }
  }
  return normalized;
}

export function normalizeAgentComposerReference(
  value: unknown,
): AgentComposerReference | null {
  return normalizeAgentComposerReferenceInternal(value, 0);
}

function postAgentChatContextMessage(
  type:
    | typeof AGENT_CHAT_SET_CONTEXT_MESSAGE_TYPE
    | typeof AGENT_CHAT_REMOVE_CONTEXT_MESSAGE_TYPE
    | typeof AGENT_CHAT_CLEAR_CONTEXT_MESSAGE_TYPE,
  data: unknown,
  options: { openSidebar: boolean },
): void {
  if (typeof window === "undefined") return;

  const shouldForwardOpenSidebar =
    (type === AGENT_CHAT_SET_CONTEXT_MESSAGE_TYPE &&
      options.openSidebar === false) ||
    (type !== AGENT_CHAT_SET_CONTEXT_MESSAGE_TYPE &&
      options.openSidebar === true);
  const payloadData =
    shouldForwardOpenSidebar && typeof data === "object" && data !== null
      ? {
          ...(data as Record<string, unknown>),
          openSidebar: options.openSidebar,
        }
      : data;
  const payload = { type, data: payloadData };
  const targetSelf = isInBuilderFrame() || isDirectMcpAppEmbedSession();
  const target = targetSelf
    ? window
    : window.parent !== window
      ? window.parent
      : window;
  const targetOrigin = targetSelf
    ? window.location.origin
    : getFramePostMessageTargetOrigin() || window.location.origin;

  if (options.openSidebar) {
    window.dispatchEvent(
      new CustomEvent("agent-panel:set-mode", {
        detail: { mode: "chat" },
      }),
    );
    window.dispatchEvent(new CustomEvent("agent-panel:open"));
  } else {
    window.dispatchEvent(new CustomEvent(AGENT_PANEL_PREPARE_EVENT));
  }

  const postToTarget = () => target.postMessage(payload, targetOrigin);
  if (target === window) {
    setTimeout(postToTarget, 0);
  } else {
    postToTarget();
  }
}

function postAgentChatReferenceMessage(
  payload: AgentComposerReferenceInsertPayload,
  options: { openSidebar: boolean },
): void {
  if (typeof window === "undefined") return;

  const message = {
    type: AGENT_CHAT_INSERT_REFERENCE_MESSAGE_TYPE,
    data: payload,
  };
  const targetSelf = isInBuilderFrame() || isDirectMcpAppEmbedSession();
  const target = targetSelf
    ? window
    : window.parent !== window
      ? window.parent
      : window;
  const targetOrigin = targetSelf
    ? window.location.origin
    : getFramePostMessageTargetOrigin() || window.location.origin;

  if (options.openSidebar) {
    window.dispatchEvent(
      new CustomEvent("agent-panel:set-mode", {
        detail: { mode: "chat" },
      }),
    );
    window.dispatchEvent(new CustomEvent("agent-panel:open"));
  } else {
    window.dispatchEvent(new CustomEvent(AGENT_PANEL_PREPARE_EVENT));
  }

  window.dispatchEvent(
    new CustomEvent(AGENT_CHAT_INSERT_REFERENCE_EVENT, {
      detail: payload,
    }),
  );

  const postToTarget = () => target.postMessage(message, targetOrigin);
  if (target === window) {
    setTimeout(postToTarget, 0);
  } else {
    postToTarget();
  }
}

function openAgentPanelForChat(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-panel:set-mode", {
      detail: { mode: "chat" },
    }),
  );
  window.dispatchEvent(new CustomEvent("agent-panel:open"));
}

function dispatchBufferedOpenRequest(entry: BufferedOpenRequest): void {
  if (typeof window === "undefined") return;
  const dispatch = () => {
    window.dispatchEvent(
      new CustomEvent(entry.eventType, { detail: entry.detail }),
    );
  };
  setTimeout(dispatch, 0);
}

export function requestAgentChatThreadOpen(
  detail: AgentChatOpenThreadRequest,
): void {
  if (typeof window === "undefined" || !detail.threadId.trim()) return;
  openAgentPanelForChat();
  dispatchBufferedOpenRequest(
    bufferOpenRequest("agent-chat:open-thread", {
      ...detail,
      threadId: detail.threadId.trim(),
      ...(detail.prefill?.trim() ? { prefill: detail.prefill } : {}),
    }),
  );
}

export function requestAgentTaskOpen(detail: AgentChatOpenTaskRequest): void {
  if (typeof window === "undefined" || !detail.threadId.trim()) return;
  openAgentPanelForChat();
  const parentThreadId = detail.parentThreadId?.trim();
  dispatchBufferedOpenRequest(
    bufferOpenRequest("agent-task-open", {
      ...detail,
      threadId: detail.threadId.trim(),
      ...(parentThreadId ? { parentThreadId } : {}),
    }),
  );
}

function isMcpAppChatBridgeEnabled(): boolean {
  if (typeof window === "undefined" || window.parent === window) return false;
  if (readEmbedMcpChatBridgeFlagFromUrl()) markEmbedMcpChatBridgeActive();
  return isEmbedMcpChatBridgeActive() && isEmbedAuthActive();
}

function isDirectMcpAppEmbedSession(): boolean {
  if (typeof window === "undefined" || window.parent === window) return false;
  if (readEmbedMcpChatBridgeFlagFromUrl()) markEmbedMcpChatBridgeActive();
  return isEmbedAuthActive() && !isEmbedMcpChatBridgeActive();
}

function hasMcpAppLocalPayload(
  opts: Pick<
    AgentChatMessage,
    | "actionScope"
    | "attachments"
    | "effort"
    | "engine"
    | "images"
    | "instructions"
    | "model"
    | "newTab"
    | "preset"
    | "projectSlug"
    | "referenceImagePaths"
    | "references"
    | "reuseEmptyTab"
    | "submitMessageId"
    | "tabId"
    | "targetTabId"
    | "uploadedReferenceImages"
    | "usageLabel"
    | "approvedToolCalls"
  >,
  additionalSubmitMessageId?: string,
): boolean {
  return Boolean(
    opts.attachments?.length ||
    opts.images?.length ||
    opts.references?.length ||
    opts.referenceImagePaths?.length ||
    opts.uploadedReferenceImages?.length ||
    opts.usageLabel ||
    opts.actionScope ||
    opts.projectSlug ||
    opts.instructions ||
    opts.model ||
    opts.engine ||
    opts.effort ||
    opts.newTab ||
    opts.reuseEmptyTab ||
    opts.submitMessageId ||
    additionalSubmitMessageId ||
    opts.tabId ||
    opts.targetTabId ||
    opts.preset ||
    opts.approvedToolCalls?.length,
  );
}

const MAX_MCP_APP_IMAGE_BYTES = 10 * 1024 * 1024;

function imageContentFromBase64(
  mimeType: string,
  data: string,
): McpAppModelContextContentPart | null {
  const normalizedMimeType = mimeType.toLowerCase();
  if (
    ![
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/gif",
      "image/webp",
    ].includes(normalizedMimeType)
  ) {
    return null;
  }
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      data,
    ) ||
    data.length === 0 ||
    (data.length * 3) / 4 > MAX_MCP_APP_IMAGE_BYTES
  ) {
    return null;
  }
  return {
    type: "image",
    data,
    mimeType:
      normalizedMimeType === "image/jpg" ? "image/jpeg" : normalizedMimeType,
  };
}

export function imageContentFromDataUrl(
  dataUrl: string,
): McpAppModelContextContentPart | null {
  const parsed = parseBase64DataUrl(dataUrl);
  return parsed ? imageContentFromBase64(parsed.mediaType, parsed.data) : null;
}

function mcpAppHostContent(
  opts: AgentChatMessage,
): McpAppModelContextContentPart[] | undefined | null {
  const content: McpAppModelContextContentPart[] = [];
  for (const image of opts.images ?? []) {
    const imageContent = imageContentFromDataUrl(image);
    if (!imageContent) return null;
    content.push(imageContent);
  }
  for (const attachment of opts.attachments ?? []) {
    if (attachment.displayOnly) continue;
    if (attachment.type === "image" && attachment.data) {
      const imageContent = attachment.data.startsWith("data:")
        ? imageContentFromDataUrl(attachment.data)
        : imageContentFromBase64(attachment.contentType ?? "", attachment.data);
      if (!imageContent) return null;
      content.push(imageContent);
      continue;
    }
    if (attachment.type === "text" && typeof attachment.text === "string") {
      content.push({
        type: "text",
        text: `Attachment: ${attachment.name}\n${attachment.text}`,
      });
      continue;
    }
    return null;
  }
  return content.length ? content : undefined;
}

function hasMcpAppLocalOnlySemantics(
  opts: AgentChatMessage,
  content: McpAppModelContextContentPart[] | undefined | null,
): boolean {
  return Boolean(
    content === null ||
    opts.references?.length ||
    opts.referenceImagePaths?.length ||
    opts.uploadedReferenceImages?.length ||
    opts.usageLabel ||
    opts.actionScope ||
    opts.projectSlug ||
    opts.instructions ||
    opts.model ||
    opts.engine ||
    opts.effort ||
    opts.reuseEmptyTab ||
    opts.tabId ||
    opts.targetTabId ||
    opts.preset ||
    opts.approvedToolCalls?.length,
  );
}

function routesForcedLocalChatToOpenAiHost(opts: AgentChatMessage): boolean {
  const content = mcpAppHostContent(opts);
  return (
    opts.chatTarget === "local" &&
    opts.submit !== false &&
    opts.background !== true &&
    isMcpAppChatBridgeEnabled() &&
    isOpenAiMcpAppHost() &&
    !hasMcpAppLocalOnlySemantics(opts, content) &&
    !routesToCodeFrame(opts) &&
    !keepsApprovalInAppChat(opts)
  );
}

function dispatchAgentChatRunning(isRunning: boolean, tabId?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agentNative.chatRunning", {
      detail: {
        isRunning,
        ...(tabId ? { tabId } : {}),
        browserTabId: getBrowserTabId(),
      },
    }),
  );
}

function normalizeAgentChatRequestMode(
  value: unknown,
): AgentChatRequestMode | undefined {
  return value === "act" || value === "plan" ? value : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export interface ParsedSubmitChat {
  message: string;
  context?: string;
  contextLabel?: string;
  actionScope?: AgentActionScope;
  submit: boolean;
  openSidebar?: boolean;
  model?: string;
  engine?: string;
  effort?: unknown;
  newTab?: boolean;
  reuseEmptyTab?: boolean;
  background?: boolean;
  tabId?: string;
  targetTabId?: string;
  images?: string[];
  attachments?: AgentChatAttachment[];
  references?: AgentChatReference[];
  requestMode?: AgentChatRequestMode;
  submitMessageId?: string;
  submissionExpiresAt?: number;
  usageLabel?: string;
  approvedToolCalls?: string[];
  /** The sender's `preset`, reported as the turn's analytics surface. */
  surface?: string;
}

const MAX_SUBMIT_APPROVED_TOOL_CALLS = 200;

function parseSubmitChatApprovedToolCalls(
  value: unknown,
): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const keys = value
    .filter(
      (key): key is string => typeof key === "string" && key.trim().length > 0,
    )
    .slice(0, MAX_SUBMIT_APPROVED_TOOL_CALLS);
  return keys.length > 0 ? keys : undefined;
}

function parseSubmitChatAttachments(
  value: unknown,
): AgentChatAttachment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const attachments = value
    .filter((item): item is Record<string, unknown> => {
      return Boolean(item) && typeof item === "object";
    })
    .map((item) => {
      const type = typeof item.type === "string" ? item.type : "file";
      const name = typeof item.name === "string" ? item.name : "attachment";
      const attachment: AgentChatAttachment = { type, name };
      const metadata = normalizeMetadata(item.metadata);
      const contentlessPastedText =
        name.startsWith("pasted-text-") &&
        !item.data &&
        !item.url &&
        !item.text &&
        item.storageRequired !== true &&
        item.storageUploadFailed !== true;
      if (
        item.displayOnly === true ||
        metadata?.displayOnly === true ||
        contentlessPastedText
      ) {
        attachment.displayOnly = true;
      }
      for (const key of [
        "data",
        "url",
        "uploadProvider",
        "securityNote",
        "contentType",
        "text",
      ] as const) {
        if (typeof item[key] === "string") attachment[key] = item[key];
      }
      for (const key of [
        "referenceOnly",
        "storageRequired",
        "storageUploadFailed",
        "storageReconnectRequired",
      ] as const) {
        if (typeof item[key] === "boolean") attachment[key] = item[key];
      }
      return attachment;
    });
  return attachments.length > 0 ? attachments : undefined;
}

export function parseSubmitChatMessage(
  event: MessageEvent,
): ParsedSubmitChat | null {
  const envelope =
    event.data && typeof event.data === "object"
      ? (event.data as { type?: unknown; data?: unknown })
      : null;
  if (!envelope || envelope.type !== AGENT_CHAT_MESSAGE_TYPE) return null;
  const raw =
    envelope.data && typeof envelope.data === "object"
      ? (envelope.data as Record<string, unknown>)
      : null;
  if (!raw) return null;
  const message = typeof raw.message === "string" ? raw.message : "";
  if (!message) return null;
  const imageSources = [
    ...(Array.isArray(raw.images) ? raw.images : []),
    ...(Array.isArray(raw.referenceImagePaths) ? raw.referenceImagePaths : []),
    ...(Array.isArray(raw.uploadedReferenceImages)
      ? raw.uploadedReferenceImages
      : []),
  ].filter(
    (image): image is string =>
      typeof image === "string" && image.trim().length > 0,
  );
  const images =
    imageSources.length > 0 ? [...new Set(imageSources)] : undefined;
  const hasActionScope = Object.prototype.hasOwnProperty.call(
    raw,
    "actionScope",
  );
  const hasSubmissionExpiresAt = Object.prototype.hasOwnProperty.call(
    raw,
    "submissionExpiresAt",
  );
  const actionScope = hasActionScope
    ? tryNormalizeAgentActionScope(raw.actionScope)
    : undefined;
  if (hasActionScope && !actionScope) return null;
  if (
    hasSubmissionExpiresAt &&
    (typeof raw.submissionExpiresAt !== "number" ||
      !Number.isFinite(raw.submissionExpiresAt))
  ) {
    return null;
  }
  return {
    message,
    context: typeof raw.context === "string" ? raw.context : undefined,
    contextLabel: nonEmptyString(raw.contextLabel),
    ...(actionScope ? { actionScope } : {}),
    submit: raw.submit !== false,
    openSidebar:
      typeof raw.openSidebar === "boolean" ? raw.openSidebar : undefined,
    model: nonEmptyString(raw.model),
    engine: nonEmptyString(raw.engine),
    effort: raw.effort,
    newTab: typeof raw.newTab === "boolean" ? raw.newTab : undefined,
    reuseEmptyTab:
      typeof raw.reuseEmptyTab === "boolean" ? raw.reuseEmptyTab : undefined,
    background:
      typeof raw.background === "boolean" ? raw.background : undefined,
    tabId: typeof raw.tabId === "string" ? raw.tabId : undefined,
    targetTabId: nonEmptyString(raw.targetTabId),
    images,
    attachments: parseSubmitChatAttachments(raw.attachments),
    ...(raw.references === undefined
      ? {}
      : {
          references: parseAgentChatReferences(raw.references),
        }),
    requestMode: normalizeAgentChatRequestMode(raw.requestMode ?? raw.mode),
    submitMessageId:
      typeof raw.submitMessageId === "string" ? raw.submitMessageId : undefined,
    ...(hasSubmissionExpiresAt
      ? { submissionExpiresAt: raw.submissionExpiresAt as number }
      : {}),
    usageLabel: nonEmptyString(raw.usageLabel),
    approvedToolCalls:
      typeof window !== "undefined" && event.origin === window.location.origin
        ? parseSubmitChatApprovedToolCalls(raw.approvedToolCalls)
        : undefined,
    surface: nonEmptyString(raw.preset),
  };
}

function keepsApprovalInAppChat(
  opts: Pick<AgentChatMessage, "approvedToolCalls">,
): boolean {
  if (!opts.approvedToolCalls?.length) return false;
  return (
    isInBuilderFrame() ||
    isMcpAppChatBridgeEnabled() ||
    isDirectMcpAppEmbedSession()
  );
}

export function routesToCodeFrame(
  opts: Pick<AgentChatMessage, "type" | "requiresCode" | "approvedToolCalls">,
): boolean {
  if (opts.type !== "code" && opts.requiresCode !== true) return false;
  return !keepsApprovalInAppChat(opts);
}

/** A send that delivers a non-blank prompt; only these count as a turn. */
function submitsMessage(opts: AgentChatMessage): boolean {
  return opts.submit !== false && !!opts.message.trim();
}

/** A submitted prompt that leaves this page for Builder or an MCP host. */
function trackRoutedSend(
  opts: AgentChatMessage,
  routedTo: "builder" | "mcp_host" | "desktop_host",
  submitMessageId: string | undefined,
  requestMode: string | undefined,
): void {
  // Typed as a string, but JS callers reach this too; a tracker never throws.
  if (typeof opts.message !== "string" || !submitsMessage(opts)) return;
  trackRoutedTurnSubmitted({
    routedTo,
    surface: opts.preset ?? DEFAULT_TURN_SURFACE,
    submitMessageId,
    requestMode,
    promptForMetadata: opts.message,
  });
}

function submitToHostChatFromAgentChat(
  opts: AgentChatMessage,
  tabId: string,
  submitMessageId: string | undefined,
) {
  const host = getHostChat();
  const requestMode = normalizeAgentChatRequestMode(
    opts.requestMode ?? opts.mode,
  );
  trackRoutedSend(
    opts,
    host === "desktop" ? "desktop_host" : "mcp_host",
    submitMessageId,
    requestMode,
  );
  return submitToHostChat({
    message: opts.message,
    context: opts.context,
    contextLabel: opts.contextLabel,
    submit: opts.submit,
    images: opts.images,
    attachments: opts.attachments,
    mode: requestMode,
    background: opts.background,
    openSidebar: opts.openSidebar,
    submitMessageId,
    tabId,
  });
}

function sendToAgentChatInternal(
  opts: AgentChatMessage,
  forceMcpAppWrapperRelay = false,
): string {
  const tabId = opts.tabId ?? generateTabId();
  if (getHostChat()) {
    void submitToHostChatFromAgentChat(opts, tabId, opts.submitMessageId);
    return tabId;
  }
  const actionScope =
    opts.actionScope === undefined
      ? undefined
      : normalizeAgentActionScope(opts.actionScope);
  const mcpBridgeEnabled = isMcpAppChatBridgeEnabled();
  const mcpAppLocalPayload = mcpBridgeEnabled && hasMcpAppLocalPayload(opts);
  const mcpAppPayloadBlocksCodeRoute =
    mcpBridgeEnabled && hasMcpAppLocalPayload({ ...opts, newTab: false });
  const routesLocalToChatGpt = routesForcedLocalChatToOpenAiHost(opts);
  const isCodeRequest =
    routesToCodeFrame(opts) && !mcpAppPayloadBlocksCodeRoute;
  const localChatTarget =
    (opts.chatTarget === "local" && !routesLocalToChatGpt) ||
    keepsApprovalInAppChat(opts) ||
    (mcpAppLocalPayload && !routesLocalToChatGpt);
  const requestMode = normalizeAgentChatRequestMode(
    opts.requestMode ?? opts.mode,
  );
  if (submitsMessage(opts)) {
    trackEvent("app.first_action", {
      action: "chat_submit",
      surface: opts.preset ?? "chat",
      request_mode: requestMode ?? "default",
      chat_target: opts.chatTarget ?? "auto",
      background: opts.background === true,
    });
  }
  if (isCodeRequest && isInBuilderFrame()) {
    trackRoutedSend(opts, "builder", opts.submitMessageId, requestMode);
    sendToBuilderChat({
      message: opts.message,
      context: opts.context,
      contextLabel: opts.contextLabel,
      submit: opts.submit,
      ...(requestMode ? { mode: requestMode, requestMode } : {}),
    });
    return tabId;
  }

  const submitMessageId =
    opts.submitMessageId ?? generateAgentChatSubmitMessageId();
  const payload = {
    type: AGENT_CHAT_MESSAGE_TYPE,
    data: {
      ...opts,
      ...(actionScope ? { actionScope } : {}),
      tabId,
      submitMessageId,
      ...(requestMode ? { mode: requestMode, requestMode } : {}),
    },
  };

  if (forceMcpAppWrapperRelay && mcpBridgeEnabled) {
    trackRoutedSend(opts, "mcp_host", submitMessageId, requestMode);
    window.parent.postMessage(
      payload,
      getFramePostMessageTargetOrigin() || "*",
    );
    return tabId;
  }

  if (opts.submit !== false && !localChatTarget && mcpBridgeEnabled) {
    trackRoutedSend(opts, "mcp_host", submitMessageId, requestMode);
    if (opts.targetTabId) {
      window.parent.postMessage(
        payload,
        getFramePostMessageTargetOrigin() || "*",
      );
      return tabId;
    }
    const hostContent = mcpAppHostContent(opts);
    const directHostMessage = sendMcpAppHostMessage({
      message: opts.message,
      context: opts.context,
      ...(hostContent
        ? { content: [{ type: "text", text: opts.message }, ...hostContent] }
        : {}),
      ...(requestMode ? { mode: requestMode, requestMode } : {}),
    });
    if (directHostMessage) {
      void Promise.resolve(directHostMessage)
        .then((ok) => {
          if (ok === false) {
            window.parent.postMessage(
              payload,
              getFramePostMessageTargetOrigin() || "*",
            );
          }
        })
        .finally(() => {
          dispatchAgentChatRunning(false, tabId);
        });
      return tabId;
    }
    window.parent.postMessage(
      payload,
      getFramePostMessageTargetOrigin() || "*",
    );
    return tabId;
  }

  const shouldOpenSidebar = opts.openSidebar !== false && !opts.background;

  const targetSelf =
    !isCodeRequest &&
    (localChatTarget || isInBuilderFrame() || isDirectMcpAppEmbedSession());
  const target = targetSelf
    ? window
    : window.parent !== window
      ? window.parent
      : window;
  const targetOrigin = targetSelf
    ? window.location.origin
    : getFramePostMessageTargetOrigin() || window.location.origin;
  if (shouldOpenSidebar) {
    window.dispatchEvent(
      new CustomEvent("agent-panel:set-mode", {
        detail: { mode: "chat" },
      }),
    );
    window.dispatchEvent(new CustomEvent("agent-panel:open"));
  } else if (!isCodeRequest) {
    window.dispatchEvent(new CustomEvent(AGENT_PANEL_PREPARE_EVENT));
  }

  const postToTarget = () => target.postMessage(payload, targetOrigin);

  if (!isCodeRequest && target === window) {
    bufferSelfSubmit(payload.data);
    setTimeout(postToTarget, 0);
  } else {
    postToTarget();
  }
  return tabId;
}

export function sendToAgentChat(opts: AgentChatMessage): string {
  return sendToAgentChatInternal(opts);
}

const DEFAULT_SUBMIT_CONFIRM_TIMEOUT_MS = SELF_SUBMIT_BUFFER_TTL_MS + 2000;

export interface SendToAgentChatAndConfirmResult {
  tabId: string;
  delivered: boolean;
  reason?: string;
}

function confirmAgentChatSubmit(
  opts: Omit<AgentChatMessage, "submitMessageId">,
  options:
    | {
        submitMessageId?: string;
        timeoutMs?: number;
        confirmParentFrame?: boolean;
      }
    | undefined,
  tabId: string,
  dispatch: (submission: AgentChatMessage) => void,
): Promise<SendToAgentChatAndConfirmResult> {
  const submitMessageId =
    options?.submitMessageId ?? generateAgentChatSubmitMessageId();
  const timeoutMs = Math.max(
    0,
    options?.timeoutMs ?? DEFAULT_SUBMIT_CONFIRM_TIMEOUT_MS,
  );

  return new Promise<SendToAgentChatAndConfirmResult>((resolve) => {
    let settled = false;
    let timer: number | undefined;
    const cleanup = () => {
      window.removeEventListener(
        AGENT_CHAT_SUBMIT_RESULT_EVENT,
        onResult as EventListener,
      );
      if (timer !== undefined) window.clearTimeout(timer);
    };
    const finish = (delivered: boolean, reason?: string, cancel = false) => {
      if (settled) return;
      settled = true;
      if (cancel) cancelAgentChatSubmit(submitMessageId);
      cleanup();
      resolve({ tabId, delivered, reason });
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<AgentChatSubmitResult>).detail;
      if (!detail || detail.submitMessageId !== submitMessageId) return;
      finish(detail.delivered, detail.reason);
    };

    window.addEventListener(
      AGENT_CHAT_SUBMIT_RESULT_EVENT,
      onResult as EventListener,
    );
    timer = window.setTimeout(() => finish(false, "timeout", true), timeoutMs);
    try {
      dispatch({
        ...opts,
        tabId,
        submitMessageId,
        ...(options?.confirmParentFrame === true &&
        opts.chatTarget !== "local" &&
        isInFrame()
          ? { confirmParentFrame: true as const }
          : {}),
      });
    } catch {
      finish(false, "send-failed", true);
    }
  });
}

export function sendToAgentChatAndConfirm(
  opts: Omit<AgentChatMessage, "submitMessageId">,
  options?: {
    submitMessageId?: string;
    timeoutMs?: number;
    confirmParentFrame?: boolean;
  },
): Promise<SendToAgentChatAndConfirmResult> {
  const tabId = opts.tabId ?? generateTabId();
  if (typeof window === "undefined") {
    return Promise.resolve({ tabId, delivered: false, reason: "no-window" });
  }
  if (getHostChat()) {
    return submitToHostChatFromAgentChat(
      opts,
      tabId,
      options?.submitMessageId,
    ).then((result) => ({ tabId, ...result }));
  }
  if (
    (opts.chatTarget !== "local" &&
      !(options?.confirmParentFrame === true && isInFrame())) ||
    routesToCodeFrame(opts) ||
    (opts.submit === false && opts.chatTarget !== "local")
  ) {
    return Promise.resolve({
      tabId,
      delivered: false,
      reason: "unsupported-target",
    });
  }

  if (routesForcedLocalChatToOpenAiHost(opts)) {
    const requestMode = normalizeAgentChatRequestMode(
      opts.requestMode ?? opts.mode,
    );
    const hostContent = mcpAppHostContent(opts);
    const hostDelivery = sendMcpAppHostMessage({
      message: opts.message,
      context: opts.context,
      ...(hostContent
        ? { content: [{ type: "text", text: opts.message }, ...hostContent] }
        : {}),
      ...(requestMode ? { mode: requestMode, requestMode } : {}),
    });
    if (hostDelivery === false) {
      return confirmAgentChatSubmit(opts, options, tabId, (submission) =>
        sendToAgentChatInternal(submission, true),
      );
    }
    return Promise.resolve(hostDelivery)
      .then((delivered) => {
        if (delivered === false) {
          return confirmAgentChatSubmit(opts, options, tabId, (submission) =>
            sendToAgentChatInternal(submission, true),
          );
        }
        trackRoutedSend(
          opts,
          "mcp_host",
          options?.submitMessageId,
          requestMode,
        );
        return {
          tabId,
          delivered: delivered === true,
          ...(delivered === true ? {} : { reason: "host-unconfirmed" }),
        };
      })
      .catch(() => ({ tabId, delivered: false, reason: "host-rejected" }));
  }
  return confirmAgentChatSubmit(opts, options, tabId, sendToAgentChat);
}

// Cleanup matches a staged item by key and this identity. It is random rather than
// a clock reading: tabs are separate realms, and two of them staging in the same
// millisecond must still get different identities.
export function nextAgentChatStagingId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function setAgentChatContextItem(
  opts: AgentChatContextSetOptions,
): void {
  const normalized = normalizeAgentChatContextItem(opts);
  if (!normalized || typeof window === "undefined") return;
  // Every set gets a fresh staging identity; a carried one would keep a replaced item's identity.
  const item = { ...normalized, stagingId: nextAgentChatStagingId() };

  publishAgentChatContextItems(
    withReplacedAgentChatContextItem(agentChatContextState.items, item),
  );
  const messageData = opts.focus === false ? { ...item, focus: false } : item;
  postAgentChatContextMessage(
    AGENT_CHAT_SET_CONTEXT_MESSAGE_TYPE,
    messageData,
    {
      openSidebar: opts.openSidebar !== false,
    },
  );
}

/** Persist a staged context item before exposing it to a composer. */
export async function setAgentChatContextItemAndPersist(
  opts: AgentChatContextSetOptions,
): Promise<AgentChatContextItem> {
  const normalized = normalizeAgentChatContextItem(opts);
  if (!normalized) {
    throw new TypeError("Agent chat context must include a valid item.");
  }
  // Every set gets a fresh staging identity; a carried one would keep a replaced item's identity.
  const item = { ...normalized, stagingId: nextAgentChatStagingId() };
  if (typeof window === "undefined") {
    throw new Error("Agent chat context can only be persisted in a browser.");
  }

  return queueAgentChatContextPersistence(async () => {
    const baseState = agentChatContextState;
    const nextState: AgentChatContextState = {
      items: withReplacedAgentChatContextItem(baseState.items, item),
      updatedAt: Math.max(Date.now(), baseState.updatedAt + 1),
    };
    const { persistedState, removedMidWrite } =
      await writeAgentChatContextState(nextState);
    const persistedItem = persistedState?.items.find(
      (candidate) => candidate.key === item.key,
    );
    if (
      !persistedState ||
      !persistedItem ||
      persistedItem.title !== item.title ||
      persistedItem.context !== item.context ||
      persistedItem.contextNamespace !== item.contextNamespace ||
      persistedItem.targetThreadId !== item.targetThreadId
    ) {
      throw new Error("Agent chat context was not persisted.");
    }

    await publishPersistedAgentChatContextKey(
      baseState,
      persistedState,
      item.key,
      removedMidWrite,
    );
    return item;
  });
}

/**
 * Save a state, noting the keys a synchronous call removed meanwhile. It goes
 * in a request of its own, so a synchronous save made while it waits can't
 * replace what it saves.
 */
async function writeAgentChatContextState(
  state: AgentChatContextState,
): Promise<{
  persistedState: AgentChatContextState | null;
  removedMidWrite: Set<string> | "all" | null;
}> {
  const scope = currentSessionScope();
  agentChatContextRemovedMidWrite = new Set();
  try {
    const persistedState = normalizeAgentChatContextState(
      await writeClientAppState(AGENT_CHAT_CONTEXT_STATE_KEY, state, {
        keepalive: true,
        ownRequest: true,
        requestSource: getBrowserTabId(),
      }),
    );
    if (currentSessionScope() !== scope)
      throw new Error("Agent chat context session changed during persistence.");
    return { persistedState, removedMidWrite: agentChatContextRemovedMidWrite };
  } finally {
    agentChatContextRemovedMidWrite = null;
  }
}

/**
 * Publish a persisted write of one key. A synchronous change can publish while
 * the write is in flight, from items that predate it, and its later clock
 * would hide the write. So the key is written onto that newer state, unless
 * the newer state changed the key itself or `removedMidWrite` holds it. That
 * is saved here, in the queue, so a later queued write can't overtake it, and
 * published only once saved, by the same rule against whatever is newest then.
 */
async function publishPersistedAgentChatContextKey(
  baseState: AgentChatContextState,
  persistedState: AgentChatContextState,
  key: string,
  removedMidWrite: Set<string> | "all" | null,
): Promise<void> {
  const currentState = agentChatContextState;
  if (removedMidWrite === "all" || removedMidWrite?.has(key)) {
    // Removing an item not yet visible to the composer leaves the local
    // snapshot untouched. Undo only the exact write we just completed.
    if (
      currentState === baseState &&
      persistedState.items.some((item) => item.key === key)
    ) {
      const updatedAt = Math.max(Date.now(), persistedState.updatedAt + 1);
      const scope = currentSessionScope();
      const changed = await compareAndSetClientAppState(
        AGENT_CHAT_CONTEXT_STATE_KEY,
        { ...persistedState },
        { items: currentState.items, updatedAt },
        { keepalive: true, requestSource: getBrowserTabId() },
      );
      if (
        changed &&
        scope === currentSessionScope() &&
        currentState === agentChatContextState
      )
        publishAgentChatContextItems(currentState.items, {
          persist: false,
          updatedAt,
        });
    }
    return;
  }
  if (currentState === baseState) {
    publishAgentChatContextItems(persistedState.items, {
      persist: false,
      updatedAt: persistedState.updatedAt,
    });
    return;
  }
  const keyIn = (state: AgentChatContextState) =>
    state.items.find((candidate) => candidate.key === key);
  if (!sameAgentChatContextItem(keyIn(baseState), keyIn(currentState))) {
    // The newer state's own save, queued after this write, keeps the server
    // matching it.
    return;
  }
  const persistedItem = keyIn(persistedState);
  const repaired = await writeAgentChatContextState({
    items: persistedItem
      ? withReplacedAgentChatContextItem(currentState.items, persistedItem)
      : currentState.items.filter((candidate) => candidate.key !== key),
    updatedAt: Math.max(
      Date.now(),
      currentState.updatedAt + 1,
      persistedState.updatedAt + 1,
    ),
  });
  if (!repaired.persistedState) {
    throw new Error("Agent chat context was not persisted.");
  }
  await publishPersistedAgentChatContextKey(
    currentState,
    repaired.persistedState,
    key,
    repaired.removedMidWrite,
  );
}

/** Remove a staged context item from persisted state before clearing its composer. */
export async function removeAgentChatContextItemAndPersist(
  key: string,
  options?: { stagingId?: string },
): Promise<void> {
  const normalizedKey = key.trim();
  if (!normalizedKey) {
    throw new TypeError("Agent chat context key must not be empty.");
  }
  if (typeof window === "undefined") {
    throw new Error("Agent chat context can only be persisted in a browser.");
  }

  await queueAgentChatContextPersistence(async () => {
    // Read here, not when called: a replacement staged while this removal waited keeps its place.
    if (
      options?.stagingId !== undefined &&
      agentChatContextState.items.find((item) => item.key === normalizedKey)
        ?.stagingId !== options.stagingId
    ) {
      return;
    }
    const baseState = agentChatContextState;
    const nextState: AgentChatContextState = {
      items: baseState.items.filter((item) => item.key !== normalizedKey),
      updatedAt: Math.max(Date.now(), baseState.updatedAt + 1),
    };
    const { persistedState, removedMidWrite } =
      await writeAgentChatContextState(nextState);
    if (
      !persistedState ||
      persistedState.items.some((item) => item.key === normalizedKey)
    ) {
      throw new Error("Agent chat context removal was not persisted.");
    }

    await publishPersistedAgentChatContextKey(
      baseState,
      persistedState,
      normalizedKey,
      removedMidWrite,
    );
  });
}

/** @deprecated Use `setAgentChatContextItem` instead. */
export const setContextToAgentChat = setAgentChatContextItem;

/** @deprecated Use `setAgentChatContextItem` instead. */
export const addContextToAgentChat = setAgentChatContextItem;

export function insertAgentComposerReference(
  ref: AgentComposerReference,
  options: AgentComposerReferenceInsertOptions = {},
): void {
  const normalized = normalizeAgentComposerReference(ref);
  if (!normalized || typeof window === "undefined") return;
  postAgentChatReferenceMessage(
    {
      ...normalized,
      insertMessageId: `reference-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
    },
    { openSidebar: options.openSidebar === true },
  );
}

export function removeAgentChatContextItem(
  keyOrOpts: string | AgentChatContextRemoveOptions,
): void {
  const key =
    typeof keyOrOpts === "string" ? keyOrOpts.trim() : keyOrOpts.key.trim();
  if (!key || typeof window === "undefined") return;
  const openSidebar =
    typeof keyOrOpts === "string" ? false : keyOrOpts.openSidebar === true;

  if (agentChatContextRemovedMidWrite instanceof Set) {
    agentChatContextRemovedMidWrite.add(key);
  }
  const remaining = agentChatContextState.items.filter(
    (item) => item.key !== key,
  );
  if (
    !agentChatContextRemovedMidWrite ||
    remaining.length !== agentChatContextState.items.length
  ) {
    publishAgentChatContextItems(remaining);
  }
  postAgentChatContextMessage(
    AGENT_CHAT_REMOVE_CONTEXT_MESSAGE_TYPE,
    { key },
    { openSidebar },
  );
}

export function clearAgentChatContext(
  opts: AgentChatContextMutationOptions = {},
): void {
  if (typeof window === "undefined") return;
  if (agentChatContextRemovedMidWrite) agentChatContextRemovedMidWrite = "all";
  if (!agentChatContextRemovedMidWrite || agentChatContextState.items.length)
    publishAgentChatContextItems([]);
  postAgentChatContextMessage(
    AGENT_CHAT_CLEAR_CONTEXT_MESSAGE_TYPE,
    {},
    { openSidebar: opts.openSidebar === true },
  );
}

export function _resetAgentChatContextForTests(): void {
  agentChatContextState = { items: [], updatedAt: 0 };
  notifyAgentChatContextListeners();
}
