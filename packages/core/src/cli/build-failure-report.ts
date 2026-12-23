import type { EventEmitter } from "node:events";
import { constants } from "node:os";

import {
  KnownCliError,
  type BuildOutputClassLabel,
} from "./telemetry-sanitize.js";

export interface BuildStepFailureInput {
  label: string;
  exitCode: number;
  signal: string | null;
  outputDrainTimedOut: boolean;
  template?: string;
  output: { stdout: string; stderr: string };
}

const MAX_OUTPUT_TAIL = 8192;
const OUTPUT_DRAIN_MS = 1000;
const ANSI_RE = /\u001b\[[0-?]*[ -/]*[@-~]/g;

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

export function appendOutputTail(tail: string, chunk: Buffer | string): string {
  return (tail + chunk.toString()).slice(-MAX_OUTPUT_TAIL);
}

export function settleBuildStep(
  child: EventEmitter,
  handlers: {
    onError: (err: Error) => void;
    onSuccess: () => void;
    waitForWrites?: (done: () => void) => void;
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
    // Both stages share one deadline. Only missing child output can make
    // the captured diagnostic tail partial, even when the terminal is slow.
    let childClosed = false;
    child.once("close", () => {
      if (settled) return;
      childClosed = true;
      if (handlers.waitForWrites) handlers.waitForWrites(() => finish(false));
      else finish(false);
    });
    timer = setTimeout(() => finish(!childClosed), drainMs);
  });
}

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
 * names only the step: the template is a tag, so each recognized signal
 * groups across templates. The step's output stays on the machine, because
 * build logs hold paths, project names and secrets.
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
      ...(input.signal && Object.hasOwn(constants.signals, input.signal)
        ? [input.signal]
        : []),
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
