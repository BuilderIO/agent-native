import { generateKeyPairSync } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import { generateAppKey } from "./client.js";
import { AnVaultConfigError, readAnVaultConfig } from "./config.js";
import { anVaultEnvSuffix } from "./env.js";

const KEY = generateAppKey().privateKeyB64;
const TOKEN = "anv_et_placeholder";

function env(values: Record<string, string>): void {
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
  resetAppConfigForTests();
}

function staticEnv(extra: Record<string, string> = {}): void {
  env({
    AGENT_NATIVE_SECRETS_PROVIDER: "an-vault",
    AGENT_NATIVE_APP_ID: "dispatch",
    AGENT_NATIVE_VAULT_WORKSPACE_ID__DISPATCH: "ws_1",
    AGENT_NATIVE_VAULT_APP_ID__DISPATCH: "dispatch",
    AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: KEY,
    ...extra,
  });
}

function branchEnv(extra: Record<string, string> = {}): void {
  env({
    AGENT_NATIVE_SECRETS_PROVIDER: "an-vault",
    AGENT_NATIVE_APP_ID: "dispatch",
    AGENT_NATIVE_VAULT_BRANCH: "austral-highway-3fa9c1d2e4",
    AGENT_NATIVE_VAULT_ENROLL_TOKEN: TOKEN,
    AGENT_NATIVE_VAULT_WORKSPACE_ID: "ws_dev",
    ...extra,
  });
}

function refusal(): string {
  let caught: unknown;
  try {
    readAnVaultConfig();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AnVaultConfigError);
  return (caught as Error).message;
}

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const name of [
    "AGENT_NATIVE_SECRETS_PROVIDER",
    "AGENT_NATIVE_APP_ID",
    "APP_ID",
    "AGENT_APP",
    "AGENT_NATIVE_WORKSPACE_APP_ID",
    "VITE_AGENT_NATIVE_WORKSPACE_APP_ID",
    "AGENT_NATIVE_VAULT_URL",
    "AGENT_NATIVE_VAULT_BRANCH",
    "AGENT_NATIVE_VAULT_ENROLL_TOKEN",
    "AGENT_NATIVE_VAULT_WORKSPACE_ID",
    "AGENT_NATIVE_VAULT_APP_ID",
    "AGENT_NATIVE_VAULT_APP_KEY",
    "AGENT_NATIVE_VAULT_ENROLLMENT_CODE",
  ])
    vi.stubEnv(name, "");
  resetAppConfigForTests();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

describe("anVaultEnvSuffix", () => {
  it("upper-cases the app id and maps other characters to _", () => {
    expect(anVaultEnvSuffix("dispatch")).toBe("__DISPATCH");
    expect(anVaultEnvSuffix("my-app.v2")).toBe("__MY_APP_V2");
  });
});

