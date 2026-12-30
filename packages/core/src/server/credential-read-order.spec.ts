import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readRole: vi.fn(),
  settings: new Map<string, Record<string, unknown>>(),
  readSetting: vi.fn(),
  userRows: vi.fn(),
  legacyRows: vi.fn(),
  builderGrant: vi.fn(),
}));

vi.mock("./personal-provider-key-policy.js", () => ({
  readStoredOrgMemberRole: mocks.readRole,
}));
vi.mock("../settings/user-settings.js", () => ({
  getUserSettingEntry: mocks.readSetting,
  mutateUserSetting: async (
    email: string,
    key: string,
    updater: (
      current: Record<string, unknown> | null,
    ) => Record<string, unknown>,
  ) => {
    const next = updater(mocks.settings.get(`${email}|${key}`) ?? null);
    mocks.settings.set(`${email}|${key}`, next);
    return next;
  },
}));
vi.mock("../secrets/storage.js", () => ({
  listAppSecretSummaries: mocks.userRows,
}));
vi.mock("../settings/store.js", () => ({
  listSettingsByPrefix: mocks.legacyRows,
}));
vi.mock("./builder-oauth.js", () => ({
  hasStoredBuilderOAuthGrant: mocks.builderGrant,
}));

import {
  readOptionalKeyCache,
  writeOptionalKeyCache,
} from "../secrets/optional-key-cache.js";
import {
  getAgentEngineStatusCacheSizeForTests,
  memoizeAgentEngineStatus,
} from "./agent-engine-status-cache.js";
import {
  holdsPersonalCredential,
  orderCredentialScopes,
  readsSharedCredentialFirst,
  writeCredentialChoice,
} from "./credential-read-order.js";
import { runWithRequestContext } from "./request-context.js";

const EMAIL = "a@b.com";
const CHOICES = `${EMAIL}|credential-choices:org-1`;
const refs = [
  { scope: "user", scopeId: EMAIL },
  { scope: "org", scopeId: "org-1" },
  { scope: "workspace", scopeId: "org-1" },
  { scope: "workspace", scopeId: `solo:${EMAIL}` },
];

function holdsPersonally(
  userKeys: string[],
  options: { solo?: string[]; legacy?: string[]; builderGrant?: boolean } = {},
) {
  mocks.userRows.mockImplementation(async (scope: string) =>
    (scope === "user" ? userKeys : (options.solo ?? [])).map((key) => ({
      key,
    })),
  );
  mocks.legacyRows.mockResolvedValue(
    (options.legacy ?? []).map((key) => ({
      key: `u:${EMAIL}:credential:${key}`,
      value: {},
    })),
  );
  mocks.builderGrant.mockResolvedValue(options.builderGrant ?? false);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.settings.clear();
  mocks.readSetting.mockImplementation(async (email: string, key: string) => {
    const value = mocks.settings.get(`${email}|${key}`);
    return value === undefined ? { found: false } : { found: true, value };
  });
  holdsPersonally([]);
});

