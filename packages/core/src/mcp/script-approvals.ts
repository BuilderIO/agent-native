import type { McpScriptApprovalChange, McpScriptReadNote } from "../action.js";

/** Paused calls one round may hold; past this a call is refused before it pauses. */
export const SCRIPT_APPROVAL_MAX_CALLS = 25;

/** Rounds of approval one script may ask for, as direct calls may
 *  (`inputRequired.maxRounds`). */
export const SCRIPT_APPROVAL_MAX_ROUNDS = 2;

/** Bumped when what a continuation is bound to changes meaning. */
export const SCRIPT_APPROVAL_POLICY_VERSION = 1;

/** Where a paused run came from, part of what its continuation is bound to. */
export const SCRIPT_APPROVAL_SOURCE = "mcp:run-script";

/** The prompt's input key. */
export const MCP_SCRIPT_APPROVAL_INPUT_KEY = "script_approval";

/**
 * Terminal sizes the prompt must fit. Claude Code cuts each line at the
 * terminal's width and never wraps, and folds a message past about three
 * lines, so each change gets one title line and one description line within
 * an 80-column terminal, and the message two short lines.
 */
export const SCRIPT_APPROVAL_FORM_LIMITS = Object.freeze({
  titleChars: 60,
  descriptionChars: 66,
  messageLines: 2,
  messageLineChars: 72,
});

/** What a paused call carries through its continuation, written by the server. */
export interface ScriptPausedCallPayload {
  version: 1;
  seq: number;
  functionName: string;
  action: string;
  /** The prepared arguments: defaults applied, as the call would run them. */
  args: unknown;
  argumentsHash: string;
  preview: McpScriptApprovalChange[];
  inlineOnly: boolean;
}

export function isScriptPausedCallPayload(
  value: unknown,
): value is ScriptPausedCallPayload {
  if (typeof value !== "object" || value === null) return false;
  const payload = value as Record<string, unknown>;
  return (
    payload.version === 1 &&
    typeof payload.seq === "number" &&
    typeof payload.functionName === "string" &&
    typeof payload.action === "string" &&
    typeof payload.argumentsHash === "string" &&
    Array.isArray(payload.preview) &&
    typeof payload.inlineOnly === "boolean"
  );
}

/**
 * What the person decided for one paused call, as the resume hands it back:
 * `approve` runs it; any other value refuses it with that reason.
 */
export type ScriptApprovalResolution =
  | { decision: "approve" }
  | {
      decision: "deny" | "cancel" | "data_changed" | "data_unverified";
    };

/** A read a script made that an approval may rest on. */
export interface ScriptReadRecord {
  action: string;
  at: number;
  notes: Array<McpScriptReadNote & { checker: string }>;
  /** The run's own committed write, which updates what later reads expect. */
  written?: boolean;
}

/** Notes past this many end what a resume can check, so it fails closed. */
export const SCRIPT_READ_NOTES_MAX = 10_000;

/**
 * What a paused run's server side carries to its next attempt: the calls it
 * listed, the budgets it spent and the reads it noted. `run` replays settled
 * calls without asking the server again, so these are restored rather than
 * counted afresh, and nothing is charged twice.
 */
export interface McpScriptRunState {
  version: 1;
  runId: string;
  /** The round of the batch this state was paused for. */
  round: number;
  calls: unknown[];
  readBytes: number;
  writes?: unknown;
  reads: ScriptReadRecord[];
  /** Notes were dropped past `SCRIPT_READ_NOTES_MAX`. */
  readsOverflow?: boolean;
}

/** Signed request state for an answer to a script's approval prompt. */
export interface McpScriptApprovalRequestState {
  kind: "script_approval";
  version: 1;
  batchId: string;
  runId: string;
  round: number;
  expiresAt: number;
}

