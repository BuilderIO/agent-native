import { randomUUID } from "node:crypto";

import { isAgentConnectionRequiredError } from "@agent-native/core/action";
import { createProviderApiRuntime } from "@agent-native/core/provider-api";
import {
  getCredentialContext,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  deleteWorkspaceConnection,
  listWorkspaceConnectionGrants,
  listWorkspaceConnections,
  listWorkspaceConnectionsForApp,
  revokeWorkspaceConnectionGrant,
  type WorkspaceConnectionForApp,
  upsertWorkspaceConnectionGrant,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import {
  GOOGLE_CONTACTS_SCOPE,
  GOOGLE_CONTACTS_SCOPES,
  GOOGLE_OTHER_CONTACTS_SCOPE,
} from "../../shared/contact-profile.js";
import {
  acquireGmailBudget,
  drainGmailBudget,
  gmailQuotaUnits,
  type GmailBudgetLane,
} from "./gmail-budget.js";
import {
  gmailCallOutcome,
  gmailEndpointLabel,
  recordGmailCall,
} from "./gmail-call-census.js";
import { classifyGmailCall } from "./gmail-call-source.js";
import {
  gmailBreakerRemainingMs,
  recordGmailQuotaExceeded,
} from "./gmail-rate-state.js";
import { gmailThreadConcurrencyKey } from "./gmail-thread-concurrency.js";
import {
  applyGmailReconnectMarker,
  markGmailReconnectRequired,
  readGmailReconnectRequired,
} from "./mail-gmail-reconnect.js";
import { notePausedState } from "./mail-paused-state.js";

export { GOOGLE_CONTACTS_SCOPE, GOOGLE_OTHER_CONTACTS_SCOPE };

const APP_ID = "mail-2";
export const GMAIL_ATTACHMENT_RESPONSE_BYTES = 36 * 1024 * 1024;
const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_MODIFY_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
const GMAIL_FULL_SCOPE = "https://mail.google.com/";
const OPTIONAL_GMAIL_SCOPES: readonly string[] = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.labels",
  "https://www.googleapis.com/auth/gmail.settings.basic",
];
// Contacts scopes are an opt-in addition to either Gmail grant; they never
// substitute for the Gmail scope itself.
const OPTIONAL_CONTACTS_SCOPES: readonly string[] = GOOGLE_CONTACTS_SCOPES;
// The identity scopes only carry the account's own name and picture. Gmail
// accounts connected before the profile scope was requested do not have it and
// Gmail accounts connected after do, so it is optional on both sides of the
// grant check: neither kind of connection is asked to re-consent for it.
const OPTIONAL_IDENTITY_SCOPES: readonly string[] = [
  "profile",
  "https://www.googleapis.com/auth/userinfo.profile",
];

export type GmailReadErrorCode =
  | "unsubscribe_unavailable"
  | "unsubscribe_url_blocked"
  | "unsubscribe_failed"
  | "invalid_sender"
  | "invalid_domain"
  | "gmail_domain_policy_blocked"
  | "gmail_connection_required"
  | "gmail_reconnect_required"
  | "gmail_rate_limited"
  | "gmail_background_deferred"
  | "gmail_provider_unavailable"
  | "gmail_network_error"
  | "gmail_response_truncated"
  | "gmail_response_too_large"
  | "gmail_invalid_response"
  | "gmail_resource_not_found"
  | "gmail_request_rejected"
  | "gmail_message_too_large"
  | "gmail_connection_unavailable"
  | "gmail_connection_changed"
  | "gmail_connection_lookup_failed"
  | "gmail_connection_owner_required"
  | "gmail_message_body_unavailable"
  | "gmail_cache_unavailable"
  | "gmail_invalid_cursor"
  /** Gmail itself refused (429/5xx) and reads are serving the store while they retry. */
  | "gmail_paused"
  | "gmail_label_resolution_failed"
  | "gmail_write_scope_required"
  | "gmail_outbox_unsupported"
  | "gmail_outbox_idempotency_conflict"
  | "gmail_outbox_payload_expired"
  | "gmail_outbox_unavailable"
  | "auto_archive_rule_changed"
  | "auto_archive_thread_changed"
  | "gmail_draft_attachment_unsupported"
  | "gmail_draft_conflict"
  | "gmail_draft_threading_unavailable"
  | "gmail_sender_unavailable"
  | "gmail_send_attachment_blocked"
  | "gmail_send_message_too_large"
  | "gmail_send_quota_exceeded"
  | "gmail_send_mailbox_full"
  | "gmail_send_policy_blocked"
  | "gmail_archive_not_applied"
  | "gmail_archive_confirmation_unavailable"
  | "gmail_unread_not_applied"
  | "gmail_inbox_restore_not_applied";

/** Who refused: Gmail itself, or core's shared provider quota cooldown after a Gmail 429. */
export type GmailRefusalSource = "provider" | "core_cooldown";

export function gmailRefusalMessage(_source?: GmailRefusalSource): string {
  return "Gmail asked us to slow down. Try again shortly.";
}

export class GmailReadError extends Error {
  constructor(
    message: string,
    readonly errorCode: GmailReadErrorCode,
    readonly statusCode: number,
    readonly retryAfterMs?: number,
    /** Always false: Mail no longer keeps its own read allowance. Kept for the positional signature. */
    readonly budgetExhausted = false,
    readonly refusalSource?: GmailRefusalSource,
  ) {
    super(message);
    this.name = "GmailReadError";
  }

  get retryAfter(): number | undefined {
    return this.retryAfterMs === undefined
      ? undefined
      : Math.ceil(this.retryAfterMs / 1000);
  }

  get details():
    | { retryAfterSeconds?: number; source?: GmailRefusalSource }
    | undefined {
    if (this.retryAfterMs === undefined && this.refusalSource === undefined)
      return undefined;
    return {
      ...(this.retryAfterMs === undefined
        ? {}
        : { retryAfterSeconds: Math.ceil(this.retryAfterMs / 1000) }),
      ...(this.refusalSource ? { source: this.refusalSource } : {}),
    };
  }
}

export class GmailSendRejection extends GmailReadError {
  readonly confirmedSendRejection = true;
}

