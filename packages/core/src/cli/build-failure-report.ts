import type { EventEmitter } from "node:events";

import {
  KnownCliError,
  type BuildOutputClassLabel,
} from "./telemetry-sanitize.js";

export interface BuildStepFailureInput {
  label: string;
  exitCode: number;
  signal: string | null;
  /**
   * True when no `close` was observed within the drain window after exit, so
   * `output` may be a partial tail.
   */
  outputDrainTimedOut: boolean;
  template?: string;
  /** The last 8,192 characters of each stream; read here, never sent. */
  output: { stdout: string; stderr: string };
}

const MAX_OUTPUT_TAIL = 8192;
const OUTPUT_DRAIN_MS = 1000;
// Every CSI sequence, not just colours: an erase-line can sit inside "error TS".
const ANSI_RE = /\u001b\[[0-?]*[ -/]*[@-~]/g;

// First match wins. Labels are fixed text; nothing from the output is copied.
const OUTPUT_CLASSES: ReadonlyArray<
  readonly [label: BuildOutputClassLabel, test: RegExp]
> = [
  ["native-crash-message", /\b(?:Bus error|Segmentation fault)\b/],
  [
    "out-of-memory",
    /JavaScript heap out of memory|Reached heap limit|\bENOMEM\b/,
  ],
  ["disk-full", /\bENOSPC\b/],
  ["typescript-error", /\berror TS\d{4,5}\b/],
  [
    "module-not-found",
    /Cannot find (?:module|package)\b|\bERR_MODULE_NOT_FOUND\b|\bMODULE_NOT_FOUND\b/,
  ],
  ["syntax-error", /\bSyntaxError\b/],
  ["permission-denied", /\b(?:EACCES|EPERM)\b/],
  ["network-error", /\b(?:ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)\b/],
];
const TS_CODE_RE = /\berror (TS\d{4,5})\b/;

/** Appends a chunk of step output, keeping only the last 8,192 characters. */
export function appendOutputTail(tail: string, chunk: Buffer | string): string {
  return (tail + chunk.toString()).slice(-MAX_OUTPUT_TAIL);
}

/**
 * Settles a build step exactly once. Termination follows `exit`, because
 * `close` waits for every holder of the stdio pipes and a descendant that
 * inherited them can delay it forever. A failure then waits for `close` so
 * buffered output is complete, but no longer than `drainMs`. A spawn `error`
 * before `exit` is final: Node follows it with `close`, which must not report
 * again. An `error` after `exit` is not a spawn failure and must not mask the
 * exit code, so it is ignored.
 */
export function settleBuildStep(
  child: EventEmitter,
  handlers: {
    onError: (err: Error) => void;
    onSuccess: () => void;
    onFailure: (
      exitCode: number,
      signal: string | null,
      outputDrainTimedOut: boolean,
    ) => void;
  },
  drainMs: number = OUTPUT_DRAIN_MS,
): void {
  let settled = false;
  let exited = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const settle = (): boolean => {
    if (settled) return false;
    settled = true;
    clearTimeout(timer);
    return true;
  };

  child.on("error", (err: Error) => {
    if (exited) return;
    if (settle()) handlers.onError(err);
  });
  child.on("exit", (code: number | null, signal: string | null) => {
    if (settled || exited) return;
    exited = true;
    // Neither a code nor a signal is not a success.
    const exitCode = code ?? 1;
    if (exitCode === 0) {
      if (settle()) handlers.onSuccess();
      return;
    }
    const finish = (outputDrainTimedOut: boolean) => {
      if (settle()) {
        handlers.onFailure(exitCode, signal ?? null, outputDrainTimedOut);
      }
    };
    child.once("close", () => finish(false));
    timer = setTimeout(() => finish(true), drainMs);
  });
}

/**
 * A fixed label for what the step's output shows, and a TypeScript diagnostic
 * code when one is there. Empty when nothing is recognised. This describes the
 * output; it does not say what made the step fail.
 */
export function classifyBuildOutput(output: {
  stdout: string;
  stderr: string;
}): { outputClass?: BuildOutputClassLabel; tsCode?: string } {
  const text = `${output.stderr}\n${output.stdout}`.replace(ANSI_RE, "");
  const match = OUTPUT_CLASSES.find(([, test]) => test.test(text));
  const tsCode = text.match(TS_CODE_RE);
  return {
    ...(match ? { outputClass: match[0] } : {}),
    ...(tsCode ? { tsCode: tsCode[1] } : {}),
  };
}

/**
 * The error and context for a build step that exited non-zero. The message
 * names only the step: the template is a tag, so one failing step is one issue
 * instead of one per template. The step's output stays on the machine, because
 * build logs hold paths, project names and secrets; only a label from a fixed
 * list, and a TypeScript diagnostic code, are read from it.
 */
export function buildStepFailureReport(input: BuildStepFailureInput): {
  error: Error;
  fingerprint: string[];
  tags: Record<string, string>;
  extra: Record<string, unknown>;
} {
  return {
    error: new KnownCliError(
      input.signal
        ? `Build step "${input.label}" killed by ${input.signal}`
        : `Build step "${input.label}" failed`,
    ),
    fingerprint: [
      "build-step",
      input.label,
      input.signal ? "signal" : "failed",
    ],
    tags: {
      source: "build-step",
      buildStep: input.label,
      ...(input.template ? { template: input.template } : {}),
    },
    extra: {
      exitCode: input.exitCode,
      signal: input.signal,
      ...(input.outputDrainTimedOut ? { outputDrainTimedOut: true } : {}),
      ...classifyBuildOutput(input.output),
    },
  };
}
