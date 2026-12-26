/**
 * Framework-level secret registrations.
 *
 * Side-effect module — imported by the core-routes plugin at boot so the
 * sidebar settings UI and the `/_agent-native/secrets` list route surface the
 * relevant keys in every template.
 *
 * Each call uses a `getRequiredSecret` guard so a template that has already
 * registered the same key (often with stricter settings like `required: true`)
 * wins — the framework registration is a fallback, not an override.
 *
 * OPENAI_API_KEY is optional framework-wide because it enables the shared
 * realtime speech-to-speech agent mode. Templates can pre-register the same
 * key with stricter requirements; the guard below preserves their definition.
 */

import { publicFrameworkPath } from "../server/framework-route-prefix.js";
import { GEMINI_API_KEY } from "./key-aliases.js";
import {
  getRequiredSecret,
  registerRequiredSecret,
  registerSecretUsage,
  type SecretUsage,
  type SecretValidator,
  type ValidatorResult,
} from "./register.js";

// Timeout, too-early and rate-limit answers say nothing about the key.
const TRANSIENT_STATUSES = new Set([408, 425, 429]);

/**
 * Reads a provider's answer to a key check. Only an authentication refusal
 * means the key is wrong; a rate limit or provider outage says nothing about
 * the key, so it is a retryable "could not verify" instead of a rejection.
 */
export async function providerKeyCheckResult(
  provider: string,
  response: Response,
  options: { acceptForbidden?: (body: string) => boolean } = {},
): Promise<ValidatorResult> {
  if (response.ok) return { ok: true };
  if (TRANSIENT_STATUSES.has(response.status) || response.status >= 500) {
    return {
      ok: false,
      retryable: true,
      error: `${provider} could not verify the key right now (HTTP ${response.status}). Try again in a moment.`,
    };
  }
  if (response.status === 403 && options.acceptForbidden) {
    let body: string;
    try {
      body = await response.text();
    } catch {
      // The body decides between a restricted key and a rejected one, so an
      // unreadable one has not judged the key.
      return {
        ok: false,
        retryable: true,
        error: `${provider} could not verify the key right now (its answer could not be read). Try again in a moment.`,
      };
    }
    if (options.acceptForbidden(body)) return { ok: true };
  }
  return {
    ok: false,
    error: `${provider} rejected the key (HTTP ${response.status}).`,
  };
}

/**
 * OpenAI project keys can be restricted so they may call models but not list
 * them; `/v1/models` then answers 403 with the missing `api.model.read`
 * scope even though the key authenticates and works for chat.
 */
function isOpenAiMissingModelReadScope(body: string): boolean {
  return /api\.model\.read/i.test(body);
}

/**
 * What the framework itself uses each key for, in every app. Recorded apart
 * from the registrations so a template that registers the same key keeps
 * these. A provider key's model use is derived from the engine registry at
 * read time, so it is not listed here.
 */
const FRAMEWORK_SECRET_USAGE: Record<string, SecretUsage[]> = {
  OPENAI_API_KEY: [
    {
      feature: "Realtime voice",
      effectWhenRemoved:
        "Uses Builder.io when it's connected, otherwise stops.",
    },
    {
      feature: "Voice input",
      effectWhenRemoved:
        "Uses another voice provider, or stops if none is set up.",
    },
  ],
  GROQ_API_KEY: [
    {
      feature: "Voice input",
      effectWhenRemoved:
        "Uses another voice provider, or stops if none is set up.",
    },
  ],
  [GEMINI_API_KEY]: [
    {
      feature: "Voice input",
      effectWhenRemoved:
        "Uses another voice provider, or stops if none is set up.",
    },
  ],
  JEV_API_KEY: [
    {
      feature: "Tool selection",
      effectWhenRemoved: "The agent picks tools without the decision model.",
    },
  ],
  POSTHOG_API_KEY: [
    {
      feature: "Analytics",
      effectWhenRemoved:
        "Stops sending product analytics, errors, and LLM traces to PostHog.",
    },
  ],
  BRAVE_SEARCH_API_KEY: [
    {
      feature: "Web search",
      effectWhenRemoved:
        "Uses the next search provider, or Builder.io when it's connected.",
    },
  ],
  TAVILY_API_KEY: [
    {
      feature: "Web search",
      effectWhenRemoved:
        "Uses the next search provider, or Builder.io when it's connected.",
    },
  ],
  EXA_API_KEY: [
    {
      feature: "Web search",
      effectWhenRemoved:
        "Uses the next search provider, or Builder.io when it's connected.",
    },
  ],
  FIRECRAWL_API_KEY: [
    {
      feature: "Web search",
      effectWhenRemoved:
        "Uses the next search provider, or Builder.io when it's connected.",
    },
  ],
  KEENABLE_API_KEY: [
    {
      feature: "Web search",
      effectWhenRemoved:
        "Uses Builder.io when it's connected, otherwise stops.",
    },
  ],
  GITHUB_TOKEN: [
    {
      feature: "Repository files",
      effectWhenRemoved:
        "Background agents can't read or write repository files.",
    },
  ],
  FIGMA_ACCESS_TOKEN: [
    {
      feature: "Figma context",
      effectWhenRemoved:
        "Figma links only work while the hosted Figma MCP server is available.",
    },
  ],
};