function sendRejection(
  status: number,
  body: unknown,
): GmailSendRejection | undefined {
  if (status < 400 || status >= 500 || !body || typeof body !== "object")
    return;
  const parsed = z
    .object({
      error: z.object({
        message: z.string().optional(),
        errors: z
          .array(
            z.object({
              reason: z.string().optional(),
              message: z.string().optional(),
            }),
          )
          .optional(),
      }),
    })
    .safeParse(body);
  if (!parsed.success) return;
  const { message, errors = [] } = parsed.data.error;
  const reasons = new Set(
    errors.map(({ reason }) => reason?.replace(/[_-]/g, "").toLowerCase()),
  );
  const details = [message, ...errors.map((entry) => entry.message)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  let code: GmailReadErrorCode | undefined;
  if (
    reasons.has("attachmentblocked") ||
    /attachment.*(?:blocked|not allowed)|(?:blocked|not allowed).*attachment/.test(
      details,
    )
  )
    code = "gmail_send_attachment_blocked";
  else if (
    status === 413 ||
    reasons.has("messagetoolarge") ||
    /message.*(?:too large|exceeds.*size)/.test(details)
  )
    code = "gmail_send_message_too_large";
  else if (
    reasons.has("mailboxfull") ||
    /mailbox.*(?:full|storage.*exceeded)/.test(details)
  )
    code = "gmail_send_mailbox_full";
  else if (
    reasons.has("dlpblocked") ||
    reasons.has("policyblocked") ||
    /(?:data loss prevention|dlp).*block|block.*(?:data loss prevention|dlp)/.test(
      details,
    )
  )
    code = "gmail_send_policy_blocked";
  else if (
    status === 429 ||
    reasons.has("quotaexceeded") ||
    reasons.has("dailylimitexceeded") ||
    reasons.has("userratelimitexceeded") ||
    reasons.has("ratelimitexceeded")
  )
    code = "gmail_send_quota_exceeded";
  return code
    ? new GmailSendRejection("Gmail rejected the send request.", code, status)
    : undefined;
}

export const GmailConnectionSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().email(),
  ownerEmail: z.string().email().optional(),
});

export type GmailConnection = z.infer<typeof GmailConnectionSchema>;
export type Mail2GmailConnection = WorkspaceConnectionForApp & {
  reconnectByHintOnly?: boolean;
  adoptable?: boolean;
};

const runtime = createProviderApiRuntime({
  appId: APP_ID,
  unsafeRequestPolicy: "single-attempt",
  maxResponseBytes: GMAIL_ATTACHMENT_RESPONSE_BYTES,
  providerIds: ["gmail"],
  getCredentialContext,
});

const ProviderEnvelopeSchema = z
  .object({
    response: z
      .object({
        ok: z.boolean(),
        status: z.number().int().min(100).max(599),
        truncated: z.boolean(),
        quota: z.object({ exhausted: z.boolean() }).passthrough().optional(),
        json: z.unknown().optional(),
        text: z.string().optional(),
      })
      .passthrough(),
  })
  .passthrough();

export function invalidGmailResponse(): GmailReadError {
  return new GmailReadError(
    "Gmail returned an invalid response.",
    "gmail_invalid_response",
    502,
  );
}

export function invalidGmailPayload<T>(
  schema: z.ZodType<T>,
  value: unknown,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw invalidGmailResponse();
  return parsed.data;
}

function connectionRequiredError(error: unknown): GmailReadError | undefined {
  if (!isAgentConnectionRequiredError(error)) return undefined;

  console.warn("[mail-2] Gmail connection authorization required", {
    reason: error.reason,
  });

  switch (error.reason) {
    case "reauthorize":
      return new GmailReadError(
        "Reconnect the Gmail account to continue.",
        "gmail_reconnect_required",
        403,
      );
    case "admin_required":
      return new GmailReadError(
        "A workspace admin must grant Gmail access to this app.",
        "gmail_connection_required",
        403,
      );
    case "connect":
    case "grant":
      return new GmailReadError(
        "Connect a Gmail account and grant access to this app.",
        "gmail_connection_required",
        403,
      );
  }
}

function isTransportFailure(error: unknown): boolean {
  const visited = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !visited.has(current)) {
    visited.add(current);
    const details = current as { cause?: unknown; name?: unknown };
    if (
      details.name === "AbortError" ||
      details.name === "TimeoutError" ||
      details.name === "TypeError"
    ) {
      return true;
    }
    current = details.cause;
  }
  return false;
}

function providerFailure(
  status: number,
  body: unknown,
  text?: string,
  retryAfterMs?: number,
  source: "provider" | "core_cooldown" = "provider",
): GmailReadError {
  if (status === 403 && isGmailDomainPolicyBody(body)) {
    console.warn("[mail-2] Gmail provider request rejected", {
      status,
      reason: "domainPolicy",
    });
    return new GmailReadError(
      "Your workspace policy blocks Mail access. An administrator must allow access before Mail can load.",
      "gmail_domain_policy_blocked",
      403,
    );
  }
  if (
    status === 500 &&
    (text ?? JSON.stringify(body) ?? "").includes("responseTooLarge")
  ) {
    return new GmailReadError(
      "Gmail returned a response that is too large.",
      "gmail_response_too_large",
      502,
    );
  }
  if (status === 429 || (status === 403 && isGmailRateLimitBody(body))) {
    return new GmailReadError(
      "Gmail is temporarily rate limited. Try again shortly.",
      "gmail_rate_limited",
      429,
      retryAfterMs,
      false,
      source,
    );
  }
  // A disabled Google API is not an account problem; reconnecting can't fix it.
  if (
    status === 403 &&
    /accessNotConfigured|SERVICE_DISABLED/.test(
      text ?? JSON.stringify(body) ?? "",
    )
  ) {
    return new GmailReadError(
      "Gmail is temporarily unavailable. Try again shortly.",
      "gmail_provider_unavailable",
      502,
    );
  }
  if (status === 401 || status === 403) {
    console.warn("[mail-2] Gmail provider request rejected", {
      status,
      reason: gmailProviderDiagnosticReason(body),
    });
    return new GmailReadError(
      "Gmail access has expired or was denied. Reconnect the account and try again.",
      "gmail_reconnect_required",
      403,
    );
  }
  if (status >= 500) {
    return new GmailReadError(
      "Gmail is temporarily unavailable. Try again shortly.",
      "gmail_provider_unavailable",
      status === 500 ? 502 : status,
    );
  }
  if (status === 404) {
    return new GmailReadError(
      "The requested Gmail resource was not found.",
      "gmail_resource_not_found",
      404,
    );
  }
  return new GmailReadError(
    "Gmail rejected the request.",
    "gmail_request_rejected",
    status,
  );
}

