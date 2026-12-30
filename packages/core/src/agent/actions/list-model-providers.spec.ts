import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppSecretDecryptionError } from "../../secrets/errors.js";
import { runWithRequestContext } from "../../server/request-context.js";

const mocks = vi.hoisted(() => ({
  // `${scope}:${scopeId}` -> key -> value
  secrets: new Map<string, Map<string, string>>(),
  unreadableSecrets: new Set<string>(),
  makeDecryptionError: null as
    | ((scope: "user" | "org" | "workspace", scopeId: string) => Error)
    | null,
  rejected: new Map<string, number>(),
  rejectionsFail: false,
  roles: new Map<string, string>(),
  restricted: false,
  defaultValue: null as Record<string, unknown> | null,
  defaultSource: "none" as "org" | "user" | "legacy" | "none",
  defaultReadContext: null as Record<string, unknown> | null,
  authorityAllowed: true,
  deploymentEngines: new Set<string>(),
  shared: new Set<string>(),
  readChoices: vi.fn(),
}));

vi.mock("../../server/credential-read-order.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../server/credential-read-order.js")
  >()),
  readSharedCredentialChoices: mocks.readChoices,
}));

vi.mock("../../secrets/storage.js", () => ({
  readAppSecrets: async (args: {
    keys: readonly string[];
    scope: string;
    scopeId: string;
  }) => {
    const stored = mocks.secrets.get(`${args.scope}:${args.scopeId}`);
    if (
      args.keys.some((key) =>
        mocks.unreadableSecrets.has(`${args.scope}:${args.scopeId}:${key}`),
      )
    ) {
      throw mocks.makeDecryptionError!(
        args.scope as "user" | "org" | "workspace",
        args.scopeId,
      );
    }
    const rows = new Map<
      string,
      { value: string; last4: string; updatedAt: number }
    >();
    for (const key of args.keys) {
      const value = stored?.get(key);
      if (value) {
        rows.set(key, {
          value,
          last4: `••••${value.slice(-4)}`,
          updatedAt: 1_700_000_000_000,
        });
      }
    }
    return rows;
  },
  readAppSecret: async (args: {
    key: string;
    scope: "user" | "org" | "workspace";
    scopeId: string;
  }) => {
    if (
      mocks.unreadableSecrets.has(`${args.scope}:${args.scopeId}:${args.key}`)
    ) {
      throw mocks.makeDecryptionError!(args.scope, args.scopeId);
    }
    const value = mocks.secrets
      .get(`${args.scope}:${args.scopeId}`)
      ?.get(args.key);
    return value
      ? {
          value,
          last4: `••••${value.slice(-4)}`,
          updatedAt: 1_700_000_000_000,
        }
      : null;
  },
}));

vi.mock("../../server/credential-provider.js", () => ({
  readProviderCredentialRejections: async (
    credentials: Array<{ key: string; value: string }>,
  ) => {
    if (mocks.rejectionsFail) throw new Error("settings unreadable");
    const result = new Map<string, { at: number }>();
    for (const { key, value } of credentials) {
      const at = mocks.rejected.get(`${key}=${value}`);
      if (at) result.set(key, { at });
    }
    return result;
  },
}));

vi.mock("../../server/personal-provider-key-policy.js", () => ({
  readOrgMemberRole: async (orgId: string, email: string) =>
    mocks.roles.get(`${orgId}:${email}`) ?? null,
  isPersonalProviderKeyUseRestricted: async (input: { role?: string }) =>
    mocks.restricted && input.role !== "owner" && input.role !== "admin",
}));

vi.mock("../default-agent-engine.js", () => ({
  readDefaultAgentEngineSettingDetailed: async (
    context: Record<string, unknown>,
  ) => {
    mocks.defaultReadContext = context;
    if (!context.orgId && context.orgScope !== "personal") {
      throw new Error("Organization scope could not be resolved.");
    }
    return { value: mocks.defaultValue, source: mocks.defaultSource };
  },
  resolveDefaultAgentEngineAuthority: async () =>
    mocks.authorityAllowed
      ? { allowed: true, scope: "org", orgId: "org-1", userEmail: "x" }
      : { allowed: false, reason: "not-admin", message: "no" },
}));

vi.mock("../engine/registry.js", () => ({
  getAgentEngineEntry: (name: string) => ({ name }),
  isDeploymentEngineUsableForRequest: async (entry: { name: string }) =>
    mocks.deploymentEngines.has(entry.name),
}));

vi.mock("../engine/builtin.js", () => ({
  registerBuiltinEngines: vi.fn(),
}));

const { default: action } = await import("./list-model-providers.js");

function setSecret(scope: string, scopeId: string, key: string, value: string) {
  const bucket = mocks.secrets.get(`${scope}:${scopeId}`) ?? new Map();
  bucket.set(key, value);
  mocks.secrets.set(`${scope}:${scopeId}`, bucket);
}

