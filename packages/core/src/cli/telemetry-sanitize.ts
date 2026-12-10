/**
 * What may leave the machine. `CLI_TELEMETRY_PROPERTIES` is the whole list:
 * `track` drops any other property, and a test fails if
 * `docs/content/telemetry.mdx` does not document every name here.
 *
 * Errors leave as their type, code, a short hint and the stack frames from our
 * own files. Raw messages, logs, paths and the developer's stack frames stay on
 * the machine.
 */
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CLI_TELEMETRY_PROPERTIES: ReadonlySet<string> = new Set([
  // Every event
  "cli",
  "cliVersion",
  "command",
  "node",
  "platform",
  "ci",
  "interactive",
  "runId",
  "installId",
  // The skills install funnel
  "available",
  "availableCount",
  "skills",
  "selected",
  "selectedCount",
  "selectedAll",
  "preselected",
  "clients",
  "clientCount",
  "scope",
  "mode",
  "step",
  "dryRun",
  "durationMs",
  "writtenCount",
  "fileCount",
  "serverName",
  "authenticated",
  "error",
  // Project activity: create, dev, build and deploy
  "outcome",
  "templates",
  "projectKind",
  "failedStep",
  "workspace",
  "appCount",
  "readySeconds",
  "preset",
  // Added by the analytics event-name table
  "canonical_event_name",
  "legacy_event_name",
  // Crash reports
  "app",
  "template",
  "runtime",
  "source",
  "exceptionType",
  "exceptionCode",
  "exceptionMessage",
  "exceptionStack",
  "handled",
  "level",
  "occurredAt",
  "release",
  "exceptionTags",
  "exceptionExtra",
]);

export const CLI_EXCEPTION_TAGS: ReadonlySet<string> = new Set([
  "source",
  "buildStep",
  "template",
  "command",
  "handled",
]);

export const CLI_EXCEPTION_EXTRA: ReadonlySet<string> = new Set([
  "exitCode",
  "signal",
  "stage",
  "durationMs",
  "outputClass",
  "tsCode",
  "outputDrainTimedOut",
]);

/** The only `outputClass` values that may be sent; the classifier labels come from here. */
export const BUILD_OUTPUT_CLASS_LABELS = [
  "native-crash-message",
  "out-of-memory",
  "disk-full",
  "typescript-error",
  "module-not-found",
  "syntax-error",
  "permission-denied",
  "network-error",
] as const;
export type BuildOutputClassLabel = (typeof BUILD_OUTPUT_CLASS_LABELS)[number];

const BUILD_OUTPUT_CLASS_SET: ReadonlySet<unknown> = new Set(
  BUILD_OUTPUT_CLASS_LABELS,
);
const TS_CODE_VALUE_RE = /^TS\d{4,5}$/;
// Plain-looking text is not enough for these: only the exact shape is sent.
const FIELD_VALUE_CHECKS: Readonly<
  Record<string, (value: unknown) => boolean>
> = {
  outputClass: (value) => BUILD_OUTPUT_CLASS_SET.has(value),
  tsCode: (value) => typeof value === "string" && TS_CODE_VALUE_RE.test(value),
  outputDrainTimedOut: (value) => value === true,
};

const MAX_HINT_LENGTH = 20;
const MAX_KNOWN_MESSAGE_LENGTH = 200;
const MAX_VALUE_LENGTH = 2000;
const MAX_FRAMES = 30;
// Letters, digits and list separators. No path, URL or email fits through this.
const SAFE_STRING_RE = /^[\w .,+-]*$/;
// Anything else, such as a developer's own error class, is reported as "Error".
const STANDARD_ERROR_NAMES: ReadonlySet<string> = new Set([
  "Error",
  "AbortError",
  "AggregateError",
  "AssertionError",
  "EvalError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "SystemError",
  "TimeoutError",
  "TypeError",
  "URIError",
]);
// Any other code can be a developer's own identifier, so it stays home.
const STANDARD_ERROR_CODES: ReadonlySet<string> = new Set([
  ...Object.keys(os.constants.errno),
  "ERR_INVALID_ARG_TYPE",
  "ERR_INVALID_ARG_VALUE",
  "ERR_INVALID_URL",
  "ERR_MODULE_NOT_FOUND",
  "ERR_PACKAGE_PATH_NOT_EXPORTED",
  "ERR_REQUIRE_ESM",
  "ERR_UNHANDLED_REJECTION",
  "ERR_UNKNOWN_FILE_EXTENSION",
  "MODULE_NOT_FOUND",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_SOCKET",
]);
const FRAME_RE = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;
const FRAME_FUNCTION_RE = /^[\w$.<> ]+$/;
const PLAIN_WORD_RE = /^[A-Za-z]+$/;

/** An error whose message is fixed text we wrote, so it is safe to report whole. */
export class KnownCliError extends Error {}

