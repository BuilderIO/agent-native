import { trackingIdentityProperties } from "../observability/tracking-identity.js";
import { getRequestContext } from "../server/request-context.js";
import { track } from "../tracking/registry.js";

export const CREDENTIAL_FALLBACK_EVENT = "credential_fallback_used";

/**
 * Each value is one implicit fallback slated for removal. The event's counts
 * decide when a fallback can go, so a value is deleted with its fallback.
 */
export type CredentialFallback =
  | "provider-key-instead-of-oauth"
  | "provider-secondary-key-name"
  | "provider-app-local-store"
  | "provider-first-oauth-account"
  | "google-sheets-legacy-account"
  | "bigquery-service-account-after-oauth"
  | "prometheus-no-auth"
  | "github-gh-token-env"
  | "hubspot-key-alias"
  | "alternate-client-pair"
  | "gemini-key-alias"
  | "legacy-settings-credential"
  | "legacy-workspace-row"
  | "solo-row"
  | "credential-choice-other-side"
  | "deploy-env"
  | "vault-org"
  | "personal-run-org"
  | "builder-key-pair"
  | "builder-org-grant-after-personal"
  | "builder-rejected-pair-skipped"
  | "owner-key-legacy-setting"
  | "owner-key-rejected-skipped"
  | "unmarked-connection-ref"
  | "mcp-dynamic-registration";

const reportedByRequest = new WeakMap<object, Set<string>>();

export function recordCredentialFallback(
  fallback: CredentialFallback,
  details: { name: string; answeredBy?: string; provider?: string },
): void {
  const dedupeKey = `${fallback}:${details.provider ?? ""}:${details.name}`;
  const request = getRequestContext();
  if (request) {
    const reported = reportedByRequest.get(request) ?? new Set<string>();
    if (reported.has(dedupeKey)) return;
    reported.add(dedupeKey);
    reportedByRequest.set(request, reported);
  }
  track(CREDENTIAL_FALLBACK_EVENT, {
    ...trackingIdentityProperties(),
    fallback,
    credential_name: details.name,
    ...(details.answeredBy && details.answeredBy !== details.name
      ? { answered_by: details.answeredBy }
      : {}),
    ...(details.provider ? { provider: details.provider } : {}),
  });
}
