import { afterEach, describe, expect, it, vi } from "vitest";

const installationStoreMocks = vi.hoisted(() => ({
  getActiveIntegrationInstallationByKey: vi.fn(),
  listIntegrationInstallations: vi.fn(),
}));
const fileUploadMocks = vi.hoisted(() => ({
  findFileUploadProviderOwningUrl: vi.fn(),
}));
const credentialProviderMocks = vi.hoisted(() => ({
  isTrustedSelfHostedRuntime: vi.fn(),
}));
const controlStoreMocks = vi.hoisted(() => ({
  createIntegrationControl: vi.fn(),
}));

vi.mock("../controls-store.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../controls-store.js")>();
  controlStoreMocks.createIntegrationControl.mockImplementation(
    original.createIntegrationControl,
  );
  return {
    ...original,
    createIntegrationControl: controlStoreMocks.createIntegrationControl,
  };
});

vi.mock("../installations-store.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../installations-store.js")>();
  installationStoreMocks.listIntegrationInstallations.mockImplementation(
    original.listIntegrationInstallations,
  );
  return {
    ...original,
    getActiveIntegrationInstallationByKey:
      installationStoreMocks.getActiveIntegrationInstallationByKey,
    listIntegrationInstallations:
      installationStoreMocks.listIntegrationInstallations,
  };
});
vi.mock("../../server/credential-provider.js", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../../server/credential-provider.js")
    >();
  credentialProviderMocks.isTrustedSelfHostedRuntime.mockImplementation(
    original.isTrustedSelfHostedRuntime,
  );
  return {
    ...original,
    isTrustedSelfHostedRuntime:
      credentialProviderMocks.isTrustedSelfHostedRuntime,
  };
});
vi.mock("../../file-upload/registry.js", () => ({
  findFileUploadProviderOwningUrl:
    fileUploadMocks.findFileUploadProviderOwningUrl,
}));

import { runWithRequestContext } from "../../server/request-context.js";
import { resolveSlackBotTokenForIncoming, slackAdapter } from "./slack.js";

const originalNodeEnv = process.env.NODE_ENV;

type SlackBlock = {
  type: string;
  block_id?: string;
  text?: { type: string; text: string };
  elements?: unknown[];
};
type SlackCall = {
  method: string;
  body: {
    chunks?: Array<{ type: string; blocks?: SlackBlock[] }>;
    blocks?: SlackBlock[];
    [field: string]: unknown;
  };
};

function recordSlackCalls(streamTs?: string): SlackCall[] {
  const calls: SlackCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = new URL(url).pathname.split("/").at(-1) ?? "";
      calls.push({
        method,
        body: init?.body
          ? (JSON.parse(String(init.body)) as SlackCall["body"])
          : {},
      });
      return new Response(
        JSON.stringify(
          method === "chat.startStream" && streamTs
            ? { ok: true, ts: streamTs }
            : { ok: true },
        ),
      );
    }),
  );
  return calls;
}