describe("credential read order", () => {
  it("reads a member's own credential first and records no choices", async () => {
    mocks.readRole.mockResolvedValue("member");
    holdsPersonally(["OPENAI_API_KEY"]);
    const ordered = await orderCredentialScopes(
      refs,
      "OPENAI_API_KEY",
      "org-1",
      EMAIL,
    );
    expect(ordered.map((r) => r.scope)).toEqual([
      "user",
      "org",
      "workspace",
      "workspace",
    ]);
    expect(mocks.settings.get(CHOICES)).toEqual({ shared: [] });
  });

  it("keeps an owner or admin on the org's credentials they held personally on first read", async () => {
    for (const role of ["owner", "admin"]) {
      mocks.settings.clear();
      mocks.readRole.mockResolvedValue(role);
      holdsPersonally(["OPENAI_API_KEY"], {
        solo: ["ANTHROPIC_API_KEY"],
        legacy: ["SLACK_BOT_TOKEN"],
        builderGrant: true,
      });
      const ordered = await orderCredentialScopes(
        refs,
        "OPENAI_API_KEY",
        "org-1",
        EMAIL,
      );
      expect(ordered.map((r) => r.scopeId)).toEqual([
        "org-1",
        "org-1",
        EMAIL,
        `solo:${EMAIL}`,
      ]);
      expect(mocks.settings.get(CHOICES)).toEqual({
        shared: [
          "ANTHROPIC_API_KEY",
          "OPENAI_API_KEY",
          "SLACK_BOT_TOKEN",
          "builder",
        ],
      });
      await expect(
        readsSharedCredentialFirst("GEMINI_API_KEY", "org-1", EMAIL),
      ).resolves.toBe(false);
    }
  });

  it("follows a recorded choice for every role without reading the role", async () => {
    mocks.settings.set(CHOICES, { shared: ["OPENAI_API_KEY"] });
    await expect(
      readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
    ).resolves.toBe(true);
    await expect(
      readsSharedCredentialFirst("ANTHROPIC_API_KEY", "org-1", EMAIL),
    ).resolves.toBe(false);
    expect(mocks.readRole).not.toHaveBeenCalled();
  });

  it("switches one credential each way and leaves the others", async () => {
    mocks.settings.set(CHOICES, { shared: ["STRIPE_SECRET_KEY"] });
    await writeCredentialChoice({
      email: "A@b.com",
      orgId: "org-1",
      key: "ACME_API_TOKEN",
      use: "shared",
    });
    expect(mocks.settings.get(CHOICES)).toEqual({
      shared: ["ACME_API_TOKEN", "STRIPE_SECRET_KEY"],
    });
    await writeCredentialChoice({
      email: EMAIL,
      orgId: "org-1",
      key: "STRIPE_SECRET_KEY",
      use: "personal",
    });
    expect(mocks.settings.get(CHOICES)).toEqual({ shared: ["ACME_API_TOKEN"] });
  });

  it("drops cached agent engine status and optional keys when a choice changes", async () => {
    await memoizeAgentEngineStatus({ userEmail: EMAIL, orgId: "org-1" }, () =>
      Promise.resolve("before"),
    );
    writeOptionalKeyCache("jev:a@b.com", "before");
    expect(getAgentEngineStatusCacheSizeForTests()).toBe(1);
    await writeCredentialChoice({
      email: EMAIL,
      orgId: "org-1",
      key: "OPENAI_API_KEY",
      use: "shared",
    });
    expect(getAgentEngineStatusCacheSizeForTests()).toBe(0);
    expect(readOptionalKeyCache("jev:a@b.com")).toEqual({ hit: false });
  });

  it("makes one choice for a Builder.io connection's keys", async () => {
    mocks.settings.set(CHOICES, { shared: ["builder"] });
    for (const key of ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"]) {
      await expect(
        readsSharedCredentialFirst(key, "org-1", EMAIL),
      ).resolves.toBe(true);
    }
  });

  it.each([
    [
      "a model provider's key and endpoint",
      "OPENAI_API_KEY",
      "OPENAI_BASE_URL",
    ],
    ["a connection's keys", "JIRA_API_TOKEN", "JIRA_BASE_URL"],
    [
      "an MCP OAuth client's fallback pairs",
      "HUBSPOT_CLIENT_ID",
      "HUBSPOT_MCP_CLIENT_ID",
    ],
    [
      "an OAuth client's secret and id",
      "GOOGLE_CLIENT_SECRET",
      "GOOGLE_CLIENT_ID",
    ],
    [
      "a workspace OAuth client's fallback pairs",
      "GITHUB_INTEGRATION_CLIENT_SECRET",
      "GITHUB_CLIENT_ID",
    ],
    [
      "a Salesforce consumer key and client secret",
      "SALESFORCE_CONSUMER_KEY",
      "SALESFORCE_CLIENT_SECRET",
    ],
    ["a workspace OAuth client", "SLACK_CLIENT_SECRET", "SLACK_CLIENT_ID"],
  ])("makes one choice for %s", async (_label, switched, sibling) => {
    mocks.settings.set(CHOICES, { shared: [] });
    await writeCredentialChoice({
      email: EMAIL,
      orgId: "org-1",
      key: switched,
      use: "shared",
    });
    await expect(
      readsSharedCredentialFirst(sibling, "org-1", EMAIL),
    ).resolves.toBe(true);
    await expect(
      readsSharedCredentialFirst("ACME_API_TOKEN", "org-1", EMAIL),
    ).resolves.toBe(false);
    await writeCredentialChoice({
      email: EMAIL,
      orgId: "org-1",
      key: sibling,
      use: "personal",
    });
    await expect(
      readsSharedCredentialFirst(switched, "org-1", EMAIL),
    ).resolves.toBe(false);
  });

  it("follows a choice stored under any key of a connection", async () => {
    mocks.settings.set(CHOICES, { shared: ["JIRA_USER_EMAIL"] });
    await expect(
      readsSharedCredentialFirst("JIRA_API_TOKEN", "org-1", EMAIL),
    ).resolves.toBe(true);
  });

  it("reads nothing without an org or without both kinds of rows", async () => {
    await expect(
      readsSharedCredentialFirst("OPENAI_API_KEY", null, EMAIL),
    ).resolves.toBe(false);
    await orderCredentialScopes(
      refs.slice(0, 1),
      "OPENAI_API_KEY",
      "org-1",
      EMAIL,
    );
    await orderCredentialScopes(
      refs.slice(1, 3),
      "OPENAI_API_KEY",
      "org-1",
      EMAIL,
    );
    expect(mocks.readSetting).not.toHaveBeenCalled();
    expect(mocks.readRole).not.toHaveBeenCalled();
  });

  it("throws on unreadable choices or role, and records nothing", async () => {
    mocks.readSetting.mockRejectedValueOnce(new Error("settings timed out"));
    await expect(
      readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
    ).rejects.toThrow("settings timed out");
    mocks.readRole.mockRejectedValueOnce(new Error("db query timed out"));
    await expect(
      readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
    ).rejects.toThrow("db query timed out");
    expect(mocks.settings.has(CHOICES)).toBe(false);
  });

  it.each([{ shared: "OPENAI_API_KEY" }, { shared: [1] }, {}])(
    "throws on malformed stored choices %j and keeps them",
    async (stored) => {
      mocks.settings.set(CHOICES, stored);
      await expect(
        readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
      ).rejects.toThrow("credential-choices:org-1");
      await expect(
        writeCredentialChoice({
          email: EMAIL,
          orgId: "org-1",
          key: "OPENAI_API_KEY",
          use: "shared",
        }),
      ).rejects.toThrow("credential-choices:org-1");
      expect(mocks.settings.get(CHOICES)).toEqual(stored);
    },
  );

  it("treats missing org tables as no managers", async () => {
    mocks.readRole.mockRejectedValueOnce(
      Object.assign(new Error("missing"), { code: "42P01" }),
    );
    holdsPersonally(["OPENAI_API_KEY"]);
    await expect(
      readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
    ).resolves.toBe(false);
    expect(mocks.settings.get(CHOICES)).toEqual({ shared: [] });
  });

  it("answers a request another app makes for the person as a first read would, recording nothing", async () => {
    holdsPersonally(["OPENAI_API_KEY"]);
    for (const [role, shared] of [
      ["owner", true],
      ["member", false],
    ] as const) {
      mocks.readRole.mockResolvedValue(role);
      await runWithRequestContext(
        {
          userEmail: EMAIL,
          orgId: "org-1",
          a2aIdentityAssurance: "org-member",
        },
        async () => {
          await expect(
            readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
          ).resolves.toBe(shared);
        },
      );
    }
    expect(mocks.settings.has(CHOICES)).toBe(false);

    mocks.settings.set(CHOICES, { shared: ["OPENAI_API_KEY"] });
    await runWithRequestContext(
      { userEmail: EMAIL, orgId: "org-1", a2aIdentityAssurance: "org-member" },
      async () => {
        await expect(
          readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
        ).resolves.toBe(true);
      },
    );
  });

  it("reads choices once per request, retries a failed read, and sees its own switch", async () => {
    mocks.settings.set(CHOICES, { shared: [] });
    await runWithRequestContext({ userEmail: EMAIL }, async () => {
      mocks.readSetting.mockRejectedValueOnce(new Error("blip"));
      await expect(
        readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", "A@b.com"),
      ).rejects.toThrow("blip");
      await expect(
        readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
      ).resolves.toBe(false);
      await expect(
        readsSharedCredentialFirst("ANTHROPIC_API_KEY", "org-1", EMAIL),
      ).resolves.toBe(false);
      expect(mocks.readSetting).toHaveBeenCalledTimes(2);

      await writeCredentialChoice({
        email: EMAIL,
        orgId: "org-1",
        key: "OPENAI_API_KEY",
        use: "shared",
      });
      await expect(
        readsSharedCredentialFirst("OPENAI_API_KEY", "org-1", EMAIL),
      ).resolves.toBe(true);
    });
  });

  it("keeps an owner's other first-read choices when their first act is a switch", async () => {
    mocks.readRole.mockResolvedValue("owner");
    holdsPersonally(["OPENAI_API_KEY", "STRIPE_SECRET_KEY"]);
    await writeCredentialChoice({
      email: EMAIL,
      orgId: "org-1",
      key: "OPENAI_API_KEY",
      use: "personal",
    });
    expect(mocks.settings.get(CHOICES)).toEqual({
      shared: ["STRIPE_SECRET_KEY"],
    });
  });

  it("seeds solo and legacy rows kept under the email as the request gives it", async () => {
    mocks.readRole.mockResolvedValue("owner");
    mocks.userRows.mockImplementation(async (scope: string, scopeId: string) =>
      scope === "workspace" && scopeId === "solo:A@b.com"
        ? [{ key: "ANTHROPIC_API_KEY" }]
        : [],
    );
    mocks.legacyRows.mockImplementation(async (prefix: string) =>
      prefix === "u:A@b.com:credential:"
        ? [{ key: "u:A@b.com:credential:SLACK_BOT_TOKEN", value: {} }]
        : [],
    );
    await expect(
      readsSharedCredentialFirst("ANTHROPIC_API_KEY", "org-1", "A@b.com"),
    ).resolves.toBe(true);
    expect(mocks.settings.get(CHOICES)).toEqual({
      shared: ["ANTHROPIC_API_KEY", "SLACK_BOT_TOKEN"],
    });
  });
});

