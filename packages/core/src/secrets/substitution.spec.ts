import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockReadAppSecret = vi.fn();
const mockReadAppSecretMeta = vi.fn();
const mockGetRequestOrgId = vi.fn();
const mockGetRequestUserEmail = vi.fn();
const mockResolveCredentialForScope = vi.fn();
const mockReadOrgMemberRole = vi.fn();

vi.mock("./storage.js", () => ({
  readAppSecret: (...args: any[]) => mockReadAppSecret(...args),
  readAppSecretMeta: (...args: any[]) => mockReadAppSecretMeta(...args),
}));

const userSettings = vi.hoisted(
  () => new Map<string, Record<string, unknown>>(),
);
vi.mock("../settings/user-settings.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/user-settings.js")>()),
  getUserSettingEntry: async (email: string, key: string) => {
    const value = userSettings.get(`${email}|${key}`);
    return value === undefined ? { found: false } : { found: true, value };
  },
  mutateUserSetting: async (
    email: string,
    key: string,
    updater: (
      current: Record<string, unknown> | null,
    ) => Record<string, unknown>,
  ) => {
    const next = updater(userSettings.get(`${email}|${key}`) ?? null);
    userSettings.set(`${email}|${key}`, next);
    return next;
  },
}));

vi.mock("../server/request-context.js", () => ({
  getRequestOrgId: (...args: any[]) => mockGetRequestOrgId(...args),
  getRequestUserEmail: (...args: any[]) => mockGetRequestUserEmail(...args),
  getRequestContext: () => undefined,
}));

vi.mock("../server/personal-provider-key-policy.js", () => ({
  readOrgMemberRole: (...args: any[]) => mockReadOrgMemberRole(...args),
  readStoredOrgMemberRole: (...args: unknown[]) =>
    mockReadOrgMemberRole(...args),
}));

vi.mock("../credentials/index.js", () => ({
  resolveCredentialForScope: (...args: any[]) =>
    mockResolveCredentialForScope(...args),
}));

import {
  getKeyAllowlist,
  getResolvedKeyAllowlist,
  keyAddressPolicy,
  resolveKeyReferences,
  resolveKeyReferencesWithRequestScopes,
  validateUrlAllowlist,
} from "./substitution.js";

const ORIGINAL_FALLBACK_ENV = process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK;

afterEach(() => {
  if (ORIGINAL_FALLBACK_ENV === undefined) {
    delete process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK;
  } else {
    process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK = ORIGINAL_FALLBACK_ENV;
  }
});

