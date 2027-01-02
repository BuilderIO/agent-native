import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../secrets/storage.js", () => ({
  prefetchAppSecrets: async () => {},
  readAppSecret: vi.fn(async () => null),
  readAppSecretMeta: vi.fn(async () => null),
  readAppSecrets: vi.fn(async () => new Map()),
  writeAppSecret: vi.fn(),
  deleteAppSecret: vi.fn(),
}));
vi.mock("../../org/context.js", () => ({
  resolveOrgIdForEmail: vi.fn(async () => null),
}));
vi.mock("../../org/membership.js", () => ({
  isOrgMember: async (orgId: string, email: string) =>
    email === `admin@${orgId}.example`,
}));
vi.mock("../../org/orgless-access.js", () => ({
  canManageDeploymentWithoutOrg: (email: string) =>
    email === "deployment@example.test",
}));
const integrationOwnerOrgs = new Map<string, string>();
vi.mock("../config-store.js", () => ({
  getIntegrationConfig: vi.fn(async (platform: string) => {
    const ownerOrgId = integrationOwnerOrgs.get(platform);
    return ownerOrgId
      ? {
          platform,
          configKey: "default",
          configData: { enabled: true, ownerOrgId },
          owner: `owner@${ownerOrgId}.example`,
          updatedAt: 1,
        }
      : null;
  }),
}));
vi.mock("../../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../db/client.js")>()),
  isLocalDatabase: () => false,
}));

import { resolveSecret } from "../../server/credential-provider.js";
import { runWithRequestContext } from "../../server/request-context.js";
import { withBotReplyCredentials } from "../bot-reply-credentials.js";
import { setMessagingChannelEnabled } from "../channel-settings.js";
import { setMountedChannels } from "../mounted-channels.js";
import {
  clearMicrosoftTeamsAccessTokenCache,
  microsoftTeamsAdapter,
} from "./microsoft-teams.js";
import { telegramAdapter } from "./telegram.js";
import { whatsappAdapter } from "./whatsapp.js";

const KEYS = [
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "MICROSOFT_TEAMS_APP_ID",
  "MICROSOFT_TEAMS_APP_PASSWORD",
];
const WEBHOOK_CHECK_KEYS = [
  "WHATSAPP_APP_SECRET",
  "WHATSAPP_VERIFY_TOKEN",
  "MICROSOFT_TEAMS_ALLOWED_TENANT_IDS",
];
const saved: Record<string, string | undefined> = {};
let urls: string[] = [];
let replyStatus = 200;

