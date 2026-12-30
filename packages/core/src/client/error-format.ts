import {
  GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "../agent/engine/credential-errors.js";
import {
  AMBIGUOUS_HTTP_CREDENTIAL_CODES,
  credentialStateForErrorCode,
  type CredentialErrorCode,
  type CredentialState,
} from "../agent/engine/credential-state.js";
import {
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  isBuilderGatewayInternalErrorMessage,
  isContextOverflowMessage,
  isProviderTokenRateLimitMessage,
  isRejectedRequestErrorCode,
  isStudioLimitMessage,
  PROVIDER_TRANSIENT_REJECTION_ERROR_CODE,
} from "../agent/engine/error-detail.js";
import {
  PRIVATE_WRITE_TOOL_OUTCOME_UNKNOWN_MESSAGE,
  WRITE_TOOL_OUTCOME_UNKNOWN_ERROR_CODE,
} from "../agent/run-errors.js";
import { commercialSurfacesHidden } from "./app-config.js";
import {
  RUN_FAILED_MESSAGE,
  RUN_INTERRUPTED_MESSAGE,
  RUN_SIGNED_OUT_MESSAGE,
  RUN_UNVERIFIED_MESSAGE,
} from "./chat/run-outcome.js";

export { isCreditsLimitErrorCode } from "../agent/engine/error-detail.js";

export const BUILDER_SPACE_SETTINGS_URL =
  "https://builder.io/account/space?utm_source=agent-native&utm_medium=product&utm_campaign=onboarding&utm_content=space_settings";

export const NEW_CHAT_ACTION_HREF = "agent-native:new-chat";
const OPEN_BUILDER_SPACE_SETTINGS_LABEL = "Open Builder space settings";
const START_NEW_CHAT_LABEL = "Start new chat";
const ADD_CREDITS_IN_BUILDER_LABEL = "Add credits in Builder";
const BUILDER_AUTHENTICATION_ERROR =
  "Builder rejected the connected credentials. Sign in to Builder.io again (free tier available) in Settings, then retry.";
/**
 * A 401 says the credential this request carried was refused. It does NOT say
 * whose credential it was, and the reader is frequently someone with no saved
 * key to fix: the rejected credential can be a workspace or deployment one they
 * cannot see. The previous copy named the reader's own "saved provider key" as
 * the cause and sent everyone to Settings, which is why one shared credential
 * cost two days of chasing key configuration.
 *
 * Say only what the 401 actually proves, and name the recovery that now exists:
 * a rejected credential is fingerprinted and skipped on the next attempt
 * (`recordProviderCredentialAuthFailure`), so retrying reaches for a different
 * one instead of replaying this failure.
 */
export const PROVIDER_CREDENTIAL_REJECTED_MESSAGE =
  "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.";
const PROVIDER_CREDENTIAL_REJECTED_FRAGMENT =
  "rejected the credential used for this request";
/**
 * Chat copy for each typed credential code. `null` keeps the server's text: it
 * names the specific credential (a hosted agent's, a missing OAuth scope), and
 * generic provider copy would send the reader to fix the wrong key.
 */
const CREDENTIAL_CHAT_MESSAGES: Record<CredentialErrorCode, string | null> = {
  missing_credentials: LLM_MISSING_CREDENTIALS_MESSAGE,
  missing_api_key: LLM_MISSING_CREDENTIALS_MESSAGE,
  authentication_error: PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
  invalid_api_key: PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
  http_401: PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
  http_403: PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
  builder_auth_error: BUILDER_AUTHENTICATION_ERROR,
  builder_oauth_lookup_failed: BUILDER_AUTHENTICATION_ERROR,
  builder_oauth_refresh_failed: null,
  builder_oauth_reauthorization_required: null,
  credential_missing: null,
  credential_rejected: null,
  gateway_not_enabled: null,
  personal_provider_keys_restricted: null,
};
export const SERVER_AUTHORED_CREDENTIAL_CODES: ReadonlySet<string> = new Set(
  Object.entries(CREDENTIAL_CHAT_MESSAGES)
    .filter(([, message]) => message === null)
    .map(([code]) => code),
);
const GATEWAY_INTERNAL_ERROR_MESSAGE =
  "The model gateway hit an internal error before the agent could answer. Retry in a moment, and quote the error id below if it keeps happening.";
const PROVIDER_TRANSIENT_REJECTION_MESSAGE =
  "The AI provider temporarily refused this request. This usually clears within a minute — retry.";
const CREDITS_LIMIT_REACHED_MESSAGE = "You've reached your AI credits limit.";
const ATTACHMENT_PASSWORD_PROTECTED_MESSAGE =
  "This PDF is password-protected, so it can't be read. Remove the password protection or paste the relevant text, then retry.";
const INVALID_ATTACHMENT_MESSAGE =
  "The model provider couldn't read this attachment. For images, use a smaller PNG, JPEG, GIF, or WebP; for documents, use a supported format or paste the relevant text. If it's a URL, make sure it's publicly accessible and hasn't expired, then attach it again.";
const LEGACY_INVALID_ATTACHMENT_MESSAGE =
  "The model provider rejected this attachment's format or size. For images, export a smaller PNG, JPEG, GIF, or WebP; for documents, use a supported file format or paste the relevant text, then attach it again.";
const MALFORMED_REQUEST_ATTACHMENT_MESSAGE =
  "The model rejected an attached file, so this message was never sent. Remove the attachment and retry — a PDF, a plain-text file, or a JPEG, PNG, GIF, or WebP image is read directly; other formats have to be uploaded and linked instead.";
const MALFORMED_REQUEST_MESSAGE =
  "The model provider rejected this request as malformed, so it was not retried. Retry, or start a new chat if it keeps happening.";
const REQUEST_NOT_READ_MESSAGE =
  "The model could not read this request because it was too large or complex, for example too many tools, so it was not retried. Start a new chat or pick a different model.";
export const CHAT_REQUEST_TOO_LARGE_MESSAGE =
  "This request exceeded the server's size limit (HTTP 413). Start a new chat or remove large attachments or references, then retry.";
export const CHAT_CAPABILITY_UNAVAILABLE_MESSAGE =
  "We couldn't send your message right now. Please try again shortly.";
export const CHAT_CAPABILITY_UNSUPPORTED_MESSAGE =
  "This app can't safely retry your saved prompt yet. Update the app, then try again.";
export const CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE =
  "Could not read your saved connections. Reconnect the connection if the issue continues.";
const ATTACHMENT_REJECTION_PATTERN =
  /\b(?:file_url|image_url|file_data|input_file|media_type|mime\s?type|image\.source|document\s+block)\b/i;

function isSafeUpgradeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    return !/[\s)]/.test(url);
  } catch {
    return false;
  }
}

