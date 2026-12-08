import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import {
  resolveEmailPasswordAuthPolicy,
  shouldSkipEmailVerification,
} from "./email-password-auth-policy.js";

vi.setConfig({ testTimeout: 15_000 });

const READY_EMAIL_READINESS = { status: "ready", provider: "resend" } as const;
const MISSING_EMAIL_READINESS = {
  status: "not-configured",
  provider: "dev",
} as const;
const MISCONFIGURED_EMAIL_READINESS = {
  status: "misconfigured",
  provider: "sendgrid",
} as const;
const UNAVAILABLE_EMAIL_READINESS = {
  status: "unavailable",
  provider: "unknown",
} as const;

afterEach(() => {
  resetAppConfigForTests();
  vi.unstubAllEnvs();
});

describe("shouldSkipEmailVerification", () => {
  it("is enabled by default in development and test", () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(shouldSkipEmailVerification()).toBe(true);

    vi.stubEnv("NODE_ENV", "test");
    expect(shouldSkipEmailVerification()).toBe(true);
  });

  it("is disabled by default in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(shouldSkipEmailVerification()).toBe(false);
  });

  it("does not control hosted deploy-preview signup policy", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "deploy-preview");
    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "1");

    expect(shouldSkipEmailVerification()).toBe(true);
    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: true,
      disableSignUp: false,
    });
    expect(resolveEmailPasswordAuthPolicy(MISSING_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("requires verification in hosted production despite the skip flag", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "1");

    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: true,
      disableSignUp: false,
    });
    expect(resolveEmailPasswordAuthPolicy(MISSING_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("is enabled by AUTH_SKIP_EMAIL_VERIFICATION=1", () => {
    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "1");

    expect(shouldSkipEmailVerification()).toBe(true);
  });

  it("treats blank, false, and 0 as disabled", () => {
    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "");
    expect(shouldSkipEmailVerification()).toBe(false);

    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "false");
    expect(shouldSkipEmailVerification()).toBe(false);

    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "0");
    expect(shouldSkipEmailVerification()).toBe(false);
  });
});

describe("auth.requireEmailVerification", () => {
  it("turns verification off in hosted production when declared false", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "0");

    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("also lifts the hosted no-email signup lock, since it is the same decision", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "0");

    expect(resolveEmailPasswordAuthPolicy(MISSING_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("outranks AUTH_SKIP_EMAIL_VERIFICATION in local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AUTH_SKIP_EMAIL_VERIFICATION", "1");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "1");

    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: true,
      disableSignUp: false,
    });
  });

  it("refuses signup when it requires a verification no provider can deliver", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "1");

    expect(resolveEmailPasswordAuthPolicy(MISSING_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: true,
    });
  });

  it("is settable from defineAppConfig, which beats the env alias", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "1");
    defineAppConfig({ auth: { requireEmailVerification: false } });

    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("keeps password signup available when no provider is configured", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(resolveEmailPasswordAuthPolicy(READY_EMAIL_READINESS)).toEqual({
      requireEmailVerification: true,
      disableSignUp: false,
    });
    expect(resolveEmailPasswordAuthPolicy(MISSING_EMAIL_READINESS)).toEqual({
      requireEmailVerification: false,
      disableSignUp: false,
    });
  });

  it("fails closed for misconfigured or unavailable email transport", () => {
    vi.stubEnv("NODE_ENV", "production");

    for (const emailReadiness of [
      MISCONFIGURED_EMAIL_READINESS,
      UNAVAILABLE_EMAIL_READINESS,
    ]) {
      expect(resolveEmailPasswordAuthPolicy(emailReadiness)).toEqual({
        requireEmailVerification: false,
        disableSignUp: true,
      });
    }
  });

  it("keeps the signup lock when an explicit opt-out meets an unreadable transport", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_REQUIRE_EMAIL_VERIFICATION", "0");

    expect(
      resolveEmailPasswordAuthPolicy(MISCONFIGURED_EMAIL_READINESS),
    ).toEqual({
      requireEmailVerification: false,
      disableSignUp: true,
    });
  });
});