function setUnreadable(scope: string, scopeId: string, key: string) {
  mocks.unreadableSecrets.add(`${scope}:${scopeId}:${key}`);
}

function run(
  userEmail: string | undefined,
  orgId: string | null = "org-1",
  orgScope?: "personal",
) {
  return runWithRequestContext(
    {
      ...(userEmail ? { userEmail } : {}),
      ...(orgId ? { orgId } : {}),
      ...(orgScope ? { orgScope } : {}),
    },
    () =>
      action.run({}, {
        actionName: "list-model-providers",
        caller: "frontend",
        userEmail,
        orgId,
      } as never),
  );
}

function entry(
  listing: Awaited<ReturnType<typeof run>>,
  provider: string,
): (typeof listing.providers)[number] {
  const found = listing.providers.find((item) => item.provider === provider);
  if (!found) throw new Error(`No ${provider}`);
  return found;
}

beforeEach(() => {
  mocks.secrets.clear();
  mocks.unreadableSecrets.clear();
  mocks.makeDecryptionError = (scope, scopeId) =>
    new AppSecretDecryptionError({ scope, scopeId });
  mocks.rejected.clear();
  mocks.rejectionsFail = false;
  mocks.roles.clear();
  mocks.roles.set("org-1:admin@example.com", "admin");
  mocks.roles.set("org-1:member@example.com", "member");
  mocks.restricted = false;
  mocks.defaultValue = null;
  mocks.defaultSource = "none";
  mocks.defaultReadContext = null;
  mocks.authorityAllowed = true;
  mocks.deploymentEngines.clear();
  mocks.shared.clear();
  mocks.readChoices.mockReset();
  mocks.readChoices.mockImplementation(async () => new Set(mocks.shared));
});

