import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { scopeAppStateSessionId } from "../application-state/session-id.js";

const getSessionMock = vi.hoisted(() => vi.fn());
const appStateGetMock = vi.hoisted(() => vi.fn());
const appStatePutMock = vi.hoisted(() => vi.fn());
const getOrgContextMock = vi.hoisted(() => vi.fn());
const updateUserOnboardingRoleMock = vi.hoisted(() => vi.fn());
const getUserProfileMock = vi.hoisted(() => vi.fn());
const trackMock = vi.hoisted(() => vi.fn());

vi.mock("../deploy/route-discovery.js", () => ({
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

vi.mock("../server/auth.js", () => ({
  cookieDomainAttrs: () => {
    const domain = process.env.COOKIE_DOMAIN;
    return domain ? { domain } : {};
  },
  isHttpsRequest: () => true,
  sharedFirstPartyCookieDomainAttrs: () => {
    const domain = process.env.COOKIE_DOMAIN;
    return domain ? { domain } : {};
  },
  crossSiteCookieAttrs: () => ({
    sameSite: "none",
    secure: true,
    partitioned: true,
  }),
  getSession: (...args: any[]) => getSessionMock(...args),
}));

vi.mock("../application-state/store.js", () => ({
  appStateGet: (...args: any[]) => appStateGetMock(...args),
  appStatePut: (...args: any[]) => appStatePutMock(...args),
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: (...args: any[]) => getOrgContextMock(...args),
  getOrgScopeResolutionError: () => undefined,
  hasForbiddenOrgScope: () => false,
  hasOrgScopeResolutionUnavailable: () => false,
}));

vi.mock("../user-profile/store.js", () => ({
  getUserProfile: (...args: any[]) => getUserProfileMock(...args),
  updateUserOnboardingRole: (...args: any[]) =>
    updateUserOnboardingRoleMock(...args),
}));

vi.mock("../tracking/index.js", () => ({
  classifyTrackingFailure: () => "error",
  track: (...args: any[]) => trackMock(...args),
}));

import { CredentialStoreUnavailableError } from "../server/credential-provider.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import {
  FIRST_RUN_ONBOARDING_COMPLETED_KEY,
  FIRST_RUN_ONBOARDING_COOKIE,
  FIRST_RUN_ONBOARDING_ELIGIBLE_KEY,
} from "../shared/first-run-onboarding.js";
import { createOnboardingPlugin } from "./plugin.js";
import {
  __resetOnboardingRegistry,
  registerOnboardingStep,
} from "./registry.js";
import {
  SHARED_ONBOARDING_COOKIE,
  decodeSharedOnboardingCookie,
  encodeSharedOnboardingCookie,
  hashOnboardingEmail,
} from "./shared-cookie.js";

function createNitroApp() {
  return { h3: { "~middleware": [] as any[] } };
}

async function dispatch(
  nitroApp: any,
  pathname: string,
  method = "GET",
  headers: HeadersInit = {},
  requestBody?: unknown,
) {
  const url = `https://app.test${pathname}`;
  const event = {
    method,
    url: new URL(url),
    path: pathname,
    context: {},
    req: new Request(url, {
      method,
      headers,
      body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
    }),
    res: {
      status: 200,
      headers: new Headers(),
    },
    node: {
      req: {
        method,
        url: pathname,
        headers: {
          host: "app.test",
          "x-forwarded-proto": "https",
        },
      },
      res: {
        statusCode: 200,
        setHeader() {},
      },
    },
  };
  let index = 0;
  const next = async (): Promise<unknown> => {
    const middleware = nitroApp.h3["~middleware"][index++];
    if (!middleware) return { fellThrough: true };
    return middleware(event, next);
  };
  const responseBody = await next();
  return {
    body: responseBody,
    status: event.res.status,
    headers: event.res.headers,
  };
}

function registerRequestContextProbeStep() {
  registerOnboardingStep({
    id: "llm",
    order: 10,
    required: true,
    title: "Connect an AI engine",
    description: "Request-scoped credentials should be visible here.",
    methods: [],
    isComplete: () =>
      getRequestUserEmail() === "alice@example.com" &&
      getRequestOrgId() === "org-1",
  });
}

describe("onboarding plugin routes", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    __resetOnboardingRegistry();
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "org-1",
    });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "org-1",
      orgName: "Alice's workspace",
      role: "owner",
    });
    appStateGetMock.mockResolvedValue(null);
    appStatePutMock.mockResolvedValue(undefined);
    updateUserOnboardingRoleMock.mockResolvedValue("developer");
    getUserProfileMock.mockResolvedValue({
      email: "alice@example.com",
      name: "Alice",
      onboardingRole: null,
    });
    trackMock.mockReset();
  });

  it("runs step completion resolvers inside the authenticated request context", async () => {
    registerRequestContextProbeStep();
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(nitroApp, "/_agent-native/onboarding/steps");

    expect(result.status).toBe(200);
    expect(result.body).toEqual([
      expect.objectContaining({
        id: "llm",
        complete: true,
      }),
    ]);
  });

  describe("named checklists", () => {
    function registerBothChecklists() {
      registerOnboardingStep({
        id: "llm",
        order: 10,
        title: "Connect a model",
        description: "Needs an API key.",
        methods: [],
        isComplete: () => false,
      });
      registerOnboardingStep({
        id: "create-design",
        order: 20,
        title: "Create your first design",
        description: "Start a design.",
        checklist: "getting-started",
        href: "/home",
        methods: [],
        isComplete: () => true,
      });
    }

    it("keeps progress steps out of the setup checklist and the reverse", async () => {
      registerBothChecklists();
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

      const setup = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/summary",
      );
      const progress = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/summary?checklist=getting-started",
      );

      expect((setup.body as any).steps.map((step: any) => step.id)).toEqual([
        "llm",
      ]);
      expect(progress.body).toEqual(
        expect.objectContaining({
          steps: [
            expect.objectContaining({
              id: "create-design",
              complete: true,
              href: "/home",
            }),
          ],
        }),
      );
    });

    it("stores dismissal per checklist and leaves the setup key alone", async () => {
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

      await dispatch(
        nitroApp,
        "/_agent-native/onboarding/dismiss?checklist=getting-started",
        "POST",
      );
      await dispatch(nitroApp, "/_agent-native/onboarding/dismiss", "POST");

      expect(appStatePutMock.mock.calls.map((call) => call[1])).toEqual([
        "onboarding:dismissed:getting-started",
        "onboarding:dismissed",
      ]);
    });

    it("reads dismissal for the requested checklist", async () => {
      appStateGetMock.mockImplementation(async (_sessionId, key) =>
        key === "onboarding:dismissed:getting-started"
          ? { dismissed: true }
          : null,
      );
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

      const progress = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/summary?checklist=getting-started",
      );
      const setup = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/summary",
      );

      expect((progress.body as any).dismissed).toBe(true);
      expect((setup.body as any).dismissed).toBe(false);
    });

    it("reports a progress checklist as complete only when every step is", async () => {
      registerOnboardingStep({
        id: "create-design",
        order: 10,
        title: "Create your first design",
        description: "Start a design.",
        checklist: "getting-started",
        methods: [],
        isComplete: () => true,
      });
      registerOnboardingStep({
        id: "share",
        order: 20,
        title: "Share for feedback",
        description: "Share a design.",
        checklist: "getting-started",
        methods: [],
        isComplete: () => false,
      });
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

      const progress = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/dismissed?checklist=getting-started",
      );

      expect((progress.body as any).allComplete).toBe(false);
    });

    it("rejects a malformed checklist name", async () => {
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

      const result = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/dismiss?checklist=Bad%20Name",
        "POST",
      );

      expect(result.status).toBe(400);
      expect(appStatePutMock).not.toHaveBeenCalled();
    });
  });

  it("omits unavailable steps without running their completion resolver", async () => {
    const isComplete = vi.fn(() => true);
    registerOnboardingStep({
      id: "google",
      order: 10,
      title: "Connect Google",
      description: "Requires managed Google OAuth.",
      methods: [],
      isAvailable: () => false,
      isComplete,
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(nitroApp, "/_agent-native/onboarding/steps");

    expect(result.status).toBe(200);
    expect(result.body).toEqual([]);
    expect(isComplete).not.toHaveBeenCalled();
  });

  it("propagates availability failures so callers can retry", async () => {
    registerOnboardingStep({
      id: "google",
      order: 10,
      title: "Connect Google",
      description: "Requires managed Google OAuth.",
      methods: [],
      isAvailable: () => {
        throw new Error("credential store unavailable");
      },
      isComplete: () => false,
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(nitroApp, "/_agent-native/onboarding/steps");

    expect(result.status).toBe(500);
    expect(result.body).toEqual({ error: "Internal server error" });
  });

  it("propagates completion failures so callers can retry", async () => {
    registerOnboardingStep({
      id: "storage",
      order: 10,
      title: "Connect storage",
      description: "Requires configured file storage.",
      methods: [],
      isComplete: () => {
        throw new Error("storage status unavailable");
      },
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(nitroApp, "/_agent-native/onboarding/steps");

    expect(result.status).toBe(500);
    expect(result.body).toEqual({ error: "Internal server error" });
  });

  it("propagates manual override lookup failures so callers can retry", async () => {
    registerOnboardingStep({
      id: "storage",
      order: 10,
      title: "Connect storage",
      description: "Requires configured file storage.",
      methods: [],
      isComplete: () => false,
    });
    appStateGetMock.mockImplementation(async (_sessionId, key) => {
      if (key === "onboarding:override:storage") {
        throw new Error("app state unavailable");
      }
      return null;
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const steps = await dispatch(nitroApp, "/_agent-native/onboarding/steps");
    const dismissed = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/dismissed",
    );

    expect(steps.status).toBe(500);
    expect(steps.body).toEqual({ error: "Internal server error" });
    expect(dismissed.status).toBe(500);
    expect(dismissed.body).toEqual({ error: "Internal server error" });
  });

  it("does not turn completion failures into incomplete dismissed status", async () => {
    registerOnboardingStep({
      id: "storage",
      order: 10,
      title: "Connect storage",
      description: "Requires configured file storage.",
      methods: [],
      isComplete: () => {
        throw new Error("storage status unavailable");
      },
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/dismissed",
    );

    expect(result.status).toBe(500);
    expect(result.body).toEqual({ error: "Internal server error" });
  });

  it("uses the same request context when reporting dismissed/allComplete state", async () => {
    registerRequestContextProbeStep();
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === "onboarding:dismissed" ? { dismissed: true } : null,
    );
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/dismissed",
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      dismissed: true,
      allComplete: true,
    });
    expect(appStateGetMock).toHaveBeenCalledWith(
      scopeAppStateSessionId("alice@example.com", "org-1"),
      "onboarding:dismissed",
    );
  });

  it("propagates availability failures from the dismissed state route", async () => {
    registerOnboardingStep({
      id: "google",
      order: 10,
      title: "Connect Google",
      description: "Requires managed Google OAuth.",
      methods: [],
      isAvailable: () => {
        throw new CredentialStoreUnavailableError();
      },
      isComplete: () => false,
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/dismissed",
    );

    expect(result.status).toBe(503);
    expect(result.headers.get("retry-after")).toBe("5");
    expect(result.body).toEqual({
      error: new CredentialStoreUnavailableError().message,
      code: "credential_store_unavailable",
    });
  });

  it("composes steps, dismissed state, and profile in one summary read", async () => {
    registerRequestContextProbeStep();
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === "onboarding:dismissed" ? { dismissed: true } : null,
    );
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/summary",
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      steps: [expect.objectContaining({ id: "llm", complete: true })],
      dismissed: true,
      profile: expect.objectContaining({ appId: expect.any(String) }),
    });
    expect(appStateGetMock).toHaveBeenCalledWith(
      scopeAppStateSessionId("alice@example.com", "org-1"),
      "onboarding:dismissed",
    );
  });

  it("propagates dismissed-state read failures so callers can retry", async () => {
    registerRequestContextProbeStep();
    appStateGetMock.mockImplementation(async (_sessionId, key) => {
      if (key === "onboarding:dismissed") {
        throw new Error("connection timed out");
      }
      return null;
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const dismissed = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/dismissed",
    );
    const summary = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/summary",
    );

    expect(dismissed.status).toBe(500);
    expect(dismissed.body).toEqual({ error: "Internal server error" });
    expect(summary.status).toBe(500);
    expect(summary.body).toEqual({ error: "Internal server error" });
  });

  it("still fails the summary when the credential store is unavailable", async () => {
    registerRequestContextProbeStep();
    appStateGetMock.mockRejectedValue(new CredentialStoreUnavailableError());
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/summary",
    );

    expect(result.status).toBe(503);
    expect(result.headers.get("retry-after")).toBe("5");
    expect(result.body).toEqual({
      error: new CredentialStoreUnavailableError().message,
      code: "credential_store_unavailable",
    });
  });

  it("keeps first-run onboarding tied to the signup cookie and completion state", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );

    const pending = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      { cookie: `${FIRST_RUN_ONBOARDING_COOKIE}=1` },
    );
    expect(pending.body).toEqual({ firstRun: true });

    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_COMPLETED_KEY ? { completed: true } : null,
    );
    const completed = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      { cookie: `${FIRST_RUN_ONBOARDING_COOKIE}=1` },
    );
    expect(completed.body).toEqual({ firstRun: false });

    appStateGetMock.mockResolvedValue(null);
    const finish = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      {
        cookie: `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
        "content-type": "application/json",
      },
    );
    expect(finish.body).toEqual({ ok: true });
    expect(appStatePutMock).toHaveBeenCalledWith(
      scopeAppStateSessionId("alice@example.com", "org-1"),
      FIRST_RUN_ONBOARDING_COMPLETED_KEY,
      { completed: true, at: expect.any(String) },
      { requestSource: "agent" },
    );
    expect(finish.headers.get("set-cookie")).toContain(
      `${FIRST_RUN_ONBOARDING_COOKIE}=`,
    );
    expect(finish.headers.get("set-cookie")).toContain("Domain=.example.com");
    expect(finish.headers.get("set-cookie")).toContain("SameSite=None");
    expect(finish.headers.get("set-cookie")).toContain("Secure");
    expect(finish.headers.get("set-cookie")).toContain("Partitioned");
  });

  it("sets an unpartitioned shared completion cookie when enabled", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    getUserProfileMock.mockResolvedValue({
      email: "alice@example.com",
      name: "Alice",
      onboardingRole: "design",
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
    );

    expect(result.body).toEqual({ ok: true });
    const setCookie = result.headers.get("set-cookie") ?? "";
    const sharedCookie = setCookie
      .split(", ")
      .find((cookie) => cookie.startsWith(`${SHARED_ONBOARDING_COOKIE}=`));
    const value = sharedCookie?.split(";")[0]?.split("=")[1];
    expect(decodeSharedOnboardingCookie(value)).toEqual({
      role: "design",
      emailHash: hashOnboardingEmail("alice@example.com"),
    });
    expect(sharedCookie).toContain("Domain=.example.com");
    expect(sharedCookie).toContain("SameSite=Lax");
    expect(sharedCookie).toContain("HttpOnly");
    expect(sharedCookie).toContain("Secure");
    expect(sharedCookie).not.toContain("Partitioned");
  });

  it("tracks an adopted custom role as other with scrubbed text", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );

    await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "Teacher, call 555 123 4567", email: "alice@example.com" })}`,
        ].join("; "),
      },
    );

    expect(trackMock).toHaveBeenCalledWith(
      "onboarding_first_run_adopted",
      {
        flow: "first_run",
        source: "shared_cookie",
        role: "other",
        role_text: "Teacher, call [number]",
      },
      { userId: "alice@example.com" },
    );
  });

  it("adopts a matching shared completion and role once", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "design", email: "alice@example.com" })}`,
        ].join("; "),
      },
    );

    expect(result.body).toEqual({ firstRun: false });
    expect(appStatePutMock).toHaveBeenCalledWith(
      scopeAppStateSessionId("alice@example.com", "org-1"),
      FIRST_RUN_ONBOARDING_COMPLETED_KEY,
      {
        completed: true,
        at: expect.any(String),
        source: "shared-cookie",
      },
      { requestSource: "agent" },
    );
    expect(updateUserOnboardingRoleMock).toHaveBeenCalledWith(
      "alice@example.com",
      "design",
    );
    expect(trackMock).toHaveBeenCalledWith(
      "onboarding_first_run_adopted",
      { flow: "first_run", source: "shared_cookie", role: "design" },
      { userId: "alice@example.com" },
    );
    expect(result.headers.get("set-cookie")).toContain(
      `${FIRST_RUN_ONBOARDING_COOKIE}=`,
    );

    appStatePutMock.mockClear();
    updateUserOnboardingRoleMock.mockClear();
    appStateGetMock.mockResolvedValue({ completed: true });
    const second = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=malformed`,
        ].join("; "),
      },
    );
    expect(second.body).toEqual({ firstRun: false });
    expect(appStatePutMock).not.toHaveBeenCalled();
    expect(updateUserOnboardingRoleMock).not.toHaveBeenCalled();
  });

  it("does not adopt a shared cookie for another email or overwrite a local role", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    getUserProfileMock.mockResolvedValue({
      email: "alice@example.com",
      name: "Alice",
      onboardingRole: "developer",
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "design", email: "other@example.com" })}`,
        ].join("; "),
      },
    );

    expect(result.body).toEqual({ firstRun: true });
    expect(appStatePutMock).not.toHaveBeenCalled();
    expect(updateUserOnboardingRoleMock).not.toHaveBeenCalled();
  });

  it("does not adopt a shared cookie for a member who is not eligible for first run", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "org-existing",
      orgName: "Existing workspace",
      role: "member",
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "design", email: "alice@example.com" })}`,
        ].join("; "),
      },
    );

    expect(result.body).toEqual({ firstRun: false });
    expect(appStatePutMock).not.toHaveBeenCalled();
    expect(updateUserOnboardingRoleMock).not.toHaveBeenCalled();
    expect(trackMock).not.toHaveBeenCalled();
  });

  it("does not mark completion when importing the shared role fails", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    updateUserOnboardingRoleMock.mockRejectedValue(new Error("db down"));
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: [
          `${FIRST_RUN_ONBOARDING_COOKIE}=1`,
          `${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "design", email: "alice@example.com" })}`,
        ].join("; "),
      },
    );

    expect(result.status).toBe(500);
    expect(appStatePutMock).not.toHaveBeenCalled();
  });

  it("still shares completion without a role when the profile read fails", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    getUserProfileMock.mockRejectedValue(new Error("db down"));
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
    );

    expect(result.body).toEqual({ ok: true });
    const sharedCookie = (result.headers.get("set-cookie") ?? "")
      .split(", ")
      .find((cookie) => cookie.startsWith(`${SHARED_ONBOARDING_COOKIE}=`));
    const value = sharedCookie?.split(";")[0]?.split("=")[1];
    expect(decodeSharedOnboardingCookie(value)).toEqual({
      role: null,
      emailHash: hashOnboardingEmail("alice@example.com"),
    });
  });

  it("warns and stays off when enabled without a parent cookie domain", async () => {
    vi.stubEnv("COOKIE_DOMAIN", "");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
    );

    expect(result.body).toEqual({ ok: true });
    expect(result.headers.get("set-cookie") ?? "").not.toContain(
      `${SHARED_ONBOARDING_COOKIE}=`,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("COOKIE_DOMAIN is not set"),
    );
    warn.mockRestore();
  });

  it("does not read or write the shared cookie when disabled", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
    );

    expect(result.body).toEqual({ ok: true });
    expect(result.headers.get("set-cookie")).not.toContain(
      `${SHARED_ONBOARDING_COOKIE}=`,
    );
  });

  it("does not show first-run onboarding to a member of an existing organization", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: "org-existing",
      orgName: "Existing organization",
      role: "member",
    });
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      { cookie: `${FIRST_RUN_ONBOARDING_COOKIE}=1` },
    );

    expect(result.body).toEqual({ firstRun: false });
    expect(getOrgContextMock).toHaveBeenCalledOnce();
    expect(result.headers.get("set-cookie")).toContain(
      `${FIRST_RUN_ONBOARDING_COOKIE}=`,
    );
    expect(result.headers.get("set-cookie")).toContain("Domain=.example.com");
  });

  it("requires an authenticated user to complete first-run onboarding", async () => {
    getSessionMock.mockResolvedValue(null);
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
    );

    expect(result.status).toBe(401);
    expect(result.body).toEqual({ error: "Authentication required" });
    expect(appStatePutMock).not.toHaveBeenCalled();
  });

  it("saves and tracks an authenticated user's onboarding role", async () => {
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      {
        "content-type": "application/json",
        "x-agent-native-session-id": "session-role-save",
      },
      { role: "developer" },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ok: true, role: "developer" });
    expect(updateUserOnboardingRoleMock).toHaveBeenCalledWith(
      "alice@example.com",
      "developer",
    );
    expect(trackMock).toHaveBeenCalledWith(
      "onboarding.role_selected",
      {
        flow: "first_run",
        step_id: "role",
        role: "developer",
        outcome: "success",
      },
      { userId: "alice@example.com", sessionId: "session-role-save" },
    );
  });

  it("omits unsafe browser session ids from role telemetry", async () => {
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      {
        "content-type": "application/json",
        "x-agent-native-session-id": "unsafe session id",
      },
      { role: "developer" },
    );

    expect(result.status).toBe(200);
    expect(trackMock).toHaveBeenCalledWith(
      "onboarding.role_selected",
      expect.objectContaining({ outcome: "success" }),
      { userId: "alice@example.com" },
    );
  });

  it("tracks a bounded category when the role save fails", async () => {
    const failure = new Error("provider details stay out of analytics");
    updateUserOnboardingRoleMock.mockRejectedValueOnce(failure);
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      {
        "content-type": "application/json",
        "x-agent-native-session-id": "session-role-save",
      },
      { role: "developer" },
    );

    expect(result.status).toBe(500);
    expect(result.body).toEqual({ error: "Internal server error" });

    expect(trackMock).toHaveBeenCalledWith(
      "onboarding_role_save_failed",
      {
        flow: "first_run",
        step_id: "role",
        role: "developer",
        failure_type: "error",
      },
      { userId: "alice@example.com", sessionId: "session-role-save" },
    );
  });

  it("saves custom onboarding roles and tracks them as other with scrubbed text", async () => {
    updateUserOnboardingRoleMock.mockResolvedValueOnce("Content strategist");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      {
        "content-type": "application/json",
        "x-agent-native-session-id": "session-custom-role",
      },
      { role: "Content strategist" },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ok: true, role: "Content strategist" });
    expect(updateUserOnboardingRoleMock).toHaveBeenCalledWith(
      "alice@example.com",
      "Content strategist",
    );
    expect(trackMock).toHaveBeenCalledWith(
      "onboarding.role_selected",
      {
        flow: "first_run",
        step_id: "role",
        role: "other",
        role_text: "Content strategist",
        outcome: "success",
      },
      { userId: "alice@example.com", sessionId: "session-custom-role" },
    );
  });

  it("keeps contact details out of the tracked custom role text", async () => {
    const role = "Founder, alice@acme.io, https://acme.io/team @alice_a";
    updateUserOnboardingRoleMock.mockResolvedValueOnce(role);
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      { "content-type": "application/json" },
      { role },
    );

    expect(result.status).toBe(200);
    expect(updateUserOnboardingRoleMock).toHaveBeenCalledWith(
      "alice@example.com",
      role,
    );
    expect(trackMock).toHaveBeenCalledWith(
      "onboarding.role_selected",
      expect.objectContaining({
        role: "other",
        role_text: "Founder, [email], [url] [handle]",
      }),
      { userId: "alice@example.com" },
    );
  });

  it("rejects empty onboarding roles before writing or tracking", async () => {
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);

    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/role",
      "POST",
      { "content-type": "application/json" },
      { role: "" },
    );

    expect(result.status).toBe(400);
    expect(result.body).toEqual({ error: "Invalid onboarding role" });
    expect(updateUserOnboardingRoleMock).not.toHaveBeenCalled();
    expect(trackMock).not.toHaveBeenCalled();
  });
  it("keeps an app-owned questionnaire independent of shared connection completion", async () => {
    vi.stubEnv("COOKIE_DOMAIN", ".example.com");
    vi.stubEnv("ONBOARDING_SHARED_COMPLETION", "1");
    vi.stubEnv("AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING", "app");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockImplementation(async (_sessionId, key) =>
      key === FIRST_RUN_ONBOARDING_ELIGIBLE_KEY ? { orgId: "org-1" } : null,
    );
    const status = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/status",
      "GET",
      {
        cookie: `${FIRST_RUN_ONBOARDING_COOKIE}=1; ${SHARED_ONBOARDING_COOKIE}=${encodeSharedOnboardingCookie({ role: "design", email: "alice@example.com" })}`,
      },
    );
    expect(status.body).toEqual({ firstRun: true });
    expect(updateUserOnboardingRoleMock).not.toHaveBeenCalled();
    expect(appStatePutMock).not.toHaveBeenCalled();
    const completed = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
      { expectedUserEmail: "alice@example.com", expectedOrgId: "org-1" },
    );
    expect(completed.body).toEqual({ ok: true });
    expect(completed.headers.get("set-cookie")).not.toContain(
      `${SHARED_ONBOARDING_COOKIE}=`,
    );
  });
  it.each([
    { expectedUserEmail: "other@example.com", expectedOrgId: "org-1" },
    { expectedUserEmail: "alice@example.com", expectedOrgId: "org-other" },
    {},
  ])(
    "rejects changed app-completion scope before writing: %j",
    async (input) => {
      vi.stubEnv("AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING", "app");
      const nitroApp = createNitroApp();
      await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
      appStateGetMock.mockResolvedValue({ orgId: "org-1" });
      const result = await dispatch(
        nitroApp,
        "/_agent-native/onboarding/first-run/complete",
        "POST",
        { "content-type": "application/json" },
        input,
      );
      expect(result.status).toBe(409);
      expect(appStatePutMock).not.toHaveBeenCalled();
    },
  );
  it("rejects completion after the active workspace leaves the eligible workspace", async () => {
    vi.stubEnv("AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING", "app");
    const nitroApp = createNitroApp();
    await createOnboardingPlugin({ skipDefaultSteps: true })(nitroApp);
    appStateGetMock.mockResolvedValue({ orgId: "org-1" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-other" });
    const result = await dispatch(
      nitroApp,
      "/_agent-native/onboarding/first-run/complete",
      "POST",
      { "content-type": "application/json" },
      { expectedUserEmail: "alice@example.com", expectedOrgId: "org-other" },
    );
    expect(result.status).toBe(409);
    expect(appStatePutMock).not.toHaveBeenCalled();
  });
});
