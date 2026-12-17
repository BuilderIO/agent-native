import { createProviderApiRuntime } from "@agent-native/core/provider-api";
import { getCredentialContext } from "@agent-native/core/server";
import { resolveWorkspaceConnectionCredentialForApp } from "@agent-native/core/workspace-connections";

export function createWorkspaceDatabaseRuntime(connectionId: string) {
  return createProviderApiRuntime({
    appId: "calendar-2",
    providerIds: ["notion"],
    getCredentialContext,
    resolveCredential: async (lookup) => {
      // Hybrid auth may attempt an unbound key fallback. Never let that select
      // another integration after the caller chose a particular workspace.
      if (
        !connectionId ||
        lookup.connectionId !== connectionId ||
        lookup.provider !== "notion" ||
        lookup.key !== "NOTION_API_KEY"
      ) {
        throw new Error("The selected workspace credential is unavailable.");
      }
      const resolved = await resolveWorkspaceConnectionCredentialForApp({
        appId: "calendar-2",
        provider: "notion",
        key: lookup.key,
        connectionId,
        userEmail: lookup.ctx.userEmail,
        orgId: lookup.ctx.orgId ?? null,
      });
      if (resolved.status === "missing_ref") return null;
      if (
        resolved.status !== "resolved" ||
        !resolved.value?.trim() ||
        resolved.provenance?.connectionId !== connectionId ||
        resolved.provenance.provider !== "notion"
      ) {
        throw new Error("The selected workspace credential is unavailable.");
      }
      return {
        key: lookup.key,
        value: resolved.value,
        provider: "notion",
        source: "workspace_connection",
        connectionId,
        scope: resolved.provenance.secretScope,
      };
    },
  });
}
