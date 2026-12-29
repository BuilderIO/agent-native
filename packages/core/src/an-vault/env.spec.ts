import { describe, expect, it } from "vitest";

import { anVaultEnvSuffix, anVaultStaticEnvNames } from "./env.js";

describe("anVaultEnvSuffix", () => {
  it("upper-cases the app id and maps other characters to _", () => {
    expect(anVaultEnvSuffix("dispatch")).toBe("__DISPATCH");
    expect(anVaultEnvSuffix("my-app.v2")).toBe("__MY_APP_V2");
  });
});

describe("anVaultStaticEnvNames", () => {
  it("suffixes each credential var with the app's id", () => {
    expect(anVaultStaticEnvNames("my-app")).toEqual({
      workspaceId: "AGENT_NATIVE_VAULT_WORKSPACE_ID__MY_APP",
      appId: "AGENT_NATIVE_VAULT_APP_ID__MY_APP",
      appKey: "AGENT_NATIVE_VAULT_APP_KEY__MY_APP",
      enrollmentCode: "AGENT_NATIVE_VAULT_ENROLLMENT_CODE__MY_APP",
    });
  });
});
