import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isDeployPreview,
  isExplicitLocalDeployEnvironment,
  resolveDeployEnvironment,
  resolveServerRelease,
} from "./deploy-environment.js";

describe("isDeployPreview", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("prefers the baked context and falls back to the platform context", () => {
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "production");
    expect(isDeployPreview()).toBe(false);

    vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "");
    expect(isDeployPreview()).toBe(true);

    vi.stubEnv("CONTEXT", "production");
    vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "deploy-preview");
    expect(isDeployPreview()).toBe(true);
  });
});

describe("resolveDeployEnvironment", () => {
  it("distinguishes an explicit local classification from fallback metadata", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SENTRY_ENVIRONMENT", "development");
    expect(resolveDeployEnvironment()).toBe("local");
    expect(isExplicitLocalDeployEnvironment()).toBe(false);

    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", " LOCAL ");
    expect(isExplicitLocalDeployEnvironment()).toBe(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("normalizes an explicit deployment environment", () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", " BETA ");

    expect(resolveDeployEnvironment()).toBe("beta");
  });

  it("rejects unsupported explicit deployment environments", () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "staging");

    expect(() => resolveDeployEnvironment()).toThrow(
      'AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT must be "local", "beta", "production", or "preview"',
    );
  });

  it.each(["deploy-preview", "branch-deploy"])(
    "uses Netlify CONTEXT for a %s feature deployment",
    (context) => {
      vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "");
      vi.stubEnv("SENTRY_ENVIRONMENT", "production");
      vi.stubEnv("CONTEXT", context);
      vi.stubEnv("NETLIFY_CONTEXT", "production");
      vi.stubEnv("BRANCH", "feature/auth");
      vi.stubEnv("VERCEL_ENV", "");
      vi.stubEnv("NODE_ENV", "production");

      expect(resolveDeployEnvironment()).toBe("preview");
    },
  );

  it("does not treat an arbitrary Sentry environment as a deployment lane", () => {
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "");
    vi.stubEnv("SENTRY_ENVIRONMENT", "staging");
    vi.stubEnv("CONTEXT", "");
    vi.stubEnv("NETLIFY_CONTEXT", "");
    vi.stubEnv("BRANCH", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "production");

    expect(resolveDeployEnvironment()).toBe("production");
  });
});

describe("resolveServerRelease", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses an explicit release verbatim", () => {
    vi.stubEnv("AGENT_NATIVE_RELEASE", "2026.10.1-rc2");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", "deploy-123");

    expect(resolveServerRelease()).toBe("2026.10.1-rc2");
  });

  it("names the release after the deploy's baked build id", () => {
    vi.stubEnv("AGENT_NATIVE_RELEASE", "");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", "6513a1f7c2d94b0e8a3f1c20");

    expect(resolveServerRelease()).toBe(
      "agent-native-server@6513a1f7c2d94b0e8a3f1c20",
    );
  });

  it("does not mistake the baked 'development' build id for a release", () => {
    vi.stubEnv("AGENT_NATIVE_RELEASE", "");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", "development");

    expect(resolveServerRelease()).not.toBe("agent-native-server@development");
  });
});