export function formatChatErrorText(
  errorMessage: string,
  upgradeUrl?: string,
  errorCode?: string,
): string {
  // Where commercial surfaces are hidden, no error offers credits or plans.
  const offerUrl = commercialSurfacesHidden() ? undefined : upgradeUrl;
  const normalized = normalizeChatError(errorMessage, errorCode);
  if (normalized.message === CREDITS_LIMIT_REACHED_MESSAGE) {
    return offerUrl && isSafeUpgradeUrl(offerUrl)
      ? `${normalized.message}\n\n[${ADD_CREDITS_IN_BUILDER_LABEL}](${offerUrl})`
      : normalized.message;
  }
  if (
    !isServerChosenVisitorMessage(normalized.message) &&
    (errorCode === "gateway_not_enabled" ||
      /space has not enabled the LLM gateway/i.test(normalized.message))
  ) {
    return `Error: ${normalized.message}\n\n[${OPEN_BUILDER_SPACE_SETTINGS_LABEL}](${BUILDER_SPACE_SETTINGS_URL})`;
  }
  if (errorCode === "builder_gateway_error") {
    return `Error: ${normalized.message}\n\n[${START_NEW_CHAT_LABEL}](${NEW_CHAT_ACTION_HREF})`;
  }
  if (
    errorCode === "context_length_exceeded" ||
    errorCode === "input_too_long"
  ) {
    return `Error: ${normalized.message}\n\n[${START_NEW_CHAT_LABEL}](${NEW_CHAT_ACTION_HREF})`;
  }
  if (!offerUrl || !isSafeUpgradeUrl(offerUrl)) {
    return `Error: ${normalized.message}`;
  }
  return `Error: ${normalized.message}\n\n[${ADD_CREDITS_IN_BUILDER_LABEL}](${offerUrl})`;
}

export interface NormalizedChatError {
  message: string;
  details?: string;
}

