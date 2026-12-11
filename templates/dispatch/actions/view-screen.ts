import { defineAction, fail } from "@agent-native/core/action";
import { readAppState } from "@agent-native/core/application-state";
import { dispatchActions } from "@agent-native/dispatch/actions";
import { z } from "zod";

import listWorkspaceConnections from "./list-workspace-connections.js";

function optionalTimestamp(source: object, key: string) {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return undefined;
  const value = (source as Record<string, unknown>)[key];
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : (JSON.stringify(value) ?? "");
}

const packageViewScreen = Object.entries(dispatchActions).find(
  ([name]) => name === "view-screen",
)?.[1];

export default defineAction({
  description:
    packageViewScreen?.tool.description ??
    "See what the user is currently looking at in the dispatch UI, including navigation state, any embedded workspace app, and a compact operational summary.",
  schema: z.object({}),
  readOnly: true,
  http: false,
  mcpTool: true,
  run: async (input, context) => {
    if (!packageViewScreen) {
      fail("Dispatch package action not found: view-screen", {
        errorCode: "not_found",
        statusCode: 404,
      });
    }
    const result = await packageViewScreen.run(input, context);
    if (context?.caller === "mcp" || typeof result !== "string") {
      return result;
    }

    const navigation = await readAppState("navigation");
    if (navigation?.view !== "integrations") return result;

    if (!result.startsWith("{")) return result;
    const parsed = JSON.parse(result);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return result;
    }
    const screen = parsed as Record<string, unknown>;

    try {
      const integrations = await listWorkspaceConnections.run({
        includeDisabled: true,
      });
      screen.workspaceIntegrations = {
        providers: integrations.providers.map((provider) => ({
          id: provider.id,
          label: provider.label,
          capabilities: provider.capabilities,
          recommendedTemplateUses: provider.recommendedTemplateUses,
          readiness: provider.readiness,
        })),
        connections: integrations.connections.map((connection) => {
          const lastUsedAt = optionalTimestamp(connection, "lastUsedAt");
          return {
            id: connection.id,
            provider: connection.provider,
            label: connection.label,
            accountLabel: connection.accountLabel,
            status: connection.status,
            scopes: connection.scopes,
            allowedApps:
              connection.allowedApps.length === 0
                ? "all-apps"
                : connection.allowedApps,
            credentialRefs: connection.credentialRefs.map((ref) => ({
              key: ref.key,
              label: ref.label,
              provider: ref.provider,
              scope: ref.scope,
            })),
            lastCheckedAt: connection.lastCheckedAt,
            ...(lastUsedAt !== undefined ? { lastUsedAt } : {}),
            lastError: connection.lastError,
          };
        }),
        grants: integrations.grants,
        grantSummaries: integrations.grantSummaries,
        suggestedApps: integrations.suggestedApps,
        counts: integrations.counts,
      };
    } catch (error) {
      screen.workspaceIntegrationsError =
        error instanceof Error ? error.message : String(error);
    }

    return JSON.stringify(screen, null, 2);
  },
});
