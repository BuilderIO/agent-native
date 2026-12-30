import { H3Event } from "h3";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import {
  bindVerificationGrant,
  finishVerification,
  verificationAccessToken,
  verificationConfig,
} from "./google-verification.js";
import { runWithRequestContext } from "./request-context.js";
import { createRequestMemo } from "./request-memo.js";

const origin = "https://example.test";
const email = "review@example.test";
const session = { email, emailVerified: true, token: "synthetic-login" };
const event = (cookie = "") =>
  new H3Event(new Request(origin, { headers: { cookie } }));
const read = (account = email) =>
  verificationAccessToken("gmail", email, email, account);

describe("isolated Google verification", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_VERIFICATION_ORIGIN", origin);
    vi.stubEnv("GOOGLE_VERIFICATION_CLIENT_ID", "test-client");
    vi.stubEnv("GOOGLE_VERIFICATION_CLIENT_SECRET", "test-client-secret");
    vi.stubEnv("GOOGLE_VERIFICATION_EMAIL", email);
    vi.stubEnv("GOOGLE_VERIFICATION_MODE", "workspace");
    vi.stubEnv("WORKSPACE_SECRETS_ENCRYPTION_KEY", "test-only-key");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
  it("requires a complete configuration, verified login and exact host", () => {
    expect(verificationConfig(null, origin)).toBeNull();
    expect(
      verificationConfig({ ...session, emailVerified: false }, origin),
    ).toBeNull();
    expect(
      verificationConfig({ ...session, email: "other@example.test" }, origin),
    ).toBeNull();
    expect(verificationConfig(session, origin + ".other.test")).toBeNull();
    expect(
      verificationConfig({ ...session, token: "next-login" }, origin)?.binding,
    ).not.toBe(verificationConfig(session, origin)?.binding);
    vi.stubEnv("GOOGLE_VERIFICATION_CLIENT_SECRET", "");
    expect(verificationConfig(session, origin)).toBeNull();
  });
  it("identity-only clients never retain a grant", () => {
    vi.stubEnv("GOOGLE_VERIFICATION_MODE", "identity");
    const config = verificationConfig(session, origin);
    if (!config) throw new Error("Expected verification config");
    expect(config.scopes).toEqual(["openid", "email", "profile"]);
    const e = event();
    expect(
      finishVerification(e, config, {
        scope:
          "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
        access_token: "test",
        expires_in: 3600,
      })?.status,
    ).toBe(303);
    expect(e.res.headers.has("set-cookie")).toBe(false);
  });
  it("binds the complete grant to one browser request and account until expiry", async () => {
    vi.useFakeTimers();
    const config = verificationConfig(session, origin);
    if (!config) throw new Error("Expected verification config");
    expect(config.scopes).toHaveLength(11);
    const e = event();
    const tokens = {
      access_token: "test-access",
      expires_in: 3600,
      scope: "openid",
    };
    expect(finishVerification(e, config, tokens)).toBeNull();
    expect(e.res.headers.has("set-cookie")).toBe(false);
    finishVerification(e, config, {
      ...tokens,
      scope: config.scopes.join(" "),
    });
    const header = e.res.headers.get("set-cookie");
    if (!header) throw new Error("Missing grant cookie");
    expect(header).not.toContain(tokens.access_token);
    for (const part of ["Secure", "HttpOnly", "Max-Age=1800", "SameSite=Lax"])
      expect(header).toContain(part);
    const request = event(header.split(";")[0]);
    await runWithRequestContext(
      { requestMemo: createRequestMemo() },
      async () => {
        bindVerificationGrant(
          request,
          { ...session, token: "different" },
          origin,
        );
        expect(read()).toBeUndefined();
        bindVerificationGrant(request, session, origin);
        expect(read()).toBe(tokens.access_token);
        expect(read("other@example.test")).toBeUndefined();
        expect(
          verificationAccessToken("google_calendar", email, email, email),
        ).toBe(tokens.access_token);
        expect(
          verificationAccessToken("google_sheets", email, email, email),
        ).toBeUndefined();
        expect(
          verificationAccessToken("gmail", "other@example.test", email, email),
        ).toBeUndefined();
        expect(() =>
          verificationAccessToken("gmail", email, email, email, ["drive"]),
        ).toThrow();
        await runWithRequestContext({ requestMemo: createRequestMemo() }, () =>
          expect(read()).toBeUndefined(),
        );
        vi.advanceTimersByTime(1800001);
        expect(read()).toBeUndefined();
      },
    );
  });
});
