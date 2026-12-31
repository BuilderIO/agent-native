import type { SecretScope } from "./register.js";

export const CREDENTIAL_UNAVAILABLE_ERROR_CODE = "credential_unavailable";
export const APP_SECRET_UNREADABLE_ERROR_CODE = "app_secret_unreadable";
export const APP_SECRET_KEY_MISMATCH_ERROR_CODE = "app_secret_key_mismatch";

/** How a credential authenticates. Add a member here for a new kind. */
export type CredentialMethod =
  | "oauth"
  | "api-key"
  | "pat"
  | "bot-token"
  | "basic"
  | "service-account"
  | "client-credentials"
  | "oauth-client"
  | "none";

/** Whose consent an OAuth token carries. Only set when `method` is `oauth`. */
export type CredentialGrantType =
  | "user"
  | "admin-consent"
  | "app-only"
  | "impersonation";

/** Whose credential it is: the person's own, or the organization's. */
export type CredentialSecretScope = "user" | "org";

export const CREDENTIAL_UNAVAILABLE_REASONS = [
  "missing",
  "expired",
  "revoked",
  "rejected",
  "insufficient-scope",
  "unreadable",
  "policy",
] as const;
export type CredentialUnavailableReason =
  (typeof CREDENTIAL_UNAVAILABLE_REASONS)[number];

export interface CredentialDescriptor {
  provider?: string | undefined;
  /** Display name, e.g. "HubSpot". Falls back to `provider`. */
  providerLabel?: string | undefined;
  method?: CredentialMethod | undefined;
  grantType?: CredentialGrantType | undefined;
  secretScope?: CredentialSecretScope | undefined;
  /** The credential's name, e.g. HUBSPOT_ACCESS_TOKEN. Never its value. */
  key?: string | undefined;
}

const METHOD_LABELS: Record<CredentialMethod, string> = {
  oauth: "OAuth connection",
  "api-key": "API key",
  pat: "personal access token",
  "bot-token": "bot token",
  basic: "username and password",
  "service-account": "service account",
  "client-credentials": "client credentials",
  "oauth-client": "OAuth app",
  none: "connection",
};

/** "your HubSpot OAuth connection", "the organization's HUBSPOT_ACCESS_TOKEN". */
export function describeCredential(credential: CredentialDescriptor): string {
  const provider = credential.providerLabel ?? credential.provider;
  const thing = credential.method
    ? [provider, METHOD_LABELS[credential.method]].filter(Boolean).join(" ")
    : (credential.key ??
      (provider ? `${provider} credential` : "saved credential"));
  const owner =
    credential.secretScope === "user"
      ? "your"
      : credential.secretScope === "org"
        ? "the organization's"
        : credential.method || !credential.key
          ? "the"
          : "";
  return owner ? `${owner} ${thing}` : thing;
}

const REASON_TEXT: Record<CredentialUnavailableReason, string> = {
  missing: "isn't set up",
  expired: "has expired",
  revoked: "was revoked",
  rejected: "was rejected",
  "insufficient-scope": "doesn't have the access this needs",
  unreadable: "is saved, but this deployment can't decrypt it",
  policy: "can't be used: your admins require the organization's key",
};

function fixFor(
  reason: CredentialUnavailableReason,
  credential: CredentialDescriptor,
): string {
  const provider = credential.providerLabel ?? credential.provider;
  if (reason === "unreadable")
    return "An app maintainer needs to save it again.";
  if (reason === "policy") return "Use the organization's key instead.";
  if (credential.method === "oauth" && provider) {
    return reason === "missing"
      ? `Connect ${provider}.`
      : `Reconnect ${provider}.`;
  }
  if (credential.secretScope === "org") {
    return reason === "missing"
      ? "Ask an admin to add it."
      : "Ask an admin to replace it.";
  }
  return reason === "missing"
    ? "Add it in Settings."
    : "Save a new one in Settings.";
}

export function credentialUnavailableMessage(
  reason: CredentialUnavailableReason,
  credential: CredentialDescriptor,
): string {
  const subject = describeCredential(credential);
  return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${REASON_TEXT[reason]}. ${fixFor(reason, credential)}`;
}

/**
 * A credential a request needs can't be used. The message names it and the
 * fix; `details` carries the same facts for UIs, never the value or scope id.
 */
export class CredentialUnavailableError extends Error {
  readonly errorCode: string = CREDENTIAL_UNAVAILABLE_ERROR_CODE;
  readonly expected = true;
  readonly reason: CredentialUnavailableReason;
  readonly provider?: string;
  readonly method?: CredentialMethod;
  readonly grantType?: CredentialGrantType;
  readonly secretScope?: CredentialSecretScope;
  readonly credential?: string;
  readonly details: {
    reason: CredentialUnavailableReason;
    provider?: string;
    method?: CredentialMethod;
    grantType?: CredentialGrantType;
    secretScope?: CredentialSecretScope;
    credential?: string;
    cause?: string;
  };

  /**
   * `options.cause` is the underlying error, kept for server logs only.
   * `options.causeCode` is a short upstream code (such as `slack: invalid_grant`)
   * that is safe to show users and the agent as `details.cause`.
   */
  constructor(
    reason: CredentialUnavailableReason,
    credential: CredentialDescriptor = {},
    message: string = credentialUnavailableMessage(reason, credential),
    options: { cause?: unknown; causeCode?: string | undefined } = {},
  ) {
    super(message, options.cause === undefined ? {} : { cause: options.cause });
    this.name = "CredentialUnavailableError";
    this.reason = reason;
    const { provider, method, grantType, secretScope, key } = credential;
    if (provider) this.provider = provider;
    if (method) this.method = method;
    if (grantType) this.grantType = grantType;
    if (secretScope) this.secretScope = secretScope;
    if (key) this.credential = key;
    this.details = {
      reason,
      ...(provider ? { provider } : {}),
      ...(method ? { method } : {}),
      ...(grantType ? { grantType } : {}),
      ...(secretScope ? { secretScope } : {}),
      ...(key ? { credential: key } : {}),
      ...(options.causeCode ? { cause: options.causeCode } : {}),
    };
  }
}

export function isCredentialUnavailableError(
  error: unknown,
): error is CredentialUnavailableError {
  return error instanceof CredentialUnavailableError;
}

export class AppSecretDecryptionError extends CredentialUnavailableError {
  override readonly errorCode = APP_SECRET_UNREADABLE_ERROR_CODE;
  readonly #ref?: { scope: SecretScope; scopeId: string };

  constructor(
    ref?: { key?: string; scope?: SecretScope; scopeId?: string },
    options: { cause?: unknown } = {},
  ) {
    super(
      "unreadable",
      ref?.key ? { key: ref.key } : {},
      ref?.key ? undefined : "A saved connection could not be decrypted.",
      options,
    );
    this.name = "AppSecretDecryptionError";
    if (ref?.scope && ref.scopeId !== undefined) {
      this.#ref = { scope: ref.scope, scopeId: ref.scopeId };
    }
  }

  get scope(): SecretScope | undefined {
    return this.#ref?.scope;
  }

  get scopeId(): string | undefined {
    return this.#ref?.scopeId;
  }
}
