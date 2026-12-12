import { defineAction, fail } from "@agent-native/core/action";
import {
  hasAppSecret,
  listAppSecretSummaries,
} from "@agent-native/core/secrets";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  resolveWorkspaceConnectionsForApp,
  upsertWorkspaceConnection,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import { requireAnalyticsAdminContext } from "../server/lib/db-admin-connections.js";
import { listOrgDbtConnections } from "../server/lib/dbt-analytics-connections.js";
import {
  DBT_BASE_URL_CONFIG_KEY,
  DBT_CONNECTION_LABEL,
  DBT_ENVIRONMENT_CONFIG_KEY,
  DBT_PROVIDER_ID,
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
  validateEnvironmentId,
  validateSemanticLayerBaseUrl,
} from "../server/lib/dbt-connection.js";
import { clearUnusedDbtToken } from "../server/lib/dbt-token-cleanup.js";
import { ANALYTICS_APP_ID } from "../server/lib/provider-credentials.js";

// The account a Semantic Layer URL belongs to; one org token serves one account.
// An account host names the account before `semantic-layer`
// (`ab123.semantic-layer.us1.dbt.com`). A shared host such as
// `semantic-layer.cloud.getdbt.com` serves every account, so only its
// environment tells the accounts apart.
function accountKey(url: unknown, environmentId: unknown): string | null {
  if (typeof url !== "string" || !URL.canParse(url.trim())) return null;
  const host = new URL(url.trim()).host.toLowerCase();
  return host.split(".").indexOf("semantic-layer") > 0
    ? host
    : `${host}#${String(environmentId ?? "").trim()}`;
}

// With no dbt row left, the saved token may be a previous account's, left by a
// failed cleanup. A setup then needs a token saved during this setup.
const FRESH_TOKEN_WINDOW_MS = 15 * 60_000;

function rowAccountKey(row: { config: Record<string, unknown> }) {
  return accountKey(
    row.config[DBT_BASE_URL_CONFIG_KEY],
    row.config[DBT_ENVIRONMENT_CONFIG_KEY],
  );
}