function isServerChosenVisitorMessage(text: string): boolean {
  return (
    text === GATEWAY_UNAVAILABLE_VISITOR_MESSAGE || isStudioLimitMessage(text)
  );
}

type ErrorTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

/** Text saved by older versions, kept so stored errors still translate. */
const LEGACY_EMAIL_VERIFICATION_REQUIRED_MESSAGE =
  "AI is paused until an email address in this workspace is verified. Check the inbox for the verification link, then retry.";
const EMAIL_VERIFICATION_REQUIRED_MESSAGE =
  "AI is paused because no one in the connected Builder space has a verified email. Verify one in Builder, then retry. It can take a few minutes to update.";

const KNOWN_CHAT_ERROR_KEYS = new Map<string, string>([
  [
    PRIVATE_WRITE_TOOL_OUTCOME_UNKNOWN_MESSAGE,
    "agentChat.errorMessages.writeOutcomeUnknown",
  ],
  [
    CREDITS_LIMIT_REACHED_MESSAGE,
    "agentChat.errorMessages.creditsLimitReached",
  ],
  [
    ATTACHMENT_PASSWORD_PROTECTED_MESSAGE,
    "agentChat.errorMessages.attachmentPasswordProtected",
  ],
  [INVALID_ATTACHMENT_MESSAGE, "agentChat.errorMessages.invalidAttachment"],
  [
    LEGACY_INVALID_ATTACHMENT_MESSAGE,
    "agentChat.errorMessages.invalidAttachment",
  ],
  [CHAT_REQUEST_TOO_LARGE_MESSAGE, "agentChat.errorMessages.requestTooLarge"],
  [
    CHAT_CAPABILITY_UNAVAILABLE_MESSAGE,
    "agentChat.errorMessages.capabilityUnavailable",
  ],
  [
    CHAT_CAPABILITY_UNSUPPORTED_MESSAGE,
    "agentChat.errorMessages.capabilityUnsupported",
  ],
  [
    CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE,
    "agentChat.errorMessages.credentialStoreLookupFailed",
  ],
  [
    LLM_MISSING_CREDENTIALS_MESSAGE,
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "No LLM provider is connected. Open this app's Manage agent > LLM, then use Builder.io or add a provider key.",
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "No LLM provider is connected. Open this app's Manage agent > LLM, then use Builder.io (free tier available) or add a provider key.",
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "No LLM provider is connected. Open Settings > Agent > AI providers, then use Builder.io or add a provider key.",
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "No LLM provider is connected. Open Settings > Agent > AI providers, then use Builder.io (free tier available) or add a provider key.",
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "No LLM provider is connected. Open Settings > Agent > AI providers, then connect Builder.io or add a provider key.",
    "agentChat.errorMessages.noProviderConnected",
  ],
  [
    "The provider behind this model rejected the request. Pick a different model, then retry.",
    "agentChat.errorMessages.builderModelUnauthorized",
  ],
  [
    EMAIL_VERIFICATION_REQUIRED_MESSAGE,
    "agentChat.errorMessages.emailVerificationRequired",
  ],
  [
    LEGACY_EMAIL_VERIFICATION_REQUIRED_MESSAGE,
    "agentChat.errorMessages.emailVerificationRequired",
  ],
  [
    BUILDER_AUTHENTICATION_ERROR,
    "agentChat.errorMessages.builderAuthentication",
  ],
  [
    "This model can't use tools with the current settings. Switch models in Settings, then retry.",
    "agentChat.errorMessages.providerConfiguration",
  ],
  [
    "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
    "agentChat.errorMessages.providerRateLimit",
  ],
  [
    PROVIDER_TRANSIENT_REJECTION_MESSAGE,
    "agentChat.errorMessages.providerTransientRejection",
  ],
  [
    "The model provider rejected the saved API key. Update the key in Settings → Integrations → API keys, then retry.",
    "agentChat.errorMessages.providerAuthentication",
  ],
  [
    PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
    "agentChat.errorMessages.providerCredentialRejected",
  ],
  [
    "The model provider could not be reached. Check your connection and retry.",
    "agentChat.errorMessages.providerNetwork",
  ],
  [
    "The agent connection was interrupted. Check your connection and retry.",
    "agentChat.errorMessages.agentConnection",
  ],
  [
    "The model gateway returned no error details and the chat couldn't recover. Wait a moment and retry, or start a new chat if it keeps happening.",
    "agentChat.errorMessages.gatewayNoDetails",
  ],
  [
    GATEWAY_INTERNAL_ERROR_MESSAGE,
    "agentChat.errorMessages.gatewayInternalError",
  ],
  [
    "The agent connection timed out before it could finish. You can continue from the partial work or retry.",
    "agentChat.errorMessages.inactivityTimeout",
  ],
  [
    "A tool schema was invalid, so the model rejected the request before it started. The invalid tool can be skipped and the request retried.",
    "agentChat.errorMessages.invalidToolSchema",
  ],
  [
    "The provider returned an HTML error page.",
    "agentChat.errorMessages.providerHtml",
  ],
  [
    MALFORMED_REQUEST_ATTACHMENT_MESSAGE,
    "agentChat.errorMessages.malformedRequestAttachment",
  ],
  [MALFORMED_REQUEST_MESSAGE, "agentChat.errorMessages.malformedRequest"],
  [REQUEST_NOT_READ_MESSAGE, "agentChat.errorMessages.requestNotRead"],
  [RUN_INTERRUPTED_MESSAGE, "agentChat.errorMessages.runInterrupted"],
  [RUN_FAILED_MESSAGE, "agentChat.errorMessages.runFailed"],
  [RUN_UNVERIFIED_MESSAGE, "agentChat.errorMessages.runUnverified"],
  [RUN_SIGNED_OUT_MESSAGE, "agentChat.errorMessages.runSignedOut"],
]);