describe("readAnVaultConfig", () => {
  it("is the built-in provider by default, whatever vault vars are set", () => {
    env({ AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: "garbage" });
    expect(readAnVaultConfig()).toEqual({ provider: "built-in" });
  });

  it("refuses an unknown provider instead of falling back", () => {
    env({ AGENT_NATIVE_SECRETS_PROVIDER: "hashicorp" });
    expect(() => readAnVaultConfig()).toThrow();
  });

  it("reads a deployed app's credential from vars suffixed with its id", () => {
    staticEnv({ AGENT_NATIVE_VAULT_ENROLLMENT_CODE__DISPATCH: "anv_ec_1" });
    expect(readAnVaultConfig()).toEqual({
      provider: "an-vault",
      url: "https://vault.agent-native.com",
      frameworkAppId: "dispatch",
      flow: {
        kind: "static",
        workspaceId: "ws_1",
        appId: "dispatch",
        privateKeyB64: KEY,
        enrollmentCode: "anv_ec_1",
      },
    });
  });

  it("uses the workspace deploy's app id for the suffix", () => {
    staticEnv({
      AGENT_NATIVE_APP_ID: "dispatch-site",
      AGENT_NATIVE_WORKSPACE_APP_ID: "dispatch",
    });
    const config = readAnVaultConfig();
    expect(config.provider === "an-vault" && config.frameworkAppId).toBe(
      "dispatch",
    );
  });

  it("needs no enrollment code once enrolled", () => {
    staticEnv();
    const config = readAnVaultConfig();
    expect(
      config.provider === "an-vault" &&
        config.flow.kind === "static" &&
        config.flow.enrollmentCode,
    ).toBeUndefined();
  });

  it("refuses unsuffixed static vars: one env may serve many apps", () => {
    env({
      AGENT_NATIVE_SECRETS_PROVIDER: "an-vault",
      AGENT_NATIVE_APP_ID: "dispatch",
      AGENT_NATIVE_VAULT_WORKSPACE_ID: "ws_1",
      AGENT_NATIVE_VAULT_APP_ID: "dispatch",
      AGENT_NATIVE_VAULT_APP_KEY: KEY,
    });
    expect(refusal()).toContain(
      "AGENT_NATIVE_VAULT_WORKSPACE_ID__DISPATCH, AGENT_NATIVE_VAULT_APP_ID__DISPATCH, AGENT_NATIVE_VAULT_APP_KEY__DISPATCH are not set",
    );
  });

  it("names the one static var that is missing", () => {
    staticEnv({ AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: "" });
    expect(refusal()).toContain(
      "AGENT_NATIVE_VAULT_APP_KEY__DISPATCH is not set",
    );
  });

  it("refuses a key that isn't an Ed25519 private key", () => {
    const p256 = generateKeyPairSync("ec", { namedCurve: "P-256" })
      .privateKey.export({ format: "der", type: "pkcs8" })
      .toString("base64");
    staticEnv({ AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: p256 });
    expect(refusal()).toContain("isn't an Ed25519 private key");
    staticEnv({ AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: "not-a-key" });
    expect(refusal()).toContain("isn't an Ed25519 private key");
  });

  it("refuses ids the vault wouldn't accept", () => {
    staticEnv({ AGENT_NATIVE_VAULT_APP_ID__DISPATCH: "dispatch/prod" });
    expect(refusal()).toContain("AGENT_NATIVE_VAULT_APP_ID__DISPATCH");
    staticEnv({ AGENT_NATIVE_VAULT_WORKSPACE_ID__DISPATCH: "ws 1" });
    expect(refusal()).toContain("AGENT_NATIVE_VAULT_WORKSPACE_ID__DISPATCH");
  });

  it("refuses with no app id to suffix or key tokens by", () => {
    staticEnv({ AGENT_NATIVE_APP_ID: "" });
    expect(refusal()).toContain("needs this app's id");
  });

  it("takes an https origin, or http on localhost", () => {
    staticEnv({ AGENT_NATIVE_VAULT_URL: "https://vault.example.test/" });
    expect(readAnVaultConfig()).toMatchObject({
      url: "https://vault.example.test",
    });
    staticEnv({ AGENT_NATIVE_VAULT_URL: "http://localhost:8787" });
    expect(readAnVaultConfig()).toMatchObject({
      url: "http://localhost:8787",
    });
  });

  it("refuses plain http elsewhere, a path, or a non-URL", () => {
    for (const url of [
      "http://vault.example.test",
      "https://vault.example.test/v1",
      "vault.example.test",
    ]) {
      staticEnv({ AGENT_NATIVE_VAULT_URL: url });
      expect(refusal()).toContain("AGENT_NATIVE_VAULT_URL");
    }
  });

  describe("branch flow", () => {
    it("builds <app>--<branch> from the branch as given", () => {
      branchEnv();
      expect(readAnVaultConfig()).toEqual({
        provider: "an-vault",
        url: "https://vault.agent-native.com",
        frameworkAppId: "dispatch",
        flow: {
          kind: "branch",
          workspaceId: "ws_dev",
          appId: "dispatch--austral-highway-3fa9c1d2e4",
          branch: "austral-highway-3fa9c1d2e4",
          enrollToken: TOKEN,
        },
      });
    });

    it("needs the enroll-only token and the dev workspace id", () => {
      branchEnv({ AGENT_NATIVE_VAULT_ENROLL_TOKEN: "" });
      expect(refusal()).toContain("AGENT_NATIVE_VAULT_ENROLL_TOKEN is not");
      branchEnv({
        AGENT_NATIVE_VAULT_ENROLL_TOKEN: "",
        AGENT_NATIVE_VAULT_WORKSPACE_ID: "",
      });
      expect(refusal()).toContain(
        "AGENT_NATIVE_VAULT_ENROLL_TOKEN and AGENT_NATIVE_VAULT_WORKSPACE_ID are not",
      );
    });

    it("refuses a token that isn't enroll-only", () => {
      branchEnv({ AGENT_NATIVE_VAULT_ENROLL_TOKEN: "anv_pt_platform" });
      expect(refusal()).toContain("isn't an AN Vault enroll-only token");
    });

    it("refuses a branch outside the id pattern rather than mapping it", () => {
      for (const branch of ["feature/x", "a--b", "-x", "x y"]) {
        branchEnv({ AGENT_NATIVE_VAULT_BRANCH: branch });
        expect(refusal()).toContain("AGENT_NATIVE_VAULT_BRANCH");
      }
    });

    it("refuses an app id that can't be the base of a branch app id", () => {
      branchEnv({ AGENT_NATIVE_APP_ID: "dispatch--old" });
      expect(refusal()).toContain("can't start a branch app id");
    });

    it("refuses an id over 128 characters", () => {
      branchEnv({ AGENT_NATIVE_VAULT_BRANCH: `b${"x".repeat(120)}` });
      expect(refusal()).toContain("longer than 128");
    });

    it("refuses static credentials alongside the branch", () => {
      branchEnv({ AGENT_NATIVE_VAULT_APP_KEY__DISPATCH: KEY });
      expect(refusal()).toContain("Remove one of the two");
    });
  });
});
