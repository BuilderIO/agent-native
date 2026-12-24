import {
  actionCallIsRetrySafe,
  isMcpReadOnlyTool,
} from "../action-call-classification.js";
import { vouchedOutcome } from "../action-frame.js";
import {
  actionCallIntent,
  invocationEffect,
  isActionContractError,
  isAgentConnectionRequiredError,
  isReversibleWriteInlineApprovalAction,
  recordInvalidActionCall,
  preparedCallArguments,
  preparedCallClearsReview,
  preparedCallIsFor,
  preparedCallNeedsApproval,
  runPreparedActionCall,
  type ActionApprovalNoticeContext,
  type ActionExecutionOutcome,
  type ActionRunContext,
  type PreparedActionCall,
} from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { AGENT_IMAGES_FIELD } from "../agent/tool-result-images.js";
import {
  MCP_ACTION_RESULT_MARKER,
  type McpActionResult,
  isMcpActionResult,
  mcpActionResultText,
} from "../mcp-client/app-result.js";
import {
  assertServicePrincipalMayCall,
  assertServicePrincipalMayRun,
  recordServicePrincipalDenial,
  ServicePrincipalRefusedError,
} from "../org/service-principal-guard.js";
import { toAbsoluteOpenUrl } from "../server/deep-link.js";
import {
  declaredLinkOrigin,
  getConfiguredOriginAllowlist,
  isLoopbackOrigin,
} from "../server/origin-allowlist.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import {
  answerMcpApprovalPrompt,
  consumeMcpApprovalGrant,
  consumeReviewedMcpApprovalGrant,
  createMcpApprovalGrant,
  findRecentMcpApprovalRun,
  getMcpApprovalNotice,
  storedApprovalArguments,
  recordMcpApprovalRun,
  type McpApprovalCall,
  type McpApprovalRecord,
} from "./approval-store.js";
import type { MCPCallerIdentity, MCPRequestMeta } from "./build-server.js";
import {
  CIRCULAR_RESULT,
  EMBED_RESULT_SENSITIVE_KEYS,
  databaseFailureMessage,
  HIDDEN_EMBED_URL,
  IMAGE_BYTES,
  isDatabaseQueryFailure,
  isEmbedCredentialKey,
  isEmbedStartUrl,
  readString,
  redactEmbedText,
  type StringReading,
} from "./embed-redaction.js";
import { MCP_OAUTH_SCOPES, hasMcpOAuthScope } from "./oauth-token.js";
import type { McpScriptApprovalRequestState } from "./script-approvals.js";
import {
  actionUserTurn,
  isMcpTurnGrantAction,
  requiresTurnGrantPageApproval,
} from "./turn-grant-scope.js";

/**
 * The authorization, approval, execution and result-sanitizing steps of an
 * MCP action call, with no MCP request or response object. The direct
 * `tools/call` adapter in `build-server.ts` turns an outcome into a wire
 * result; anything else that runs actions for an MCP caller goes through
 * `executeMcpActionCall` so it gets the same scope, approval and redaction.
 */

export const MCP_ACTION_APPROVAL_TTL_SECONDS = 10 * 60;
export const MCP_CONNECTION_REQUIRED_TTL_SECONDS = 10 * 60;

export interface McpActionApprovalState {
  version: 1;
  nonce: string;
  actionName: string;
  argumentsHash: string;
  expiresAt: number;
  /** The prompt asked the person to open the review page; absent for a form. */
  mode?: "url";
}

export type McpConnectionRequiredReason =
  | "connect"
  | "grant"
  | "reauthorize"
  | "admin_required";

export interface McpActionConnectionState {
  kind: "connection_required";
  version: 1;
  nonce: string;
  actionName: string;
  argumentsHash: string;
  provider: string;
  expiresAt: number;
}

/** Signed multi-round request state carried by MCP direct action calls,
 *  and by a script's answer to its approval prompt. */
export type McpActionRequestState =
  | McpActionApprovalState
  | McpActionConnectionState
  | McpScriptApprovalRequestState;

export function isMcpActionConnectionState(
  state: unknown,
): state is McpActionConnectionState {
  return (
    Boolean(state) &&
    typeof state === "object" &&
    (state as { kind?: unknown }).kind === "connection_required" &&
    (state as { version?: unknown }).version === 1
  );
}

/**
 * Typed `connection_required` metadata extracted from either a thrown
 * `AgentConnectionRequiredError` / `connection_required` contract error or a
 * typed `connection_required` action result.
 */
export interface McpConnectionRequiredDetails {
  provider: string;
  connectUrl: string;
  message: string;
  reason: McpConnectionRequiredReason;
  fromError: boolean;
}

const CONNECTION_REQUIRED_REASONS = new Set<McpConnectionRequiredReason>([
  "connect",
  "grant",
  "reauthorize",
  "admin_required",
]);