const KNOWN_CHAT_ERROR_ACTION_KEYS = new Map<string, string>([
  [
    "Open Builder space settings",
    "agentChat.errorMessages.openBuilderSpaceSettings",
  ],
  ["Start new chat", "agentChat.errorMessages.startNewChat"],
  ["Add credits in Builder", "agentChat.errorMessages.addCreditsInBuilder"],
]);

export function localizeKnownChatErrorText(
  text: string,
  t: ErrorTranslate,
): string {
  const newlineIndex = text.indexOf("\n");
  const firstLine = newlineIndex >= 0 ? text.slice(0, newlineIndex) : text;
  const suffix = newlineIndex >= 0 ? text.slice(newlineIndex) : "";
  const hasPrefix = firstLine.startsWith("Error: ");
  const message = hasPrefix ? firstLine.slice("Error: ".length) : firstLine;
  const key = KNOWN_CHAT_ERROR_KEYS.get(message);
  let localizedFirstLine = firstLine;
  if (key) {
    const translated = t(key, { defaultValue: message });
    localizedFirstLine = hasPrefix
      ? t("agentChat.errorMessages.errorPrefix", {
          defaultValue: "Error: {{message}}",
          message: translated,
        })
      : translated;
  }
  const localizedSuffix = suffix.replace(
    /\[([^\]]+)]\(([^)]+)\)/g,
    (link, label: string, href: string) => {
      const actionKey = KNOWN_CHAT_ERROR_ACTION_KEYS.get(label);
      if (!actionKey) return link;
      return `[${t(actionKey, { defaultValue: label })}](${href})`;
    },
  );
  return `${localizedFirstLine}${localizedSuffix}`;
}

function normalizeErrorCode(errorCode?: string): string {
  return String(errorCode ?? "")
    .trim()
    .toLowerCase();
}

const GATEWAY_OWN_LIMIT_PATTERN =
  /gateway request cap|concurrent gateway requests/i;

function isProviderRateLimit(text: string, errorCode?: string): boolean {
  const code = normalizeErrorCode(errorCode);
  if (GATEWAY_OWN_LIMIT_PATTERN.test(text)) return false;
  return (
    code === "provider_rate_limited" ||
    code === "http_429" ||
    code === "rate_limited" ||
    code === "rate_limit_exceeded" ||
    code === "overloaded_error" ||
    /^429 status code(?:\s*\(no body\))?$/i.test(text) ||
    /\b(?:http\s*)?429\b.*\b(?:status|too many requests|rate[-_\s]?limit|no body)\b/i.test(
      text,
    ) ||
    /\b(?:too many requests|rate[-_\s]?limit(?:ed| exceeded)?)\b/i.test(text)
  );
}

interface ParsedProviderErrorPayload {
  message?: string;
  errorCode?: string;
}

