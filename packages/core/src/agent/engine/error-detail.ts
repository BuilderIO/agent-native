import { parseRetryAfterMs } from "../../shared/retry-after.js";

export const MODEL_REFUSAL_CODE = "content_filtered";
export const MODEL_REFUSAL_MESSAGE =
  "I can’t help with that request. I can help with a different question.";

const DEFAULT_MAX_CAUSE_LINKS = 4;
const MAX_CAUSE_LINK_CHARS = 200;

function stringifyUnknown(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return Object.prototype.toString.call(value);
  }
}

export function describeErrorWithCauses(
  err: unknown,
  maxLinks: number = DEFAULT_MAX_CAUSE_LINKS,
): string {
  const head =
    err instanceof Error
      ? err.message
      : stringifyUnknown(err) || "Unknown error";
  const links: string[] = [];
  const seen = new Set<unknown>([err]);
  let cause: unknown = (err as { cause?: unknown } | null)?.cause;
  while (cause !== undefined && cause !== null && links.length < maxLinks) {
    if (seen.has(cause)) break;
    seen.add(cause);
    const code = (cause as { code?: unknown }).code;
    const message =
      cause instanceof Error ? cause.message : stringifyUnknown(cause);
    const text = (typeof code === "string" ? `${code} ${message}` : message)
      .trim()
      .slice(0, MAX_CAUSE_LINK_CHARS);
    if (text) links.push(text);
    cause = (cause as { cause?: unknown }).cause;
  }
  return links.length > 0 ? `${head} (cause: ${links.join(" <- ")})` : head;
}

export function isProviderConnectionErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("connection error") ||
    normalized.includes("cannot connect to api")
  );
}

export function isProviderConnectionError(err: unknown): boolean {
  return isProviderConnectionErrorMessage(describeErrorWithCauses(err));
}

export function isProviderTokenRateLimitMessage(message: string): boolean {
  return /\btokens? per minute\b|\(TPM\)/i.test(message);
}

export function isContextOverflowMessage(message: string): boolean {
  if (isProviderTokenRateLimitMessage(message)) return false;
  const msg = message.toLowerCase();
  return (
    msg.includes("context_length_exceeded") ||
    msg.includes("input_too_long") ||
    msg.includes("too many tokens") ||
    msg.includes("prompt is too long") ||
    msg.includes("reduce the length") ||
    msg.includes("input token count exceeds") ||
    msg.includes("request too large")
  );
}

export const BUILDER_GATEWAY_INTERNAL_ERROR_CODE =
  "builder_gateway_internal_error";

export const PROVIDER_TRANSIENT_REJECTION_ERROR_CODE =
  "provider_transient_rejection";

export const PROVIDER_RATE_LIMITED_ERROR_CODE = "provider_rate_limited";

export function isBuilderCreditLimitErrorCode(errorCode?: string): boolean {
  return errorCode?.trim().toLowerCase().startsWith("credits-limit") === true;
}