function normalizeConnectionReason(
  value: unknown,
): McpConnectionRequiredReason {
  return typeof value === "string" &&
    CONNECTION_REQUIRED_REASONS.has(value as McpConnectionRequiredReason)
    ? (value as McpConnectionRequiredReason)
    : "connect";
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function defaultConnectionMessage(
  provider: string,
  reason: McpConnectionRequiredReason,
): string {
  switch (reason) {
    case "reauthorize":
      return `Reconnect ${provider} to continue.`;
    case "grant":
      return `Grant access to ${provider} to continue.`;
    case "admin_required":
      return `An administrator must connect ${provider} before this action can run.`;
    case "connect":
      return `Connect ${provider} to continue.`;
  }
}

/**
 * Extract typed `connection_required` URL elicitation details from a thrown
 * error. Never throws on hostile getters, and ignores post-run signals that
 * already reported a committed write effect so a write is never re-run.
 */
export function extractMcpConnectionRequiredFromError(
  error: unknown,
): McpConnectionRequiredDetails | undefined {
  try {
    if (isAgentConnectionRequiredError(error)) {
      if (error.effect !== undefined && error.effect !== "none") {
        return undefined;
      }
      const provider = readNonEmptyString(error.provider);
      const rawDetails =
        error.details &&
        typeof error.details === "object" &&
        !Array.isArray(error.details)
          ? (error.details as Record<string, unknown>)
          : undefined;
      const connectUrl =
        readNonEmptyString(error.connectUrl) ??
        readNonEmptyString(rawDetails?.connectUrl) ??
        readNonEmptyString(rawDetails?.url);
      if (!provider || !connectUrl) return undefined;
      const reason = normalizeConnectionReason(error.reason);
      const message =
        readNonEmptyString(error.message) ??
        defaultConnectionMessage(provider, reason);
      return {
        provider,
        connectUrl,
        message: redactEmbedText(message),
        reason,
        fromError: true,
      };
    }

    if (
      isActionContractError(error) &&
      error.errorCode === "connection_required"
    ) {
      const effect = (error as { effect?: unknown }).effect;
      if (effect !== undefined && effect !== "none") {
        return undefined;
      }
      const rawDetails =
        error.details &&
        typeof error.details === "object" &&
        !Array.isArray(error.details)
          ? (error.details as Record<string, unknown>)
          : undefined;
      if (!rawDetails) return undefined;
      const provider = readNonEmptyString(rawDetails.provider);
      const connectUrl =
        readNonEmptyString(rawDetails.connectUrl) ??
        readNonEmptyString(rawDetails.url);
      if (!provider || !connectUrl) return undefined;
      const reason = normalizeConnectionReason(rawDetails.reason);
      const message =
        readNonEmptyString(error.message) ??
        defaultConnectionMessage(provider, reason);
      return {
        provider,
        connectUrl,
        message: redactEmbedText(message),
        reason,
        fromError: true,
      };
    }
    return undefined;
  } catch {
    // coercion-ok: unreadable thrown errors fall back to normal error reporting without URL elicitation.
    return undefined;
  }
}

/**
 * Extract typed `connection_required` URL elicitation details from a plain
 * action return value. Requires an explicit `connection_required` discriminator
 * (`type`, `status`, or `errorCode`) plus non-empty `provider` and
 * `connectUrl`/`url` so ordinary action results are never mistaken for prompts.
 */
export function extractMcpConnectionRequiredFromResult(
  result: unknown,
): McpConnectionRequiredDetails | undefined {
  try {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      return undefined;
    }
    const record = result as Record<string, unknown>;
    const isTypedConnectionRequired =
      record.type === "connection_required" ||
      record.status === "connection_required" ||
      record.errorCode === "connection_required";
    if (!isTypedConnectionRequired) return undefined;
    const provider = readNonEmptyString(record.provider);
    const connectUrl =
      readNonEmptyString(record.connectUrl) ?? readNonEmptyString(record.url);
    if (!provider || !connectUrl) return undefined;
    const reason = normalizeConnectionReason(record.reason);
    const message =
      readNonEmptyString(record.message) ??
      defaultConnectionMessage(provider, reason);
    return {
      provider,
      connectUrl,
      message: redactEmbedText(message),
      reason,
      fromError: false,
    };
  } catch {
    // coercion-ok: unreadable action return values fall back to normal result handling without URL elicitation.
    return undefined;
  }
}

function hasUnsafeConnectUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const ch = value.charAt(i);
    if (code <= 0x1f || code === 0x7f || code === 0x5c || /\s/.test(ch)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolve and strictly validate an OAuth/connection URL for MCP URL
 * elicitation. Only same-origin relative app paths (starting with a single `/`)
 * or absolute URLs matching the server's trusted app origin allowlist are
 * accepted. External origins, protocol-relative URLs, non-HTTP(S) schemes,
 * embedded credentials, HTTP downgrades on non-loopback origins, and embed
 * session start URLs are rejected (`undefined`).
 */
export function resolveTrustedMcpConnectUrl(
  rawConnectUrl: string | undefined,
  requestMeta: Pick<MCPRequestMeta, "origin"> | undefined,
): string | undefined {
  const candidate = readNonEmptyString(rawConnectUrl);
  if (!candidate || hasUnsafeConnectUrlChars(candidate)) {
    return undefined;
  }
  if (candidate.startsWith("//")) return undefined;

  const primaryOrigin = declaredLinkOrigin(requestMeta?.origin);
  if (!primaryOrigin || !URL.canParse(primaryOrigin)) return undefined;
  const primaryParsed = new URL(primaryOrigin);
  const primaryIsLoopback = isLoopbackOrigin(primaryParsed.origin);

  const allowedOrigins = new Set<string>([primaryParsed.origin]);
  if (!primaryIsLoopback) {
    for (const origin of getConfiguredOriginAllowlist()) {
      if (!isLoopbackOrigin(origin)) allowedOrigins.add(origin);
    }
  }

  let parsed: URL;
  if (candidate.startsWith("/")) {
    const resolved = toAbsoluteOpenUrl(candidate, primaryParsed.origin);
    if (!URL.canParse(resolved)) return undefined;
    parsed = new URL(resolved);
    if (parsed.origin !== primaryParsed.origin) return undefined;
  } else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    if (!URL.canParse(candidate)) return undefined;
    parsed = new URL(candidate);
    if (!allowedOrigins.has(parsed.origin)) return undefined;
  } else {
    return undefined;
  }

  if (parsed.username || parsed.password) return undefined;
  if (parsed.protocol === "http:") {
    if (!primaryIsLoopback || !isLoopbackOrigin(parsed.origin)) {
      return undefined;
    }
  } else if (parsed.protocol !== "https:") {
    return undefined;
  }

  const finalUrl = parsed.toString();
  if (isEmbedStartUrl(finalUrl)) return undefined;
  return finalUrl;
}

/**
 * An earlier run of this exact call that a person should know about before
 * approving it again: it `completed`, or it started and whether it finished
 * is `unknown`.
 */
export interface McpApprovalPriorRun {
  at: number;
  status: "completed" | "unknown";
}

/** A grant waiting on its review page, as the direct adapter links to it. */
export interface McpApprovalReview {
  nonce: string;
  actionName: string;
  expiresAt: number;
  priorRun: McpApprovalPriorRun | undefined;
  /** The arguments as the grant stored them, for the prompt's summary. */
  argumentsJson: string | null;
  /** The action's `approvalNotice` for this call; absent when it gave none. */
  notice?: string;
}

