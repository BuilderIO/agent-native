export const AGENT_DRAFT_SIGNAL_KEY = "mail-agent-draft";

export const AGENT_DRAFT_SIGNAL_MAX_AGE_MS = 2 * 60 * 1000;

export const AGENT_DRAFT_SIGNAL_MOUNT_GRACE_MS = 30_000;

export type AgentComposeKind = "new" | "reply" | "reply-all" | "forward";

export interface AgentDraftSignal {
  id: string;
  at: number;
  accountEmail?: string;
  draftId?: string;
  threadId?: string;
  messageId?: string;
  path: string;
  compose?: AgentComposeKind;
  body?: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  from?: string;
  subject?: string;
  tabId?: string;
}

export interface AgentDraftDiscardSignal {
  id: string;
  at: number;
  accountEmail: string;
  discardedDraftId: string;
  tabId?: string;
}

const tabIdField = (v: Record<string, unknown>): { tabId?: string } =>
  typeof v.tabId === "string" && v.tabId ? { tabId: v.tabId } : {};

function isForThisTab(signal: { tabId?: string }, tabId: string): boolean {
  return !signal.tabId || signal.tabId === tabId;
}

export type AgentDraftSignalEntry =
  | { kind: "open"; signal: AgentDraftSignal }
  | { kind: "discard"; signal: AgentDraftDiscardSignal };

const COMPOSE_KINDS = new Set(["new", "reply", "reply-all", "forward"]);
const strings = (value: unknown): string[] | undefined =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : undefined;

export function readAgentDraftSignal(value: unknown): AgentDraftSignal | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.id !== "string" ||
    !v.id ||
    typeof v.at !== "number" ||
    !Number.isFinite(v.at) ||
    typeof v.path !== "string" ||
    !v.path.startsWith("/home?")
  )
    return null;
  const draftId =
    typeof v.draftId === "string" && v.draftId ? v.draftId : undefined;
  const compose =
    typeof v.compose === "string" && COMPOSE_KINDS.has(v.compose)
      ? (v.compose as AgentComposeKind)
      : undefined;
  if (!draftId && !compose) return null;
  const to = strings(v.to);
  const cc = strings(v.cc);
  const bcc = strings(v.bcc);
  return {
    id: v.id,
    at: v.at,
    ...(typeof v.accountEmail === "string" && v.accountEmail
      ? { accountEmail: v.accountEmail }
      : {}),
    ...(draftId ? { draftId } : {}),
    ...(compose ? { compose } : {}),
    ...(typeof v.body === "string" ? { body: v.body } : {}),
    ...(to ? { to } : {}),
    ...(cc ? { cc } : {}),
    ...(bcc ? { bcc } : {}),
    ...(typeof v.from === "string" && v.from ? { from: v.from } : {}),
    ...(typeof v.subject === "string" ? { subject: v.subject } : {}),
    ...(typeof v.threadId === "string" && v.threadId
      ? { threadId: v.threadId }
      : {}),
    ...(typeof v.messageId === "string" && v.messageId
      ? { messageId: v.messageId }
      : {}),
    ...tabIdField(v),
    path: v.path,
  };
}

export function readAgentDraftDiscardSignal(
  value: unknown,
): AgentDraftDiscardSignal | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const at =
    typeof v.clearedAt === "number" && Number.isFinite(v.clearedAt)
      ? v.clearedAt
      : typeof v.at === "number" && Number.isFinite(v.at)
        ? v.at
        : null;
  if (
    typeof v.id !== "string" ||
    !v.id ||
    at === null ||
    typeof v.accountEmail !== "string" ||
    !v.accountEmail ||
    typeof v.discardedDraftId !== "string" ||
    !v.discardedDraftId
  )
    return null;
  return {
    id: v.id,
    at,
    accountEmail: v.accountEmail,
    discardedDraftId: v.discardedDraftId,
    ...tabIdField(v),
  };
}

export function readAgentDraftSignalEntry(
  value: unknown,
): AgentDraftSignalEntry | null {
  const open = readAgentDraftSignal(value);
  if (open) return { kind: "open", signal: open };
  const discard = readAgentDraftDiscardSignal(value);
  if (discard) return { kind: "discard", signal: discard };
  return null;
}

export interface AgentDraftSignalView {
  visible: boolean;
  pathname: string;
  search: string;
  openThreadId: string | undefined;
  listeningSince: number;
  tabId: string;
  now: number;
}

function isFreshVisibleSignal(
  at: number,
  view: Pick<AgentDraftSignalView, "visible" | "listeningSince" | "now">,
): boolean {
  if (!view.visible) return false;
  if (at < view.listeningSince - AGENT_DRAFT_SIGNAL_MOUNT_GRACE_MS)
    return false;
  if (view.now - at > AGENT_DRAFT_SIGNAL_MAX_AGE_MS) return false;
  return true;
}

function isEligibleMailSignalView(
  at: number,
  view: Pick<
    AgentDraftSignalView,
    "visible" | "pathname" | "search" | "listeningSince" | "now"
  >,
): boolean {
  if (!isFreshVisibleSignal(at, view)) return false;
  const isMail =
    view.pathname === "/" ||
    view.pathname === "/home" ||
    /^\/(?:[^/]+\/)?(?:inbox\/[^/]+\/|label\/[^/]+\/|search\/[^/]+\/)?thread\/[^/]+$/.test(
      view.pathname,
    ) ||
    view.pathname.startsWith("/search/");
  if (!isMail) return false;
  const params = new URLSearchParams(view.search);
  return params.get("destination") !== "calendar";
}

export function shouldApplyAgentDraftDiscardSignal(
  signal: AgentDraftDiscardSignal,
  view: Pick<
    AgentDraftSignalView,
    "visible" | "pathname" | "search" | "listeningSince" | "now" | "tabId"
  >,
): boolean {
  if (!isForThisTab(signal, view.tabId)) return false;
  return isEligibleMailSignalView(signal.at, view);
}

export function shouldShowAgentDraftSignal(
  signal: AgentDraftSignal,
  view: AgentDraftSignalView,
): boolean {
  if (!isForThisTab(signal, view.tabId)) return false;
  const params = new URLSearchParams(view.search);
  const eligible =
    signal.compose === "new" &&
    !signal.threadId &&
    params.get("destination") !== "calendar"
      ? isFreshVisibleSignal(signal.at, view)
      : isEligibleMailSignalView(signal.at, view);
  if (!eligible) return false;
  if (
    signal.draftId &&
    params.get("draftId") === signal.draftId &&
    (!signal.messageId || params.get("draftMessageId") === signal.messageId)
  )
    return false;
  if (
    signal.threadId &&
    view.openThreadId &&
    view.openThreadId !== signal.threadId
  )
    return false;
  return true;
}