describe("slackAdapter", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    installationStoreMocks.getActiveIntegrationInstallationByKey.mockReset();
    fileUploadMocks.findFileUploadProviderOwningUrl.mockReset();
    process.env.NODE_ENV = originalNodeEnv;
    delete process.env.SLACK_BOT_TOKEN;
    delete process.env.SLACK_ALLOWED_TEAM_IDS;
    delete process.env.SLACK_ALLOWED_API_APP_IDS;
  });

  it("answers Slack URL verification with the raw challenge string", async () => {
    const adapter = slackAdapter();
    const event = {
      context: {
        __rawBody: JSON.stringify({
          type: "url_verification",
          challenge: "qa-challenge",
        }),
      },
    } as any;

    await expect(adapter.handleVerification(event)).resolves.toEqual({
      handled: true,
      response: "qa-challenge",
    });
  });

  it("hydrates a verified Slack sender identity before the agent runs", async () => {
    const adapter = slackAdapter({
      resolveBotToken: async () => "xoxb-example-not-real",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: true,
              user: {
                name: "alice",
                real_name: "Alice Example",
                profile: {
                  email: "alice@example.test",
                  real_name: "Alice Example",
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );

    await expect(
      adapter.hydrateIncomingIdentity?.({
        platform: "slack",
        externalThreadId: "A123:T123:D123:1.2",
        text: "hello",
        senderId: "U123",
        tenantId: "T123",
        conversationType: "dm",
        platformContext: { teamId: "T123" },
        timestamp: Date.now(),
      }),
    ).resolves.toMatchObject({
      senderEmail: "alice@example.test",
      senderName: "Alice Example",
      senderVerified: true,
      actorTrust: { memberType: "member", verified: true },
    });
  });

  it("re-attempts identity lookup shortly after a failed users.info call", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => {
      throw new Error("transient slack blip");
    });
    vi.stubGlobal("fetch", fetchMock);
    const adapter = slackAdapter({
      resolveBotToken: async () => "xoxb-example-not-real",
    });

    await expect(
      adapter.hydrateIncomingIdentity?.({
        platform: "slack",
        externalThreadId: "A777:T777:D777:1.2",
        text: "hello",
        senderId: "U777",
        tenantId: "T777",
        conversationType: "dm",
        platformContext: { teamId: "T777" },
        timestamp: Date.now(),
      }),
    ).resolves.toMatchObject({
      senderVerified: false,
      actorTrust: { memberType: "unknown", verified: false },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await adapter.hydrateIncomingIdentity?.({
      platform: "slack",
      externalThreadId: "A777:T777:D777:1.2",
      text: "hello again",
      senderId: "U777",
      tenantId: "T777",
      conversationType: "dm",
      platformContext: { teamId: "T777" },
      timestamp: Date.now(),
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.setSystemTime(Date.now() + 31_000);
    await adapter.hydrateIncomingIdentity?.({
      platform: "slack",
      externalThreadId: "A777:T777:D777:1.2",
      text: "hello once more",
      senderId: "U777",
      tenantId: "T777",
      conversationType: "dm",
      platformContext: { teamId: "T777" },
      timestamp: Date.now(),
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("retries a transient users.info transport failure before declining identity", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("cold Slack connection"))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            user: {
              name: "alice",
              profile: {
                email: "alice@example.test",
                real_name: "Alice Example",
              },
            },
          }),
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = slackAdapter({
      resolveBotToken: async () => "xoxb-example-not-real",
    });

    await expect(
      adapter.hydrateIncomingIdentity?.({
        platform: "slack",
        externalThreadId: "A779:T779:D779:1.2",
        text: "hello",
        senderId: "U779",
        tenantId: "T779",
        conversationType: "dm",
        platformContext: { teamId: "T779" },
        timestamp: Date.now(),
      }),
    ).resolves.toMatchObject({
      senderEmail: "alice@example.test",
      senderVerified: true,
      actorTrust: { memberType: "member", verified: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("preserves a previously verified sender when later identity hydration fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("transient second-stage users.info failure");
      }),
    );
    const adapter = slackAdapter({
      resolveBotToken: async () => "xoxb-example-not-real",
    });
    const verifiedIncoming = {
      platform: "slack" as const,
      externalThreadId: "A778:T778:D778:1.2",
      text: "hello",
      senderId: "U778",
      senderEmail: "verified@example.test",
      senderVerified: true,
      actorTrust: { memberType: "member" as const, verified: true },
      tenantId: "T778",
      conversationType: "dm" as const,
      platformContext: { teamId: "T778" },
      timestamp: Date.now(),
    };

    await expect(
      adapter.hydrateIncomingIdentity?.(verifiedIncoming),
    ).resolves.toEqual(verifiedIncoming);
  });

  it("rejects system notice delivery when no Slack bot token can be resolved", async () => {
    const adapter = slackAdapter({
      resolveBotToken: async () => undefined,
    });

    await expect(
      adapter.sendSystemNotice?.(
        {
          platform: "slack",
          externalThreadId: "A123:T123:D123:1.2",
          text: "",
          senderId: "U123",
          tenantId: "T123",
          conversationType: "dm",
          platformContext: { teamId: "T123", channelId: "D123" },
          timestamp: Date.now(),
        },
        "Please reconnect Slack.",
        { dedupeKey: "missing-token" },
      ),
    ).rejects.toThrow("Slack bot token not configured for system notice");
  });

  it("maps Slack Connect strangers to external member trust", async () => {
    const adapter = slackAdapter({
      resolveBotToken: async () => "xoxb-example-not-real",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: true,
              user: {
                name: "connect-stranger",
                is_stranger: true,
                profile: {
                  email: "stranger@partner.test",
                  real_name: "Connect Stranger",
                },
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );

    await expect(
      adapter.hydrateIncomingIdentity?.({
        platform: "slack",
        externalThreadId: "A888:T888:D888:1.2",
        text: "hello",
        senderId: "U888",
        tenantId: "T888",
        conversationType: "dm",
        platformContext: { teamId: "T888" },
        timestamp: Date.now(),
      }),
    ).resolves.toMatchObject({
      actorTrust: { memberType: "external", verified: true },
    });
  });

  it("does not bold-wrap bare URLs", () => {
    const formatted = slackAdapter().formatAgentResponse(
      "**https://slides.agent-native.com/deck/deck-qa**",
    );

    expect(formatted.text).toBe(
      "<https://slides.agent-native.com/deck/deck-qa>",
    );
  });

  it("converts bare Slack user IDs into mentions", () => {
    const formatted = slackAdapter().formatAgentResponse(
      "Please review this with @U0BNS6TLRK8's team.",
    );

    expect(formatted.text).toBe(
      "Please review this with <@U0BNS6TLRK8>'s team.",
    );
  });

  it("preserves existing Slack mentions", () => {
    const formatted = slackAdapter().formatAgentResponse(
      " cc <@U0BNS6TLRK8> and <@W0123456789>",
    );

    expect(formatted.text).toBe(" cc <@U0BNS6TLRK8> and <@W0123456789>");
  });

  it("rejects Slack events in production when the team allowlist is missing", async () => {
    process.env.NODE_ENV = "production";

    await expect(
      slackAdapter().parseIncomingMessage(slackEvent({ team_id: "T999" })),
    ).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: "Slack workspace is not connected",
    });
  });

  it("rejects Slack events in production when the team allowlist is empty", async () => {
    process.env.NODE_ENV = "production";
    process.env.SLACK_ALLOWED_TEAM_IDS = " , ";

    await expect(
      slackAdapter().parseIncomingMessage(slackEvent({ team_id: "T999" })),
    ).rejects.toMatchObject({
      statusCode: 401,
      statusMessage: "Slack workspace is not connected",
    });
  });

  it("keeps accepting Slack events without a team allowlist outside production", async () => {
    process.env.NODE_ENV = "development";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const parsed = await slackAdapter().parseIncomingMessage(
      slackEvent({ team_id: "T999" }),
    );

    expect(parsed).toMatchObject({
      platform: "slack",
      externalThreadId: "A123:T999:C123:123.456",
      text: "ship it",
      senderId: "U123",
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("SLACK_ALLOWED_TEAM_IDS not set"),
    );
  });

  it("uses Enterprise Grid scope for the managed-install allowlist fallback", async () => {
    process.env.NODE_ENV = "production";
    installationStoreMocks.getActiveIntegrationInstallationByKey.mockResolvedValue(
      { id: "installation-enterprise" },
    );

    await expect(
      slackAdapter().parseIncomingMessage(
        slackEvent({
          enterprise_id: "E123",
          authorizations: [
            {
              enterprise_id: "E123",
              team_id: null,
              is_enterprise_install: true,
            },
          ],
        }),
      ),
    ).resolves.toBeTruthy();
    expect(
      installationStoreMocks.getActiveIntegrationInstallationByKey,
    ).toHaveBeenCalledWith("slack", "enterprise:E123:app:A123");
  });

  it("accepts an org-wide Enterprise Grid event through a managed installation when a team allowlist exists", async () => {
    process.env.NODE_ENV = "production";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    installationStoreMocks.getActiveIntegrationInstallationByKey.mockResolvedValue(
      { id: "installation-enterprise" },
    );

    await expect(
      slackAdapter().parseIncomingMessage(
        slackEvent({
          team_id: undefined,
          enterprise_id: "E123",
          authorizations: [
            {
              enterprise_id: "E123",
              team_id: null,
              is_enterprise_install: true,
            },
          ],
        }),
      ),
    ).resolves.toBeTruthy();
    expect(
      installationStoreMocks.getActiveIntegrationInstallationByKey,
    ).toHaveBeenCalledWith("slack", "enterprise:E123:app:A123");
  });

  it("accepts a managed Enterprise Grid event with a workspace team ID", async () => {
    process.env.NODE_ENV = "production";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T-OTHER";
    installationStoreMocks.getActiveIntegrationInstallationByKey.mockResolvedValue(
      { id: "installation-enterprise" },
    );

    await expect(
      slackAdapter().parseIncomingMessage(
        slackEvent({
          team_id: "T123",
          enterprise_id: "E123",
          authorizations: [
            {
              enterprise_id: "E123",
              team_id: "T123",
              is_enterprise_install: true,
            },
          ],
        }),
      ),
    ).resolves.toBeTruthy();
    expect(
      installationStoreMocks.getActiveIntegrationInstallationByKey,
    ).toHaveBeenCalledWith("slack", "enterprise:E123:app:A123");
  });

  it("prefers the event workspace authorization over an enterprise authorization", async () => {
    process.env.NODE_ENV = "development";
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const parsed = await slackAdapter().parseIncomingMessage(
      slackEvent({
        team_id: "T123",
        enterprise_id: "E123",
        authorizations: [
          {
            enterprise_id: "E123",
            team_id: null,
            is_enterprise_install: true,
          },
          {
            enterprise_id: "E123",
            team_id: "T123",
            is_enterprise_install: false,
          },
        ],
      }),
    );

    expect(parsed?.platformContext).toMatchObject({
      teamId: "T123",
      enterpriseId: "E123",
      isEnterpriseInstall: false,
    });
  });

  it("uses workspace and app ids in the canonical thread key", async () => {
    process.env.NODE_ENV = "development";
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const first = await slackAdapter().parseIncomingMessage(
      slackEvent({ team_id: "T111", api_app_id: "A111" }),
    );
    const second = await slackAdapter().parseIncomingMessage(
      slackEvent({ team_id: "T222", api_app_id: "A111" }),
    );

    expect(first?.externalThreadId).toBe("A111:T111:C123:123.456");
    expect(second?.externalThreadId).toBe("A111:T222:C123:123.456");
    expect(first?.externalThreadId).not.toBe(second?.externalThreadId);
  });

  it("ignores ambient channel messages and unmentioned thread replies", async () => {
    process.env.NODE_ENV = "development";
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const adapter = slackAdapter();

    await expect(
      adapter.parseIncomingMessage(
        slackEvent({
          event: {
            type: "message",
            channel: "C123",
            channel_type: "channel",
            user: "U123",
            text: "ambient chatter",
            ts: "123.456",
          },
        }),
      ),
    ).resolves.toBeNull();

    await expect(
      adapter.parseIncomingMessage(
        slackEvent({
          event: {
            type: "message",
            channel: "C123",
            channel_type: "channel",
            user: "U123",
            text: "steer the active task",
            thread_ts: "111.222",
            ts: "123.456",
          },
        }),
      ),
    ).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a fresh explicit mention for another turn in an active thread", async () => {
    process.env.NODE_ENV = "development";
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      slackAdapter().parseIncomingMessage(
        slackEvent({
          event: {
            type: "message",
            channel: "C123",
            channel_type: "channel",
            user: "U123",
            text: "change the output format",
            thread_ts: "111.222",
            ts: "123.456",
          },
        }),
      ),
    ).resolves.toBeNull();

    await expect(
      slackAdapter().parseIncomingMessage(
        slackEvent({
          event: {
            type: "app_mention",
            channel: "C123",
            channel_type: "channel",
            user: "U123",
            text: "<@BOT> change the output format",
            thread_ts: "111.222",
            ts: "123.457",
          },
        }),
      ),
    ).resolves.toMatchObject({
      externalThreadId: "A123:T123:C123:111.222",
      text: "change the output format",
      triggerKind: "mention",
      threadRef: "111.222",
      replyRef: "123.457",
    });
  });

  it("accepts Agent View direct messages and preserves same-workspace app context", async () => {
    process.env.NODE_ENV = "development";
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const parsed = await slackAdapter().parseIncomingMessage(
      slackEvent({
        event: {
          type: "message",
          channel: "D123",
          channel_type: "im",
          user: "U123",
          text: "summarize what I am viewing",
          ts: "123.456",
          app_context: {
            entities: [
              {
                type: "slack#/types/channel_id",
                value: "C999",
                team_id: "T123",
              },
              {
                type: "slack#/types/channel_id",
                value: "COTHER",
                team_id: "T999",
              },
            ],
          },
        },
      }),
    );

    expect(parsed).toMatchObject({
      externalThreadId: "A123:T123:D123:123.456",
      triggerKind: "dm",
      conversationType: "dm",
      platformContext: {
        activeContextChannelId: "C999",
        agentContext: [
          {
            type: "slack#/types/channel_id",
            value: "C999",
            teamId: "T123",
          },
        ],
      },
    });
  });

  it("preserves Slack's canonical permalink for the source thread", async () => {
    process.env.NODE_ENV = "development";
    process.env.SLACK_BOT_TOKEN = "slack-token-example";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const parsed = new URL(String(url));
        if (parsed.pathname.endsWith("/auth.test")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({ ok: true, team_id: "T123", bot_id: "B123" }),
            ),
          );
        }
        if (parsed.pathname.endsWith("/bots.info")) {
          return Promise.resolve(
            new Response(JSON.stringify({ ok: true, bot: { app_id: "A123" } })),
          );
        }
        expect(parsed.pathname).toBe("/api/chat.getPermalink");
        expect(parsed.searchParams.get("channel")).toBe("C123");
        expect(parsed.searchParams.get("message_ts")).toBe("111.222");
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              permalink:
                "https://example-workspace.slack.com/archives/C123/p111222?thread_ts=111.222&cid=C123",
            }),
          ),
        );
      }),
    );

    const parsed = await slackAdapter().parseIncomingMessage(
      slackEvent({
        event: {
          type: "app_mention",
          channel: "C123",
          user: "U123",
          text: "<@BOT> add this design ask",
          thread_ts: "111.222",
          ts: "123.456",
        },
      }),
    );

    expect(parsed?.sourceUrl).toBe(
      "https://example-workspace.slack.com/archives/C123/p111222?thread_ts=111.222&cid=C123",
    );
    expect(parsed?.platformContext.threadPermalink).toBe(parsed?.sourceUrl);
  });

  it("ignores non-Slack permalink responses", async () => {
    process.env.NODE_ENV = "development";
    process.env.SLACK_BOT_TOKEN = "slack-token-invalid-example";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const parsed = new URL(url);
        if (parsed.pathname.endsWith("/auth.test")) {
          return new Response(
            JSON.stringify({ ok: true, team_id: "T123", bot_id: "B123" }),
          );
        }
        if (parsed.pathname.endsWith("/bots.info")) {
          return new Response(
            JSON.stringify({ ok: true, bot: { app_id: "A123" } }),
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            permalink: "https://example.invalid/archives/C123/p123456",
          }),
        );
      }),
    );

    const parsed = await slackAdapter().parseIncomingMessage(slackEvent());

    expect(parsed?.sourceUrl).toBeUndefined();
    expect(parsed?.platformContext.threadPermalink).toBeUndefined();
  });

  it("uses the exact managed installation token instead of the legacy env token", async () => {
    process.env.NODE_ENV = "development";
    process.env.SLACK_BOT_TOKEN = "legacy-token";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    const resolveBotToken = vi.fn(async () => "managed-token");
    const authorizations: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const authorization = new Headers(init?.headers).get("authorization");
        if (authorization) authorizations.push(authorization);
        return new Response(JSON.stringify({ ok: true }));
      }),
    );

    const parsed = await slackAdapter({ resolveBotToken }).parseIncomingMessage(
      slackEvent(),
    );
    await slackAdapter({ resolveBotToken }).sendResponse(
      { text: "done", platformContext: {} },
      parsed!,
    );

    expect(resolveBotToken).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: "T123" }),
    );
    expect(authorizations).toContain("Bearer managed-token");
    expect(authorizations).not.toContain("Bearer legacy-token");
  });

  it("preserves Enterprise Grid authorization scope through sender hydration", async () => {
    process.env.NODE_ENV = "development";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    const resolveBotToken = vi.fn(async () => "enterprise-managed-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ok: true,
              user: {
                profile: { email: "enterprise-member@example.test" },
              },
            }),
          ),
      ),
    );
    const adapter = slackAdapter({ resolveBotToken });
    const parsed = await adapter.parseIncomingMessage(
      slackEvent({
        enterprise_id: "E123",
        event: {
          type: "message",
          channel: "D-ENTERPRISE",
          channel_type: "im",
          user: "U-ENTERPRISE",
          text: "check my content",
          ts: "456.789",
        },
        authorizations: [
          {
            enterprise_id: "E123",
            team_id: null,
            user_id: "U-BOT",
            is_bot: true,
            is_enterprise_install: true,
          },
        ],
      }),
    );

    expect(parsed?.platformContext).toMatchObject({
      enterpriseId: "E123",
      isEnterpriseInstall: true,
    });
    await expect(
      adapter.hydrateIncomingIdentity?.(parsed!),
    ).resolves.toMatchObject({
      senderEmail: "enterprise-member@example.test",
      senderVerified: true,
    });
    expect(resolveBotToken).toHaveBeenCalledWith(
      expect.objectContaining({
        platformContext: expect.objectContaining({
          enterpriseId: "E123",
          isEnterpriseInstall: true,
        }),
      }),
    );
  });

  it("does not let a legacy token from another Slack app answer the event", async () => {
    process.env.NODE_ENV = "development";
    process.env.SLACK_BOT_TOKEN = "fusion-token-example";
    process.env.SLACK_ALLOWED_TEAM_IDS = "T123";
    process.env.SLACK_ALLOWED_API_APP_IDS = "A123";
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const parsed = new URL(url);
        calls.push(parsed.pathname);
        if (parsed.pathname.endsWith("/auth.test")) {
          return new Response(
            JSON.stringify({ ok: true, team_id: "T123", bot_id: "BFUSION" }),
          );
        }
        if (parsed.pathname.endsWith("/bots.info")) {
          return new Response(
            JSON.stringify({ ok: true, bot: { app_id: "AFUSION" } }),
          );
        }
        return new Response(JSON.stringify({ ok: true }));
      }),
    );

    const adapter = slackAdapter();
    const parsed = await adapter.parseIncomingMessage(slackEvent());

    await expect(
      adapter.sendResponse({ text: "done", platformContext: {} }, parsed!),
    ).rejects.toThrow("no Slack bot token is configured");
    expect(calls).toEqual(["/api/auth.test", "/api/bots.info"]);
  });

  it("hydrates a cached app-less token identity when a later event supplies an app id", async () => {
    process.env.SLACK_BOT_TOKEN = "cache-hydration-token";
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname;
        calls.push(path);
        if (path.endsWith("/auth.test")) {
          return new Response(
            JSON.stringify({ ok: true, team_id: "T-CACHE", bot_id: "B-CACHE" }),
          );
        }
        return new Response(
          JSON.stringify({ ok: true, bot: { app_id: "A-CACHE" } }),
        );
      }),
    );
    const incoming = {
      platform: "slack",
      externalThreadId: "T-CACHE:D-CACHE:1.2",
      text: "hello",
      tenantId: "T-CACHE",
      timestamp: 1,
      platformContext: { teamId: "T-CACHE" },
    } as const;

    await expect(resolveSlackBotTokenForIncoming(incoming)).resolves.toBe(
      "cache-hydration-token",
    );
    await expect(
      resolveSlackBotTokenForIncoming({
        ...incoming,
        platformContext: { teamId: "T-CACHE", apiAppId: "A-CACHE" },
      }),
    ).resolves.toBe("cache-hydration-token");
    expect(calls).toEqual(["/api/auth.test", "/api/bots.info"]);
  });

  it("retries cached app-id hydration after a transient bots.info failure", async () => {
    process.env.SLACK_BOT_TOKEN = "cache-hydration-retry-token";
    const calls: string[] = [];
    let botAttempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname;
        calls.push(path);
        if (path.endsWith("/auth.test")) {
          return new Response(
            JSON.stringify({ ok: true, team_id: "T-RETRY", bot_id: "B-RETRY" }),
          );
        }
        botAttempts += 1;
        return new Response(
          JSON.stringify(
            botAttempts === 1
              ? { ok: false, error: "temporarily_unavailable" }
              : { ok: true, bot: { app_id: "A-RETRY" } },
          ),
        );
      }),
    );
    const incoming = {
      platform: "slack",
      externalThreadId: "T-RETRY:D-RETRY:1.2",
      text: "hello",
      tenantId: "T-RETRY",
      timestamp: 1,
      platformContext: { teamId: "T-RETRY" },
    } as const;

    await expect(resolveSlackBotTokenForIncoming(incoming)).resolves.toBe(
      "cache-hydration-retry-token",
    );
    const appIncoming = {
      ...incoming,
      platformContext: { teamId: "T-RETRY", apiAppId: "A-RETRY" },
    } as const;
    await expect(
      resolveSlackBotTokenForIncoming(appIncoming),
    ).resolves.toBeUndefined();
    await expect(resolveSlackBotTokenForIncoming(appIncoming)).resolves.toBe(
      "cache-hydration-retry-token",
    );
    expect(calls).toEqual([
      "/api/auth.test",
      "/api/bots.info",
      "/api/auth.test",
      "/api/bots.info",
    ]);
  });

  it("hydrates bounded thread context, reactions, file references, and trust", async () => {
    const calls: URL[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const parsed = new URL(url);
        calls.push(parsed);
        if (parsed.pathname.endsWith("/conversations.replies")) {
          return new Response(
            JSON.stringify({
              ok: true,
              messages: Array.from({ length: 20 }, (_, index) => ({
                user: `U${index}`,
                text: `${index}:${"x".repeat(2_100)}`,
                ts: `${100 + index}.000`,
                reactions: [{ name: "eyes", count: index + 1 }],
                files:
                  index === 19
                    ? [
                        {
                          id: "F123",
                          name: "brief.pdf",
                          mimetype: "application/pdf",
                          size: 42,
                          permalink: "https://example.slack.com/files/F123",
                          url_private_download:
                            "https://files.slack.com/files-pri/F123/download",
                        },
                      ]
                    : [],
              })),
            }),
          );
        }
        if (parsed.pathname.endsWith("/conversations.info")) {
          return new Response(
            JSON.stringify({
              ok: true,
              channel: {
                name: "launch-room",
                is_private: true,
                is_ext_shared: true,
              },
            }),
          );
        }
        if (parsed.pathname.endsWith("/users.info")) {
          return new Response(
            JSON.stringify({
              ok: true,
              user: {
                is_restricted: true,
                profile: {
                  display_name: "Workspace guest",
                  email: "guest@example.com",
                },
              },
            }),
          );
        }
        return new Response(JSON.stringify({ ok: false }));
      }),
    );
    const adapter = slackAdapter({
      resolveBotToken: async () => "managed-token",
    });

    const hydrated = await adapter.hydrateIncomingMessage?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "summarize",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    const repliesCall = calls.find((call) =>
      call.pathname.endsWith("/conversations.replies"),
    );
    expect(repliesCall?.searchParams.get("limit")).toBe("15");
    expect(hydrated).toMatchObject({
      senderName: "Workspace guest",
      senderEmail: "guest@example.com",
      senderVerified: true,
      conversationType: "private_channel",
      actorTrust: { memberType: "guest", verified: true },
      platformContext: {
        channelName: "launch-room",
        isExternalShared: true,
      },
    });
    expect(hydrated?.contextMessages).toHaveLength(15);
    expect(hydrated?.contextMessages?.[0].text.startsWith("5:")).toBe(true);
    expect(hydrated?.contextMessages?.[0].text).toHaveLength(2_000);
    expect(hydrated?.contextMessages?.at(-1)).toMatchObject({
      reactions: [{ name: "eyes", count: 20 }],
      files: [
        {
          id: "F123",
          name: "brief.pdf",
          mimetype: "application/pdf",
          size: 42,
        },
      ],
    });
    expect(hydrated?.files).toEqual([
      expect.objectContaining({ id: "F123", name: "brief.pdf" }),
    ]);
  });

  it("verifies Agent View channel access before hydrating its context into a DM", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const parsed = new URL(url);
        const method = parsed.pathname.split("/").at(-1)!;
        const channel = parsed.searchParams.get("channel");
        calls.push(`${method}:${channel ?? ""}`);
        if (method === "conversations.info" && channel === "D123") {
          return new Response(
            JSON.stringify({ ok: true, channel: { is_im: true } }),
          );
        }
        if (method === "conversations.info" && channel === "C999") {
          return new Response(
            JSON.stringify({ ok: true, channel: { name: "launch-room" } }),
          );
        }
        if (method === "conversations.history" && channel === "C999") {
          return new Response(
            JSON.stringify({
              ok: true,
              messages: [
                { user: "U456", text: "Launch is Friday", ts: "120.000" },
              ],
            }),
          );
        }
        return new Response(JSON.stringify({ ok: false }));
      }),
    );

    const hydrated = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).hydrateIncomingMessage?.({
      platform: "slack",
      externalThreadId: "A123:T123:D123:123.456",
      text: "summarize this",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: {
        channelId: "D123",
        threadTs: "123.456",
        activeContextChannelId: "C999",
      },
    });

    expect(calls.indexOf("conversations.info:C999")).toBeLessThan(
      calls.indexOf("conversations.history:C999"),
    );
    expect(hydrated).toMatchObject({
      conversationType: "dm",
      platformContext: {
        activeContextChannelId: "C999",
        activeContextChannelName: "launch-room",
      },
      contextMessages: [
        expect.objectContaining({
          text: "[Active Slack context #launch-room] Launch is Friday",
        }),
      ],
    });
  });

  it("streams native Slack task progress and stops with the final answer", async () => {
    vi.useFakeTimers();
    const requests: Array<{ method: string; body: Record<string, any> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = new URL(url).pathname.split("/").at(-1)!;
        requests.push({
          method,
          body: init?.body ? JSON.parse(String(init.body)) : {},
        });
        return new Response(
          JSON.stringify(
            method === "chat.startStream"
              ? { ok: true, ts: "999.000" }
              : { ok: true },
          ),
        );
      }),
    );
    const adapter = slackAdapter({
      resolveBotToken: async () => "managed-token",
    });
    const progress = await adapter.startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    expect(progress).not.toBeNull();
    expect(progress?.ref).toEqual({
      kind: "slack-stream",
      streamTs: "999.000",
    });
    await progress?.onEvent({
      type: "tool_start",
      tool: "create-report",
      id: "call-1",
      input: {},
    } as any);
    await vi.advanceTimersByTimeAsync(1_000);
    await progress?.onEvent({
      type: "tool_done",
      tool: "create-report",
      id: "call-1",
      result: "ok",
    } as any);
    await vi.advanceTimersByTimeAsync(1_000);
    await progress?.complete({
      text: "Report complete.",
      platformContext: {},
    });

    expect(requests[0]).toMatchObject({
      method: "chat.startStream",
      body: {
        channel: "C123",
        thread_ts: "111.222",
        task_display_mode: "plan",
        chunks: [
          {
            type: "plan_update",
            title: "I’m looking into this for you",
          },
          {
            type: "task_update",
            id: "agent-native:context",
            title: "Review the request",
            status: "in_progress",
            details: "Finding the information needed for an answer",
          },
        ],
      },
    });
    expect(
      requests.filter((request) => request.method === "chat.appendStream"),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          body: expect.objectContaining({
            chunks: [
              expect.objectContaining({
                type: "task_update",
                status: "in_progress",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          body: expect.objectContaining({
            chunks: [
              expect.objectContaining({
                type: "task_update",
                status: "complete",
              }),
            ],
          }),
        }),
      ]),
    );
    expect(
      requests.filter((request) => request.method === "chat.appendStream"),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          body: expect.not.objectContaining({
            markdown_text: expect.anything(),
          }),
        }),
      ]),
    );
    const stop = requests.find(
      (request) => request.method === "chat.stopStream",
    );
    expect(stop).toMatchObject({
      method: "chat.stopStream",
      body: {
        channel: "C123",
        ts: "999.000",
        session_status: "closed",
        blocks: [
          {
            type: "section",
            text: { type: "mrkdwn", text: "Report complete." },
          },
        ],
      },
    });
    expect(stop?.body).not.toHaveProperty("markdown_text");
    expect(
      stop?.body.chunks.filter(
        (chunk: { type: string }) => chunk.type === "markdown_text",
      ),
    ).toEqual([]);
  });

  it.each([
    { opts: undefined, title: "I’m looking into this for you" },
    { opts: { title: "Trying again" }, title: "Trying again" },
  ])("heads a new Slack stream with $title", async ({ opts, title }) => {
    const requests = recordSlackCalls("999.004");

    await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.(
      {
        platform: "slack",
        externalThreadId: "A123:T123:C123:111.222",
        text: "summarize it",
        senderId: "U123",
        tenantId: "T123",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "111.222" },
      },
      opts,
    );

    const start = requests.find(
      (request) => request.method === "chat.startStream",
    );
    expect(JSON.stringify(start?.body)).toContain(
      JSON.stringify({ type: "plan_update", title }),
    );
  });

  it("shows a finished Slack stream's answer once, in sections Slack accepts", async () => {
    const requests = recordSlackCalls("999.005");
    const adapter = slackAdapter({
      resolveBotToken: async () => "managed-token",
    });
    const incoming = {
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "summarize it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    };
    const answer = "Yes, I’m working.";
    const longAnswer = `${"a".repeat(2_990)}\n${"b".repeat(2_990)}\n${"c".repeat(1_000)}`;

    const short = await adapter.startRunProgress?.(incoming);
    await short?.complete(
      { text: answer, platformContext: {} },
      { idempotencyKey: "integration-response:task-once" },
    );
    const long = await adapter.startRunProgress?.(incoming);
    await long?.complete(
      { text: longAnswer, platformContext: {} },
      { idempotencyKey: "integration-response:task-long" },
    );

    const stops = requests.filter(
      (request) => request.method === "chat.stopStream",
    );
    const shortBody = JSON.stringify(stops.at(0)?.body);
    expect(shortBody.split(answer)).toHaveLength(2);
    expect(stops.at(0)?.body.blocks).toEqual([
      {
        type: "section",
        block_id: expect.stringMatching(/^agent_native_terminal_[0-9a-f]{32}$/),
        text: { type: "mrkdwn", text: answer },
      },
    ]);
    const longSections = stops.at(1)?.body.blocks ?? [];
    expect(longSections.length).toBeGreaterThan(1);
    for (const section of longSections) {
      expect(section.type).toBe("section");
      expect(section.text?.text.length).toBeLessThanOrEqual(3_000);
    }
    expect(
      JSON.stringify(stops.at(1)?.body).split("c".repeat(1_000)),
    ).toHaveLength(2);
  });

  it("swaps the Cancel button out when a Slack stream finishes", async () => {
    controlStoreMocks.createIntegrationControl.mockResolvedValueOnce(
      "ctl_cancel",
    );
    const requests = recordSlackCalls("999.006");
    const incoming = {
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    };

    await runWithRequestContext(
      {
        userEmail: "owner@example.com",
        integration: {
          taskId: "task-cancel",
          incoming,
          lineage: { runId: "run-cancel" },
        },
      },
      async () => {
        const progress = await slackAdapter({
          resolveBotToken: async () => "managed-token",
        }).startRunProgress?.(incoming);
        await progress?.onEvent({ type: "activity", label: "Reading" });
        await progress?.complete({ text: "Built.", platformContext: {} });
      },
    );

    const cancelBlock = {
      type: "actions",
      block_id: "agent-native-running-999.006",
      elements: [
        expect.objectContaining({
          action_id: "agent_native_cancel",
          value: "ctl_cancel",
        }),
      ],
    };
    const methods = requests.map((request) => request.method);
    const appends = requests.filter(
      (request) => request.method === "chat.appendStream",
    );
    expect(appends.at(0)?.body.chunks).toEqual([
      { type: "blocks", blocks: [cancelBlock] },
    ]);
    const swapIndex = requests.findIndex(
      (request) =>
        request.method === "chat.appendStream" &&
        request.body.chunks?.at(0)?.blocks?.at(0)?.type === "divider",
    );
    expect(requests.at(swapIndex)?.body.chunks).toEqual([
      {
        type: "blocks",
        blocks: [{ type: "divider", block_id: "agent-native-running-999.006" }],
      },
    ]);
    expect(swapIndex).toBe(methods.indexOf("chat.stopStream") - 1);
    expect(
      JSON.stringify(
        requests.find((request) => request.method === "chat.stopStream")?.body,
      ),
    ).not.toContain("agent_native_cancel");
  });

  it("swaps out a resumed stream's Cancel button when it fails", async () => {
    const requests = recordSlackCalls();
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).resumeRunProgress?.(
      {
        platform: "slack",
        externalThreadId: "A123:T123:C123:111.222",
        text: "build it",
        senderId: "U123",
        tenantId: "T123",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "111.222" },
      },
      { kind: "slack-stream", streamTs: "999.007" },
    );

    await progress?.fail("The request failed.");

    expect(requests.map((request) => request.method).slice(0, 2)).toEqual([
      "chat.appendStream",
      "chat.stopStream",
    ]);
    expect(requests.at(0)?.body.chunks).toEqual([
      {
        type: "blocks",
        blocks: [{ type: "divider", block_id: "agent-native-running-999.007" }],
      },
    ]);
  });

  it("adds no divider to a stream that never showed a Cancel button", async () => {
    const requests = recordSlackCalls("999.008");
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    await progress?.complete({ text: "Built.", platformContext: {} });

    expect(
      requests.filter((request) => request.method === "chat.appendStream"),
    ).toEqual([]);
  });

  it("resumes a Slack stream without starting a second task card", async () => {
    const requests: Array<{ method: string; body: Record<string, any> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requests.push({
          method: new URL(url).pathname.split("/").at(-1)!,
          body: init?.body ? JSON.parse(String(init.body)) : {},
        });
        return new Response(JSON.stringify({ ok: true }));
      }),
    );
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).resumeRunProgress?.(
      {
        platform: "slack",
        externalThreadId: "A123:T123:C123:111.222",
        text: "build it",
        senderId: "U123",
        tenantId: "T123",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "111.222" },
      },
      { kind: "slack-stream", streamTs: "999.003" },
    );

    await progress?.onEvent({
      type: "agent_call_progress",
      agent: "Design",
      state: "working",
      elapsedSeconds: 20,
      detail: "Continuing in the background",
    });
    await progress?.onEvent({
      type: "agent_call",
      agent: "Design",
      status: "done",
    });
    await progress?.complete({
      text: "Created the Design Ask.",
      platformContext: {},
    });

    expect(progress?.ref).toEqual({
      kind: "slack-stream",
      streamTs: "999.003",
    });
    expect(progress?.responseTargetRef).toBe("999.003");
    expect(
      requests.find((request) => request.method === "chat.startStream"),
    ).toBeUndefined();
    expect(
      requests.filter((request) => request.method === "chat.appendStream"),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          body: expect.objectContaining({
            ts: "999.003",
            chunks: [
              expect.objectContaining({
                type: "task_update",
                title: "Contact Design",
                status: "in_progress",
              }),
            ],
          }),
        }),
      ]),
    );
    expect(
      requests.find((request) => request.method === "chat.stopStream"),
    ).toMatchObject({
      body: expect.objectContaining({
        ts: "999.003",
        session_status: "closed",
      }),
    });
  });

  it("closes a Slack stream session when terminal delivery fails", async () => {
    const requests: Array<{ method: string; body: Record<string, any> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = new URL(url).pathname.split("/").at(-1)!;
        requests.push({
          method,
          body: init?.body ? JSON.parse(String(init.body)) : {},
        });
        return new Response(
          JSON.stringify(
            method === "chat.startStream"
              ? { ok: true, ts: "999.004" }
              : { ok: true },
          ),
        );
      }),
    );
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    await progress?.fail("The request failed.");

    expect(
      requests.find((request) => request.method === "chat.stopStream"),
    ).toMatchObject({
      body: expect.objectContaining({
        ts: "999.004",
        session_status: "closed",
      }),
    });
  });

  it("does not resume an invalid Slack progress reference", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).resumeRunProgress?.(
      {
        platform: "slack",
        externalThreadId: "A123:T123:C123:111.222",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "111.222" },
      },
      { kind: "not-slack", streamTs: "999.003" },
    );

    expect(progress).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("records a safe diagnostic when Slack rejects starting a native stream", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ok: false, error: "missing_scope" })),
      ),
    );

    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    expect(progress).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      "[slack] chat.startStream failed; using standard reply",
      {
        errorCode: "missing_scope",
        hasRecipientTeam: true,
        hasRecipientUser: true,
        isDirectMessage: false,
      },
    );
  });

  it("records a safe diagnostic when a native stream progress append fails", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const method = new URL(url).pathname.split("/").at(-1)!;
        if (method === "chat.startStream") {
          return new Response(JSON.stringify({ ok: true, ts: "999.002" }));
        }
        if (method === "chat.appendStream") {
          return new Response(
            JSON.stringify({ ok: false, error: "invalid_arguments" }),
          );
        }
        return new Response(JSON.stringify({ ok: true }));
      }),
    );
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "build it",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    await progress?.onEvent({
      type: "tool_start",
      tool: "create-report",
      id: "call-1",
      input: {},
    } as any);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(warn).toHaveBeenCalledWith(
      "[slack] chat.appendStream failed; progress may be stale",
      { chunkType: "task_update", errorCode: "invalid_arguments" },
    );
  });

  it("keeps one Slack task card updated with downstream A2A progress", async () => {
    vi.useFakeTimers();
    const requests: Array<{ method: string; body: Record<string, any> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = new URL(url).pathname.split("/").at(-1)!;
        requests.push({
          method,
          body: init?.body ? JSON.parse(String(init.body)) : {},
        });
        return new Response(
          JSON.stringify(
            method === "chat.startStream"
              ? { ok: true, ts: "999.001" }
              : { ok: true },
          ),
        );
      }),
    );
    const progress = await slackAdapter({
      resolveBotToken: async () => "managed-token",
    }).startRunProgress?.({
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "analyze launch performance",
      senderId: "U123",
      tenantId: "T123",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    });

    await progress?.onEvent({
      type: "agent_call",
      agent: "Analytics",
      status: "start",
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await progress?.onEvent({
      type: "agent_call_progress",
      agent: "Analytics",
      state: "working",
      elapsedSeconds: 30,
      detail: "Joining HubSpot and BigQuery data",
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await progress?.onEvent({
      type: "agent_call",
      agent: "Analytics",
      status: "done",
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await progress?.complete({ text: "Report complete.", platformContext: {} });

    const agentUpdates = requests
      .filter((request) => request.method === "chat.appendStream")
      .flatMap((request) => request.body.chunks ?? [])
      .filter(
        (chunk) =>
          chunk.type === "task_update" && chunk.title === "Contact Analytics",
      );

    expect(agentUpdates).toHaveLength(3);
    expect(new Set(agentUpdates.map((chunk) => chunk.id))).toEqual(
      new Set([agentUpdates[0]?.id]),
    );
    expect(agentUpdates.map((chunk) => chunk.status)).toEqual([
      "in_progress",
      "in_progress",
      "complete",
    ]);
    expect(agentUpdates[0]).toMatchObject({
      details: "I’m contacting Analytics for an answer.",
    });
    expect(agentUpdates[1]).toMatchObject({
      details:
        "Working · 30s — Joining HubSpot and BigQuery data. This is taking longer than usual, but Analytics is still working. I’ll post the result here.",
    });
  });

  it("aborts hung Slack delivery requests", async () => {
    vi.useFakeTimers();
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    let deliverySignal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("assistant.threads.setStatus")) {
          return Promise.resolve(new Response(JSON.stringify({ ok: true })));
        }
        deliverySignal = init?.signal ?? undefined;
        return new Promise<Response>((resolve) => {
          init?.signal?.addEventListener("abort", () => {
            resolve(new Response(JSON.stringify({ ok: true })));
          });
        });
      }),
    );

    const delivery = slackAdapter().sendResponse(
      { text: "done", platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "make a deck",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    await vi.advanceTimersByTimeAsync(10_000);
    await delivery;

    expect(deliverySignal?.aborted).toBe(true);
  });

  it("keeps generated Slack section blocks within Block Kit limits", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: any[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    await slackAdapter().sendResponse(
      { text: "a".repeat(3605), platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "ask starter",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    const sectionBlocks = deliveryBodies[0].blocks.filter(
      (block: any) => block.type === "section",
    );
    expect(sectionBlocks).toHaveLength(2);
    expect(
      sectionBlocks.every((block: any) => block.text.text.length <= 3000),
    ).toBe(true);
  });

  it("returns the provider message timestamp as a delivery receipt", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              String(url).includes("chat.postMessage")
                ? { ok: true, ts: "1783979488.631319" }
                : { ok: true },
            ),
          ),
        ),
      ),
    );

    const receipt = await slackAdapter().sendResponse(
      { text: "done", platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "make a design ask",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(receipt).toEqual({
      status: "delivered",
      messageRefs: ["1783979488.631319"],
    });
  });

  it("reconciles accepted terminal chunks before retrying a fresh post", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: Array<Record<string, unknown>> = [];
    const reconciliationUrls: string[] = [];
    let reconciliationCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("conversations.replies")) {
          reconciliationUrls.push(String(url));
          reconciliationCalls += 1;
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ok: true,
                messages:
                  reconciliationCalls === 1
                    ? []
                    : deliveryBodies.map((body, index) => ({
                        ts: `message-${index + 1}`,
                        blocks: body.blocks,
                      })),
              }),
            ),
          );
        }
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ok: true,
                ts: `message-${deliveryBodies.length}`,
              }),
            ),
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );
    const message = { text: "x".repeat(8_100), platformContext: {} };
    const incoming = {
      platform: "slack",
      externalThreadId: "C123:123.456",
      text: "make a design ask",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "123.456" },
    };
    const opts = {
      idempotencyKey: "a2a-continuation:cont-1",
      reconcileAfter: 1_783_979_263_000,
    };

    const firstReceipt = await slackAdapter().sendResponse(
      message,
      incoming,
      opts,
    );
    const retryReceipt = await slackAdapter().sendResponse(
      message,
      incoming,
      opts,
    );

    expect(deliveryBodies).toHaveLength(3);
    expect(reconciliationCalls).toBe(2);
    const markers = deliveryBodies.map(
      (body) =>
        (body.blocks as Array<{ block_id?: string }> | undefined)?.[0]
          ?.block_id,
    );
    expect(new Set(markers).size).toBe(3);
    expect(
      markers.every(
        (marker) =>
          typeof marker === "string" &&
          /^agent_native_terminal_[0-9a-f]{32}$/.test(marker),
      ),
    ).toBe(true);
    expect(firstReceipt).toEqual({
      status: "delivered",
      messageRefs: ["message-1", "message-2", "message-3"],
    });
    expect(retryReceipt).toEqual(firstReceipt);
    expect(reconciliationUrls[0]).toContain("oldest=1783979263");
  });

  it("fails closed when terminal delivery reconciliation is unavailable", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        deliveryUrls.push(String(url));
        return Promise.resolve(
          new Response(
            JSON.stringify(
              String(url).includes("conversations.replies")
                ? { ok: false, error: "ratelimited" }
                : { ok: true, ts: "unexpected" },
            ),
          ),
        );
      }),
    );

    await expect(
      slackAdapter().sendResponse(
        { text: "done", platformContext: {} },
        {
          platform: "slack",
          externalThreadId: "C123:123.456",
          text: "make a design ask",
          timestamp: 1,
          platformContext: { channelId: "C123", threadTs: "123.456" },
        },
        { idempotencyKey: "a2a-continuation:cont-1" },
      ),
    ).rejects.toThrow("ratelimited");

    expect(deliveryUrls.some((url) => url.includes("chat.postMessage"))).toBe(
      false,
    );
  });

  it("aborts a stalled reconciliation body before a fresh post outlives its claim", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const controller = new AbortController();
    const deliveryUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        deliveryUrls.push(String(url));
        return Promise.resolve({
          json: () =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener(
                "abort",
                () => reject(init.signal?.reason),
                { once: true },
              );
            }),
        } as Response);
      }),
    );

    const delivery = slackAdapter().sendResponse(
      { text: "done", platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "make a design ask",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
      {
        idempotencyKey: "a2a-continuation:cont-1",
        signal: controller.signal,
      },
    );
    await vi.waitFor(() => expect(deliveryUrls).toHaveLength(1));
    controller.abort(new Error("delivery claim expired"));

    await expect(delivery).rejects.toThrow("delivery claim expired");
    expect(deliveryUrls).toEqual([
      expect.stringContaining("conversations.replies"),
    ]);
  });

  it("does not replace a strict stable target with a fresh terminal post", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        deliveryUrls.push(String(url));
        return Promise.resolve(
          new Response(
            JSON.stringify(
              String(url).includes("chat.update")
                ? { ok: false, error: "message_not_found" }
                : { ok: true },
            ),
          ),
        );
      }),
    );

    await expect(
      slackAdapter().sendResponse(
        { text: "done", platformContext: {} },
        {
          platform: "slack",
          externalThreadId: "C123:123.456",
          text: "make a design ask",
          timestamp: 1,
          platformContext: { channelId: "C123", threadTs: "123.456" },
        },
        {
          idempotencyKey: "a2a-continuation:cont-1",
          placeholderRef: "1719000000.000001",
          strictTargetRef: true,
        },
      ),
    ).rejects.toThrow("message_not_found");

    expect(deliveryUrls.some((url) => url.includes("chat.postMessage"))).toBe(
      false,
    );
  });

  it("reconciles a completed native stream before retrying its strict target", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryMethods: string[] = [];
    let terminalBlocks: Array<{ block_id?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = new URL(url).pathname.split("/").at(-1)!;
        deliveryMethods.push(method);
        if (method === "chat.stopStream") {
          const body = JSON.parse(String(init?.body ?? "{}"));
          terminalBlocks = body.blocks ?? [];
          return new Response(JSON.stringify({ ok: true }));
        }
        if (method === "conversations.replies") {
          return new Response(
            JSON.stringify({
              ok: true,
              messages: [{ ts: "999.003", blocks: terminalBlocks }],
            }),
          );
        }
        return new Response(JSON.stringify({ ok: true, ts: "999.003" }));
      }),
    );
    const adapter = slackAdapter();
    const incoming = {
      platform: "slack",
      externalThreadId: "C123:123.456",
      text: "make a design ask",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "123.456" },
    };
    const progress = await adapter.resumeRunProgress?.(incoming, {
      kind: "slack-stream",
      streamTs: "999.003",
    });

    await progress?.complete(
      { text: "done", platformContext: {} },
      { idempotencyKey: "integration-response:task-qa" },
    );
    const receipt = await adapter.sendResponse(
      { text: "done", platformContext: {} },
      incoming,
      {
        idempotencyKey: "integration-response:task-qa",
        placeholderRef: "999.003",
        strictTargetRef: true,
      },
    );

    expect(terminalBlocks[0]?.block_id).toMatch(
      /^agent_native_terminal_[0-9a-f]{32}$/,
    );
    expect(receipt).toEqual({
      status: "delivered",
      messageRefs: ["999.003"],
    });
    expect(deliveryMethods).toContain("conversations.replies");
    expect(deliveryMethods).not.toContain("chat.update");
  });

  it("fails delivery when no Slack bot token is configured", async () => {
    await expect(
      slackAdapter().sendResponse(
        { text: "done", platformContext: {} },
        {
          platform: "slack",
          externalThreadId: "C123:123.456",
          text: "make a design ask",
          timestamp: 1,
          platformContext: { channelId: "C123", threadTs: "123.456" },
        },
      ),
    ).rejects.toThrow("no Slack bot token is configured");
  });

  it("does not send whitespace-only Slack replies", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        deliveryUrls.push(String(url));
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    await slackAdapter().sendResponse(
      { text: " \n\t ", platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "ask starter",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(
      deliveryUrls.some(
        (url) =>
          url.includes("chat.postMessage") || url.includes("chat.update"),
      ),
    ).toBe(false);
  });

  it("drops blank Slack chunks and still sends non-empty content", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: any[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    await slackAdapter().sendResponse(
      {
        text: `${" ".repeat(4001)}Deck: https://example.com/decks/qa`,
        platformContext: {},
      },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "ask slides",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(deliveryBodies).toHaveLength(1);
    expect(deliveryBodies[0].text).toBe("Deck: https://example.com/decks/qa");
  });

  it("does not send whitespace-only proactive Slack messages", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        deliveryUrls.push(String(url));
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    await slackAdapter().sendMessageToTarget?.(
      { text: "\n\n ", platformContext: {} },
      { platform: "slack", destination: "C123" },
    );

    expect(deliveryUrls.some((url) => url.includes("chat.postMessage"))).toBe(
      false,
    );
  });

  it("fails proactive delivery when no Slack bot token is configured", async () => {
    await expect(
      slackAdapter().sendMessageToTarget?.(
        { text: "hello", platformContext: {} },
        { platform: "slack", destination: "C123" },
      ),
    ).rejects.toThrow("no bot token for outbound target");
  });

  it("fails proactive delivery when Slack omits its message timestamp", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ok: true }), {
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    await expect(
      slackAdapter().sendMessageToTarget?.(
        { text: "hello", platformContext: {} },
        { platform: "slack", destination: "C123" },
      ),
    ).rejects.toThrow("delivery was not confirmed");
  });

  it("keeps block-rich Slack replies when fallback text is blank", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: any[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    const blocks = [
      {
        type: "section",
        text: { type: "mrkdwn", text: "Deck is ready." },
      },
    ];

    await slackAdapter().sendResponse(
      {
        text: " ",
        platformContext: { blocks },
      },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "ask slides",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(deliveryBodies).toHaveLength(1);
    expect(deliveryBodies[0].text).toBe("Response");
    expect(deliveryBodies[0].blocks).toEqual(blocks);
  });

  it("posts HTTPS Markdown images as Slack image blocks with their alt text", async () => {
    fileUploadMocks.findFileUploadProviderOwningUrl.mockResolvedValue({
      id: "builder",
    });
    const adapter = slackAdapter();
    const formatted = adapter.formatAgentResponse?.(
      "Before ![chart](https://example.test/chart.png) after ![private](http://example.test/private.png)",
    );

    expect(formatted?.text).not.toContain("https://example.test/chart.png");
    expect(formatted?.text).toContain(
      "!<http://example.test/private.png|private>",
    );
    expect(formatted?.platformContext.imageUrls).toEqual([
      { url: "https://example.test/chart.png", alt: "chart" },
    ]);
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const delivered: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          delivered.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ts: "123.456" })),
        );
      }),
    );
    await adapter.sendResponse?.(formatted!, {
      platform: "slack",
      externalThreadId: "C123:123.456",
      text: "request",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "123.456" },
    });
    expect(delivered[0].blocks).toContainEqual(
      expect.objectContaining({
        type: "image",
        image_url: "https://example.test/chart.png",
        alt_text: "chart",
      }),
    );
  });

  it("sends image-only Markdown replies once as a Slack image block", async () => {
    fileUploadMocks.findFileUploadProviderOwningUrl.mockResolvedValue({
      id: "builder",
    });
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const delivered: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage"))
          delivered.push(JSON.parse(String(init?.body ?? "{}")));
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ts: "123.456" })),
        );
      }),
    );
    const adapter = slackAdapter();
    const formatted = adapter.formatAgentResponse?.(
      "![QR code](https://example.test/qr.png)",
    )!;
    await adapter.sendResponse?.(formatted, {
      platform: "slack",
      externalThreadId: "C123:123.456",
      text: "request",
      timestamp: 1,
      platformContext: { channelId: "C123", threadTs: "123.456" },
    });
    expect(delivered).toHaveLength(1);
    expect(delivered[0].text).toBe("QR code");
    expect(delivered[0].blocks).toEqual([
      {
        type: "image",
        image_url: "https://example.test/qr.png",
        alt_text: "QR code",
      },
    ]);
  });

  it("builds first-message sections from the first chunk and preserves auxiliary blocks", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ts: "123.456" })),
        );
      }),
    );

    const responseText = `${"first chunk ".repeat(450)}follow-up chunk`;
    const blocks = [
      { type: "section", text: { type: "mrkdwn", text: "full response" } },
      {
        type: "image",
        image_url: "https://example.test/chart.png",
        alt_text: "chart",
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open thread" },
            url: "https://example.test/thread",
          },
        ],
      },
    ];
    await slackAdapter().sendResponse(
      { text: responseText, platformContext: { blocks } },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "request",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(deliveryBodies).toHaveLength(2);
    const firstSections = deliveryBodies[0].blocks.filter(
      (block: any) => block.type === "section",
    );
    expect(firstSections[0].text.text.length).toBeLessThanOrEqual(3000);
    expect(responseText.startsWith(firstSections[0].text.text)).toBe(true);
    expect(
      firstSections.map((block: any) => block.text.text).join(""),
    ).not.toContain("follow-up chunk");
    expect(deliveryBodies[0].blocks).toContainEqual(
      expect.objectContaining({ type: "image", alt_text: "chart" }),
    );
    expect(deliveryBodies[0].blocks).toContainEqual(
      expect.objectContaining({ type: "actions" }),
    );
    expect(deliveryBodies[1].text).toContain("follow-up chunk");
    expect(deliveryBodies[1].blocks).toBeUndefined();
  });

  it("keeps unowned Markdown image URLs as links instead of loading them", async () => {
    fileUploadMocks.findFileUploadProviderOwningUrl.mockResolvedValue(null);
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const delivered: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage"))
          delivered.push(JSON.parse(String(init?.body ?? "{}")));
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ts: "123.456" })),
        );
      }),
    );

    const adapter = slackAdapter();
    await adapter.sendResponse?.(
      adapter.formatAgentResponse?.(
        "![external](https://outside.example.test/image.png)",
      )!,
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "request",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(
      fileUploadMocks.findFileUploadProviderOwningUrl,
    ).toHaveBeenCalledWith("https://outside.example.test/image.png");
    expect(delivered).toHaveLength(1);
    expect(delivered[0].text).toContain(
      "Image: https://outside.example.test/image.png",
    );
    expect(delivered[0].blocks).not.toContainEqual(
      expect.objectContaining({ type: "image" }),
    );
    expect(delivered[0].unfurl_media).toBe(false);
  });

  it("caps image blocks at Slack's 50-block limit", async () => {
    fileUploadMocks.findFileUploadProviderOwningUrl.mockResolvedValue({
      id: "builder",
    });
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const delivered: any[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage"))
          delivered.push(JSON.parse(String(init?.body ?? "{}")));
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, ts: "123.456" })),
        );
      }),
    );
    const reply = Array.from(
      { length: 55 },
      (_, index) => `![Image ${index}](https://example.test/${index}.png)`,
    ).join(" ");

    await slackAdapter().sendResponse?.(
      slackAdapter().formatAgentResponse?.(reply)!,
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "request",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    expect(delivered).toHaveLength(1);
    expect(delivered[0].blocks).toHaveLength(50);
    expect(
      delivered[0].blocks.every((block: any) => block.type === "image"),
    ).toBe(true);
  });

  it("does not send oversized Markdown image URLs as image blocks", async () => {
    const formatted = slackAdapter().formatAgentResponse?.(
      `![large](https://example.test/${"a".repeat(3_000)})`,
    );

    expect(formatted?.platformContext).not.toHaveProperty("imageUrls");
    expect(formatted?.text).toContain("https://example.test/");
  });

  it("splits Slack section blocks by UTF-8 bytes, not JS character length", async () => {
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    const deliveryBodies: any[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes("chat.postMessage")) {
          deliveryBodies.push(JSON.parse(String(init?.body ?? "{}")));
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true })));
      }),
    );

    await slackAdapter().sendResponse(
      { text: `${"a".repeat(2994)}🗄️`, platformContext: {} },
      {
        platform: "slack",
        externalThreadId: "C123:123.456",
        text: "ask starter",
        timestamp: 1,
        platformContext: { channelId: "C123", threadTs: "123.456" },
      },
    );

    const sectionBlocks = deliveryBodies[0].blocks.filter(
      (block: any) => block.type === "section",
    );
    expect(sectionBlocks.length).toBeGreaterThan(1);
    expect(
      sectionBlocks.every(
        (block: any) => Buffer.byteLength(block.text.text, "utf8") <= 3000,
      ),
    ).toBe(true);
  });
});

