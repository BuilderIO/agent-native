import { getQuery, getRequestHeader, readBody, type H3Event } from "h3";

import { getAppConfig } from "../app-config/index.js";
import {
  OAUTH_RELAY_START_PARAM,
  oauthRelayEndpoints,
  parseOAuthRelayRedeemBody,
  type OAuthRelayEndpoints,
  type OAuthRelayRedeemBody,
} from "../shared/oauth-relay.js";

export function getOAuthRelayEndpoints(): OAuthRelayEndpoints | null {
  return oauthRelayEndpoints(getAppConfig().integrations.oauthRelayUrl);
}

export type OAuthRelayStartRequest =
  | { requested: false }
  | { requested: true; endpoints: OAuthRelayEndpoints | null };

/**
 * A start route asked for relay mode answers JSON and uses the relay callback
 * as its redirect URI. `endpoints: null` means the client asked for a relay
 * this deployment does not have; refuse rather than fall back to a redirect
 * the framed caller cannot follow.
 */
export function readOAuthRelayStartRequest(
  event: H3Event,
): OAuthRelayStartRequest {
  if (getQuery(event)[OAUTH_RELAY_START_PARAM] !== "1") {
    return { requested: false };
  }
  return { requested: true, endpoints: getOAuthRelayEndpoints() };
}

/**
 * The relay redeem is a credentialed `fetch` from the app's own frame. Unlike
 * the GET callbacks it has no top-level navigation to allow, so only an
 * explicit same-origin request passes.
 */
export function isSameOriginOAuthRelayRedeem(event: H3Event): boolean {
  const fetchSite = getRequestHeader(event, "sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin";
  const origin = getRequestHeader(event, "origin");
  const host = getRequestHeader(event, "host");
  if (!origin || !host || !URL.canParse(origin)) return false;
  return new URL(origin).host === host;
}

export async function readOAuthRelayRedeemBody(
  event: H3Event,
): Promise<OAuthRelayRedeemBody | null> {
  let body: unknown;
  try {
    body = await readBody(event);
  } catch {
    // coercion-ok: an unreadable body is refused as a malformed redeem.
    return null;
  }
  return parseOAuthRelayRedeemBody(body);
}