function gmailProviderDiagnosticReason(body: unknown): string {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "unknown";
  }

  const error = (body as Record<string, unknown>).error;
  if (!error || typeof error !== "object" || Array.isArray(error)) {
    return "unknown";
  }

  const errors = (error as Record<string, unknown>).errors;
  if (!Array.isArray(errors)) return "unknown";

  const reason = errors.find((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return false;
    }
    const value = (entry as Record<string, unknown>).reason;
    return typeof value === "string";
  }) as Record<string, unknown> | undefined;
  if (!reason || typeof reason.reason !== "string") return "unknown";

  switch (reason.reason) {
    case "accessNotConfigured":
    case "domainPolicy":
    case "insufficientPermissions":
    case "userRateLimitExceeded":
    case "rateLimitExceeded":
    case "quotaExceeded":
    case "serviceDisabled":
    case "failedPrecondition":
      return reason.reason;
    default:
      return "other";
  }
}

function isGmailDomainPolicyBody(value: unknown): boolean {
  const parsed = z
    .object({ error: z.object({ errors: z.array(z.unknown()) }) })
    .safeParse(value);
  return (
    parsed.success &&
    parsed.data.error.errors.some(
      (entry) =>
        z.object({ reason: z.literal("domainPolicy") }).safeParse(entry)
          .success,
    )
  );
}

function isGmailRateLimitBody(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const topLevel = value as Record<string, unknown>;
  const error = topLevel.error;
  if (!error || typeof error !== "object" || Array.isArray(error)) {
    return false;
  }
  const errorBody = error as Record<string, unknown>;
  const reasons = new Set([
    "dailylimitexceeded",
    "quota_exceeded",
    "quotaexceeded",
    "ratelimitexceeded",
    "resource_exhausted",
    "userratelimitexceeded",
  ]);
  const status =
    typeof errorBody.status === "string" ? errorBody.status.toLowerCase() : "";
  if (reasons.has(status)) return true;
  const errors = errorBody.errors;
  return (
    Array.isArray(errors) &&
    errors.some(
      (item) =>
        !!item &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        typeof (item as Record<string, unknown>).reason === "string" &&
        reasons.has(
          ((item as Record<string, unknown>).reason as string).toLowerCase(),
        ),
    )
  );
}

function hasGmailScopes(
  scopes: readonly string[] | undefined,
  access: "read" | "write",
): boolean {
  const normalized = new Set(
    scopes
      ?.map((scope) =>
        scope === "https://www.googleapis.com/auth/userinfo.email"
          ? "email"
          : scope,
      )
      .filter(
        (scope) =>
          !OPTIONAL_CONTACTS_SCOPES.includes(scope) &&
          !OPTIONAL_IDENTITY_SCOPES.includes(scope) &&
          !OPTIONAL_GMAIL_SCOPES.includes(scope),
      ),
  );
  const writes =
    normalized.has(GMAIL_MODIFY_SCOPE) || normalized.has(GMAIL_FULL_SCOPE);
  const reads = writes || normalized.has(GMAIL_READONLY_SCOPE);
  const allowed = new Set([
    "openid",
    "email",
    GMAIL_READONLY_SCOPE,
    GMAIL_MODIFY_SCOPE,
    GMAIL_FULL_SCOPE,
  ]);
  return (
    normalized.has("openid") &&
    normalized.has("email") &&
    [...normalized].every((scope) => allowed.has(scope)) &&
    (access === "write" ? writes : reads)
  );
}

export function hasMail2GmailReadGrant(
  connection: Mail2GmailConnection,
): boolean {
  const grant = connection.explicitGrant;
  const accountId = connection.accountId;
  if (
    !grant ||
    connection.appAccess?.available !== true ||
    connection.appAccess.appId !== APP_ID ||
    connection.provider !== "gmail" ||
    grant.connectionId !== connection.id ||
    grant.appId !== APP_ID ||
    grant.provider !== "gmail" ||
    !hasGmailScopes(grant.scopes, "read") ||
    !hasGmailScopes(connection.scopes, "read") ||
    connection.config.credentialMode !== "oauth" ||
    grant.config.credentialMode !== "oauth" ||
    !accountId?.trim() ||
    !grant.grantedByEmail.trim()
  ) {
    return false;
  }
  return true;
}

export function hasMail2GmailWriteGrant(
  connection: Mail2GmailConnection,
): boolean {
  const grant = connection.explicitGrant;
  return (
    hasMail2GmailReadGrant(connection) &&
    !!grant &&
    hasGmailScopes(grant.scopes, "write") &&
    hasGmailScopes(connection.scopes, "write")
  );
}

export function isAdoptableGmailConnection(
  connection: Mail2GmailConnection,
  callerEmail: string,
): boolean {
  return (
    connection.provider === "gmail" &&
    connection.status === "connected" &&
    !connection.explicitGrant &&
    Array.isArray(connection.allowedUsers) &&
    connection.appAccess.available &&
    connection.appAccess.appId === APP_ID &&
    connection.config.credentialMode === "oauth" &&
    !!connection.accountId?.trim() &&
    hasGmailScopes(connection.scopes, "read") &&
    connection.allowedUsers.some(
      (user) => user.trim().toLowerCase() === callerEmail,
    )
  );
}

function liveConnections(
  connections: Mail2GmailConnection[],
): Mail2GmailConnection[] {
  const connected = connections.filter(
    (connection) => connection.status === "connected",
  );
  const stamp = (connection: Mail2GmailConnection) =>
    Date.parse(connection.updatedAt) || 0;
  const newest = Math.max(...connected.map(stamp));
  const latest = connected.filter((connection) => stamp(connection) === newest);
  return latest.length === 1 ? latest : connections;
}

