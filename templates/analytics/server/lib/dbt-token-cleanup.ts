import { deleteAppSecret, hasAppSecret } from "@agent-native/core/secrets";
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
 * Returns true when no token is left. A token kept after its last row is
 * deleted would be reused by the next setup, even for another dbt account.
 */
export async function clearUnusedDbtToken(orgId: string): Promise<boolean> {
  const remaining = await listWorkspaceConnections({
    provider: DBT_PROVIDER_ID,
    includeDisabled: true,
  });
  if (remaining.length > 0) return false;
  const ref = {
    key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
    scope: "org" as const,
    scopeId: orgId,
  };
  await deleteAppSecret(ref);
  return !(await hasAppSecret(ref));
}

// Any delete path counts, the generic workspace-connection action included.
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
