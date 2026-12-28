import {
  ActionError as PortableActionError,
  ActionPostCommitError,
  defineActionErrors as createBaseActionErrors,
  isActionError,
  isActionPostCommitError,
  type ActionFailOptions,
} from "@agent-native/actions/contract";
import type { StandardSchemaV1 } from "@standard-schema/spec";

import { isA2AForegroundCall } from "./a2a/foreground-call-scope.js";
import {
  copyActionArguments,
  snapshotActionArguments,
} from "./action-arguments-identity.js";
import {
  actionCallIsAutomatic,
  actionCallIsRetrySafe,
  actionCallReadOnly,
  actionOutputEffect,
  classifyActionCall,
  isMcpReadOnlyTool,
  type ActionCallClassification,
} from "./action-call-classification.js";
import {
  ACTION_EXECUTION_KEY,
  actionEntryNotLoaded,
  actionExecutionKey,
  pendingActionEntryLoad,
  actionExecutionStorage,
  currentActionApproval,
  currentActionApprovalAskedAt,
  currentActionAutomation,
  currentActionOriginCaller,
  endInvocationEvidence,
  holdInvocationEvidence,
  noteObservedWrite,
  resolvedActionSchema,
  rethrowLazyActionNotLoaded,
  currentInvocationEvidence,
  runOutsideActionInvocation,
  takeVouchedEvidence,
  throwIfCurrentActionAborted,
  withoutWriteObservation,
  type ActionExecutionFrame,
  type ActionExecutionRun,
  type ActionExecutionState,
} from "./action-frame.js";
import { coerceGatewayStringifiedArgs } from "./action-input-coercion.js";
import {
  buildActionMcpOutputContract,
  describeOutputContractIssue,
  inputSchemaToJsonSchema,
  maskedIssuePath,
  outputSchemaToJsonSchema,
  type JsonSchemaObject,
  type ActionMcpOutputContract,
} from "./action-output-contract.js";
import {
  normalizeActionChatUIConfig,
  type ActionChatUIConfig,
} from "./action-ui.js";
import { normalizeOptionalToolPlaceholders } from "./agent/optional-placeholders.js";
import { getStrictToolInputValidator } from "./agent/strict-tool-input.js";
import type {
  ActionTool,
  AgentChatAttachment,
  AgentChatEvent,
  AgentNativeJsonSchema,
} from "./agent/types.js";
import {
  buildAgentNavigationKeptResult,
  isAgentNavigationRefusedError,
} from "./application-state/navigate-write-guard.js";
import { isReversibleWriteInlineApprovalAction } from "./approval/reversible-write-policy.js";
import { normalizeAuditConfig, resolveAuditAttach } from "./audit/config.js";
import type { RecordActionAuditInput } from "./audit/record.js";
import type { ActionAuditConfig } from "./audit/types.js";
import {
  assertRegisteredActionAccess,
  type ActionAccessConfig,
} from "./authorization/action-access-runtime.js";
import {
  writeBoundedJsonValue,
  type JsonValueWriter,
} from "./json-schema/json-value.js";
import { subschemasOf } from "./json-schema/subschemas.js";
import {
  jsonTypeOf,
  plainJsonSnapshot,
  recordInputSchemaVerdict,
  UninterpretedSchema,
  UnusableSchemaError,
  unusableVerdict,
} from "./json-schema/unusable-schema.js";
import { assertUsableSchema } from "./json-schema/usable-schema.js";
import { describeThrownForLog } from "./mcp/embed-redaction.js";
import { parseServiceIdentityEmail } from "./org/service-identity.js";
import { observeOutboundWrites } from "./outbound-write-observation.js";
import {
  isDurableProviderInteractiveScope,
  isProviderInteractiveScope,
  runWithProviderInteractiveScope,
} from "./provider-api/interactive-scope.js";
import { flattenUnionIssues } from "./schema-union-issues.js";
import { ACTION_EXECUTION_FAILED_ERROR_CODE } from "./shared/action-error-codes.js";
import type { AgentNativeActionKind } from "./shared/analytics-events.js";
import { wrapRunWithActionTracking } from "./tracking/action-lifecycle.js";

export { isOutsideAgentCall } from "./action-caller.js";

export function throwIfActionAborted(
  context?: Pick<ActionRunContext, "signal">,
): void {
  context?.signal?.throwIfAborted();
  throwIfCurrentActionAborted();
}

export function runActionCleanup<T>(cleanup: () => T): Promise<Awaited<T>> {
  return runOutsideActionInvocation(async (): Promise<Awaited<T>> => {
    return await cleanup();
  });
}
export {
  ACTION_RECEIPT_SCHEMA_VERSION,
  DOMAIN_EVENT_CONTENT_TYPE,
  DOMAIN_EVENT_SPEC_VERSION,
  ActionReceiptValidationError,
  assertActionDomainEvent,
  assertActionReceipt,
  commitAction,
  createActionDomainEvent,
  parseActionDomainEvent,
  parseActionReceipt,
  serializeActionDomainEvent,
  serializeActionReceipt,
} from "./action-receipt.js";
export type {
  ActionAtomicAdapter,
  ActionAtomicContext,
  ActionAtomicOutcome,
  ActionDomainEvent,
  ActionDomainEventDraft,
  ActionDomainEventReference,
  ActionJsonPrimitive,
  ActionJsonValue,
  ActionReceipt,
  ActionReceiptProvenance,
  CommitActionOptions,
} from "./action-receipt.js";
export {
  ACTION_EXECUTION_KEY,
  currentActionApproval,
  currentActionApprovalAskedAt,
  currentActionAutomation,
  currentActionOriginCaller,
  withoutWriteObservation,
};
export {
  REVERSIBLE_WRITE_INLINE_APPROVAL_KEY,
  createReversibleWriteApprovalPolicy,
  isReversibleWriteInlineApprovalAction,
  isReversibleWriteNoApprovalsMode,
  reversibleWriteNeedsApproval,
  type ReversibleWriteApprovalPredicate,
} from "./approval/reversible-write-policy.js";

/**
 * An action's recorder for a call refused before its run, kept on its
 * execution key so every copy of the entry that carries the key keeps it, even
 * one built by another copy of this module.
 */
const ACTION_INVALID_CALL_RECORDER = Symbol.for(
  "agent-native.action.invalidCallRecorder",
);
const invalidCallErrors = new WeakMap<object, unknown>();

async function throwInvalidCallError(
  _args: unknown,
  ctx?: ActionRunContext,
): Promise<never> {
  throw ctx ? invalidCallErrors.get(ctx) : undefined;
}

/**
 * Records a call refused before its run, for arguments its caller found
 * invalid, as the action's own validation failure would be recorded: through
 * its tracking and audit, with no path to its handler. Returns false, and
 * logs, when the entry carries no action identity to record it through.
 */
export async function recordInvalidActionCall(
  entry: object,
  args: unknown,
  ctx: ActionRunContext,
  error: unknown,
): Promise<boolean> {
  if (actionEntryNotLoaded(entry)) {
    console.error(
      `[action] ${ctx.actionName ?? "An action"} refused invalid arguments before its run, but its action has not loaded: its audit and tracking have no record of the call.`,
    );
    return false;
  }
  const key = actionExecutionKey(entry);
  const record = key
    ? (key as Record<symbol, unknown>)[ACTION_INVALID_CALL_RECORDER]
    : undefined;
  if (typeof record !== "function") {
    console.error(
      `[action] ${ctx.actionName ?? "An action"} refused invalid arguments before its run, but its entry carries no action identity: its audit and tracking have no record of the call.`,
    );
    return false;
  }
  try {
    await runOutsideActionInvocation(() => record(args, ctx, error));
  } catch {
    // coercion-ok: the caller reports the validation error it already has.
  }
  return true;
}

export type ActionCaller =
  | "tool"
  | "http"
  | "frontend"
  | "mcp-widget"
  | "mcp-widget-write"
  | "cli"
  | "mcp"
  | "webmcp"
  | "a2a"
  | "automation";

export interface ActionAutomationContext {
  triggerId: string;
  triggerName: string;
  policyId?: string;
}

export const DEFAULT_TOOL_RESULT_CHARS = 50_000;

/**
 * The most characters of a pretty-printed result the agent keeps for a call:
 * the action's own limit, else the agent-wide limit, else the default, bounded
 * by any hard limit. The agent loop and actions that fit their own results
 * resolve it here so they cannot disagree.
 */
export function resolveToolMaxResultChars(
  action: { maxResultChars?: number },
  limits?: { maxResultChars?: number; hardMaxResultChars?: number },
): number {
  const configured =
    action.maxResultChars ??
    limits?.maxResultChars ??
    DEFAULT_TOOL_RESULT_CHARS;
  return typeof limits?.hardMaxResultChars === "number"
    ? Math.min(configured, limits.hardMaxResultChars)
    : configured;
}

export interface ActionRunContext {
  send?: (event: AgentChatEvent) => void;
  /** Request a clean empty final after this invocation succeeds. Available only to agent tool calls; does not stop the model or override errors, receipts, or later instructions. */
  settle?: () => void;
  /**
   * Result cap the agent loop enforces on this call, from
   * `resolveToolMaxResultChars`. Absent outside the agent loop.
   */
  maxResultChars?: number;
  userEmail?: string;
  /**
   * Request headers for server-only actions that must delegate to an
   * authenticated framework protocol, such as Better Auth password setup.
   * Never expose this context to agent tools or return it from an action.
   */
  requestHeaders?: Headers;
  orgId?: string | null;
  /** Restrict nested action credential reads to the explicit organization. */
  credentialScope?: "org";
  appId?: string;
  appRoles?: string[];
  appPermissions?: string[];
  caller: ActionCaller;
  automation?: ActionAutomationContext;
  networkProtocol?: "a2a" | "mcp" | "provider-api";
  networkId?: string;
  networkPeer?: string;
  delegationDepth?: number;
  visitedApps?: string[];
  /** Remote targets that returned a terminal precondition in this turn. */
  blockedA2ATargets?: Map<string, string>;
  attachments?: AgentChatAttachment[];
  signal?: AbortSignal;
  /**
   * Epoch ms by which an agent tool call must return before the agent loop
   * cuts it off, at its own timeout or at the end of the run's time slice.
   * Work that can outlast it, like waiting on a remote task, should return a
   * resumable result first. Absent outside the agent loop.
   */
  deadlineAt?: number;
  /**
   * Where `signal` comes from. `http-request` marks a client disconnect, which
   * does not cancel the action's own database work; only an agent run's
   * cancellation does.
   */
  signalSource?: "http-request";
  /**
   * Tell an MCP client a long call is still working. Present only when the
   * client sent a `progressToken`; elsewhere (in-app agent, HTTP) it is absent,
   * so call it as `ctx.reportProgress?.(...)`. `progress` must increase; the
   * framework counts up when it is left out.
   */
  reportProgress?: (update: {
    message?: string;
    progress?: number;
    total?: number;
  }) => void;
  actionName?: string;
  /** Present only on frontend GETs authorized by a scoped directory-widget read capability. */
  mcpDirectoryWidgetReadOnly?: true;
  /** Present only on frontend calls authorized by a scoped directory-widget capability: the resource IDs it is bound to. */
  mcpDirectoryWidgetResourceIds?: Record<string, string>;
  /** Present only on frontend mutations authorized by a scoped directory-widget write capability. */
  mcpDirectoryWidgetWrite?: {
    appId: string;
    resourceIds: Record<string, string>;
    actionNames: readonly string[];
  };
  threadId?: string;
  runId?: string;
  turnId?: string;
  toolCallId?: string;
  /** Marks calls made after a private action in this agent turn. */
  omitFromPersistedHistory?: true;
  /**
   * Set by the MCP script ledger on a script's write: the call's audit input
   * comes here instead of the best-effort audit log, and the ledger delivers
   * the row once it knows whether the write committed.
   */
  deferAudit?: (audit: RecordActionAuditInput) => void;
  /**
   * Present only for a private tool on a server run with a protected model
   * dispatch boundary. Register read-only scope checks before reading private
   * content. Every check must return true before any later model request;
   * false, rejection, or a thrown value prevents dispatch for the run.
   * Returns false if this run has already refused a scope check.
   * Capture identifiers only; callbacks are ephemeral and never persisted.
   */
  registerModelInputGuard?: (
    guard: () => boolean | Promise<boolean>,
  ) => boolean;
  /**
   * The approval the agent loop ran this call under, for approval gates to
   * check. Audit rows read approval from the invocation's execution frame,
   * so a child given this context records none.
   */
  approvedToolCallKey?: string;
  /**
   * The client behind a `caller: "mcp"` call. `name` and `version` are its
   * self-reported `clientInfo`, and `userAgent` its self-reported HTTP
   * User-Agent. `oauthClientId` is the OAuth client its credential was issued
   * to.
   */
  mcpClient?: {
    name?: string;
    version?: string;
    userAgent?: string;
    oauthClientId?: string;
  };
}

/** What an action's `approvalNotice` runs with. */
export interface ActionApprovalNoticeContext extends ActionRunContext {
  /** When the server asked, in epoch milliseconds; the grant records it. */
  askedAt: number;
}

export type ActionAuthorize<TArgs> = (
  args: TArgs,
  ctx?: ActionRunContext,
) => void | boolean | Promise<void | boolean>;

export interface AgentActionStopOptions {
  errorCode?: string;
  details?: Record<string, unknown>;
  toolResult?: string;
}

export { ActionPostCommitError, isActionError, isActionPostCommitError };

const authoredActionErrors = new WeakSet<object>();

export interface ActionContractErrorOptions {
  errorCode: string;
  details?: Record<string, unknown>;
  statusCode?: number;
  authored?: boolean;
}

export class ActionContractError extends PortableActionError {
  constructor(message: string, options: ActionContractErrorOptions) {
    super(message, {
      errorCode: options.errorCode,
      statusCode: options.statusCode ?? 409,
      ...(options.details === undefined ? {} : { details: options.details }),
    });
    this.name = "ActionContractError";
    if (options.authored === true) {
      if (this.errorCode === ACTION_EXECUTION_FAILED_ERROR_CODE) {
        throw new TypeError(
          `${ACTION_EXECUTION_FAILED_ERROR_CODE} is reserved for unexpected action failures.`,
        );
      }
      authoredActionErrors.add(this);
    }
  }
}

export function isActionContractError(
  error: unknown,
): error is ActionContractError {
  return (
    error instanceof ActionContractError ||
    isActionError(error) ||
    (!!error &&
      typeof error === "object" &&
      (error as { actionContractError?: unknown }).actionContractError ===
        true &&
      typeof (error as { errorCode?: unknown }).errorCode === "string")
  );
}

export function isAuthoredActionError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    authoredActionErrors.has(error)
  );
}

export type FailOptions = ActionFailOptions;

export function fail(message: string, options: FailOptions = {}): never {
  throw new ActionContractError(message, {
    errorCode: options.errorCode ?? "action_failed",
    statusCode: options.statusCode ?? options.status ?? 400,
    ...(options.details === undefined ? {} : { details: options.details }),
    authored: true,
  });
}

/**
 * The closed set of `errorCode`s an action fails with. Its `fail` and
 * `noWrite` accept only these codes, so a misspelled code is a compile error
 * and a caller can switch over the action's failures exhaustively. Pass it to
 * `defineAction` as `errors` to publish the codes on the definition.
 */
export interface ActionErrors<TCode extends string> {
  readonly codes: readonly TCode[];
  fail(
    message: string,
    errorCode: TCode,
    options?: Omit<FailOptions, "errorCode">,
  ): never;
  noWrite(
    message: string,
    errorCode: TCode,
    options?: Omit<FailOptions, "errorCode">,
  ): never;
}

export function defineActionErrors<const TCode extends string>(
  ...codes: [TCode, ...TCode[]]
): ActionErrors<TCode> {
  const base = createBaseActionErrors(...codes);
  const errors: ActionErrors<TCode> = {
    codes: base.codes,
    fail: (message, errorCode, options = {}) =>
      fail(message, { ...options, errorCode }),
    noWrite: (message, errorCode, options = {}) => {
      throw new NoWriteError(message, {
        ...options,
        errorCode,
        authored: true,
      });
    },
  };
  return Object.freeze(errors);
}

/**
 * A rejection raised before the action saved anything that matters, so a
 * caller can retry with corrected arguments. The framework reads a failure
 * from the writes it saw, so most rejections need no label. This one is an
 * override that wins over an observed write, for example when the only thing
 * written first is something a retry harmlessly repeats, such as uploads
 * nobody has referenced yet. The framework accepts the claim only for the call
 * that raised it, and only when no write action nested in that call entered
 * its handler; otherwise it reads as any other failure.
 */
export class NoWriteError extends ActionContractError {
  readonly noWrite = true;

  constructor(
    message: string,
    options: FailOptions & Pick<ActionContractErrorOptions, "authored"> = {},
  ) {
    super(message, {
      ...options,
      errorCode: options.errorCode ?? "action_failed",
      statusCode: options.statusCode ?? 400,
    });
    this.name = "NoWriteError";
  }
}

export function isNoWriteError(error: unknown): error is NoWriteError {
  return (
    isActionContractError(error) &&
    (error as { noWrite?: unknown }).noWrite === true
  );
}

/** Each `NoWriteError` the call that raised it was verified to have written nothing in. */
const verifiedNoWrites = new WeakSet<object>();

export type { ActionMcpOutputContract } from "./action-output-contract.js";

/** What a call that broke its output contract already did. `run` returned
 *  before the check, so a non-read-only call's changes are applied. */
export type ActionOutputEffect = "none" | "committed";

export interface ActionOutputContractErrorOptions {
  actionName?: string;
  effect: ActionOutputEffect;
  /** `semantic` is the action's `outputSchema`; `mcp` is the MCP response
   *  contract derived from it. */
  contract: "semantic" | "mcp";
  /** Sanitized `path: code` lines; never values from the output. */
  issues: readonly string[];
}

const MAX_REPORTED_OUTPUT_ISSUES = 5;
const MAX_DETAILED_OUTPUT_ISSUES = 50;

function actionSubject(actionName: string | undefined): string {
  return actionName ? `"${actionName}"` : "The action";
}

function effectOutcome(effect: ActionOutputEffect): string {
  return effect === "committed"
    ? "Its changes are already applied: do not retry it. Read the current state instead."
    : "It is read-only and changed nothing.";
}

/**
 * A result that broke its declared output contract after `run` returned. It is
 * typed so no caller mistakes it for a failed call: a write reports `committed`
 * and tells the caller not to retry.
 */
export class ActionOutputContractError extends ActionContractError {
  readonly outputContractError = true;
  readonly actionName?: string;
  readonly effect: ActionOutputEffect;
  readonly contract: "semantic" | "mcp";
  readonly issues: readonly string[];

  constructor(options: ActionOutputContractErrorOptions) {
    const shown = options.issues.slice(0, MAX_REPORTED_OUTPUT_ISSUES);
    const more = options.issues.length - shown.length;
    const issueText = `${shown.join("; ")}${more > 0 ? `; and ${more} more` : ""}`;
    super(
      `${actionSubject(options.actionName)} returned a result that does not match its declared output contract (${issueText}). ${effectOutcome(options.effect)}`,
      {
        errorCode: "output_contract_violation",
        statusCode: 500,
        details: {
          effect: options.effect,
          contract: options.contract,
          issues: options.issues.slice(0, MAX_DETAILED_OUTPUT_ISSUES),
        },
      },
    );
    this.name = "ActionOutputContractError";
    this.actionName = options.actionName;
    this.effect = options.effect;
    this.contract = options.contract;
    this.issues = options.issues.slice(0, MAX_DETAILED_OUTPUT_ISSUES);
  }
}

