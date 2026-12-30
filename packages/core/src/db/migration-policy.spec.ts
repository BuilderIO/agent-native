import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import { releaseOwnedSchemaRuntime } from "./migration-policy.js";

const RUNTIME_MARKERS = [
  "NETLIFY",
  "NETLIFY_FUNCTION_NAME",
  "NETLIFY_LOCAL",
  "NETLIFY_DEV",
  "AWS_LAMBDA_FUNCTION_NAME",
  "AWS_LAMBDA_FUNCTION_VERSION",
  "LAMBDA_TASK_ROOT",
  "AWS_EXECUTION_ENV",
  "AWS_SAM_LOCAL",
  "VERCEL",
  "VERCEL_ENV",
  "VERCEL_FUNCTION_ID",
  "VERCEL_REGION",
  "AGENT_NATIVE_BUILD_PRODUCTION_SERVER",
  "AGENT_NATIVE_RELEASE_MIGRATIONS",
  "AGENT_NATIVE_BETA_SCHEMA_OWNER",
];

function stub(env: Record<string, string>): void {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  resetAppConfigForTests();
}

describe("releaseOwnedSchemaRuntime", () => {
  beforeEach(() => {
    for (const key of RUNTIME_MARKERS) vi.stubEnv(key, "");
    vi.stubEnv("NODE_ENV", "production");
    resetAppConfigForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
  });

  it("is null for apps that migrate at boot, on every runtime", () => {
    stub({ NETLIFY_FUNCTION_NAME: "app" });
    expect(releaseOwnedSchemaRuntime()).toBeNull();
    stub({
      NETLIFY_FUNCTION_NAME: "",
      AGENT_NATIVE_BUILD_PRODUCTION_SERVER: "true",
    });
    expect(releaseOwnedSchemaRuntime()).toBeNull();
  });

  it("classifies a hosted function as serverless", () => {
    stub({
      AGENT_NATIVE_RELEASE_MIGRATIONS: "1",
      NETLIFY_FUNCTION_NAME: "app",
    });
    expect(releaseOwnedSchemaRuntime()).toBe("serverless");
  });

  it("prefers serverless when a function bundle also carries the build marker", () => {
    stub({
      AGENT_NATIVE_RELEASE_MIGRATIONS: "1",
      AGENT_NATIVE_BUILD_PRODUCTION_SERVER: "true",
      AWS_LAMBDA_FUNCTION_NAME: "app",
    });
    expect(releaseOwnedSchemaRuntime()).toBe("serverless");
  });

  it("classifies a production Node server build as server", () => {
    stub({
      AGENT_NATIVE_RELEASE_MIGRATIONS: "1",
      AGENT_NATIVE_BUILD_PRODUCTION_SERVER: "true",
    });
    expect(releaseOwnedSchemaRuntime()).toBe("server");
  });

  it("counts a production-owned beta schema as release-owned", () => {
    stub({
      AGENT_NATIVE_BETA_SCHEMA_OWNER: "production",
      AGENT_NATIVE_BUILD_PRODUCTION_SERVER: "true",
    });
    expect(releaseOwnedSchemaRuntime()).toBe("server");
  });

  it("leaves pnpm dev and local emulators of a production build migrating", () => {
    stub({ AGENT_NATIVE_RELEASE_MIGRATIONS: "1" });
    expect(releaseOwnedSchemaRuntime()).toBeNull();
    stub({
      AGENT_NATIVE_BUILD_PRODUCTION_SERVER: "true",
      NETLIFY_LOCAL: "true",
    });
    expect(releaseOwnedSchemaRuntime()).toBeNull();
  });
});
