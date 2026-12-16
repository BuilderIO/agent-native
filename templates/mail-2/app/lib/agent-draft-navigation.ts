export interface AgentDraftNavigation {
  accountEmail: string;
  draftId: string;
  path: string;
  messageId?: string;
}

export const AGENT_DRAFT_NAVIGATION = "mail:agent-draft-navigation";
export const AGENT_DRAFT_MATCH = "mail:agent-draft-match";
export const AGENT_COMPOSE_MATCH = "mail:agent-compose-match";
export const FLUSH_COMPOSE_INPUT = "mail:flush-compose-input";

export interface AgentComposeTarget {
  kind: string;
  threadId: string | null;
  to: string[];
  cc: string[];
}
export const AGENT_DRAFT_DISCARD = "mail:agent-draft-discard";

export interface AgentDraftDiscard {
  accountEmail: string;
  draftId: string;
}

export function agentDraftDiscard(command: {
  discardDraftId?: unknown;
  accountEmail?: unknown;
}): AgentDraftDiscard | null {
  return typeof command.discardDraftId === "string" &&
    command.discardDraftId &&
    typeof command.accountEmail === "string" &&
    command.accountEmail
    ? { accountEmail: command.accountEmail, draftId: command.discardDraftId }
    : null;
}

export function agentDraftNavigation(
  path: string,
): AgentDraftNavigation | null {
  const url = new URL(path, "http://mail.local");
  const accountEmail = url.searchParams.get("account");
  const draftId = url.searchParams.get("draftId");
  const messageId = url.searchParams.get("draftMessageId");
  return accountEmail && draftId
    ? { accountEmail, draftId, path, ...(messageId ? { messageId } : {}) }
    : null;
}
