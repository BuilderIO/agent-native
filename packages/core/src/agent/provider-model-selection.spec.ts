import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUILDER_MODEL_CONFIG } from "./model-config.js";

const orgStore = new Map<string, Record<string, unknown>>();
const userStore = new Map<string, Record<string, unknown>>();
const scopedSecrets = new Map<string, string>();
const deploymentEnv = new Map<string, string>();
let settingsReadThrows = false;
const endpointState = vi.hoisted(() => ({ preserveCustomModels: false }));
const deploymentFallbackState = vi.hoisted(() => ({ allowed: true }));
const builderCatalog = vi.hoisted(() => ({ verified: false }));

vi.mock("./engine/builder-model-catalog.js", async () => {
  const { BUILDER_MODEL_CONFIG } = await import("./model-config.js");
  return {
    builderModelListVerified: () => builderCatalog.verified,
    currentBuilderSupportedModels: () => BUILDER_MODEL_CONFIG.supportedModels,
    refreshBuilderModelCatalog: vi.fn(async () => undefined),
  };
});

vi.mock("./engine/registry.js", () => ({
  resolveEnginePreservesCustomModels: vi.fn(
    async () => endpointState.preserveCustomModels,
  ),
}));

vi.mock("../settings/index.js", () => ({
  getOrgSetting: vi.fn(async (orgId: string, key: string) => {
    if (settingsReadThrows) throw new Error("settings store down");
    return orgStore.get(`${orgId}::${key}`) ?? null;
  }),
  putOrgSetting: vi.fn(
    async (orgId: string, key: string, value: Record<string, unknown>) => {
      orgStore.set(`${orgId}::${key}`, value);
    },
  ),
  deleteOrgSetting: vi.fn(async (orgId: string, key: string) =>
    orgStore.delete(`${orgId}::${key}`),
  ),
  getUserSetting: vi.fn(async (email: string, key: string) => {
    if (settingsReadThrows) throw new Error("settings store down");
    return userStore.get(`${email}::${key}`) ?? null;
  }),
  putUserSetting: vi.fn(
    async (email: string, key: string, value: Record<string, unknown>) => {
      userStore.set(`${email}::${key}`, value);
    },
  ),
  deleteUserSetting: vi.fn(async (email: string, key: string) =>
    userStore.delete(`${email}::${key}`),
  ),
}));

const roles = new Map<string, "owner" | "admin" | "member">();
vi.mock("../mcp/actions/service-token-access.js", () => ({
  getOrgRoleForEmail: vi.fn(
    async (orgId: string, email: string) =>
      roles.get(`${orgId}::${email}`) ?? null,
  ),
}));

type KeySource =
  | "user"
  | "org"
  | "workspace"
  | "env"
  | { source: "user" | "org" | "workspace" | "env"; scopeId?: string }
  | undefined;
const keySources = new Map<string, KeySource>();
let keyLookupFails = false;
let builderSource: KeySource = undefined;
vi.mock("../server/credential-provider.js", () => ({
  getBuilderGatewayBaseUrl: () => "https://gateway.invalid/v1",
  canUseDeployCredentialFallbackForRequest: vi.fn(
    () => deploymentFallbackState.allowed,
  ),
  readDeployCredentialEnv: vi.fn((key: string) => deploymentEnv.get(key)),
  resolveSecretDetailed: vi.fn(async (key: string) => {
    if (keyLookupFails) return { value: null, lookupFailed: true };
    const configured = keySources.get(key);
    if (!configured) {
      const envValue = deploymentEnv.get(key);
      return envValue
        ? { value: envValue, lookupFailed: false, source: "env" }
        : { value: null, lookupFailed: false };
    }
    const source =
      typeof configured === "string" ? configured : configured.source;
    const scopeId =
      typeof configured === "string" ? undefined : configured.scopeId;
    return {
      value: "fake-placeholder",
      lookupFailed: false,
      source,
      ...(scopeId ? { scopeId } : {}),
    };
  }),
  resolveBuilderCredentialsDetailed: vi.fn(async () => ({
    source: builderSource ?? null,
    lookupFailed: false,
  })),
}));

vi.mock("../secrets/storage.js", () => ({
  readAppSecret: vi.fn(
    async (ref: { key: string; scope: string; scopeId: string }) => {
      const value = scopedSecrets.get(
        `${ref.scope}::${ref.scopeId}::${ref.key}`,
      );
      return value ? { value, last4: "", updatedAt: 0 } : null;
    },
  ),
}));