describe("list-model-providers", () => {
  it("refuses a signed-out caller", async () => {
    await expect(run(undefined)).rejects.toMatchObject({ statusCode: 401 });
  });

  it("lists every catalog provider in the framework's order", async () => {
    const listing = await run("admin@example.com");
    expect(listing.providers.map((item) => item.provider)).toEqual([
      "openrouter",
      "ollama",
      "anthropic",
      "openai",
      "google",
      "groq",
      "mistral",
      "cohere",
    ]);
    expect(listing.providers.every((item) => !item.org && !item.personal)).toBe(
      true,
    );
    expect(listing.providers.every((item) => !item.deploymentConfigured)).toBe(
      true,
    );
  });

  it("keeps healthy providers visible and marks only an unreadable provider key", async () => {
    setSecret(
      "user",
      "admin@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-unreadable",
    );
    setUnreadable("user", "admin@example.com", "ANTHROPIC_API_KEY");
    setSecret(
      "user",
      "admin@example.com",
      "OPENAI_API_KEY",
      "sk-test-healthy-1111",
    );

    const listing = await run("admin@example.com");

    expect(entry(listing, "anthropic").personal).toEqual({
      scope: "user",
      updatedAt: null,
      unreadable: true,
      unreadableKey: true,
    });
    expect(entry(listing, "openai").personal).toMatchObject({
      scope: "user",
      masked: "••••1111",
    });
    expect(entry(listing, "google").personal).toBeNull();
  });

  it("marks an unreadable endpoint-only provider even when its API key is absent", async () => {
    setSecret(
      "user",
      "admin@example.com",
      "OPENAI_BASE_URL",
      "https://gateway.example/v1",
    );
    setUnreadable("user", "admin@example.com", "OPENAI_BASE_URL");

    const listing = await run("admin@example.com");

    expect(entry(listing, "openai").personal).toEqual({
      scope: "user",
      updatedAt: null,
      unreadable: true,
      unreadableEndpoint: true,
    });
    expect(
      listing.providers.filter((provider) => provider.personal?.unreadable),
    ).toHaveLength(1);
    expect(entry(listing, "openrouter").personal).toBeNull();
  });

  it("passes confirmed personal scope into the saved default reader", async () => {
    await run("solo@example.com", null, "personal");

    expect(mocks.defaultReadContext).toEqual({
      userEmail: "solo@example.com",
      orgId: null,
      orgScope: "personal",
    });
  });

  it("does not infer personal scope from a missing organization", async () => {
    await expect(run("unknown@example.com", null)).rejects.toThrow(
      "Organization scope could not be resolved.",
    );
  });

  it("reports usable deployment providers without exposing credential values", async () => {
    mocks.deploymentEngines.add("anthropic");
    mocks.deploymentEngines.add("ai-sdk:google");
    const listing = await run("admin@example.com");

    expect(entry(listing, "anthropic").deploymentConfigured).toBe(true);
    expect(entry(listing, "google").deploymentConfigured).toBe(true);
    expect(entry(listing, "openai").deploymentConfigured).toBe(false);
    expect(JSON.stringify(listing)).not.toContain("API_KEY");
  });

  it("does not report a deployment fallback when a rejected saved key takes precedence", async () => {
    mocks.deploymentEngines.add("anthropic");
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-rejected");
    mocks.rejected.set(
      "ANTHROPIC_API_KEY=sk-ant-test-rejected",
      1_700_000_900_000,
    );

    const listing = await run("admin@example.com");

    expect(entry(listing, "anthropic").org?.rejectedAt).toBe(1_700_000_900_000);
    expect(entry(listing, "anthropic").deploymentConfigured).toBe(false);
  });

  it("keeps the organization deployment fallback when an admin has a personal key", async () => {
    mocks.deploymentEngines.add("anthropic");
    setSecret(
      "user",
      "admin@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-personal-test",
    );

    const listing = await run("admin@example.com");

    expect(entry(listing, "anthropic").personal?.masked).toBe("••••test");
    expect(entry(listing, "anthropic").deploymentConfigured).toBe(true);
  });

  it("does not advertise a deployment fallback when the default scope has only a provider endpoint", async () => {
    mocks.deploymentEngines.add("ai-sdk:openai");
    setSecret("org", "org-1", "OPENAI_BASE_URL", "https://gateway.example/v1");

    const listing = await run("admin@example.com");

    expect(entry(listing, "openai").org).toBeNull();
    expect(entry(listing, "openai").deploymentConfigured).toBe(false);
  });

  it("shows admins the organization key's mask and gateway", async () => {
    setSecret("org", "org-1", "OPENAI_API_KEY", "sk-test-fake-1111");
    setSecret("org", "org-1", "OPENAI_BASE_URL", "https://gateway.example/v1");
    const listing = await run("admin@example.com");
    expect(listing.canManageOrg).toBe(true);
    expect(entry(listing, "openai").org).toEqual({
      scope: "org",
      masked: "••••1111",
      endpoint: "https://gateway.example/v1",
      updatedAt: 1_700_000_000_000,
    });
  });

  it("tells members an organization key exists without its mask", async () => {
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-2222");
    setSecret(
      "org",
      "org-1",
      "OLLAMA_BASE_URL",
      "http://ollama.internal:11434",
    );
    const listing = await run("member@example.com");
    expect(listing.canManageOrg).toBe(false);
    expect(entry(listing, "anthropic").org).toEqual({
      scope: "org",
      updatedAt: 1_700_000_000_000,
    });
    expect(entry(listing, "ollama").org).toEqual({
      scope: "org",
      updatedAt: 1_700_000_000_000,
    });
  });

  it("lists a member's personal key next to the organization's", async () => {
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-2222");
    setSecret(
      "user",
      "member@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-3333",
    );
    const listing = await run("member@example.com");
    expect(entry(listing, "anthropic").personal).toMatchObject({
      scope: "user",
      masked: "••••3333",
    });
    expect(entry(listing, "anthropic").org).not.toBeNull();
  });

  it("says which of two saved keys the caller's chats run on", async () => {
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-2222");
    setSecret(
      "user",
      "member@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-3333",
    );
    setSecret("org", "org-1", "OPENAI_API_KEY", "sk-test-fake-4444");
    let listing = await run("member@example.com");
    expect(entry(listing, "anthropic").inUse).toBe("user");
    expect(entry(listing, "openai").inUse).toBeUndefined();

    mocks.shared.add("ANTHROPIC_API_KEY");
    listing = await run("member@example.com");
    expect(entry(listing, "anthropic").inUse).toBe("org");
    expect(mocks.readChoices).toHaveBeenCalledWith(
      "org-1",
      "member@example.com",
    );
  });

  it("leaves the choice out while a member's personal keys are restricted", async () => {
    mocks.restricted = true;
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-2222");
    setSecret(
      "user",
      "member@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-3333",
    );
    const listing = await run("member@example.com");
    expect(entry(listing, "anthropic").inUse).toBeUndefined();
    expect(mocks.readChoices).not.toHaveBeenCalled();
  });

  it("leaves the choice out for a personal key only in the solo workspace row", async () => {
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-2222");
    setSecret(
      "workspace",
      "solo:member@example.com",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-3333",
    );
    const listing = await run("member@example.com");
    expect(entry(listing, "anthropic").inUse).toBeUndefined();
    expect(mocks.readChoices).not.toHaveBeenCalled();
  });

  it("lists a key in the organization's legacy workspace row as the organization's", async () => {
    setSecret(
      "workspace",
      "org-1",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-8888",
    );
    const admin = await run("admin@example.com");
    expect(entry(admin, "anthropic").org).toEqual({
      scope: "org",
      masked: "••••8888",
      updatedAt: 1_700_000_000_000,
      legacyWorkspaceRow: true,
    });
    const member = await run("member@example.com");
    expect(entry(member, "anthropic").org).toEqual({
      scope: "org",
      updatedAt: 1_700_000_000_000,
      legacyWorkspaceRow: true,
    });
  });

  it("prefers the organization row over its legacy workspace row", async () => {
    setSecret("org", "org-1", "ANTHROPIC_API_KEY", "sk-ant-test-fake-1212");
    setSecret(
      "workspace",
      "org-1",
      "ANTHROPIC_API_KEY",
      "sk-ant-test-fake-8888",
    );
    const listing = await run("admin@example.com");
    expect(entry(listing, "anthropic").org).toEqual({
      scope: "org",
      masked: "••••1212",
      updatedAt: 1_700_000_000_000,
    });
  });

  it("lists a key in the caller's solo workspace row as personal", async () => {
    setSecret(
      "workspace",
      "solo:member@example.com",
      "OPENAI_API_KEY",
      "sk-test-fake-9999",
    );
    setSecret(
      "workspace",
      "solo:member@example.com",
      "OPENAI_BASE_URL",
      "https://gateway.example/v1",
    );
    for (const orgId of ["org-1", null]) {
      const listing = await run(
        "member@example.com",
        orgId,
        orgId === null ? "personal" : undefined,
      );
      expect(entry(listing, "openai").personal).toEqual({
        scope: "user",
        masked: "••••9999",
        endpoint: "https://gateway.example/v1",
        updatedAt: 1_700_000_000_000,
        legacyWorkspaceRow: true,
      });
    }
  });

  it("reads a Gemini key saved under its older name", async () => {
    setSecret("user", "member@example.com", "GEMINI_API_KEY", "AIza-test-4444");
    mocks.rejected.set(
      "GOOGLE_GENERATIVE_AI_API_KEY=AIza-test-4444",
      1_700_000_500_000,
    );
    const listing = await run("member@example.com");
    expect(entry(listing, "google").personal).toMatchObject({
      masked: "••••4444",
      rejectedAt: 1_700_000_500_000,
    });
  });

  it("reports a key its provider rejected", async () => {
    setSecret("org", "org-1", "GROQ_API_KEY", "gsk_test_5555");
    mocks.rejected.set("GROQ_API_KEY=gsk_test_5555", 1_700_000_900_000);
    const listing = await run("member@example.com");
    expect(entry(listing, "groq").org?.rejectedAt).toBe(1_700_000_900_000);
  });

  it("says when rejections couldn't be read instead of reporting the key fine", async () => {
    setSecret(
      "user",
      "admin@example.com",
      "MISTRAL_API_KEY",
      "mistral-test-6666",
    );
    mocks.rejectionsFail = true;
    const listing = await run("admin@example.com");
    expect(entry(listing, "mistral").personal).toMatchObject({
      rejectionUnknown: true,
    });
    expect(entry(listing, "mistral").personal?.rejectedAt).toBeUndefined();
  });

  it("reports the restriction for members and not for admins", async () => {
    mocks.restricted = true;
    await expect(run("member@example.com")).resolves.toMatchObject({
      personalKeysRestricted: true,
    });
    await expect(run("admin@example.com")).resolves.toMatchObject({
      personalKeysRestricted: false,
    });
  });

  it("returns the stored default model and who may change it", async () => {
    mocks.defaultValue = { engine: "ai-sdk:groq", model: "llama-3.3-70b" };
    mocks.defaultSource = "org";
    mocks.authorityAllowed = false;
    await expect(run("member@example.com")).resolves.toMatchObject({
      defaultModel: { engine: "ai-sdk:groq", model: "llama-3.3-70b" },
      defaultModelSource: "org",
      canUpdateDefault: false,
    });
  });

  it("reads only personal keys without an organization", async () => {
    setSecret(
      "user",
      "solo@example.com",
      "OPENROUTER_API_KEY",
      "sk-or-test-fake-7777",
    );
    const listing = await run("solo@example.com", null, "personal");
    expect(listing).toMatchObject({
      hasOrganization: false,
      canManageOrg: false,
      personalKeysRestricted: false,
    });
    expect(entry(listing, "openrouter").personal?.masked).toBe("••••7777");
    expect(listing.providers.every((item) => item.org === null)).toBe(true);
  });
});

it("keeps list-model-providers in the app, off MCP", async () => {
  const { default: action } = await import("./list-model-providers.js");
  expect(action.mcpTool).toBe(false);
});

it("tells an agent which key name switches a credential and when no switch is offered", async () => {
  const { default: action } = await import("./list-model-providers.js");
  expect(action.tool.description).toContain(
    "given the provider's key name as list-api-keys lists it",
  );
  expect(action.tool.description).toContain(
    "inUse is absent when the caller's own key is a pre-organization solo row",
  );
});