export function isMcpScriptApprovalRequestState(
  value: unknown,
): value is McpScriptApprovalRequestState {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === "script_approval" &&
    (value as { version?: unknown }).version === 1 &&
    typeof (value as { batchId?: unknown }).batchId === "string" &&
    typeof (value as { runId?: unknown }).runId === "string"
  );
}

function columns(text: string): number {
  return [...text].length;
}

function singleLine(text: string): boolean {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (
      code < 0x20 ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x2028 ||
      code === 0x2029
    ) {
      return false;
    }
  }
  return true;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

/** The title and description of one call's field: its rows and field, then
 *  its values now and after. */
export function scriptApprovalFieldText(
  preview: readonly McpScriptApprovalChange[],
): { title: string; description: string } {
  const targets = unique(preview.map((change) => change.target));
  const fields = unique(preview.map((change) => change.field));
  const nows = preview.map((change) => change.now);
  const afters = unique(preview.map((change) => change.after));
  return {
    title: `${targets.join(", ")} · ${fields.join(", ")}`,
    description: `Now: ${nows.join(", ")} After: ${afters.join(", ")}`,
  };
}

/** One paused call, as the prompt asks about it. */
export interface ScriptApprovalFormItem {
  interruptionId: string;
  functionName: string;
  preview: readonly McpScriptApprovalChange[];
}

export type ScriptApprovalForm =
  | {
      status: "ok";
      message: string;
      /** Field key to the item it asks about, in prompt order. */
      keys: ReadonlyMap<string, string>;
      requestedSchema: {
        type: "object";
        properties: Record<
          string,
          {
            type: "string";
            title: string;
            description: string;
            enum: ["approve", "deny"];
          }
        >;
        required: string[];
      };
    }
  | {
      status: "too_long";
      interruptionId: string;
      functionName: string;
      position: number;
      message: string;
    };

export function scriptApprovalFieldKey(position: number): string {
  return `change_${String(position + 1).padStart(2, "0")}`;
}

function clock(at: number): string {
  return new Date(at).toISOString().slice(11, 19);
}

/** The prompt's message: what is asked, then which reads it rests on. */
export function scriptApprovalMessage(
  count: number,
  reads: readonly ScriptReadRecord[],
): string {
  const first = `Approve ${count} change${count === 1 ? "" : "s"} a script wants to make?`;
  const made = reads.filter((read) => read.written !== true);
  if (made.length === 0) {
    return `${first}\nNo reads to recheck; each change shows its value now.`;
  }
  const notes = made.flatMap((read) => read.notes);
  const unchecked = notes.filter((note) => note.revision === null).length;
  const since = clock(Math.min(...made.map((read) => read.at)));
  const second =
    unchecked === 0
      ? `Based on ${made.length} read${made.length === 1 ? "" : "s"} from ${since} UTC, rechecked before it runs.`
      : `Based on ${made.length} read${made.length === 1 ? "" : "s"} from ${since} UTC; ${unchecked} can't be rechecked.`;
  return `${first}\n${second}`;
}

/**
 * The prompt for one batch: one approve-or-deny field per paused call, in
 * order, each a title of its rows and field and a description of its values
 * now and after, never cut short. When any of them does not fit, nothing is
 * asked, and the first that does not fit is named.
 */