function selectMail2GmailConnections(
  connections: WorkspaceConnectionForApp[],
  callerEmail: string,
): Mail2GmailConnection[] {
  const groups = new Map<string, Mail2GmailConnection[]>();
  for (const connection of connections) {
    const mailConnection = connection as Mail2GmailConnection;
    const key = connection.accountId?.trim().toLowerCase();
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(mailConnection);
    groups.set(key, group);
  }

  const selected: Mail2GmailConnection[] = [];
  for (const group of groups.values()) {
    // App access and the exact Mail grant define eligibility. Personal
    // OAuth connections need no app audience; unrelated reconnect hints do
    // not make an authorized mailbox ambiguous.
    const mail2Connections = group.filter(
      (connection) =>
        hasMail2GmailReadGrant(connection) &&
        connection.explicitGrant?.grantedByEmail.trim().toLowerCase() ===
          callerEmail,
    );
    if (mail2Connections.length) {
      selected.push(...liveConnections(mail2Connections));
      continue;
    }

    const adoptable = group.find((connection) =>
      isAdoptableGmailConnection(connection, callerEmail),
    );
    const reconnectCandidate =
      adoptable ??
      group.find((connection) => Array.isArray(connection.allowedApps)) ??
      group[0];
    if (!reconnectCandidate) continue;
    selected.push({
      ...reconnectCandidate,
      status: "needs_reauth",
      reconnectByHintOnly: true,
      ...(adoptable ? { adoptable: true } : {}),
    });
  }

  return selected;
}

/**
 * A sanitized cause for a failed Gmail connection lookup. The catch below used
 * to throw a generic 503 with the underlying error discarded, so an operator
 * only ever saw "could not check the connection" and read it as an account
 * problem. The cause carries the error's name and its code or status only:
 * never its message, an address or a token.
 */