function slackEvent(overrides: Record<string, unknown> = {}) {
  return {
    context: {
      __rawBody: JSON.stringify({
        type: "event_callback",
        team_id: "T123",
        api_app_id: "A123",
        event_id: "Ev123",
        event: {
          type: "app_mention",
          channel: "C123",
          user: "U123",
          text: "<@BOT> ship it",
          ts: "123.456",
        },
        ...overrides,
      }),
    },
  } as any;
}

describe("slackAdapter getStatus", () => {
  const savedEnv = {
    SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN,
    SLACK_SIGNING_SECRET: process.env.SLACK_SIGNING_SECRET,
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  function saveBotToken(token: string) {
    process.env.SLACK_BOT_TOKEN = token;
    process.env.SLACK_SIGNING_SECRET = "signing-secret-example";
  }

  function stubAuthTest(body: Record<string, unknown>) {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(body)));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("reports a saved bot token Slack rejects, without the token", async () => {
    saveBotToken("xoxb-rejected-status-example");
    const fetchMock = stubAuthTest({ ok: false, error: "invalid_auth" });

    const status = await slackAdapter().getStatus();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://slack.com/api/auth.test",
      expect.objectContaining({
        method: "POST",
        redirect: "manual",
        signal: expect.any(AbortSignal),
      }),
    );
    expect(status.configured).toBe(true);
    expect(status.details).toMatchObject({
      hasToken: true,
      botTokenHealth: "revoked",
      botTokenError: "invalid_auth",
    });
    expect(status.details).not.toHaveProperty("botTokenShared");
    expect(status.error).toContain(
      "Slack rejected the saved bot token (invalid_auth)",
    );
    expect(JSON.stringify(status)).not.toContain(
      "xoxb-rejected-status-example",
    );
  });

  it("treats an expired token as rejected", async () => {
    saveBotToken("xoxb-expired-status-example");
    stubAuthTest({ ok: false, error: "token_expired" });

    const status = await slackAdapter().getStatus();

    expect(status.details).toMatchObject({
      botTokenHealth: "revoked",
      botTokenError: "token_expired",
    });
  });

  it("keeps other Slack answers out of the status", async () => {
    saveBotToken("xoxb-other-error-status-example");
    stubAuthTest({ ok: false, error: "ratelimited" });

    const status = await slackAdapter().getStatus();

    expect(status.details).toMatchObject({
      botTokenHealth: "degraded",
      botTokenError: null,
    });
    expect(status.error).toBeUndefined();
  });

  it("reports a working bot token as healthy", async () => {
    saveBotToken("xoxb-healthy-status-example");
    stubAuthTest({ ok: true, team_id: "T123", bot_id: "B123" });

    const status = await slackAdapter().getStatus();

    expect(status.details).toMatchObject({
      botTokenHealth: "healthy",
      botTokenError: null,
    });
    expect(status.error).toBeUndefined();
  });

  it("doesn't call the token rejected when Slack can't be reached", async () => {
    saveBotToken("xoxb-unreachable-status-example");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );

    const status = await slackAdapter().getStatus();

    expect(status.details).toMatchObject({ botTokenHealth: "degraded" });
    expect(status.error).toBeUndefined();
  });

  it("asks Slack once when status requests overlap", async () => {
    saveBotToken("xoxb-overlapping-status-example");
    let answer: (response: Response) => void = () => undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = slackAdapter();

    const statuses = Promise.all([adapter.getStatus(), adapter.getStatus()]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    // fixed-sleep-ok: gives the second status call time to make its own Slack request if overlapping checks weren't shared
    await new Promise((resolve) => setTimeout(resolve, 20));
    answer(new Response(JSON.stringify({ ok: false, error: "invalid_auth" })));

    for (const status of await statuses) {
      expect(status.details).toMatchObject({ botTokenHealth: "revoked" });
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks Slack about a token at most once every five minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
    saveBotToken("xoxb-cached-status-example");
    const fetchMock = stubAuthTest({ ok: false, error: "invalid_auth" });
    const adapter = slackAdapter();

    await adapter.getStatus();
    vi.setSystemTime(new Date("2026-11-26T12:04:59Z"));
    await adapter.getStatus();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-11-26T12:05:01Z"));
    await adapter.getStatus();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("asks again after 30 seconds when Slack couldn't be reached", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
    saveBotToken("xoxb-retry-status-example");
    const fetchMock = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    vi.stubGlobal("fetch", fetchMock);
    const adapter = slackAdapter();

    await adapter.getStatus();
    vi.setSystemTime(new Date("2026-11-26T12:00:29Z"));
    await adapter.getStatus();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-11-26T12:00:31Z"));
    await adapter.getStatus();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("checks a replaced token right away", async () => {
    saveBotToken("xoxb-replaced-old-status-example");
    stubAuthTest({ ok: false, error: "invalid_auth" });
    const adapter = slackAdapter();
    await adapter.getStatus();

    saveBotToken("xoxb-replaced-new-status-example");
    const fetchMock = stubAuthTest({ ok: true, team_id: "T123" });
    const status = await adapter.getStatus();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(status.details).toMatchObject({ botTokenHealth: "healthy" });
    expect(status.error).toBeUndefined();
  });

  it("leaves the status alone when a managed workspace is connected", async () => {
    saveBotToken("xoxb-rejected-with-managed-status-example");
    stubAuthTest({ ok: false, error: "invalid_auth" });
    installationStoreMocks.listIntegrationInstallations.mockResolvedValueOnce([
      {
        id: "installation-1",
        status: "connected",
        teamId: "T123",
        teamName: "Example",
        enterpriseId: null,
        health: "healthy",
        scopes: ["chat:write"],
      },
    ] as never);

    const status = await runWithRequestContext(
      { userEmail: "owner@example.com" },
      () => slackAdapter().getStatus(),
    );

    expect(status.details).toMatchObject({
      botTokenHealth: "revoked",
      managedInstallationCount: 1,
    });
    expect(status.error).toBeUndefined();
  });

  it("doesn't count a rejected server-wide token as this workspace's", async () => {
    saveBotToken("xoxb-shared-rejected-status-example");
    stubAuthTest({ ok: false, error: "account_inactive" });
    credentialProviderMocks.isTrustedSelfHostedRuntime.mockReturnValueOnce(
      false,
    );

    const status = await slackAdapter().getStatus();

    expect(status.configured).toBe(false);
    expect(status.details).toMatchObject({
      hasToken: true,
      botTokenShared: true,
      botTokenHealth: "revoked",
      botTokenError: "account_inactive",
    });
    expect(status.error).toContain(
      "Slack rejected the bot token this server provides (account_inactive)",
    );
    expect(status.error).toContain("Connect a Slack workspace with OAuth");
    expect(status.error).not.toContain("Reinstall the Slack app");
    expect(status.error).not.toContain("bot token and signing secret");
    expect(JSON.stringify(status)).not.toContain(
      "xoxb-shared-rejected-status-example",
    );
  });

  it("keeps a working server-wide token configured", async () => {
    saveBotToken("xoxb-shared-healthy-status-example");
    stubAuthTest({ ok: true, team_id: "T123", bot_id: "B123" });
    credentialProviderMocks.isTrustedSelfHostedRuntime.mockReturnValueOnce(
      false,
    );

    const status = await slackAdapter().getStatus();

    expect(status.configured).toBe(true);
    expect(status.details).toMatchObject({
      botTokenShared: true,
      botTokenHealth: "healthy",
    });
    expect(status.error).toBeUndefined();
  });

  it("doesn't call Slack when no bot token is saved", async () => {
    delete process.env.SLACK_BOT_TOKEN;
    process.env.SLACK_SIGNING_SECRET = "signing-secret-example";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const status = await slackAdapter().getStatus();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(status.details).not.toHaveProperty("botTokenHealth");
  });
});
