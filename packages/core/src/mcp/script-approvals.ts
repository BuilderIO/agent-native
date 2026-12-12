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

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
const ZERO_WIDTH = /^[\p{Mn}\p{Me}\p{Cf}]$/u;
const COMBINING = /^[\p{Mn}\p{Me}]$/u;
const PICTOGRAPH = /^[\p{Extended_Pictographic}\p{Regional_Indicator}]$/u;
const SOFT_HYPHEN = 0xad;
const EMOJI_PRESENTATION = "\uFE0F";

const WIDE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x1100, 0x115f],
  [0x2329, 0x232a],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x16fe0, 0x18dff],
  [0x1aff0, 0x1b2ff],
  [0x1f000, 0x1faff],
  [0x20000, 0x3fffd],
];

function codePointColumns(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code === SOFT_HYPHEN) return 1;
  if (ZERO_WIDTH.test(char)) return 0;
  if (PICTOGRAPH.test(char)) return 2;
  return WIDE_RANGES.some(([low, high]) => code >= low && code <= high) ? 2 : 1;
}

/**
 * The terminal columns `text` takes, as Claude Code lays out a prompt: per
 * grapheme cluster, wide and fullwidth characters and emoji take two,
 * combining marks and zero-width characters none. A cluster a terminal may
 * draw either way is counted at its widest, so a line measured to fit does.
 */
export function scriptApprovalColumns(text: string): number {
  let total = 0;
  for (const { segment } of graphemes.segment(text)) {
    let width = 0;
    let combining = false;
    for (const char of segment) {
      width += codePointColumns(char);
      if (COMBINING.test(char)) combining = true;
    }
    if (segment.includes(EMOJI_PRESENTATION)) width = Math.max(width, 2);
    if (width === 0 && combining) width = 1;
    total += width;
  }
  return total;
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

const PREVIEW_SEPARATORS = [", ", "; ", " · ", " → ", ": ", "Now:", "After:"];

function shown(value: string): string {
  const plain =
    value !== "" &&
    value.trim() === value &&
    !value.includes('"') &&
    !PREVIEW_SEPARATORS.some((separator) => value.includes(separator));
  return plain ? value : JSON.stringify(value);
}

/**
 * The title and description of one call's field. A call whose changes all
 * set one field from one value to one value lists its rows, then that field,
 * and `Now: … After: …`. Any other call keeps each change whole: every row
 * with its field and its own values now and after, in order, so two calls
 * that differ never read the same.
 */
export function scriptApprovalFieldText(
  preview: readonly McpScriptApprovalChange[],
): { title: string; description: string } {
  const first = preview.at(0);
  if (first === undefined) return { title: "", description: "" };
  const targets = preview.map((change) => shown(change.target)).join(", ");
  const oneField = preview.every((change) => change.field === first.field);
  if (
    oneField &&
    preview.every(
      (change) => change.now === first.now && change.after === first.after,
    )
  ) {
    return {
      title: `${targets} · ${shown(first.field)}`,
      description: `Now: ${shown(first.now)} After: ${shown(first.after)}`,
    };
  }
  const named = (change: McpScriptApprovalChange) =>
    oneField
      ? shown(change.target)
      : `${shown(change.target)} · ${shown(change.field)}`;
  return {
    title: oneField
      ? `${targets} · ${shown(first.field)}`
      : preview.map(named).join(", "),
    description: preview
      .map(
        (change) =>
          `${named(change)}: ${shown(change.now)} → ${shown(change.after)}`,
      )
      .join("; "),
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

/** The reads of one action an approval may rest on, as the prompt names
 *  them and run status lists them. */
export interface ScriptApprovalReadSummary {
  action: string;
  count: number;
  firstAt: number;
  lastAt: number;
  /** Of these reads, those that noted something nothing can recheck. */
  notRechecked: number;
}

/** The script's own reads, by action in the order it first made each. */
export function summarizeScriptReads(
  reads: readonly ScriptReadRecord[],
): ScriptApprovalReadSummary[] {
  const byAction = new Map<string, ScriptApprovalReadSummary>();
  for (const read of reads) {
    if (read.written === true) continue;
    const notRechecked = read.notes.some((note) => note.revision === null)
      ? 1
      : 0;
    const seen = byAction.get(read.action);
    if (seen === undefined) {
      byAction.set(read.action, {
        action: read.action,
        count: 1,
        firstAt: read.at,
        lastAt: read.at,
        notRechecked,
      });
      continue;
    }
    seen.count += 1;
    seen.firstAt = Math.min(seen.firstAt, read.at);
    seen.lastAt = Math.max(seen.lastAt, read.at);
    seen.notRechecked += notRechecked;
  }
  return [...byAction.values()].sort((a, b) => a.firstAt - b.firstAt);
}

/**
 * The prompt's message: what is asked, then which reads it rests on and when
 * the script made them. Reads that do not fit the line are counted, and run
 * status lists every one.
 */
export function scriptApprovalMessage(
  count: number,
  reads: readonly ScriptReadRecord[],
): string {
  const first = `Approve ${count} change${count === 1 ? "" : "s"} a script wants to make?`;
  const summary = summarizeScriptReads(reads);
  if (summary.length === 0) {
    return `${first}\nNo reads to recheck; each change shows its value now.`;
  }
  const since = clock(Math.min(...summary.map((read) => read.firstAt)));
  const until = clock(Math.max(...summary.map((read) => read.lastAt)));
  const lead = `Read ${since === until ? `at ${since}` : `${since}-${until}`} UTC: `;
  const named = summary.map(
    (read) =>
      `${read.action}${read.count > 1 ? ` (${read.count})` : ""}${read.notRechecked > 0 ? " not rechecked" : ""}`,
  );
  const fits = (line: string) =>
    singleLine(line) &&
    scriptApprovalColumns(line) <= SCRIPT_APPROVAL_FORM_LIMITS.messageLineChars;
  const whole = `${lead}${named.join(", ")}.`;
  if (fits(whole)) return `${first}\n${whole}`;
  for (let shown = named.length - 1; shown > 0; shown -= 1) {
    const line = `${lead}${named.slice(0, shown).join(", ")}, +${named.length - shown} more; run status lists them.`;
    if (fits(line)) return `${first}\n${line}`;
  }
  return `${first}\n${lead}${named.length} actions; run status lists them.`;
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
    const titleColumns = scriptApprovalColumns(title);
    const descriptionColumns = scriptApprovalColumns(description);
    const tooLong =
      item.preview.length === 0
        ? "it names no change"
        : !singleLine(title) || !singleLine(description)
          ? "it holds a line break"
          : titleColumns > limits.titleChars
            ? `its rows and fields take ${titleColumns} columns, past ${limits.titleChars}`
            : descriptionColumns > limits.descriptionChars
              ? `its values now and after take ${descriptionColumns} columns, past ${limits.descriptionChars}`
              : undefined;
    if (tooLong) {
      return {
        status: "too_long",
        interruptionId: item.interruptionId,
        functionName: item.functionName,
        position,
        message: `Change ${position + 1} (api.${item.functionName}) is too long to show in the approval prompt: ${tooLong}. Nothing was asked and none of these changes ran. ${
          item.preview.length > 1
            ? "Change its rows one call each, or make it in the app."
            : "Make that change on its own, with shorter values, or in the app."
        }`,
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
    lines.some((line) => scriptApprovalColumns(line) > limits.messageLineChars)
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