describe("resolveKeyReferencesWithRequestScopes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userSettings.clear();
    mockGetRequestOrgId.mockReturnValue("org_123");
    mockGetRequestUserEmail.mockReturnValue("alice@example.test");
    mockReadAppSecret.mockResolvedValue(null);
    mockReadAppSecretMeta.mockResolvedValue(null);
    mockResolveCredentialForScope.mockResolvedValue(undefined);
    mockReadOrgMemberRole.mockResolvedValue("member");
  });

  it("falls back from user scope to active org scope", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "org" ? { value: "org-token" } : null,
    );

    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Bearer org-token");
    expect(result.usedKeys).toEqual(["GITHUB_TOKEN"]);
    expect(result.secretValues).toEqual(["org-token"]);
    expect(result.resolvedKeys).toEqual([
      {
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      },
    ]);
    expect(mockReadAppSecret).toHaveBeenCalledWith({
      key: "GITHUB_TOKEN",
      scope: "user",
      scopeId: "alice@example.test",
    });
    expect(mockReadAppSecret).toHaveBeenCalledWith({
      key: "GITHUB_TOKEN",
      scope: "org",
      scopeId: "org_123",
    });
  });

  it("uses solo workspace scope when no org is active and never queries an org scope", async () => {
    mockGetRequestOrgId.mockReturnValue(null);
    mockGetRequestUserEmail.mockReturnValue("alice@example.test");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:alice@example.test"
        ? { value: "solo-token" }
        : null,
    );

    const result = await resolveKeyReferencesWithRequestScopes(
      "token=${keys.API_TOKEN}",
      "alice@example.test",
    );

    expect(result.resolved).toBe("token=solo-token");
    expect(result.resolvedKeys).toEqual([
      {
        name: "API_TOKEN",
        scope: "workspace",
        scopeId: "solo:alice@example.test",
      },
    ]);
    const consultedScopes = mockReadAppSecret.mock.calls.map((c) => c[0].scope);
    expect(consultedScopes).not.toContain("org");
  });

  it("returns the user-scope value without consulting org or workspace scopes (first-hit precedence)", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "user"
        ? { value: "personal-token" }
        : { value: "shared-token" },
    );

    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Bearer personal-token");
    expect(result.resolvedKeys).toEqual([
      { name: "GITHUB_TOKEN", scope: "user", scopeId: "alice@example.test" },
    ]);
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
    expect(mockReadAppSecret).toHaveBeenCalledWith({
      key: "GITHUB_TOKEN",
      scope: "user",
      scopeId: "alice@example.test",
    });
    // The legacy credential store is never reached when a scoped row resolves.
    expect(mockResolveCredentialForScope).not.toHaveBeenCalled();
  });

  it("returns the org value ahead of the caller's own when they chose it", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "user"
        ? { value: "personal-token" }
        : { value: "shared-token" },
    );
    userSettings.set("alice@example.test|credential-choices:org_123", {
      shared: ["GITHUB_TOKEN"],
    });
    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );
    expect(result.resolved).toBe("Bearer shared-token");
    expect(result.resolvedKeys).toEqual([
      { name: "GITHUB_TOKEN", scope: "org", scopeId: "org_123" },
    ]);
  });

  it("falls back to a legacy user credential after scoped secrets miss", async () => {
    mockResolveCredentialForScope.mockImplementation(async (_key, { scope }) =>
      scope === "user" ? "legacy-user-token" : undefined,
    );

    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Bearer legacy-user-token");
    expect(result.secretValues).toEqual(["legacy-user-token"]);
    expect(result.resolvedKeys).toEqual([
      {
        name: "GITHUB_TOKEN",
        scope: "user",
        scopeId: "alice@example.test",
      },
    ]);
    expect(mockResolveCredentialForScope).toHaveBeenCalledWith("GITHUB_TOKEN", {
      userEmail: "alice@example.test",
      orgId: "org_123",
      scope: "user",
    });
  });

  it("falls back to a legacy org credential after user credential misses", async () => {
    mockResolveCredentialForScope.mockImplementation(async (_key, { scope }) =>
      scope === "org" ? "legacy-org-token" : undefined,
    );

    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Bearer legacy-org-token");
    expect(result.secretValues).toEqual(["legacy-org-token"]);
    expect(result.resolvedKeys).toEqual([
      {
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      },
    ]);
    expect(mockResolveCredentialForScope).toHaveBeenCalledWith("GITHUB_TOKEN", {
      userEmail: "alice@example.test",
      orgId: "org_123",
      scope: "org",
    });
  });

  it("orders legacy credentials org-first only when the caller chose the org's", async () => {
    mockResolveCredentialForScope.mockImplementation(async (_key, { scope }) =>
      scope === "user" ? "legacy-personal-token" : "legacy-org-token",
    );
    const personal = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );
    expect(personal.resolved).toBe("Bearer legacy-personal-token");

    userSettings.set("alice@example.test|credential-choices:org_123", {
      shared: ["GITHUB_TOKEN"],
    });
    const result = await resolveKeyReferencesWithRequestScopes(
      "Bearer ${keys.GITHUB_TOKEN}",
      "alice@example.test",
    );
    expect(result.resolved).toBe("Bearer legacy-org-token");
    expect(result.resolvedKeys).toEqual([
      { name: "GITHUB_TOKEN", scope: "org", scopeId: "org_123" },
    ]);
  });

  it("reads allowlists from the resolved scope", async () => {
    mockReadAppSecretMeta.mockResolvedValue({
      urlAllowlist: ["https://api.github.com"],
    });

    await expect(
      getResolvedKeyAllowlist({
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      }),
    ).resolves.toEqual(["https://api.github.com"]);

    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "GITHUB_TOKEN",
      scope: "org",
      scopeId: "org_123",
    });
  });

  it("uses provider policy when a resolved key has no stored allowlist", async () => {
    mockReadAppSecretMeta.mockResolvedValueOnce({ urlAllowlist: null });
    await expect(
      getResolvedKeyAllowlist({
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      }),
    ).resolves.toEqual(["https://api.github.com"]);

    mockReadAppSecretMeta.mockResolvedValueOnce(null);
    await expect(
      getResolvedKeyAllowlist({
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      }),
    ).resolves.toEqual(["https://api.github.com"]);
  });

  it("gives a previously saved Figma key its registered API origin", async () => {
    mockReadAppSecretMeta.mockResolvedValue({ urlAllowlist: null });
    await expect(
      getResolvedKeyAllowlist({
        name: "FIGMA_ACCESS_TOKEN",
        scope: "user",
        scopeId: "owner@example.test",
      }),
    ).resolves.toEqual(["https://api.figma.com"]);
  });

  it("keeps the legacy Gemini key on the same fixed Google API origin", async () => {
    const ref = {
      name: "GEMINI_API_KEY",
      scope: "user" as const,
      scopeId: "owner@example.test",
    };
    mockReadAppSecretMeta.mockResolvedValueOnce({ urlAllowlist: null });
    await expect(getResolvedKeyAllowlist(ref)).resolves.toEqual([
      "https://generativelanguage.googleapis.com",
    ]);

    mockReadAppSecretMeta.mockResolvedValueOnce({
      urlAllowlist: [
        "https://generativelanguage.googleapis.com",
        "https://other.example.test",
      ],
    });
    await expect(getResolvedKeyAllowlist(ref)).resolves.toEqual([
      "https://generativelanguage.googleapis.com",
    ]);
  });

  it("intersects a saved provider policy with its fixed destinations", async () => {
    mockReadAppSecretMeta.mockResolvedValue({
      urlAllowlist: ["https://api.github.com", "https://other.example.test"],
    });
    await expect(
      getResolvedKeyAllowlist({
        name: "GITHUB_TOKEN",
        scope: "org",
        scopeId: "org_123",
      }),
    ).resolves.toEqual(["https://api.github.com"]);
  });
});

