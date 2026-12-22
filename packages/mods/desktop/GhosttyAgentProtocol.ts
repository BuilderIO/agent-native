import type { NativeExternalModSpec } from "./nativeTypes.ts";

export type GhosttyAgentModId = "fix-this-error" | "natural-language-terminal";

export const GHOSTTY_AGENT_MOD_IDS: readonly GhosttyAgentModId[] = [
  "fix-this-error",
  "natural-language-terminal",
];

// Upstream Ghostty 1.4.0 macOS binds Cmd+K to clear_screen and Cmd+Option+I to inspector:toggle;
// Cmd+I and Shift+Cmd+I are free in default macOS keybinds and handled by the isolated HUD helper.
export const GHOSTTY_HUD_SHORTCUT_NATURAL_LANGUAGE = "⌘I";
export const GHOSTTY_HUD_SHORTCUT_FIX_ERROR = "⇧⌘I";

const GHOSTTY_DRAFT_HOST = "ghostty-draft";
export const GHOSTTY_DRAFT_TTL_MS = 5 * 60 * 1000;
export const MAX_GHOSTTY_REQUEST_CHARS = 1_500;
export const MAX_GHOSTTY_SELECTED_ERROR_CHARS = 4_000;
export const MAX_GHOSTTY_DRAFT_PROMPT_CHARS = 6_000;
const MAX_GHOSTTY_CWD_CHARS = 512;
export const MAX_GHOSTTY_DRAFT_FILE_BYTES = 32 * 1024;
export const MAX_GHOSTTY_PENDING_DRAFTS = 16;

export const GHOSTTY_AGENT_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: "fix-this-error",
    name: "Fix errors",
    summary:
      "Select an error and press ⇧⌘I to open a floating fix overlay powered by your connected AI.",
  },
  {
    id: "natural-language-terminal",
    name: "Suggest commands",
    summary:
      "Press ⌘I to describe what you want in a floating overlay and insert a shell command.",
  },
];

export function sanitizeGhosttyInsertCommand(raw: string): string {
  const cleaned = raw
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\u001b[@-Z\\-_]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  // Strip any trailing newlines and collapse multi-line output into a single safe line
  // so pasting into Ghostty can never auto-execute a command.
  return cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(" && ")
    .replace(/[\r\n]+/g, "");
}

export interface GhosttyDraftDeepLink {
  readonly scheme: string;
  readonly draftId: string;
}

export interface GhosttyDraftRecord {
  readonly version: 1;
  readonly draftId: string;
  readonly mode: GhosttyAgentModId;
  readonly reviewed: true;
  readonly autoSend: false;
  readonly autoRun: false;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly cwd: string;
  readonly request: string;
  readonly selectedError: string | null;
  readonly exitCode: number | null;
  readonly redactedCount: number;
}

export interface ConsumedGhosttyDraft {
  readonly version: 1;
  readonly draftId: string;
  readonly mode: GhosttyAgentModId;
  readonly prompt: string;
  readonly cwd: string;
  readonly request: string;
  readonly selectedError: string | null;
  readonly exitCode: number | null;
  readonly redactedCount: number;
  readonly createdAt: number;
  readonly autoSend: false;
  readonly autoRun: false;
}

export type GhosttyDraftConsumeFailureReason =
  | "invalid-id"
  | "not-found"
  | "expired"
  | "invalid-payload"
  | "not-reviewed";

export type GhosttyDraftConsumeResult =
  | { readonly ok: true; readonly draft: ConsumedGhosttyDraft }
  | { readonly ok: false; readonly reason: GhosttyDraftConsumeFailureReason };

export interface RedactionResult {
  readonly text: string;
  readonly redactedCount: number;
}

const GHOSTTY_DRAFT_ID_PATTERN = /^[a-f0-9]{32}$/;
const ALLOWED_DESKTOP_SCHEME_PATTERN =
  /^(?:t3code(?:-dev)?|agent-native-proof)$/;

