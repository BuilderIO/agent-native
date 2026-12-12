import { hasAppSecret, readAppSecretVersion } from "@agent-native/core/secrets";
import type { SerializedWorkspaceConnection } from "@agent-native/core/workspace-connections";

import {
  DBT_ENVIRONMENT_CONFIG_KEY,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
  dbtConnectionReadiness,
  hasDbtTokenRef,
  type DbtConnectionReadiness,
} from "./dbt-connection.js";

// Rows from resolveWorkspaceConnectionsForApp also carry the Analytics grant's
// token refs. Callers type rows as the serialized shape, so the grant is optional.
type DbtReadinessRow = SerializedWorkspaceConnection & {
  explicitGrant?: { credentialRefs: Array<{ key: string }> } | null;
};

// One corrupt row must not throw out of the shared status action, so a
// non-string saved ID is reported as an invalid environment ID instead.
export function rowReadiness(
  connection: DbtReadinessRow,
  tokenConfigured: boolean | null,
): DbtConnectionReadiness {
  const value = connection.config[DBT_ENVIRONMENT_CONFIG_KEY];
  // The metric query resolves the token through this connection's credential
  // references, so a row without one cannot serve a query, whatever the org holds.
  const hasTokenRef = hasDbtTokenRef(connection);
  const readiness = dbtConnectionReadiness({
    status: connection.status,
    tokenConfigured:
      tokenConfigured === null ? null : tokenConfigured && hasTokenRef,
    environmentId: typeof value === "string" ? value : null,
  });
  // Only a non-string saved value is corrupt. A blank string is missing, and the
  // readiness function reports it that way, so the two paths agree.
  if (
    readiness === "environment_missing" &&
    value !== undefined &&
    value !== null &&
    typeof value !== "string"
  ) {
    return "environment_invalid";
  }
  return readiness;
}

// A failed secret lookup is an unknown token, never a missing one, and it must
// not reject out of the shared status action.
export async function tokenConfiguredFor(
  orgId: string | null,
): Promise<boolean | null> {
  if (!orgId) return null;
  try {
    return await hasAppSecret({
      key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
      scope: "org",
      scopeId: orgId,
    });
  } catch (error) {
    console.warn("[analytics] dbt token lookup failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  }
}

export type DbtTokenState =
  | { status: "saved"; version: string }
  | { status: "missing" }
  | { status: "unknown" };

// The version changes whenever the org token is replaced, so data read with
// one token can be keyed to it. Like tokenConfiguredFor, a failed lookup is
// unknown, never missing.
export async function dbtTokenState(
  orgId: string | null,
): Promise<DbtTokenState> {
  if (!orgId) return { status: "unknown" };
  try {
    const version = await readAppSecretVersion({
      key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
      scope: "org",
      scopeId: orgId,
    });
    return version === null
      ? { status: "missing" }
      : { status: "saved", version };
  } catch (error) {
    console.warn("[analytics] dbt token lookup failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return { status: "unknown" };
  }
}

// Provider readiness across its granted rows: any ready row makes dbt ready,
// otherwise the first row's reason is reported. A null orgId means the org
// token cannot be checked, which is an error, not a missing token.
export async function dbtProviderReadiness(
  grantedConnections: DbtReadinessRow[],
  orgId: string | null,
): Promise<DbtConnectionReadiness> {
  if (grantedConnections.length === 0) return "not_connected";
  const tokenConfigured = await tokenConfiguredFor(orgId);
  const readiness = grantedConnections.map((connection) =>
    rowReadiness(connection, tokenConfigured),
  );
  const [first] = readiness;
  if (!readiness.includes("ready")) return first;
  // With several granted connections, query-dbt-semantic-metric needs an
  // explicit connectionId, so a ready row alone is not a ready provider.
  return grantedConnections.length > 1
    ? "connection_selection_required"
    : "ready";
}
