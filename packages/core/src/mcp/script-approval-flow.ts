import { createHash } from "node:crypto";

import {
  type ActionRunContext,
  type McpScriptReadNote,
  preparedCallNeedsApproval,
  type PreparedActionCall,
} from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { describeThrownForLog } from "./embed-redaction.js";
import {
  claimScriptApprovalBatch,
  closeScriptApprovalBatch,
  createScriptContinuationStorage,
  discardScriptContinuation,
  insertScriptApprovalBatch,
  listScriptApprovalItems,
  moveScriptApprovalItem,
  SCRIPT_APPROVAL_TTL_MS,
  scriptApprovalChange,
  settleScriptApprovalItem,
  type ScriptApprovalBatch,
  type ScriptApprovalItem,
  type ScriptContinuationBinding,
} from "./script-approval-store.js";
import {
  buildScriptApprovalForm,
  expectedScriptReadRevisions,
  type McpScriptApprovalRequestState,
  type McpScriptRunState,
  readScriptApprovalAnswer,
  SCRIPT_APPROVAL_MAX_ROUNDS,
  SCRIPT_APPROVAL_POLICY_VERSION,
  SCRIPT_APPROVAL_SOURCE,
  type ScriptApprovalResolution,
  summarizeScriptReads,
} from "./script-approvals.js";
import {
  type McpScriptApprovals,
  type McpScriptCallRecord,
  type McpScriptChangeState,
  type McpScriptErrorCode,
  mcpScriptChangeSummary,
  type McpScriptResume,
  type McpScriptRunPayload,
} from "./script-tools.js";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map(
      (key) =>
        `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`,
    )
    .join(",")}}`;
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("base64url");
}

/**
 * What a continuation is bound to: the app, org, user, OAuth client, run,
 * source and policy version, all from the signed-in request. `run` hashes it
 * into the continuation, and a resume under any other is refused before any
 * replayed call returns.
 */
export function scriptContinuationContext(binding: ScriptContinuationBinding) {
  return {
    appId: binding.appId,
    orgId: binding.orgId,
    user: binding.ownerEmail ? binding.ownerEmail.trim().toLowerCase() : null,
    oauthClientId: binding.oauthClientId,
    runId: binding.runId,
    source: SCRIPT_APPROVAL_SOURCE,
    policyVersion: SCRIPT_APPROVAL_POLICY_VERSION,
  };
}

export function scriptContextHash(binding: ScriptContinuationBinding): string {
  return sha256(canonical(scriptContinuationContext(binding)));
}

export function scriptSourceHash(code: string): string {
  return sha256(code);
}

export interface ScriptApprovalCaller {
  binding: ScriptContinuationBinding;
  /** Only a signed-in person can approve. */
  verifiedUser: boolean;
  /** The context an action's approval rule, preview and recheck read. */
  actionContext(action: string): ActionRunContext;
  /** Runs `work` in the caller's request context. */
  asCaller<T>(work: () => Promise<T>): Promise<T>;
}

/** The approvals a run gives `runMcpScript`, with a resume when it has one. */
export function scriptApprovalsFor(
  caller: ScriptApprovalCaller,
  code: string,
  resume?: McpScriptResume,
): McpScriptApprovals {
  return {
    storage: createScriptContinuationStorage({
      binding: caller.binding,
      contextHash: scriptContextHash(caller.binding),
      sourceHash: scriptSourceHash(code),
    }),
    context: scriptContinuationContext(caller.binding),
    decide: async (
      action: string,
      entry: ActionEntry,
      prepared: PreparedActionCall,
    ) => {
      const context = caller.actionContext(action);
      const asks = await caller.asCaller(
        async () =>
          (await preparedCallNeedsApproval(entry, prepared, context)) ||
          (entry.mcpNeedsApproval !== undefined &&
            (await preparedCallNeedsApproval(
              { needsApproval: entry.mcpNeedsApproval },
              prepared,
              context,
            ))),
      );
      if (asks && !caller.verifiedUser) {
        return `${action} asks for approval, which only a signed-in person can give, so it was not run.`;
      }
      return asks;
    },
    preview: (action: string, entry: ActionEntry, args: unknown) => {
      const contract = entry.mcpScriptApproval;
      if (!contract) {
        return Promise.reject(new TypeError(`${action} gives no preview.`));
      }
      return caller.asCaller(async () =>
        contract.preview(args as never, caller.actionContext(action)),
      );
    },
    ...(resume ? { resume } : {}),
  };
}

/** A paused run turned into a prompt, or a finished reply when nothing is asked. */
export type ScriptPauseOutcome =
  | {
      kind: "ask";
      batchId: string;
      message: string;
      requestedSchema: Record<string, unknown>;
      requestState: McpScriptApprovalRequestState;
      inlineOnly: boolean;
    }
  | { kind: "done"; payload: McpScriptRunPayload };

/**
 * A run that ended without its waiting calls running: they are listed as
 * refused and not applied, and its error says why. What ran before the
 * pause is listed as it was.
 */
export function stoppedScriptPayload(
  runId: string,
  calls: readonly unknown[],
  code: McpScriptErrorCode,
  message: string,
): McpScriptRunPayload {
  const listed = calls
    .filter(
      (call): call is McpScriptCallRecord =>
        typeof call === "object" && call !== null,
    )
    .map(
      (call): McpScriptCallRecord =>
        call.status === "waiting"
          ? {
              ...call,
              status: "refused",
              code,
              message,
              change: "not-applied",
            }
          : call,
    );
  return {
    ok: false,
    runId,
    error: { code, message },
    calls: listed,
    changes: mcpScriptChangeSummary(listed),
  };
}

/**
 * Turns a paused run into one prompt: records its batch, `waiting`, and
 * returns the form and signed state that ask about it. Nothing is asked, and
 * the continuation is discarded so none of it can run, when this would be
 * a third round, when any change does not fit the prompt, when the client
 * cannot show a form, or when the batch cannot be stored.
 */
export async function pauseScriptRun(input: {
  payload: McpScriptRunPayload;
  binding: ScriptContinuationBinding;
  canShowForm: boolean;
  now?: number;
}): Promise<ScriptPauseOutcome> {
  const now = input.now ?? Date.now();
  const paused = input.payload.paused;
  if (!paused) return { kind: "done", payload: input.payload };
  const { state } = paused;
  const batchId = globalThis.crypto.randomUUID();
  const items = paused.calls.map(({ interruptionId, payload }) => ({
    interruptionId,
    seq: payload.seq,
    functionName: payload.functionName,
    action: payload.action,
    args: payload.args,
    argumentsHash: payload.argumentsHash,
    preview: payload.preview,
    inlineOnly: payload.inlineOnly,
  }));
  const inlineOnly = items.some((item) => item.inlineOnly);
  const batchBase = {
    batchId,
    binding: input.binding,
    logicalRunId: paused.logicalRunId,
    round: state.round,
    continuationKey: paused.continuationKey,
    contextHash: scriptContextHash(input.binding),
    runState: state,
    items,
    expiresAt: now + SCRIPT_APPROVAL_TTL_MS,
  };
  const refuse = async (
    code: McpScriptErrorCode,
    reason: string,
    message: string,
  ): Promise<ScriptPauseOutcome> => {
    try {
      await discardScriptContinuation(paused.continuationKey, now);
    } catch (error) {
      console.error(
        `[mcp] Could not discard a paused script's continuation; it expires unused: ${describeThrownForLog(error)}`,
      );
    }
    try {
      await insertScriptApprovalBatch(
        {
          ...batchBase,
          reads: [],
          state: "cancelled",
          stateReason: reason,
        },
        now,
      );
    } catch (error) {
      console.error(
        `[mcp] Could not record a script approval that was not asked: ${describeThrownForLog(error)}`,
      );
    }
    return {
      kind: "done",
      payload: stoppedScriptPayload(state.runId, state.calls, code, message),
    };
  };
  if (state.round > SCRIPT_APPROVAL_MAX_ROUNDS) {
    return refuse(
      "approval_round_limit",
      "round_limit",
      `The script asked for approval a ${ordinal(state.round)} time, and a script may ask at most ${SCRIPT_APPROVAL_MAX_ROUNDS} times, so these ${items.length} changes were not asked about or run. Changes from earlier approvals are listed in calls. Make the rest in a new script, starting them together.`,
    );
  }
  const form = buildScriptApprovalForm(
    items.map((item) => ({
      interruptionId: item.interruptionId,
      functionName: item.functionName,
      preview: item.preview,
    })),
    state.reads,
  );
  if (form.status === "too_long") {
    return refuse("approval_not_asked", "too_long", form.message);
  }
  if (!input.canShowForm) {
    return refuse(
      "approval_not_asked",
      "no_form",
      inlineOnly
        ? "These changes need inline approval, and this client cannot show an approval form, so none of them ran. Make them in the app."
        : "These changes need approval, and this client cannot show an approval form, so none of them ran. Make them in the app, or from a client that can ask.",
    );
  }
  try {
    await insertScriptApprovalBatch(
      { ...batchBase, reads: summarizeScriptReads(state.reads) },
      now,
    );
  } catch (error) {
    console.error(
      `[mcp] Could not store a paused script's approval: ${describeThrownForLog(error)}`,
    );
    try {
      await closeScriptApprovalBatch(
        { batchId, continuationKey: paused.continuationKey },
        "cancelled",
        "not_stored",
        now,
      );
    } catch (closeError) {
      console.error(
        `[mcp] Could not close a paused script's approval that was not stored; it expires unused: ${describeThrownForLog(closeError)}`,
      );
    }
    return {
      kind: "done",
      payload: stoppedScriptPayload(
        state.runId,
        state.calls,
        "approval_not_asked",
        "The server could not keep the paused script, so its changes were not asked about or run. Changes it made before the pause are listed in calls.",
      ),
    };
  }
  return {
    kind: "ask",
    batchId,
    message: form.message,
    requestedSchema: form.requestedSchema,
    requestState: {
      kind: "script_approval",
      version: 1,
      batchId,
      runId: state.runId,
      round: state.round,
      expiresAt: batchBase.expiresAt,
    },
    inlineOnly,
  };
}

