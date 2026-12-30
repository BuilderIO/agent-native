import { beforeEach, describe, expect, it, vi } from "vitest";

const readAppSecretMock = vi.hoisted(() => vi.fn());
const getSettingMock = vi.hoisted(() => vi.fn());
const readDeployCredentialEnvMock = vi.hoisted(() => vi.fn());
const canUseDeployCredentialFallbackForRequestMock = vi.hoisted(() => vi.fn());
const getProviderCredentialAuthFailureMock = vi.hoisted(() => vi.fn());
const readOrgMemberRoleMock = vi.hoisted(() => vi.fn());
const requestContextState = vi.hoisted(() => ({
  synthetic: false,
  orgId: undefined as string | undefined,
  orgScope: undefined as "personal" | undefined,
  defaultAgentEngineScope: undefined as "deployment" | undefined,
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

vi.mock("../secrets/storage.js", () => ({
  readAppSecret: readAppSecretMock,
  prefetchAppSecrets: async () => {},
}));

vi.mock("../settings/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/store.js")>()),
  getSetting: getSettingMock,
}));

vi.mock("../server/request-context.js", () => ({
  getRequestContext: () => {
    const context = {
      ...(requestContextState.synthetic ? { isSyntheticTraffic: true } : {}),
      ...(requestContextState.orgScope
        ? { orgScope: requestContextState.orgScope }
        : {}),
      ...(requestContextState.defaultAgentEngineScope
        ? {
            defaultAgentEngineScope:
              requestContextState.defaultAgentEngineScope,
          }
        : {}),
    };
    return Object.keys(context).length > 0 ? context : undefined;
  },
  getRequestOrgId: () => requestContextState.orgId,
  getRequestUserEmail: () => "owner@example.com",
}));

vi.mock("../org/context.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../org/context.js")>()),
  resolveOrgIdForEmail: vi.fn(async () => null),
}));

vi.mock("../server/credential-provider.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/credential-provider.js")
  >()),
  canUseDeployCredentialFallbackForRequest:
    canUseDeployCredentialFallbackForRequestMock,
  getProviderCredentialAuthFailure: getProviderCredentialAuthFailureMock,
  readDeployCredentialEnv: readDeployCredentialEnvMock,
}));

vi.mock(
  "../server/personal-provider-key-policy.js",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../server/personal-provider-key-policy.js")
    >()),
    readOrgMemberRole: readOrgMemberRoleMock,
  }),
);

import { CredentialStoreUnavailableError } from "../server/credential-provider.js";
import { writeCredentialChoice } from "../server/credential-read-order.js";
import {
  getOwnerApiKey,
  getOwnerApiKeyForEngine,
  resolveOwnerEngineApiKey,
} from "./production-agent.js";

function ownerSecrets(secrets: Record<string, string>) {
  readAppSecretMock.mockImplementation(async ({ key }: { key: string }) =>
    secrets[key] ? { value: secrets[key], last4: "-key", updatedAt: 1 } : null,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  userSettings.clear();
  ownerSecrets({});
  getSettingMock.mockResolvedValue(undefined);
  readDeployCredentialEnvMock.mockReturnValue(undefined);
  canUseDeployCredentialFallbackForRequestMock.mockReturnValue(true);
  getProviderCredentialAuthFailureMock.mockResolvedValue(null);
  requestContextState.synthetic = false;
  requestContextState.orgId = undefined;
  requestContextState.orgScope = undefined;
  requestContextState.defaultAgentEngineScope = undefined;
  readOrgMemberRoleMock.mockResolvedValue("member");
});