export function canonicalJson(value: unknown): string {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "string"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("MCP action arguments must contain finite numbers");
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  // Only plain objects: a Date or a Map has no keys, so it would encode as
  // `{}`, the same as every other.
  if (
    value &&
    typeof value === "object" &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  throw new TypeError("MCP action arguments must be JSON values");
}

export async function sha256Base64Url(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

type McpOAuthScope = (typeof MCP_OAUTH_SCOPES)[number];

export function isActionVisibleForOAuthScope(
  entry: ActionEntry,
  scopes: string[] | undefined,
  readOnlyOverride = false,
): boolean {
  if (!scopes) return true;
  const required: McpOAuthScope =
    isMcpReadOnlyTool(entry) || readOnlyOverride ? "mcp:read" : "mcp:write";
  return hasMcpOAuthScope(scopes, required);
}

// An embed ticket is 43 characters. A shorter value is too likely to be an
// ordinary word to hide wherever it appears.
const MIN_HIDDEN_CREDENTIAL_LENGTH = 8;
// A ticket is base64url, so a ticket that ends a sentence is read without
// the punctuation after it.
const TICKET_PARAMETER = /[?&#;]ticket=([A-Za-z0-9_-]+)/gi;
const TICKET_RUN = /^[A-Za-z0-9_-]+/;

/**
 * The ticket parameters in one layer of a string. A URL's own are read as
 * its parser reads them. The text is searched as well, because a start URL
 * can sit unparsed in another URL's query or fragment, or in prose.
 */
function ticketsIn(text: string): string[] {
  const tickets = [...text.matchAll(TICKET_PARAMETER)].map(
    ([, ticket]) => ticket!,
  );
  const url = text.startsWith("/")
    ? URL.parse(text, "http://agent-native.invalid")
    : URL.parse(text);
  for (const value of url?.searchParams.getAll("ticket") ?? []) {
    const ticket = TICKET_RUN.exec(value)?.[0];
    if (ticket) tickets.push(ticket);
  }
  return tickets;
}

/** What one call produced, read for embed credentials. */
export interface EmbedCredentialGuard {
  /** Something the call produced names the start route or an embed field. */
  embedContext: boolean;
  /** Credential values to hide wherever a kept string echoes them. */
  credentials: readonly string[];
  /** Every string the call produced, keys included, read to its last layer. */
  readable: boolean;
}

/**
 * `redactEmbedCredentials` could not read everything a call produced, so
 * none of its result may be shown. The caller withholds the result whole, as
 * it does one that is not JSON data.
 */
export class UnreadableResultError extends Error {
  constructor() {
    super("The result could not be checked for embed credentials.");
    this.name = "UnreadableResultError";
  }
}

function memoizedReader(): (text: string) => StringReading {
  const read = new Map<string, StringReading>();
  return (text) => {
    let reading = read.get(text);
    if (reading === undefined) {
      reading = readString(text);
      read.set(text, reading);
    }
    return reading;
  };
}

/** Each call reads more of what one call produced and returns the guard over all of it. */
function guardOf(
  read: (text: string) => StringReading,
): (data: unknown) => EmbedCredentialGuard {
  let embedContext = false;
  let readable = true;
  const tickets = new Set<string>();
  const fieldValues = new Set<string>();
  const collect = (text: string) => {
    const { layers, complete, mentionsRoute } = read(text);
    if (!complete) readable = false;
    if (!mentionsRoute) return;
    embedContext = true;
    for (const layer of layers) {
      for (const ticket of ticketsIn(layer)) tickets.add(ticket);
    }
  };
  const visit = (value: unknown, credentialField: boolean, image = false) => {
    if (typeof value === "string") {
      if (credentialField) {
        for (const layer of read(value).layers) fieldValues.add(layer);
      }
      collect(value);
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item, credentialField, image);
    } else if (value && typeof value === "object") {
      for (const [key, val] of Object.entries(value)) {
        if (EMBED_RESULT_SENSITIVE_KEYS.has(key)) embedContext = true;
        collect(key);
        // An image's bytes teach the guard nothing; the final check still
        // compares the ones it sends with the call's credentials.
        if (
          image &&
          key === "data" &&
          typeof val === "string" &&
          IMAGE_BYTES.test(val)
        ) {
          continue;
        }
        visit(
          val,
          credentialField || isEmbedCredentialKey(key),
          key === AGENT_IMAGES_FIELD,
        );
      }
    }
  };
  return (data) => {
    visit(data, false);
    return {
      embedContext,
      credentials: [...tickets, ...(embedContext ? fieldValues : [])].filter(
        (value) => value.length >= MIN_HIDDEN_CREDENTIAL_LENGTH,
      ),
      readable,
    };
  };
}

/**
 * Reads everything one call produced, `_meta` included, as JSON. The call is
 * in embed context when any of it names the start route or an embed field,
 * and its credentials are the ticket of every start URL in it and, in embed
 * context, the value of every `ticket` field. `redactEmbedCredentials` hides
 * them in a field that holds no start URL itself, such as a proxy's text
 * beside its `_meta`. Both are read from every escaped layer of a string, a
 * URL's ticket in the base64url alphabet a minted ticket uses, so the
 * credentials are the ones the call minted or was handed, in any spelling
 * `StringReading` decodes, not a transformed copy of one.
 */
export function embedCredentialGuard(
  ...sources: unknown[]
): EmbedCredentialGuard {
  return embedCredentialSources()(...sources);
}

/**
 * `embedCredentialGuard` for a call still producing values: each call adds
 * them, read once, and returns the guard over everything added so far. A
 * value that is not JSON data throws and adds nothing.
 */
export function embedCredentialSources(): (
  ...sources: unknown[]
) => EmbedCredentialGuard {
  const add = guardOf(memoizedReader());
  return (...sources) => add(toJsonData(sources, true));
}

/**
 * Removes embed session credentials from a value before any of it reaches a
 * model, for the direct and shared MCP call paths alike. An embed start URL
 * carries a single-use ticket that signs its holder in as the user, so it may
 * travel only in `_meta`, where the embed runtime reads it. The value is read
 * as JSON first, so a `toJSON` method or getter cannot add anything after the
 * walk. A string that mentions the start route (`StringReading`) becomes
 * `[hidden embed URL]`, wherever it is, so a reader sees that a value was
 * hidden rather than finding its key missing. An object drops a key that
 * itself mentions the route; with `dropHiddenFields`, for a link whose hidden
 * URL would not open, it drops a key holding such a string too. In embed
 * context, which the value or the call's `guard` sets, every `ticket` field
 * is dropped as well. A string that echoes a credential in any of its escaped
 * layers becomes `[hidden embed ticket]`, and a key that does is dropped.
 * Every other key is kept, `__proto__` included.
 *
 * It hides accidental echoes: a credential the call holds, repeated raw or
 * under any escaping `StringReading` decodes. A result it cannot fully read,
 * because it is not JSON data or a string in it or in the call's `guard`
 * exceeds the decoding or reference-inspection work limit, is withheld whole:
 * this throws. The
 * direct adapter then reports a write, told by its effect and not by whether
 * it notifies, as a success, as it does any failure after the action ran,
 * unless its upstream reported failure or its status could not be read; a
 * read fails. An action that transforms a credential on purpose, by encoding
 * it as base64, splitting or reversing it, is out of scope: action code is
 * trusted, and could send the credential anywhere anyway.
 */
export function redactEmbedCredentials(
  value: string,
  guard?: EmbedCredentialGuard,
): string;
export function redactEmbedCredentials(
  value: unknown,
  guard?: EmbedCredentialGuard,
  options?: { dropHiddenFields?: boolean },
): unknown;
export function redactEmbedCredentials(
  value: unknown,
  guard?: EmbedCredentialGuard,
  options: { dropHiddenFields?: boolean } = {},
): unknown {
  const read = memoizedReader();
  const data =
    value && typeof value === "object" ? toJsonData(value, true) : value;
  const own = guardOf(read)(data);
  if (!own.readable || guard?.readable === false) {
    throw new UnreadableResultError();
  }
  const embedContext = own.embedContext || guard?.embedContext === true;
  // One search per layer, however many credentials there are.
  const credentials = [
    ...new Set([...own.credentials, ...(guard?.credentials ?? [])]),
  ];
  const credentialPattern =
    credentials.length > 0
      ? new RegExp(
          credentials
            .map((credential) =>
              credential.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            )
            .join("|"),
        )
      : undefined;
  const echoesCredential = (text: string): boolean =>
    credentialPattern !== undefined &&
    read(text).layers.some((layer) => credentialPattern.test(layer));
  const redact = (value: unknown): unknown => {
    if (typeof value === "string") {
      if (read(value).mentionsRoute) return HIDDEN_EMBED_URL;
      return echoesCredential(value) ? "[hidden embed ticket]" : value;
    }
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(redact);
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (
        EMBED_RESULT_SENSITIVE_KEYS.has(key) ||
        (embedContext && isEmbedCredentialKey(key)) ||
        read(key).mentionsRoute ||
        echoesCredential(key) ||
        (options.dropHiddenFields &&
          typeof val === "string" &&
          read(val).mentionsRoute)
      ) {
        continue;
      }
      // Assigning a `__proto__` key replaces the prototype instead of adding
      // the key, so every kept key is defined.
      Object.defineProperty(out, key, {
        value: redact(val),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  };
  return redact(data);
}

/** The contract error code a caller should see; generic failures have none. */
export function mcpActionErrorCode(error: unknown): string | undefined {
  return isActionContractError(error) && error.errorCode !== "action_failed"
    ? error.errorCode
    : undefined;
}

/**
 * Whether an already classified MCP proxy result says the upstream tool
 * failed. A proxy's fields can be getters, so this reads only `raw` and never
 * classifies the value again.
 */
export function isReportedProxyError(
  mcpResult: McpActionResult | null,
): boolean {
  return (
    !!mcpResult &&
    !!mcpResult.raw &&
    typeof mcpResult.raw === "object" &&
    (mcpResult.raw as Record<string, unknown>).isError === true
  );
}

/** What a proxied tool's upstream reported, or that it could not be read. */
export type UpstreamStatus = "succeeded" | "failed" | "unknown";

/**
 * What a call returned, classified once, before anything can fail, with
 * `isMcpActionResult`'s reads. A proxied tool's result gives its `text`, its
 * `raw` as `result`, what its upstream reported and its other own enumerable
 * `fields`, which only the guard reads, in that order, each read once here;
 * any other value is `result` itself. The response normalizes those parts,
 * and the change marker's resource hint reads `result`. Copying `raw` as JSON
 * reads an enumerable `raw.isError` again, but only this read classifies. A
 * status read that throws leaves the status unknown; any other read that
 * throws leaves the value `unread`, kept for the hint alone.
 */
export function returnedResult(value: unknown): {
  upstream: UpstreamStatus;
  result: unknown;
  text?: string;
  fields?: Record<string, unknown>;
  unread?: true;
} {
  let read: ReturnType<typeof returnedResult> = {
    upstream: "unknown",
    result: value,
    unread: true,
  };
  try {
    const text = mcpActionResultText(value);
    if (text === undefined) return { upstream: "succeeded", result: value };
    const raw = (value as McpActionResult).raw;
    read = { ...read, result: raw };
    // The status is read before the fields, whose getters could rewrite it.
    try {
      const reported = (raw as { isError?: unknown } | null | undefined)
        ?.isError;
      read = { ...read, upstream: reported === true ? "failed" : "succeeded" };
    } catch {
      // coercion-ok: a status that cannot be read is "unknown", reported as such.
    }
    // Null-prototype, so a `__proto__` field is kept as JSON keeps it.
    const fields: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value as object)) {
      if (key === MCP_ACTION_RESULT_MARKER || key === "text" || key === "raw") {
        continue;
      }
      fields[key] = (value as Record<string, unknown>)[key];
    }
    return { upstream: read.upstream, result: raw, text, fields };
  } catch {
    // coercion-ok: a result that cannot be read whole is `unread`, so withheld.
    return read;
  }
}

/** What one MCP caller may do, fixed for the lifetime of its server. */
export interface McpActionCallContext {
  appId: string | undefined;
  identity: MCPCallerIdentity | undefined;
  /** The app this server belongs to, which its approval grants are bound to. */
  approvalAppId: string;
  /** Binds approval grants to this caller; unset when no action needs approval. */
  approvalCallerKey: string | undefined;
  /** Whether this server can mint signed approval state for an elicitation. */
  canRequestApproval: boolean;
}

/** How a resumed call presents the approval it is answering. */
export interface McpActionApprovalResponse {
  /** The verified state a resumed call carries; undefined on a first call. */
  state(): McpActionApprovalState | undefined;
  /** The caller's answer to the approval elicitation. */
  decision(): unknown;
  /** The client accepted the elicitation, whatever it sent with it. */
  accepted(): boolean;
}

export interface McpActionCall {
  name: string;
  args: unknown;
  /** The actions this caller can reach in its catalog. */
  callable: Record<string, ActionEntry>;
  /** Adapter-specific facts to attach to the action's audit context. */
  actionRunContext?: Partial<ActionRunContext>;
  approval?: McpActionApprovalResponse;
  /**
   * The call as `actionCallIntent` already prepared it from `args` for this
   * action, to run as it is rather than prepared again. A script write's
   * ledger names the rows and receipt of these arguments before it runs.
   */
  prepared?: PreparedActionCall;
  /**
   * The person approved this exact call in a script's approval prompt, and
   * the script runtime claimed that approval for this one run. Set only by
   * the server, never from a client's words.
   */
  scriptApproval?: { argumentsHash: string };
}

type McpActionCallRefusal<Approval, Review> =
  | { status: "unknown-tool"; message: string }
  | { status: "forbidden-scope"; message: string }
  | { status: "approval-denied"; message: string }
  /** A new grant: ask for approval, or link to its review page. */
  | { status: "approval-required"; approval: Approval; review: Review }
  /**
   * The client answered without approving, so the review page decides:
   * `declined` (or cancelled) ended its grant and `review` is a new one;
   * `opened` is a URL prompt the person accepted, still waiting there.
   */
  | {
      status: "approval-pending";
      review: Review;
      reason: "declined" | "opened";
    };

/**
 * A pending approval as an untrusted caller may see it. The signed state and
 * its grant nonce stay with the direct adapter, which mints the elicitation.
 */
export interface McpActionApprovalRequest {
  actionName: string;
  expiresAt: number;
}

/**
 * Where a call failed. `authorization` means the caller's service-principal
 * grant refused the call before the action was invoked, and `approval` failed
 * before the action ran; in both, nothing ran. `action` means the action was
 * invoked and threw, so it may have done part of its work. `result` means the
 * action finished but its value could not be made into JSON or checked for
 * embed credentials, so its work is done even though the caller gets no
 * value. No stage says whether partial work was committed.
 */
export type McpActionCallFailureStage =
  | "authorization"
  | "approval"
  | "action"
  | "result";

/**
 * Plain, frozen JSON data in which every string has had embed session
 * credentials removed. An adapter that hands results to sandboxed or
 * model-authored code still serializes its own allowlisted DTO from this.
 */
export type McpActionCallOutcome =
  | Exclude<
      McpActionCallRefusal<never, never>,
      { status: "approval-required" | "approval-pending" }
    >
  | {
      status: "approval-required" | "approval-pending";
      approval: McpActionApprovalRequest;
    }
  | {
      status: "completed";
      /** The action's value as JSON; an MCP proxy result contributes `raw`. */
      value: unknown;
      /** The action reported failure inside its own value. */
      reportedError: boolean;
      /** What the run did, by `invocationEffect`. */
      effect: McpActionCallEffect;
    }
  | {
      status: "failed";
      stage: McpActionCallFailureStage;
      message: string;
      errorCode: string | undefined;
      /** What the run did: `none` before the action was invoked, and
       *  otherwise by `invocationEffect`. */
      effect: McpActionCallEffect;
    };

/** `unknown`: a write may have run that nothing confirms or rules out. */
export type McpActionCallEffect = "none" | "committed" | "unknown";

/**
 * Runs inside the caller's request context (`runWithRequestContext`), which
 * supplies the user and org that approval predicates and the action see.
 * Never throws: the result is normalized and redacted before this returns.
 */
export async function executeMcpActionCall(
  context: McpActionCallContext,
  call: McpActionCall,
): Promise<McpActionCallOutcome> {
  const refused = await refuseOutsideServiceGrant(context, call.name);
  if (refused !== undefined) return refused;
  const outcome = await runMcpActionCallUnredacted(context, call);
  switch (outcome.status) {
    case "ran":
      return completedOutcome(outcome.result, outcome.entry, outcome.execution);
    case "threw":
      return failedOutcome(
        outcome.stage,
        outcome.error,
        outcome.stage === "action"
          ? invocationEffect(outcome.entry, outcome.execution, {
              failed: { error: outcome.error },
            }).effect
          : "none",
      );
    case "approval-required":
    case "approval-pending":
      return Object.freeze({
        status: outcome.status,
        approval: Object.freeze({
          actionName: redactEmbedText(outcome.review.actionName),
          expiresAt: outcome.review.expiresAt,
        }),
      });
    default:
      return Object.freeze({
        status: outcome.status,
        message: redactEmbedText(outcome.message),
      });
  }
}

/**
 * The same steps after the service-principal check, which the direct adapter
 * makes itself before its own built-in tools. Returns the action's own value,
 * its thrown error and the signed approval state with its grant nonce. These
 * can hold credentials, so
 * only the direct `tools/call` adapter calls this (`.oxlintrc.json` and
 * `guard:mcp-unredacted-call-boundary` reject other importers, dynamic
 * imports and requires): it moves embed tickets into `_meta`, mints the approval
 * elicitation, and redacts every model-visible field itself.
 */
export async function runMcpActionCallUnredacted(
  context: McpActionCallContext,
  call: McpActionCall,
): Promise<
  | McpActionCallRefusal<
      Readonly<McpActionApprovalState>,
      Readonly<McpApprovalReview>
    >
  | {
      status: "ran";
      entry: ActionEntry;
      result: unknown;
      /** What the run did, from its call record. */
      execution: ActionExecutionOutcome;
    }
  | { status: "threw"; stage: "approval"; error: unknown }
  | {
      status: "threw";
      stage: "action";
      error: unknown;
      entry: ActionEntry;
      execution: ActionExecutionOutcome;
    }
> {
  const { name, args } = call;
  const entry = call.callable[name];
  if (!entry) {
    return { status: "unknown-tool", message: `Unknown tool: ${name}` };
  }
  if (!isActionVisibleForOAuthScope(entry, context.identity?.oauthScopes)) {
    return {
      status: "forbidden-scope",
      message: `OAuth scope does not allow tool ${name}`,
    };
  }

  // coercion-ok: a call that omits `arguments` passes no arguments, which is an empty object.
  const callArgs = (args as Record<string, unknown>) ?? {};
  const runContext: ActionRunContext = {
    userEmail: getRequestUserEmail(),
    orgId: getRequestOrgId() ?? null,
    appId: context.appId,
    caller: "mcp",
    actionName: name,
    ...call.actionRunContext,
  };
  try {
    // One preparation: approval decides on, and the run executes, the
    // arguments the action runs with, defaults applied.
    if (call.prepared && !preparedCallIsFor(call.prepared, entry)) {
      return {
        status: "threw",
        stage: "action",
        error: new TypeError(
          `A call prepared for another action can't run as ${name}.`,
        ),
        entry,
        execution: { refused: true },
      };
    }
    const prepared = call.prepared ?? (await actionCallIntent(entry, callArgs));
    if (!prepared.valid) {
      // Recorded and reported as the action's own validation failure was,
      // with no path to its handler.
      await recordInvalidActionCall(
        entry,
        callArgs,
        runContext,
        prepared.error,
      );
      return {
        status: "threw",
        stage: "action",
        error: prepared.error,
        entry,
        execution: { refused: true },
      };
    }
    const authorization = await authorizeApproval(
      context,
      call,
      entry,
      callArgs,
      prepared,
    );
    if (authorization.status !== "authorized") return authorization;

    const { approval } = authorization;
    const execution: ActionExecutionOutcome = { refused: false };
    const approvalEvidence =
      approval?.by === "client" || approval?.by === "script-batch"
        ? { mcpClientAccepted: true as const }
        : approval?.by === "review-page"
          ? {
              mcpReviewPageApproved: true as const,
              auditOverride: { approval: "mcp-review" as const },
              ...(typeof approval.askedAt === "number"
                ? { approvalAskedAt: approval.askedAt }
                : {}),
            }
          : undefined;
    try {
      const result = await runPreparedActionCall(
        entry,
        prepared,
        runContext,
        vouchedOutcome(
          execution,
          isMcpTurnGrantAction(name)
            ? { ...approvalEvidence, providerInteractive: true }
            : approvalEvidence,
        ),
      );
      if (approval && approval.by !== "script-batch") {
        await settleApprovedRun(approval.nonce, "completed");
      }
      return { status: "ran", entry, result, execution };
    } catch (error) {
      if (approval && approval.by !== "script-batch") {
        const { effect } = invocationEffect(entry, execution, {
          failed: { error },
          retrySafe: actionCallIsRetrySafe(
            entry,
            preparedCallArguments(prepared),
          ),
        });
        await settleApprovedRun(
          approval.nonce,
          effect === "none" ? "failed" : "unknown",
        );
      }
      return { status: "threw", stage: "action", error, entry, execution };
    }
  } catch (error) {
    return { status: "threw", stage: "approval", error };
  }
}

/**
 * `value` as JSON data. With `markCycles`, as the direct path has always
 * allowed, an object nested inside itself becomes a marker; without it, the
 * call fails. Anything else JSON cannot hold, such as a BigInt, fails either
 * way.
 */
export function toJsonData(value: unknown, markCycles = false): unknown {
  if (value === undefined) return undefined;
  const path: unknown[] = [];
  const onPath = new Set<unknown>();
  const json = JSON.stringify(
    value,
    markCycles
      ? function (this: unknown, _key: string, val: unknown) {
          // `this` holds `val`, so everything below it on the path is done.
          while (path.length > 0 && path[path.length - 1] !== this) {
            onPath.delete(path.pop());
          }
          if (!val || typeof val !== "object") return val;
          if (onPath.has(val)) return CIRCULAR_RESULT;
          path.push(val);
          onPath.add(val);
          return val;
        }
      : undefined,
  );
  if (json === undefined) {
    throw new TypeError("The action returned a value that is not JSON data.");
  }
  return JSON.parse(json);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function completedOutcome(
  result: unknown,
  entry: ActionEntry,
  execution: ActionExecutionOutcome,
): McpActionCallOutcome {
  const ranEffect = (reported: boolean) =>
    invocationEffect(
      entry,
      execution,
      reported ? { failed: { reported: true } } : {},
    ).effect;
  let reportedError = false;
  try {
    const mcpResult = isMcpActionResult(result) ? result : null;
    reportedError = isReportedProxyError(mcpResult);
    const raw = mcpResult ? mcpResult.raw : result;
    return Object.freeze({
      status: "completed" as const,
      value: deepFreeze(redactEmbedCredentials(toJsonData(raw))),
      reportedError,
      effect: ranEffect(reportedError),
    });
  } catch (error) {
    return failedOutcome("result", error, ranEffect(reportedError));
  }
}

/**
 * The direct adapter refuses a service principal outside its grant before it
 * looks up the tool, and this is the same check at the same point. The
 * action's own wrapper checks again when it runs, but a refusal thrown from
 * inside `run` cannot prove the action body never started, so only a refusal
 * from here is reported at the `authorization` stage.
 */
async function refuseOutsideServiceGrant(
  context: McpActionCallContext,
  name: string,
): Promise<McpActionCallOutcome | undefined> {
  const email = context.identity?.userEmail;
  try {
    const { allowedActions } = await assertServicePrincipalMayRun(
      email,
      typeof context.identity?.orgId === "string"
        ? context.identity.orgId
        : undefined,
    );
    assertServicePrincipalMayCall(allowedActions, name);
    return undefined;
  } catch (error) {
    if (error instanceof ServicePrincipalRefusedError) {
      try {
        await recordServicePrincipalDenial({
          email,
          orgId: getRequestOrgId(),
          actionName: name,
          caller: "mcp",
          error,
        });
      } catch (recordError) {
        console.error(
          "[mcp] Could not record a service-principal denial",
          recordError,
        );
      }
    }
    return failedOutcome("authorization", error, "none");
  }
}

function failedOutcome(
  stage: McpActionCallFailureStage,
  error: unknown,
  effect: McpActionCallEffect,
): McpActionCallOutcome {
  let message: string;
  let errorCode: string | undefined;
  try {
    const raw = isDatabaseQueryFailure(error)
      ? databaseFailureMessage(error)
      : error instanceof Error
        ? error.message
        : error;
    message =
      typeof raw === "string"
        ? redactEmbedText(raw)
        : "The call failed without an error message.";
    // A service-principal refusal carries a typed code the direct adapter
    // never prints, so only this path reads it.
    const code: unknown =
      error instanceof ServicePrincipalRefusedError
        ? error.errorCode
        : mcpActionErrorCode(error);
    if (code !== undefined && typeof code !== "string") {
      throw new TypeError("The error code is not a string.");
    }
    errorCode = code === undefined ? undefined : redactEmbedText(code);
  } catch {
    message = "The call failed, and its error could not be read.";
    errorCode = undefined;
  }
  return Object.freeze({
    status: "failed" as const,
    stage,
    message,
    errorCode,
    effect,
  });
}

/** What approved a call, and the grant it used. */
interface McpCallApproval {
  /** `client` answered its form prompt; a person approved on the `review-page`. */
  by: "client" | "review-page";
  nonce: string;
  askedAt?: number | null;
}

type McpCallApprovalOrBatch = McpCallApproval | { by: "script-batch" };

type McpApprovalRefusal = McpActionCallRefusal<
  Readonly<McpActionApprovalState>,
  Readonly<McpApprovalReview>
>;

function reviewPageApproval(reviewed: McpApprovalRecord): {
  status: "authorized";
  approval: McpCallApproval;
} {
  return {
    status: "authorized",
    approval: {
      by: "review-page",
      nonce: reviewed.nonce,
      askedAt: reviewed.createdAt,
    },
  };
}

/**
 * `args` are the call as the client sent it; `prepared`, the call as it runs,
 * defaults applied. The approval decision reads, and its grant binds, the
 * arguments that run.
 *
 * Nothing the client says approves a call except an approve in the form
 * prompt this server asked for. Declining, cancelling, opening the review
 * page or having no prompt at all leaves the decision to the person on the
 * review page, signed in as the grant's owner, and the identical call comes
 * back to use their approval.
 */
async function authorizeApproval(
  context: McpActionCallContext,
  call: McpActionCall,
  entry: ActionEntry,
  args: Record<string, unknown>,
  prepared: PreparedActionCall,
): Promise<
  | McpApprovalRefusal
  | { status: "authorized"; approval?: McpCallApprovalOrBatch }
> {
  const { name } = call;
  const { identity, approvalCallerKey } = context;
  // Client-side approval cannot stand in for a required user-turn grant.
  const direct = actionUserTurn(entry) === "direct";
  if (
    (entry.requiresUserTurn === true || direct) &&
    !isMcpTurnGrantAction(name)
  ) {
    return approvalDenied(
      direct
        ? `${name} requires a valid user-turn grant.`
        : `${name} requires a valid user-turn grant and approval on its review page.`,
    );
  }
  const verifiedIdentityEmail =
    identity?.identityAssurance === "user"
      ? identity.userEmail?.trim() || undefined
      : undefined;
  const approvalUserEmail =
    getRequestContext()?.userEmail ??
    verifiedIdentityEmail ??
    getRequestUserEmail();
  const approvalContext: ActionRunContext = {
    ...(approvalUserEmail ? { userEmail: approvalUserEmail } : {}),
    orgId: getRequestOrgId() ?? null,
    ...(context.appId ? { appId: context.appId } : {}),
    caller: "mcp",
    actionName: name,
  };
  const reviewPageProof = entry.approvalProof === "review-page";
  const deciding = reviewPageProof ? { noApprovalsMode: false as const } : {};
  const mcpAsks = () =>
    preparedCallNeedsApproval(
      entry.mcpNeedsApproval
        ? {
            needsApproval: entry.mcpNeedsApproval,
            ...(entry.allowPersistentApproval === false
              ? { allowPersistentApproval: false }
              : {}),
          }
        : {},
      prepared,
      approvalContext,
      deciding,
    );
  if (
    direct &&
    (await preparedCallClearsReview(
      entry,
      prepared,
      approvalContext,
      deciding,
    )) &&
    !(await mcpAsks())
  ) {
    return { status: "authorized" };
  }
  if (call.scriptApproval !== undefined) {
    return call.scriptApproval.argumentsHash === prepared.argumentsHash
      ? { status: "authorized", approval: { by: "script-batch" } }
      : approvalDenied(
          `Approval for ${name} is invalid or does not match this exact call.`,
        );
  }
  const inlineFormApproval = isReversibleWriteInlineApprovalAction(entry);
  const pageApprovalOnly =
    requiresTurnGrantPageApproval(name) && !inlineFormApproval;
  const verifiedState = pageApprovalOnly ? undefined : call.approval?.state();
  // A grant binds the exact call: as sent, which must be JSON, and the
  // identity of the arguments it runs with.
  const argumentsHash = await sha256Base64Url(
    `${canonicalJson(args)}\n${prepared.argumentsHash}`,
  );
  const hasVerifiedUserIdentity = Boolean(verifiedIdentityEmail);

  if (verifiedState !== undefined) {
    if (!hasVerifiedUserIdentity) {
      return approvalDenied(
        `${name} requires approval from a verified user identity.`,
      );
    }
    if (
      verifiedState.version !== 1 ||
      typeof verifiedState.nonce !== "string" ||
      verifiedState.actionName !== name ||
      verifiedState.argumentsHash !== argumentsHash ||
      !Number.isFinite(verifiedState.expiresAt) ||
      !approvalCallerKey
    ) {
      return approvalDenied(
        `Approval for ${name} is invalid or does not match this exact call.`,
      );
    }

    const grant = {
      nonce: verifiedState.nonce,
      appId: context.approvalAppId,
      callerKey: approvalCallerKey,
      actionName: name,
      argumentsHash,
      expiresAt: verifiedState.expiresAt,
    };
    const spent = `Approval for ${name} is invalid, expired, or already used.`;
    // Approving on the page extends the grant past this prompt, and the
    // store checks the grant's own expiry, so only the prompt's answers end
    // with the prompt.
    const promptOpen = verifiedState.expiresAt >= Date.now();
    if (verifiedState.mode !== "url" && promptOpen && !reviewPageProof) {
      const decision = call.approval?.decision();
      if (decision === "approve") {
        if (!(await consumeMcpApprovalGrant(grant))) {
          return approvalDenied(spent);
        }
        return {
          status: "authorized",
          approval: { by: "client", nonce: grant.nonce },
        };
      }
      if (decision === "deny") {
        if (!(await answerMcpApprovalPrompt(grant, "denied"))) {
          return approvalDenied(spent);
        }
        return approvalDenied(`${name} was not approved.`);
      }
    }

    // The person may have approved on the review page while the prompt was open.
    const reviewed = inlineFormApproval
      ? undefined
      : await consumeReviewedMcpApprovalGrant(grant, grant.nonce);
    if (reviewed) return reviewPageApproval(reviewed);
    if (!promptOpen) return approvalDenied(spent);
    const opened =
      verifiedState.mode === "url" && call.approval?.accepted() === true;
    if (
      !(await answerMcpApprovalPrompt(grant, opened ? "opened" : "declined"))
    ) {
      return approvalDenied(spent);
    }
    if (opened) {
      const callArguments = preparedCallArguments(prepared);
      const notice = entry.approvalNotice
        ? await getMcpApprovalNotice(grant)
        : null;
      return {
        status: "approval-pending",
        reason: "opened",
        review: Object.freeze({
          nonce: grant.nonce,
          actionName: name,
          expiresAt: grant.expiresAt,
          priorRun: await findPriorApprovedRun(
            grant,
            actionCallIsRetrySafe(entry, callArguments),
          ),
          argumentsJson: storedApprovalArguments(callArguments),
          ...(notice ? { notice } : {}),
        }),
      };
    }
    if (inlineFormApproval) {
      return approvalDenied(`${name} was not approved.`);
    }
    // A client can decline without showing anyone a prompt, so a decline
    // ends this grant and the person reviews a new one on the page.
    const { review } = await createApprovalGrant(
      context,
      entry,
      prepared,
      grant,
      approvalContext,
    );
    return { status: "approval-pending", reason: "declined", review };
  }

  if (
    !pageApprovalOnly &&
    entry.needsApproval === undefined &&
    entry.mcpNeedsApproval === undefined
  ) {
    return { status: "authorized" };
  }
  const exactCall: McpApprovalCall | undefined = approvalCallerKey
    ? {
        appId: context.approvalAppId,
        callerKey: approvalCallerKey,
        actionName: name,
        argumentsHash,
      }
    : undefined;
  if (
    reviewPageProof &&
    !inlineFormApproval &&
    hasVerifiedUserIdentity &&
    context.canRequestApproval &&
    exactCall
  ) {
    const reviewed = await consumeReviewedMcpApprovalGrant(exactCall);
    if (reviewed) return reviewPageApproval(reviewed);
  }
  const mustApprove =
    (await preparedCallNeedsApproval(
      pageApprovalOnly ? { ...entry, needsApproval: true } : entry,
      prepared,
      approvalContext,
      deciding,
    )) || (await mcpAsks());
  if (!mustApprove) return { status: "authorized" };

  if (!hasVerifiedUserIdentity) {
    return approvalDenied(
      `${name} requires approval from a verified user identity.`,
    );
  }

  if (!context.canRequestApproval || !exactCall) {
    return approvalDenied(
      `${name} requires approval, but secure MCP approval is not configured on this server.`,
    );
  }
  const reviewed = inlineFormApproval
    ? undefined
    : await consumeReviewedMcpApprovalGrant(exactCall);
  if (reviewed) return reviewPageApproval(reviewed);
  const { approval, review } = await createApprovalGrant(
    context,
    entry,
    prepared,
    exactCall,
    approvalContext,
  );
  return { status: "approval-required", approval, review };
}

async function createApprovalGrant(
  context: McpActionCallContext,
  entry: ActionEntry,
  prepared: PreparedActionCall,
  call: McpApprovalCall,
  approvalContext: ActionRunContext,
): Promise<{
  approval: Readonly<McpActionApprovalState>;
  review: Readonly<McpApprovalReview>;
}> {
  const askedAt = Date.now();
  const approval: McpActionApprovalState = {
    version: 1,
    nonce: globalThis.crypto.randomUUID(),
    actionName: call.actionName,
    argumentsHash: call.argumentsHash,
    expiresAt: askedAt + MCP_ACTION_APPROVAL_TTL_SECONDS * 1000,
  };
  const callArguments = preparedCallArguments(prepared);
  const retrySafe = actionCallIsRetrySafe(entry, callArguments);
  const argumentsJson = storedApprovalArguments(callArguments);
  // Only a verified user identity reaches a grant.
  const ownerEmail = context.identity?.userEmail;
  if (!ownerEmail) {
    throw new Error(
      `${call.actionName} requires approval from a verified user identity.`,
    );
  }
  const notice = await approvalNoticeFor(entry, prepared, {
    ...approvalContext,
    askedAt,
  });
  const priorRun = await findPriorApprovedRun(call, retrySafe);
  await createMcpApprovalGrant({
    ...approval,
    appId: call.appId,
    callerKey: call.callerKey,
    ownerEmail,
    orgId: getRequestOrgId() ?? null,
    argumentsJson,
    oauthClientId: context.identity?.oauthClientId,
    retrySafe,
    approvalNotice: notice,
    createdAt: askedAt,
  });
  return {
    approval: Object.freeze(approval),
    review: Object.freeze({
      nonce: approval.nonce,
      actionName: approval.actionName,
      expiresAt: approval.expiresAt,
      priorRun,
      argumentsJson,
      ...(notice ? { notice } : {}),
    }),
  };
}

/** The longest `approvalNotice` a grant stores and a review shows whole. */
export const MCP_APPROVAL_NOTICE_MAX_CHARS = 2_000;

export async function approvalNoticeFor(
  entry: ActionEntry,
  prepared: PreparedActionCall,
  context: ActionApprovalNoticeContext,
): Promise<string | undefined> {
  if (!entry.approvalNotice) return undefined;
  const notice: unknown = await entry.approvalNotice(
    preparedCallArguments(prepared),
    context,
  );
  if (notice === undefined) return undefined;
  const action = context.actionName ?? "The action";
  if (typeof notice !== "string") {
    throw new TypeError(
      `${action}'s approvalNotice returned ${typeof notice}, not text.`,
    );
  }
  const text = notice.trim();
  if (text.length > MCP_APPROVAL_NOTICE_MAX_CHARS) {
    throw new RangeError(
      `${action}'s approvalNotice is longer than ${MCP_APPROVAL_NOTICE_MAX_CHARS} characters, more than a review shows whole.`,
    );
  }
  return text || undefined;
}

/**
 * The same call, approved and run within the approval window, which a person
 * must know about before approving it again: a client that lost the response
 * retries, and a second approval would run it twice. A call its action
 * declares `retrySafe` (an action that answers a repeated idempotency key
 * with its first result declares it for those inputs) can't be duplicated,
 * so there is nothing to warn about. The prompt, the link and the review
 * page all read this, so they say the same thing.
 */
export async function findPriorApprovedRun(
  call: McpApprovalCall,
  retrySafe: boolean,
): Promise<McpApprovalPriorRun | undefined> {
  if (retrySafe) return undefined;
  const run = await findRecentMcpApprovalRun(
    call,
    Date.now() - MCP_ACTION_APPROVAL_TTL_SECONDS * 1000,
  );
  if (!run || run.consumedAt === null) return undefined;
  return {
    at: run.consumedAt,
    status: run.runStatus === "completed" ? "completed" : "unknown",
  };
}

/**
 * A grant whose run cannot be recorded stays `running`, which later reads as
 * an unknown outcome: the conservative answer for a retry.
 */
async function settleApprovedRun(
  nonce: string,
  status: "completed" | "failed" | "unknown",
): Promise<void> {
  try {
    await recordMcpApprovalRun(nonce, status);
  } catch (error) {
    console.error("[mcp] Could not record an approved call's outcome", error);
  }
}

function approvalDenied(message: string): McpApprovalRefusal {
  return { status: "approval-denied", message };
}