let requestUserEmail: string | undefined;
let requestOrgId: string | undefined;
vi.mock("../server/request-context.js", () => ({
  getRequestUserEmail: () => requestUserEmail,
  getRequestOrgId: () => requestOrgId,
}));

const {
  ProviderModelSelectionError,
  applyProviderModelSelection,
  applyUncheckedDefaultModelReplacement,
  normalizeSelectedModels,
  providerForEngineName,
  readProviderModelSelection,
  resetProviderModelSelection,
  resolveEffectiveProviderModelSelection,
  resolveProviderModelSelectionScope,
  resolveProviderModelSelectionAtScope,
  resolveUncheckedDefaultModelReplacement,
  writeProviderModelSelection,
} = await import("./provider-model-selection.js");

const ORG = "org-1";
const OWNER = "owner@example.com";
const MEMBER = "member@example.com";

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  builderCatalog.verified = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      throw new Error(`unexpected fetch: ${String(input)}`);
    }),
  );
  orgStore.clear();
  userStore.clear();
  scopedSecrets.clear();
  deploymentEnv.clear();
  roles.clear();
  keySources.clear();
  settingsReadThrows = false;
  endpointState.preserveCustomModels = false;
  deploymentFallbackState.allowed = true;
  keyLookupFails = false;
  builderSource = undefined;
  requestUserEmail = undefined;
  requestOrgId = undefined;
  roles.set(`${ORG}::${OWNER}`, "owner");
  roles.set(`${ORG}::${MEMBER}`, "member");
});

describe("providerForEngineName", () => {
  it("maps engines to the provider whose key they use", () => {
    expect(providerForEngineName("builder")).toBe("builder");
    expect(providerForEngineName("anthropic")).toBe("anthropic");
    expect(providerForEngineName("ai-sdk:anthropic")).toBe("anthropic");
    expect(providerForEngineName("ai-sdk:ollama")).toBe("ollama");
    expect(providerForEngineName("chatgpt-subscription")).toBeNull();
    expect(providerForEngineName("ai-sdk:unknown")).toBeNull();
  });
});

describe("normalizeSelectedModels", () => {
  it("trims and de-duplicates in order", () => {
    expect(
      normalizeSelectedModels("openai", [" gpt-6-sol", "gpt-5.6-luna", ""]),
    ).toEqual(["gpt-6.2-sol", "gpt-6-luna"]);
    expect(
      normalizeSelectedModels("openai", ["gpt-6-sol", "gpt-6-sol"]),
    ).toEqual(["gpt-6.2-sol"]);
  });

  it("accepts ids outside the catalog for key providers", () => {
    expect(
      normalizeSelectedModels("ollama", ["qwen3.8-code-131k:latest"]),
    ).toEqual(["qwen3.8-code-131k:latest"]);
  });

  it("refuses Builder.io ids outside its catalog", () => {
    expect(() => normalizeSelectedModels("builder", ["gpt-9000"])).toThrow(
      ProviderModelSelectionError,
    );
  });

  it("upgrades retired Builder IDs to the current public catalog", () => {
    expect(
      normalizeSelectedModels("builder", [
        "claude-haiku-4-5",
        "claude-sonnet-5",
        "gpt-6.1-sol",
        "gemini-3-7-flash",
      ]),
    ).toEqual([
      "claude-haiku-5-5",
      "claude-sonnet-5-5",
      "gpt-6-2-sol",
      "gemini-4-hydrogen",
    ]);
  });

  it("keeps a supported BYOK model when a Builder alias points to a newer model", () => {
    expect(normalizeSelectedModels("anthropic", ["claude-opus-4-8"])).toEqual([
      "claude-opus-4-8",
    ]);
  });

  it("upgrades a known-outdated id in BYOK model selections", () => {
    expect(normalizeSelectedModels("anthropic", ["claude-sonnet-5"])).toEqual([
      "claude-sonnet-5-5",
    ]);
    expect(normalizeSelectedModels("openai", ["gpt-5.6-luna"])).toEqual([
      "gpt-6-luna",
    ]);
  });

  it("refuses ids with whitespace", () => {
    expect(() => normalizeSelectedModels("openai", ["gpt 6"])).toThrow(
      ProviderModelSelectionError,
    );
  });
});