describe("getOwnerApiKey scope order", () => {
  it("runs the caller on the org's key ahead of their own only when they chose it", async () => {
    requestContextState.orgId = "org-1";
    readAppSecretMock.mockImplementation(
      async ({ key, scope }: { key: string; scope: string }) =>
        key === "ANTHROPIC_API_KEY" && (scope === "user" || scope === "org")
          ? { value: `test-anthropic-${scope}`, last4: "-key", updatedAt: 1 }
          : null,
    );
    await expect(
      getOwnerApiKey("anthropic", "owner@example.com"),
    ).resolves.toBe("test-anthropic-user");
    await writeCredentialChoice({
      email: "owner@example.com",
      orgId: "org-1",
      key: "ANTHROPIC_API_KEY",
      use: "shared",
    });
    await expect(
      getOwnerApiKey("anthropic", "owner@example.com"),
    ).resolves.toBe("test-anthropic-org");
  });

  it("does not replace an unreadable owner-key lookup with a deployment key", async () => {
    readAppSecretMock.mockRejectedValue(new Error("secret store unavailable"));
    readDeployCredentialEnvMock.mockReturnValue("deploy-provider-key");
    const onLookupFailure = vi.fn();

    await expect(
      getOwnerApiKeyForEngine("ai-sdk:openai", "owner@example.com", {
        onLookupFailure,
      }),
    ).resolves.toEqual({ apiKey: undefined, apiKeyEnvVar: undefined });

    expect(onLookupFailure).toHaveBeenCalledOnce();
    expect(readDeployCredentialEnvMock).not.toHaveBeenCalled();
  });

  it("does not fall back to a legacy owner key after secret-store failure", async () => {
    readAppSecretMock.mockRejectedValue(new Error("secret store unavailable"));
    getSettingMock.mockResolvedValue({ key: "legacy-openai-owner-key" });
    const onLookupFailure = vi.fn();

    await expect(
      getOwnerApiKeyForEngine("ai-sdk:openai", "owner@example.com", {
        onLookupFailure,
      }),
    ).resolves.toEqual({ apiKey: undefined, apiKeyEnvVar: undefined });

    expect(onLookupFailure).toHaveBeenCalledOnce();
    expect(getSettingMock).not.toHaveBeenCalled();
    expect(readDeployCredentialEnvMock).not.toHaveBeenCalled();
  });

  it("can disable deployment-key fallback for a confirmed missing owner key", async () => {
    readDeployCredentialEnvMock.mockReturnValue("deploy-provider-key");

    await expect(
      getOwnerApiKeyForEngine("ai-sdk:openai", "owner@example.com", {
        allowDeploymentFallback: false,
      }),
    ).resolves.toEqual({ apiKey: undefined, apiKeyEnvVar: undefined });

    expect(readDeployCredentialEnvMock).not.toHaveBeenCalled();
  });
});

