/**
 * Contract with an OAuth relay host (`AGENT_NATIVE_OAUTH_RELAY_URL`). The
 * authorization server redirects to `{base}/callback`; the framed app collects
 * the stored result from `{base}/result` with its `state`, then redeems the
 * code against its own callback route from inside the frame.
 */

/** Query flag a start route reads to answer JSON with a relay redirect URI. */
export const OAUTH_RELAY_START_PARAM = "oauthRelay";

// The relay keys results by state, so it refuses short or unusual ones.
export const OAUTH_RELAY_STATE_PATTERN = /^[A-Za-z0-9._~-]{32,512}$/;

export interface OAuthRelayEndpoints {
  callbackUrl: string;
  resultUrl: string;
}

export function oauthRelayEndpoints(
  baseUrl: string | null | undefined,
): OAuthRelayEndpoints | null {
  const trimmed = baseUrl?.trim().replace(/\/+$/, "");
  if (!trimmed || !URL.canParse(trimmed)) return null;
  const url = new URL(trimmed);
  if (url.protocol !== "https:" || url.search || url.hash) return null;
  return {
    callbackUrl: `${trimmed}/callback`,
    resultUrl: `${trimmed}/result`,
  };
}

/** The JSON a start route answers in relay mode. */
export interface OAuthRelayStartResponse {
  authorizationUrl: string;
  state: string;
}

/** The body a framed app POSTs to its own callback route. */
export type OAuthRelayRedeemBody =
  | { state: string; code: string; iss?: string }
  | { state: string; error: string; errorDescription?: string };

export function parseOAuthRelayRedeemBody(
  value: unknown,
): OAuthRelayRedeemBody | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const state = record.state;
  if (typeof state !== "string" || !OAUTH_RELAY_STATE_PATTERN.test(state)) {
    return null;
  }
  const code = typeof record.code === "string" ? record.code : "";
  const error = typeof record.error === "string" ? record.error : "";
  if (Boolean(code) === Boolean(error)) return null;
  if (code) {
    return {
      state,
      code,
      ...(typeof record.iss === "string" && record.iss
        ? { iss: record.iss }
        : {}),
    };
  }
  return {
    state,
    error,
    ...(typeof record.errorDescription === "string" && record.errorDescription
      ? { errorDescription: record.errorDescription }
      : {}),
  };
}