describe("resolveKeyReferences", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK;
    mockReadAppSecret.mockResolvedValue(null);
  });

  it("is a no-op when the text contains no ${keys.NAME} placeholders", async () => {
    const result = await resolveKeyReferences(
      "https://example.com/no/placeholders",
      "user",
      "alice@example.test",
    );

    expect(result.resolved).toBe("https://example.com/no/placeholders");
    expect(result.usedKeys).toEqual([]);
    expect(result.secretValues).toEqual([]);
    expect(mockReadAppSecret).not.toHaveBeenCalled();
  });

  it("substitutes a single reference and returns the value for downstream redaction", async () => {
    mockReadAppSecret.mockResolvedValue({ value: "sk-secret-123" });

    const result = await resolveKeyReferences(
      "Authorization: Bearer ${keys.OPENAI_API_KEY}",
      "user",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Authorization: Bearer sk-secret-123");
    expect(result.usedKeys).toEqual(["OPENAI_API_KEY"]);
    expect(result.secretValues).toEqual(["sk-secret-123"]);
  });

  it("deduplicates repeated references but substitutes every occurrence", async () => {
    mockReadAppSecret.mockResolvedValue({ value: "tok" });

    const result = await resolveKeyReferences(
      "${keys.K}-${keys.K}-${keys.K}",
      "user",
      "alice@example.test",
    );

    expect(result.resolved).toBe("tok-tok-tok");
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
    expect(result.usedKeys).toEqual(["K"]);
    expect(result.secretValues).toEqual(["tok"]);
  });

  it("resolves multiple distinct references", async () => {
    mockReadAppSecret.mockImplementation(async ({ key }) =>
      key === "A" ? { value: "aaa" } : { value: "bbb" },
    );

    const result = await resolveKeyReferences(
      "${keys.A}/${keys.B}",
      "user",
      "alice@example.test",
    );

    expect(result.resolved).toBe("aaa/bbb");
    expect(result.usedKeys).toEqual(["A", "B"]);
    expect(result.secretValues).toEqual(["aaa", "bbb"]);
  });

  it("throws a clear, value-free error when a referenced key is missing", async () => {
    mockReadAppSecret.mockResolvedValue(null);

    await expect(
      resolveKeyReferences(
        "Bearer ${keys.MISSING_KEY}",
        "user",
        "alice@example.test",
      ),
    ).rejects.toThrow(
      /Referenced key "MISSING_KEY" is not defined for scope "user"/,
    );
  });

  it("does NOT fall back to workspace scope by default (audit 05 H2)", async () => {
    // user-scope miss; a workspace row exists but must be ignored unless the
    // opt-in flag is set — this prevents one org member's workspace key from
    // poisoning every other member's ${keys.NAME} resolution.
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "workspace" ? { value: "poisoned-workspace-value" } : null,
    );

    await expect(
      resolveKeyReferences(
        "Bearer ${keys.OPENAI_API_KEY}",
        "user",
        "alice@example.test",
      ),
    ).rejects.toThrow(/is not defined for scope "user"/);

    // Only the user scope was queried — the workspace fallback never fired.
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
    expect(mockReadAppSecret).toHaveBeenCalledWith({
      key: "OPENAI_API_KEY",
      scope: "user",
      scopeId: "alice@example.test",
    });
  });

  it("falls back to workspace scope only when the opt-in flag is enabled", async () => {
    process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK = "1";
    mockGetRequestOrgId.mockReturnValue("org_999");
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "workspace" ? { value: "shared-default" } : null,
    );

    const result = await resolveKeyReferences(
      "Bearer ${keys.OPENAI_API_KEY}",
      "user",
      "alice@example.test",
    );

    expect(result.resolved).toBe("Bearer shared-default");
    expect(mockReadAppSecret).toHaveBeenCalledWith({
      key: "OPENAI_API_KEY",
      scope: "workspace",
      scopeId: "org_999",
    });
  });

  it("only honors recognized truthy values for the fallback flag", async () => {
    process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK = "0";
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "workspace" ? { value: "should-not-be-used" } : null,
    );

    await expect(
      resolveKeyReferences("${keys.K}", "user", "alice@example.test"),
    ).rejects.toThrow(/is not defined/);
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
  });
});