export function gmailFailureCause(error: unknown, stage?: string): string {
  const safeToken = (value: unknown): string | undefined => {
    if (typeof value === "number" && Number.isFinite(value))
      return String(value);
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    // An identifier-shaped value only. Anything with whitespace, an address or
    // a message sentence is dropped rather than logged.
    return /^[A-Za-z0-9_.:-]{1,40}$/.test(trimmed) ? trimmed : undefined;
  };
  if (!error || typeof error !== "object") {
    return error === undefined ? "unknown" : typeof error;
  }
  const record = error as {
    name?: unknown;
    code?: unknown;
    errorCode?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  const name = safeToken(record.name) ?? "Error";
  const parts = [name];
  // A typed failure carries its identifier as code or errorCode; read both so a
  // wrapped GmailReadError still names its reason on the outer job's line.
  const code = safeToken(record.code) ?? safeToken(record.errorCode);
  if (code) parts.push(`code=${code}`);
  const status = safeToken(record.status) ?? safeToken(record.statusCode);
  if (status) parts.push(`status=${status}`);
  // The stage is a fixed, caller-supplied tag: it tells a guard or scope throw
  // apart from a provider failure without carrying any error text.
  const stageTag = safeToken(stage);
  if (stageTag) parts.push(`stage=${stageTag}`);
  return parts.join(" ");
}

export async function listMail2GmailConnections(
  explicitOwnerEmail?: string,
): Promise<Mail2GmailConnection[]> {
  try {
    // A workspace connection with an empty audience list is visible to every
    // member of the organization (that is the framework's org-wide rule), so a
    // member could see and select another member's mailbox here. Mail is
    // personal data: only ever resolve the caller's own connection, or one they
    // were explicitly granted. Never another member's.
    // An explicit owner (the read/write helpers already know the caller) wins
    // over the ambient request context. With neither, fail closed.
    const callerEmail = (
      explicitOwnerEmail ?? getCredentialContext()?.userEmail
    )
      ?.trim()
      .toLowerCase();
    // No caller (cron, A2A, an agent tool run, a missing context) is not a
    // reason to show every member's mailbox, and it is not a reason to report
    // "no account" either: a quiet no-op auto-archive is a failure that looks
    // like success. Fail with a typed error instead.
    if (!callerEmail) {
      throw new GmailReadError(
        "The Gmail connection lookup needs an explicit account owner.",
        "gmail_connection_owner_required",
        500,
      );
    }
    // The framework store's scope guard throws a plain Error when neither an
    // explicit owner nor a request user reaches it. A scheduled job (watch
    // renewal, auto-archive, agent tool run) has no request user, so it must
    // pass the owner the caller already knows or the read never runs. With a
    // request present, keep the ambient org scope exactly as it is.
    const storeOwnerEmail = getRequestUserEmail()?.trim()
      ? undefined
      : callerEmail;
    const [connections, storedConnections] = await Promise.all([
      listWorkspaceConnectionsForApp({
        appId: APP_ID,
        provider: "gmail",
        ...(storeOwnerEmail ? { ownerEmail: storeOwnerEmail } : {}),
      }),
      listWorkspaceConnections({
        provider: "gmail",
        ...(storeOwnerEmail ? { ownerEmail: storeOwnerEmail } : {}),
      }),
    ]);
    const storedStatusById = new Map(
      storedConnections.map(({ id, status }) => [id, status]),
    );
    const ownedConnections = connections.filter(
      (connection) =>
        (connection.ownerEmail ?? "").trim().toLowerCase() === callerEmail ||
        (connection.explicitGrant?.grantedByEmail ?? "")
          .trim()
          .toLowerCase() === callerEmail ||
        (connection.allowedUsers ?? []).some(
          (allowedUser) => allowedUser.trim().toLowerCase() === callerEmail,
        ),
    );
    // A mailbox whose grant failed (a 401/403 from the provider) is reported
    // `needs_reauth` until a reconnect rewrites the connection, so the read
    // path short-circuits instead of re-calling Gmail on every poll.
    const reconnectByAccount = await readGmailReconnectRequired(callerEmail);
    return selectMail2GmailConnections(
      ownedConnections.map((connection) => {
        const status = storedStatusById.get(connection.id);
        const base = status
          ? { ...connection, status, ownerEmail: callerEmail }
          : { ...connection, ownerEmail: callerEmail };
        return applyGmailReconnectMarker(
          base,
          reconnectByAccount.get((base.accountId ?? "").trim().toLowerCase()),
        );
      }),
      callerEmail,
    );
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    const connectionError = connectionRequiredError(error);
    if (connectionError) throw connectionError;
    // A store/DB read failure is not a reconnect request. Log the cause class
    // so the operator can tell the two apart, then keep the typed 503 for the
    // UI: no reconnect state is produced from this path.
    console.warn(
      `[mail-2] Gmail connection store unavailable: ${gmailFailureCause(error, "connection-store")}`,
    );
    throw new GmailReadError(
      "Mail's connection store is unavailable. Try again shortly.",
      "gmail_connection_lookup_failed",
      503,
    );
  }
}

export async function adoptMail2GmailConnections(
  ownerEmail: string,
): Promise<string[]> {
  const adoptable = (await listMail2GmailConnections(ownerEmail)).filter(
    (connection) => connection.adoptable === true,
  );
  for (const connection of adoptable) {
    await upsertWorkspaceConnectionGrant({
      connectionId: connection.id,
      appId: APP_ID,
      provider: "gmail",
      scopes: connection.scopes,
      config: { credentialMode: "oauth" },
    });
  }
  return adoptable.map((connection) => connection.accountId ?? "");
}

/**
 * Disconnect a mailbox from Mail. The connection is personal to the caller, so
 * Mail's own connect flow is the only consumer; a connection another app still
 * holds a grant on only loses Mail's access. Deleting matters for a user-scoped
 * connection: revoking the grant alone leaves it adoptable and Mail would list
 * the mailbox again as "needs reconnecting".
 */
export async function disconnectMail2GmailAccount(
  ownerEmail: string,
  accountEmail: string,
): Promise<boolean> {
  const callerEmail = ownerEmail.trim().toLowerCase();
  const mailbox = accountEmail.trim().toLowerCase();
  if (!callerEmail || !mailbox) return false;
  const connections = (
    await listWorkspaceConnectionsForApp({
      appId: APP_ID,
      provider: "gmail",
      ownerEmail: callerEmail,
    })
  ).filter(
    (connection) =>
      connection.ownerEmail.trim().toLowerCase() === callerEmail &&
      (connection.accountId ?? "").trim().toLowerCase() === mailbox,
  );
  if (!connections.length) return false;
  for (const connection of connections) {
    const grants = await listWorkspaceConnectionGrants({
      connectionId: connection.id,
    });
    const otherApps = grants.some((grant) => grant.appId !== APP_ID);
    if (otherApps) {
      await revokeWorkspaceConnectionGrant(connection.id, APP_ID);
      continue;
    }
    await deleteWorkspaceConnection(connection.id);
  }
  return true;
}

export function parseGmailConnection(value: unknown): GmailConnection {
  const parsed = GmailConnectionSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new GmailReadError(
    "The Gmail connection is unavailable. Reconnect the account and try again.",
    "gmail_connection_unavailable",
    403,
  );
}

export async function requireMail2GmailWriteConnection(
  ownerEmail: string,
  accountEmail: string,
): Promise<GmailConnection> {
  const normalizedOwnerEmail = ownerEmail.trim().toLowerCase();
  const normalizedAccountEmail = accountEmail.trim().toLowerCase();
  const connections = await listMail2GmailConnections(ownerEmail);
  const matching = connections.filter(
    (connection) =>
      connection.accountId?.trim().toLowerCase() === normalizedAccountEmail,
  );
  if (matching.length !== 1 || matching[0]?.status !== "connected") {
    throw new GmailReadError(
      "The selected Gmail connection is not available to this app.",
      "gmail_connection_unavailable",
      403,
    );
  }
  if (
    matching[0]?.explicitGrant?.grantedByEmail.trim().toLowerCase() !==
    normalizedOwnerEmail
  ) {
    throw new GmailReadError(
      "The selected Gmail connection is not available to this member.",
      "gmail_connection_unavailable",
      403,
    );
  }
  if (!hasMail2GmailWriteGrant(matching[0])) {
    throw new GmailReadError(
      "Reconnect Gmail and grant Mail permission to update your mailbox.",
      "gmail_write_scope_required",
      403,
    );
  }
  return parseGmailConnection(matching[0]);
}

async function matchMail2GmailReadConnection(
  ownerEmail: string,
  accountEmail: string,
): Promise<Mail2GmailConnection> {
  const normalizedOwnerEmail = ownerEmail.trim().toLowerCase();
  const normalizedAccountEmail = accountEmail.trim().toLowerCase();
  const connections = await listMail2GmailConnections(ownerEmail);
  const matching = connections.filter(
    (connection) =>
      connection.accountId?.trim().toLowerCase() === normalizedAccountEmail,
  );
  if (
    matching.length !== 1 ||
    matching[0]?.status !== "connected" ||
    !hasMail2GmailReadGrant(matching[0]) ||
    matching[0]?.explicitGrant?.grantedByEmail.trim().toLowerCase() !==
      normalizedOwnerEmail
  ) {
    throw new GmailReadError(
      "The selected Gmail connection is not available to this member.",
      "gmail_connection_unavailable",
      403,
    );
  }
  return matching[0];
}

export async function requireMail2GmailReadConnection(
  ownerEmail: string,
  accountEmail: string,
): Promise<GmailConnection> {
  return parseGmailConnection(
    await matchMail2GmailReadConnection(ownerEmail, accountEmail),
  );
}

export async function requireMail2GmailReadAccess(
  ownerEmail: string,
  accountEmail: string,
): Promise<{ connection: GmailConnection; grantId: string }> {
  const matched = await matchMail2GmailReadConnection(ownerEmail, accountEmail);
  const grantId = matched.explicitGrant?.id;
  if (!grantId)
    throw new GmailReadError(
      "The selected Gmail grant is unavailable.",
      "gmail_connection_unavailable",
      403,
    );
  return { connection: parseGmailConnection(matched), grantId };
}

export type Mail2ContactsAccess = {
  connection: GmailConnection;
  contacts: boolean;
  otherContacts: boolean;
  /** Google's last consent left out a Contacts scope Mail asked for. */
  partial: boolean;
};

/** Which Google Contacts scopes the app grant and the connection both hold. */
export async function requireMail2ContactsAccess(
  ownerEmail: string,
  accountEmail: string,
): Promise<Mail2ContactsAccess> {
  const matched = await matchMail2GmailReadConnection(ownerEmail, accountEmail);
  const granted = (scope: string) =>
    !!matched.explicitGrant?.scopes?.includes(scope) &&
    !!matched.scopes?.includes(scope);
  const missingScopes = matched.config.missingScopes;
  return {
    connection: parseGmailConnection(matched),
    contacts: granted(GOOGLE_CONTACTS_SCOPE),
    otherContacts: granted(GOOGLE_OTHER_CONTACTS_SCOPE),
    partial:
      Array.isArray(missingScopes) &&
      OPTIONAL_CONTACTS_SCOPES.some((scope) => missingScopes.includes(scope)),
  };
}

function providerRetryAfterMs(
  response: Record<string, unknown>,
): number | undefined {
  const quota = z
    .object({ retryAfterMs: z.number().finite().positive() })
    .safeParse(response.quota);
  const headers = z.record(z.string(), z.unknown()).safeParse(response.headers);
  const header = headers.success
    ? Object.entries(headers.data).find(
        ([name]) => name.toLowerCase() === "retry-after",
      )?.[1]
    : undefined;
  const seconds =
    typeof header === "string" && header.trim() !== "" ? Number(header) : NaN;
  const headerDelay = Number.isFinite(seconds)
    ? seconds * 1000
    : typeof header === "string"
      ? Date.parse(header) - Date.now()
      : NaN;
  const delays = [
    quota.success ? quota.data.retryAfterMs : NaN,
    headerDelay,
  ].filter(
    (delay) =>
      Number.isFinite(delay) && delay > 0 && delay <= Number.MAX_SAFE_INTEGER,
  );
  return delays.length ? Math.max(...delays) : undefined;
}

/**
 * Records a revoked/insufficient Gmail grant so the next read short-circuits
 * instead of re-calling the provider. Only possible inside a request that knows
 * the owner; a caller-less path (cron) keeps the status quo.
 */
async function markReconnectRequired(
  connection: GmailConnection,
): Promise<void> {
  const ownerEmail = getCredentialContext()?.userEmail;
  if (!ownerEmail || !connection.accountId) return;
  await markGmailReconnectRequired(ownerEmail, connection.accountId);
}

/** Per-call retry shape: 5 attempts, delay min(32 s, 2^(n-1) s + random() * 1 s). */
export const GMAIL_RETRY_MAX_ATTEMPTS = 5;
export const GMAIL_RETRY_CAP_MS = 32_000;
export const GMAIL_RETRY_INTERVAL_MS = 1_000;
export const GMAIL_RETRY_BUDGET_MS = 8_000;

const gmailRetryTimers = {
  sleep: (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms)),
  random: (): number => Math.random(),
};

