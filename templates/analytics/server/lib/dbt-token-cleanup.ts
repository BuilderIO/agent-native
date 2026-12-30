import {
  deleteAppSecretIfVersion,
  hasAppSecret,
  readAppSecretVersion,
} from "@agent-native/core/secrets";
import {
  listWorkspaceConnections,
  registerWorkspaceConnectionLifecycleListener,
} from "@agent-native/core/workspace-connections";

import {
  DBT_PROVIDER_ID,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
} from "./dbt-connection.js";

/**
 * Deletes the org's dbt token once no dbt row, disabled included, uses it.
 * A token kept after its last row is deleted would be reused by the next
 * setup, even for another dbt account.
 */
export async function clearUnusedDbtToken(
  orgId: string,
): Promise<"absent" | "removed" | "kept"> {
  const ref = {
    key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
    scope: "org" as const,
    scopeId: orgId,
  };
  // Read before the row check: a token saved after it belongs to a setup in
  // progress, and the versioned delete leaves that token alone.
  const version = await readAppSecretVersion(ref);
  if (version === null) return "absent";
  const remaining = await listWorkspaceConnections({
    provider: DBT_PROVIDER_ID,
    includeDisabled: true,
  });
  if (remaining.length > 0) return "kept";
  await deleteAppSecretIfVersion(ref, version);
  return (await hasAppSecret(ref)) ? "kept" : "removed";
}

// Covers deletes made in the Analytics server, the generic workspace-connection
// action included. Listeners are per process, so a delete from another app
// (Dispatch) leaves the token; get-dbt-connection then reports it as
// tokenOrphaned, the save refuses it as stale, and Disconnect removes it.
registerWorkspaceConnectionLifecycleListener(async (event) => {
  if (
    event.type === "connection-deleted" &&
    event.provider === DBT_PROVIDER_ID &&
    event.orgId
  ) {
    // The row is already deleted, so a failure here must not reject that
    // delete; Disconnect retries the cleanup on its next run.
    await clearUnusedDbtToken(event.orgId).catch((error: unknown) => {
      console.error(
        `[analytics] dbt token cleanup failed for org ${event.orgId}:`,
        error instanceof Error ? error.message : error,
      );
    });
  }
});