function isScriptRunState(value: unknown): value is McpScriptRunState {
  if (typeof value !== "object" || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    state.version === 1 &&
    typeof state.runId === "string" &&
    typeof state.round === "number" &&
    typeof state.readBytes === "number" &&
    Array.isArray(state.calls) &&
    Array.isArray(state.reads)
  );
}

function ordinal(round: number): string {
  return round === 3 ? "third" : `${round}th`;
}

/** What the client answered, as the SDK's `inputResponse` reads it. */
export type ScriptApprovalReply =
  | {
      kind: "elicit";
      action: "accept" | "decline" | "cancel";
      content?: Record<string, unknown>;
    }
  | { kind: "missing" | "other" };

export interface ResumeScriptRunInput {
  requestState: McpScriptApprovalRequestState;
  reply: ScriptApprovalReply;
  caller: ScriptApprovalCaller;
  code: string;
  /** Why the caller may no longer run these changes, or undefined when it
   *  still may: org on the rollout list, script writes on, each approved
   *  action still callable by this caller. */
  reauthorize(items: readonly ScriptApprovalItem[]): string | undefined;
  /** The approval contract of each action, from the caller's catalog now. */
  entryFor(action: string): ActionEntry | undefined;
  /** Runs the script again with its resume and restored write budget. */
  run(resume: McpScriptResume, writes: unknown): Promise<McpScriptRunPayload>;
  now?: number;
}

