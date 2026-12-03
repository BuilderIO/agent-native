import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUILDER_MODEL_CONFIG } from "../../agent/model-config.js";

function stubGatewayDiscover(models: readonly string[]) {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    if (!String(input).endsWith("/agent-native/gateway/v1/discover")) {
      throw new Error(`unexpected fetch: ${String(input)}`);
    }
    return Response.json({
      models: models.map((publicId) => ({ publicId })),
    });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("list-agent-engines", () => {
  let readAppSecrets: ReturnType<typeof vi.fn>;
  let readAppSecret: ReturnType<typeof vi.fn>;
  let userSettings: Map<string, Record<string, unknown>>;
  let orgSettings: Map<string, Record<string, unknown>>;
  let defaultSetting: {
    value: Record<string, unknown> | null;
    source: string;
  };
  let defaultAuthority: { allowed: boolean };
  let defaultScopeResolved: boolean;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    stubGatewayDiscover(BUILDER_MODEL_CONFIG.supportedModels);
    vi.doUnmock("../../agent/engine/index.js");
    vi.doUnmock("../../server/credential-provider.js");
    vi.resetModules();
    vi.doUnmock("../../settings/store.js");
    vi.doUnmock("../../server/credential-provider.js");
    vi.unstubAllEnvs();
    delete process.env.AGENT_ENGINE;
    delete process.env.AGENT_MODEL;
    delete process.env.AGENT_NATIVE_WORKSPACE;
    delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.BUILDER_PRIVATE_KEY;
    delete process.env.BUILDER_PUBLIC_KEY;
    userSettings = new Map();
    orgSettings = new Map();
    vi.doMock("../../settings/index.js", () => ({
      getSetting: vi.fn().mockResolvedValue(null),
      getUserSetting: vi.fn(
        async (_email: string, key: string) => userSettings.get(key) ?? null,
      ),
      getOrgSetting: vi.fn(
        async (_orgId: string, key: string) => orgSettings.get(key) ?? null,
      ),
    }));
    vi.doMock("../../settings/user-settings.js", async (importOriginal) => ({
      ...(await importOriginal<
        typeof import("../../settings/user-settings.js")
      >()),
      getUserSetting: vi.fn(
        async (_email: string, key: string) => userSettings.get(key) ?? null,
      ),
    }));
    vi.doMock("../../settings/org-settings.js", async (importOriginal) => ({
      ...(await importOriginal<
        typeof import("../../settings/org-settings.js")
      >()),
      getOrgSetting: vi.fn(
        async (_orgId: string, key: string) => orgSettings.get(key) ?? null,
      ),
    }));
    vi.doMock("../../settings/store.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../settings/store.js")>()),
      getSetting: vi.fn().mockResolvedValue(null),
      getSettings: vi.fn(
        async (keys: string[]) => new Map(keys.map((key) => [key, null])),
      ),
    }));
    vi.doMock("../../oauth-tokens/store.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../oauth-tokens/store.js")>()),
      getOAuthTokens: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("../../agent/app-model-defaults.js", () => ({
      getAgentAppModelDefaultForCurrentRequest: vi.fn().mockResolvedValue(null),
    }));
    defaultSetting = { value: null, source: "none" };
    defaultAuthority = { allowed: true };
    defaultScopeResolved = true;
    vi.doMock("../../agent/default-agent-engine.js", () => ({
      isDefaultAgentEngineScopeResolved: vi.fn(() => defaultScopeResolved),
      readDefaultAgentEngineSettingDetailed: vi.fn(async () => {
        if (!defaultScopeResolved) {
          throw new Error("Organization scope could not be resolved.");
        }
        return defaultSetting;
      }),
      resolveDefaultAgentEngineAuthority: vi.fn(async () => defaultAuthority),
    }));
    readAppSecrets = vi.fn().mockResolvedValue(new Map());
    readAppSecret = vi.fn().mockResolvedValue(null);
    vi.doMock("../../secrets/storage.js", () => ({
      readAppSecret: (...args: unknown[]) => readAppSecret(...args),
      readAppSecrets,
    }));
  });

  it("reports the configured model rather than a stored default", async () => {
    vi.stubEnv("AGENT_ENGINE", "fixture-configured-model");
    vi.stubEnv("AGENT_MODEL", "configured-model");
    const { registerAgentEngine } = await import("../../agent/engine/index.js");
    registerAgentEngine({
      name: "fixture-configured-model",
      label: "Fixture",
      description: "",
      capabilities: {} as any,
      defaultModel: "old-model",
      supportedModels: ["old-model", "configured-model"],
      requiredEnvVars: [],
      create: vi.fn() as any,
    });
    defaultSetting = {
      source: "user",
      value: { engine: "fixture-configured-model", model: "old-model" },
    };
    const { run } = await import("./list-agent-engines.js");
    expect(JSON.parse(await run()).current).toEqual({
      engine: "fixture-configured-model",
      model: "configured-model",
    });
  });

  it("lists engines and reports an unresolved default when org scope is unknown", async () => {
    defaultScopeResolved = false;
    defaultAuthority = { allowed: false };
    const { run } = await import("./list-agent-engines.js");
    const result = JSON.parse(await run());
    expect(result.defaultSource).toBe("unresolved");
    expect(result.canUpdateDefault).toBe(false);
    expect(result.engines.length).toBeGreaterThan(0);
  });

  it("lists the models the gateway serves for Builder, and says so", async () => {
    stubGatewayDiscover(["auto", "gpt-6-2-sol", "gpt-6-3-sol"]);
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(await run());
    const builder = result.engines.find(
      (engine: { name: string }) => engine.name === "builder",
    );

    expect(builder).toMatchObject({
      runtimeSupportedModels: ["auto", "gpt-6-2-sol", "gpt-6-3-sol"],
      modelCatalogSource: "gateway",
      keepsUnlistedModels: true,
    });
  });

  it("prefetches installed provider keys in one catalog batch", async () => {
    const { registerAgentEngine } = await import("../../agent/engine/index.js");
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");

    registerAgentEngine({
      name: "test:openai",
      label: "OpenAI Test",
      description: "",
      capabilities: {} as any,
      defaultModel: "gpt-test",
      supportedModels: ["gpt-test"],
      requiredEnvVars: ["OPENAI_API_KEY"],
      create: vi.fn() as any,
    });
    registerAgentEngine({
      name: "test:anthropic",
      label: "Anthropic Test",
      description: "",
      capabilities: {} as any,
      defaultModel: "claude-test",
      supportedModels: ["claude-test"],
      requiredEnvVars: ["ANTHROPIC_API_KEY"],
      create: vi.fn() as any,
    });

    await runWithRequestContext(
      { userEmail: "catalog@example.com", orgId: "org-catalog" },
      () => run(),
    );

    expect(
      readAppSecrets.mock.calls.some(
        ([args]) =>
          args.keys.includes("OPENAI_API_KEY") &&
          args.keys.includes("ANTHROPIC_API_KEY"),
      ),
    ).toBe(true);
  });

  it("flags an engine whose saved key its provider rejected", async () => {
    const savedKey = "sk-ant-fake-placeholder";
    readAppSecret.mockImplementation(
      async (ref: { key: string; scope: string }) =>
        ref.key === "ANTHROPIC_API_KEY" && ref.scope === "user"
          ? { value: savedKey }
          : null,
    );
    const { providerCredentialFingerprint } =
      await import("../../server/credential-provider.js");
    const fingerprint = providerCredentialFingerprint(
      "ANTHROPIC_API_KEY",
      savedKey,
    );
    const marker = {
      fingerprint,
      key: "ANTHROPIC_API_KEY",
      status: 401,
      strikes: 1,
      // Past the retry window: the engine may retry, Settings still flags it.
      at: Date.now() - 60 * 60 * 1000,
    };
    vi.doMock("../../settings/store.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../settings/store.js")>()),
      getSetting: vi.fn(async (key: string) =>
        key === `provider-auth-failure:${fingerprint}` ? marker : null,
      ),
      getSettings: vi.fn(
        async (keys: string[]) =>
          new Map(
            keys.map((key) => [
              key,
              key === `provider-auth-failure:${fingerprint}` ? marker : null,
            ]),
          ),
      ),
    }));
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(
      await runWithRequestContext(
        { userEmail: "rejected@example.com", orgId: "org-rejected" },
        () => run(),
      ),
    );
    const byName = (name: string) =>
      result.engines.find((engine: any) => engine.name === name);

    expect(byName("anthropic")).toMatchObject({
      credentialRejected: true,
      credentialRejectedAt: marker.at,
    });
    expect(byName("ai-sdk:openai")?.credentialRejected).toBe(false);
    expect(byName("builder")?.credentialRejected).toBe(false);
  });

  it("offers only the checked models, at the scope of the key in effect", async () => {
    readAppSecret.mockImplementation(
      async (ref: { key: string; scope: string }) =>
        ref.key === "ANTHROPIC_API_KEY" && ref.scope === "user"
          ? { value: "sk-ant-fake-placeholder" }
          : null,
    );
    // Selection inputs are independent of credential-policy and role reads,
    // which use their own storage fixtures in the resolver suites.
    vi.doMock("../../server/credential-provider.js", async (importOriginal) => {
      const original =
        await importOriginal<
          typeof import("../../server/credential-provider.js")
        >();
      return {
        ...original,
        resolveSecretDetailed: vi.fn(async (key: string) =>
          key === "ANTHROPIC_API_KEY"
            ? {
                value: "sk-ant-fake-placeholder",
                source: "user" as const,
                lookupFailed: false,
              }
            : { value: null, lookupFailed: false },
        ),
      };
    });
    userSettings.set("agent-provider-models:anthropic", {
      models: ["claude-opus-5-5"],
    });
    orgSettings.set("agent-provider-models:openai", { models: ["gpt-6-sol"] });
    const { getAgentEngineEntry } = await import("../../agent/engine/index.js");
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(
      await runWithRequestContext(
        { userEmail: "member@example.com", orgId: "org-models" },
        () => run(),
      ),
    );
    const byName = (name: string) =>
      result.engines.find((engine: any) => engine.name === name);

    expect(byName("anthropic")).toMatchObject({
      supportedModels: ["claude-opus-5-5"],
      runtimeSupportedModels: getAgentEngineEntry("anthropic")?.supportedModels,
      recommendedModels: getAgentEngineEntry("anthropic")?.supportedModels,
      modelSelection: { state: "selected", scope: "user" },
    });
    // No organization OpenAI key is saved, but its models still belong to the
    // organization, which is where an admin's key would go.
    expect(byName("ai-sdk:openai")).toMatchObject({
      supportedModels: ["gpt-6.2-sol"],
      modelSelection: { state: "selected", scope: "org" },
    });
    expect(byName("ai-sdk:google")?.modelSelection).toEqual({
      state: "default",
      scope: "org",
    });
    expect(result.current).toEqual({
      engine: "anthropic",
      model: "claude-opus-5-5",
    });
  });

  it("keeps a transiently unreadable provider selection distinct from a readable unset selection", async () => {
    vi.doMock(
      "../../server/credential-provider.js",
      async (importOriginal) => ({
        ...(await importOriginal<
          typeof import("../../server/credential-provider.js")
        >()),
        resolveSecretDetailed: vi.fn(async (key: string) => ({
          value: null,
          lookupFailed: key === "GOOGLE_GENERATIVE_AI_API_KEY",
          cause:
            key === "GOOGLE_GENERATIVE_AI_API_KEY"
              ? Object.assign(new Error("db query timed out"), {
                  code: "57014",
                })
              : undefined,
        })),
      }),
    );
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");
    const result = JSON.parse(
      await runWithRequestContext(
        { userEmail: "member@example.com", orgId: "org-models" },
        () => run(),
      ),
    );
    const byName = (name: string) =>
      result.engines.find((engine: { name: string }) => engine.name === name);

    expect(byName("ai-sdk:google")?.modelSelection).toEqual({
      state: "unreadable",
      error: "Could not read the credential store.",
    });
    expect(byName("ai-sdk:openai")?.modelSelection).toEqual({
      state: "default",
      scope: "org",
    });
    expect(byName("ai-sdk:google")).toMatchObject({
      configuredError: expect.stringContaining("Could not read"),
    });
    expect(byName("ai-sdk:google")?.configured).toBeUndefined();
    expect(byName("ai-sdk:openai")?.configured).toBe(false);
    expect(byName("ai-sdk:openai")?.configuredError).toBeUndefined();
    expect(result.current).toBeNull();
    expect(result.currentError).toContain("Could not read");
  });

  it.each(["forbidden", "unexpected", "nonretryable lookup"])(
    "preserves a %s failure from current-engine discovery",
    async (kind) => {
      const { ForbiddenError } = await import("../../sharing/access.js");
      const { CredentialStoreLookupError } =
        await import("../../server/credential-provider.js");
      const cause =
        kind === "forbidden"
          ? new ForbiddenError()
          : kind === "nonretryable lookup"
            ? new CredentialStoreLookupError(new Error("discovery failed"))
            : new Error("discovery failed");
      vi.doMock("../../agent/engine/index.js", async (importOriginal) => ({
        ...(await importOriginal<
          typeof import("../../agent/engine/index.js")
        >()),
        detectEngineFromUserSecrets: async () => {
          throw cause;
        },
      }));
      const { run } = await import("./list-agent-engines.js");
      await expect(run()).rejects.toBe(cause);
    },
  );

  it("preserves a definitive refusal during per-engine readiness checks", async () => {
    const { ForbiddenError } = await import("../../sharing/access.js");
    const cause = new ForbiddenError();
    vi.doMock("../../agent/engine/index.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../agent/engine/index.js")>()),
      isStoredEngineUsableForRequest: async () => {
        throw cause;
      },
    }));
    const { run } = await import("./list-agent-engines.js");
    await expect(run()).rejects.toBe(cause);
  });

  it("does not report AGENT_ENGINE as current when its optional package is missing", async () => {
    process.env.AGENT_ENGINE = "ai-sdk:missing-provider";
    const { registerAgentEngine } = await import("../../agent/engine/index.js");
    const { run } = await import("./list-agent-engines.js");

    registerAgentEngine({
      name: "ai-sdk:missing-provider",
      label: "Missing Provider",
      description: "",
      installPackage: "@agent-native/definitely-missing-ai-provider",
      capabilities: {} as any,
      defaultModel: "missing-model",
      supportedModels: ["missing-model"],
      requiredEnvVars: [],
      create: vi.fn() as any,
    });

    const result = JSON.parse(await run());

    expect(result.current).toBeNull();
    expect(
      result.engines.find(
        (engine: any) => engine.name === "ai-sdk:missing-provider",
      )?.packageInstalled,
    ).toBe(false);
  });

  it("pairs the fallback provider with its own default model", async () => {
    const { getAgentEngineEntry } = await import("../../agent/engine/index.js");
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(await run());

    expect(result.current).toEqual({
      engine: "anthropic",
      model: getAgentEngineEntry("anthropic")?.defaultModel,
    });
    expect(result.current.model).toMatch(/^claude-/);
  });

  it("reports the org default and whether the caller can change it", async () => {
    defaultSetting = {
      value: { engine: "ai-sdk:openrouter", model: "vendor/custom-model" },
      source: "org",
    };
    defaultAuthority = { allowed: false };
    vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test-example");
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(await run());

    expect(result.current).toEqual({
      engine: "ai-sdk:openrouter",
      model: "vendor/custom-model",
    });
    expect(result.canUpdateDefault).toBe(false);
    expect(result.defaultSource).toBe("org");
  });

  it("reports that OpenRouter preserves custom model IDs", async () => {
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(await run());
    const openRouter = result.engines.find(
      (engine: any) => engine.name === "ai-sdk:openrouter",
    );

    expect(openRouter?.preserveCustomModels).toBe(true);
  });

  it("reports that provider selections accept custom model IDs", async () => {
    const { run } = await import("./list-agent-engines.js");

    const result = JSON.parse(await run());
    const anthropic = result.engines.find(
      (engine: any) => engine.name === "anthropic",
    );

    expect(anthropic?.acceptsCustomModels).toBe(true);
    expect(anthropic?.preserveCustomModels).toBe(false);
  });

  it("does not report AGENT_ENGINE as current when only blocked hosted deploy credentials exist", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("AGENT_ENGINE", "test:blocked-provider");
    vi.stubEnv("BLOCKED_PROVIDER_API_KEY", "blocked-provider-test-key");

    const { registerAgentEngine } = await import("../../agent/engine/index.js");
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");

    registerAgentEngine({
      name: "test:blocked-provider",
      label: "Blocked Provider Test",
      description: "",
      capabilities: {} as any,
      defaultModel: "blocked-test-model",
      supportedModels: ["blocked-test-model"],
      requiredEnvVars: ["BLOCKED_PROVIDER_API_KEY"],
      create: vi.fn() as any,
    });

    const result = JSON.parse(
      await runWithRequestContext(
        { userEmail: "hosted@example.com", orgId: "org-hosted" },
        () => run(),
      ),
    );

    expect(result.current).toBeNull();
  });

  it("does not auto-detect hosted deployment provider env as the current engine", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-example");
    vi.doMock("../../db/client.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../db/client.js")>()),
      isLocalDatabase: () => false,
    }));

    const { registerAgentEngine } = await import("../../agent/engine/index.js");
    const { runWithRequestContext } =
      await import("../../server/request-context.js");
    const { run } = await import("./list-agent-engines.js");

    registerAgentEngine({
      name: "test:openai",
      label: "OpenAI Test",
      description: "",
      capabilities: {} as any,
      defaultModel: "gpt-test",
      supportedModels: ["gpt-test"],
      requiredEnvVars: ["OPENAI_API_KEY"],
      create: vi.fn() as any,
    });

    const result = JSON.parse(
      await runWithRequestContext(
        { userEmail: "hosted@example.com", orgId: "org-hosted" },
        () => run(),
      ),
    );

    expect(result.current?.engine).toBe("anthropic");
  });
});