beforeEach(() => {
  integrationOwnerOrgs.clear();
  saved.NODE_ENV = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  for (const key of [...KEYS, ...WEBHOOK_CHECK_KEYS]) {
    saved[key] = process.env[key];
    process.env[key] = `fake-${key.toLowerCase()}`;
  }
  saved.MICROSOFT_TEAMS_APP_TENANT_ID =
    process.env.MICROSOFT_TEAMS_APP_TENANT_ID;
  delete process.env.MICROSOFT_TEAMS_APP_TENANT_ID;
  clearMicrosoftTeamsAccessTokenCache();
  urls = [];
  replyStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(String(url));
      if (String(url).includes("/v3/conversations/") && replyStatus !== 200) {
        return new Response("{}", { status: replyStatus });
      }
      const body = String(url).includes("oauth2")
        ? { access_token: "fake-teams-access", expires_in: 3600 }
        : {
            ok: true,
            result: { message_id: 7 },
            id: "reply-1",
            messages: [{ id: "wamid.1" }],
          };
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  setMountedChannels(null);
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function asIntegrationRun<T>(platform: string, fn: () => Promise<T>) {
  return runWithRequestContext(
    {
      userEmail: `integration@${platform}`,
      isIntegrationCaller: true,
      integrationReplyPlatform: platform,
    },
    fn,
  );
}

describe("replies use bot credentials set as environment variables in production", () => {
  it("sends a Telegram reply", async () => {
    await asIntegrationRun("telegram", () =>
      telegramAdapter().sendResponse(
        { text: "hello", platformContext: {} },
        {
          platform: "telegram",
          externalThreadId: "chat:1",
          text: "hi",
          senderId: "2",
          timestamp: 1,
          platformContext: { chatId: 1 },
        },
      ),
    );
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(true);
  });

  it("sends a Telegram reply for a run that acts as a linked member", async () => {
    await runWithRequestContext(
      {
        userEmail: "linked-member@example.test",
        isIntegrationCaller: true,
        integrationReplyPlatform: "telegram",
        integration: {
          taskId: "task-1",
          incoming: {
            platform: "telegram",
            externalThreadId: "chat:1",
            text: "hi",
            senderId: "2",
            timestamp: 1,
            platformContext: { chatId: 1 },
          },
        },
      },
      () =>
        telegramAdapter().sendResponse(
          { text: "hello", platformContext: {} },
          {
            platform: "telegram",
            externalThreadId: "chat:1",
            text: "hi",
            senderId: "2",
            timestamp: 1,
            platformContext: { chatId: 1 },
          },
        ),
    );
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(true);
  });

  it("sends a WhatsApp reply", async () => {
    await asIntegrationRun("whatsapp", () =>
      whatsappAdapter().sendResponse(
        { text: "hello", platformContext: {} },
        {
          platform: "whatsapp",
          externalThreadId: "15551234567",
          text: "hi",
          senderId: "15551234567",
          timestamp: 1,
          platformContext: {},
        },
      ),
    );
    expect(urls.some((url) => url.includes("graph.facebook.com"))).toBe(true);
  });

  it("sends a Microsoft Teams reply", async () => {
    await expect(
      asIntegrationRun("microsoft-teams", () =>
        microsoftTeamsAdapter().sendResponse(
          { text: "hello", platformContext: {} },
          teamsReplyContext(),
        ),
      ),
    ).resolves.toEqual({ status: "delivered" });
    expect(urls.some((url) => url.includes("/v3/conversations/"))).toBe(true);
  });

  it("reports a Microsoft Teams reply the service refused", async () => {
    replyStatus = 500;
    await expect(
      asIntegrationRun("microsoft-teams", () =>
        microsoftTeamsAdapter().sendResponse(
          { text: "hello", platformContext: {} },
          teamsReplyContext(),
        ),
      ),
    ).rejects.toThrow("Microsoft Teams reply failed (HTTP 500)");
  });

  it("gets the Microsoft Teams token from the tenant of a single-tenant app", async () => {
    process.env.MICROSOFT_TEAMS_APP_TENANT_ID = "example-tenant";
    await expect(
      asIntegrationRun("microsoft-teams", () =>
        microsoftTeamsAdapter().sendResponse(
          { text: "hello", platformContext: {} },
          teamsReplyContext(),
        ),
      ),
    ).resolves.toEqual({ status: "delivered" });
    expect(urls).toContain(
      "https://login.microsoftonline.com/example-tenant/oauth2/v2.0/token",
    );
  });
});

it("checks an unowned bot during deployment admin setup without granting ordinary access", async () => {
  const userEmail = "deployment@example.test";
  const setEnabled = vi.fn(async () => {});
  setMountedChannels({
    adapters: [telegramAdapter()],
    webhookUrl: () => "https://app.example.test/webhook",
    setEnabled,
    registerWebhook: async () => ({ ok: true, message: "unused" }),
  });
  await runWithRequestContext({ userEmail }, async () => {
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
    const result = await setMessagingChannelEnabled(
      { userEmail, caller: "frontend" },
      "telegram",
      true,
    );
    expect(result.channel.configured).toBe(true);
    expect(setEnabled).toHaveBeenCalledWith(
      "telegram",
      true,
      expect.objectContaining({ actorEmail: userEmail }),
    );
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });
});

describe("the deployed bot belongs to the organization that owns the integration", () => {
  beforeEach(() => {
    for (const platform of ["telegram", "whatsapp", "microsoft-teams"]) {
      integrationOwnerOrgs.set(platform, "org-a");
    }
  });

  function asMemberOf<T>(orgId: string, fn: () => Promise<T>) {
    return runWithRequestContext(
      { userEmail: `admin@${orgId}.example`, orgId },
      fn,
    );
  }

  const telegramSend = () => {
    const send = telegramAdapter().sendMessageToTarget;
    if (!send) throw new Error("the Telegram adapter cannot send to a target");
    return send({ text: "hello", platformContext: {} }, { destination: "999" });
  };

  const whatsappReply = () =>
    whatsappAdapter().sendResponse(
      { text: "hello", platformContext: {} },
      {
        platform: "whatsapp",
        externalThreadId: "15551234567",
        text: "hi",
        senderId: "15551234567",
        timestamp: 1,
        platformContext: {},
      },
    );

  const teamsReply = () =>
    microsoftTeamsAdapter().sendResponse(
      { text: "hello", platformContext: {} },
      teamsReplyContext(),
    );

  it("does not let another organization send through the deployed Telegram bot", async () => {
    await expect(asMemberOf("org-b", telegramSend)).rejects.toThrow(
      "TELEGRAM_BOT_TOKEN not configured",
    );
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(false);
  });

  it("does not let another organization send through the deployed WhatsApp number", async () => {
    await asMemberOf("org-b", whatsappReply);
    expect(urls.some((url) => url.includes("graph.facebook.com"))).toBe(false);
  });

  it("does not let another organization get a token for the deployed Microsoft Teams bot", async () => {
    await expect(asMemberOf("org-b", teamsReply)).rejects.toThrow(
      "Microsoft Teams bot credentials are not configured",
    );
    expect(urls).toEqual([]);
  });

  it("lets the organization that owns each integration use its deployed bot", async () => {
    await asMemberOf("org-a", telegramSend);
    await asMemberOf("org-a", whatsappReply);
    await expect(asMemberOf("org-a", teamsReply)).resolves.toEqual({
      status: "delivered",
    });
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(true);
    expect(urls.some((url) => url.includes("graph.facebook.com"))).toBe(true);
    expect(urls.some((url) => url.includes("/v3/conversations/"))).toBe(true);
  });
});

describe("in a bot turn, only the bot's reply gets the deployed bot credentials", () => {
  const telegramIncoming = {
    platform: "telegram",
    externalThreadId: "chat:1",
    text: "hi",
    senderId: "2",
    timestamp: 1,
    platformContext: { chatId: 1 },
  };

  function inBotTurn<T>(fn: () => Promise<T>) {
    return runWithRequestContext(
      {
        userEmail: "linked-member@example.test",
        isIntegrationCaller: true,
        integration: { taskId: "task-1", incoming: telegramIncoming },
      },
      fn,
    );
  }

  it("sends each bot's reply through the adapter the task processor wraps", async () => {
    await inBotTurn(() =>
      withBotReplyCredentials(telegramAdapter(), "telegram").sendResponse(
        { text: "hello", platformContext: {} },
        telegramIncoming,
      ),
    );
    await inBotTurn(() =>
      withBotReplyCredentials(whatsappAdapter(), "whatsapp").sendResponse(
        { text: "hello", platformContext: {} },
        {
          platform: "whatsapp",
          externalThreadId: "15551234567",
          text: "hi",
          senderId: "15551234567",
          timestamp: 1,
          platformContext: {},
        },
      ),
    );
    await expect(
      inBotTurn(() =>
        withBotReplyCredentials(
          microsoftTeamsAdapter(),
          "microsoft-teams",
        ).sendResponse(
          { text: "hello", platformContext: {} },
          teamsReplyContext(),
        ),
      ),
    ).resolves.toEqual({ status: "delivered" });
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(true);
    expect(urls.some((url) => url.includes("graph.facebook.com"))).toBe(true);
    expect(urls.some((url) => url.includes("/v3/conversations/"))).toBe(true);
  });

  it("does not let a tool in the turn send through the deployed Telegram bot", async () => {
    const toolAdapter = telegramAdapter();
    const send = toolAdapter.sendMessageToTarget;
    if (!send) throw new Error("the Telegram adapter cannot send to a target");
    await expect(
      inBotTurn(() =>
        send.call(
          toolAdapter,
          { text: "hello", platformContext: {} },
          { destination: "999" },
        ),
      ),
    ).rejects.toThrow("TELEGRAM_BOT_TOKEN not configured");

    const wrapped = withBotReplyCredentials(telegramAdapter(), "telegram");
    await expect(
      inBotTurn(async () => {
        if (!wrapped.sendMessageToTarget) {
          throw new Error("the Telegram adapter cannot send to a target");
        }
        await wrapped.sendMessageToTarget(
          { text: "hello", platformContext: {} },
          { destination: "999" },
        );
      }),
    ).rejects.toThrow("TELEGRAM_BOT_TOKEN not configured");
    expect(urls.some((url) => url.includes("api.telegram.org"))).toBe(false);
  });

  it("does not let a reply for one platform use another platform's bot", async () => {
    await inBotTurn(() =>
      withBotReplyCredentials(whatsappAdapter(), "telegram").sendResponse(
        { text: "hello", platformContext: {} },
        {
          platform: "whatsapp",
          externalThreadId: "15551234567",
          text: "hi",
          senderId: "15551234567",
          timestamp: 1,
          platformContext: {},
        },
      ),
    );
    expect(urls.some((url) => url.includes("graph.facebook.com"))).toBe(false);
  });
});

describe("webhook checks run before any user is known", () => {
  it("read their values from environment variables in production", async () => {
    for (const key of WEBHOOK_CHECK_KEYS) {
      expect(await resolveSecret(key)).toBe(`fake-${key.toLowerCase()}`);
    }
  });
});

function teamsReplyContext() {
  return {
    platform: "microsoft-teams",
    externalThreadId: "conversation-1",
    text: "hi",
    senderId: "user-1",
    timestamp: 1,
    replyRef: "activity-1",
    platformContext: {
      serviceUrl: "https://smba.trafficmanager.net/teams/",
      conversationId: "conversation-1",
      activityId: "activity-1",
      recipient: { id: "bot-1" },
    },
  };
}
