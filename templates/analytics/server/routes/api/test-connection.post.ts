import { privilegedRequestRefusal, readBody } from "@agent-native/core/server";
import { resolveWorkspaceConnectionForApp } from "@agent-native/core/workspace-connections";
import { defineEventHandler, setResponseStatus } from "h3";

import { fetchConfiguredEndpoint } from "../../lib/configured-endpoint-fetch";
import {
  assertCredentialCanReachEndpoint,
  resolveCredential,
  getCredentialContextFromEvent,
  resolveCredentialDetailed,
  withRequestContextFromEvent,
} from "../../lib/credentials";
import { executeProviderApiRequest } from "../../lib/provider-api";
import {
  BUILDER_ANALYTICS_CREDENTIAL_KEYS,
  CLAY_ANALYTICS_CREDENTIAL_KEYS,
  HUBSPOT_ANALYTICS_CREDENTIAL_KEYS,
  resolveAnalyticsGongCredentials,
  resolveAnalyticsProviderCredential,
} from "../../lib/provider-credentials";

type ProviderApiConnectionResponse = {
  response?: {
    ok?: boolean;
    status?: number;
    text?: string;
    json?: unknown;
  };
};

function providerApiConnectionResult(
  provider: string,
  result: unknown,
): { ok: boolean; error?: string } {
  const response = (result as ProviderApiConnectionResponse).response;
  if (response?.ok) return { ok: true };

  const detail =
    response?.text?.trim() ||
    (response?.json === undefined ? "" : JSON.stringify(response.json));
  const status = response?.status ?? "unknown";
  return {
    ok: false,
    error: `${provider} API error ${status}${detail ? `: ${detail}` : ""}`,
  };
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { source } = body as { source?: string };

  if (!source) {
    return { ok: false, error: "Missing 'source' parameter" };
  }

  // A test sends the saved credential to the provider.
  const caller = await getCredentialContextFromEvent(event);
  if (caller) {
    const privilegedRefusal = privilegedRequestRefusal(event, caller.userEmail);
    if (privilegedRefusal) return { ok: false, ...privilegedRefusal };
  }

  const result = await withRequestContextFromEvent(event, async (ctx) => {
    try {
      switch (source) {
        case "bigquery": {
          const creds = await resolveCredential(
            "GOOGLE_APPLICATION_CREDENTIALS_JSON",
            ctx,
          );
          const project = await resolveCredential("BIGQUERY_PROJECT_ID", ctx);
          const oauthCredential = creds
            ? null
            : await resolveAnalyticsProviderCredential({
                provider: "bigquery",
                keys: [],
                ctx,
              });
          if ((!creds && !oauthCredential) || !project)
            return { ok: false, error: "Missing credentials" };
          const { runQuery } = await import("../../lib/bigquery");
          await runQuery("SELECT 1 AS test");
          return { ok: true };
        }

        case "google-analytics": {
          const creds = await resolveCredential(
            "GOOGLE_APPLICATION_CREDENTIALS_JSON",
            ctx,
          );
          const propertyId = await resolveCredential("GA4_PROPERTY_ID", ctx);
          if (!creds || !propertyId)
            return { ok: false, error: "Missing credentials" };
          const { testConnection } = await import("../../lib/google-analytics");
          return await testConnection();
        }

        case "amplitude": {
          const apiKey = await resolveCredential("AMPLITUDE_API_KEY", ctx);
          const secretKey = await resolveCredential(
            "AMPLITUDE_SECRET_KEY",
            ctx,
          );
          if (!apiKey || !secretKey)
            return { ok: false, error: "Missing credentials" };
          const { testConnection } = await import("../../lib/amplitude");
          return await testConnection();
        }

        case "mixpanel": {
          const projectId = await resolveCredential("MIXPANEL_PROJECT_ID", ctx);
          const sa = await resolveCredential("MIXPANEL_SERVICE_ACCOUNT", ctx);
          if (!projectId || !sa)
            return { ok: false, error: "Missing credentials" };
          const result = await executeProviderApiRequest({
            provider: "mixpanel",
            method: "GET",
            path: "/events/top",
            query: {
              type: "general",
              limit: 1,
              project_id: "{projectId}",
            },
          });
          return providerApiConnectionResult("Mixpanel", result);
        }

        case "posthog": {
          const apiKey = await resolveCredential("POSTHOG_API_KEY", ctx);
          const projectId = await resolveCredential("POSTHOG_PROJECT_ID", ctx);
          if (!apiKey || !projectId)
            return { ok: false, error: "Missing credentials" };
          const result = await executeProviderApiRequest({
            provider: "posthog",
            method: "GET",
            path: "/api/projects/{projectId}/",
          });
          return providerApiConnectionResult("PostHog", result);
        }

        case "builder": {
          const credential = await resolveAnalyticsProviderCredential({
            provider: "builder",
            keys: BUILDER_ANALYTICS_CREDENTIAL_KEYS,
            ctx,
          });
          const key = credential?.value;
          if (!key)
            return {
              ok: false,
              error: "Missing Builder.io public API key",
            };
          const url = new URL(
            "https://cdn.builder.io/api/v3/content/blog-article",
          );
          url.searchParams.set("apiKey", key);
          url.searchParams.set("limit", "1");
          url.searchParams.set("fields", "id");
          const res = await fetch(url);
          if (!res.ok)
            return { ok: false, error: "Invalid Builder.io API key" };
          return { ok: true };
        }

        case "postgresql": {
          const url = await resolveCredential("POSTGRES_URL", ctx);
          if (!url) return { ok: false, error: "Missing connection URL" };
          const { testConnection } = await import("../../lib/postgres");
          return await testConnection();
        }

        case "stripe": {
          const key = await resolveCredential("STRIPE_SECRET_KEY", ctx);
          if (!key) return { ok: false, error: "Missing secret key" };
          const res = await fetch("https://api.stripe.com/v1/balance", {
            headers: { Authorization: `Bearer ${key}` },
          });
          if (!res.ok) return { ok: false, error: "Invalid API key" };
          return { ok: true };
        }

        case "clay": {
          const credential = await resolveAnalyticsProviderCredential({
            provider: "clay",
            keys: CLAY_ANALYTICS_CREDENTIAL_KEYS,
            ctx,
          });
          const key = credential?.value;
          if (!key) return { ok: false, error: "Missing Clay Public API key" };
          const res = await fetch("https://api.clay.com/public/v0/me", {
            headers: { "clay-api-key": key },
          });
          if (!res.ok) return { ok: false, error: "Invalid Clay API key" };
          return { ok: true };
        }

        case "hubspot": {
          const credential = await resolveAnalyticsProviderCredential({
            provider: "hubspot",
            keys: HUBSPOT_ANALYTICS_CREDENTIAL_KEYS,
            ctx,
          });
          const token = credential?.value;
          if (!token) return { ok: false, error: "Missing HubSpot token" };
          const res = await fetch(
            "https://api.hubapi.com/crm/v3/objects/contacts?limit=1",
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          if (!res.ok) return { ok: false, error: "Invalid access token" };
          return { ok: true };
        }

        case "github": {
          const { getGitHubAccessToken } =
            await import("../../lib/github-oauth");
          const { token } = await getGitHubAccessToken(ctx);
          if (!token) return { ok: false, error: "Missing token" };
          const res = await fetch("https://api.github.com/user", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) return { ok: false, error: "Invalid token" };
          return { ok: true };
        }

        case "jira": {
          const workspaceConnection = await resolveWorkspaceConnectionForApp({
            appId: "analytics",
            provider: "jira",
            requireConnected: true,
          });
          if (workspaceConnection.available) {
            const { getProjects } = await import("../../lib/jira");
            await getProjects();
            return { ok: true };
          }
          const baseUrl = await resolveCredential("JIRA_BASE_URL", ctx);
          const email = await resolveCredential("JIRA_USER_EMAIL", ctx);
          const token = await resolveCredential("JIRA_API_TOKEN", ctx);
          if (!baseUrl || !email || !token)
            return { ok: false, error: "Missing credentials" };
          return { ok: true };
        }

        case "sentry": {
          const token = await resolveCredential("SENTRY_AUTH_TOKEN", ctx);
          if (!token) return { ok: false, error: "Missing auth token" };
          const res = await fetch("https://sentry.io/api/0/organizations/", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) return { ok: false, error: "Invalid auth token" };
          return { ok: true };
        }

        case "grafana": {
          const url = await resolveCredentialDetailed("GRAFANA_URL", ctx);
          const token = await resolveCredentialDetailed(
            "GRAFANA_API_TOKEN",
            ctx,
          );
          if (!url || !token)
            return { ok: false, error: "Missing credentials" };
          assertCredentialCanReachEndpoint(url, token, "GRAFANA_API_TOKEN");
          const res = await fetchConfiguredEndpoint(
            "grafana",
            url.value,
            "/api/org",
            {
              headers: { Authorization: `Bearer ${token.value}` },
            },
          );
          if (!res.ok) return { ok: false, error: "Connection failed" };
          return { ok: true };
        }

        case "gcloud": {
          const creds = await resolveCredential(
            "GOOGLE_APPLICATION_CREDENTIALS_JSON",
            ctx,
          );
          if (!creds) return { ok: false, error: "Missing credentials" };
          return { ok: true };
        }

        case "slack": {
          const token = await resolveCredential("SLACK_BOT_TOKEN", ctx);
          if (!token) return { ok: false, error: "Missing token" };
          const res = await fetch("https://slack.com/api/auth.test", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await res.json();
          if (!data.ok)
            return { ok: false, error: data.error || "Invalid token" };
          return { ok: true };
        }

        case "notion": {
          const key = await resolveCredential("NOTION_API_KEY", ctx);
          if (!key) return { ok: false, error: "Missing API key" };
          const res = await fetch("https://api.notion.com/v1/users/me", {
            headers: {
              Authorization: `Bearer ${key}`,
              "Notion-Version": "2022-06-28",
            },
          });
          if (!res.ok) return { ok: false, error: "Invalid API key" };
          return { ok: true };
        }

        case "twitter": {
          const token = await resolveCredential("TWITTER_BEARER_TOKEN", ctx);
          if (!token) return { ok: false, error: "Missing API key" };
          const { testXApiKey } = await import("../../lib/x-api");
          const { credits } = await testXApiKey(token);
          return { ok: true, credits };
        }

        case "youtube": {
          const key = await resolveCredential("YOUTUBE_API_KEY", ctx);
          if (!key) return { ok: false, error: "Missing API key" };
          const { testYouTubeApiKey } = await import("../../lib/youtube");
          await testYouTubeApiKey(key);
          return { ok: true };
        }

        case "pylon": {
          const key = await resolveCredential("PYLON_API_KEY", ctx);
          if (!key) return { ok: false, error: "Missing API key" };
          return { ok: true };
        }

        case "commonroom": {
          const key = await resolveCredential("COMMONROOM_API_TOKEN", ctx);
          if (!key) return { ok: false, error: "Missing API key" };
          return { ok: true };
        }

        case "dataforseo": {
          const login = await resolveCredential("DATAFORSEO_LOGIN", ctx);
          const password = await resolveCredential("DATAFORSEO_PASSWORD", ctx);
          if (!login || !password)
            return { ok: false, error: "Missing credentials" };
          return { ok: true };
        }

        case "gong": {
          const credentials = await resolveAnalyticsGongCredentials({ ctx });
          const endpoint = (await resolveCredentialDetailed(
            "GONG_API_BASE",
            ctx,
          )) ?? {
            value: "https://api.gong.io/v2",
            scope: "deployment",
          };
          if (!credentials) return { ok: false, error: "Missing credentials" };
          for (const credential of credentials.sources) {
            assertCredentialCanReachEndpoint(
              endpoint,
              credential,
              credential.key,
            );
          }
          const auth = `Basic ${Buffer.from(
            `${credentials.accessKey}:${credentials.accessSecret}`,
          ).toString("base64")}`;
          const res = await fetchConfiguredEndpoint(
            "gong",
            endpoint.value,
            "/users?limit=1",
            {
              headers: { Authorization: auth },
            },
          );
          if (!res.ok) return { ok: false, error: "Invalid credentials" };
          return { ok: true };
        }

        case "prometheus": {
          const url = await resolveCredential("PROMETHEUS_URL", ctx);
          if (!url) return { ok: false, error: "Missing Prometheus URL" };
          const { testConnection } = await import("../../lib/prometheus");
          return await testConnection();
        }

        default:
          return { ok: false, error: `Unknown source: ${source}` };
      }
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "statusCode" in err &&
        typeof err.statusCode === "number"
      ) {
        setResponseStatus(event, err.statusCode);
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Connection test failed",
      };
    }
  });

  if (result === null) {
    return { ok: false, error: "Sign in to test data sources." };
  }
  return result;
});