export function registerFrameworkSecrets(): void {
  for (const [key, usage] of Object.entries(FRAMEWORK_SECRET_USAGE)) {
    registerSecretUsage(key, usage);
  }

  const workspaceOAuthProviders = [
    {
      id: "figma",
      credentialPrefix: "FIGMA",
      oauthProvider: "figma",
      label: "Figma",
      docsUrl: "https://developers.figma.com/docs/rest-api/oauth-apps/",
    },
    {
      id: "google_drive",
      credentialPrefix: "GOOGLE",
      oauthProvider: "google",
      label: "Google Workspace",
      docsUrl:
        "https://developers.google.com/identity/protocols/oauth2/web-server",
    },
    {
      id: "github",
      credentialPrefix: "GITHUB",
      oauthProvider: "github",
      label: "GitHub",
      docsUrl: "https://docs.github.com/apps/oauth-apps/building-oauth-apps",
    },
    {
      id: "hubspot",
      credentialPrefix: "HUBSPOT",
      oauthProvider: "hubspot",
      label: "HubSpot",
      docsUrl:
        "https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/oauth/oauth-quickstart-guide",
    },
    {
      id: "salesforce",
      credentialPrefix: "SALESFORCE",
      oauthProvider: "salesforce",
      label: "Salesforce",
      docsUrl:
        "https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/intro_understanding_web_server_oauth_flow.htm",
    },
    {
      id: "jira",
      credentialPrefix: "JIRA",
      oauthProvider: "jira",
      label: "Jira Cloud",
      docsUrl:
        "https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/",
    },
    {
      id: "sentry",
      credentialPrefix: "SENTRY",
      oauthProvider: "sentry",
      label: "Sentry",
      docsUrl: "https://docs.sentry.io/api/auth/",
    },
    {
      id: "notion",
      credentialPrefix: "NOTION",
      oauthProvider: "notion",
      label: "Notion",
      docsUrl: "https://developers.notion.com/docs/authorization",
    },
  ] as const;

  const hubspotMcpAuthAppDocsUrl =
    "https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server";
  for (const credential of [
    { key: "HUBSPOT_MCP_CLIENT_ID", label: "HubSpot MCP OAuth client ID" },
    {
      key: "HUBSPOT_MCP_CLIENT_SECRET",
      label: "HubSpot MCP OAuth client secret",
    },
  ]) {
    registerSecretUsage(credential.key, [
      {
        feature: "HubSpot MCP connections",
        effectWhenRemoved:
          "Workspace members cannot start new HubSpot MCP connections.",
      },
    ]);
    if (!getRequiredSecret(credential.key)) {
      registerRequiredSecret({
        ...credential,
        description:
          "Workspace-managed HubSpot MCP Auth App credential. Each member authorizes their own HubSpot account separately.",
        docsUrl: hubspotMcpAuthAppDocsUrl,
        scope: "workspace",
        kind: "api-key",
        required: false,
      });
    }
  }

  for (const provider of workspaceOAuthProviders) {
    const prefix = provider.credentialPrefix;
    for (const credential of [
      { suffix: "CLIENT_ID", label: "OAuth client ID" },
      { suffix: "CLIENT_SECRET", label: "OAuth client secret" },
    ] as const) {
      const key = `${prefix}_${credential.suffix}`;
      registerSecretUsage(key, [
        {
          feature: `${provider.label} connections`,
          effectWhenRemoved: `New ${provider.label} connections fail, and existing ones stop when their access expires.`,
        },
      ]);
      if (!getRequiredSecret(key)) {
        registerRequiredSecret({
          key,
          label: `${provider.label} ${credential.label}`,
          description: `Workspace-owned ${provider.label} OAuth application credential. Tokens granted by users are stored separately and encrypted.`,
          docsUrl: provider.docsUrl,
          scope: "workspace",
          kind: "api-key",
          required: false,
        });
      }
    }

    const connectionKey = `${prefix}_CONNECTED`;
    if (!getRequiredSecret(connectionKey)) {
      registerRequiredSecret({
        key: connectionKey,
        label: `${provider.label} account`,
        description: `Connect a ${provider.label} account for scoped workspace imports.`,
        docsUrl: provider.docsUrl,
        scope: "user",
        kind: "oauth",
        required: false,
        oauthProvider: provider.oauthProvider,
        oauthConnectUrl: publicFrameworkPath(
          `/_agent-native/connections/oauth/${provider.id}/start`,
        ),
      });
    }
  }

  if (!getRequiredSecret("ANTHROPIC_API_KEY")) {
    registerRequiredSecret({
      key: "ANTHROPIC_API_KEY",
      label: "Anthropic API key",
      description:
        "Bring your own Claude key instead of routing model calls through Builder.io.",
      docsUrl: "https://console.anthropic.com/settings/keys",
      scope: "user",
      kind: "api-key",
      required: false,
      validator: async (value) => {
        const response = await fetch("https://api.anthropic.com/v1/models", {
          headers: {
            "x-api-key": value,
            "anthropic-version": "2023-06-01",
          },
        });
        return providerKeyCheckResult("Anthropic", response);
      },
    });
  }

  if (!getRequiredSecret("OPENAI_API_KEY")) {
    registerRequiredSecret({
      key: "OPENAI_API_KEY",
      label: "OpenAI API key",
      description:
        "Optional fallback for realtime voice when Builder is not connected, and for OpenAI transcription.",
      docsUrl: "https://platform.openai.com/api-keys",
      scope: "user",
      kind: "api-key",
      required: false,
      validator: async (value) => {
        const response = await fetch("https://api.openai.com/v1/models", {
          headers: { Authorization: `Bearer ${value}` },
        });
        return providerKeyCheckResult("OpenAI", response, {
          acceptForbidden: isOpenAiMissingModelReadScope,
        });
      },
    });
  }

  if (!getRequiredSecret("JEV_API_KEY")) {
    registerRequiredSecret({
      key: "JEV_API_KEY",
      label: "Decision model (Jev)",
      description:
        "Optional TypeSafe Jev key for semantic tool selection before the agent's first model request.",
      docsUrl: "https://docs.typesafe.ai/",
      scope: "user",
      kind: "api-key",
      required: false,
      validator: async (value) => {
        const response = await fetch("https://api.typesafe.ai/v1/models", {
          headers: { Authorization: `Bearer ${value}` },
        });
        return providerKeyCheckResult("Jev", response);
      },
    });
  }

  // Every model provider key registers at "user" scope: API keys writes the
  // same personal row the provider forms save by default, and an owner's or
  // admin's organization key sits beside it instead of replacing it.
  // The Gemini key is the only Gemini registration: voice input, embeddings,
  // and image generation read it too, and still accept rows saved under the
  // older GEMINI_API_KEY name. Templates record their uses with
  // registerSecretUsage instead of registering a second Gemini key.
  const modelProviderKeys: {
    key: string;
    label: string;
    description: string;
    docsUrl: string;
    validator?: SecretValidator;
  }[] = [
    {
      key: "OPENROUTER_API_KEY",
      label: "OpenRouter API key",
      description:
        "Route model calls through OpenRouter's catalog of providers.",
      docsUrl: "https://openrouter.ai/settings/keys",
    },
    {
      key: GEMINI_API_KEY,
      label: "Google Gemini API key",
      description: "Run Gemini models with your own Google AI Studio key.",
      docsUrl: "https://aistudio.google.com/app/apikey",
      validator: async (value) => {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models",
          { headers: { "x-goog-api-key": value } },
        );
        return providerKeyCheckResult("Google", response);
      },
    },
    {
      key: "GROQ_API_KEY",
      label: "Groq API key",
      description: "Run open models on Groq's inference service.",
      docsUrl: "https://console.groq.com/keys",
    },
    {
      key: "MISTRAL_API_KEY",
      label: "Mistral API key",
      description: "Run Mistral models with your own key.",
      docsUrl: "https://console.mistral.ai/api-keys",
    },
    {
      key: "COHERE_API_KEY",
      label: "Cohere API key",
      description: "Run Cohere models with your own key.",
      docsUrl: "https://dashboard.cohere.com/api-keys",
    },
  ];
  for (const entry of modelProviderKeys) {
    if (getRequiredSecret(entry.key)) continue;
    registerRequiredSecret({
      ...entry,
      scope: "user",
      kind: "api-key",
      required: false,
    });
  }

  if (!getRequiredSecret("POSTHOG_API_KEY")) {
    registerRequiredSecret({
      key: "POSTHOG_API_KEY",
      label: "PostHog project API key",
      description:
        "Sends product analytics, server exceptions, and LLM traces to PostHog. Set POSTHOG_HOST for self-hosted or EU projects.",
      docsUrl: "https://posthog.com/docs/getting-started/install",
      scope: "workspace",
      kind: "api-key",
      required: false,
    });
  }

  const webSearchKeys: Array<{
    key: string;
    label: string;
    description: string;
    docsUrl: string;
  }> = [
    {
      key: "BRAVE_SEARCH_API_KEY",
      label: "Brave Search API Key",
      description:
        "Enables the web-search agent tool via Brave Search. Optional when Builder.io is connected for managed web search.",
      docsUrl: "https://brave.com/search/api/",
    },
    {
      key: "TAVILY_API_KEY",
      label: "Tavily API Key",
      description:
        "Enables the web-search agent tool via Tavily. Used as fallback when BRAVE_SEARCH_API_KEY is not set and before Builder-managed search.",
      docsUrl: "https://tavily.com/",
    },
    {
      key: "EXA_API_KEY",
      label: "Exa API Key",
      description:
        "Enables the web-search agent tool via Exa. Used as fallback when Brave and Tavily are not set and before Builder-managed search.",
      docsUrl: "https://exa.ai/",
    },
    {
      key: "FIRECRAWL_API_KEY",
      label: "Firecrawl API Key",
      description:
        "Enables the web-search agent tool via Firecrawl. Used as fallback when Brave, Tavily, and Exa are not set and before Builder-managed search.",
      docsUrl: "https://firecrawl.dev/",
    },
    {
      key: "KEENABLE_API_KEY",
      label: "Keenable API Key",
      description:
        "Enables the web-search agent tool via Keenable. Used as fallback when Brave, Tavily, Exa, and Firecrawl are not set and before Builder-managed search.",
      docsUrl: "https://keenable.ai/",
    },
  ];

  for (const entry of webSearchKeys) {
    if (!getRequiredSecret(entry.key)) {
      registerRequiredSecret({
        key: entry.key,
        label: entry.label,
        description: entry.description,
        docsUrl: entry.docsUrl,
        scope: "workspace",
        kind: "api-key",
        required: false,
      });
    }
  }

  if (!getRequiredSecret("GITHUB_TOKEN")) {
    registerRequiredSecret({
      key: "GITHUB_TOKEN",
      label: "GitHub token",
      description:
        "Enables connector-scoped repository file reads and writes for headless/cloud agent runs.",
      docsUrl:
        "https://docs.github.com/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens",
      scope: "workspace",
      kind: "api-key",
      required: false,
    });
  }

  if (!getRequiredSecret("FIGMA_ACCESS_TOKEN")) {
    registerRequiredSecret({
      key: "FIGMA_ACCESS_TOKEN",
      label: "Figma access token",
      description:
        "Optional fallback for reading Figma file and node context when the hosted Figma MCP server is unavailable. Generate a personal access token with current_user:read and file_content:read.",
      docsUrl:
        "https://developers.figma.com/docs/rest-api/personal-access-tokens/",
      scope: "user",
      kind: "api-key",
      required: false,
      urlAllowlist: ["https://api.figma.com"],
      validator: async (value) => {
        const response = await fetch("https://api.figma.com/v1/me", {
          headers: {
            "X-Figma-Token": value,
            "User-Agent": "AgentNative/1.0",
          },
        });
        return response.ok
          ? { ok: true }
          : {
              ok: false,
              error: `Figma rejected the token (HTTP ${response.status}).`,
            };
      },
    });
  }
}