describe("validateUrlAllowlist", () => {
  it("blocks URLs when no allowlist is configured", () => {
    expect(validateUrlAllowlist("https://anything.test/x", null)).toBe(false);
    expect(validateUrlAllowlist("https://anything.test/x", [])).toBe(false);
  });

  it("allows a URL whose origin exactly matches an allowlist entry", () => {
    expect(
      validateUrlAllowlist("https://hooks.slack.com/services/abc/def", [
        "https://hooks.slack.com",
      ]),
    ).toBe(true);
  });

  it("blocks a URL whose origin is not in the allowlist", () => {
    expect(
      validateUrlAllowlist("https://evil.example.com/steal", [
        "https://hooks.slack.com",
      ]),
    ).toBe(false);
  });

  it("treats scheme and port as part of the origin", () => {
    expect(
      validateUrlAllowlist("http://api.test/x", ["https://api.test"]),
    ).toBe(false);
    expect(
      validateUrlAllowlist("https://api.test:8443/x", ["https://api.test"]),
    ).toBe(false);
  });

  it("blocks saved public HTTP origins at request time while allowing loopback", () => {
    expect(
      validateUrlAllowlist("http://api.example.test/data", [
        "http://api.example.test",
      ]),
    ).toBe(false);
    expect(
      validateUrlAllowlist("http://localhost:3000/data", [
        "http://localhost:3000",
      ]),
    ).toBe(true);
  });

  it("returns false for a malformed target URL", () => {
    expect(validateUrlAllowlist("not a url", ["https://api.test"])).toBe(false);
  });

  it("rejects malformed allowlist entries even when another entry matches", () => {
    expect(
      validateUrlAllowlist("https://api.test/x", [
        "::::garbage",
        "https://api.test",
      ]),
    ).toBe(false);
    expect(
      validateUrlAllowlist("https://api.test/x", ["::::garbage", "also bad"]),
    ).toBe(false);
  });
});

