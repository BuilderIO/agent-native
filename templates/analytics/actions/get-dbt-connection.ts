import { defineAction, fail } from "@agent-native/core/action";
import { dbtCloudHosts } from "@agent-native/core/provider-api";
import { hasAppSecret } from "@agent-native/core/secrets";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { resolveWorkspaceConnectionsForApp } from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { resolveOrgRole } from "../server/lib/db-admin-connections.js";
import { listOrgDbtConnections } from "../server/lib/dbt-analytics-connections.js";
import {
  DBT_BASE_URL_CONFIG_KEY,
  DBT_CONNECTION_READINESS,
  DBT_ENVIRONMENT_CONFIG_KEY,
  DBT_PROVIDER_ID,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
  dbtConnectionReadiness,
  hasDbtTokenRef,
} from "../server/lib/dbt-connection.js";
import { ANALYTICS_APP_ID } from "../server/lib/provider-credentials.js";

const CONNECTION_STATUS = [
  "connected",
  "checking",
  "needs_reauth",
  "error",
  "disabled",
] as const;

// A missing key means "not set yet"; a present non-string means the stored
// row is corrupt and must not look like an unconfigured connection.
function configString(
  connection: { config: Record<string, unknown> } | null,
  key: string,
): string | null {
  const value = connection?.config[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    fail("The saved dbt connection has an unreadable configuration.", {
      errorCode: "dbt_connection_invalid",
      statusCode: 500,
    });
  }
  return value;
}

export default defineAction({
  description:
    "Read the organization's dbt Cloud Semantic Layer connection for Analytics: status, environment ID, GraphQL URL, whether the token is saved, and `mcpUrl`, the account's dbt MCP endpoint derived from that URL (null when it does not name a dbt Cloud account host). A ready connection also gives the agent dbt's read-only MCP tools for models, lineage, and sources. `readiness` names the first missing step: ready, not_connected, token_missing, environment_missing, environment_invalid, checking, disabled, needs_reauth, or error. `connected` is true only when one connection is ready. With several, `connected` is false and top-level readiness is null: check each `connections[].readiness` and pick a `connections[].id` for query-dbt-semantic-metric. Never returns the token value. Read-only.",
  schema: z.object({}),
  outputSchema: z.object({
    connected: z.boolean(),
    readiness: z.enum(DBT_CONNECTION_READINESS).nullable(),
    connectionId: z.string().nullable(),
    status: z.enum(CONNECTION_STATUS).nullable(),
    environmentId: z.string().nullable(),
    semanticLayerBaseUrl: z.string().nullable(),
    mcpUrl: z.string().nullable(),
    tokenConfigured: z.boolean(),
    // The org token outlived every dbt row, e.g. after a failed cleanup.
    tokenOrphaned: z.boolean(),
    // A dbt row is granted to Analytics but limited to other users or groups.
    restricted: z.boolean(),
    canManage: z.boolean(),
    connections: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        status: z.enum(CONNECTION_STATUS),
        readiness: z.enum(DBT_CONNECTION_READINESS),
      }),
    ),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async (_args, ctx) => {
    const email = getRequestUserEmail() || ctx?.userEmail;
    if (!email) {
      fail("Sign in to read the dbt connection.", {
        errorCode: "authentication_required",
        statusCode: 401,
      });
    }
    const orgId = getRequestOrgId() || ctx?.orgId;
    if (!orgId) {
      fail("An active organization is required to read the dbt connection.", {
        errorCode: "organization_required",
        statusCode: 403,
      });
    }

    const [connections, tokenConfigured, role] = await Promise.all([
      resolveWorkspaceConnectionsForApp({
        appId: ANALYTICS_APP_ID,
        provider: DBT_PROVIDER_ID,
        includeDisabled: true,
      }),
      hasAppSecret({
        key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
        scope: "org",
        scopeId: orgId,
      }),
      resolveOrgRole(email, orgId),
    ]);
    const listed = connections.map((connection) => {
      const environmentId = configString(
        connection,
        DBT_ENVIRONMENT_CONFIG_KEY,
      );
      return {
        connection,
        environmentId,
        readiness: dbtConnectionReadiness({
          status: connection.status,
          // The metric query resolves the token through this row's credential
          // reference, so a row without it cannot serve a query.
          tokenConfigured: tokenConfigured && hasDbtTokenRef(connection),
          environmentId,
        }),
      };
    });
    // With several connections the caller must pick one by id, so the
    // top-level fields stay null rather than describing an arbitrary row.
    const selected = listed.length === 1 ? listed[0] : null;
    // A row this user cannot see still owns the token and blocks Disconnect,
    // so check the whole org.
    const { orgRows, analyticsRows } = await listOrgDbtConnections();
    const visibleIds = new Set(connections.map((connection) => connection.id));
    const tokenOrphaned =
      tokenConfigured && listed.length === 0 && orgRows.length === 0;
    const restricted = analyticsRows.some((row) => !visibleIds.has(row.id));
    const semanticLayerBaseUrl = selected
      ? configString(selected.connection, DBT_BASE_URL_CONFIG_KEY)
      : null;

    return {
      connected: selected?.readiness === "ready",
      readiness:
        listed.length === 0 ? "not_connected" : (selected?.readiness ?? null),
      connectionId: selected?.connection.id ?? null,
      status: selected?.connection.status ?? null,
      environmentId: selected?.environmentId ?? null,
      semanticLayerBaseUrl,
      mcpUrl: dbtCloudHosts(semanticLayerBaseUrl)?.mcpUrl ?? null,
      tokenConfigured,
      tokenOrphaned,
      restricted,
      canManage: role === "owner" || role === "admin",
      connections: listed.map(({ connection, readiness }) => ({
        id: connection.id,
        label: connection.label,
        status: connection.status,
        readiness,
      })),
    };
  },
});