export function buildScriptApprovalForm(
  items: readonly ScriptApprovalFormItem[],
  reads: readonly ScriptReadRecord[],
): ScriptApprovalForm {
  const limits = SCRIPT_APPROVAL_FORM_LIMITS;
  const properties: Extract<
    ScriptApprovalForm,
    { status: "ok" }
  >["requestedSchema"]["properties"] = {};
  const keys = new Map<string, string>();
  for (const [position, item] of items.entries()) {
    const { title, description } = scriptApprovalFieldText(item.preview);
    const tooLong =
      item.preview.length === 0
        ? "it names no change"
        : !singleLine(title) || !singleLine(description)
          ? "it holds a line break"
          : columns(title) > limits.titleChars
            ? `its row and field take ${columns(title)} characters, past ${limits.titleChars}`
            : columns(description) > limits.descriptionChars
              ? `its values now and after take ${columns(description)} characters, past ${limits.descriptionChars}`
              : undefined;
    if (tooLong) {
      return {
        status: "too_long",
        interruptionId: item.interruptionId,
        functionName: item.functionName,
        position,
        message: `Change ${position + 1} (api.${item.functionName}) is too long to show in the approval prompt: ${tooLong}. Nothing was asked and none of these changes ran. Make that change on its own, with shorter values, or in the app.`,
      };
    }
    const key = scriptApprovalFieldKey(position);
    keys.set(key, item.interruptionId);
    properties[key] = {
      type: "string",
      title,
      description,
      enum: ["approve", "deny"],
    };
  }
  const message = scriptApprovalMessage(items.length, reads);
  const lines = message.split("\n");
  if (
    lines.length > limits.messageLines ||
    lines.some((line) => columns(line) > limits.messageLineChars)
  ) {
    throw new RangeError(
      "The approval prompt's message does not fit its two lines.",
    );
  }
  return {
    status: "ok",
    message,
    keys,
    requestedSchema: {
      type: "object",
      properties,
      required: [...keys.keys()],
    },
  };
}

export type ScriptApprovalAnswer =
  | {
      status: "answered";
      /** Interruption id to the person's decision, for every item. */
      decisions: ReadonlyMap<string, "approve" | "deny">;
    }
  | { status: "none"; action: "decline" | "cancel" }
  | { status: "invalid"; message: string };

/**
 * Reads an answer to a batch's prompt. Accepting must give every change
 * exactly one approve or deny; a change missing, answered twice or unknown
 * fails the whole answer, and then nothing runs. `entries` is the accepted
 * content as key-value pairs, so a repeated key is seen.
 */
export function readScriptApprovalAnswer(
  keys: ReadonlyMap<string, string>,
  response:
    | { action: "accept"; entries: ReadonlyArray<readonly [string, unknown]> }
    | { action: "decline" | "cancel" }
    | undefined,
): ScriptApprovalAnswer {
  if (response === undefined) {
    return {
      status: "invalid",
      message: "The approval prompt came back without an answer.",
    };
  }
  if (response.action !== "accept") {
    return { status: "none", action: response.action };
  }
  const decisions = new Map<string, "approve" | "deny">();
  for (const [key, value] of response.entries) {
    const interruptionId = keys.get(key);
    if (interruptionId === undefined) {
      return {
        status: "invalid",
        message: `The answer names a change the prompt did not ask about (${JSON.stringify(key.slice(0, 40))}).`,
      };
    }
    if (decisions.has(interruptionId)) {
      return {
        status: "invalid",
        message: `The answer gives ${key} more than one decision.`,
      };
    }
    if (value !== "approve" && value !== "deny") {
      return {
        status: "invalid",
        message: `The answer for ${key} is neither approve nor deny.`,
      };
    }
    decisions.set(interruptionId, value);
  }
  for (const [key, interruptionId] of keys) {
    if (!decisions.has(interruptionId)) {
      return {
        status: "invalid",
        message: `The answer leaves out ${key}.`,
      };
    }
  }
  return { status: "answered", decisions };
}

/**
 * What each noted key is expected to be now: its latest read, or the run's
 * own later write of it. A note with no revision has nothing to recheck and
 * leaves what an earlier read noted for its key as it was.
 */
export function expectedScriptReadRevisions(
  reads: readonly ScriptReadRecord[],
): Map<string, { checker: string; note: McpScriptReadNote; revision: string }> {
  const expected = new Map<
    string,
    { checker: string; note: McpScriptReadNote; revision: string }
  >();
  for (const read of reads) {
    for (const note of read.notes) {
      if (note.revision === null) continue;
      expected.set(`${note.checker}\0${note.key}`, {
        checker: note.checker,
        note,
        revision: note.revision,
      });
    }
  }
  return expected;
}
