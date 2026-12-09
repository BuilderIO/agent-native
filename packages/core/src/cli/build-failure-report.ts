import { KnownCliError } from "./telemetry-sanitize.js";

export interface BuildStepFailureInput {
  label: string;
  exitCode: number;
  signal: string | null;
  template?: string;
  /** The last few kilobytes from each stream; read here, never sent. */
  output?: { stdout: string; stderr: string };
}

const MAX_OUTPUT_TAIL = 8192;
const ANSI_RE = /\u001b\[[0-9;]*m/g;

// First match wins. Labels are fixed text; nothing from the output is copied.
const OUTPUT_CLASSES: ReadonlyArray<readonly [label: string, test: RegExp]> = [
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

/** Appends a chunk of step output, keeping only the last few kilobytes. */
export function appendOutputTail(tail: string, chunk: Buffer | string): string {
  return (tail + chunk.toString()).slice(-MAX_OUTPUT_TAIL);
}

/**
 * A fixed label for what the step's output shows, and a TypeScript diagnostic
 * code when one is there. Empty when nothing is recognised. This describes the
 * output; it does not say what made the step fail.
 */
export function classifyBuildOutput(
  output: { stdout: string; stderr: string } | undefined,
): { outputClass?: string; tsCode?: string } {
  if (!output) return {};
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
      ...classifyBuildOutput(input.output),
    },
  };
}