/** Test seam: replaces the retry sleep and jitter source; call with no argument to restore. */
export function setGmailRetryTimersForTest(
  timers: Partial<typeof gmailRetryTimers> = {},
): void {
  gmailRetryTimers.sleep =
    timers.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  gmailRetryTimers.random = timers.random ?? (() => Math.random());
}

/** `failures` counts refusals so far (1 after the first). A Retry-After from Gmail wins, uncapped. */
export function gmailRetryDelayMs(
  failures: number,
  retryAfterMs: number | undefined,
  random: () => number = gmailRetryTimers.random,
): number {
  if (retryAfterMs) return retryAfterMs;
  return Math.min(
    GMAIL_RETRY_CAP_MS,
    2 ** (failures - 1) * GMAIL_RETRY_INTERVAL_MS +
      random() * GMAIL_RETRY_INTERVAL_MS,
  );
}

/** A first 401 from Gmail; the caller retries once before marking reconnect. */
class GmailUnauthorizedOnce extends Error {
  constructor(readonly failure: GmailReadError) {
    super(failure.message);
  }
}

function retryableStatus(error: unknown): number | undefined {
  if (error instanceof GmailSendRejection) return undefined;
  if (error instanceof GmailReadError) {
    if (error.errorCode === "gmail_rate_limited")
      return error.refusalSource === "core_cooldown" ? undefined : 429;
    if (error.errorCode === "gmail_provider_unavailable") return 503;
    if (error.errorCode === "gmail_network_error") return 503;
    return undefined;
  }
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return status === 429 || status === 503 ? status : undefined;
}

function assertGmailBackgroundReady(key: string, foreground: boolean) {
  if (foreground) return;
  const remaining = gmailBreakerRemainingMs(key);
  if (remaining !== undefined)
    throw new GmailReadError(
      "Gmail is temporarily rate limited. Try again shortly.",
      "gmail_rate_limited",
      429,
      remaining,
      false,
      "core_cooldown",
    );
}

/**
 * Background callers (sync, workers) make one attempt and back off themselves;
 * a foreground call retries. A mutation is retried only when Gmail refused it
 * for rate (429), never after a 5xx or a dropped connection, which may have
 * applied it.
 */
async function requestGmailJsonUnrecorded(
  connection: GmailConnection,
  path: string,
  query: Record<string, unknown>,
  maxBytes = 32 * 1024,
  request: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
  } = {},
): Promise<unknown> {
  const method = request.method ?? "GET";
  const { label } = classifyGmailCall(path, method);
  const foreground =
    label !== "background" &&
    !label.startsWith("worker:") &&
    !label.startsWith("prefetch:");
  let slept = 0;
  let unauthorizedRetried = false;
  const rateKey = gmailThreadConcurrencyKey(connection);
  assertGmailBackgroundReady(rateKey, foreground);
  const units = gmailQuotaUnits(gmailEndpointLabel(path, method));
  for (let failures = 1; ; failures++) {
    try {
      await acquireGmailBudget(
        rateKey,
        units,
        foreground ? "foreground" : "bulk",
      );
      assertGmailBackgroundReady(rateKey, foreground);
      return await requestGmailJsonAttempt(
        connection,
        path,
        query,
        maxBytes,
        request,
        { markOnUnauthorized: unauthorizedRetried },
      );
    } catch (error) {
      // A 401 is answered with one immediate attempt on a re-resolved token, for
      // every caller and method (Gmail applied nothing). Only a second 401
      // marks the mailbox for reconnect.
      if (error instanceof GmailUnauthorizedOnce && !unauthorizedRetried) {
        unauthorizedRetried = true;
        failures--;
        continue;
      }
      const status = retryableStatus(error);
      if (status === 429) {
        drainGmailBudget(rateKey);
        recordGmailQuotaExceeded(
          rateKey,
          error instanceof GmailReadError ? error.retryAfterMs : undefined,
        );
      }
      if (
        !foreground ||
        status === undefined ||
        (method !== "GET" && status !== 429) ||
        failures >= GMAIL_RETRY_MAX_ATTEMPTS
      )
        throw error;
      const delay = gmailRetryDelayMs(
        failures,
        error instanceof GmailReadError ? error.retryAfterMs : undefined,
      );
      if (slept + delay > GMAIL_RETRY_BUDGET_MS) throw error;
      slept += delay;
      await gmailRetryTimers.sleep(delay);
    }
  }
}