function parseProviderErrorPayload(
  raw: string,
): ParsedProviderErrorPayload | null {
  try {
    const parsed: unknown = JSON.parse(
      raw.replace(/^(?:Error:\s*)?(?:HTTP\s+)?[45]\d{2}\s+(?=\{)/i, ""),
    );
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const error = record.error;
    if (!error || typeof error !== "object") return null;

    const errorRecord = error as Record<string, unknown>;
    const errorCode =
      typeof errorRecord.type === "string" ? errorRecord.type : undefined;
    const message =
      typeof errorRecord.message === "string"
        ? errorRecord.message.trim()
        : undefined;

    if (!errorCode && !message) return null;
    return { message, errorCode };
    // coercion-ok: invalid provider payloads are expected and fall back to the raw error text
  } catch {
    return null;
  }
}

export function isProviderAuthenticationError(
  text: string,
  errorCode?: string,
): boolean {
  const state = chatCredentialState(text, normalizeErrorCode(errorCode));
  if (state) {
    return state.kind === "rejected" && state.credential === "provider";
  }
  return legacyProviderRejectionFromText(text);
}

/**
 * The credential state a chat failure's code proves. A bare HTTP 401/403 only
 * proves one once its text says nothing else: a rate-limited or quota-spent
 * upstream can answer 403 too.
 */
function chatCredentialState(
  text: string,
  code: string,
): CredentialState | null {
  const state = credentialStateForErrorCode(code);
  return state &&
    AMBIGUOUS_HTTP_CREDENTIAL_CODES.has(code) &&
    isProviderRateLimit(text, code)
    ? null
    : state;
}

/**
 * English matching for failures that reach the client without a credential
 * code: rows persisted before codes existed, and free text relayed from other
 * hosts. Never consult it when a typed code is present.
 */
function legacyProviderRejectionFromText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /^401 status code(?:\s*\(no body\))?$/i.test(text) ||
    /^403 status code(?:\s*\(no body\))?$/i.test(text) ||
    /\b(?:http\s*)?401\b.*\b(?:status|unauthorized|authentication|auth|no body)\b/i.test(
      text,
    ) ||
    lower.includes("missing authentication header") ||
    lower.includes("invalid x-api-key") ||
    lower.includes("invalid api key") ||
    lower.includes("incorrect api key") ||
    lower.includes("api key is invalid") ||
    lower.includes("rejected the saved api key") ||
    lower.includes(PROVIDER_CREDENTIAL_REJECTED_FRAGMENT) ||
    (lower.includes("authentication_error") && lower.includes("api"))
  );
}

function isPasswordProtectedAttachmentError(text: string): boolean {
  return /password[- ]?protected/i.test(text) && /\bpdf\b/i.test(text);
}

function isConnectionError(text: string, errorCode?: string): boolean {
  const code = normalizeErrorCode(errorCode);
  return (
    code === "provider_network_error" ||
    code === "connection_error" ||
    code === "network_error" ||
    /^(?:provider_network_error|connection_error|network_error)$/i.test(
      text.trim(),
    )
  );
}

