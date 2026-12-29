import { afterEach, describe, expect, it, vi } from "vitest";

import { getAppConfig, resetAppConfigForTests } from "./index.js";
import { secretsConfig } from "./secrets.js";

afterEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

function secretsWith(env: Record<string, string | undefined>) {
  vi.stubEnv("AGENT_NATIVE_SECRETS_PROVIDER", undefined);
  vi.stubEnv("AGENT_NATIVE_VAULT_URL", undefined);
  vi.stubEnv("AGENT_NATIVE_VAULT_BRANCH", undefined);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  resetAppConfigForTests();
  return getAppConfig().secrets;
}

describe("secrets config", () => {
  it("keeps secrets in the app database when the deployment sets nothing", () => {
    expect(secretsWith({})).toEqual({ provider: "built-in" });
  });

  it("reads the AN Vault provider, its URL and the branch, trimmed", () => {
    expect(
      secretsWith({
        AGENT_NATIVE_SECRETS_PROVIDER: "an-vault",
        AGENT_NATIVE_VAULT_URL: " https://vault.example.test ",
        AGENT_NATIVE_VAULT_BRANCH: " feature-0123456789 ",
      }),
    ).toEqual({
      provider: "an-vault",
      anVaultUrl: "https://vault.example.test",
      anVaultBranch: "feature-0123456789",
    });
  });

  it("refuses a provider it doesn't know", () => {
    expect(() =>
      secretsWith({ AGENT_NATIVE_SECRETS_PROVIDER: "hashicorp" }),
    ).toThrow(/AGENT_NATIVE_SECRETS_PROVIDER|provider/);
  });

  it("reads blank env values as unset", () => {
    expect(
      secretsWith({
        AGENT_NATIVE_VAULT_URL: "  ",
        AGENT_NATIVE_VAULT_BRANCH: "  ",
      }),
    ).toEqual({ provider: "built-in" });
  });

  it("refuses a blank URL or branch from any other layer", () => {
    expect(secretsConfig.safeParse({ anVaultUrl: "  " }).success).toBe(false);
    expect(secretsConfig.safeParse({ anVaultBranch: "  " }).success).toBe(
      false,
    );
    expect(
      secretsConfig.parse({ anVaultUrl: " u ", anVaultBranch: " b " }),
    ).toEqual({ provider: "built-in", anVaultUrl: "u", anVaultBranch: "b" });
  });
});