describe("holdsPersonalCredential", () => {
  it("knows a key the caller saved under any name of its connector, never the organization's", async () => {
    mocks.userRows.mockImplementation(async (scope: string, scopeId: string) =>
      scope === "user" && scopeId === EMAIL
        ? [{ key: "OPENAI_API_KEY" }]
        : scopeId === "org-1"
          ? [{ key: "JIRA_API_TOKEN" }]
          : [],
    );
    mocks.legacyRows.mockImplementation(async (prefix: string) =>
      prefix.startsWith("o:")
        ? [{ key: `${prefix}STRIPE_SECRET_KEY`, value: {} }]
        : [],
    );
    for (const key of ["OPENAI_API_KEY", "OPENAI_BASE_URL"]) {
      await expect(holdsPersonalCredential(EMAIL, key)).resolves.toBe(true);
    }
    for (const key of [
      "openai_api_key",
      "ANTHROPIC_API_KEY",
      "JIRA_BASE_URL",
      "STRIPE_SECRET_KEY",
    ]) {
      await expect(holdsPersonalCredential(EMAIL, key)).resolves.toBe(false);
    }
  });

  it("knows a Builder.io key only from the caller's own connection", async () => {
    mocks.builderGrant.mockImplementation(
      async (_email: string, scope: string) => scope === "org",
    );
    await expect(
      holdsPersonalCredential(EMAIL, "BUILDER_PRIVATE_KEY"),
    ).resolves.toBe(false);
    mocks.builderGrant.mockImplementation(
      async (_email: string, scope: string) => scope === "user",
    );
    await expect(
      holdsPersonalCredential(EMAIL, "BUILDER_PRIVATE_KEY"),
    ).resolves.toBe(true);
  });
});