// Strip terminal escape sequences and invisible/bidi characters before redaction or display.
const OSC_SEQUENCE = /\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g;
const CSI_SEQUENCE = /\u001b\[[0-?]*[ -/]*[@-~]/g;
const ESC_TWO_BYTE = /\u001b[@-Z\\-_]/g;
const HIDDEN_OR_CONTROL =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0D\uFEFF\uFFA0\uFFF0-\uFFFB\u{1BCA0}-\u{1BCA3}\u{1D173}-\u{1D17A}\u{E0000}-\u{E0FFF}]/gu;

const PRIVATE_KEY_BLOCK =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
const AUTH_HEADER =
  /(\bAuthorization\s*:\s*(?:Bearer|Basic|Token)\s+)([^\s'"`]+)/gi;
const COOKIE_HEADER = /(\b(?:Cookie|Set-Cookie)\s*:\s*)([^\r\n]+)/gi;
const URL_CREDENTIALS = /([a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)([^/\s@]+)(@)/gi;
const PROVIDER_TOKENS =
  /\b(?:sk-ant-[A-Za-z0-9_-]{16,}|sk-(?:proj|live|test|svcacct)-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{24,}|(?:pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|npm_[A-Za-z0-9]{20,}|pypi-[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;
const ENV_SECRET_ASSIGNMENT =
  /(\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|APIKEY|PRIVATE_KEY|ACCESS_KEY|AUTH_KEY|CLIENT_SECRET|DATABASE_URL|CONNECTION_STRING|COOKIE)\s*[=:]\s*)(['"]?)([^\s'"`,;]{6,})(\2)/gi;
const CLI_SECRET_FLAG =
  /((?:--(?:token|api-key|apikey|password|passwd|secret|auth)|-p)\s*(?:=|\s)\s*)(['"]?)([^\s'"`]{6,})(\2)/gi;

function isGhosttyAgentModId(modId: string): modId is GhosttyAgentModId {
  return modId === "fix-this-error" || modId === "natural-language-terminal";
}

export function hasEnabledGhosttyAgentMod(
  enabledMods: Iterable<string> | undefined,
): boolean {
  if (!enabledMods) return false;
  for (const modId of enabledMods) {
    if (isGhosttyAgentModId(modId)) return true;
  }
  return false;
}

export function isValidGhosttyDraftId(value: string): boolean {
  return GHOSTTY_DRAFT_ID_PATTERN.test(value);
}

export function isAllowedGhosttyDesktopScheme(scheme: string): boolean {
  return ALLOWED_DESKTOP_SCHEME_PATTERN.test(scheme);
}

export function buildGhosttyDraftDeepLink(
  draftId: string,
  scheme = "t3code",
): string {
  const normalizedScheme = scheme.trim().toLowerCase();
  if (!isAllowedGhosttyDesktopScheme(normalizedScheme)) {
    throw new Error(`Unsupported Agent-Native desktop scheme: ${scheme}`);
  }
  if (!isValidGhosttyDraftId(draftId)) {
    throw new Error(
      "Ghostty draft id must be a 32-character lowercase hex token.",
    );
  }
  return `${normalizedScheme}://${GHOSTTY_DRAFT_HOST}?id=${draftId}`;
}

export function parseGhosttyDraftDeepLink(
  rawUrl: string,
): GhosttyDraftDeepLink | null {
  const match =
    /^(t3code(?:-dev)?|agent-native-proof):\/\/ghostty-draft\/?\?id=([a-f0-9]{32})$/.exec(
      rawUrl,
    );
  return match?.[1] && match[2]
    ? { scheme: match[1], draftId: match[2] }
    : null;
}

function stripTerminalControlSequences(raw: string): string {
  return raw
    .replace(OSC_SEQUENCE, "")
    .replace(CSI_SEQUENCE, "")
    .replace(ESC_TWO_BYTE, "")
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(HIDDEN_OR_CONTROL, "");
}

export function redactSensitiveTerminalText(raw: string): RedactionResult {
  let redactedCount = 0;
  let text = stripTerminalControlSequences(raw);

  text = text.replace(PRIVATE_KEY_BLOCK, () => {
    redactedCount += 1;
    return "[REDACTED PRIVATE KEY]";
  });
  text = text.replace(AUTH_HEADER, (_full, prefix: string) => {
    redactedCount += 1;
    return `${prefix}[REDACTED]`;
  });
  text = text.replace(COOKIE_HEADER, (_full, prefix: string) => {
    redactedCount += 1;
    return `${prefix}[REDACTED]`;
  });
  text = text.replace(
    URL_CREDENTIALS,
    (_full, prefix: string, _secret: string, at: string) => {
      redactedCount += 1;
      return `${prefix}[REDACTED]${at}`;
    },
  );
  text = text.replace(PROVIDER_TOKENS, () => {
    redactedCount += 1;
    return "[REDACTED]";
  });
  text = text.replace(
    ENV_SECRET_ASSIGNMENT,
    (
      full,
      prefix: string,
      quote: string,
      value: string,
      closeQuote: string,
    ) => {
      if (value === "[REDACTED]") return full;
      redactedCount += 1;
      return `${prefix}${quote}[REDACTED]${closeQuote}`;
    },
  );
  text = text.replace(
    CLI_SECRET_FLAG,
    (
      full,
      prefix: string,
      quote: string,
      value: string,
      closeQuote: string,
    ) => {
      if (value === "[REDACTED]") return full;
      redactedCount += 1;
      return `${prefix}${quote}[REDACTED]${closeQuote}`;
    },
  );

  return { text: text.trim(), redactedCount };
}

export function normalizeGhosttyExitCode(value: unknown): number | null {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 255
  ) {
    return null;
  }
  return value;
}

export function sanitizeGhosttyCwd(raw: string): RedactionResult {
  const redacted = redactSensitiveTerminalText(raw);
  const singleLine = redacted.text
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_GHOSTTY_CWD_CHARS);
  return { text: singleLine, redactedCount: redacted.redactedCount };
}

function chooseMarkdownFence(content: string): string {
  let length = 3;
  while (content.includes("`".repeat(length))) length += 1;
  return "`".repeat(length);
}

export function formatGhosttyDraftPrompt(input: {
  readonly mode: GhosttyAgentModId;
  readonly cwd: string;
  readonly request: string;
  readonly selectedError: string | null;
  readonly exitCode: number | null;
  readonly redactedCount: number;
}): string {
  const lines: string[] = [];
  if (input.mode === "natural-language-terminal") {
    lines.push("Ghostty terminal request (review before running any command):");
    if (input.cwd) lines.push(`Working directory: ${input.cwd}`);
    if (input.request) lines.push(`Goal: ${input.request}`);
    lines.push("");
    lines.push(
      "Suggest the safest macOS shell command(s) for this task and briefly explain any flags before I run anything.",
    );
  } else {
    lines.push("Ghostty terminal error (review before running any command):");
    if (input.cwd) lines.push(`Working directory: ${input.cwd}`);
    if (input.exitCode !== null) lines.push(`Exit status: ${input.exitCode}`);
    if (input.request) lines.push(`Note: ${input.request}`);
    if (input.selectedError) {
      const fence = chooseMarkdownFence(input.selectedError);
      lines.push("");
      lines.push("Selected error output:");
      lines.push(`${fence}text`);
      lines.push(input.selectedError);
      lines.push(fence);
    }
    lines.push("");
    lines.push(
      "Explain the root cause and suggest the safest fix or command for me to review.",
    );
  }

  if (input.redactedCount > 0) {
    lines.push("");
    lines.push(
      `Note: ${input.redactedCount} sensitive value${input.redactedCount === 1 ? "" : "s"} redacted before staging this prompt.`,
    );
  }

  const joined = lines.join("\n").trim();
  if (joined.length <= MAX_GHOSTTY_DRAFT_PROMPT_CHARS) return joined;
  return `${joined.slice(0, MAX_GHOSTTY_DRAFT_PROMPT_CHARS - 16).trimEnd()}\n...[truncated]`;
}

export function parseAndValidateGhosttyDraftRecord(
  raw: unknown,
  expectedDraftId: string,
  nowMs: number,
):
  | { readonly ok: true; readonly record: GhosttyDraftRecord }
  | {
      readonly ok: false;
      readonly reason: Exclude<GhosttyDraftConsumeFailureReason, "not-found">;
    } {
  if (!isValidGhosttyDraftId(expectedDraftId)) {
    return { ok: false, reason: "invalid-id" };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: "invalid-payload" };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 || obj.draftId !== expectedDraftId) {
    return { ok: false, reason: "invalid-payload" };
  }
  if (typeof obj.mode !== "string" || !isGhosttyAgentModId(obj.mode)) {
    return { ok: false, reason: "invalid-payload" };
  }
  if (obj.reviewed !== true) {
    return { ok: false, reason: "not-reviewed" };
  }
  if (obj.autoSend !== false || obj.autoRun !== false) {
    return { ok: false, reason: "invalid-payload" };
  }
  if (
    typeof obj.createdAt !== "number" ||
    !Number.isFinite(obj.createdAt) ||
    typeof obj.expiresAt !== "number" ||
    !Number.isFinite(obj.expiresAt) ||
    obj.expiresAt < obj.createdAt
  ) {
    return { ok: false, reason: "invalid-payload" };
  }
  // Reject expired payloads and payloads claiming a far-future timestamp.
  if (
    nowMs > obj.expiresAt ||
    nowMs - obj.createdAt > GHOSTTY_DRAFT_TTL_MS ||
    obj.createdAt > nowMs + 60_000
  ) {
    return { ok: false, reason: "expired" };
  }
  if (typeof obj.cwd !== "string" || typeof obj.request !== "string") {
    return { ok: false, reason: "invalid-payload" };
  }
  if (obj.selectedError !== null && typeof obj.selectedError !== "string") {
    return { ok: false, reason: "invalid-payload" };
  }
  if (
    obj.exitCode !== null &&
    obj.exitCode !== undefined &&
    typeof obj.exitCode !== "number"
  ) {
    return { ok: false, reason: "invalid-payload" };
  }
  const priorRedactions =
    typeof obj.redactedCount === "number" &&
    Number.isInteger(obj.redactedCount) &&
    obj.redactedCount >= 0
      ? obj.redactedCount
      : 0;

  const cleanCwd = sanitizeGhosttyCwd(obj.cwd);
  const cleanRequest = redactSensitiveTerminalText(obj.request);
  const requestText = cleanRequest.text.slice(0, MAX_GHOSTTY_REQUEST_CHARS);
  const cleanError =
    obj.selectedError === null
      ? null
      : redactSensitiveTerminalText(obj.selectedError);
  const selectedErrorText =
    cleanError && cleanError.text.length > 0
      ? cleanError.text.slice(0, MAX_GHOSTTY_SELECTED_ERROR_CHARS)
      : null;

  if (!requestText && !selectedErrorText) {
    return { ok: false, reason: "invalid-payload" };
  }

  return {
    ok: true,
    record: {
      version: 1,
      draftId: expectedDraftId,
      mode: obj.mode,
      reviewed: true,
      autoSend: false,
      autoRun: false,
      createdAt: obj.createdAt,
      expiresAt: Math.min(obj.expiresAt, obj.createdAt + GHOSTTY_DRAFT_TTL_MS),
      cwd: cleanCwd.text,
      request: requestText,
      selectedError: selectedErrorText,
      exitCode: normalizeGhosttyExitCode(obj.exitCode),
      redactedCount:
        priorRedactions +
        cleanCwd.redactedCount +
        cleanRequest.redactedCount +
        (cleanError?.redactedCount ?? 0),
    },
  };
}