export function isActionOutputContractError(
  error: unknown,
): error is ActionOutputContractError {
  return (
    isActionContractError(error) &&
    (error as { outputContractError?: unknown }).outputContractError === true &&
    ((error as { effect?: unknown }).effect === "none" ||
      (error as { effect?: unknown }).effect === "committed")
  );
}

/**
 * What a failed call had already done, when its failure came after `run`
 * returned: an output-contract error, or a stop or connection signal raised
 * while its result was checked; or a verified `NoWriteError`. `undefined`
 * when the failure carries no such evidence, so the caller must not assume
 * the call changed nothing.
 */
export function actionFailureEffect(
  error: unknown,
): ActionOutputEffect | undefined {
  if (
    error !== null &&
    typeof error === "object" &&
    verifiedNoWrites.has(error)
  ) {
    return "none";
  }
  if (isActionOutputContractError(error)) return error.effect;
  if (!isAgentActionStopError(error)) return undefined;
  const effect = (error as { effect?: unknown }).effect;
  return effect === "none" || effect === "committed" ? effect : undefined;
}

/**
 * A value an action's schemas, gates or handler threw, as every consumer gets
 * it. Any read of it may throw, so one that cannot be classified is replaced
 * by an untyped error that says only that, and its write evidence decides.
 */
function readableFailure(error: unknown): unknown {
  try {
    actionFailureEffect(error);
    isAgentConnectionRequiredError(error);
    return error;
  } catch {
    return Object.assign(
      new Error("The call failed, and its error could not be read."),
      { errorCode: "error_unreadable" },
    );
  }
}

/**
 * Record that the running action call wrote somewhere the framework cannot
 * watch, such as a socket, a file or a vendor SDK that does not use `fetch`, so
 * that a later failure of the call is not read as one that saved nothing. Call
 * it before the write is sent. It only adds evidence: nothing it records can be
 * cleared, and outside an action call it does nothing. Database writes and
 * `fetch` requests that are not GET, HEAD or OPTIONS need no call.
 */
export function noteExternalWrite(channel: string): void {
  noteObservedWrite(channel);
}

/**
 * A `fetch` that cannot be wrapped hides every HTTP write, so a call that
 * cannot be watched counts as having sent one and its failure stays `unknown`.
 */
function noteUnwatchedFetch(
  status: ReturnType<typeof observeOutboundWrites>,
): void {
  if (status === "fetch-unwritable") noteObservedWrite("http-unwatched");
}

/** What a dispatched call did, and whether other sessions must refresh. */
export interface InvocationEffect {
  /** `unknown`: a write may have run that nothing confirms or rules out. */
  readonly effect: ActionOutputEffect | "unknown";
  /** A write that publishes changes entered its handler, or may have. */
  readonly changed: boolean;
}

/**
 * What a dispatched call did, for every transport, from what ran in it by the
 * time it settled or was abandoned. In order: an action's entry that recorded
 * no call of the action ran something else, so what it did is unknown; a
 * write its own declarations cannot speak for (nested in it, or under an
 * entry that recorded no call) entered its handler, so it may have written;
 * otherwise the call's own write, from its record or, untracked, its
 * declaration, which only then a receipt, `retrySafe` or a typed failure the
 * call raised itself may narrow. A refused call is settled before its error is
 * read.
 *
 * A recorded call that threw by itself needs a write the framework saw it
 * send as well, not just a write handler having started: a rejection raised
 * before anything was saved is `none`. Seeing a write only narrows what
 * entered, so a call declared read-only that writes anyway is no more suspect
 * than before. A call whose result never came may still be running and write
 * later, so observing nothing proves nothing and it keeps the entered
 * evidence alone. So does `changed`: a refresh nothing needed costs less than
 * a missed one.
 */
export function invocationEffect(
  entry: { changeEvents?: boolean },
  outcome: ActionExecutionOutcome,
  settled: {
    /** The call's classification; `undefined` is a write. */
    readOnly?: boolean;
    retrySafe?: boolean;
    receipt?: { changed: boolean };
    /**
     * It failed, with what it threw; `lost` when its result never came;
     * `reported` when it returned an error result instead, such as an MCP
     * tool's `isError`, which says the tool did not do its work.
     */
    failed?: { error?: unknown; lost?: boolean; reported?: boolean };
  },
): InvocationEffect {
  const { evidence, record } = outcome;
  const { failed, readOnly } = settled;
  if (outcome.refused) return { effect: "none", changed: false };
  if (outcome.keyed && !record) return { effect: "unknown", changed: true };
  // The report speaks for the tool, not for a write nested in the call.
  if (failed?.reported && !failed.lost && !evidence?.nestedWriteEntered) {
    return { effect: "none", changed: false };
  }
  // A typed effect speaks for the call that raised it, not for one it passed
  // through. Untracked, nothing names that call, so it stands.
  const typed =
    failed && !failed.lost && (!evidence || evidence.raised === failed.error)
      ? actionFailureEffect(failed.error)
      : undefined;
  const enteredNested =
    evidence?.writeEntered && (evidence.nestedWriteEntered || !record)
      ? evidence
      : undefined;
  const enteredOwn = record ? record.evidence.writeEntered : readOnly !== true;
  const changed = enteredNested
    ? enteredNested.changeEntered
    : record
      ? record.evidence.changeEntered && !(failed && typed === "none")
      : entry.changeEvents !== false &&
        (failed ? typed === "committed" : enteredOwn);
  const observed = record !== undefined && failed !== undefined && !failed.lost;
  if (enteredNested && (!observed || enteredNested.nestedWriteObserved)) {
    return {
      effect: !failed || typed === "committed" ? "committed" : "unknown",
      changed,
    };
  }
  const wrote = enteredOwn && (!observed || record.evidence.writeObserved);
  const effect = !failed
    ? (settled.receipt?.changed ?? wrote)
      ? "committed"
      : "none"
    : failed.lost
      ? wrote || readOnly !== true
        ? "unknown"
        : "none"
      : (typed ?? (wrote && !settled.retrySafe ? "unknown" : "none"));
  return { effect, changed };
}

/** Whether a failed call must publish an action change. */
export function failedCallEmitsChange(
  entry: { changeEvents?: boolean },
  error: unknown,
  outcome: ActionExecutionOutcome,
): boolean {
  return invocationEffect(entry, outcome, { failed: { error } }).changed;
}

/** Whether a call that returned must publish an action change; untracked, by its classification of `args`. */
export function ranCallEmitsChange(
  entry: Parameters<typeof actionCallReadOnly>[0] & { changeEvents?: boolean },
  outcome: ActionExecutionOutcome,
  args: unknown,
  fallbackReadOnly: boolean,
): boolean {
  const readOnly = actionCallReadOnly(entry, args) ?? fallbackReadOnly;
  return invocationEffect(entry, outcome, { readOnly }).changed;
}

/**
 * PostgreSQL breaks a deadlock (40P01) or a serializable conflict (40001) by
 * rolling back one whole transaction. Drivers and Drizzle surface that as an
 * untyped "Failed query", which reads as a bug and hides the rollback, so an
 * action reports it as a typed conflict. The message must not claim nothing
 * was saved: an action can commit an earlier transaction or an external write
 * before the one that rolled back.
 */
const TRANSACTION_CONFLICT_SQLSTATES = new Set(["40P01", "40001"]);

/** What a run that threw `error` throws: a transaction conflict as typed. */
function typedTransactionConflict(error: unknown): unknown {
  let sqlState: string | null;
  try {
    sqlState = transactionConflictSqlState(error);
  } catch {
    // Any read of a thrown value may throw. That value goes on as thrown,
    // so readableFailure reports it as unreadable instead of the read's own
    // error replacing it.
    return error;
  }
  if (!sqlState) return error;
  return new ActionContractError(
    "The database rolled back this action's transaction because it conflicted with another transaction running at the same time. Anything the action saved outside that transaction stays saved, so read the current state and redo only what is missing.",
    {
      errorCode: "transaction_conflict",
      statusCode: 409,
      details: { sqlState },
    },
  );
}

function transactionConflictSqlState(error: unknown): string | null {
  if (isActionContractError(error)) return null;
  let cause = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (!cause || typeof cause !== "object") return null;
    const code = (cause as { code?: unknown }).code;
    if (typeof code === "string" && TRANSACTION_CONFLICT_SQLSTATES.has(code)) {
      return code;
    }
    cause = (cause as { cause?: unknown }).cause;
  }
  return null;
}

/**
 * What a write action verified about its own effect. An action opts in by
 * returning a plain-object result with a reserved `_receipt: WriteReceipt`.
 * The agent loop reads it before the result is stringified and truncated, so
 * the final answer is reconciled with what the write did instead of with the
 * model's reading of a JSON string.
 *
 * - `changed: false`: nothing was written (a no-op); not a completed side effect.
 * - `verified: true`: the effect was observed. `false`: it was checked and did
 *   not hold. `"unverified"`: it could not be checked.
 * - `subject`: the stable target of the write, such as a dashboard id. Later
 *   receipts from the same action with the same subject that are `changed` and
 *   `verified: true` supersede this one, so a no-op that was then fixed does
 *   not flag the answer. A receipt with failing checks is superseded only when
 *   those later receipts carry an `ok` check with the same `id` for every
 *   check that failed here, because a verified write speaks only for what it
 *   checked. Without a subject a receipt is never superseded.
 * - Bounds, enforced by the loop: summary and subject 200 chars, 8 checks, 5
 *   warnings.
 */
export interface WriteReceipt {
  changed: boolean;
  verified: true | false | "unverified";
  summary: string;
  subject?: string;
  checks?: Array<{ id: string; ok: boolean; detail?: string }>;
  warnings?: string[];
}

export class AgentActionStopError extends Error {
  readonly agentNativeStop = true;
  readonly errorCode?: string;
  readonly details?: Record<string, unknown>;
  readonly toolResult?: string;
  /** Set by the framework only on a signal raised while the result of a call
   *  that already ran was checked: what that call had done. */
  readonly effect?: ActionOutputEffect;

  constructor(message: string, options: AgentActionStopOptions = {}) {
    super(message);
    this.name = "AgentActionStopError";
    this.errorCode = options.errorCode;
    this.details = options.details;
    this.toolResult = options.toolResult;
  }
}

export function isAgentActionStopError(
  err: unknown,
): err is AgentActionStopError {
  return (
    err instanceof AgentActionStopError ||
    Boolean(
      err &&
      typeof err === "object" &&
      "agentNativeStop" in err &&
      (err as { agentNativeStop?: unknown }).agentNativeStop === true,
    )
  );
}

export interface AgentConnectionRequiredOptions {
  provider: string;
  reason?: "connect" | "grant" | "reauthorize" | "admin_required";
  appId?: string;
  source?: { id: string; kind?: string; label?: string };
  /**
   * Optional app-origin OAuth or connection-setup URL (relative path such as
   * `/_agent-native/google/auth-url?...` or an absolute URL on a trusted app
   * origin). MCP hosts that advertise `elicitation.url` can surface this as a
   * native connect button after validating its origin.
   */
  connectUrl?: string | undefined;
  toolResult?: string;
}

export class AgentConnectionRequiredError extends AgentActionStopError {
  readonly agentConnectionRequired = true;
  readonly provider: string;
  readonly reason: NonNullable<AgentConnectionRequiredOptions["reason"]>;
  readonly appId?: string;
  readonly source?: AgentConnectionRequiredOptions["source"];
  readonly connectUrl?: string | undefined;

  constructor(message: string, options: AgentConnectionRequiredOptions) {
    super(message, {
      errorCode: "connection_required",
      toolResult: options.toolResult,
    });
    this.name = "AgentConnectionRequiredError";
    this.provider = options.provider;
    this.reason = options.reason ?? "connect";
    this.appId = options.appId;
    this.source = options.source;
    this.connectUrl = options.connectUrl;
  }
}

export function isAgentConnectionRequiredError(
  error: unknown,
): error is AgentConnectionRequiredError {
  return (
    error instanceof AgentConnectionRequiredError ||
    Boolean(
      error &&
      typeof error === "object" &&
      "agentConnectionRequired" in error &&
      (error as { agentConnectionRequired?: unknown })
        .agentConnectionRequired === true,
    )
  );
}

const postRunSignalOrigins = new WeakMap<
  AgentActionStopError,
  { signal: AgentActionStopError; actionName?: string }
>();

/**
 * A stop or connection signal raised while the result of a call that already
 * ran was checked, as the call reports it. It stays a signal of the same kind,
 * so callers still stop or ask for the connection, but its message, tool
 * result and details are replaced: they may repeat the result. A connection
 * keeps its routing (provider, reason, app, source) in its fields, details and
 * message, since MCP and HTTP callers see only those. It carries the call's
 * effect, so a write still refreshes other sessions and is not retried.
 */
function postRunSignal(
  signal: AgentActionStopError,
  failure: { actionName?: string; effect: ActionOutputEffect },
): AgentActionStopError {
  const subject = actionSubject(failure.actionName);
  const outcome = effectOutcome(failure.effect);
  let copy: AgentActionStopError;
  let details: Record<string, unknown> = { effect: failure.effect };
  if (isAgentConnectionRequiredError(signal)) {
    const routing = {
      provider: signal.provider,
      reason: signal.reason,
      ...(signal.appId ? { appId: signal.appId } : {}),
      ...(signal.source ? { source: signal.source } : {}),
    };
    const target = [
      `provider ${JSON.stringify(routing.provider)}`,
      `reason ${JSON.stringify(routing.reason)}`,
      ...(routing.appId ? [`app ${JSON.stringify(routing.appId)}`] : []),
      ...(routing.source
        ? [`source ${JSON.stringify(routing.source.id)}`]
        : []),
    ].join(", ");
    copy = new AgentConnectionRequiredError(
      `${subject} needs a connection to finish checking its result (${target}). ${outcome}`,
      routing,
    );
    details = { ...details, ...routing };
  } else {
    copy = new AgentActionStopError(
      `${subject} stopped while its result was checked. ${outcome}`,
      signal.errorCode ? { errorCode: signal.errorCode } : {},
    );
  }
  Object.assign(copy, { effect: failure.effect, details });
  postRunSignalOrigins.set(copy, { signal, actionName: failure.actionName });
  return copy;
}

/**
 * A failure that left a call nested in this one, as this call reports it once
 * a write entered its handler somewhere in this call: a nested call that
 * changed nothing does not undo what ran beside or around it.
 */
function withCommittedEffect(error: unknown): unknown {
  if (actionFailureEffect(error) !== "none") return error;
  // Its claim holds only for the call that raised it.
  if (isNoWriteError(error)) {
    return new ActionContractError(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
      ...(error.details === undefined ? {} : { details: error.details }),
      authored: isAuthoredActionError(error),
    });
  }
  if (isActionOutputContractError(error)) {
    return new ActionOutputContractError({
      actionName: error.actionName,
      effect: "committed",
      contract: error.contract,
      issues: error.issues,
    });
  }
  const origin = postRunSignalOrigins.get(error as AgentActionStopError);
  return postRunSignal(origin?.signal ?? (error as AgentActionStopError), {
    actionName: origin?.actionName,
    effect: "committed",
  });
}

export interface ActionHttpConfig {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  path?: string;
}

export interface PublicAgentActionConfig {
  expose: boolean;
  readOnly: boolean;
  requiresAuth?: boolean;
  isConsequential?: boolean;
  title?: string;
  description?: string;
  allowRawQueryInput?: boolean;
  /**
   * Lets another app call this write action directly over A2A, as the verified
   * signed-in user, without running this app's agent. Direct A2A calls are
   * otherwise read-only. Requires `readOnly: false` and `requiresAuth: true`,
   * and is refused for consequential actions and actions that need approval.
   * The call must carry the user's own identity: an organization credential,
   * including one that asserts a member, is refused.
   * Keep it to one narrow, owner-scoped, non-destructive write that a sibling
   * app makes on the user's behalf; the action is left off the agent card.
   */
  directWrite?: boolean;
}

export type ActionPlanModeEffect = "read" | "write" | "unknown";

export interface ActionChangeResource {
  resourceType: string;
  resourceId: string;
  /** The changed row's organization, required for custom delivery policies. */
  resourceOrgId?: string;
}

export interface ActionPlanModeConfig<TInput = unknown> {
  effect: ActionPlanModeEffect | ((args: TInput) => ActionPlanModeEffect);
  allowedValues?: Record<string, readonly string[]>;
  allowedProperties?: readonly string[];
  requiredProperties?: readonly string[];
  omittedProperties?: readonly string[];
  description?: string;
}

export interface ActionDeepLink {
  url: string;
  label: string;
  view?: string;
}

export type ActionLinkBuilder = (ctx: {
  args: Record<string, any>;
  result: any;
}) => ActionDeepLink | null | undefined;

export const MCP_APP_EXTENSION_ID = "io.modelcontextprotocol/ui" as const;
export const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app" as const;
export const MCP_APP_RESOURCE_URI_META_KEY = "ui/resourceUri" as const;

export interface ActionMcpAppCsp {
  connectDomains?: string[];
  resourceDomains?: string[];
  frameDomains?: string[];
  baseUriDomains?: string[];
}

export type ActionMcpAppCspBuilder = (ctx: {
  actionName: string;
  appId?: string;
  requestOrigin?: string;
  catalogMode?: "app" | "directory";
}) => ActionMcpAppCsp | Promise<ActionMcpAppCsp>;

export interface ActionMcpAppPermissions {
  camera?: Record<string, never>;
  microphone?: Record<string, never>;
  geolocation?: Record<string, never>;
  clipboardWrite?: Record<string, never>;
}

export interface ActionMcpAppResourceMeta {
  csp?: ActionMcpAppCsp | ActionMcpAppCspBuilder;
  permissions?: ActionMcpAppPermissions;
  domain?: string;
  prefersBorder?: boolean;
}

export type ActionMcpAppHtmlBuilder = (ctx: {
  actionName: string;
  appId?: string;
  requestOrigin?: string;
  basePath?: string;
  /** What the MCP server tells a result view. */
  resultView?: {
    /** The app's public open route, which a desktop link stands for. */
    openPath: string;
    /** Whether the caller is served the view's declared read tool. */
    canRead: boolean;
  };
  catalogMode?: "app" | "directory";
  startToolName?: string;
}) => string;

/** Where a result view's read tool finds one argument. */
export type ActionMcpAppResultViewArgSource =
  | `input.${string}`
  | `result.${string}`
  | `link.${string}`;

export interface ActionMcpAppResultViewRead {
  /** The name of a `readOnly: true` action served to the same caller. */
  tool: string;
  /**
   * Each argument's sources, tried in order: a field of the tool's input, a
   * field of its result, or a query parameter of its open link. The view calls
   * the tool only when every argument has a value.
   */
  args: Record<string, readonly ActionMcpAppResultViewArgSource[]>;
}

export interface ActionMcpAppResultView {
  /**
   * Builds what the view draws from a successful call. It reaches the view in
   * the result's `_meta` and never the model. `null` or `undefined` sends
   * nothing.
   */
  data: (ctx: { args: Record<string, unknown>; result: unknown }) => unknown;
  /**
   * The read tool the view calls through the host when the host kept the
   * result's `_meta` from it. Its structured result must be something the
   * view's component can parse.
   */
  read?: ActionMcpAppResultViewRead;
  /** The app view a directory listing serves in place of this one. */
  directoryResource: ActionMcpAppResourceConfig;
}

export interface ActionMcpAppResourceConfig {
  uri?: string;
  name?: string;
  title?: string;
  description?: string;
  html: string | ActionMcpAppHtmlBuilder;
  requiresEmbedSession?: boolean;
  /** Set by `embedApp({ source: "result" })`. */
  resultView?: ActionMcpAppResultView;
  mimeType?: typeof MCP_APP_MIME_TYPE;
  _meta?: Record<string, unknown>;
  csp?: ActionMcpAppCsp | ActionMcpAppCspBuilder;
  permissions?: ActionMcpAppPermissions;
  domain?: string;
  prefersBorder?: boolean;
}