const STUDIO_LIMIT_PATTERN =
  /^(?:Error: )?(?:(Daily credit limit reached\.)|This workspace's monthly credit limit is reached\.)/;

/**
 * Design's Studio credit cap. Its 429 body can arrive coded as plain
 * `rate_limited` (the status fallback), so it is recognised by its
 * server-authored text.
 */
export function studioLimitKind(text: string): "daily" | "monthly" | null {
  const match = STUDIO_LIMIT_PATTERN.exec(text);
  if (!match) return null;
  return match[1] ? "daily" : "monthly";
}

export function isStudioLimitMessage(text: string): boolean {
  return studioLimitKind(text) !== null;
}

export function isCreditsLimitErrorCode(errorCode?: string): boolean {
  const code = errorCode?.trim().toLowerCase();
  return code === "http_402" || isBuilderCreditLimitErrorCode(code);
}

/**
 * The provider refused the request itself (a tool schema, an image source), so
 * the model never ran and sending the same request again fails the same way.
 */
export function isRejectedRequestErrorCode(errorCode?: string): boolean {
  const code = errorCode?.trim().toLowerCase();
  return (
    code === "invalid_request" ||
    code === "invalid_request_error" ||
    code === "request_not_read"
  );
}

/**
 * Codes after which sending the same request again cannot help: the request,
 * credential, or model selection is at fault, the server already spent its own
 * recovery path, or the run's outcome is unknown and a replay could duplicate
 * side effects. The SSE auto-continue gate and the run-status retry verdict
 * both read this, so the two cannot drift.
 */
export function isTerminalRecoveryErrorCode(errorCode?: string): boolean {
  const code = errorCode?.trim().toLowerCase() ?? "";
  return (
    code === "context_length_exceeded" ||
    code === "input_too_long" ||
    isCreditsLimitErrorCode(code) ||
    code === "billing_error" ||
    code === "unauthorized" ||
    code === "authentication_error" ||
    code === "permission_error" ||
    code === "builder_auth_error" ||
    // The account cannot use this model; another POST picks the same one.
    code === "builder_model_unauthorized" ||
    code === "http_401" ||
    code === "http_403" ||
    code === "rate_limit_exceeded" ||
    code === "gateway_not_enabled" ||
    code === "missing_api_key" ||
    code === "missing_credentials" ||
    isRejectedRequestErrorCode(code) ||
    code === "request_too_large" ||
    code === "not_found_error" ||
    code === "model_not_found" ||
    code === "invalid_attachment" ||
    // The server now owns rate-limit recovery end to end (in-loop retries,
    // sibling-model fallback, one cooled continuation, then a terminal
    // `provider_rate_limited`) and caps the continuation chain it hands back
    // to the client. Auto-recovering a bare `http_429`/`http_529` here would
    // let an exhausted rate-limit error re-POST as a client continuation,
    // bypassing that one-hop cap and restarting the retry/fallback budget
    // the server just spent. Render with the manual Retry affordance like
    // `provider_rate_limited` below, not auto-continued.
    code === "http_429" ||
    code === "http_529" ||
    // The gateway's own throttle codes, same reasoning.
    code === "rate_limited" ||
    code === "too_many_concurrent_requests" ||
    code === "provider_rate_limited" ||
    // The server already retried the bare-403 load-shedding signature before
    // this reached the client; another automatic POST would just hammer the
    // same throttle. Renders with the manual Retry affordance like
    // `provider_rate_limited` above, not auto-continued.
    code === PROVIDER_TRANSIENT_REJECTION_ERROR_CODE ||
    // `builder_gateway_error` is the no-detail fallback the Builder engine
    // emits when the gateway returns `{type:"stop",reason:"error"}` with no
    // explanation — almost always the upstream provider giving up (model
    // quota hit, account misconfiguration, opaque downstream failure). The
    // production-agent already retries this synchronously up to MAX_RETRIES
    // before the error escapes to the SSE stream, so by the time the client
    // sees it, retrying again with another POST /agent-chat will hit the
    // same wall. This used to send the chat into a 32-continuation runaway
    // (each turn cleared+regenerated visible content) for users hitting a
    // misbehaving Builder route. Surface the error instead.
    code === "builder_gateway_error" ||
    // The hosted run exhausted its in-invocation continuation budget without
    // finishing (run-loop-with-resume.ts). It's flagged `recoverable: true` so
    // the recovery banner reads "stopped before finishing", but it must NOT
    // auto-continue: another POST would hit the same ~40s wall and churn. The
    // user retries deliberately (ideally as a single bulk action).
    code === "run_budget_exhausted" ||
    // `aborted_<reason>` is emitted by `terminalEventForAbortReason` for every
    // abort that is neither a user stop nor a continuation boundary — a Slack
    // cancel, a stuck-banner auto-retry, an operator kill. Whoever aborted the
    // run owns the retry; auto-continuing here restarts work someone just
    // stopped (and double-fires alongside the stuck banner's own retry). They
    // stay `recoverable: true` so the banner still reads "stopped before
    // finishing".
    code.startsWith("aborted_") ||
    // The run's outcome is genuinely UNKNOWN: its row is gone, or it left
    // 'running' in a state the server has no terminal event for. Both stay
    // `recoverable: true` so the banner offers a manual Retry, but an
    // automatic re-POST would assert the turn did not finish — and it may
    // well have, side effects included. Replaying it would duplicate them.
    // The user decides, which is exactly what these errors say to do.
    code === "run_record_missing" ||
    code === "unknown_run_status" ||
    code === "run_terminal_lookup_failed"
  );
}

export function isBareProviderRejectionMessage(message: string): boolean {
  const trimmed = message.trim();
  return (
    trimmed === "" ||
    /^forbidden$/i.test(trimmed) ||
    /^403 status code(?: \(no body\))?$/i.test(trimmed) ||
    /^builder gateway returned 403$/i.test(trimmed)
  );
}

const BUILDER_GATEWAY_ERROR_ID_PATTERN = /\berror id:\s*([0-9a-f]+)\b/i;
const BUILDER_GATEWAY_ERROR_ID_MIN_CHARS = 8;
const BUILDER_GATEWAY_ERROR_PREFIX_PATTERN =
  /^sorry,\s+(?:we ran into an issue processing your request|this was caused by an internal error)\b/i;

export function isBuilderGatewayInternalErrorMessage(message: string): boolean {
  const match = BUILDER_GATEWAY_ERROR_ID_PATTERN.exec(message);
  return (
    BUILDER_GATEWAY_ERROR_PREFIX_PATTERN.test(message) &&
    match !== null &&
    match[1].length >= BUILDER_GATEWAY_ERROR_ID_MIN_CHARS
  );
}

export function isGenericInternalServerErrorMessage(message: string): boolean {
  return /^(?:http\s+)?500(?:\s+internal server error)?$|^internal server error$/i.test(
    message.trim(),
  );
}

export function canonicalizeBuilderGatewayErrorCode(
  code: string | undefined,
  message: string,
): string | undefined {
  const normalizedCode = code?.trim().toLowerCase();
  const genericInternalError = isGenericInternalServerErrorMessage(message);
  const builderInternalError =
    (code === undefined || code === "provider_internal_error") &&
    isBuilderGatewayInternalErrorMessage(message);
  return builderInternalError ||
    (genericInternalError &&
      (normalizedCode === undefined ||
        normalizedCode === "provider_internal_error" ||
        normalizedCode === "invalid_request" ||
        normalizedCode === "invalid_request_error"))
    ? BUILDER_GATEWAY_INTERNAL_ERROR_CODE
    : code;
}

export function isContextOverflowCode(code: string | undefined): boolean {
  const normalized = (code ?? "").toLowerCase();
  return (
    normalized.includes("context_length") ||
    normalized.includes("input_too_long")
  );
}

export interface ProviderErrorClassification {
  errorCode?: string;
  statusCode?: number;
  providerRetryable?: boolean;
  retryAfterMs?: number;
}

const MAX_RETRY_AFTER_MS = 60_000;

const PROVIDER_ATTACHMENT_FIELD_PATTERN =
  /\b(?:images?|files?|attachments?|media)[_-](?:url|data|source|type|format|size|input|content)\b|\b(?:images?|files?)\s+(?:url|data|source|type|format|size|content)\b|\b(?:url|data|source|type|format|size|input|content)\b.{0,40}\b(?:images?|files?|attachments?|media)\b|\bmime[\s_-]?type\b/gi;
const PROVIDER_ATTACHMENT_REJECTION_PATTERN =
  /\b(?:invalid|unsupported|not supported|does not support|too large|too big|too long|exceeds?|over(?:sized|size| the)? limit|maximum (?:allowed )?(?:size|length)|(?:size|length) limit|malformed)\b/i;

// Phrasings Anthropic, OpenAI, Google, and the Builder gateway use for an
// image they refused. Specific enough to classify without a status code.
const PROVIDER_IMAGE_REJECTION_PATTERN =
  /\bimage exceeds \d+(?:\.\d+)?\s*mb\b|\b(?:could not|unable to) process (?:the )?(?:input )?image\b|\binvalid image\b|\bunsupported image\b|\bimage (?:is )?too (?:large|big)\b|\bprovided image is not valid\b/i;
const PROVIDER_ATTACHMENT_DOWNLOAD_FAILURE_PATTERN =
  /\bfailed to download (?:the )?(?:file|image)\b/i;

export function isInvalidAttachmentProviderMessage(message: string): boolean {
  if (PROVIDER_IMAGE_REJECTION_PATTERN.test(message)) return true;
  for (const match of message.matchAll(PROVIDER_ATTACHMENT_FIELD_PATTERN)) {
    const index = match.index ?? 0;
    const start = Math.max(0, index - 100);
    const end = Math.min(message.length, index + match[0].length + 140);
    if (PROVIDER_ATTACHMENT_REJECTION_PATTERN.test(message.slice(start, end))) {
      return true;
    }
  }
  return false;
}

function isInvalidAttachmentProviderError(
  error: { message?: unknown; data?: unknown } | null,
): boolean {
  if (
    typeof error?.message === "string" &&
    isInvalidAttachmentProviderMessage(error.message)
  ) {
    return true;
  }
  if (error?.data === null || typeof error?.data !== "object") return false;
  const providerError = (error.data as { error?: unknown }).error;
  if (providerError === null || typeof providerError !== "object") return false;
  const details = providerError as {
    code?: unknown;
    message?: unknown;
    param?: unknown;
  };
  return (
    details.code === "invalid_value" &&
    details.param === "url" &&
    typeof details.message === "string" &&
    PROVIDER_ATTACHMENT_DOWNLOAD_FAILURE_PATTERN.test(details.message)
  );
}

export function extractRetryAfterMs(err: unknown): number | undefined {
  const wrapped = err as { lastError?: unknown; cause?: unknown } | null;
  for (const source of [err, wrapped?.lastError, wrapped?.cause]) {
    const headers = (source as { responseHeaders?: unknown } | null)
      ?.responseHeaders;
    if (!headers || typeof headers !== "object") continue;
    const ms = parseRetryAfterMs(headers as Record<string, string>);
    if (ms !== null) {
      if (ms > MAX_RETRY_AFTER_MS) {
        console.warn(
          `[classifyProviderError] Retry-After ${ms}ms exceeds cap; using ${MAX_RETRY_AFTER_MS}ms`,
        );
      }
      return Math.min(ms, MAX_RETRY_AFTER_MS);
    }
  }
  return undefined;
}

/**
 * Some provider clients keep the HTTP status only on a wrapped cause: the
 * Ollama provider wraps ollama-js's `ResponseError`, which names it
 * `status_code`. Without it a provider 500 reads as an unnamed failure.
 */
function wrappedHttpStatus(err: unknown): number | undefined {
  const seen = new Set<unknown>();
  let current: unknown = err;
  for (
    let link = 0;
    link <= DEFAULT_MAX_CAUSE_LINKS &&
    current !== null &&
    typeof current === "object" &&
    !seen.has(current);
    link += 1
  ) {
    seen.add(current);
    const { statusCode, status_code: snakeStatus } = current as {
      statusCode?: unknown;
      status_code?: unknown;
    };
    for (const status of [statusCode, snakeStatus]) {
      if (
        typeof status === "number" &&
        Number.isInteger(status) &&
        status >= 100 &&
        status <= 599
      ) {
        return status;
      }
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

// A 429 from our own daily cap must not be retagged `http_429`: the client
// renders that as a provider rate limit and hides the reset time.
export const AN_STUDIO_LIMIT_ERROR_CODE = "an_studio_limit_reached";

export function classifyProviderError(
  err: unknown,
  timedOut = false,
): ProviderErrorClassification {
  const wrapped = err as { lastError?: unknown } | null;
  const providerError = (
    wrapped?.lastError instanceof Error ? wrapped.lastError : err
  ) as {
    statusCode?: unknown;
    isRetryable?: unknown;
    message?: unknown;
    data?: unknown;
  } | null;

  const statusCode =
    typeof providerError?.statusCode === "number"
      ? providerError.statusCode
      : wrappedHttpStatus(providerError);

  const invalidAttachment =
    (statusCode === 400 || statusCode === 422) &&
    isInvalidAttachmentProviderError(providerError);

  const described = describeErrorWithCauses(err);
  const isConnectionError =
    !timedOut &&
    statusCode === undefined &&
    (isProviderConnectionErrorMessage(described) ||
      isProviderConnectionErrorMessage(
        typeof providerError?.message === "string"
          ? providerError.message
          : stringifyUnknown(providerError),
      ));

  const isBareRejection =
    statusCode === 403 &&
    providerError?.isRetryable !== false &&
    (isBareProviderRejectionMessage(described) ||
      isBareProviderRejectionMessage(
        typeof providerError?.message === "string"
          ? providerError.message
          : stringifyUnknown(providerError),
      ));

  const providerRetryable = invalidAttachment
    ? false
    : typeof providerError?.isRetryable === "boolean"
      ? providerError.isRetryable
      : isConnectionError || isBareRejection || timedOut
        ? true
        : undefined;

  const retryAfterMs = extractRetryAfterMs(err);

  const explicitCode = (err as { errorCode?: unknown } | null)?.errorCode;
  if (explicitCode === AN_STUDIO_LIMIT_ERROR_CODE) {
    return {
      errorCode: explicitCode,
      ...(statusCode !== undefined ? { statusCode } : {}),
    };
  }

  return {
    // Tag every known status as `http_<status>` (not just 401) so a rate limit
    // surfaces as `http_429`: the structured statusCode drives turn-level
    // retries, but run-level continuation keys off the errorCode. A bare 403
    // is the one status that gets a different code instead of `http_403`,
    // because that code is the client's credential-rejected signal.
    ...(invalidAttachment
      ? { errorCode: "invalid_attachment", statusCode }
      : statusCode !== undefined
        ? isBareRejection
          ? {
              errorCode: PROVIDER_TRANSIENT_REJECTION_ERROR_CODE,
              statusCode,
            }
          : { errorCode: `http_${statusCode}`, statusCode }
        : isConnectionError || timedOut
          ? { errorCode: "provider_network_error" }
          : (() => {
              const code = classifyTerminalErrorCode(described);
              return code ? { errorCode: code } : {};
            })()),
    ...(providerRetryable !== undefined ? { providerRetryable } : {}),
    ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
  };
}

/**
 * Last-resort error code for a terminal error that reached persistence with no
 * structured code. Persisting `"unknown"` is not a neutral default: the client
 * auto-recovers a fixed list of transport codes, so an unclassified transient
 * blip ends the user's chat while the identical failure carrying its real code
 * resumes. Over four days that gap was 28% of ALL production chat turns.
 *
 * The invariant is NOT "only transport failures may be named". It is: a code
 * returned here must be absent from the client's recoverable list unless a
 * fresh attempt genuinely helps. Naming a deterministic failure is what stops
 * it from reaching the user as raw provider text and hiding inside `unknown`;
 * naming it *recoverable* is what buys a retry spiral. Those are different
 * decisions, and `error-detail.spec.ts` asserts the deterministic codes below
 * stay non-recoverable.
 */
export function classifyTerminalErrorCode(
  message: string | undefined,
): string | undefined {
  if (!message) return undefined;
  const msg = message.toLowerCase();
  if (isProviderConnectionErrorMessage(msg)) return "provider_network_error";
  if (msg.includes("overloaded") || /\b529\b/.test(msg)) {
    return "overloaded_error";
  }
  if (msg.includes("too many requests") || /\b429\b/.test(msg)) {
    return "http_429";
  }
  if (
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("too much time has passed without sending any data")
  ) {
    return "timeout";
  }
  if (msg.includes("stream ended without a stop event")) {
    return "builder_gateway_network_error";
  }
  if (
    msg.includes("reasoning_effort are not supported") ||
    msg.includes("reasoning_effort to 'none'") ||
    (msg.includes("reasoning_effort") &&
      (msg.includes("tools") || msg.includes("function")))
  ) {
    return "provider_config_error";
  }
  if (msg.includes("missing authentication header") || msg === "unauthorized") {
    return "authentication_error";
  }
  if (
    /(?:err_)?ssl|tlsv?\d|tls handshake|ssl routines|econnreset|econnrefused|und_err_socket|socket hang up/i.test(
      message,
    )
  ) {
    return "provider_network_error";
  }
  if (isBuilderGatewayInternalErrorMessage(message)) {
    return BUILDER_GATEWAY_INTERNAL_ERROR_CODE;
  }
  return undefined;
}