describe("keyAddressPolicy", () => {
  it.each([
    [
      "MY_KEY",
      ["https://api.example.test"],
      "https://api.example.test",
      "allowed",
    ],
    ["MY_KEY", ["https://api.example.test"], "https://other.test", "refused"],
    ["MY_KEY", null, "https://api.example.test", "unlisted"],
    ["MY_KEY", [], "https://api.example.test", "unlisted"],
    ["GITHUB_TOKEN", null, "https://api.github.com", "allowed"],
    ["GITHUB_TOKEN", null, "https://github.example.test", "unlisted"],
    [
      "GITHUB_TOKEN",
      ["https://api.github.com"],
      "https://github.example.test",
      "refused",
    ],
    [
      "GITHUB_TOKEN",
      ["https://github.example.test"],
      "https://github.example.test",
      "unlisted",
    ],
  ])(
    "%s with addresses %j sent to %s is %s",
    async (name, stored, url, policy) => {
      mockReadAppSecretMeta.mockResolvedValue({ urlAllowlist: stored });
      await expect(
        keyAddressPolicy({ name, scope: "org", scopeId: "org_123" }, url),
      ).resolves.toBe(policy);
    },
  );
});

describe("getKeyAllowlist", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK;
    mockReadAppSecretMeta.mockResolvedValue(null);
  });

  it("returns the configured allowlist for the requested scope", async () => {
    mockReadAppSecretMeta.mockResolvedValue({
      urlAllowlist: ["https://api.openai.com"],
    });

    await expect(
      getKeyAllowlist("OPENAI_API_KEY", "user", "alice@example.test"),
    ).resolves.toEqual(["https://api.openai.com"]);
  });

  it("does not return an added origin for a known provider key", async () => {
    mockReadAppSecretMeta.mockResolvedValue({
      urlAllowlist: ["https://api.openai.com", "https://other.example.test"],
    });

    await expect(
      getKeyAllowlist("OPENAI_API_KEY", "user", "alice@example.test"),
    ).resolves.toEqual(["https://api.openai.com"]);
  });

  it("uses the registered provider policy when the key has no stored allowlist", async () => {
    mockReadAppSecretMeta.mockResolvedValue({ urlAllowlist: null });
    await expect(
      getKeyAllowlist("OPENAI_API_KEY", "user", "alice@example.test"),
    ).resolves.toEqual(["https://api.openai.com"]);
  });

  it.each([
    ["JEV_API_KEY", "https://api.typesafe.ai"],
    ["OPENROUTER_API_KEY", "https://openrouter.ai"],
    ["GROQ_API_KEY", "https://api.groq.com"],
    ["COHERE_API_KEY", "https://api.cohere.com"],
    ["BRAVE_SEARCH_API_KEY", "https://api.search.brave.com"],
  ])("uses the approved request origin for %s", async (key, origin) => {
    const allowlist = await getKeyAllowlist(key, "user", "alice@example.test");
    expect(validateUrlAllowlist(`${origin}/v1/query`, allowlist)).toBe(true);
    expect(
      validateUrlAllowlist("https://other.example.test/v1/query", allowlist),
    ).toBe(false);
  });

  it("does not inherit a policy from an object prototype property", async () => {
    await expect(
      getKeyAllowlist("constructor", "user", "alice@example.test"),
    ).resolves.toBeNull();
  });

  it("does NOT consult workspace scope by default, mirroring the resolver", async () => {
    mockReadAppSecretMeta.mockImplementation(async ({ scope }) =>
      scope === "workspace"
        ? { urlAllowlist: ["https://workspace.test"] }
        : null,
    );

    await expect(
      getKeyAllowlist("OPENAI_API_KEY", "user", "alice@example.test"),
    ).resolves.toEqual(["https://api.openai.com"]);
    // Only the user scope was consulted — the allowlist check stays aligned
    // with resolveKeyReferences so we never allow a URL the resolver refuses.
    expect(mockReadAppSecretMeta).toHaveBeenCalledTimes(1);
  });

  it("consults workspace scope only when the opt-in flag is enabled", async () => {
    process.env.AGENT_NATIVE_KEYS_WORKSPACE_FALLBACK = "true";
    mockGetRequestOrgId.mockReturnValue("org_555");
    mockReadAppSecretMeta.mockImplementation(async ({ scope }) =>
      scope === "workspace"
        ? { urlAllowlist: ["https://workspace.test"] }
        : null,
    );

    await expect(
      getKeyAllowlist("CUSTOM_TOKEN", "user", "alice@example.test"),
    ).resolves.toEqual(["https://workspace.test"]);
    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "CUSTOM_TOKEN",
      scope: "workspace",
      scopeId: "org_555",
    });
  });
});
