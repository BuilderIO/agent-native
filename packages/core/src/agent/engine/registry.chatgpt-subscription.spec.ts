import { createHash } from "node:crypto";

import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

import { closeDbExec } from "../../db/client.js";
import { CHATGPT_SUBSCRIPTION_LAB } from "../../labs/core-labs.js";
import { setUserLab } from "../../labs/store.js";
import {
  markOAuthReconnectRequired,
  saveOAuthCredential,
} from "../../oauth-tokens/index.js";
import { writeAppSecret } from "../../secrets/storage.js";
import {
  isAgentChatAiSetupReady,
  requireAgentChatAiSetup,
} from "../../server/agent-chat-ai-setup.js";
import { generateChatTitle } from "../../server/chat-title.js";
import { runWithRequestContext } from "../../server/request-context.js";
import {
  CHATGPT_SUBSCRIPTION_ENDPOINT,
  CHATGPT_SUBSCRIPTION_ENGINE_NAME,
  CHATGPT_SUBSCRIPTION_PROVIDER,
  CHATGPT_SUBSCRIPTION_RESOURCE,
  CHATGPT_SUBSCRIPTION_SCOPES,
} from "../chatgpt-subscription-contract.js";
import { resolveAgentEngineStatus } from "../engine-status.js";
import {
  resolveChatEngine,
  resolveOwnerEngineApiKey,
} from "../production-agent.js";
import { registerBuiltinEngines } from "./builtin.js";
import { PROVIDER_ENV_VARS } from "./provider-env-vars.js";
import {
  detectEngineFromEnvForRequest,
  detectEngineFromUserSecrets,
  isStoredEngineUsableForRequest,
  resolveEngine,
} from "./registry.js";

const userEmail = "chatgpt-readiness@example.test";
const context = {
  userEmail,
  orgScope: "personal" as const,
  isLoopbackRequest: true,
  isDirectLoopbackRequest: true,
  requestOrigin: "http://127.0.0.1:1455",
};
const clientId = "oaiapp_test-client";
const subject = "test-subject";

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  vi.stubEnv("SECRETS_ENCRYPTION_KEY", "chatgpt-readiness-test");
  for (const key of [
    "AGENT_ENGINE",
    "OPENAI_BASE_URL",
    "OLLAMA_BASE_URL",
    "BUILDER_PRIVATE_KEY",
    "BUILDER_PUBLIC_KEY",
    "BUILDER_GATEWAY_TOKEN",
    "BUILDER_GATEWAY_SPACE_ID",
    ...PROVIDER_ENV_VARS,
  ]) {
    vi.stubEnv(key, undefined);
  }
  registerBuiltinEngines();
  await saveSubscription(userEmail);
});

afterEach(() => vi.unstubAllGlobals());

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

async function saveSubscription(email: string) {
  const digest = createHash("sha256")
    .update(JSON.stringify([email, clientId, subject]))
    .digest("hex");
  const identity = {
    provider: CHATGPT_SUBSCRIPTION_PROVIDER,
    resource: CHATGPT_SUBSCRIPTION_RESOURCE,
    accountId: `siwc_${digest}`,
    owner: { scope: "user" as const, id: email },
  };
  await setUserLab(email, CHATGPT_SUBSCRIPTION_LAB.key, true);
  await saveOAuthCredential(identity, {
    clientId,
    subject,
    idToken: "test-id",
    extAgentHostId: "urn:uuid:11111111-1111-4111-8111-111111111111",
    grantedScopes: [...CHATGPT_SUBSCRIPTION_SCOPES],
    tokenExpiresAt: Date.now() + 60 * 60 * 1000,
    tokens: { access_token: "test-access", refresh_token: "test-refresh" },
  });
  return identity;
}

async function readChatStatus() {
  const status = await resolveAgentEngineStatus({
    readStoredEngine: async () => null,
    readOpenAiBaseUrlConfigured: async () => false,
    isStoredEngineUsable: isStoredEngineUsableForRequest,
    detectFromUserSecrets: detectEngineFromUserSecrets,
    detectFromEnv: detectEngineFromEnvForRequest,
  });
  const chatEligible = await isAgentChatAiSetupReady({
    status,
    detectFromUserSecrets: detectEngineFromUserSecrets,
  });
  return { ...status, chatEligible };
}