export interface ActionMcpAppConfig {
  structuredContent?: boolean;
  resource?: ActionMcpAppResourceConfig;
  visibility?: Array<"model" | "app">;
  compactCatalog?: boolean;
}

export interface ParameterSchema {
  type: string;
  description?: string;
  enum?: string[];
}

type InferParams<T extends Record<string, ParameterSchema> | undefined> =
  T extends Record<string, ParameterSchema>
    ? { [K in keyof T]?: string }
    : Record<string, string>;

/**
 * What a result that does not match `outputSchema` does. Defaults to
 * `"strict"`. `"fallback"` is deprecated: it replaces a broken result with a
 * value callers cannot tell from a real one.
 */
export type ActionOutputErrorStrategy = "strict" | "warn" | "fallback";

/**
 * What an action with `outputSchema` returns under `TStrategy`. `"warn"` can
 * pass `run`'s unvalidated value through; `"fallback"` returns
 * `outputFallback` as given, `undefined` when it is unset.
 */
export type ActionOutputResult<
  TOutputSchema extends StandardSchemaV1,
  TStrategy extends ActionOutputErrorStrategy,
> = TStrategy extends "strict"
  ? StandardSchemaV1.InferOutput<TOutputSchema>
  :
      | StandardSchemaV1.InferOutput<TOutputSchema>
      | StandardSchemaV1.InferInput<TOutputSchema>
      | (TStrategy extends "fallback" ? undefined : never);

/** An action's MCP decision; `mcpTool` on the action documents each value. */
export type ActionMcpTool = boolean | "search";

/** Whether `mcpTool` serves the action to external agents, listed or found
 *  through `tool-search`. */
export function isMcpToolServed(mcpTool: ActionMcpTool | undefined): boolean {
  return mcpTool === true || mcpTool === "search";
}

/**
 * `"direct"` contract: the action must declare `needsApproval` as a function,
 * and it must not set `requiresUserTurn`. Over MCP the call is refused
 * without an admitted user-turn grant; with one, the predicate is asked about
 * that exact call and the call runs at once only on an answer of `false`.
 * `true`, a throw, a rejection or any other value sends it to the review page.
 * Agent runs, A2A and nested calls never carry the grant. The predicate must
 * read verified current state when ownership or guests matter:
 *
 *   defineAction({
 *     userTurn: "direct",
 *     schema: z.object({ eventId: z.string(), guests: z.array(z.string()).default([]) }),
 *     needsApproval: async ({ eventId, guests }, ctx) => {
 *       if (guests.length > 0) return true;
 *       const event = await findEventForOwner(eventId, ctx?.userEmail);
 *       return event === undefined || event.guestCount > 0;
 *     },
 *     run: ...
 *   });
 */
export type ActionUserTurn = "read" | "approval" | "direct";

export interface ActionMcpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  openWorldHint: boolean;
  idempotentHint?: boolean;
}

/**
 * Where a write's own receipt for one call is kept: the receipt the action
 * commits in the same transaction as its change. The store holds one record
 * per `scope` and `idempotencyKey`; `payloadDigest` tells whether the
 * record there is for this call.
 */
export interface McpScriptReceiptLocator {
  /** The resource the receipt belongs to, such as a database id. */
  scope: string;
  idempotencyKey: string;
  /** A digest of the call's canonical payload, so a reused key with other
   *  arguments is not taken for this call. */
  payloadDigest: string;
}

export type McpScriptReconcileResult =
  | { status: "committed"; receipt: unknown }
  | { status: "absent" };

export type McpScriptFenceResult =
  | { status: "committed"; receipt: unknown }
  | { status: "fenced" };

/**
 * What a write must say for a script to call it. The script ledger records
 * the locator before the call runs, so whatever happens to the process after,
 * `reconcile` can tell whether the write committed. The action awaits all
 * of its database work before it returns or throws, so a call that fails
 * with no effect has nothing left that could commit.
 */
export interface McpScriptWriteContract<TArgs = unknown> {
  /** The most rows this call can change, from its validated arguments. A row
   *  named twice counts twice. Reserved against the script's budget before
   *  the call runs. */
  rowBound(args: TArgs): number;
  /** The receipt this call commits, from its validated arguments. A call
   *  without an idempotency key has no locator, so it must throw. */
  receiptLocator(args: TArgs): McpScriptReceiptLocator;
  /** Reads the receipt as the caller, in the caller's request context, and
   *  changes nothing. `absent` must mean the transaction that would have
   *  stored it has not committed. A refusal stored by `fence` is `absent`.
   *  A record under the key with another `payloadDigest` must throw. */
  reconcile(
    locator: McpScriptReceiptLocator,
  ): Promise<McpScriptReconcileResult>;
  /**
   * Closes the key for good unless the write already committed, as the
   * caller, in the caller's request context. Recovery calls it before it
   * records a lost write as not applied, so the write can never commit after.
   *
   * It must first try to store a refusal under the key, with an insert that
   * leaves any record already there as it is (in SQL, `INSERT … ON CONFLICT
   * DO NOTHING`), then read back what holds the key in a new statement:
   * `fenced` only once a refusal is committed there, `committed` for this
   * call's receipt, and a throw for anything else, including a record with
   * another `payloadDigest`. Reading first and storing after can miss a
   * receipt that commits in between.
   *
   * For the refusal to hold, the write stores its receipt with a plain
   * insert in the transaction that makes its change, never an upsert or an
   * insert that ignores conflicts, and lets a failed insert fail the whole
   * transaction. A refusal is never overwritten or deleted. It may go only
   * with its scope, once nothing can bring that scope back, so a write still
   * running never finds the key free. A later call with a refused key is
   * refused and changes nothing.
   */
  fence(locator: McpScriptReceiptLocator): Promise<McpScriptFenceResult>;
  /** A call can remove or overwrite data the caller cannot get back. */
  destructive: boolean;
}

/** One change a paused script call would make, as its approval shows it. */
export interface McpScriptApprovalChange {
  /** The row or item it changes, as a person names it. */
  target: string;
  field: string;
  /** Its value now and after, as text. */
  now: string;
  after: string;
}

/**
 * What a script's read noted about one thing it read. `revision` is what a
 * recheck compares, or null when nothing can be rechecked, such as a search
 * result or which rows a query matched.
 */
export interface McpScriptReadNote {
  key: string;
  label: string;
  revision: string | null;
}

/**
 * Lets an action that asks for approval into scripts. A paused call is shown
 * by `preview`, built from its prepared arguments, and before an approved
 * call runs, the reads it may rest on are rechecked by `freshness`.
 */
export interface McpScriptApprovalContract<TArgs = unknown> {
  /** The changes this call would make, from its prepared arguments, read as
   *  the caller. A throw refuses the call before it pauses. */
  preview(
    args: TArgs,
    ctx: ActionRunContext,
  ):
    | readonly McpScriptApprovalChange[]
    | Promise<readonly McpScriptApprovalChange[]>;
  freshness: {
    /** The read actions an approval may rest on, by action name, and what
     *  each one's result names. */
    reads: Readonly<
      Record<
        string,
        (result: unknown, args: unknown) => readonly McpScriptReadNote[]
      >
    >;
    /** The current revision of each noted key, read as the caller; null
     *  when it can no longer be read. */
    recheck(
      notes: readonly McpScriptReadNote[],
      ctx: ActionRunContext,
    ): Promise<ReadonlyArray<{ key: string; revision: string | null }>>;
    /** What a committed call of this action leaves, so a run's own write
     *  updates what its later approvals expect. */
    written?(args: TArgs, result: unknown): readonly McpScriptReadNote[];
  };
}

export function isMcpScriptApprovalContract(
  value: unknown,
): value is McpScriptApprovalContract {
  if (typeof value !== "object" || value === null) return false;
  const contract = value as Record<string, unknown>;
  const freshness: unknown = contract.freshness;
  if (typeof freshness !== "object" || freshness === null) return false;
  const { reads, recheck, written } = freshness as Record<string, unknown>;
  return (
    typeof contract.preview === "function" &&
    typeof reads === "object" &&
    reads !== null &&
    Object.values(reads).every((read) => typeof read === "function") &&
    typeof recheck === "function" &&
    (written === undefined || typeof written === "function")
  );
}

function frozenMcpScriptApprovalContract(
  contract: McpScriptApprovalContract,
): McpScriptApprovalContract {
  const { preview, freshness } = contract;
  const { recheck, written } = freshness;
  return Object.freeze({
    preview: (args: unknown, ctx: ActionRunContext) =>
      preview.call(contract, args, ctx),
    freshness: Object.freeze({
      reads: Object.freeze({ ...freshness.reads }),
      recheck: (notes: readonly McpScriptReadNote[], ctx: ActionRunContext) =>
        recheck.call(freshness, notes, ctx),
      ...(written
        ? {
            written: (args: unknown, result: unknown) =>
              written.call(freshness, args, result),
          }
        : {}),
    }),
  });
}

export function isMcpScriptWriteContract(
  value: unknown,
): value is McpScriptWriteContract {
  if (typeof value !== "object" || value === null) return false;
  const contract = value as Record<string, unknown>;
  return (
    typeof contract.rowBound === "function" &&
    typeof contract.receiptLocator === "function" &&
    typeof contract.reconcile === "function" &&
    typeof contract.fence === "function" &&
    typeof contract.destructive === "boolean"
  );
}

function frozenMcpScriptWriteContract(
  contract: McpScriptWriteContract,
): McpScriptWriteContract {
  const { rowBound, receiptLocator, reconcile, fence, destructive } = contract;
  return Object.freeze({
    rowBound: (args: unknown) => rowBound.call(contract, args),
    receiptLocator: (args: unknown) => receiptLocator.call(contract, args),
    reconcile: (locator: McpScriptReceiptLocator) =>
      reconcile.call(contract, locator),
    fence: (locator: McpScriptReceiptLocator) => fence.call(contract, locator),
    destructive,
  });
}

interface DefineActionWithSchema<
  TSchema extends StandardSchemaV1,
  TReturn = any,
  TOutputSchema extends StandardSchemaV1 | undefined = undefined,
  TStrategy extends ActionOutputErrorStrategy = ActionOutputErrorStrategy,