type ClaimedScriptAnswer =
  | { status: "done"; payload: McpScriptRunPayload }
  | {
      status: "claimed";
      claim: Extract<
        Awaited<ReturnType<typeof claimScriptApprovalBatch>>,
        { status: "claimed" }
      >;
      runState: McpScriptRunState | undefined;
      close(
        state: "expired" | "cancelled",
        reason: string,
        code: McpScriptErrorCode,
        message: string,
      ): Promise<McpScriptRunPayload>;
    };

async function claimScriptAnswer(
  requestState: McpScriptApprovalRequestState,
  binding: ScriptContinuationBinding,
  now: number,
): Promise<ClaimedScriptAnswer> {
  const runId = requestState.runId;
  const refused = (code: McpScriptErrorCode, message: string) => ({
    status: "done" as const,
    payload: stoppedScriptPayload(runId, [], code, message),
  });
  if (requestState.runId !== binding.runId) {
    return refused(
      "approval_invalid",
      "This approval does not belong to this script run.",
    );
  }
  let claim: Awaited<ReturnType<typeof claimScriptApprovalBatch>>;
  try {
    claim = await claimScriptApprovalBatch(requestState.batchId, binding, now);
  } catch (error) {
    console.error(
      `[mcp] Could not read a paused script's approval: ${describeThrownForLog(error)}`,
    );
    return refused(
      "script_not_resumed",
      "The paused script could not be read, so none of its waiting changes ran. Try again shortly; run status lists what it did.",
    );
  }
  if (claim.status === "not-found") {
    return refused(
      "approval_invalid",
      "This approval is not one this caller can answer, so nothing ran.",
    );
  }
  if (claim.status === "used") {
    return refused(
      "approval_invalid",
      "This approval was already answered, so nothing ran again. Run status lists what the script did.",
    );
  }
  const runState = isScriptRunState(claim.runState)
    ? claim.runState
    : undefined;
  const { batch } = claim;
  const close = async (
    state: "expired" | "cancelled",
    reason: string,
    code: McpScriptErrorCode,
    message: string,
  ) => {
    try {
      await closeScriptApprovalBatch(batch, state, reason, now);
    } catch (error) {
      console.error(
        `[mcp] Could not close a paused script's approval; the sweep closes it: ${describeThrownForLog(error)}`,
      );
    }
    return stoppedScriptPayload(runId, runState?.calls ?? [], code, message);
  };
  if (claim.status === "expired") {
    return {
      status: "done",
      payload: await close(
        "expired",
        "expired",
        "approval_expired",
        "The approval expired before it was answered, so none of the waiting changes ran. Changes made before the pause are listed in calls.",
      ),
    };
  }
  return { status: "claimed", claim, runState, close };
}

