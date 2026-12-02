import {
  getWorkspaceConnectionProvider,
  type WorkspaceConnectionProvider,
} from "./catalog.js";

/**
 * Google services one account connects together. Each is its own catalog
 * provider so an app asks for readiness in its own terms, but they share one
 * `google` token row per account: one consent can cover all of them.
 */
export const GOOGLE_SUITE_PROVIDER_IDS = [
  "gmail",
  "google_calendar",
  "google_drive",
] as const;

export type GoogleSuiteProviderId = (typeof GOOGLE_SUITE_PROVIDER_IDS)[number];

/** What Mail and Calendar ask for together when nothing narrower is named. */
export const GOOGLE_SUITE_DEFAULT_PROVIDER_IDS = [
  "gmail",
  "google_calendar",
] as const satisfies readonly GoogleSuiteProviderId[];

export function isGoogleSuiteProviderId(
  value: unknown,
): value is GoogleSuiteProviderId {
  return (
    typeof value === "string" &&
    (GOOGLE_SUITE_PROVIDER_IDS as readonly string[]).includes(value)
  );
}

/** Google returns `email`/`profile` as URLs; the catalog writes them short. */
export function normalizeGoogleScope(scope: string): string {
  if (scope === "https://www.googleapis.com/auth/userinfo.email")
    return "email";
  if (scope === "https://www.googleapis.com/auth/userinfo.profile")
    return "profile";
  return scope;
}

function suiteProvider(id: GoogleSuiteProviderId) {
  const provider = getWorkspaceConnectionProvider(id);
  const oauth = provider?.oauth;
  if (!provider || !oauth) {
    throw new Error(`Google suite provider ${id} has no OAuth definition.`);
  }
  return { provider, oauth };
}

/** Scopes a connection must hold to count as connected, as the catalog names them. */
export function googleProviderRequiredScopes(
  provider: WorkspaceConnectionProvider,
): string[] {
  const oauth = provider.oauth;
  if (!oauth) return [];
  return [...(oauth.requiredScopes ?? oauth.scopes)];
}

/**
 * Parse a `suite` request value (`gmail,google_calendar`). Returns `null`
 * when it names anything outside the Google suite, so a request can never
 * widen consent to a scope the catalog does not list for one of these services.
 */
export function parseGoogleSuiteProviderIds(
  value: unknown,
): GoogleSuiteProviderId[] | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 256) return null;
  const ids = value.split(/[\s,]+/).filter(Boolean);
  if (ids.length === 0 || new Set(ids).size !== ids.length) return null;
  return ids.every(isGoogleSuiteProviderId) ? ids : null;
}

/**
 * Every scope the named suite services need, in catalog order. A consent that
 * requests these once lets each service connect without asking again.
 */
export function googleSuiteScopes(
  ids: readonly GoogleSuiteProviderId[],
): string[] {
  const scopes: string[] = [];
  for (const id of ids) {
    for (const scope of suiteProvider(id).oauth.scopes) {
      if (!scopes.includes(scope)) scopes.push(scope);
    }
  }
  return scopes;
}

/** True when `scopes` only names scopes the Google suite services list. */
export function isGoogleSuiteScopeSet(scopes: readonly string[]): boolean {
  const known = new Set(googleSuiteScopes(GOOGLE_SUITE_PROVIDER_IDS));
  return scopes.every((scope) => known.has(scope));
}

export interface GoogleSuiteServiceGrant {
  id: GoogleSuiteProviderId;
  provider: WorkspaceConnectionProvider;
  /** Catalog scopes for this service the account holds. */
  scopes: string[];
  /** Required scopes the account does not hold yet. */
  missingScopes: string[];
}

/**
 * Where an account stands for each suite service given the scopes its token
 * holds. A service is connected when no required scope is missing.
 */
export function googleSuiteGrants(
  heldScopes: Iterable<string>,
): GoogleSuiteServiceGrant[] {
  const held = new Set([...heldScopes].map(normalizeGoogleScope));
  return GOOGLE_SUITE_PROVIDER_IDS.map((id) => {
    const { provider, oauth } = suiteProvider(id);
    const scopes = oauth.scopes.filter((scope) =>
      held.has(normalizeGoogleScope(scope)),
    );
    const missingScopes = googleProviderRequiredScopes(provider).filter(
      (scope) => !held.has(normalizeGoogleScope(scope)),
    );
    return { id, provider, scopes, missingScopes };
  });
}
