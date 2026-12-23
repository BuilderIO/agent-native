import type { Visibility } from "../../sharing/schema.js";
export type SuggestionStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "stale"
  | "superseded"
  | "withdrawn";
export type SuggestionDecision = "accepted" | "rejected";
export type SuggestionAuthorSource = "mcp" | "a2a" | "agent";
export interface SuggestionOperation {
  id?: string;
  ordinal: number;
  kind: string;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
  anchor?: unknown;
  dependencies?: unknown;
  schemaVersion: number;
}
export interface ResourceSuggestion {
  id: string;
  proposalId?: string | null;
  proposalSummary?: string | null;
  revision: number;
  resourceType: string;
  resourceId: string;
  adapterKind: string;
  adapterVersion: number;
  threadId: string;
  authorEmail: string | null;
  actorKind: "human" | "agent" | "system";
  /**
   * How an agent's suggestion arrived: over MCP, from another app's agent
   * (`a2a`), or from the app's own agent. Null for people and for
   * suggestions made before it was recorded.
   */
  authorSource?: SuggestionAuthorSource | null;
  /**
   * The MCP host the agent's client said it was, as a connect host id such as
   * `claude-code` (see `mcpConnectHostLabel`). Null when the client named no
   * host this app knows.
   */
  authorClient?: string | null;
  baseRevision: string;
  status: SuggestionStatus;
  summary: string;
  ownerEmail: string | null;
  orgId: string | null;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown> | null;
  operations: SuggestionOperation[];
}
export interface ResourceSuggestionProposal {
  id: string;
  resourceType: string;
  resourceId: string;
  adapterKind: string;
  summary: string;
  authorEmail: string | null;
  actorKind: "human" | "agent" | "system";
  createdAt: string;
}
export interface SuggestionAccess {
  role: "viewer" | "commenter" | "editor" | "admin" | "owner";
  ownerEmail?: string | null;
  orgId?: string | null;
  visibility?: Visibility | null;
}
export interface SuggestionContext {
  resourceType: string;
  resourceId: string;
  suggestion: ResourceSuggestion;
  operations: SuggestionOperation[];
  access: SuggestionAccess;
  ctx?: Record<string, unknown>;
  transaction: unknown;
  coordination?: unknown;
  /**
   * Where the reviewing editor showed the suggestion when it was accepted, as
   * that editor sent it. Adapters check it against the resource before use.
   */
  placement?: unknown;
  /**
   * Set when an accept is being undone. `operations`, and the suggestion's
   * own, are then the ones `reopenOperations` returned.
   */
  reopening?: boolean;
}
export interface SuggestionDecisionContext {
  resourceType: string;
  resourceId: string;
  suggestion: ResourceSuggestion;
  operations: SuggestionOperation[];
  decision: SuggestionDecision;
  proposalDecision?: boolean;
  /**
   * The members a proposal decision decides, in the order it calls `apply`
   * for them. `suggestion` is the first.
   */
  proposalMemberIds?: string[];
  access: SuggestionAccess;
  ctx?: Record<string, unknown>;
  /**
   * Set when an accept is being undone, with `decision` "accepted": the
   * decision writes `operations`, which `reopenOperations` returned.
   */
  reopening?: boolean;
}
export interface SuggestionDecisionRunOptions {
  /**
   * Runs the decision in this transaction instead of its own, so the
   * decision commits or rolls back with the adapter's write. A decision that
   * replays an earlier one returns without calling `apply`; an adapter whose
   * write must not commit without the decision has to check for that.
   */
  transaction?: unknown;
}
export interface SuggestionAdapter {
  kind: string;
  version: number;
  validateProposal(input: {
    resourceType: string;
    resourceId: string;
    baseRevision: string;
    operations: SuggestionOperation[];
    metadata?: Record<string, unknown> | null;
    ctx?: Record<string, unknown>;
  }): Promise<void | SuggestionOperation[]> | void | SuggestionOperation[];
  preview?(context: SuggestionContext): Promise<unknown> | unknown;
  coordinateDecision?<T>(
    context: SuggestionDecisionContext,
    run: (
      coordination?: unknown,
      options?: SuggestionDecisionRunOptions,
    ) => Promise<T>,
  ): Promise<T>;
  finalizeProposalDecision?(context: {
    resourceType: string;
    resourceId: string;
    transaction: unknown;
    coordination?: unknown;
  }): Promise<void> | void;
  apply(context: SuggestionContext): Promise<unknown> | unknown;
  /**
   * The operations that put back what accepting this suggestion changed, or
   * null when its edit can't be undone. Reopening an accepted suggestion
   * writes them through `coordinateDecision` and `apply`, as an accept, with
   * `reopening` set; `apply` throws a `SuggestionStaleError` when the words
   * they put back have changed since. Without this, accepted suggestions
   * can't be reopened.
   */
  reopenOperations?(context: {
    resourceType: string;
    resourceId: string;
    suggestion: ResourceSuggestion;
  }): SuggestionOperation[] | null;
  describeOperation?(operation: SuggestionOperation): string;
  buildUrl?(resourceId: string, suggestionId: string): string;
}