/**
 * Closes an answer to a paused run that may no longer resume, whatever the
 * answer: none of its waiting changes runs, its batch is closed, and what
 * committed before the pause is listed.
 */
export async function revokeScriptRunAnswer(input: {
  requestState: McpScriptApprovalRequestState;
  binding: ScriptContinuationBinding;
  reason: string;
  now?: number;
}): Promise<McpScriptRunPayload> {
  const answered = await claimScriptAnswer(
    input.requestState,
    input.binding,
    input.now ?? Date.now(),
  );
  if (answered.status === "done") return answered.payload;
  return answered.close(
    "cancelled",
    "revoked",
    "approval_revoked",
    input.reason,
  );
}

/**
 * Answers a paused run: claims its batch for this one answer, reads the
 * answer, checks again who is asking and what the approved changes read, then
 * resumes the script with exactly one resolution per paused call. Anything
 * that fails before the resume runs none of the waiting changes; what
 * committed before the pause stays and is listed.
 */
export async function resumeScriptRun(
  input: ResumeScriptRunInput,
): Promise<McpScriptRunPayload> {
  const now = input.now ?? Date.now();
  const answered = await claimScriptAnswer(
    input.requestState,
    input.caller.binding,
    now,
  );
  if (answered.status === "done") return answered.payload;
  const { claim, runState, close } = answered;
  const { batch, items } = claim;
  if (
    runState === undefined ||
    claim.sourceHash !== scriptSourceHash(input.code)
  ) {
    return close(
      "cancelled",
      "mismatch",
      "approval_invalid",
      "The script sent with this answer is not the one that paused, so none of its waiting changes ran.",
    );
  }
  const keys = new Map(
    items.map((item) => [
      `change_${String(item.position + 1).padStart(2, "0")}`,
      item.interruptionId,
    ]),
  );
  const answer = readScriptApprovalAnswer(
    keys,
    input.reply.kind === "elicit"
      ? input.reply.action === "accept"
        ? {
            action: "accept",
            entries:
              input.reply.content &&
              typeof input.reply.content === "object" &&
              !Array.isArray(input.reply.content)
                ? Object.entries(input.reply.content)
                : [],
          }
        : { action: input.reply.action }
      : undefined,
  );
  if (answer.status === "invalid") {
    return close(
      "cancelled",
      "invalid_answer",
      "approval_invalid",
      `${answer.message} None of the waiting changes ran.`,
    );
  }
  const decisions = new Map<string, ScriptApprovalResolution["decision"]>();
  for (const item of items) {
    decisions.set(
      item.interruptionId,
      answer.status === "answered"
        ? (answer.decisions.get(item.interruptionId) ?? "deny")
        : "cancel",
    );
  }
  try {
    for (const item of items) {
      const decision = decisions.get(item.interruptionId);
      await moveScriptApprovalItem(
        batch.batchId,
        item.interruptionId,
        ["waiting"],
        decision === "approve"
          ? "approved"
          : decision === "deny"
            ? "denied"
            : "cancelled",
        decision === "cancel"
          ? answer.status === "none"
            ? answer.action
            : "cancel"
          : null,
        now,
      );
    }
  } catch (error) {
    console.error(
      `[mcp] Could not record the answer to a script's approval: ${describeThrownForLog(error)}`,
    );
    return close(
      "cancelled",
      "storage",
      "script_not_resumed",
      "The answer could not be recorded, so none of the waiting changes ran. Changes made before the pause are listed in calls.",
    );
  }
  const approvedItems = items.filter(
    (item) => decisions.get(item.interruptionId) === "approve",
  );
  if (approvedItems.length > 0) {
    const revoked = input.reauthorize(approvedItems);
    if (revoked !== undefined) {
      return close("cancelled", "revoked", "approval_revoked", revoked);
    }
    const fresh = await recheckScriptReads(runState, input);
    if (fresh !== "fresh") {
      for (const item of approvedItems) {
        decisions.set(item.interruptionId, fresh);
        try {
          await moveScriptApprovalItem(
            batch.batchId,
            item.interruptionId,
            ["approved"],
            "not-applied",
            fresh,
            now,
          );
        } catch (error) {
          console.error(
            `[mcp] Could not record a stale script approval; the batch closes it: ${describeThrownForLog(error)}`,
          );
        }
      }
    }
  }
  const resume: McpScriptResume = {
    continuationKey: batch.continuationKey ?? "",
    resolutions: items.map((item) => ({
      interruptionId: item.interruptionId,
      value: { decision: decisions.get(item.interruptionId) ?? "cancel" },
    })),
    state: runState,
    start: (interruptionId, exec) =>
      moveScriptApprovalItem(
        batch.batchId,
        interruptionId,
        ["approved"],
        "running",
        null,
        Date.now(),
        exec,
      ),
    settle: (interruptionId, effect, reason) =>
      settleScriptApprovalItem(
        batch.batchId,
        interruptionId,
        effect,
        reason ?? null,
      ),
  };
  let payload: McpScriptRunPayload;
  let closed = false;
  try {
    payload = await input.run(resume, runState.writes);
  } finally {
    try {
      await closeScriptApprovalBatch(batch, "resumed", null);
      closed = true;
    } catch (error) {
      console.error(
        `[mcp] Could not close a resumed script's approval; the sweep closes it: ${describeThrownForLog(error)}`,
      );
    }
  }
  const approved = new Set(
    items
      .filter((item) => decisions.get(item.interruptionId) === "approve")
      .map((item) => item.seq),
  );
  return closedBatchPayload(payload, batch, items, approved, closed);
}