describe("resolveOwnerEngineApiKey", () => {
  it("resolves the named engine's own key rather than the active setting's", async () => {
    getSettingMock.mockResolvedValue({ engine: "anthropic" });
    ownerSecrets({
      ANTHROPIC_API_KEY: "test-anthropic-owner",
      OPENAI_API_KEY: "sk-openai-owner",
    });

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "ai-sdk:openai",
        ownerEmail: "owner@example.com",
      }),
    ).resolves.toEqual({
      apiKey: "sk-openai-owner",
      apiKeyEnvVar: "OPENAI_API_KEY",
      credentialProvenance: {
        scope: "user",
        scopeId: "owner@example.com",
        source: "app_secrets",
      },
    });
  });

  it.each([
    ["an explicit engine", { engineOption: "ai-sdk:openai" }],
    ["the default engine", {}],
  ] as const)(
    "surfaces an unreadable credential store instead of a missing key for %s",
    async (_name, engine) => {
      requestContextState.defaultAgentEngineScope = "deployment";
      getSettingMock.mockResolvedValue({ engine: "anthropic" });
      const unavailable = new CredentialStoreUnavailableError(
        new Error("secret store unavailable"),
      );
      readAppSecretMock.mockRejectedValue(unavailable);
      readDeployCredentialEnvMock.mockReturnValue("deploy-provider-key");

      await expect(
        resolveOwnerEngineApiKey({
          ...engine,
          ownerEmail: "owner@example.com",
          anthropicFallback: "plugin-api-key",
        }),
      ).rejects.toBe(unavailable);
      expect(readDeployCredentialEnvMock).not.toHaveBeenCalled();
    },
  );

  it("never returns another provider's key for an engine the owner has no key for", async () => {
    getSettingMock.mockResolvedValue({ engine: "anthropic" });
    ownerSecrets({ ANTHROPIC_API_KEY: "test-anthropic-owner" });

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "ai-sdk:openai",
        ownerEmail: "owner@example.com",
      }),
    ).resolves.toEqual({ apiKey: undefined, apiKeyEnvVar: undefined });
  });

  it("reads the name out of an engine config object, not just a string", async () => {
    ownerSecrets({ OPENAI_API_KEY: "sk-openai-owner" });

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: { name: "ai-sdk:openai", config: {} },
        ownerEmail: "owner@example.com",
      }),
    ).resolves.toEqual({
      apiKey: "sk-openai-owner",
      apiKeyEnvVar: "OPENAI_API_KEY",
      credentialProvenance: {
        scope: "user",
        scopeId: "owner@example.com",
        source: "app_secrets",
      },
    });
  });

  it("preserves the active engine key's provenance when no engine is named", async () => {
    requestContextState.defaultAgentEngineScope = "deployment";
    getSettingMock.mockResolvedValue({ engine: "anthropic" });
    ownerSecrets({ ANTHROPIC_API_KEY: "test-anthropic-owner" });

    await expect(
      resolveOwnerEngineApiKey({ ownerEmail: "owner@example.com" }),
    ).resolves.toEqual({
      apiKey: "test-anthropic-owner",
      apiKeyEnvVar: undefined,
      credentialProvenance: {
        scope: "user",
        scopeId: "owner@example.com",
        source: "app_secrets",
      },
    });
  });

  it("uses the tagged host fallback when the active engine setting is unavailable", async () => {
    requestContextState.defaultAgentEngineScope = "deployment";
    getSettingMock.mockRejectedValue(new Error("settings unavailable"));

    await expect(
      resolveOwnerEngineApiKey({
        ownerEmail: "owner@example.com",
        anthropicFallback: "host-anthropic-key",
      }),
    ).resolves.toEqual({
      apiKey: "host-anthropic-key",
      apiKeyEnvVar: "ANTHROPIC_API_KEY",
      credentialProvenance: { scope: "deployment", source: "env" },
    });
    expect(readAppSecretMock).not.toHaveBeenCalled();
  });

  it("surfaces an unavailable active engine setting without a safe fallback", async () => {
    requestContextState.defaultAgentEngineScope = "deployment";
    const settingsError = new Error("settings unavailable");
    getSettingMock.mockRejectedValue(settingsError);

    await expect(
      resolveOwnerEngineApiKey({ ownerEmail: "owner@example.com" }),
    ).rejects.toMatchObject({
      errorCode: "agent_engine_settings_unavailable",
      cause: settingsError,
    });
  });

  it("does not read a personal key when the active engine scope is unresolved", async () => {
    ownerSecrets({ ANTHROPIC_API_KEY: "test-anthropic-owner" });

    await expect(
      resolveOwnerEngineApiKey({ ownerEmail: "owner@example.com" }),
    ).rejects.toMatchObject({
      errorCode: "agent_engine_settings_unavailable",
      cause: expect.objectContaining({
        message: "Organization scope could not be resolved.",
      }),
    });
    expect(readAppSecretMock).not.toHaveBeenCalled();
  });

  it("pairs an explicit OpenAI engine with the OpenAI deploy key", async () => {
    readDeployCredentialEnvMock.mockImplementation((key: string) =>
      key === "OPENAI_API_KEY" ? "sk-openai-deploy" : undefined,
    );

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "openai",
        ownerEmail: "owner@example.com",
        anthropicFallback: "test-anthropic-plugin-key",
      }),
    ).resolves.toEqual({
      apiKey: "sk-openai-deploy",
      apiKeyEnvVar: "OPENAI_API_KEY",
      credentialProvenance: { scope: "deployment", source: "env" },
    });
  });

  it("tags the host fallback so a non-Anthropic engine cannot receive it", async () => {
    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "openai",
        ownerEmail: "owner@example.com",
        anthropicFallback: "test-anthropic-plugin-key",
      }),
    ).resolves.toEqual({
      apiKey: "test-anthropic-plugin-key",
      apiKeyEnvVar: "ANTHROPIC_API_KEY",
      credentialProvenance: { scope: "deployment", source: "env" },
    });
  });

  it("prefers a scoped owner key over the host fallback", async () => {
    canUseDeployCredentialFallbackForRequestMock.mockReturnValue(false);
    ownerSecrets({ ANTHROPIC_API_KEY: "scoped-owner-key" });

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "anthropic",
        ownerEmail: "owner@example.com",
        anthropicFallback: "plugin-api-key",
      }),
    ).resolves.toEqual({
      apiKey: "scoped-owner-key",
      apiKeyEnvVar: "ANTHROPIC_API_KEY",
      credentialProvenance: {
        scope: "user",
        scopeId: "owner@example.com",
        source: "app_secrets",
      },
    });
  });

  it("does not use deploy-level fallback keys for guarded runs", async () => {
    canUseDeployCredentialFallbackForRequestMock.mockReturnValue(false);
    readDeployCredentialEnvMock.mockReturnValue("deploy-provider-key");

    await expect(
      resolveOwnerEngineApiKey({
        engineOption: "anthropic",
        ownerEmail: "owner@example.com",
        anthropicFallback: "plugin-api-key",
      }),
    ).resolves.toEqual({ apiKey: undefined, apiKeyEnvVar: undefined });
    expect(readDeployCredentialEnvMock).not.toHaveBeenCalled();
  });

  it("does not replace a rejected synthetic user key with a shared scope key", async () => {
    requestContextState.synthetic = true;
    requestContextState.orgId = "org-1";
    readAppSecretMock.mockImplementation(
      async ({ scope }: { scope: string }) => {
        if (scope === "user") {
          return { value: "sk-user-rejected", last4: "cted", updatedAt: 1 };
        }
        if (scope === "org") {
          return { value: "sk-shared", last4: "ared", updatedAt: 1 };
        }
        return null;
      },
    );
    getProviderCredentialAuthFailureMock.mockImplementation(
      async ({ value }: { value: string }) =>
        value === "sk-user-rejected" ? { status: 401 } : null,
    );

    await expect(getOwnerApiKey("openai", "owner@example.com")).resolves.toBe(
      undefined,
    );
    expect(readAppSecretMock).toHaveBeenCalledTimes(1);
    expect(readAppSecretMock).toHaveBeenCalledWith({
      key: "OPENAI_API_KEY",
      scope: "user",
      scopeId: "owner@example.com",
    });
  });
});