async function requestGmailJsonAttempt(
  connection: GmailConnection,
  path: string,
  query: Record<string, unknown>,
  maxBytes: number,
  request: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
  },
  options: { markOnUnauthorized: boolean } = { markOnUnauthorized: true },
): Promise<unknown> {
  const method = request.method ?? "GET";
  let result: unknown;
  try {
    result = await runtime.executeRequest({
      provider: "gmail",
      method,
      path,
      query,
      ...(request.body === undefined ? {} : { body: request.body }),
      connectionId: connection.id,
      accountId: connection.accountId,
      maxBytes,
    });
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    if (
      error &&
      typeof error === "object" &&
      "statusCode" in error &&
      (error.statusCode === 429 || error.statusCode === 503)
    )
      throw error;

    const connectionError = connectionRequiredError(error);
    if (connectionError) throw connectionError;
    if (isTransportFailure(error)) {
      throw new GmailReadError(
        "Could not reach Gmail. Check your connection and try again.",
        "gmail_network_error",
        502,
      );
    }
    throw new GmailReadError(
      "Gmail is temporarily unavailable. Try again shortly.",
      "gmail_provider_unavailable",
      502,
    );
  }
  const envelope = ProviderEnvelopeSchema.safeParse(result);
  if (!envelope.success) throw invalidGmailResponse();
  const response = envelope.data.response;
  if (!response.ok || response.status < 200 || response.status >= 300) {
    if (response.status < 400) throw invalidGmailResponse();
    if (response.status === 403 && isGmailDomainPolicyBody(response.json))
      throw providerFailure(response.status, response.json, response.text);
    if (
      path === "/users/me/messages/send" &&
      request.method === "POST" &&
      !response.truncated
    ) {
      const rejection = sendRejection(response.status, response.json);
      if (rejection) throw rejection;
    }
    const failure = providerFailure(
      response.status,
      response.json,
      response.text,
      providerRetryAfterMs(response),
      response.quota?.exhausted ? "core_cooldown" : "provider",
    );
    if (failure.errorCode === "gmail_reconnect_required") {
      if (response.status === 401 && !options.markOnUnauthorized) {
        throw new GmailUnauthorizedOnce(failure);
      }
      await markReconnectRequired(connection);
    }
    throw failure;
  }
  if (response.truncated) {
    throw new GmailReadError(
      "Gmail returned a truncated response. Try a narrower read.",
      "gmail_response_truncated",
      502,
    );
  }
  if (response.status === 204) return undefined;
  if (!Object.prototype.hasOwnProperty.call(response, "json")) {
    throw invalidGmailResponse();
  }
  return response.json;
}

/**
 * The one choke point also keeps the account's durable backing-off event:
 * entering or leaving an episode is written once, never per refusal. An event
 * write that fails is logged loudly and never changes the Gmail result.
 */
export async function requestGmailJson(
  connection: GmailConnection,
  path: string,
  query: Record<string, unknown>,
  maxBytes = 32 * 1024,
  request: Parameters<typeof requestGmailJsonUnrecorded>[4] = {},
): Promise<unknown> {
  // Reads come from the synced mailbox: a read-only action (a tab, a poll, the
  // agent) never reaches Gmail. Every call is counted per caller and endpoint.
  const method = request.method ?? "GET";
  const caller = classifyGmailCall(path, method);
  const ownerEmail = (
    connection.ownerEmail ?? getCredentialContext()?.userEmail
  )
    ?.trim()
    .toLowerCase();
  const census = {
    accountEmail: connection.accountId,
    source: caller.label,
    endpoint: gmailEndpointLabel(path, method),
  };
  const recordCensus = async (outcome: string) => {
    if (!ownerEmail) {
      console.warn("[gmail-call-census] count not recorded", {
        source: census.source,
        endpoint: census.endpoint,
        outcome,
        reason: "owner-unavailable",
      });
      return;
    }
    await recordGmailCall({ ...census, ownerEmail, outcome });
  };
  if (caller.refuse) {
    await recordCensus("refused");
    throw new GmailReadError(
      "Mail is syncing this mailbox in the background. Showing saved mail.",
      "gmail_background_deferred",
      503,
      5_000,
    );
  }
  let status: number | undefined;
  let errorCode: string | undefined;
  try {
    const result = await requestGmailJsonCounted(
      connection,
      path,
      query,
      maxBytes,
      request,
    );
    status = 200;
    return result;
  } catch (error) {
    status = error instanceof GmailReadError ? error.statusCode : undefined;
    errorCode = error instanceof GmailReadError ? error.errorCode : undefined;
    throw error;
  } finally {
    const outcome = gmailCallOutcome(status, errorCode);
    if (method !== "GET")
      console.info({
        event: "gmail_write_call",
        source: census.source,
        endpoint: census.endpoint,
        quotaUnits: gmailQuotaUnits(census.endpoint),
        outcome,
      });
    await recordCensus(outcome);
  }
}

export const GMAIL_BATCH_MAX_THREADS = 10;