// upsertWorkspaceConnection replaces these lists and account fields outright,
// so anything omitted here is reset on every save.
function connectionFields(
  existing:
    | Awaited<ReturnType<typeof resolveWorkspaceConnectionsForApp>>[number]
    | undefined,
) {
  return {
    ...(existing ? { id: existing.id } : {}),
    provider: DBT_PROVIDER_ID,
    label: existing?.label ?? DBT_CONNECTION_LABEL,
    accountId: existing?.accountId ?? null,
    accountLabel: existing?.accountLabel ?? null,
    scopes: existing?.scopes ?? [],
    allowedApps: existing?.allowedApps ?? [ANALYTICS_APP_ID],
    allowedUsers: existing?.allowedUsers ?? [],
    allowedUserGroups: existing?.allowedUserGroups ?? [],
  };
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Save the organization's dbt Cloud Semantic Layer connection for Analytics: environment ID and GraphQL URL. The token is not an input; save it first as the org secret DBT_SEMANTIC_LAYER_TOKEN. Requires an organization owner or admin. The dbt account cannot change; to switch, run disconnect-dbt-connection first. Keeps the connection's app access, scopes, and groups.",
  schema: z.object({
    environmentId: z
      .string()
      .describe("dbt environment ID that holds the approved definitions."),
    semanticLayerBaseUrl: z
      .string()
      .describe("HTTPS Semantic Layer GraphQL URL on dbt.com or getdbt.com."),
    checkOnly: z
      .boolean()
      .optional()
      .describe(
        "Run every check except the saved-token check and save nothing; with no dbt connection left, it also deletes the unused org token so a new one can be entered. Returns { checked: true }.",
      ),
  }),
  outputSchema: z.union([
    z.object({ checked: z.literal(true) }),
    z.object({
      connectionId: z.string(),
      status: z.string(),
      environmentId: z.string(),
      semanticLayerBaseUrl: z.string(),
    }),
  ]),
  mcpTool: false,
  run: async (input, ctx) => {
    const admin = await requireAnalyticsAdminContext({
      userEmail: getRequestUserEmail() || ctx?.userEmail,
      orgId: getRequestOrgId() || ctx?.orgId || null,
    });

    const environment = validateEnvironmentId(input.environmentId);
    if (!environment.ok) {
      fail(environment.message, {
        errorCode: "dbt_environment_invalid",
        statusCode: 400,
      });
    }
    const baseUrl = validateSemanticLayerBaseUrl(input.semanticLayerBaseUrl);
    if (!baseUrl.ok) {
      fail(baseUrl.message, {
        errorCode: "dbt_base_url_invalid",
        statusCode: 400,
      });
    }

    // Save only writes to a row this caller can use. With several such rows there
    // is no single target, so refuse rather than overwrite whichever lists first.
    const visible = await resolveWorkspaceConnectionsForApp({
      appId: ANALYTICS_APP_ID,
      provider: DBT_PROVIDER_ID,
      includeDisabled: true,
    });
    // A row granted to Analytics that this caller cannot use would be duplicated by
    // a new row. Rows granted only to other apps do not block setup here.
    const { orgRows, analyticsRows } = await listOrgDbtConnections();
    if (visible.length === 0 && analyticsRows.length > 0) {
      fail(
        "A dbt connection already exists for this organization that you cannot manage. Ask an organization admin to change it in Settings → Integrations.",
        { errorCode: "dbt_connection_restricted", statusCode: 409 },
      );
    }
    if (visible.length > 1) {
      fail(
        "Several dbt connections are granted to Analytics. Choose one in Settings → Integrations before saving.",
        { errorCode: "dbt_connection_ambiguous", statusCode: 409 },
      );
    }
    const existing = visible.length === 1 ? visible[0] : undefined;

    const tokenRef = {
      key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
      scope: "org" as const,
      scopeId: admin.orgId,
    };
    const newAccount = accountKey(baseUrl.value, environment.value);

    // The token is org-wide and belongs to one dbt account, so every dbt row
    // stays on that account. Moving a row would send the saved token to the
    // new account, or a new token to rows still on the old one.
    if (existing && rowAccountKey(existing) !== newAccount) {
      fail(
        newAccount?.includes("#")
          ? "On a shared dbt host the environment identifies the dbt account, so this connection's environment cannot change. Disconnect dbt in Settings → Integrations → dbt Cloud, then set it up again."
          : "This dbt connection belongs to a different dbt account. Disconnect dbt in Settings → Integrations → dbt Cloud, then set it up again for the new account.",
        { errorCode: "dbt_account_locked", statusCode: 409 },
      );
    }
    // Another app's row counts, disabled too, since re-enabling it would send
    // the token.
    const otherAccount = orgRows.find(
      (row) => row.id !== existing?.id && rowAccountKey(row) !== newAccount,
    );
    if (otherAccount) {
      fail(
        "Another dbt connection in this organization uses its dbt token for a different dbt account. Disconnect it in Settings → Integrations before connecting this account.",
        { errorCode: "dbt_token_shared", statusCode: 409 },
      );
    }
    // The UI writes the org token before saving, so it checks first: a save
    // refused here after that write would leave a replaced token behind.
    if (input.checkOnly) {
      if (orgRows.length === 0 && !(await clearUnusedDbtToken(admin.orgId))) {
        fail("The previous dbt token could not be removed. Try again.", {
          errorCode: "dbt_token_cleanup_failed",
          statusCode: 500,
        });
      }
      return { checked: true as const };
    }

    const tokenConfigured = await hasAppSecret(tokenRef);
    if (!tokenConfigured) {
      fail(
        "Save the dbt Semantic Layer token in Settings before connecting dbt Cloud.",
        { errorCode: "dbt_token_required", statusCode: 409 },
      );
    }
    if (orgRows.length === 0) {
      const saved = (await listAppSecretSummaries("org", admin.orgId)).find(
        (summary) => summary.key === DBT_SEMANTIC_LAYER_TOKEN_KEY,
      );
      if (!saved || Date.now() - saved.updatedAt > FRESH_TOKEN_WINDOW_MS) {
        fail(
          "No dbt connection uses the saved dbt token, so it may belong to a previous dbt account. Enter the token again in Settings → Integrations → dbt Cloud.",
          { errorCode: "dbt_token_stale", statusCode: 409 },
        );
      }
    }

    const connection = await upsertWorkspaceConnection({
      ...connectionFields(existing),
      status: "connected",
      config: {
        [DBT_BASE_URL_CONFIG_KEY]: baseUrl.value,
        [DBT_ENVIRONMENT_CONFIG_KEY]: environment.value,
      },
      credentialRefs: [
        {
          key: DBT_SEMANTIC_LAYER_TOKEN_KEY,
          scope: "org",
          provider: DBT_PROVIDER_ID,
        },
      ],
    });

    return {
      connectionId: connection.id,
      status: connection.status,
      environmentId: environment.value,
      semanticLayerBaseUrl: baseUrl.value,
    };
  },
});