async function closedBatchPayload(
  payload: McpScriptRunPayload,
  batch: ScriptApprovalBatch,
  items: readonly ScriptApprovalItem[],
  approved: ReadonlySet<number>,
  closed: boolean,
): Promise<McpScriptRunPayload> {
  const paused = new Set(items.map((item) => item.seq));
  if (
    !payload.calls.some(
      (call) =>
        call.seq !== undefined &&
        paused.has(call.seq) &&
        (call.status === "waiting" || call.change === undefined),
    )
  ) {
    return payload;
  }
  let stored: Map<number, ScriptApprovalItem["state"]> | undefined;
  try {
    stored = new Map(
      (await listScriptApprovalItems(batch.batchId)).map((item) => [
        item.seq,
        item.state,
      ]),
    );
  } catch (error) {
    console.error(
      `[mcp] Could not read a resumed script's approval; its unsettled changes are listed as unknown: ${describeThrownForLog(error)}`,
    );
  }
  const code = payload.error?.code ?? "script_not_resumed";
  const message =
    payload.error?.message ??
    "The script stopped before it got back to this change, so it did not run.";
  const calls = payload.calls.map((call): McpScriptCallRecord => {
    if (call.seq === undefined || !paused.has(call.seq)) return call;
    const state = stored?.get(call.seq);
    const mayStillStart =
      approved.has(call.seq) &&
      (call.status === "waiting" || call.change === undefined) &&
      (state === undefined || (state === "approved" && !closed));
    const change: McpScriptChangeState =
      call.change === "committed"
        ? "committed"
        : mayStillStart
          ? "unknown"
          : state !== undefined
            ? state === "waiting" || state === "approved"
              ? "not-applied"
              : scriptApprovalChange(state)
            : call.status === "waiting"
              ? "not-applied"
              : (call.change ?? "unknown");
    if (call.status !== "waiting") return { ...call, change };
    return change === "unknown"
      ? {
          ...call,
          status: "unfinished",
          code,
          message:
            "The script stopped before this approved change settled, so whether it ran is not known yet. Run status shows the outcome.",
          change,
        }
      : { ...call, status: "refused", code, message, change };
  });
  return { ...payload, calls, changes: mcpScriptChangeSummary(calls) };
}