export async function requestGmailBatch(
  connection: GmailConnection,
  paths: readonly string[],
  options: { lane?: GmailBudgetLane; returnRateLimitedParts?: boolean } = {},
): Promise<Array<{ status: number; data?: unknown; error?: GmailReadError }>> {
  if (paths.length === 0) return [];
  if (
    paths.length > GMAIL_BATCH_MAX_THREADS ||
    paths.some(
      (path) =>
        !/^\/gmail\/v1\/users\/me\/threads\/[A-Za-z0-9%._~-]+\?[^\r\n]*$/.test(
          path,
        ),
    )
  )
    throw invalidGmailResponse();
  const key = gmailThreadConcurrencyKey(connection);
  const remaining = gmailBreakerRemainingMs(key);
  if (remaining !== undefined)
    throw new GmailReadError(
      "Gmail is temporarily rate limited. Try again shortly.",
      "gmail_rate_limited",
      429,
      remaining,
      false,
      "core_cooldown",
    );
  await acquireGmailBudget(key, paths.length * 40, options.lane ?? "bulk");
  const afterBudget = gmailBreakerRemainingMs(key);
  if (afterBudget !== undefined)
    throw new GmailReadError(
      "Gmail is temporarily rate limited. Try again shortly.",
      "gmail_rate_limited",
      429,
      afterBudget,
      false,
      "core_cooldown",
    );
  const boundary = `batch_${randomUUID().replaceAll("-", "")}`;
  const body =
    paths
      .map(
        (path, index) =>
          `--${boundary}\r\nContent-Type: application/http\r\nContent-ID: <part-${index}>\r\n\r\nGET ${path}\r\n\r\n`,
      )
      .join("") + `--${boundary}--\r\n`;
  let result: unknown;
  try {
    result = await runtime.executeRequest({
      provider: "gmail",
      method: "POST",
      path: "https://gmail.googleapis.com/batch/gmail/v1",
      headers: { "Content-Type": `multipart/mixed; boundary=${boundary}` },
      body,
      connectionId: connection.id,
      accountId: connection.accountId,
      maxBytes: 4 * 1024 * 1024,
    });
  } catch {
    throw new GmailReadError(
      "Could not reach Gmail. Check your connection and try again.",
      "gmail_network_error",
      502,
    );
  }
  const parsed = ProviderEnvelopeSchema.safeParse(result);
  if (!parsed.success) throw invalidGmailResponse();
  const response = parsed.data.response;
  const fail = (
    status: number,
    data: unknown,
    retryAfterMs?: number,
  ): GmailReadError => {
    const error = providerFailure(
      status,
      data,
      undefined,
      retryAfterMs ?? providerRetryAfterMs(response),
    );
    if (error.errorCode === "gmail_rate_limited") {
      drainGmailBudget(key);
      recordGmailQuotaExceeded(key, error.retryAfterMs);
    }
    return error;
  };
  if (!response.ok || response.status >= 300)
    throw fail(response.status, response.json);
  if (
    response.truncated ||
    typeof response.text !== "string" ||
    typeof response.contentType !== "string"
  )
    throw invalidGmailResponse();
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(response.contentType);
  const responseBoundary = match?.[1] ?? match?.[2];
  if (!responseBoundary) throw invalidGmailResponse();
  const parts: Array<
    { status: number; data?: unknown; error?: GmailReadError } | undefined
  > = Array(paths.length);
  for (const raw of response.text.split(`--${responseBoundary}`)) {
    const part = raw.replace(/^\r?\n/, "");
    if (!part || part.startsWith("--")) continue;
    const separator = part.search(/\r?\n\r?\n/);
    if (separator < 0) throw invalidGmailResponse();
    const indexMatch = /Content-ID:\s*<?(?:response-)?part-(\d+)>?/i.exec(
      part.slice(0, separator),
    );
    const index = Number(indexMatch?.[1]);
    const inner = part.slice(separator).replace(/^\r?\n\r?\n/, "");
    const statusMatch = /^HTTP\/[\d.]+\s+(\d+)/.exec(inner);
    const bodyStart = inner.search(/\r?\n\r?\n/);
    if (
      !indexMatch ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= paths.length ||
      parts[index] ||
      !statusMatch ||
      bodyStart < 0
    )
      throw invalidGmailResponse();
    let data: unknown;
    try {
      data = JSON.parse(
        inner
          .slice(bodyStart)
          .replace(/^\r?\n\r?\n/, "")
          .trim(),
      );
    } catch {
      throw invalidGmailResponse();
    }
    const status = Number(statusMatch[1]);
    if (status >= 200 && status < 300) parts[index] = { status, data };
    else {
      const retryAfter = /^retry-after:\s*([^\r\n]+)/im
        .exec(inner.slice(0, bodyStart))?.[1]
        ?.trim();
      const delay = retryAfter
        ? /^\d+(?:\.\d+)?$/.test(retryAfter)
          ? Number(retryAfter) * 1_000
          : Date.parse(retryAfter) - Date.now()
        : NaN;
      const error = fail(
        status,
        data,
        Number.isFinite(delay) && delay > 0 ? delay : undefined,
      );
      if (
        (error.errorCode === "gmail_rate_limited" &&
          !options.returnRateLimitedParts) ||
        error.errorCode === "gmail_reconnect_required"
      )
        throw error;
      parts[index] = { status, error };
    }
  }
  if (
    parts.some((part) => part === undefined) ||
    parts.filter(Boolean).length !== paths.length
  )
    throw invalidGmailResponse();
  return parts as Array<{
    status: number;
    data?: unknown;
    error?: GmailReadError;
  }>;
}

async function requestGmailJsonCounted(
  connection: GmailConnection,
  path: string,
  query: Record<string, unknown>,
  maxBytes: number,
  request: Parameters<typeof requestGmailJsonUnrecorded>[4],
): Promise<unknown> {
  const account = gmailThreadConcurrencyKey(connection);
  let result: unknown;
  try {
    result = await requestGmailJsonUnrecorded(
      connection,
      path,
      query,
      maxBytes,
      request,
    );
  } catch (error) {
    if (error instanceof GmailReadError) {
      if (
        error.errorCode === "gmail_rate_limited" &&
        (error.refusalSource === "provider" ||
          error.refusalSource === "core_cooldown")
      ) {
        await recordPausedState({
          account,
          state: "backing-off",
          reason: "gmail-429",
          ...(error.retryAfterMs === undefined
            ? {}
            : { retryAfterMs: error.retryAfterMs }),
        });
      }
    }
    throw error;
  }
  if (gmailBreakerRemainingMs(account) === undefined)
    await recordPausedState({ account, state: "clear" });
  return result;
}

/**
 * One small identity read (userinfo or People photos) with the account's own
 * grant. The caller limits it to one attempt per account per day.
 */
export async function fetchGoogleProfileJson(
  connection: GmailConnection,
  url: string,
): Promise<unknown> {
  const result = await runtime.executeRequest({
    provider: "gmail",
    method: "GET",
    path: url,
    query: {},
    connectionId: connection.id,
    accountId: connection.accountId,
    maxBytes: 16 * 1024,
  });
  const envelope = ProviderEnvelopeSchema.safeParse(result);
  if (!envelope.success) throw invalidGmailResponse();
  const { response } = envelope.data;
  if (!response.ok || response.status < 200 || response.status >= 300) {
    throw new Error(
      `Google profile read failed with status ${response.status}`,
    );
  }
  if (response.truncated) throw invalidGmailResponse();
  return response.json;
}

async function recordPausedState(
  input: Parameters<typeof notePausedState>[0],
): Promise<void> {
  try {
    await notePausedState(input);
  } catch (error) {
    console.error("mail-2 paused-state event was not written", {
      account: input.account,
      state: input.state,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