describe("selection scopes", () => {
  it("keeps a saved Builder model it can't check while the gateway's list is unreadable", async () => {
    orgStore.set(`${ORG}::agent-provider-models:builder`, {
      models: ["gpt-6-3-sol", "gpt-6-luna"],
    });

    const row = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
    );

    expect(row.models).toEqual(["gpt-6-3-sol", "gpt-6-luna"]);
  });

  it("refuses to save a Builder model the gateway's list doesn't hold", async () => {
    builderCatalog.verified = true;

    await expect(
      writeProviderModelSelection(
        { userEmail: OWNER, orgId: ORG },
        "builder",
        "org",
        ["gpt-6-3-sol"],
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringMatching(/doesn't offer gpt-6-3-sol/),
    });
  });

  it("drops a saved Builder model the gateway's list no longer holds", async () => {
    builderCatalog.verified = true;
    orgStore.set(`${ORG}::agent-provider-models:builder`, {
      models: ["gpt-6-3-sol", "gpt-6-luna"],
    });

    const row = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
  });

  it("refuses to save a Builder model it can't check, as unavailable rather than unknown", async () => {
    await expect(
      writeProviderModelSelection(
        { userEmail: OWNER, orgId: ORG },
        "builder",
        "org",
        ["gpt-6-3-sol"],
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringMatching(/can't be read right now/),
    });
  });

  it("upgrades retired Builder ids in saved selections", async () => {
    orgStore.set(`${ORG}::agent-provider-models:builder`, {
      models: ["claude-haiku-4-5", "gpt-5-6-luna"],
    });

    const row = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
    );

    expect(row.models).toEqual(["claude-haiku-5-5", "gpt-6-luna"]);
  });

  it("upgrades saved model selections when newer provider models are available", async () => {
    orgStore.set(`${ORG}::agent-provider-models:openai`, {
      models: ["gpt-5.6-luna", "gpt-5.6-sol"],
    });

    const row = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
    );

    expect(row.models).toEqual(["gpt-6-luna", "gpt-6.1-sol"]);
  });

  it("preserves saved OpenAI models for a custom gateway", async () => {
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://gateway.example/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );
    expect(row.models).toEqual(["gpt-5.6-luna"]);
  });

  it("does not preserve custom models when a custom endpoint has no key", async () => {
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://gateway.example/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
  });

  it("does not preserve organization models for a personal key and org endpoint", async () => {
    scopedSecrets.set(`user::${OWNER}::OPENAI_API_KEY`, "user-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://gateway.example/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
  });

  it("preserves user models when deployment credentials use a custom endpoint", async () => {
    deploymentEnv.set("OPENAI_API_KEY", "deployment-key-placeholder");
    deploymentEnv.set("OPENAI_BASE_URL", "https://gateway.example/v1");

    const row = await writeProviderModelSelection(
      { userEmail: OWNER },
      "openai",
      "user",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-5.6-luna"]);
  });

  it("does not preserve user models from a deployment gateway when fallback is blocked", async () => {
    deploymentEnv.set("OPENAI_API_KEY", "deployment-key-placeholder");
    deploymentEnv.set("OPENAI_BASE_URL", "https://gateway.example/v1");
    deploymentFallbackState.allowed = false;

    const row = await writeProviderModelSelection(
      { userEmail: OWNER },
      "openai",
      "user",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
    expect(row.preserveCustomModels).not.toBe(true);
  });

  it("does not pair a deployment endpoint with a scoped organization key", async () => {
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    deploymentEnv.set("OPENAI_BASE_URL", "https://gateway.example/v1");

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
  });

  it("preserves organization models when a designated vault owns the custom endpoint", async () => {
    keySources.set("OPENAI_API_KEY", {
      source: "org",
      scopeId: "vault-org",
    });
    keySources.set("OPENAI_BASE_URL", {
      source: "org",
      scopeId: "vault-org",
    });

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-5.6-luna"]);
  });

  it("preserves organization models when deployment credentials own the custom endpoint", async () => {
    deploymentEnv.set("OPENAI_API_KEY", "deployment-key-placeholder");
    deploymentEnv.set("OPENAI_BASE_URL", "https://gateway.example/v1");

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-5.6-luna"]);
  });

  it("preserves custom models backed by a personal legacy workspace key", async () => {
    scopedSecrets.set(
      `workspace::solo:${OWNER}::OPENAI_API_KEY`,
      "legacy-key-placeholder",
    );
    scopedSecrets.set(
      `workspace::solo:${OWNER}::OPENAI_BASE_URL`,
      "https://legacy-gateway.example/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER },
      "openai",
      "user",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-5.6-luna"]);
    expect(row.preserveCustomModels).toBe(true);
  });

  it("does not use the request actor's custom endpoint for organization models", async () => {
    endpointState.preserveCustomModels = true;
    scopedSecrets.set(`user::${OWNER}::OPENAI_API_KEY`, "user-key-placeholder");
    scopedSecrets.set(
      `user::${OWNER}::OPENAI_BASE_URL`,
      "https://personal-gateway.example/v1",
    );
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://api.openai.com/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-6-luna"]);
  });

  it("uses the organization's custom endpoint when an actor has no custom endpoint", async () => {
    endpointState.preserveCustomModels = false;
    scopedSecrets.set(`user::${OWNER}::OPENAI_API_KEY`, "user-key-placeholder");
    scopedSecrets.set(
      `user::${OWNER}::OPENAI_BASE_URL`,
      "https://api.openai.com/v1",
    );
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://org-gateway.example/v1",
    );

    const row = await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-5.6-luna"],
    );

    expect(row.models).toEqual(["gpt-5.6-luna"]);
  });

  it("lets an owner set the organization's models", async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol"],
    );
    const row = await readProviderModelSelection(
      { userEmail: MEMBER, orgId: ORG },
      "openai",
      "org",
    );
    expect(row.models).toEqual(["gpt-6.2-sol"]);
    expect(row.updatedBy).toBe(OWNER);
  });

  it("refuses a member's organization write", async () => {
    await expect(
      writeProviderModelSelection(
        { userEmail: MEMBER, orgId: ORG },
        "openai",
        "org",
        ["gpt-6-sol"],
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(orgStore.size).toBe(0);
  });

  it("keeps a member's personal selection out of the organization's", async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol", "gpt-5.6-luna"],
    );
    await writeProviderModelSelection(
      { userEmail: MEMBER, orgId: ORG },
      "openai",
      "user",
      ["gpt-5.6-luna"],
    );

    const org = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
    );
    const ownerPersonal = await readProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "user",
    );
    expect(org.models).toEqual(["gpt-6.2-sol", "gpt-6-luna"]);
    expect(ownerPersonal.models).toBeNull();
  });

  it("refuses organization scope without an organization", async () => {
    await expect(
      readProviderModelSelection({ userEmail: OWNER }, "openai", "org"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("resets back to the recommended models", async () => {
    await writeProviderModelSelection(
      { userEmail: MEMBER, orgId: ORG },
      "openai",
      "user",
      [],
    );
    const cleared = await resetProviderModelSelection(
      { userEmail: MEMBER, orgId: ORG },
      "openai",
      "user",
    );
    expect(cleared.models).toBeNull();
  });
});

describe("resolveEffectiveProviderModelSelection", () => {
  beforeEach(async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol"],
    );
    await writeProviderModelSelection(
      { userEmail: MEMBER, orgId: ORG },
      "openai",
      "user",
      ["gpt-5.6-luna"],
    );
  });

  it("uses the organization's selection while the organization key is in effect", async () => {
    keySources.set("OPENAI_API_KEY", "org");
    expect(
      await resolveEffectiveProviderModelSelection("openai", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).toEqual({
      state: "selected",
      provider: "openai",
      scope: "org",
      models: ["gpt-6.2-sol"],
    });
  });

  it("uses the member's own selection while their personal key is in effect", async () => {
    keySources.set("OPENAI_API_KEY", "user");
    expect(
      await resolveEffectiveProviderModelSelection("openai", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).toMatchObject({
      state: "selected",
      scope: "user",
      models: ["gpt-6-luna"],
    });
  });

  it("uses personal model selections for legacy solo workspace credentials", async () => {
    keySources.set("OPENAI_API_KEY", {
      source: "workspace",
      scopeId: `solo:${MEMBER}`,
    });

    await expect(
      resolveProviderModelSelectionScope("openai", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).resolves.toBe("user");
  });

  it("follows a personal Builder.io connection", async () => {
    builderSource = "user";
    expect(
      await resolveEffectiveProviderModelSelection("builder", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).toEqual({ state: "default", provider: "builder", scope: "user" });
  });

  it("reports an unreadable store instead of an empty choice", async () => {
    keySources.set("OPENAI_API_KEY", "org");
    settingsReadThrows = true;
    const selection = await resolveEffectiveProviderModelSelection("openai", {
      userEmail: MEMBER,
      orgId: ORG,
    });
    expect(selection).toMatchObject({ state: "unreadable" });
    expect(applyProviderModelSelection(["gpt-5.6-luna"], selection)).toEqual([
      "gpt-5.6-luna",
    ]);
  });

  it("reports an unreadable credential store", async () => {
    keyLookupFails = true;
    expect(
      await resolveEffectiveProviderModelSelection("openai", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).toMatchObject({ state: "unreadable" });
  });

  it("reads one fixed scope for the default-model select", async () => {
    keySources.set("OPENAI_API_KEY", "user");
    expect(
      await resolveProviderModelSelectionAtScope("openai", "org", {
        userEmail: MEMBER,
        orgId: ORG,
      }),
    ).toMatchObject({
      state: "selected",
      scope: "org",
      models: ["gpt-6.2-sol"],
    });
  });
});

describe("resolveUncheckedDefaultModelReplacement", () => {
  beforeEach(() => {
    requestUserEmail = OWNER;
    requestOrgId = ORG;
    keySources.set("OPENAI_API_KEY", "org");
  });

  it("keeps the engine default while it is checked or nothing is checked", async () => {
    const engine = { name: "ai-sdk:openai", defaultModel: "gpt-5.6-luna" };
    expect(
      await resolveUncheckedDefaultModelReplacement(engine),
    ).toBeUndefined();
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol", "gpt-5.6-luna"],
    );
    expect(
      await resolveUncheckedDefaultModelReplacement(engine),
    ).toBeUndefined();
  });

  it("moves to the first checked model once the default is unchecked", async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol"],
    );
    expect(
      await resolveUncheckedDefaultModelReplacement({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-luna",
      }),
    ).toBe("gpt-6.2-sol");
  });

  it("does not upgrade a checked default against the public catalog for a custom endpoint", async () => {
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://gateway.example/v1",
    );
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "openai",
      "org",
      ["gpt-6-sol", "gpt-5.6-luna"],
    );

    expect(
      await resolveUncheckedDefaultModelReplacement({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-luna",
      }),
    ).toBeUndefined();
  });

  it("retains custom endpoint preservation when no selection row exists", async () => {
    scopedSecrets.set(`org::${ORG}::OPENAI_API_KEY`, "org-key-placeholder");
    scopedSecrets.set(
      `org::${ORG}::OPENAI_BASE_URL`,
      "https://gateway.example/v1",
    );

    await expect(
      resolveEffectiveProviderModelSelection("openai"),
    ).resolves.toMatchObject({
      state: "default",
      preserveCustomModels: true,
    });
    await expect(
      resolveUncheckedDefaultModelReplacement({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-luna",
      }),
    ).resolves.toBeUndefined();
  });

  it("keeps the engine default when the selection can't be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    settingsReadThrows = true;
    expect(
      await resolveUncheckedDefaultModelReplacement({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-luna",
      }),
    ).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("applyUncheckedDefaultModelReplacement", () => {
  const builderEngine = {
    name: "builder",
    defaultModel: BUILDER_MODEL_CONFIG.defaultModel,
  };
  // Catalog ids come back from a write unchanged; a legacy alias would be
  // canonicalized to a newer id and the assertions below would chase it.
  const [checkedModel, otherCheckedModel] =
    BUILDER_MODEL_CONFIG.supportedModels.filter(
      (id) => id !== "auto" && id !== builderEngine.defaultModel,
    );

  beforeEach(() => {
    requestUserEmail = OWNER;
    requestOrgId = ORG;
    builderSource = "org";
  });

  it("labels a model swapped in for an unchecked default as a provider-selection fallback", async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
      [checkedModel, otherCheckedModel],
    );
    expect(
      await applyUncheckedDefaultModelReplacement(builderEngine, {
        model: builderEngine.defaultModel,
        source: "default",
      }),
    ).toEqual({ model: checkedModel, source: "provider-selection-fallback" });
  });

  it("keeps the default label while the default is checked or nothing is selected", async () => {
    const selection = { model: builderEngine.defaultModel, source: "default" };
    expect(
      await applyUncheckedDefaultModelReplacement(builderEngine, selection),
    ).toBe(selection);
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
      [checkedModel, builderEngine.defaultModel],
    );
    expect(
      await applyUncheckedDefaultModelReplacement(builderEngine, selection),
    ).toBe(selection);
  });

  it("never replaces a model the request, config or a stored default named", async () => {
    await writeProviderModelSelection(
      { userEmail: OWNER, orgId: ORG },
      "builder",
      "org",
      [checkedModel],
    );
    for (const source of ["request", "configured", "stored"]) {
      const selection = { model: builderEngine.defaultModel, source };
      expect(
        await applyUncheckedDefaultModelReplacement(builderEngine, selection),
      ).toBe(selection);
    }
  });

  it("keeps the default label when the selection can't be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    settingsReadThrows = true;
    const selection = { model: builderEngine.defaultModel, source: "default" };
    expect(
      await applyUncheckedDefaultModelReplacement(builderEngine, selection),
    ).toBe(selection);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