export function normalizeChatError(
  errorMessage: string,
  errorCode?: string,
): NormalizedChatError {
  const raw = String(errorMessage || "Unknown error");
  const looksHtml = /<html[\s>]|<body[\s>]|<head[\s>]/i.test(raw);
  const providerText = looksHtml ? htmlToText(raw) : raw.trim();
  const text = /^Gateway error \(no detail; raw event:/i.test(providerText)
    ? "Gateway error (no detail)"
    : providerText;
  const providerPayload = looksHtml ? null : parseProviderErrorPayload(text);
  const code = normalizeErrorCode(errorCode ?? providerPayload?.errorCode);
  const credential = chatCredentialState(text, code);

  if (code === WRITE_TOOL_OUTCOME_UNKNOWN_ERROR_CODE) {
    return {
      message: PRIVATE_WRITE_TOOL_OUTCOME_UNKNOWN_MESSAGE,
      ...(text !== PRIVATE_WRITE_TOOL_OUTCOME_UNKNOWN_MESSAGE
        ? { details: text }
        : {}),
    };
  }
  if (code === "credential_store_lookup_failed") {
    return {
      message: CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE,
      ...(text !== CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE
        ? { details: text }
        : {}),
    };
  }
  const rejectedRequest = isRejectedRequestErrorCode(code);

  if (credential?.kind === "exhausted") {
    return { message: CREDITS_LIMIT_REACHED_MESSAGE };
  }
  if (isServerChosenVisitorMessage(text)) return { message: text };

  const providerDetail = providerPayload?.message ?? text;
  if (isProviderTokenRateLimitMessage(providerDetail)) {
    return { message: providerDetail };
  }

  const providerMessage =
    providerPayload?.errorCode === "overloaded_error"
      ? "The model provider is overloaded right now. Wait a moment, then retry."
      : providerPayload?.message;

  if (code === "builder_model_unauthorized") {
    return {
      message:
        "The provider behind this model rejected the request. Pick a different model, then retry.",
      details: text,
    };
  }

  if (
    code === BUILDER_GATEWAY_INTERNAL_ERROR_CODE ||
    (!rejectedRequest && isBuilderGatewayInternalErrorMessage(text))
  ) {
    return { message: GATEWAY_INTERNAL_ERROR_MESSAGE, details: text };
  }

  if (code === "invalid_attachment") {
    return { message: INVALID_ATTACHMENT_MESSAGE, details: text };
  }

  if (
    isPasswordProtectedAttachmentError(text) ||
    (providerMessage && isPasswordProtectedAttachmentError(providerMessage))
  ) {
    return { message: ATTACHMENT_PASSWORD_PROTECTED_MESSAGE, details: text };
  }

  if (credential) {
    const message = CREDENTIAL_CHAT_MESSAGES[code as CredentialErrorCode];
    return message && message !== text
      ? { message, details: text }
      : { message: text };
  }

  if (code === "email_verification_required") {
    return {
      message: EMAIL_VERIFICATION_REQUIRED_MESSAGE,
      details: text,
    };
  }

  if (code === "provider_config_error") {
    return {
      message:
        "This model can't use tools with the current settings. Switch models in Settings, then retry.",
      details: text,
    };
  }

  if (code === PROVIDER_TRANSIENT_REJECTION_ERROR_CODE) {
    return {
      message: PROVIDER_TRANSIENT_REJECTION_MESSAGE,
      details: text,
    };
  }

  if (code === "an_studio_limit_reached") {
    return { message: text };
  }

  if (
    isProviderRateLimit(text, code) ||
    providerPayload?.errorCode === "overloaded_error"
  ) {
    return {
      message:
        providerMessage ??
        "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
      details: text,
    };
  }

  if (legacyProviderRejectionFromText(text)) {
    return {
      message: PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
      details: text,
    };
  }

  if (isConnectionError(text, errorCode)) {
    const providerNetworkError =
      normalizeErrorCode(errorCode) === "provider_network_error" ||
      /provider_network_error/i.test(text);
    return {
      message: providerNetworkError
        ? "The model provider could not be reached. Check your connection and retry."
        : "The agent connection was interrupted. Check your connection and retry.",
      details: text,
    };
  }

  if (/inactivity timeout/i.test(text)) {
    return {
      message:
        "The agent connection timed out before it could finish. You can continue from the partial work or retry.",
      details: text,
    };
  }

  if (/Invalid request body:\s*tools\.\d+\.input_schema\.type/i.test(text)) {
    return {
      message:
        "A tool schema was invalid, so the model rejected the request before it started. The invalid tool can be skipped and the request retried.",
      details: text,
    };
  }

  if (code === "request_not_read") {
    return { message: REQUEST_NOT_READ_MESSAGE, details: text };
  }

  if (rejectedRequest && !isContextOverflowMessage(text)) {
    return {
      message: ATTACHMENT_REJECTION_PATTERN.test(text)
        ? MALFORMED_REQUEST_ATTACHMENT_MESSAGE
        : MALFORMED_REQUEST_MESSAGE,
      details: text,
    };
  }

  if (/^Gateway error \(no detail(?:;|\))/i.test(text)) {
    return {
      message:
        "The model gateway returned no error details and the chat couldn't recover. Wait a moment and retry, or start a new chat if it keeps happening.",
      details: text,
    };
  }

  if (providerMessage) return { message: providerMessage, details: text };

  if (looksHtml) {
    return {
      message:
        text.slice(0, 240) || "The provider returned an HTML error page.",
      details: text,
    };
  }

  return { message: text };
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