/**
 * The message of a known error, or else the message's opening words, up to 20
 * characters. A word holding anything but letters ends the hint, and so does one
 * that would run past the limit, so no part of a path, URL, email or most tokens
 * gets through. A colon may close the last word, to keep the label of "Label: detail".
 */
export function errorHint(error: unknown): string {
  if (error instanceof KnownCliError) {
    return error.message.slice(0, MAX_KNOWN_MESSAGE_LENGTH);
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  let hint = "";
  for (const word of message.split(" ")) {
    const letters = word.endsWith(":") ? word.slice(0, -1) : word;
    const next = hint ? `${hint} ${letters}` : letters;
    if (!PLAIN_WORD_RE.test(letters) || next.length > MAX_HINT_LENGTH) break;
    hint = next;
    if (letters !== word) break;
  }
  return hint;
}

export function safeErrorName(name: string | undefined): string {
  return name && STANDARD_ERROR_NAMES.has(name) ? name : "Error";
}

export function errorType(error: unknown): string {
  return safeErrorName(error instanceof Error ? error.name : undefined);
}

export function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === "string" && STANDARD_ERROR_CODES.has(code)
    ? code
    : undefined;
}

function forwardSlashes(file: string): string {
  return file.replace(/\\/g, "/");
}

const NODE_MODULES = "/node_modules/";
const OWN_PACKAGES = new Set(["@agent-native/core", "@agent-native/skills"]);

// This file is at <package>/{src,dist}/cli/, however the CLI was installed.
const OWN_PACKAGE_ROOT = forwardSlashes(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."),
);

function underRoot(file: string, root: string): string | null {
  const start = `${root}/`;
  const matches = /^[A-Za-z]:\//.test(root)
    ? file.toLowerCase().startsWith(start.toLowerCase())
    : file.startsWith(start);
  return matches ? file.slice(start.length) : null;
}

/**
 * The package-relative path of one of Agent-Native's own files, or null for
 * anything else: the developer's code, dependencies and Node internals.
 */
export function ownFilePath(file: string | undefined): string | null {
  if (!file) return null;
  let normalized = file;
  if (normalized.startsWith("file:")) {
    try {
      normalized = fileURLToPath(normalized);
      // coercion-ok: a URL we can't read as a path isn't one of our files
    } catch {
      return null;
    }
  }
  normalized = forwardSlashes(normalized).replace(/^\/([A-Za-z]:\/)/, "$1");

  // The innermost node_modules decides whose file this is.
  const modules = normalized.lastIndexOf(NODE_MODULES);
  if (modules >= 0) {
    const [scope, name, ...rest] = normalized
      .slice(modules + NODE_MODULES.length)
      .split("/");
    const owner = `${scope}/${name}`;
    return OWN_PACKAGES.has(owner) && rest.length
      ? `${owner}/${rest.join("/")}`
      : null;
  }
  const relative = underRoot(normalized, OWN_PACKAGE_ROOT);
  return relative ? `@agent-native/core/${relative}` : null;
}

export function ownFrameFunction(name: string | undefined): string | undefined {
  // `[as x]` names the caller's property, which can be the developer's word.
  const cleaned = name?.replace(/\s*\[as [^\]]*\]$/, "").trim();
  return cleaned && FRAME_FUNCTION_RE.test(cleaned) ? cleaned : undefined;
}

/** The stack with its message line gone and only our own frames left. */
export function ownStack(error: unknown, type: string): string | undefined {
  if (!(error instanceof Error) || !error.stack) return undefined;
  const frames: string[] = [];
  for (const line of error.stack.split("\n")) {
    const match = line.match(FRAME_RE);
    if (!match) continue;
    const file = ownFilePath(match[2]);
    if (!file) continue;
    const location = `${file}:${match[3]}:${match[4]}`;
    const fn = ownFrameFunction(match[1]);
    frames.push(fn ? `    at ${fn} (${location})` : `    at ${location}`);
    if (frames.length >= MAX_FRAMES) break;
  }
  return frames.length ? `${type}\n${frames.join("\n")}` : undefined;
}

function safeValue(value: unknown): string | number | boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== "string" || value.length > MAX_VALUE_LENGTH) {
    return undefined;
  }
  return SAFE_STRING_RE.test(value) ? value : undefined;
}

/** Keeps the listed fields whose values are plain and could not hold a path. */
export function pickSafeFields(
  fields: Record<string, unknown> | undefined,
  allowed: ReadonlySet<string>,
): Record<string, string | number | boolean> {
  const safe: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (!allowed.has(key)) continue;
    if (FIELD_VALUE_CHECKS[key]?.(value) === false) continue;
    const clean = safeValue(value);
    if (clean !== undefined) safe[key] = clean;
  }
  return safe;
}

export function sanitizeEventProperties(
  properties: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const { error, ...rest } = properties ?? {};
  const safe: Record<string, unknown> = pickSafeFields(
    rest,
    CLI_TELEMETRY_PROPERTIES,
  );
  const hint = errorHint(error);
  if (hint) safe.error = hint;
  return safe;
}