async function recheckScriptReads(
  state: McpScriptRunState,
  input: ResumeScriptRunInput,
): Promise<"fresh" | "data_changed" | "data_unverified"> {
  if (state.readsOverflow === true) return "data_unverified";
  const expected = expectedScriptReadRevisions(state.reads);
  const byChecker = new Map<
    string,
    Array<{ checker: string; note: McpScriptReadNote; revision: string }>
  >();
  for (const noted of expected.values()) {
    byChecker.set(noted.checker, [
      ...(byChecker.get(noted.checker) ?? []),
      noted,
    ]);
  }
  for (const [checker, noted] of byChecker) {
    const contract = input.entryFor(checker)?.mcpScriptApproval;
    if (!contract) return "data_unverified";
    let current: ReadonlyArray<{ key: string; revision: string | null }>;
    try {
      current = await input.caller.asCaller(() =>
        contract.freshness.recheck(
          noted.map(({ note, revision }) => ({ ...note, revision })),
          input.caller.actionContext(checker),
        ),
      );
    } catch (error) {
      console.warn(
        `[mcp] Could not recheck what a paused script read: ${describeThrownForLog(error)}`,
      );
      return "data_unverified";
    }
    const now = new Map<string, string | null>();
    for (const found of Array.isArray(current) ? current : []) {
      if (found && typeof found.key === "string")
        now.set(found.key, found.revision);
    }
    for (const { note, revision } of noted) {
      if (!now.has(note.key)) return "data_unverified";
      if (now.get(note.key) !== revision) return "data_changed";
    }
  }
  return "fresh";
}