> {
  title?: string;
  description: string;
  schema: TSchema;
  parameters?: never;
  agentInputSchema?: StandardSchemaV1;
  outputSchema?: TOutputSchema;
  outputErrorStrategy?: TStrategy;
  /** @deprecated `outputErrorStrategy: "fallback"` hides a broken result
   *  behind a plausible one. Fix the result or use `"strict"`. */
  outputFallback?: TReturn;
  /** The action's closed error-code set, from `defineActionErrors`. */
  errors?: ActionErrors<string>;
  /** Advertise `outputSchema` to MCP clients as the tool's `outputSchema`
   *  and validate every `structuredContent` against it. Set it only after
   *  auditing that every value `run` can return meets the schema; it requires
   *  `outputErrorStrategy: "strict"`, because a `"warn"` or `"fallback"`
   *  action would otherwise advertise a contract it does not enforce.
   *  `defineAction` throws when the schema has no Standard JSON Schema output
   *  converter or its root cannot become `structuredContent`. */
  mcpOutputSchema?: boolean;
  run: (
    args: StandardSchemaV1.InferOutput<TSchema>,
    ctx?: ActionRunContext,
  ) => Promise<TReturn> | TReturn;
  http?: ActionHttpConfig | false;
  requiresAuth?: boolean;
  maxBodyBytes?: number;
  uiOnly?: boolean;
  /** Refuse this action from a full-app embed session, such as an app panel
   *  in an MCP host: minting credentials, changing passwords, members or
   *  provider keys needs the owner's own signed-in browser. */
  requiresSignedInBrowser?: boolean;
  /**
   * Marks a call that writes credentials or deployment configuration, or
   * sends requests out with stored credentials. It runs only for an identity
   * that is one person's, on every surface (the app UI, HTTP, MCP, A2A, agent
   * tool calls): never for an anonymous public session, or for the
   * AUTH_DISABLED dev identity outside the developer's own machine, which
   * every visitor of a public no-login app shares. Pass a predicate when only
   * some calls are privileged, such as a `set` beside a `get`; it sees the
   * validated arguments, and a predicate that throws counts as privileged.
   * `requiresSignedInBrowser: true` implies `privileged: true`.
   */
  privileged?:
    | boolean
    | ((input: StandardSchemaV1.InferOutput<TSchema>) => boolean);
  /** Returns an embed start URL that another app on its own origin minted
   *  for the caller, which the MCP server keeps instead of re-minting. */
  opensAnotherAppEmbed?: boolean;
  /** Marks a write action whose explicit job is opening a view in the UI when
   *  called by an agent without `intent: "open"`. Ignored on `readOnly` actions. */
  allowsAgentNavigation?: boolean;
  agentTool?: boolean;
  /** Whether this action is exposed to EXTERNAL agents over MCP (and the direct
   *  A2A action surface, which shares the same policy).
   *
   *  **Defaults to `agentTool`, not to `true`**: an action hidden from the
   *  agent is hidden from outside agents too, so one flag stays one decision.
   *  Declaring `mcpTool` overrides that inheritance in both directions.
   *
   *  - `false` — hard veto. The action is absent from `tools/list` AND from
   *    `tools/call` on every MCP tier, including the rare `--full-catalog`
   *    opt-in, while the in-app agent still calls it normally. Use it for
   *    actions that only make sense with an in-app screen, a live session, or
   *    the framework's own UI on the other end.
   *  - `true` — the action-owned form of `mcp.connectorCatalog` membership:
   *    this action is served on the curated external catalog. Declaring it on
   *    any action activates the connector tier for the app, which is what lets
   *    a template delete its hand-maintained `connectorCatalog` name list.
   *    Paired with `agentTool: false` it makes the action MCP-only — external
   *    agents get it, the app's own agent does not.
   *  - `"search"` — served to external agents but left out of `tools/list`, so
   *    the list stays short. `tool-search` finds it and the `call-tool` tool
   *    runs it, with the same checks as a listed tool; it does not activate
   *    the connector tier. A catalog that lists it on its own terms still
   *    does: the full catalog, an app's `mcp.connectorCatalog` naming it, or
   *    `mcpApp.compactCatalog` in an app with no `connectorCatalog`.
   *  - `undefined` (default) — follows `agentTool`; the tier rules then decide
   *    whether it is advertised up front or found through `tool-search`.
   *
   *  Membership is not permission: an external caller still passes the OAuth
   *  scope, `externalAgents` policy, and `publicAgent` checks. Resolved by
   *  `isActionExposedToExternalAgents` below, which every external surface
   *  reads instead of testing these two fields itself — including the rule
   *  that an action ending the in-app agent's turn is in-app only by default,
   *  because the user's answer flows back through the in-app chat that an
   *  external caller is not on. */
  mcpTool?: ActionMcpTool;
  mcpAnnotations?: ActionMcpToolAnnotations;
  /** Lets an MCP connection on the script catalog call this action from
   *  `run-script`. Nothing is scriptable by default. `defineAction` throws
   *  when `"read"` is set on an action that is not read-only by
   *  `isMcpReadOnlyTool`, or either value on one that asks for approval
   *  without `mcpScriptApproval`, so the declaration can never loosen what
   *  the action really does. `"write"`
   *  needs `mcpScriptWrite`, and scripts reach it only where the app turns on
   *  `mcp.scriptWrites`. */
  mcpScript?: "read" | "write";
  /** Required with `mcpScript: "write"`, and refused without it. */
  mcpScriptWrite?: McpScriptWriteContract<
    StandardSchemaV1.InferOutput<TSchema>
  >;
  /** Lets a script write that asks for approval (`needsApproval` or
   *  `mcpNeedsApproval`) into scripts: its calls pause and are asked about
   *  together. Without it, any approval rule keeps the action out of
   *  scripts. Needs `mcpScript: "write"`. */
  mcpScriptApproval?: McpScriptApprovalContract<
    StandardSchemaV1.InferOutput<TSchema>
  >;
  deferLoading?: boolean;
  /** Words and short phrases a user says for this action that its name and
   *  description do not: "auto-archive rule", "canned reply", "reschedule".
   *  `tool-search` ranks them just below the name. They are never shown to a
   *  model, so they add no context cost; keep them factual, not a list of
   *  every request the action might serve. At most 12, each up to 60
   *  characters. */
  searchHints?: readonly string[];
  eagerInputStreaming?: boolean;
  /** An empty list on this action erases nothing saved, so a call that pads
   *  unused fields with `null` and `[]` can run as sent. The action must then
   *  read every `[]` as if the field were left out: a padding model sends it
   *  for each list it isn't using, so `[]` can't also mean "none" (give that
   *  its own `true`-only switch). Leave this off for any action that stores a
   *  list: there, `[]` beside a padded `null` might be a real clear or
   *  padding, so the call is refused rather than guessed at. */
  emptyListsEraseNothing?: boolean;
  /** Top-level fields whose empty values are unambiguous alongside optional null padding. */
  nullPaddingSafeEmptyFields?: readonly string[];
  readOnly?: boolean;
  /** Lets a verified user turn from an outside MCP client use the app page's
   *  short-lived turn grant for this action: `"read"` for reads, `"approval"`
   *  for writes that still need the person's approval on the review page,
   *  `"direct"` for writes that need an admitted grant and then run at once
   *  when the `needsApproval` predicate (required, a function) returns
   *  exactly `false` for that call; any other answer, a throw included,
   *  sends the call to the review page. Absent means no grant; it is never
   *  inferred from `readOnly`. Advertised
   *  in the MCP tool listing as `_meta["agent-native/userTurn"]`. */
  userTurn?: ActionUserTurn;
  /** Over MCP, refuse this action unless the call carries an admitted user
   *  turn grant: client-side approval cannot stand in for it. Needs
   *  `userTurn: "approval"`. */
  requiresUserTurn?: boolean;
  grounding?: boolean;
  allowInPlanMode?: boolean;
  planMode?: ActionPlanModeConfig<StandardSchemaV1.InferInput<TSchema>>;
  /** `false` keeps a mutating action from publishing an `action` change event
   *  (and its sync_events row) after each call. For writes no other session
   *  needs to see, such as telemetry. Defaults to publishing; read-only
   *  actions never publish. */
  changeEvents?: boolean;
  /** `false` keeps this action's query results out of the browser's persisted
   *  query cache, so a read that must not outlive the page (secrets, one-time
   *  codes, private data) is never painted from disk on a revisit. Defaults to
   *  persisting. */
  persistInBrowser?: boolean;
  /** `false` keeps this action's arguments and result out of persisted chat
   *  history, execution journals, and traces. The live turn still receives the
   *  full result. Visible assistant prose remains in chat history and may
   *  quote data from the action. */
  persistInChatHistory?: boolean;
  /** Names the shareable resource a mutating call changes so the `action`
   *  change event also reaches every collaborator who can read it, not only the
   *  actor. Without it other open sessions are never told and show stale data
   *  until they reload. Receives the call's raw input and what the action
   *  returned (for a call keyed by a child id whose resource only the result
   *  names); return `null` when the call touches no resource or changed nothing. */
  changeResource?: (
    input: StandardSchemaV1.InferInput<TSchema>,
    result: TReturn,
  ) => ActionChangeResource | null | undefined;
  parallelSafe?: boolean;
  /**
   * Re-running this write after an error or a lost result cannot duplicate or
   * corrupt data: it validates before it writes, or it sets an end state
   * (replace-by-id, search-and-replace that fails loudly on a second run). The
   * agent loop then lets the model correct its arguments and retry instead of
   * ending the run as `write_tool_outcome_unknown`. Pass a predicate when only
   * some inputs qualify. Do not set it on an action that appends, sends, or
   * charges, except for inputs carrying an idempotency key the action answers
   * with its first result. It covers this action's own write: once a write
   * nested in it entered its handler, a failure stays an unknown outcome. MCP
   * approval reads it too: a call it covers gets no "already ran" warning.
   */
  retrySafe?:
    | boolean
    | ((input: StandardSchemaV1.InferInput<TSchema>) => boolean);
  /**
   * Marks a write the app makes on its own, with no user gesture behind it: on
   * page load, on mount, on a timer, or experiment and usage bookkeeping. Its
   * `action_started`, `action_completed`, and `action_failed` events carry
   * `action_kind: "automatic"` instead of `"write"`, so product-use counts
   * leave it out. Only a call the action route sees come from the app's own
   * page can be automatic; a call from an agent, an MCP client, the CLI, or
   * another app is a person asking and stays a write. Pass a predicate when
   * only some UI calls are automatic, such as a background sync the poller calls without `force`;
   * it sees the validated arguments and the call's context. It labels
   * analytics only: a write stays a write everywhere else, so never set
   * `readOnly` to quiet one.
   */
  automatic?:
    | boolean
    | ((
        input: StandardSchemaV1.InferOutput<TSchema>,
        ctx: ActionRunContext,
      ) => boolean);
  /**
   * How the action reads an ISO date-time argument that names no zone, so an
   * approval summary can say so: `"calendar"` means in the calendar's own
   * time zone. Unset, the summary shows such a time as having no zone given.
   */
  zonelessTimes?: "calendar";
  endsTurn?: boolean;
  dedupe?: boolean;
  toolCallable?: boolean;
  /** Per-request availability, evaluated for the caller on every MCP
   *  `tools/list`, `tool-search` and `tools/call` and when the in-app agent's
   *  tool search runs. Returning `false` hides the action from all of them and
   *  an MCP call to it is refused as an unknown tool. */
  agentDiscoveryAvailable?: (
    context?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  capabilityScopes?: readonly string[];
  publicAgent?: PublicAgentActionConfig;
  link?: ActionLinkBuilder;
  mcpApp?: ActionMcpAppConfig;
  chatUI?: ActionChatUIConfig;
  timeoutMs?: number;
  maxResultChars?: number;
  needsApproval?:
    | boolean
    | ((
        args: StandardSchemaV1.InferOutput<TSchema>,
        ctx?: ActionRunContext,
      ) => boolean | Promise<boolean>);
  /**
   * The question the approval card asks for this call, such as "Make 5
   * recordings public?". Read only when `needsApproval` asks, and kept
   * synchronous so wording can't hold up the approval. Without it, or when it
   * throws, the card asks a generic question.
   */
  approvalLabel?: (
    args: StandardSchemaV1.InferOutput<TSchema>,
    ctx?: ActionRunContext,
  ) => string;
  /**
   * Over MCP only, whether this call needs the person's approval before it
   * runs, for a reason server state decides rather than what the action does,
   * such as a spend allowance. It asks through the same grants, prompt and
   * review page as `needsApproval`, but leaves the action's listing,
   * annotations, A2A exposure and every other surface as they are, so the
   * action must refuse on its own wherever no approval reached it (see
   * `currentActionApproval`). A throw asks.
   */
  mcpNeedsApproval?: (
    args: StandardSchemaV1.InferOutput<TSchema>,
    ctx?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  /**
   * Facts the MCP approval prompt, review link and review page state that
   * the call's arguments don't carry, such as a cost, a limit or an expiry.
   * The server computes it when it asks, never from the call's words, and
   * date any time-bound fact from `ctx.askedAt`: the grant records that
   * time as when the person was asked. Returning nothing shows the
   * arguments alone; a throw, or text over 2,000 characters, fails the call
   * rather than ask without it.
   *
   * The approval page of a paused A2A task shows it too. There it is computed
   * each time the signed-in owner opens the page and stored nowhere, so it may
   * show content they can already open, such as an email's subject. When it
   * throws or takes too long, the page says the details couldn't be loaded and
   * the action can't be approved until they can.
   * It is computed again when they approve, and a different text asks them to
   * look again, so leave out anything that changes by itself. An action that
   * acts on data which can still change checks `matchesApprovedNotice` when it
   * runs.
   * Over MCP the text is stored and sent to the client, so return such content
   * only when `ctx.networkProtocol` is `"a2a"`.
   */
  approvalNotice?: (
    args: StandardSchemaV1.InferOutput<TSchema>,
    ctx: ActionApprovalNoticeContext,
  ) => string | undefined | Promise<string | undefined>;
  /**
   * `"review-page"`: over MCP, only the person's approval on the app's review
   * page approves a call. A client's form answer never does, so the prompt
   * opens the page or the call returns its link, and no-approvals mode does
   * not skip the question. A reversible-write inline approval never links to
   * the page, so `defineAction` refuses the two together.
   */
  approvalProof?: "review-page";
  /**
   * `false`: every call the `needsApproval` rule asks about asks again. The
   * card offers no "Always allow", and no-approvals mode does not skip it.
   */
  allowPersistentApproval?: boolean;
  /**
   * Authorization gate that runs before `run()` on **every** caller — agent
   * tool, HTTP, frontend, MCP, A2A, and CLI. It wraps `run` itself rather than
   * hanging off the action entry, because a flag consulted by the dispatcher
   * only guards the dispatchers that remember to consult it.
   *
   * This is *authorization*, not approval: `needsApproval` asks a human to
   * bless one call the caller is already allowed to make, while `authorize`
   * decides whether they are allowed at all. It also does not replace
   * `accessFilter` / `assertAccess` — those scope which rows a permitted caller
   * may see; this decides whether the operation is open to them.
   *
   * ```ts
   * import { coachAccess } from "../lib/access.js";
   *
   * export default defineAction({
   *   description: "Archive a training plan.",
   *   schema,
   *   authorize: coachAccess.requireAny("coach-admin"),
   *   run: async (args) => { ... },
   * });
   * ```
   */
  authorize?: ActionAuthorize<StandardSchemaV1.InferOutput<TSchema>>;
  access?: ActionAccessConfig;
  audit?: ActionAuditConfig;
}

interface DefineActionWithParams<
  TParams extends Record<string, ParameterSchema> | undefined =
    | Record<string, ParameterSchema>
    | undefined,
  TReturn = any,
  TOutputSchema extends StandardSchemaV1 | undefined =
    | StandardSchemaV1
    | undefined,
  TStrategy extends ActionOutputErrorStrategy = ActionOutputErrorStrategy,
> {
  title?: string;
  description: string;
  parameters?: TParams;
  schema?: never;
  agentInputSchema?: never;
  outputSchema?: TOutputSchema;
  outputErrorStrategy?: TStrategy;
  /** @deprecated See `DefineActionWithSchema.outputFallback`. */
  outputFallback?: TReturn;
  errors?: ActionErrors<string>;
  mcpOutputSchema?: boolean;
  run: (
    args: InferParams<TParams>,
    ctx?: ActionRunContext,
  ) => Promise<TReturn> | TReturn;
  http?: ActionHttpConfig | false;
  requiresAuth?: boolean;
  maxBodyBytes?: number;
  uiOnly?: boolean;
  /** Refuse this action from a full-app embed session, such as an app panel
   *  in an MCP host: minting credentials, changing passwords, members or
   *  provider keys needs the owner's own signed-in browser. */
  requiresSignedInBrowser?: boolean;
  /** See `privileged` on the schema form above. */
  privileged?: boolean | ((input: InferParams<TParams>) => boolean);
  /** Returns an embed start URL that another app on its own origin minted
   *  for the caller, which the MCP server keeps instead of re-minting. */
  opensAnotherAppEmbed?: boolean;
  /** Marks a write action whose explicit job is opening a view in the UI when
   *  called by an agent without `intent: "open"`. Ignored on `readOnly` actions. */
  allowsAgentNavigation?: boolean;
  agentTool?: boolean;
  mcpTool?: ActionMcpTool;
  mcpAnnotations?: ActionMcpToolAnnotations;
  /** See `mcpScript` on the schema form above. */
  mcpScript?: "read" | "write";
  mcpScriptWrite?: McpScriptWriteContract<InferParams<TParams>>;
  mcpScriptApproval?: McpScriptApprovalContract<InferParams<TParams>>;
  deferLoading?: boolean;
  /** See `searchHints` on the schema form above. */
  searchHints?: readonly string[];
  eagerInputStreaming?: boolean;
  emptyListsEraseNothing?: boolean;
  /** Top-level fields whose empty values are unambiguous alongside optional null padding. */
  nullPaddingSafeEmptyFields?: readonly string[];
  readOnly?: boolean;
  /** Lets a verified user turn from an outside MCP client use the app page's
   *  short-lived turn grant for this action: `"read"` for reads, `"approval"`
   *  for writes that still need the person's approval on the review page,
   *  `"direct"` for writes that need an admitted grant and then run at once
   *  when the `needsApproval` predicate (required, a function) returns
   *  exactly `false` for that call; any other answer, a throw included,
   *  sends the call to the review page. Absent means no grant; it is never
   *  inferred from `readOnly`. Advertised
   *  in the MCP tool listing as `_meta["agent-native/userTurn"]`. */
  userTurn?: ActionUserTurn;
  /** Over MCP, refuse this action unless the call carries an admitted user
   *  turn grant: client-side approval cannot stand in for it. Needs
   *  `userTurn: "approval"`. */
  requiresUserTurn?: boolean;
  grounding?: boolean;
  allowInPlanMode?: boolean;
  planMode?: ActionPlanModeConfig<InferParams<TParams>>;
  changeEvents?: boolean;
  persistInBrowser?: boolean;
  persistInChatHistory?: boolean;
  changeResource?: (
    input: InferParams<TParams>,
    result: TReturn,
  ) => ActionChangeResource | null | undefined;
  parallelSafe?: boolean;
  /** See `ActionDefinition.retrySafe`. */
  retrySafe?: boolean | ((input: InferParams<TParams>) => boolean);
  /** See `automatic` on the schema form above. */
  automatic?:
    | boolean
    | ((input: InferParams<TParams>, ctx: ActionRunContext) => boolean);
  /** See `ActionDefinition.zonelessTimes`. */
  zonelessTimes?: "calendar";
  endsTurn?: boolean;
  dedupe?: boolean;
  toolCallable?: boolean;
  agentDiscoveryAvailable?: (
    context?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  capabilityScopes?: readonly string[];
  publicAgent?: PublicAgentActionConfig;
  link?: ActionLinkBuilder;
  mcpApp?: ActionMcpAppConfig;
  chatUI?: ActionChatUIConfig;
  timeoutMs?: number;
  maxResultChars?: number;
  needsApproval?:
    | boolean
    | ((
        args: InferParams<TParams>,
        ctx?: ActionRunContext,
      ) => boolean | Promise<boolean>);
  /**
   * The question the approval card asks for this call, such as "Make 5
   * recordings public?". Read only when `needsApproval` asks, and kept
   * synchronous so wording can't hold up the approval. Without it, or when it
   * throws, the card asks a generic question.
   */
  approvalLabel?: (
    args: InferParams<TParams>,
    ctx?: ActionRunContext,
  ) => string;
  /** See `DefineActionWithSchema.mcpNeedsApproval`. */
  mcpNeedsApproval?: (
    args: InferParams<TParams>,
    ctx?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  /** See `DefineActionWithSchema.approvalNotice`. */
  approvalNotice?: (
    args: InferParams<TParams>,
    ctx: ActionApprovalNoticeContext,
  ) => string | undefined | Promise<string | undefined>;
  /** See `DefineActionWithSchema.approvalProof`. */
  approvalProof?: "review-page";
  allowPersistentApproval?: boolean;
  authorize?: ActionAuthorize<InferParams<TParams>>;
  access?: ActionAccessConfig;
  audit?: ActionAuditConfig;
}

export interface ActionDefinition<TInput, TReturn> {
  readonly run: (
    args: TInput,
    ctx?: ActionRunContext,
  ) => Promise<TReturn> | TReturn;
  /** @internal Framework use only — do not call directly. */
  readonly tool: import("./agent/types.js").ActionTool;
  readonly http?: ActionHttpConfig | false;
  readonly requiresAuth?: boolean;
  readonly maxBodyBytes?: number;
  readonly uiOnly?: boolean;
  readonly requiresSignedInBrowser?: boolean;
  /** See `privileged` on the action options. */
  readonly privileged?: boolean | ((input: TInput) => boolean);
  readonly opensAnotherAppEmbed?: boolean;
  readonly agentTool?: boolean;
  readonly mcpTool?: ActionMcpTool;
  readonly mcpAnnotations?: ActionMcpToolAnnotations;
  readonly mcpScript?: "read" | "write";
  readonly mcpScriptWrite?: McpScriptWriteContract;
  readonly mcpScriptApproval?: McpScriptApprovalContract;
  readonly deferLoading?: boolean;
  readonly searchHints?: readonly string[];
  readonly eagerInputStreaming?: boolean;
  readonly emptyListsEraseNothing?: boolean;
  readonly nullPaddingSafeEmptyFields?: readonly string[];
  readonly readOnly?: boolean;
  /** See `userTurn` on the action options. */
  readonly userTurn?: ActionUserTurn;
  readonly requiresUserTurn?: boolean;
  readonly grounding?: boolean;
  readonly allowInPlanMode?: boolean;
  readonly planMode?: ActionPlanModeConfig<TInput>;
  readonly changeEvents?: boolean;
  readonly persistInBrowser?: boolean;
  readonly persistInChatHistory?: boolean;
  readonly changeResource?: (
    input: TInput,
    result: TReturn,
  ) => ActionChangeResource | null | undefined;
  readonly parallelSafe?: boolean;
  readonly retrySafe?: boolean | ((input: TInput) => boolean);
  /** See `automatic` on the action options. */
  readonly automatic?:
    | boolean
    | ((input: TInput, ctx: ActionRunContext) => boolean);
  readonly zonelessTimes?: "calendar";
  readonly endsTurn?: boolean;
  readonly dedupe?: boolean;
  readonly toolCallable?: boolean;
  readonly agentDiscoveryAvailable?: (
    context?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  readonly capabilityScopes?: readonly string[];
  readonly publicAgent?: PublicAgentActionConfig;
  readonly link?: ActionLinkBuilder;
  readonly mcpApp?: ActionMcpAppConfig;
  readonly chatUI?: ActionChatUIConfig;
  readonly timeoutMs?: number;
  readonly maxResultChars?: number;
  readonly outputSchema?: StandardSchemaV1;
  readonly outputErrorStrategy?: ActionOutputErrorStrategy;
  /** @deprecated See `DefineActionWithSchema.outputFallback`. */
  readonly outputFallback?: TReturn;
  /** Present only when the action declared `errors`. */
  readonly errorCodes?: readonly string[];
  /** Present only when the action opted in with `mcpOutputSchema: true`. */
  readonly mcpOutputContract?: ActionMcpOutputContract;
  readonly needsApproval?:
    | boolean
    | ((args: TInput, ctx?: ActionRunContext) => boolean | Promise<boolean>);
  readonly approvalLabel?: (args: TInput, ctx?: ActionRunContext) => string;
  readonly mcpNeedsApproval?: (
    args: TInput,
    ctx?: ActionRunContext,
  ) => boolean | Promise<boolean>;
  readonly approvalNotice?: (
    args: TInput,
    ctx: ActionApprovalNoticeContext,
  ) => string | undefined | Promise<string | undefined>;
  readonly approvalProof?: "review-page";
  readonly allowPersistentApproval?: boolean;
  readonly audit?: ActionAuditConfig;
  readonly access?: ActionAccessConfig;
}

const MAX_SEARCH_HINTS = 12;
const MAX_SEARCH_HINT_CHARS = 60;

/**
 * An action's own definition is invalid. Loaders never skip such an action or
 * fall back to wrapping it as a CLI script: the app fails to load, naming the
 * action, until the definition is fixed.
 */
export class ActionDefinitionError extends TypeError {
  readonly actionDefinitionError = true;
  readonly actionName: string | undefined;

  constructor(message: string, actionName?: string) {
    super(actionName ? `Action "${actionName}": ${message}` : message);
    this.name = "ActionDefinitionError";
    this.actionName = actionName;
  }
}

export function isActionDefinitionError(
  error: unknown,
): error is ActionDefinitionError {
  return (
    error instanceof ActionDefinitionError ||
    (!!error &&
      typeof error === "object" &&
      (error as { actionDefinitionError?: unknown }).actionDefinitionError ===
        true)
  );
}

/**
 * The same error naming `actionName`, for a loader that knows the name the
 * definition itself could not report.
 */
export function namedActionDefinitionError(
  error: ActionDefinitionError,
  actionName: string,
): ActionDefinitionError {
  return error.actionName
    ? error
    : new ActionDefinitionError(error.message, actionName);
}

/** Throws unless `value` is absent or a valid hint list. */
export function validateSearchHints(
  value: unknown,
  actionName?: string,
): readonly string[] | undefined {
  if (value === undefined) return undefined;
  if (
    !Array.isArray(value) ||
    value.length > MAX_SEARCH_HINTS ||
    value.some(
      (hint) =>
        typeof hint !== "string" ||
        hint.trim().length === 0 ||
        hint.length > MAX_SEARCH_HINT_CHARS,
    )
  ) {
    throw new ActionDefinitionError(
      `searchHints must be at most ${MAX_SEARCH_HINTS} non-empty strings of up to ${MAX_SEARCH_HINT_CHARS} characters.`,
      actionName,
    );
  }
  return Object.freeze([...value]);
}

export function defineAction<TSchema extends StandardSchemaV1, TReturn>(
  options: DefineActionWithSchema<TSchema, TReturn, undefined>,
): ActionDefinition<StandardSchemaV1.InferInput<TSchema>, TReturn>;
export function defineAction<
  TParams extends Record<string, ParameterSchema> | undefined,
  TReturn,
>(
  options: DefineActionWithParams<TParams, TReturn, undefined>,
): ActionDefinition<InferParams<TParams>, TReturn>;
// With an `outputSchema`, `run` must return the schema's input. Under the
// default strict strategy the action returns the schema's output; `"warn"`
// can pass `run`'s value through and `"fallback"` returns `outputFallback`,
// so those also admit the input shape. These come last, so a `run` whose
// result does not match is reported against them.
export function defineAction<
  TParams extends Record<string, ParameterSchema> | undefined,
  TOutputSchema extends StandardSchemaV1,
  TStrategy extends ActionOutputErrorStrategy = "strict",
>(
  options: DefineActionWithParams<
    TParams,
    StandardSchemaV1.InferInput<TOutputSchema>,
    TOutputSchema,
    TStrategy
  > & { outputSchema: TOutputSchema },
): ActionDefinition<
  InferParams<TParams>,
  ActionOutputResult<TOutputSchema, TStrategy>
>;
export function defineAction<
  TSchema extends StandardSchemaV1,
  TOutputSchema extends StandardSchemaV1,
  TStrategy extends ActionOutputErrorStrategy = "strict",
>(
  options: DefineActionWithSchema<
    TSchema,
    StandardSchemaV1.InferInput<TOutputSchema>,
    TOutputSchema,
    TStrategy
  > & { outputSchema: TOutputSchema },
): ActionDefinition<
  StandardSchemaV1.InferInput<TSchema>,
  ActionOutputResult<TOutputSchema, TStrategy>
>;
export function defineAction(options: any) {
  const hasSchema = options.schema && "~standard" in options.schema;
  if (
    options.userTurn === "direct" &&
    (typeof options.needsApproval !== "function" ||
      options.requiresUserTurn === true)
  ) {
    throw new Error(
      'defineAction: userTurn: "direct" needs a needsApproval predicate (a function) that decides each call, and no requiresUserTurn; a direct write always needs an admitted grant.',
    );
  }
  if (options.requiresUserTurn === true && options.userTurn !== "approval") {
    throw new Error(
      'defineAction: requiresUserTurn needs userTurn: "approval"; without it no MCP call could ever run the action.',
    );
  }

  if (
    options.userTurn === "approval" &&
    options.requiresUserTurn !== true &&
    (options.needsApproval === undefined || options.needsApproval === false)
  ) {
    throw new Error(
      'defineAction: userTurn: "approval" needs needsApproval (not false) or requiresUserTurn; otherwise a call without an admitted grant would run the write unattended.',
    );
  }
  if (
    options.approvalProof !== undefined &&
    options.approvalProof !== "review-page"
  ) {
    throw new Error(
      'defineAction: approvalProof is "review-page" or left out; any other value would weaken the proof it names.',
    );
  }
  if (
    options.approvalProof === "review-page" &&
    isReversibleWriteInlineApprovalAction(options)
  ) {
    throw new Error(
      'defineAction: approvalProof: "review-page" can\'t be combined with a reversible-write inline approval, which never links to the review page, so no call could be approved.',
    );
  }
  for (const key of ["mcpNeedsApproval", "approvalNotice"] as const) {
    if (options[key] !== undefined && typeof options[key] !== "function") {
      throw new Error(`defineAction: ${key} must be a function.`);
    }
  }

  const tool: ActionTool = {
    ...(typeof options.title === "string" && options.title.trim()
      ? { title: options.title.trim() }
      : {}),
    description: options.description,
    ...(!hasSchema && options.parameters
      ? {
          parameters: {
            type: "object" as const,
            properties: options.parameters,
          },
        }
      : {}),
  };
  // Converting a schema to JSON Schema is the dominant module-scope cost of an
  // action-heavy app's cold start, so convert only the schema the agent sees,
  // and only when something first reads it. `convertedParameters` is the one
  // place that converts: it records the verdict against this `tool`, so readers
  // of the verdict read `parameters` first (`usableInputSchema`, `derivedTool`).
  let convertedParameters: () => ActionTool["parameters"] = () => undefined;
  if (hasSchema) {
    const agentSchema =
      options.agentInputSchema && "~standard" in options.agentInputSchema
        ? options.agentInputSchema
        : options.schema;
    let converted: ConvertedSchema | undefined;
    convertedParameters = () => {
      if (!converted) {
        converted = schemaToJsonSchema(agentSchema, options.description);
        if (converted.verdict) {
          recordInputSchemaVerdict(tool, converted.verdict);
        }
      }
      return converted.parameters;
    };
    Object.defineProperty(tool, "parameters", {
      enumerable: true,
      configurable: true,
      get: convertedParameters,
      // An assigned schema replaces what the agent sees, as it did when this
      // was a plain property. The schema's own conversion still runs first, so
      // its verdict is recorded and validation keeps using it.
      set(value: ActionTool["parameters"]) {
        convertedParameters();
        Object.defineProperty(tool, "parameters", {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      },
    });
  }

  const executionKey = {};
  const ownFrame = () => {
    const frame = actionExecutionStorage?.getStore()?.frame;
    return frame?.key === executionKey ? frame : undefined;
  };
  const handlerRun = async (args: any, ctx?: ActionRunContext) => {
    const frame = ownFrame();
    if (frame) {
      frame.handlerEntered = true;
      // Evidence for this call and every call it runs inside, whatever
      // they were declared to do.
      if (frame.writes) {
        for (let f: ActionExecutionFrame | undefined = frame; f; f = f.parent) {
          f.writeEntered = true;
          if (f !== frame) f.nestedWriteEntered = true;
          if (frame.emitsChange) f.changeEntered = true;
        }
      }
    }
    if (ctx?.caller === "frontend") return options.run(args, ctx);
    return runWithProviderInteractiveScope(
      (ctx?.caller === "tool" &&
        (isProviderInteractiveScope() ||
          isDurableProviderInteractiveScope())) ||
        (ctx?.caller === "mcp" &&
          currentInvocationEvidence()?.providerInteractive === true) ||
        (ctx?.caller === "a2a" && isA2AForegroundCall()),
      () => options.run(args, ctx),
    );
  };
  // An action that needs the owner's own signed-in browser needs the owner,
  // which an identity every visitor shares is not.
  const privileged =
    options.privileged === true || typeof options.privileged === "function"
      ? (options.privileged as boolean | ((input: unknown) => boolean))
      : options.privileged === undefined &&
          options.requiresSignedInBrowser === true
        ? true
        : undefined;
  const privilegeCheckedRun = privileged
    ? wrapRunWithPrivilegedCaller(handlerRun, privileged)
    : handlerRun;
  const accessCheckedRun =
    typeof options.authorize === "function" || options.access
      ? wrapRunWithAccess(
          privilegeCheckedRun,
          options.access,
          options.authorize,
        )
      : privilegeCheckedRun;
  // Access checks query the database too, so they convert the same way.
  const guardedRun = async (
    args: any,
    ctx?: ActionRunContext,
    gateArgs?: () => unknown,
  ) => {
    try {
      return await accessCheckedRun(args, ctx, gateArgs);
    } catch (error) {
      throw typedTransactionConflict(error);
    }
  };
  const uiOnlyGuardedRun =
    options.uiOnly === true
      ? async (args: any, ctx?: ActionRunContext, gateArgs?: () => unknown) => {
          if (ctx?.caller !== "frontend") {
            fail("This action can only be called from the signed-in app UI.", {
              errorCode: "ui_only_action",
              statusCode: 403,
            });
          }
          return guardedRun(args, ctx, gateArgs);
        }
      : guardedRun;

  const hasOutputSchema =
    options.outputSchema && "~standard" in options.outputSchema;
  const outputErrorStrategy: ActionOutputErrorStrategy =
    options.outputErrorStrategy === "strict" ||
    options.outputErrorStrategy === "warn" ||
    options.outputErrorStrategy === "fallback"
      ? options.outputErrorStrategy
      : "strict";

  const httpConfig = options.http as ActionHttpConfig | false | undefined;
  const inferredReadOnly =
    httpConfig !== false &&
    httpConfig !== undefined &&
    httpConfig.method === "GET";
  const readOnly: boolean | undefined =
    typeof options.readOnly === "boolean"
      ? options.readOnly
      : inferredReadOnly
        ? true
        : undefined;

  const checkOutput = hasOutputSchema
    ? outputValidator(
        options.outputSchema,
        outputErrorStrategy,
        options.outputFallback,
        options.description,
      )
    : undefined;
  const classificationEntry = {
    ...(readOnly !== undefined ? { readOnly } : {}),
    ...(options.planMode !== undefined ? { planMode: options.planMode } : {}),
  };
  // Runs inside input validation, so a call is classified from the arguments
  // `run` receives, defaults applied, and inside audit and tracking, so an
  // invalid call is still recorded as a failed run.
  const classifiedRun = async (args: any, ctx?: ActionRunContext) => {
    // Classify before `run`, which may change `args`: the effect of a call is
    // what it was asked to do. A prepared call keeps the classification its
    // gates read.
    const prepared = takePreparedClassification(ctx, args, executionKey);
    const callReadOnly = prepared
      ? prepared.readOnly
      : actionCallReadOnly(classificationEntry, args);
    const frame = ownFrame();
    if (frame) {
      frame.writes = callReadOnly !== true;
      frame.emitsChange = options.changeEvents !== false;
      frame.allowsAgentNavigation =
        options.allowsAgentNavigation === true && callReadOnly !== true;
    }
    // What the call has done so far: whether a write entered its handler in
    // it or in a call nested in it. Without a frame nothing tracks that, so
    // its classification stands in, and a write is assumed to have run.
    const effect = (): ActionOutputEffect =>
      frame
        ? frame.writeEntered
          ? "committed"
          : "none"
        : actionOutputEffect(callReadOnly);
    // Readers after the run, and the gates before the handler, each get
    // their own copy of a prepared call: one could change what the next
    // reads, or what the handler runs.
    const gateArgs = prepared
      ? () => preparedCallArguments(prepared)
      : () => args;
    // A call nested in another with the same context is not the action the
    // context names, so its failures do not name it. Untracked, nesting
    // cannot be told, so none does.
    let actionName: string | undefined;
    if (frame) {
      frame.record = {
        get args() {
          return gateArgs();
        },
        readOnly: callReadOnly,
        evidence: frame,
      };
      if (frame.outcome) frame.outcome.record = frame.record;
      frame.context = ctx;
      let nested = false;
      for (let f = frame.parent; f && !nested; f = f.parent) {
        nested = ctx !== undefined && f.context === ctx;
      }
      if (!nested) actionName = ctx?.actionName;
      frame.isNavigateAction = actionName === "navigate";
    }
    let ran = false;
    try {
      const output = await uiOnlyGuardedRun(args, ctx, gateArgs);
      ran = true;
      return checkOutput
        ? await checkOutput(output, { actionName, effect: effect() })
        : output;
    } catch (thrown) {
      if (
        !ran &&
        frame?.isNavigateAction &&
        isAgentNavigationRefusedError(thrown) &&
        thrown.reason !== "read-only-action"
      ) {
        return buildAgentNavigationKeptResult(
          thrown.reason,
          thrown.currentView,
        );
      }
      const error = readableFailure(thrown);
      // Raised by this handler, not passed up through a nested call's
      // boundary, with no nested write entered.
      if (
        !ran &&
        frame &&
        isNoWriteError(error) &&
        !frame.nestedWriteEntered &&
        actionExecutionStorage?.getStore()?.failures.get(error) === undefined
      ) {
        verifiedNoWrites.add(error);
        frame.raised = error;
        throw error;
      }
      if (!ran && effect() !== "committed") throw error;
      const raised = ran ? error : withCommittedEffect(error);
      if (frame) frame.raised = raised;
      throw raised;
    }
  };
  const run = hasSchema
    ? wrapWithValidation(
        options.schema,
        classifiedRun,
        convertedParameters,
        options.persistInChatHistory === false,
      )
    : classifiedRun;

  const uiOnly: boolean | undefined =
    typeof options.uiOnly === "boolean" ? options.uiOnly : undefined;

  const auditConfig = normalizeAuditConfig(options.audit);
  const actionIsPrivate = options.persistInChatHistory === false;
  let effectiveAuditConfig: ActionAuditConfig | undefined;
  if (actionIsPrivate) {
    const { target: _target, summary: _summary, ...shared } = auditConfig ?? {};
    effectiveAuditConfig = { ...shared, recordInputs: false };
  } else {
    effectiveAuditConfig = auditConfig;
  }
  const finalRun = resolveAuditAttach(effectiveAuditConfig, readOnly)
    ? wrapRunWithAudit(run, effectiveAuditConfig, actionIsPrivate)
    : run;
  const automatic =
    typeof options.automatic === "boolean" ||
    typeof options.automatic === "function"
      ? options.automatic
      : undefined;
  const validatedCopy = async (args: unknown): Promise<unknown> => {
    const copy = copyActionArguments(snapshotActionArguments(args).value);
    if (!hasSchema) return copy;
    const value = await validateActionArgs(
      options.schema,
      copy,
      convertedParameters(),
    );
    if (typeof args === "object" && args !== null) {
      labelValidatedArgs.set(args, { schema: options.schema, value });
    }
    return copyActionArguments(snapshotActionArguments(value).value);
  };
  const actionKind = async (
    args: unknown,
    ctx: ActionRunContext,
    fromAppUi: boolean,
  ): Promise<AgentNativeActionKind> => {
    const prepared = preparedRunFor(ctx, args);
    const intent = prepared?.key === executionKey ? prepared.intent : undefined;
    let input: Promise<unknown> | undefined;
    const callInput = () =>
      (input ??= intent
        ? Promise.resolve(preparedCallArguments(intent))
        : validatedCopy(args));
    try {
      const callReadOnly = intent
        ? intent.readOnly
        : options.planMode !== undefined &&
          actionCallReadOnly(classificationEntry, await callInput());
      if (callReadOnly === true) return "read";
      if (!fromAppUi) return "write";
      return actionCallIsAutomatic(
        { automatic },
        typeof automatic === "function" ? await callInput() : args,
        ctx,
      )
        ? "automatic"
        : "write";
    } catch {
      // coercion-ok: invalid or uncopyable arguments stay counted as a write.
      return "write";
    }
  };
  const trackingOptions = {
    includeOutputId: options.persistInChatHistory !== false,
    actionKind,
  };
  const trackedRun = wrapRunWithServicePrincipalGrant(
    wrapRunWithActionTracking(
      async (args: unknown, ctx?: ActionRunContext) => {
        try {
          return await finalRun(args, ctx);
        } finally {
          if (typeof args === "object" && args !== null) {
            labelValidatedArgs.delete(args);
          }
        }
      },
      readOnly,
      trackingOptions,
    ),
  );
  const invalidCallRun = wrapRunWithActionTracking(
    resolveAuditAttach(effectiveAuditConfig, readOnly)
      ? wrapRunWithAudit(
          throwInvalidCallError,
          effectiveAuditConfig,
          actionIsPrivate,
        )
      : throwInvalidCallError,
    readOnly,
    trackingOptions,
  );

  const toolCallable: boolean | undefined =
    typeof options.toolCallable === "boolean"
      ? options.toolCallable
      : undefined;
  const agentTool: boolean | undefined =
    typeof options.agentTool === "boolean" ? options.agentTool : undefined;
  const mcpTool: ActionMcpTool | undefined =
    typeof options.mcpTool === "boolean" || options.mcpTool === "search"
      ? options.mcpTool
      : undefined;
  const mcpAnnotations: ActionMcpToolAnnotations | undefined =
    options.mcpAnnotations === undefined
      ? undefined
      : options.mcpAnnotations &&
          typeof options.mcpAnnotations === "object" &&
          !Array.isArray(options.mcpAnnotations) &&
          typeof options.mcpAnnotations.readOnlyHint === "boolean" &&
          typeof options.mcpAnnotations.destructiveHint === "boolean" &&
          typeof options.mcpAnnotations.openWorldHint === "boolean" &&
          (options.mcpAnnotations.idempotentHint === undefined ||
            typeof options.mcpAnnotations.idempotentHint === "boolean")
        ? options.mcpAnnotations
        : (() => {
            throw new TypeError(
              "mcpAnnotations must define boolean readOnlyHint, destructiveHint, and openWorldHint values; idempotentHint is an optional boolean.",
            );
          })();
  const mcpScript = (() => {
    if (options.mcpScript === undefined) {
      if (options.mcpScriptWrite !== undefined) {
        throw new TypeError('mcpScriptWrite needs mcpScript: "write".');
      }
      if (options.mcpScriptApproval !== undefined) {
        throw new TypeError('mcpScriptApproval needs mcpScript: "write".');
      }
      return undefined;
    }
    const mode: unknown = options.mcpScript;
    if (mode !== "read" && mode !== "write") {
      throw new TypeError(
        'mcpScript must be "read" or "write" when it is set.',
      );
    }
    const isRead = isMcpReadOnlyTool({
      readOnly: readOnly === true,
      ...(options.planMode === undefined ? {} : { planMode: options.planMode }),
      ...(mcpAnnotations === undefined ? {} : { mcpAnnotations }),
    });
    if (mode === "read" && !isRead) {
      throw new TypeError(
        'mcpScript: "read" requires a read-only action: readOnly: true, no planMode effect other than "read", and no readOnlyHint: false.',
      );
    }
    if (mode === "write" && isRead) {
      throw new TypeError(
        'mcpScript: "write" is for an action that changes data; a read-only action declares mcpScript: "read".',
      );
    }
    if (mode === "read" && mcpAnnotations?.destructiveHint === true) {
      throw new TypeError(
        'mcpScript: "read" cannot be set on an action annotated destructiveHint: true.',
      );
    }
    if (options.publicAgent?.isConsequential === true) {
      throw new TypeError(
        `mcpScript: "${mode}" cannot be set on an action that asks for approval or is consequential.`,
      );
    }
    const asks =
      (options.needsApproval !== undefined &&
        options.needsApproval !== false) ||
      options.mcpNeedsApproval !== undefined;
    if (options.mcpScriptApproval !== undefined) {
      if (mode !== "write") {
        throw new TypeError('mcpScriptApproval needs mcpScript: "write".');
      }
      if (!asks) {
        throw new TypeError(
          "mcpScriptApproval is for an action that asks for approval: needsApproval or mcpNeedsApproval.",
        );
      }
      if (
        options.userTurn !== undefined ||
        options.requiresUserTurn === true ||
        options.approvalProof === "review-page"
      ) {
        throw new TypeError(
          "mcpScriptApproval asks in the client's own form, so it cannot be set on an action that needs a user turn or the review page.",
        );
      }
      if (!isMcpScriptApprovalContract(options.mcpScriptApproval)) {
        throw new TypeError(
          "mcpScriptApproval needs a preview function and freshness with reads, recheck and an optional written function.",
        );
      }
    } else if (
      options.needsApproval !== undefined &&
      options.needsApproval !== false
    ) {
      throw new TypeError(
        `mcpScript: "${mode}" cannot be set on an action that asks for approval or is consequential.`,
      );
    }
    if (mode === "read") {
      if (options.mcpScriptWrite !== undefined) {
        throw new TypeError('mcpScriptWrite needs mcpScript: "write".');
      }
      return "read" as const;
    }
    if (!isMcpScriptWriteContract(options.mcpScriptWrite)) {
      throw new TypeError(
        'mcpScript: "write" needs mcpScriptWrite with rowBound, receiptLocator, reconcile and fence functions and a boolean destructive.',
      );
    }
    return "write" as const;
  })();
  const deferLoading: boolean | undefined =
    typeof options.deferLoading === "boolean"
      ? options.deferLoading
      : undefined;
  const searchHints = validateSearchHints(options.searchHints);
  const parallelSafe: boolean | undefined =
    typeof options.parallelSafe === "boolean"
      ? options.parallelSafe
      : undefined;
  const retrySafe =
    typeof options.retrySafe === "boolean" ||
    typeof options.retrySafe === "function"
      ? options.retrySafe
      : undefined;
  const endsTurn: boolean | undefined =
    typeof options.endsTurn === "boolean" ? options.endsTurn : undefined;
  const zonelessTimes =
    options.zonelessTimes === "calendar" ? options.zonelessTimes : undefined;
  const dedupe: boolean | undefined =
    typeof options.dedupe === "boolean" ? options.dedupe : undefined;
  const publicAgent: PublicAgentActionConfig | undefined =
    options.publicAgent &&
    typeof options.publicAgent === "object" &&
    !Array.isArray(options.publicAgent)
      ? options.publicAgent
      : undefined;
  const link: ActionLinkBuilder | undefined =
    typeof options.link === "function" ? options.link : undefined;
  const mcpApp: ActionMcpAppConfig | undefined = (() => {
    if (
      !options.mcpApp ||
      typeof options.mcpApp !== "object" ||
      Array.isArray(options.mcpApp)
    ) {
      return undefined;
    }
    if (
      (options.mcpApp.compactCatalog === true ||
        options.mcpApp.structuredContent === true ||
        Array.isArray(options.mcpApp.visibility)) &&
      !options.mcpApp.resource
    ) {
      return options.mcpApp as ActionMcpAppConfig;
    }
    if (
      options.mcpApp.resource &&
      typeof options.mcpApp.resource === "object" &&
      !Array.isArray(options.mcpApp.resource) &&
      (typeof options.mcpApp.resource.html === "string" ||
        typeof options.mcpApp.resource.html === "function")
    ) {
      return options.mcpApp as ActionMcpAppConfig;
    }
    return undefined;
  })();
  const chatUI = normalizeActionChatUIConfig(options.chatUI);
  const mcpOutputContract: ActionMcpOutputContract | undefined = (() => {
    if (options.mcpOutputSchema !== true) return undefined;
    if (!hasOutputSchema) {
      throw new TypeError("mcpOutputSchema requires an outputSchema.");
    }
    if (outputErrorStrategy !== "strict") {
      throw new TypeError(
        'mcpOutputSchema requires outputErrorStrategy: "strict", so the advertised contract is enforced.',
      );
    }
    return buildActionMcpOutputContract(options.outputSchema, {
      openLink: Boolean(link || mcpApp?.resource),
    });
  })();

  const entry = {
    tool,
    run: wrapRunWithExecutionBoundary(trackedRun, executionKey),
    ...(hasSchema ? { schema: options.schema } : {}),
    ...(hasSchema &&
    options.agentInputSchema &&
    "~standard" in options.agentInputSchema
      ? { agentInputSchema: options.agentInputSchema }
      : {}),
    ...(options.http !== undefined ? { http: options.http } : {}),
    ...(typeof options.requiresAuth === "boolean"
      ? { requiresAuth: options.requiresAuth }
      : {}),
    ...(typeof options.maxBodyBytes === "number"
      ? { maxBodyBytes: options.maxBodyBytes }
      : {}),
    ...(typeof uiOnly === "boolean" ? { uiOnly } : {}),
    ...(options.requiresSignedInBrowser === true
      ? { requiresSignedInBrowser: true }
      : {}),
    ...(privileged ? { privileged } : {}),
    ...(options.opensAnotherAppEmbed === true
      ? { opensAnotherAppEmbed: true }
      : {}),
    ...(typeof agentTool === "boolean" ? { agentTool } : {}),
    ...(mcpTool !== undefined ? { mcpTool } : {}),
    ...(mcpAnnotations ? { mcpAnnotations } : {}),
    ...(mcpScript ? { mcpScript } : {}),
    ...(mcpScript === "write"
      ? {
          mcpScriptWrite: frozenMcpScriptWriteContract(
            options.mcpScriptWrite as McpScriptWriteContract,
          ),
          ...(options.mcpScriptApproval !== undefined
            ? {
                mcpScriptApproval: frozenMcpScriptApprovalContract(
                  options.mcpScriptApproval as McpScriptApprovalContract,
                ),
              }
            : {}),
        }
      : {}),
    ...(typeof deferLoading === "boolean" ? { deferLoading } : {}),
    ...(searchHints ? { searchHints } : {}),
    ...(typeof options.eagerInputStreaming === "boolean"
      ? { eagerInputStreaming: options.eagerInputStreaming }
      : {}),
    ...(typeof options.emptyListsEraseNothing === "boolean"
      ? { emptyListsEraseNothing: options.emptyListsEraseNothing }
      : {}),
    ...(options.nullPaddingSafeEmptyFields
      ? { nullPaddingSafeEmptyFields: [...options.nullPaddingSafeEmptyFields] }
      : {}),
    ...(typeof readOnly === "boolean" ? { readOnly } : {}),
    ...(options.userTurn === "read" ||
    options.userTurn === "approval" ||
    options.userTurn === "direct"
      ? { userTurn: options.userTurn }
      : {}),
    ...(options.requiresUserTurn === true ? { requiresUserTurn: true } : {}),
    ...(typeof options.grounding === "boolean"
      ? { grounding: options.grounding }
      : {}),
    ...(typeof options.allowInPlanMode === "boolean"
      ? { allowInPlanMode: options.allowInPlanMode }
      : {}),
    ...(options.planMode &&
    typeof options.planMode === "object" &&
    !Array.isArray(options.planMode) &&
    (typeof options.planMode.effect === "function" ||
      options.planMode.effect === "read" ||
      options.planMode.effect === "write" ||
      options.planMode.effect === "unknown")
      ? { planMode: options.planMode }
      : {}),
    ...(typeof options.changeEvents === "boolean"
      ? { changeEvents: options.changeEvents }
      : {}),
    ...(typeof options.persistInBrowser === "boolean"
      ? { persistInBrowser: options.persistInBrowser }
      : {}),
    ...(typeof options.persistInChatHistory === "boolean"
      ? { persistInChatHistory: options.persistInChatHistory }
      : {}),
    ...(typeof options.changeResource === "function"
      ? { changeResource: options.changeResource }
      : {}),
    ...(typeof parallelSafe === "boolean" ? { parallelSafe } : {}),
    ...(retrySafe !== undefined ? { retrySafe } : {}),
    ...(automatic !== undefined ? { automatic } : {}),
    ...(zonelessTimes !== undefined ? { zonelessTimes } : {}),
    ...(typeof endsTurn === "boolean" ? { endsTurn } : {}),
    ...(typeof dedupe === "boolean" ? { dedupe } : {}),
    ...(typeof toolCallable === "boolean" ? { toolCallable } : {}),
    ...(typeof options.agentDiscoveryAvailable === "function"
      ? { agentDiscoveryAvailable: options.agentDiscoveryAvailable }
      : {}),
    ...(Array.isArray(options.capabilityScopes) &&
    options.capabilityScopes.length > 0
      ? { capabilityScopes: options.capabilityScopes }
      : {}),
    ...(publicAgent ? { publicAgent } : {}),
    ...(link ? { link } : {}),
    ...(mcpApp ? { mcpApp } : {}),
    ...(chatUI ? { chatUI } : {}),
    ...(typeof options.timeoutMs === "number"
      ? { timeoutMs: options.timeoutMs }
      : {}),
    ...(typeof options.maxResultChars === "number"
      ? { maxResultChars: options.maxResultChars }
      : {}),
    ...(hasOutputSchema
      ? {
          outputSchema: options.outputSchema,
          outputErrorStrategy,
          ...(outputErrorStrategy === "fallback"
            ? { outputFallback: options.outputFallback }
            : {}),
        }
      : {}),
    ...(mcpOutputContract ? { mcpOutputContract } : {}),
    ...(options.errors ? { errorCodes: options.errors.codes } : {}),
    ...(typeof options.needsApproval === "boolean" ||
    typeof options.needsApproval === "function"
      ? { needsApproval: options.needsApproval }
      : {}),
    ...(typeof options.approvalLabel === "function"
      ? { approvalLabel: options.approvalLabel }
      : {}),
    ...(typeof options.mcpNeedsApproval === "function"
      ? { mcpNeedsApproval: options.mcpNeedsApproval }
      : {}),
    ...(typeof options.approvalNotice === "function"
      ? { approvalNotice: options.approvalNotice }
      : {}),
    ...(options.approvalProof === "review-page"
      ? { approvalProof: options.approvalProof }
      : {}),
    ...(typeof options.allowPersistentApproval === "boolean"
      ? { allowPersistentApproval: options.allowPersistentApproval }
      : {}),
    ...(auditConfig ? { audit: auditConfig } : {}),
    ...(options.access ? { access: options.access } : {}),
  };
  // Enumerable on purpose: an app that wraps `run` with `{ ...entry, run }`
  // keeps the key, so the loop can still tell a pre-handler refusal from a
  // handler failure. Without it the wrapper's own frame never becomes the
  // action's frame and every validation error reads as an unknown write.
  Object.defineProperty(entry, ACTION_EXECUTION_KEY, {
    value: executionKey,
    enumerable: true,
  });
  Object.defineProperty(executionKey, ACTION_INVALID_CALL_RECORDER, {
    value: (args: unknown, ctx: ActionRunContext, error: unknown) => {
      invalidCallErrors.set(ctx, error);
      return invalidCallRun(args, ctx);
    },
  });
  // `never` input keeps the implementation compatible with every overload,
  // which `exactOptionalPropertyTypes` rejects for the inferred entry type.
  return entry as ActionDefinition<never, unknown>;
}

export function isActionExposedToExternalAgents(entry: {
  agentTool?: boolean;
  mcpTool?: ActionMcpTool;
  endsTurn?: boolean;
  uiOnly?: boolean;
}): boolean {
  if (entry.uiOnly === true) return false;
  if (entry.endsTurn === true) {
    return isMcpToolServed(entry.mcpTool);
  }
  return entry.mcpTool === undefined
    ? entry.agentTool !== false
    : isMcpToolServed(entry.mcpTool);
}

export function isActionHiddenFromEveryAgentSurface(entry: {
  agentTool?: boolean;
  mcpTool?: ActionMcpTool;
  uiOnly?: boolean;
}): boolean {
  return (
    entry.uiOnly === true ||
    (entry.agentTool === false && !isMcpToolServed(entry.mcpTool))
  );
}

function wrapRunWithAccess(
  run: (args: any, ctx?: ActionRunContext) => any,
  access: ActionAccessConfig | undefined,
  authorize: ActionAuthorize<any> | undefined,
): (
  args: any,
  ctx?: ActionRunContext,
  gateArgs?: () => unknown,
) => Promise<any> {
  return async function accessCheckedRun(
    args: any,
    ctx?: ActionRunContext,
    gateArgs: () => unknown = () => args,
  ) {
    if (access) await assertRegisteredActionAccess(access, gateArgs(), ctx);
    if (authorize) {
      const verdict = await authorize(gateArgs() as any, ctx);
      if (verdict === false) {
        const err = new Error("Not authorized") as Error & {
          statusCode: number;
        };
        err.name = "ForbiddenError";
        err.statusCode = 403;
        throw err;
      }
    }
    return run(args, ctx);
  };
}

function callIsPrivileged(
  privileged: boolean | ((input: unknown) => boolean),
  input: unknown,
): boolean {
  if (typeof privileged !== "function") return privileged;
  try {
    return privileged(input) !== false;
  } catch {
    return true;
  }
}

function wrapRunWithPrivilegedCaller<TArgs, TResult>(
  run: (
    args: TArgs,
    ctx?: ActionRunContext,
    gateArgs?: () => unknown,
  ) => Promise<TResult>,
  privileged: boolean | ((input: unknown) => boolean),
): (
  args: TArgs,
  ctx?: ActionRunContext,
  gateArgs?: () => unknown,
) => Promise<TResult> {
  return async function privilegeCheckedRun(
    args: TArgs,
    ctx?: ActionRunContext,
    gateArgs: () => unknown = () => args,
  ) {
    if (callIsPrivileged(privileged, gateArgs())) {
      const { assertPrivilegedActionCaller } =
        await import("./server/privileged-operation.js");
      assertPrivilegedActionCaller(ctx);
    }
    return run(args, ctx, gateArgs);
  };
}

/**
 * Runs outside action tracking, so a refused call is audited once as a denial
 * and never as a failed run of the action. Every route to running an action as
 * a service identity passes here.
 */
function wrapRunWithServicePrincipalGrant(
  run: (args: any, ctx?: ActionRunContext) => any,
): (args: any, ctx?: ActionRunContext) => any {
  return function grantCheckedRun(args: any, ctx?: ActionRunContext) {
    if (!parseServiceIdentityEmail(ctx?.userEmail)) return run(args, ctx);
    return import("./org/service-principal-guard.js")
      .then(({ enforceServicePrincipalActionGrant }) =>
        enforceServicePrincipalActionGrant({
          email: ctx!.userEmail,
          orgId: ctx!.orgId,
          // A missing name only passes an unrestricted grant.
          actionName: ctx!.actionName ?? "",
          ownInvocation: ctx!,
        }),
      )
      .then(() => run(args, ctx));
  };
}

function wrapRunWithAudit(
  run: (args: any, ctx?: ActionRunContext) => any,
  auditConfig: ActionAuditConfig | undefined,
  actionIsPrivate: boolean,
): (args: any, ctx?: ActionRunContext) => Promise<any> {
  return async function auditedRun(args: any, ctx?: ActionRunContext) {
    // The run consumes the preparation, and its handler may change `args`.
    const prepared = boundActionCallIntent(ctx, args);
    const recorded = prepared ? preparedCallArguments(prepared) : args;
    let result: any;
    let error: unknown;
    let threw = false;
    try {
      result = await run(args, ctx);
    } catch (err) {
      error = err;
      threw = true;
    }
    try {
      const [{ recordActionAudit }, { auditAttribution }] = await Promise.all([
        import("./audit/record.js"),
        import("./audit/attribution.js"),
      ]);
      const omitFromPersistedHistory =
        actionIsPrivate || ctx?.omitFromPersistedHistory === true;
      const {
        target: _omittedTarget,
        summary: _omittedSummary,
        ...kept
      } = auditConfig ?? {};
      const effectiveAuditConfig = omitFromPersistedHistory
        ? { ...kept, recordInputs: false }
        : auditConfig;
      const call = {
        config: effectiveAuditConfig,
        args: omitFromPersistedHistory ? {} : recorded,
        ctx,
        attribution: auditAttribution(ctx),
      };
      const audit: RecordActionAuditInput = threw
        ? {
            ...call,
            status: "error",
            error: omitFromPersistedHistory
              ? new Error("Private content omitted")
              : error,
          }
        : {
            ...call,
            status: "success",
            ...(!omitFromPersistedHistory ? { result } : {}),
          };
      if (ctx?.deferAudit) ctx.deferAudit(audit);
      else await runOutsideActionInvocation(() => recordActionAudit(audit));
    } catch {
      // Recorder failed to load/run — never affect the action.
    }
    if (threw) throw error;
    return result;
  };
}

/**
 * Remove or rewrite JSON Schema keywords that some providers' function-calling
 * schema validators reject. OpenAI (and Gemini via the Builder gateway) reject
 * `propertyNames` — which Zod v4 emits for `z.record(z.string(), …)` — with a
 * `400 invalid_function_parameters` error, causing the model turn to produce no
 * content (surfacing as an empty assistant response). Anthropic ignores the
 * keyword, so stripping it is safe across providers and keeps action schemas
 * portable. `propertyNames` only constrained object *keys*; the value/shape of
 * the object is unaffected by its removal.
 *
 * OpenAI rejects `oneOf` the same way — "Invalid schema for function 'x': …
 * 'oneOf' is not permitted" — while accepting `anyOf`. Zod v4's `toJSONSchema`
 * emits `oneOf` for every `z.discriminatedUnion`, so any action with one was
 * 400'd for the whole request before a token streamed, and the gateway folded
 * that 400 into a generic 500. Measured: 178k events / 786 users over seven
 * weeks from a single action. For a discriminated union the two keywords accept
 * the same documents, and the tool-input validator already handles both
 * (see `narrowUnionBranchErrors`), so the rewrite is behaviour-preserving.
 *
 * Only descends through actual subschema positions (properties, items, union
 * branches, definitions, etc.) — never through value-bearing keywords like
 * `default`, `const`, `enum`, or `examples`, whose objects may legitimately
 * contain a `propertyNames` data key that must be preserved.
 */
/**
 * A schema position with no `type` — what Zod emits for `z.unknown()` /
 * `z.any()` — is rejected by OpenAI with "schema must have a 'type' key",
 * 400ing the whole request exactly like `oneOf` did. There are 137 such sites
 * across the templates, so this has to be answered at the boundary rather than
 * by retyping every action.
 *
 * Expressed as a union of concrete JSON types because that shape is already
 * proven against the live validator: `setFilterDefault.value`, a
 * `z.union([string, number, boolean, null])` sitting in the same tool schema,
 * was never flagged while the typeless sibling next to it was. The default
 * writer is bounded (see `json-schema/json-value.ts`); MCP passes a writer
 * that references an unbounded root definition instead.
 *
 * Every rewrite here must only widen what the schema accepts: callers advertise
 * the result, and a host that validates arguments against it would otherwise
 * reject calls the action accepts. Removing a keyword widens only in a positive
 * position, so the keywords whose meaning depends on a sibling are handled
 * together: `patternProperties` exempts keys from `additionalProperties`,
 * every in-place applicator feeds `unevaluatedProperties`/`unevaluatedItems`,
 * and loosening `contains` raises the match count `maxContains` caps.
 */
const TYPE_SUBSTITUTE_KEYS = [
  "type",
  "anyOf",
  "oneOf",
  "allOf",
  "enum",
  "const",
  "$ref",
  "not",
] as const;

const PROVIDER_SUPPORTED_FORMATS = new Set([
  "date-time",
  "time",
  "date",
  "duration",
  "email",
  "hostname",
  "ipv4",
  "ipv6",
  "uuid",
]);

const LOOKAROUND_IN_PATTERN = /\(\?<?[=!]/;

const PROVIDER_REJECTED_KEYWORDS = [
  "propertyNames",
  "dependentSchemas",
  "dependentRequired",
  "dependencies",
  "if",
  "then",
  "else",
  "not",
] as const;

const EVALUATION_DEPENDENT_KEYWORDS = [
  "unevaluatedProperties",
  "unevaluatedItems",
] as const;

export function stripUnsupportedSchemaKeywords<T>(
  node: T,
  writeJsonValue: JsonValueWriter = writeBoundedJsonValue,
): T {
  if (!node || typeof node !== "object" || Array.isArray(node)) return node;
  const obj = node as Record<string, unknown>;

  for (const keyword of PROVIDER_REJECTED_KEYWORDS) delete obj[keyword];
  for (const keyword of EVALUATION_DEPENDENT_KEYWORDS) delete obj[keyword];
  if (obj.patternProperties !== undefined) {
    delete obj.patternProperties;
    if (obj.additionalProperties !== true) delete obj.additionalProperties;
  }
  if (obj.contains !== undefined) delete obj.maxContains;
  if (
    typeof obj.format === "string" &&
    !PROVIDER_SUPPORTED_FORMATS.has(obj.format)
  ) {
    delete obj.format;
  }
  if (
    typeof obj.pattern === "string" &&
    LOOKAROUND_IN_PATTERN.test(obj.pattern)
  ) {
    delete obj.pattern;
  }

  for (const child of subschemasOf(obj)) {
    stripUnsupportedSchemaKeywords(child.value, writeJsonValue);
  }
  if (Array.isArray(obj.oneOf)) {
    const existing = Array.isArray(obj.anyOf) ? obj.anyOf : [];
    obj.anyOf = [...existing, ...obj.oneOf];
    delete obj.oneOf;
  }
  if (Array.isArray(obj.prefixItems)) {
    if (obj.items === false) delete obj.items;
    delete obj.maxItems;
  }
  // OpenAI rejects an array with no `items` ("array schema missing items"),
  // which is how `z.tuple` emits, with `prefixItems` alone. Beside
  // `prefixItems`, `items` only covers elements past the tuple, so the
  // tuple's own positions keep their schemas.
  const types = Array.isArray(obj.type) ? obj.type : [obj.type];
  if (obj.items === undefined && types.includes("array")) {
    const items: Record<string, unknown> = {};
    writeJsonValue(items);
    obj.items = items;
  }
  if (obj.type === undefined) typeEnumeratedValues(obj);
  withStringOnlyEnum(obj);
  if (!TYPE_SUBSTITUTE_KEYS.some((key) => obj[key] !== undefined)) {
    writeJsonValue(obj);
  }
  return node;
}

/**
 * Codex lowers `const` to a one-value `enum` and types a typeless `enum` as
 * "string" (`sanitize_json_schema` in codex-rs/tools/src/json_schema.rs), so
 * `{ "const": 1 }` reaches the model as a string and a host checking against
 * it refuses `1`. The values already fix the type, so writing it accepts
 * exactly what the schema did. Values of several types split into one typed
 * anyOf branch per type, the shape every provider took for the JSON-value
 * union.
 */
function typeEnumeratedValues(obj: Record<string, unknown>): void {
  const values =
    obj.const !== undefined
      ? [obj.const]
      : Array.isArray(obj.enum)
        ? obj.enum
        : [];
  const byType = new Map<string, unknown[]>();
  for (const value of values) {
    const type = jsonTypeOf(value);
    byType.set(type, [...(byType.get(type) ?? []), value]);
  }
  // An empty `enum` stays untyped, so `defineAction` and the in-app and MCP
  // converters refuse one (`assertUsableSchema`) before they run this.
  if (byType.size === 0) return;
  if (byType.size === 1) {
    obj.type = [...byType.keys()][0];
    return;
  }
  const branches = [...byType].map(([type, members]) => {
    if (type === "null") return { type };
    const branch = { type, enum: members };
    withStringOnlyEnum(branch);
    return branch;
  });
  delete obj.const;
  delete obj.enum;
  if (obj.anyOf === undefined) obj.anyOf = branches;
  else {
    const allOf = Array.isArray(obj.allOf) ? obj.allOf : [];
    obj.allOf = [...allOf, { anyOf: branches }];
  }
}

/**
 * Gemini's `enum` holds strings only
 * (https://ai.google.dev/api/generate-content#v1beta.Schema), so an enum
 * listing any other value goes out as its type, with the values in the
 * description, as MCP does with `maxItems`: the type stays and only the list
 * goes, which widens. One value is a `const`, which says the same, and a
 * `const` beside the enum already names the one value both allow. Before they
 * run this, `defineAction` and the in-app and MCP converters refuse a `const`
 * its enum does not list and an enum with no value of its type
 * (`assertUsableSchema`), so what is left accepts a value.
 */
function withStringOnlyEnum(obj: Record<string, unknown>): void {
  const values = obj.enum;
  if (!Array.isArray(values)) return;
  if (values.every((value) => typeof value === "string")) return;
  delete obj.enum;
  if (obj.const !== undefined) return;
  if (values.length === 1) {
    obj.const = values[0];
    return;
  }
  const allowed = `Allowed values: ${values.map((value) => JSON.stringify(value)).join(", ")}.`;
  obj.description =
    typeof obj.description === "string" && obj.description
      ? `${obj.description} ${allowed}`
      : allowed;
}

interface ConvertedSchema {
  parameters: ActionTool["parameters"];
  verdict?: UnusableSchemaError | UninterpretedSchema;
}

function schemaToJsonSchema(
  schema: StandardSchemaV1,
  _description?: string,
): ConvertedSchema {
  const s = schema as any;
  const anyObject = { type: "object" as const, properties: {} };
  try {
    // Finding the emitter is part of converting: a property that throws is a
    // schema this cannot convert, not one from a library with no emitter.
    const jsonSchema = s["~standard"]?.jsonSchema;
    let emitted: unknown;
    if (jsonSchema?.input) {
      emitted = jsonSchema.input({ target: "draft-2020-12" });
    } else if (s._zod?.def) emitted = zodDefToJsonSchema(s._zod.def);
    else return { parameters: anyObject };
    // The emitter's result can be cached and shared, so it is never edited.
    // Checked before stripping, which can hide what the check finds from the
    // converters that read the parameters: a `const` loses the non-string
    // `enum` that does not list it, and `oneOf` becomes `anyOf` under a
    // reference into it unless that reference is rebased.
    const verdict = assertUsableSchema(plainJsonSnapshot(emitted));
    const source =
      verdict instanceof UninterpretedSchema ? verdict.schema : verdict;
    delete source.$schema;
    return {
      parameters: stripUnsupportedSchemaKeywords<unknown>(
        source,
      ) as ActionTool["parameters"],
      ...(verdict instanceof UninterpretedSchema ? { verdict } : {}),
    };
  } catch (error) {
    // Alone, `anyObject` would claim the schema accepts any object. With the
    // reason beside it, MCP and the in-app agent leave the action out; A2A
    // cards, the manifest and tool search still read `anyObject`.
    return { parameters: anyObject, verdict: unusableVerdict(error) };
  }
}

/**
 * An action's input schema as its schema library emits it, before
 * `schemaToJsonSchema` strips what providers reject and rewrites non-string
 * enums, so it says what validation accepts. The MCP script tools type
 * their declarations from it, because a script's arguments go to the action
 * without passing through a provider. Undefined when it cannot be emitted.
 */
export function semanticInputSchema(schema: unknown): unknown {
  if (!isPlainRecord(schema)) return undefined;
  try {
    const standard = schema["~standard"];
    const jsonSchema = isPlainRecord(standard)
      ? standard.jsonSchema
      : undefined;
    if (isPlainRecord(jsonSchema) && typeof jsonSchema.input === "function") {
      return plainJsonSnapshot(jsonSchema.input({ target: "draft-2020-12" }));
    }
    const zod = schema._zod;
    if (isPlainRecord(zod) && zod.def !== undefined) {
      return plainJsonSnapshot(zodDefToJsonSchema(zod.def));
    }
    return undefined;
  } catch (error) {
    rethrowLazyActionNotLoaded(error);
    // coercion-ok: a schema that cannot be emitted leaves the declaration to
    // the parameters every caller already sees.
    return undefined;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function zodDefToJsonSchema(def: any): any {
  const type = def.type;

  if (type === "object") {
    const properties: Record<string, any> = {};
    const required: string[] = [];
    const shape = def.shape;
    if (shape) {
      for (const [key, fieldSchema] of Object.entries(shape) as any[]) {
        const fieldDef = fieldSchema?._zod?.def;
        if (fieldDef) {
          const prop = zodDefToJsonSchema(fieldDef);
          const desc = fieldSchema?.description;
          if (desc && !prop.description) prop.description = desc;
          properties[key] = prop;
          if (
            fieldDef.type !== "optional" &&
            fieldDef.type !== "default" &&
            fieldDef.type !== "nullable"
          ) {
            required.push(key);
          }
        }
      }
    }
    const result: any = { type: "object", properties };
    if (required.length > 0) result.required = required;
    return result;
  }

  if (type === "string") {
    const result: any = { type: "string" };
    if (def.description) result.description = def.description;
    return result;
  }

  if (type === "number" || type === "float" || type === "int") {
    const result: any = { type: type === "int" ? "integer" : "number" };
    if (def.description) result.description = def.description;
    return result;
  }

  if (type === "boolean") {
    const result: any = { type: "boolean" };
    if (def.description) result.description = def.description;
    return result;
  }

  if (type === "enum") {
    const entries = def.entries;
    const enumValues = Array.isArray(entries)
      ? entries
      : typeof entries === "object" && entries !== null
        ? Object.values(entries)
        : entries;
    const result: any = { type: "string", enum: enumValues };
    if (def.description) result.description = def.description;
    return result;
  }

  if (type === "literal") {
    const values = Array.isArray(def.values)
      ? def.values
      : def.values instanceof Set
        ? [...def.values]
        : [def.value];
    const jsonTypeOf = (value: unknown) =>
      value === null ? "null" : typeof value;
    const uniqueTypes = [...new Set(values.map(jsonTypeOf))];
    if (uniqueTypes.length === 1) {
      return { type: uniqueTypes[0], enum: values };
    }
    return {
      anyOf: values.map((value: unknown) => ({
        type: jsonTypeOf(value),
        enum: [value],
      })),
    };
  }

  if (type === "array") {
    const result: any = { type: "array" };
    if (def.element?._zod?.def) {
      result.items = zodDefToJsonSchema(def.element._zod.def);
    }
    if (def.description) result.description = def.description;
    return result;
  }

  if (type === "optional") {
    if (def.innerType?._zod?.def) {
      return zodDefToJsonSchema(def.innerType._zod.def);
    }
  }

  if (type === "default") {
    if (def.innerType?._zod?.def) {
      const inner = zodDefToJsonSchema(def.innerType._zod.def);
      inner.default =
        typeof def.defaultValue === "function"
          ? def.defaultValue()
          : def.defaultValue;
      return inner;
    }
  }

  if (type === "nullable") {
    if (def.innerType?._zod?.def) {
      const inner = zodDefToJsonSchema(def.innerType._zod.def);
      return { anyOf: [inner, { type: "null" }] };
    }
  }

  if (type === "union") {
    if (def.options?.length) {
      const allLiterals = def.options.every(
        (o: any) => o?._zod?.def?.type === "literal",
      );
      if (allLiterals) {
        const values = def.options.map((o: any) => o._zod.def.value);
        const jsonTypeOf = (v: any) =>
          typeof v === "number"
            ? "number"
            : typeof v === "boolean"
              ? "boolean"
              : "string";
        const uniqueTypes = [...new Set(values.map(jsonTypeOf))];
        if (uniqueTypes.length === 1) {
          return { type: uniqueTypes[0], enum: values };
        }
        return {
          anyOf: values.map((v: any) => ({ type: jsonTypeOf(v), enum: [v] })),
        };
      }
      return {
        anyOf: def.options.map((o: any) =>
          zodDefToJsonSchema(o._zod?.def ?? {}),
        ),
      };
    }
  }

  if (type === "pipe") {
    if (def.out?._zod?.def) {
      return zodDefToJsonSchema(def.out._zod.def);
    }
    if (def.in?._zod?.def) {
      return zodDefToJsonSchema(def.in._zod.def);
    }
  }

  return { type: "string" };
}

const MAX_SIGNATURE_DEPTH = 4;
const MAX_SIGNATURE_LENGTH = 1200;

function describeSchemaType(
  spec: AgentNativeJsonSchema | undefined,
  depth: number,
): string {
  if (!spec) return "any";
  if (spec.const !== undefined) return JSON.stringify(spec.const);
  if (Array.isArray(spec.enum)) {
    return spec.enum.map((value) => JSON.stringify(value)).join("|");
  }

  const branches = spec.oneOf ?? spec.anyOf;
  if (branches?.length) {
    if (depth >= MAX_SIGNATURE_DEPTH) return "object";
    return branches
      .map((branch) => describeSchemaType(branch, depth))
      .join(" | ");
  }

  if (spec.properties && Object.keys(spec.properties).length > 0) {
    if (depth >= MAX_SIGNATURE_DEPTH) return "object";
    const required = new Set(spec.required ?? []);
    const members = Object.entries(spec.properties)
      .map(
        ([key, value]) =>
          `${key}${required.has(key) ? "*" : "?"}: ${describeSchemaType(value, depth + 1)}`,
      )
      .join(", ");
    return `{ ${members} }`;
  }

  if (spec.items) {
    if (depth >= MAX_SIGNATURE_DEPTH) return "array";
    return `array<${describeSchemaType(spec.items, depth + 1)}>`;
  }

  return Array.isArray(spec.type) ? spec.type.join("|") : (spec.type ?? "any");
}

export function describeToolParameterSignature(
  parameters: ActionTool["parameters"] | undefined,
  only?: readonly string[],
): string | null {
  const properties = parameters?.properties;
  if (!properties) return null;
  const required = new Set(parameters?.required ?? []);
  const keys = Object.keys(properties).filter(
    (key) => !only?.length || only.includes(key),
  );
  const sig = (keys.length ? keys : Object.keys(properties))
    .map(
      (key) =>
        `${key}${required.has(key) ? "*" : "?"}: ${describeSchemaType(properties[key], 1)}`,
    )
    .join(", ");
  if (!sig) return null;
  return `{ ${sig.length > MAX_SIGNATURE_LENGTH ? `${sig.slice(0, MAX_SIGNATURE_LENGTH)}…` : sig} }`;
}

/**
 * Arguments already validated for the run that receives them, so it does not
 * parse them again. A prepared call is held by its arguments object, which a
 * wrapper that rebuilds the context still passes through; arguments that are
 * not an object, and `validateActionArgs`, use the context. From
 * `actionCallIntent`, the call also carries its classification and the action
 * it was classified for.
 */
function extractNavigationIntent(args: unknown): string | undefined {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return undefined;
  }
  const { navigationMode, intent } = args as {
    navigationMode?: unknown;
    intent?: unknown;
  };
  if (
    navigationMode === "open" ||
    navigationMode === "reveal" ||
    navigationMode === "keep"
  ) {
    return navigationMode;
  }
  return typeof intent === "string" ? intent : undefined;
}

interface PreparedRun {
  readonly schema: StandardSchemaV1 | undefined;
  readonly value: unknown;
  readonly key?: object;
  readonly intent?: PreparedActionCall;
  readonly navigationIntent?: string;
}

const preparedRuns = new WeakMap<object, PreparedRun>();
const labelValidatedArgs = new WeakMap<
  object,
  { readonly schema: StandardSchemaV1; readonly value: unknown }
>();

function preparedRunHolder(ctx: unknown, args: unknown): object | undefined {
  if (args !== null && typeof args === "object" && preparedRuns.has(args)) {
    return args;
  }
  return ctx !== null && typeof ctx === "object" ? ctx : undefined;
}

function preparedRunFor(ctx: unknown, args: unknown): PreparedRun | undefined {
  const holder = preparedRunHolder(ctx, args);
  const prepared = holder ? preparedRuns.get(holder) : undefined;
  return prepared && Object.is(prepared.value, args) ? prepared : undefined;
}

/** A prepared call, consumed by the run of the action it was classified for. */
function takePreparedClassification(
  ctx: ActionRunContext | undefined,
  args: unknown,
  executionKey: object,
): PreparedActionCall | undefined {
  const prepared = preparedRunFor(ctx, args);
  if (!prepared?.intent || prepared.key !== executionKey) return undefined;
  preparedRuns.delete(preparedRunHolder(ctx, args)!);
  return prepared.intent;
}

/** What a call, and every call nested in it, has done so far. */
export interface ActionCallEvidence {
  /** A write entered its handler. */
  readonly writeEntered: boolean;
  /** A write whose action publishes changes entered its handler. */
  readonly changeEntered: boolean;
  /** One of those writes was nested in the call, not the call's own. */
  readonly nestedWriteEntered?: boolean;
  /** The framework saw the call, or one nested in it, send a write. */
  readonly writeObserved: boolean;
  /** One of those observed writes was nested in the call, not the call's own. */
  readonly nestedWriteObserved?: boolean;
  /**
   * The failure this call raised or rebuilt itself; only its typed effect
   * speaks for the call. Its own, so another call throwing it again cannot
   * change it.
   */
  readonly raised?: unknown;
}

/** One `defineAction` call as `run` received it, for the transport that made it. */
export interface ActionCallRecord {
  /**
   * The arguments after input validation applied defaults. For a prepared
   * call, each read is a fresh copy of the arguments it was prepared with.
   */
  readonly args: unknown;
  /** The call's classification, taken before `run`; `undefined` when undeclared. */
  readonly readOnly: boolean | undefined;
  /** Live while the call runs. */
  readonly evidence: ActionCallEvidence;
}

/**
 * What a dispatcher observed of one call, live from before it awaits `run`, so
 * a caller that stops waiting still reads what has run: whether it was
 * refused before any handler, and the record of the `defineAction` call it
 * ran. The record lives on the execution frame, not the context, so a wrapper
 * that rebuilds the context keeps it.
 */
export interface ActionExecutionOutcome {
  refused: boolean;
  navigationKeys?: Set<string>;
  record?: ActionCallRecord;
  /** What the call, and every call nested in it, has done; absent untracked. */
  evidence?: ActionCallEvidence;
  /** The entry is a `defineAction` action's, so its run records a call of it. */
  keyed?: boolean;
}

/**
 * Rejected action input; execution phase determines whether effects are possible.
 * `paths` names the failing fields (`tweaks.2.type`) and never carries values:
 * a segment the schema does not declare, such as a record key, is `*`.
 */
export class ActionInputValidationError extends Error {
  readonly paths: readonly string[];

  constructor(message: string, paths: readonly string[] = []) {
    super(message);
    this.paths = paths;
  }
}

function inputValidationFailure(
  error: unknown,
  privateAction: boolean,
): unknown {
  return privateAction && error instanceof ActionInputValidationError
    ? new ActionInputValidationError("Invalid action parameters", error.paths)
    : error;
}

const inputIssueSchemas = new WeakMap<object, JsonSchemaObject | undefined>();

/** Converted once, and only once an input is rejected: a rejection is the only reader. */
function inputIssueSchema(
  schema: StandardSchemaV1,
): JsonSchemaObject | undefined {
  if (inputIssueSchemas.has(schema)) return inputIssueSchemas.get(schema);
  let converted: JsonSchemaObject | undefined;
  try {
    converted = inputSchemaToJsonSchema(schema);
  } catch {
    // coercion-ok: without a JSON Schema nothing is known to be declared, so
    // every segment of an issue path is masked.
  }
  inputIssueSchemas.set(schema, converted);
  return converted;
}

const MAX_TELEMETRY_INVALID_PATHS = 8;
const MAX_TELEMETRY_INVALID_PATH_LENGTH = 120;

/** Failing field paths bounded for telemetry; undefined when there are none. */
export function telemetryInvalidPaths(
  paths: readonly string[],
): string[] | undefined {
  if (paths.length === 0) return undefined;
  // Masking folds sibling record keys into one path, so repeats are common.
  return [...new Set(paths)]
    .slice(0, MAX_TELEMETRY_INVALID_PATHS)
    .map((path) => path.slice(0, MAX_TELEMETRY_INVALID_PATH_LENGTH));
}

function wrapRunWithExecutionBoundary(
  run: ActionExecutionRun,
  key: object,
): ActionExecutionRun {
  const boundaryRun: ActionExecutionRun = async (args, ctx) => {
    if (!actionExecutionStorage) return run(args, ctx);
    const fetchStatus = observeOutboundWrites();
    const parent = actionExecutionStorage.getStore();
    const frame: ActionExecutionFrame =
      parent?.frame?.boundaryPending &&
      (parent.frame.run === boundaryRun || parent.frame.key === key)
        ? parent.frame
        : {
            key,
            run: boundaryRun,
            parent: parent?.frame,
            handlerEntered: false,
            writeEntered: false,
            changeEntered: false,
            writeObserved: false,
          };
    frame.key = key;
    frame.boundaryPending = false;
    frame.handlerEntered = false;
    const rawNavigationIntent =
      extractNavigationIntent(args) ??
      preparedRunFor(ctx, args)?.navigationIntent;
    if (rawNavigationIntent !== undefined) {
      frame.navigationIntent = rawNavigationIntent;
    }
    const state: ActionExecutionState = {
      frame,
      failures: parent?.failures ?? new WeakMap(),
    };
    return actionExecutionStorage.run(state, async () => {
      noteUnwatchedFetch(fetchStatus);
      try {
        return await run(args, ctx);
      } catch (error) {
        if (error !== null && typeof error === "object") {
          state.failures.set(error, frame);
        }
        throw error;
      }
    });
  };
  return boundaryRun;
}

/** @internal Observe one public action invocation without transferring child refusals. */
export async function runActionWithExecutionOutcome(
  run: ActionExecutionRun,
  args: unknown,
  ctx: ActionRunContext | undefined,
  outcome: ActionExecutionOutcome,
  entry?: object,
): Promise<any> {
  outcome.refused = false;
  delete outcome.record;
  delete outcome.navigationKeys;
  delete outcome.evidence;
  delete outcome.keyed;
  const vouched = takeVouchedEvidence(outcome);
  const loading = entry ? pendingActionEntryLoad(entry) : undefined;
  if (loading) {
    try {
      await loading;
    } catch (error) {
      outcome.refused = true;
      throw error;
    }
  }
  // A mutable async stack cannot safely attribute overlapping invocations,
  // so without one no row records the evidence vouched for this one.
  if (!actionExecutionStorage) return run(args, ctx);
  const fetchStatus = observeOutboundWrites();
  const parent = actionExecutionStorage.getStore();
  const entryKey = entry ? actionExecutionKey(entry) : undefined;
  const keyed = entryKey !== undefined;
  const frame: ActionExecutionFrame = {
    key: entryKey ?? {},
    run,
    parent: parent?.frame,
    handlerEntered: true,
    writeEntered: false,
    changeEntered: false,
    writeObserved: false,
    boundaryPending: true,
    outcome,
  };
  holdInvocationEvidence(frame, vouched);
  outcome.evidence = frame;
  outcome.keyed = keyed;
  // Read before the action's boundary takes it.
  const prepared = preparedRunFor(ctx, args)?.intent;
  const state: ActionExecutionState = {
    frame,
    failures: parent?.failures ?? new WeakMap(),
  };
  return actionExecutionStorage.run(state, async () => {
    noteUnwatchedFetch(fetchStatus);
    try {
      return await run(args, ctx);
    } catch (error) {
      const failure =
        error !== null && typeof error === "object"
          ? state.failures.get(error)
          : undefined;
      // Error types cannot prove non-execution once the handler has entered.
      // A keyed entry whose boundary was never entered threw in an app
      // wrapper around `run`, before any handler could start.
      outcome.refused =
        !frame.writeEntered &&
        ((!frame.handlerEntered && failure === frame) ||
          (frame.key !== undefined && frame.boundaryPending === true && keyed));
      // A typed failure from inside speaks only for the call that raised it,
      // not for a write beside it, a call the entry never recorded, or an
      // entry's own untracked write; this call reports its own effect.
      const mayHaveWritten =
        !outcome.refused &&
        actionFailureEffect(error) !== undefined &&
        invocationEffect(entry ?? {}, outcome, {
          readOnly: prepared?.readOnly,
          retrySafe:
            prepared !== undefined &&
            actionCallIsRetrySafe(entry ?? {}, preparedCallArguments(prepared)),
          failed: { error },
        }).effect !== "none";
      if (mayHaveWritten) {
        frame.raised = withCommittedEffect(error);
        throw frame.raised;
      }
      throw error;
    } finally {
      // A boundary entered once the call settled is a call of its own: it
      // cannot leave its record on this one. The evidence ends here too,
      // not when a stream or iterator the call returned is consumed: a
      // timer, an unawaited promise or that later consumption records none.
      frame.boundaryPending = false;
      endInvocationEvidence(frame);
    }
  });
}

export async function validateActionArgs(
  schema: StandardSchemaV1,
  args: unknown,
  toolParameters?: ActionTool["parameters"],
  ctx?: object,
): Promise<any> {
  try {
    return await validatedActionArgs(schema, args, toolParameters, ctx);
  } catch (error) {
    throw readableFailure(error);
  }
}

const MAX_NUL_BYTE_PATHS = 8;

function findNulBytePaths(root: unknown): Array<readonly (string | number)[]> {
  const paths: Array<readonly (string | number)[]> = [];
  const seen = new Set<object>();
  const stack: Array<{ value: unknown; path: readonly (string | number)[] }> = [
    { value: root, path: [] },
  ];
  while (stack.length > 0 && paths.length < MAX_NUL_BYTE_PATHS) {
    const current = stack.pop();
    if (!current) break;
    const { value, path } = current;
    if (typeof value === "string") {
      if (value.includes("\u0000")) {
        paths.push(path);
      }
      continue;
    }
    if (
      !value ||
      typeof value !== "object" ||
      value instanceof Date ||
      value instanceof RegExp ||
      ArrayBuffer.isView(value) ||
      seen.has(value)
    ) {
      continue;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i -= 1) {
        const desc = Object.getOwnPropertyDescriptor(value, i);
        if (!desc || "get" in desc || "set" in desc) continue;
        stack.push({ value: desc.value, path: [...path, i] });
      }
      continue;
    }
    for (const key of Object.keys(value).reverse()) {
      const desc = Object.getOwnPropertyDescriptor(value, key);
      if (!desc || "get" in desc || "set" in desc) continue;
      const nextPath = [...path, key];
      if (key.includes("\u0000")) {
        paths.push(nextPath);
        if (paths.length >= MAX_NUL_BYTE_PATHS) break;
        continue;
      }
      stack.push({ value: desc.value, path: nextPath });
    }
  }
  return paths;
}

export function assertNoNulByteActionArgs(
  value: unknown,
  schema?: StandardSchemaV1,
): void {
  const rawPaths = findNulBytePaths(value);
  if (rawPaths.length === 0) return;
  const declared = schema ? inputIssueSchema(schema) : undefined;
  const paths: string[] = [];
  const descriptions: string[] = [];
  for (const segments of rawPaths) {
    const masked =
      segments.length > 0 ? maskedIssuePath(segments, declared).join(".") : "";
    if (masked) paths.push(masked);
    descriptions.push(
      masked
        ? `${masked}: String cannot contain NUL bytes`
        : "String cannot contain NUL bytes",
    );
  }
  throw new ActionInputValidationError(
    `Invalid action parameters — ${[...new Set(descriptions)].join("; ")}.`,
    paths,
  );
}

async function validatedActionArgs(
  schema: StandardSchemaV1,
  args: unknown,
  toolParameters?: ActionTool["parameters"],
  ctx?: object,
): Promise<any> {
  args = coerceGatewayStringifiedArgs(args, toolParameters);
  const result = await schema["~standard"].validate(args);
  if (result.issues) {
    const missing: string[] = [];
    const other: string[] = [];
    const paths: string[] = [];
    const declared = inputIssueSchema(schema);
    for (const issue of flattenUnionIssues(result.issues)) {
      const pathStr = issue.path
        ? issue.path.map((p) => (typeof p === "object" ? p.key : p)).join(".")
        : "";
      if (issue.path?.length) {
        paths.push(
          maskedIssuePath(
            issue.path.map((p) => {
              const key = typeof p === "object" ? p.key : p;
              return typeof key === "number" ? key : String(key);
            }),
            declared,
          ).join("."),
        );
      }
      const msg = String(issue.message ?? "");
      if (
        pathStr &&
        (msg === "Required" ||
          /invalid.*undefined/i.test(msg) ||
          /expected.*received undefined/i.test(msg))
      ) {
        missing.push(pathStr);
      } else {
        other.push(pathStr ? `${pathStr}: ${msg}` : msg);
      }
    }

    const parts: string[] = [];
    if (missing.length > 0) {
      parts.push(
        `Missing required parameter${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}`,
      );
    }
    if (other.length > 0) {
      parts.push(other.join("; "));
    }

    let received: string;
    try {
      received = JSON.stringify(args);
      if (received.length > 500) received = received.slice(0, 500) + "…";
    } catch {
      received = String(args);
    }

    const signature = describeToolParameterSignature(toolParameters);
    const expected = signature
      ? ` Expected: ${signature} (where * = required, ? = optional).`
      : "";

    throw new ActionInputValidationError(
      `Invalid action parameters — ${parts.join(". ")}. Received: ${received}.${expected}`,
      paths,
    );
  }
  const value = (result as StandardSchemaV1.SuccessResult<any>).value;
  assertNoNulByteActionArgs(value, schema);
  const navigationIntent = extractNavigationIntent(args);
  if (ctx) {
    preparedRuns.set(ctx, {
      schema,
      value,
      ...(navigationIntent !== undefined ? { navigationIntent } : {}),
    });
  }
  return value;
}

declare const preparedActionCallBrand: unique symbol;

/**
 * One call prepared to run: its arguments as its action will run them, input
 * validation and defaults applied, and the classification of those arguments.
 * Only `actionCallIntent` makes one, and `runPreparedActionCall` executes
 * exactly these arguments with this classification, without parsing or
 * classifying them again. An entry without an input schema runs its arguments
 * as given.
 */
export type PreparedActionCall = {
  readonly valid: true;
  /**
   * Exact identity of the arguments, which approvals, replays and reuse
   * bind. Read the arguments with `preparedCallArguments`.
   */
  readonly argumentsHash: string;
  readonly [preparedActionCallBrand]: true;
} & ActionCallClassification;

/**
 * A call prepared to run, or the error validation refused it with. Gates that
 * decide whether, how, or how often a call may run read this, never the raw
 * arguments, which defaults can turn from a read into a write.
 */
export type ActionCallIntent =
  | PreparedActionCall
  | { readonly valid: false; readonly error: unknown };

/**
 * What only `actionCallIntent` can vouch for: the schema and action an intent
 * was prepared with, and the snapshot of its arguments, which no consumer
 * holds: each reads its own copy.
 */
const preparedIntents = new WeakMap<
  object,
  {
    readonly schema: StandardSchemaV1 | undefined;
    readonly key?: object;
    readonly snapshot: unknown;
    readonly navigationIntent?: string;
  }
>();

export async function actionCallIntent(
  entry: {
    schema?: unknown;
    tool?: { parameters?: ActionTool["parameters"] };
    readOnly?: boolean;
    planMode?: ActionPlanModeConfig<any>;
    persistInChatHistory?: boolean;
  },
  input: unknown,
): Promise<ActionCallIntent> {
  const loading = pendingActionEntryLoad(entry);
  if (loading) await loading;
  let args = input;
  const entrySchema = resolvedActionSchema(entry.schema);
  const schema =
    entrySchema && typeof entrySchema === "object" && "~standard" in entrySchema
      ? (entrySchema as StandardSchemaV1)
      : undefined;
  const rawNavigationIntent = extractNavigationIntent(input);
  let snapshot: ReturnType<typeof snapshotActionArguments>;
  try {
    const repaired = getStrictToolInputValidator(entry)
      ? { input, error: undefined }
      : normalizeOptionalToolPlaceholders(
          entry.tool?.parameters,
          coerceGatewayStringifiedArgs(input, entry.tool?.parameters),
          entry,
          { nullOnly: true },
        );
    if (repaired.error) throw repaired.error;
    args = repaired.input;
    if (schema) {
      args = await validateActionArgs(schema, args, entry.tool?.parameters);
    }
    // Arguments with no exact snapshot (an accessor, a Map, a class
    // instance) are refused: a gate could not be sure it read what runs.
    snapshot = snapshotActionArguments(args);
  } catch (error) {
    return {
      valid: false,
      error: inputValidationFailure(
        error,
        entry.persistInChatHistory === false,
      ),
    };
  }
  const intent = {
    valid: true,
    argumentsHash: snapshot.hash,
    ...classifyActionCall(entry, copyActionArguments(snapshot.value)),
  } as PreparedActionCall;
  const key = actionExecutionKey(entry);
  preparedIntents.set(intent, {
    schema,
    ...(key ? { key } : {}),
    snapshot: snapshot.value,
    ...(rawNavigationIntent !== undefined
      ? { navigationIntent: rawNavigationIntent }
      : {}),
  });
  return intent;
}

/**
 * Whether `call` was prepared for `entry`'s action. An entry
 * `defineAction` didn't make carries no identity to compare, so it passes.
 */
export function preparedCallIsFor(
  call: PreparedActionCall,
  entry: object,
): boolean {
  const prepared = preparedIntents.get(call);
  if (!prepared) return false;
  const key = actionExecutionKey(entry);
  return key ? prepared.key === key : true;
}

/**
 * A fresh, mutable copy of the arguments `call` was prepared with, for one
 * consumer: a gate, the handler, or a reader after the run. No two consumers
 * share one, so none can change what another reads.
 */
export function preparedCallArguments(call: PreparedActionCall): unknown {
  const prepared = preparedIntents.get(call);
  if (!prepared) {
    throw new TypeError(
      "Only a call prepared by actionCallIntent has prepared arguments.",
    );
  }
  return copyActionArguments(prepared.snapshot);
}

/**
 * `noApprovalsMode: false` decides by the predicate alone, for an approval
 * only a person's review may give (`approvalProof: "review-page"`).
 */
export interface ApprovalDecisionOptions {
  noApprovalsMode?: false;
}

async function isNoApprovalsForCall(
  entry: { allowPersistentApproval?: boolean },
  ctx: ActionRunContext,
  options: ApprovalDecisionOptions,
): Promise<boolean> {
  if (options.noApprovalsMode === false) return false;
  if (entry.allowPersistentApproval === false) return false;
  const { isNoApprovalsMode } = await import("./approval/no-approvals-mode.js");
  return isNoApprovalsMode(ctx.userEmail);
}

/**
 * Whether `call` needs a person's approval before it runs, by the action's
 * `needsApproval`. Every surface that can run an action decides with this, so
 * a predicate means the same thing to the agent loop, MCP, and HTTP. Pass the
 * whole entry: its `allowPersistentApproval` keeps no-approvals mode from
 * skipping the question.
 */
export async function preparedCallNeedsApproval(
  entry: {
    needsApproval?:
      | boolean
      | ((args: any, ctx?: ActionRunContext) => boolean | Promise<boolean>);
    allowPersistentApproval?: boolean;
  },
  call: PreparedActionCall,
  ctx: ActionRunContext,
  options: ApprovalDecisionOptions = {},
): Promise<boolean> {
  const gate = entry.needsApproval;
  if (typeof gate !== "function" && gate !== true) return false;
  if (await isNoApprovalsForCall(entry, ctx, options)) return false;
  if (typeof gate !== "function") return true;
  try {
    return Boolean(await gate(preparedCallArguments(call), ctx));
  } catch {
    // coercion-ok: a predicate that cannot decide fails closed and asks.
    return true;
  }
}

/**
 * Whether the action's `needsApproval` predicate clears `call` of review: only
 * an answer of exactly `false` (or no-approvals mode, for an action that
 * allows it). Anything else, a throw or a non-boolean included, leaves the
 * call to review, so a direct write never runs on a predicate that could not
 * decide.
 */
export async function preparedCallClearsReview(
  entry: {
    needsApproval?:
      | boolean
      | ((args: never, ctx?: ActionRunContext) => unknown);
    allowPersistentApproval?: boolean;
  },
  call: PreparedActionCall,
  ctx: ActionRunContext,
  options: ApprovalDecisionOptions = {},
): Promise<boolean> {
  if (await isNoApprovalsForCall(entry, ctx, options)) return true;
  const gate = entry.needsApproval;
  if (typeof gate !== "function") return false;
  try {
    return (
      (await (gate as (args: unknown, ctx?: ActionRunContext) => unknown)(
        preparedCallArguments(call),
        ctx,
      )) === false
    );
  } catch {
    // coercion-ok: a predicate that cannot decide leaves the call to review.
    return false;
  }
}

/**
 * The question the approval card asks for `call`, by the action's
 * `approvalLabel`. A label that fails leaves the card's generic question, so
 * wording can never stop the approval from being asked.
 */
export function preparedCallApprovalLabel(
  entry: {
    // A method, so an action's label typed for its own arguments still fits.
    approvalLabel?(args: unknown, ctx?: ActionRunContext): string;
  },
  call: PreparedActionCall,
  ctx: ActionRunContext,
): string | undefined {
  if (!entry.approvalLabel) return undefined;
  try {
    const label: unknown = entry.approvalLabel(
      preparedCallArguments(call),
      ctx,
    );
    // coercion-ok: anything but text, a promise included, keeps the generic question.
    return typeof label === "string" ? label.trim() || undefined : undefined;
  } catch (error) {
    rethrowLazyActionNotLoaded(error);
    // coercion-ok: the approval still runs, with the generic question.
    return undefined;
  }
}

/**
 * @internal Executes a prepared call: `entry.run` receives its own copy of the
 * prepared arguments, which the action's input validation and classification
 * take as prepared instead of repeating. With `outcome`, the run is observed
 * as `runActionWithExecutionOutcome` observes it.
 */
export function runPreparedActionCall(
  entry: { run(args: any, ctx?: ActionRunContext): unknown },
  call: PreparedActionCall,
  ctx: ActionRunContext,
  outcome?: ActionExecutionOutcome,
): Promise<any> {
  const prepared = preparedIntents.get(call);
  if (!prepared) {
    throw new TypeError(
      "Only a call prepared by actionCallIntent can be run as prepared.",
    );
  }
  const args = copyActionArguments(prepared.snapshot);
  preparedRuns.set(args !== null && typeof args === "object" ? args : ctx, {
    schema: prepared.schema,
    value: args,
    ...(prepared.key ? { key: prepared.key } : {}),
    intent: call,
    ...(prepared.navigationIntent !== undefined
      ? { navigationIntent: prepared.navigationIntent }
      : {}),
  });
  return outcome
    ? runActionWithExecutionOutcome(
        entry.run as ActionExecutionRun,
        args,
        ctx,
        outcome,
        entry,
      )
    : Promise.resolve(entry.run(args, ctx));
}

/** @internal The prepared call a run of these arguments executes, before its action consumes it. */
export function boundActionCallIntent(
  ctx: ActionRunContext | undefined,
  args: unknown,
): PreparedActionCall | undefined {
  return preparedRunFor(ctx, args)?.intent;
}

function wrapWithValidation(
  schema: StandardSchemaV1,
  run: Function,
  toolParameters: () => ActionTool["parameters"],
  privateAction: boolean,
): (args: any, ctx?: ActionRunContext) => any {
  return async (args: any, ctx?: ActionRunContext) => {
    if (preparedRunFor(ctx, args)?.schema === schema) return run(args, ctx);
    const labelled =
      typeof args === "object" && args !== null
        ? labelValidatedArgs.get(args)
        : undefined;
    if (labelled?.schema === schema) {
      labelValidatedArgs.delete(args);
      return run(labelled.value, ctx);
    }
    let validated: unknown;
    try {
      validated = await validateActionArgs(schema, args, toolParameters());
    } catch (error) {
      throw inputValidationFailure(error, privateAction);
    }
    return run(validated, ctx);
  };
}

function outputValidator(
  outputSchema: StandardSchemaV1,
  strategy: ActionOutputErrorStrategy,
  fallback: unknown,
  description: string | undefined,
): (
  output: unknown,
  call: { actionName?: string; effect: ActionOutputEffect },
) => Promise<unknown> {
  let semanticSchema: JsonSchemaObject | undefined;
  const contractSchema = () => {
    try {
      semanticSchema ??= outputSchemaToJsonSchema(outputSchema);
    } catch {
      // coercion-ok: without a JSON Schema nothing is known to be declared,
      // so every segment of an issue path is masked.
    }
    return semanticSchema;
  };
  return async (output, call) => {
    let result: StandardSchemaV1.Result<unknown>;
    try {
      result = await outputSchema["~standard"].validate(output);
    } catch (error) {
      // A connection request or stop from a transform is the action's own
      // signal, not a broken result, so it stops the call under every
      // strategy: the one way `"warn"` is not non-breaking. `run` already
      // returned, so it travels as the call's post-run failure.
      if (
        isAgentConnectionRequiredError(error) ||
        isAgentActionStopError(error)
      ) {
        throw postRunSignal(error, call);
      }
      // A refinement that throws has not judged the output, and its message
      // may repeat it.
      if (strategy === "strict") {
        throw new ActionOutputContractError({
          actionName: call.actionName,
          effect: call.effect,
          contract: "semantic",
          issues: ["(root): validator_threw"],
        });
      }
      if (strategy === "fallback") return fallback;
      const label = description ? ` (${description})` : "";
      console.warn(
        `Action outputSchema threw while validating the result${label}: ${describeThrownForLog(error)}`,
      );
      return output;
    }

    if (!result.issues) {
      return (result as StandardSchemaV1.SuccessResult<any>).value;
    }

    if (strategy === "strict") {
      const schema = contractSchema();
      throw new ActionOutputContractError({
        actionName: call.actionName,
        effect: call.effect,
        contract: "semantic",
        issues: result.issues.map((issue) =>
          describeOutputContractIssue(
            (issue.path ?? []).map((p) => {
              const key = typeof p === "object" ? p.key : p;
              return typeof key === "number" ? key : String(key);
            }),
            (issue as { code?: unknown }).code,
            schema,
          ),
        ),
      });
    }
    if (strategy === "fallback") {
      return fallback;
    }
    const issues = result.issues
      .map((issue) => {
        const pathStr = issue.path
          ? issue.path.map((p) => (typeof p === "object" ? p.key : p)).join(".")
          : "";
        const msg = String(issue.message ?? "");
        return pathStr ? `${pathStr}: ${msg}` : msg;
      })
      .join("; ");
    const label = description ? ` (${description})` : "";
    console.warn(
      `Action output did not match outputSchema${label}: ${describeThrownForLog(issues)}`,
    );
    return output;
  };
}

export { flattenUnionIssues } from "./schema-union-issues.js";