it("runs a default title completion when the only ready provider is a personal ChatGPT plan", async () => {
  const title = "Weekly active builders";
  const upstream = vi.fn<typeof fetch>(async (input, init) => {
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer test-access",
    );
    if (String(input) === `${CHATGPT_SUBSCRIPTION_RESOURCE}/models`) {
      return Response.json({
        models: [
          {
            slug: "test-model",
            display_name: "Test model",
            visibility: "list",
          },
        ],
      });
    }
    expect(String(input)).toBe(CHATGPT_SUBSCRIPTION_ENDPOINT);
    expect(JSON.parse(String(init?.body)).model).toBe("test-model");
    const events = [
      { type: "response.output_text.delta", item_id: "out", delta: title },
      {
        type: "response.completed",
        response: { usage: { input_tokens: 10, output_tokens: 3 } },
      },
    ];
    return new Response(
      events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
      {
        headers: { "content-type": "text/event-stream" },
      },
    );
  });
  vi.stubGlobal("fetch", upstream);

  await runWithRequestContext(context, async () => {
    await expect(readChatStatus()).resolves.toEqual({
      configured: false,
      openAiBaseUrlConfigured: false,
      chatEligible: true,
    });
    await expect(requireAgentChatAiSetup()).resolves.toBeUndefined();
    await expect(
      generateChatTitle({ message: "Show weekly active builders by tier" }),
    ).resolves.toBe(title);
    const ownerKey = await resolveOwnerEngineApiKey({ ownerEmail: userEmail });
    await expect(
      resolveChatEngine({ ownerKey, credentialIdentity: { userEmail } }),
    ).resolves.toMatchObject({ name: CHATGPT_SUBSCRIPTION_ENGINE_NAME });
  });
});

it("keeps an already usable API key ahead of the ChatGPT fallback", async () => {
  const email = "chatgpt-with-api-key@example.test";
  await saveSubscription(email);
  await writeAppSecret({
    key: "ANTHROPIC_API_KEY",
    value: "test-anthropic",
    scope: "user",
    scopeId: email,
  });

  await runWithRequestContext({ ...context, userEmail: email }, async () => {
    await expect(readChatStatus()).resolves.toMatchObject({
      configured: true,
      engine: "anthropic",
      chatEligible: true,
    });
    await expect(resolveEngine({})).resolves.toMatchObject({
      name: "anthropic",
    });
    await expect(
      resolveEngine({ engineOption: CHATGPT_SUBSCRIPTION_ENGINE_NAME }),
    ).resolves.toMatchObject({ name: CHATGPT_SUBSCRIPTION_ENGINE_NAME });
  });
});

it("keeps a subscription that needs reconnection out of readiness and default runs", async () => {
  const email = "chatgpt-needs-reconnect@example.test";
  const identity = await saveSubscription(email);
  await expect(markOAuthReconnectRequired(identity)).resolves.toBe(true);

  await runWithRequestContext({ ...context, userEmail: email }, async () => {
    await expect(readChatStatus()).resolves.toMatchObject({
      chatEligible: false,
    });
    await expect(
      generateChatTitle({ message: "Try chat" }),
    ).rejects.toMatchObject({
      errorCode: "missing_credentials",
    });
  });
});

it.each([
  { orgScope: "organization", orgId: "org-1" },
  { isDirectLoopbackRequest: false },
  { isSyntheticTraffic: true },
] as const)(
  "does not enable the personal subscription for %j",
  async (overrides) => {
    await runWithRequestContext({ ...context, ...overrides }, async () => {
      await expect(readChatStatus()).resolves.toMatchObject({
        chatEligible: false,
      });
      await expect(resolveEngine({})).resolves.toMatchObject({
        name: "anthropic",
      });
    });
  },
);

it("does not fall back to a supplied identity's personal subscription", async () => {
  await runWithRequestContext(
    { ...context, userEmail: "another-user@example.test" },
    async () => {
      await expect(
        resolveEngine({ credentialIdentity: { userEmail } }),
      ).resolves.toMatchObject({ name: "anthropic" });
    },
  );
});
