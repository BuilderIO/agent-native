import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSessionMock = vi.hoisted(() => vi.fn());
const getOrgContextMock = vi.hoisted(() => vi.fn());
const resolveOrgScopeForEmailMock = vi.hoisted(() => vi.fn());
const hasOrgScopeResolutionUnavailableMock = vi.hoisted(() => vi.fn());
const getOrgScopeResolutionErrorMock = vi.hoisted(() => vi.fn());
const hasForbiddenOrgScopeMock = vi.hoisted(() => vi.fn());
const getTurnInitiatorByRunMock = vi.hoisted(() => vi.fn());
const isLoopbackRequestMock = vi.hoisted(() => vi.fn());
const isSameOriginRequestMock = vi.hoisted(() => vi.fn(() => true));
const isDirectLoopbackRequestMock = vi.hoisted(() => vi.fn());
const getForwardedRequestOriginMock = vi.hoisted(() => vi.fn());
const isOrgMemberMock = vi.hoisted(() => vi.fn(async () => true));

vi.mock("./auth.js", () => ({
  getSession: getSessionMock,
}));

vi.mock("./loopback.js", () => ({
  isDirectLoopbackRequest: isDirectLoopbackRequestMock,
  isLoopbackRequest: isLoopbackRequestMock,
  isPublicDevContainer: () => false,
}));

vi.mock("./request-origin.js", () => ({
  getForwardedRequestOrigin: getForwardedRequestOriginMock,
  isSameOriginRequest: isSameOriginRequestMock,
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: getOrgContextMock,
  resolveOrgScopeForEmail: resolveOrgScopeForEmailMock,
  hasOrgScopeResolutionUnavailable: hasOrgScopeResolutionUnavailableMock,
  getOrgScopeResolutionError: getOrgScopeResolutionErrorMock,
  hasForbiddenOrgScope: hasForbiddenOrgScopeMock,
}));

vi.mock("../agent/run-store.js", () => ({
  getTurnInitiatorByRun: getTurnInitiatorByRunMock,
}));

vi.mock("../org/membership.js", () => ({
  isOrgMember: isOrgMemberMock,
}));

import {
  AGENT_CHAT_BROWSER_SESSION_ID_FIELD,
  AGENT_CHAT_REQUEST_CONTEXT_FIELD,
} from "../agent/durable-background.js";
import { signDispatchedTurnInitiator } from "../integrations/internal-token.js";
import { ForbiddenError } from "../sharing/access.js";
import {
  resolveAgentRunOrgId,
  resolveAgentRunOrgScope,
  resolveAgentRunRequestContext,
  resolveAgentRunOwnerContext,
  runWithAgentRunContext,
  seedBackgroundAgentRunOwnerContext,
} from "./agent-run-context.js";
import { markCredentialMembershipUnavailable } from "./credential-membership-unavailable.js";
import {
  getRequestContext,
  markRequestIdentityAuthenticatedAtMs,
  getRequestOrgId,
  getRequestRunContext,
  getRequestTimezone,
  getRequestUserEmail,
  getRequestUserName,
} from "./request-context.js";
import {
  SessionResolutionLookupError,
  SessionResolutionUnavailableError,
} from "./session-resolution-errors.js";
import { markSessionResolutionUnavailable } from "./session-resolution-unavailable.js";

function makeEvent(
  headers: Record<string, string> = {},
  waitUntil?: (promise: Promise<unknown>) => void,
): any {
  return {
    context: {},
    headers: new Headers(headers),
    ...(waitUntil ? { req: { waitUntil } } : {}),
  };
}

describe("server/agent-run-context", () => {
  beforeEach(() => {
    getSessionMock.mockReset();
    getOrgContextMock.mockReset();
    resolveOrgScopeForEmailMock.mockReset();
    hasOrgScopeResolutionUnavailableMock.mockReset();
    getOrgScopeResolutionErrorMock.mockReset();
    hasForbiddenOrgScopeMock.mockReset();
    getTurnInitiatorByRunMock.mockReset();
    isLoopbackRequestMock.mockReset();
    isDirectLoopbackRequestMock.mockReset();
    getForwardedRequestOriginMock.mockReset();
    getSessionMock.mockResolvedValue(null);
    getOrgContextMock.mockResolvedValue({ orgId: null });
    resolveOrgScopeForEmailMock.mockResolvedValue({ status: "personal" });
    hasOrgScopeResolutionUnavailableMock.mockReturnValue(false);
    hasForbiddenOrgScopeMock.mockReturnValue(false);
    getTurnInitiatorByRunMock.mockResolvedValue(null);
    isLoopbackRequestMock.mockReturnValue(false);
    isDirectLoopbackRequestMock.mockReturnValue(false);
    getForwardedRequestOriginMock.mockReturnValue("http://localhost:3000");
  });

  it("resolves and caches a signed-in owner from the session", async () => {
    const event = makeEvent();
    getSessionMock.mockImplementation(async (event) => {
      markRequestIdentityAuthenticatedAtMs(event, "alice@example.com", 1_234);
      return {
        email: "alice@example.com",
        authUserId: "ba-user-1",
        name: "Alice",
        orgId: "org-session",
      };
    });

    const owner = await resolveAgentRunOwnerContext(event);
    const cached = await resolveAgentRunOwnerContext(event);

    expect(owner).toEqual({
      owner: "alice@example.com",
      authUserId: "ba-user-1",
      name: "Alice",
      anonymous: false,
      identityAuthenticatedAtMs: 1_234,
    });
    expect(cached).toBe(owner);
    expect(getSessionMock).toHaveBeenCalledTimes(1);
  });

  it("uses an anonymous owner only when the session is missing", async () => {
    const event = makeEvent();

    await expect(
      resolveAgentRunOwnerContext(event, {
        anonymousOwner: async () => "public-owner",
      }),
    ).resolves.toEqual({
      owner: "public-owner",
      anonymous: true,
    });
  });

  it("throws 401 when neither session nor anonymous owner exists", async () => {
    await expect(
      resolveAgentRunOwnerContext(makeEvent()),
    ).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it("throws a typed retryable 503, not 401 or an anonymous owner, when the session lookup failed", async () => {
    const event = makeEvent();
    markSessionResolutionUnavailable(event, "better-auth", new Error("boom"));

    await expect(
      resolveAgentRunOwnerContext(event, {
        anonymousOwner: () => "anon-visitor",
      }),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "session_unavailable",
    });
  });

  it("uses the session when a fallback lookup recovered from a failed one", async () => {
    getSessionMock.mockResolvedValue({ email: "person@example.test" });
    const event = makeEvent();
    markSessionResolutionUnavailable(event, "better-auth", new Error("boom"));

    await expect(resolveAgentRunOwnerContext(event)).resolves.toMatchObject({
      owner: "person@example.test",
      anonymous: false,
    });
  });

  it("throws a retryable 503, not 401 or an anonymous owner, when the bearer's org membership could not be checked", async () => {
    const event = makeEvent();
    markCredentialMembershipUnavailable(event);

    await expect(
      resolveAgentRunOwnerContext(event, {
        anonymousOwner: () => "anon-visitor",
      }),
    ).rejects.toMatchObject({ statusCode: 503 });
  });

  it("prefers the explicit org resolver over session and implicit org context", async () => {
    const event = makeEvent();
    getSessionMock.mockResolvedValue({ orgId: "org-session" });
    getOrgContextMock.mockResolvedValue({ orgId: "org-implicit" });

    const orgId = await resolveAgentRunOrgId({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
      resolveOrgId: async () => "org-explicit",
    });

    expect(orgId).toBe("org-explicit");
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(getOrgContextMock).not.toHaveBeenCalled();
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it.each([
    ["forbidden", null],
    ["unavailable", null],
    ["forbidden", "org-rejected"],
    ["unavailable", "org-rejected"],
  ])(
    "does not use an org or email fallback after a %s scope result (resolver returned %s)",
    async (failure, returnedOrgId) => {
      const event = makeEvent();
      resolveOrgScopeForEmailMock.mockResolvedValue({
        status: "organization",
        orgId: "other",
      });
      await expect(
        resolveAgentRunOrgScope({
          event,
          ownerContext: { owner: "alice@example.com", anonymous: false },
          resolveOrgId: async () => {
            if (failure === "forbidden")
              hasForbiddenOrgScopeMock.mockReturnValue(true);
            else hasOrgScopeResolutionUnavailableMock.mockReturnValue(true);
            return returnedOrgId;
          },
        }),
      ).rejects.toMatchObject({
        statusCode: failure === "forbidden" ? 403 : 503,
      });
      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
    },
  );

  it.each(["forbidden", "unavailable"])(
    "rejects %s scope marked while reading a session that has an org",
    async (failure) => {
      getSessionMock.mockImplementation(async () => {
        if (failure === "forbidden")
          hasForbiddenOrgScopeMock.mockReturnValue(true);
        else hasOrgScopeResolutionUnavailableMock.mockReturnValue(true);
        return { orgId: "org-session" };
      });
      await expect(
        resolveAgentRunOrgScope({
          event: makeEvent(),
          ownerContext: { owner: "alice@example.com", anonymous: false },
        }),
      ).rejects.toMatchObject({
        statusCode: failure === "forbidden" ? 403 : 503,
      });
      expect(getOrgContextMock).not.toHaveBeenCalled();
      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
    },
  );

  it("falls back to owner email when an explicit org resolver has no session org", async () => {
    const event = makeEvent();
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-by-email",
    });

    await expect(
      resolveAgentRunOrgId({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
        resolveOrgId: async () => null,
      }),
    ).resolves.toBe("org-by-email");
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(getOrgContextMock).not.toHaveBeenCalled();
    expect(resolveOrgScopeForEmailMock).toHaveBeenCalledWith(
      "alice@example.com",
    );
  });

  it("confirms personal scope after every organization lookup succeeds without an org", async () => {
    getSessionMock.mockResolvedValue({ orgId: null });
    getOrgContextMock.mockResolvedValue({ orgId: null });
    resolveOrgScopeForEmailMock.mockResolvedValue({ status: "personal" });

    await expect(
      resolveAgentRunRequestContext({
        event: makeEvent(),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).resolves.toMatchObject({ orgId: undefined, orgScope: "personal" });
  });

  it("returns the confirmed personal scope for secondary route contexts", async () => {
    getSessionMock.mockResolvedValue({ orgId: null });
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
    });
    resolveOrgScopeForEmailMock.mockResolvedValue({ status: "personal" });

    await expect(
      resolveAgentRunOrgScope({
        event: makeEvent(),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).resolves.toEqual({ orgScope: "personal" });
  });

  it("preserves a definitive organization refusal during background scope resolution", async () => {
    const refusal = new ForbiddenError();
    resolveOrgScopeForEmailMock.mockRejectedValue(refusal);
    await expect(
      resolveAgentRunOrgScope({
        event: makeEvent(),
        ownerContext: { owner: "delegate@example.test", anonymous: false },
      }),
    ).rejects.toBe(refusal);
  });

  // oracle-change: unavailable scope must reject before running work, not return an ambiguous orgless context.
  it("refuses to run when organization lookup failures leave scope unresolved", async () => {
    const cause = new Error("fake session lookup failure");
    getSessionMock.mockRejectedValue(cause);
    getOrgContextMock.mockRejectedValue(new Error("fake org lookup failure"));
    resolveOrgScopeForEmailMock.mockResolvedValue({ status: "unknown" });
    const work = vi.fn();

    await expect(
      runWithAgentRunContext(
        {
          event: makeEvent(),
          ownerContext: { owner: "alice@example.com", anonymous: false },
        },
        work,
      ),
    ).rejects.toMatchObject({ statusCode: 500, cause });
    expect(work).not.toHaveBeenCalled();
  });

  it("uses deployment engine defaults for an explicitly configured anonymous owner", async () => {
    const requestContext = await resolveAgentRunRequestContext({
      event: makeEvent(),
      ownerContext: { owner: "public-owner", anonymous: true },
    });

    expect(requestContext).toMatchObject({
      userEmail: "public-owner",
      agentRunAnonymous: true,
      defaultAgentEngineScope: "deployment",
    });
    expect(requestContext.orgScope).toBeUndefined();
    expect(requestContext.orgId).toBeUndefined();
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it.each(["session", "context", "email", "unknown"])(
    "rejects %s lookup failure instead of falling back to Personal scope",
    async (source) => {
      const cause = Object.assign(new Error("fake membership timeout"), {
        code: "57014",
      });
      if (source === "session") getSessionMock.mockRejectedValue(cause);
      if (source === "context") getOrgContextMock.mockRejectedValue(cause);
      if (source === "email")
        resolveOrgScopeForEmailMock.mockRejectedValue(cause);
      if (source === "unknown") {
        resolveOrgScopeForEmailMock.mockResolvedValue({
          status: "unknown",
          cause,
        });
      }
      const work = vi.fn();

      await expect(
        runWithAgentRunContext(
          {
            event: makeEvent(),
            ownerContext: { owner: "alice@example.com", anonymous: false },
          },
          work,
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        headers: { "Retry-After": "5" },
        cause,
      });
      expect(work).not.toHaveBeenCalled();
    },
  );

  it.each([null, "org-stale"])(
    "preserves a cached permanent scope failure with org %s",
    async (orgId) => {
      const failure = new SessionResolutionLookupError(
        Object.assign(new Error("fake membership denial"), { code: "42501" }),
      );
      getOrgContextMock.mockResolvedValue({
        email: "alice@example.com",
        orgId,
      });
      hasOrgScopeResolutionUnavailableMock.mockReturnValue(true);
      getOrgScopeResolutionErrorMock.mockReturnValue(failure);

      await expect(
        resolveAgentRunOrgScope({
          event: makeEvent(),
          ownerContext: { owner: "alice@example.com", anonymous: false },
        }),
      ).rejects.toBe(failure);
      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
    },
  );

  it("retains typed failure identity when a later membership lookup cannot recover", async () => {
    const failure = new SessionResolutionUnavailableError({
      cause: new Error("fake outage"),
    });
    getOrgContextMock.mockRejectedValue(failure);
    resolveOrgScopeForEmailMock.mockResolvedValue({ status: "unknown" });

    await expect(
      resolveAgentRunOrgScope({
        event: makeEvent(),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).rejects.toBe(failure);
  });

  it("keeps an unframed custom session transport error nonretryable", async () => {
    const cause = Object.assign(new Error("fake provider connection refusal"), {
      code: "ECONNREFUSED",
    });
    getSessionMock.mockRejectedValue(cause);

    await expect(
      resolveAgentRunOrgScope({
        event: makeEvent(),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).rejects.toMatchObject({ statusCode: 500, cause });
  });

  it("refuses a missing session marked unavailable before choosing Personal scope", async () => {
    const event = makeEvent();
    markSessionResolutionUnavailable(
      event,
      "fake-provider",
      new Error("fake outage"),
    );
    getOrgContextMock.mockResolvedValue({
      email: "alice@example.com",
      orgId: null,
    });

    await expect(
      resolveAgentRunOrgScope({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "session_unavailable",
    });
  });

  it("allows an organization lookup to recover a previous lookup failure", async () => {
    getSessionMock.mockRejectedValue(new Error("fake session outage"));
    getOrgContextMock.mockResolvedValue({ orgId: "org-recovered" });

    await expect(
      resolveAgentRunOrgScope({
        event: makeEvent(),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).resolves.toEqual({ orgId: "org-recovered" });
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it("falls back from session org to implicit org membership", async () => {
    const event = makeEvent();
    getSessionMock.mockResolvedValue({ orgId: null });
    getOrgContextMock.mockResolvedValue({ orgId: "org-implicit" });

    await expect(
      resolveAgentRunOrgId({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).resolves.toBe("org-implicit");
  });

  it("resolves cookieless background org context from the verified owner email", async () => {
    const event = makeEvent();
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-by-email",
    });

    await expect(
      resolveAgentRunOrgId({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
      }),
    ).resolves.toBe("org-by-email");
    expect(resolveOrgScopeForEmailMock).toHaveBeenCalledWith(
      "alice@example.com",
    );
  });

  it("does not resolve anonymous owners into org-scoped user context", async () => {
    const event = makeEvent();
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-by-email",
    });

    await expect(
      resolveAgentRunOrgId({
        event,
        ownerContext: { owner: "public-owner", anonymous: true },
      }),
    ).resolves.toBeUndefined();
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it("runs foreground and background handlers inside the resolved request context", async () => {
    const event = makeEvent({
      "x-user-timezone": "America/Los_Angeles",
      "x-agent-native-client-platform": "electron",
    });
    getSessionMock.mockResolvedValue({ orgId: "org-session" });

    const seen = await runWithAgentRunContext(
      {
        event,
        ownerContext: {
          owner: "alice@example.com",
          authUserId: "ba-user-1",
          name: "Alice",
          anonymous: false,
          identityAuthenticatedAtMs: 1_234,
        },
        isBackgroundWorker: true,
      },
      async () => ({
        userEmail: getRequestUserEmail(),
        authUserId: getRequestContext()?.authUserId,
        identityAuthenticatedAtMs:
          getRequestContext()?.identityAuthenticatedAtMs,
        userName: getRequestUserName(),
        orgId: getRequestOrgId(),
        timezone: getRequestTimezone(),
        clientPlatform: getRequestContext()?.clientPlatform,
        isBackgroundWorker: getRequestRunContext()?.isBackgroundWorker,
      }),
    );

    expect(seen).toEqual({
      userEmail: "alice@example.com",
      authUserId: "ba-user-1",
      identityAuthenticatedAtMs: 1_234,
      userName: "Alice",
      orgId: "org-session",
      timezone: "America/Los_Angeles",
      clientPlatform: "electron",
      isBackgroundWorker: true,
    });
  });

  it("captures the request origin and real-socket loopback signal for a foreground run", async () => {
    const event = makeEvent();
    getForwardedRequestOriginMock.mockReturnValue("http://127.0.0.1:8080");
    isLoopbackRequestMock.mockReturnValue(true);
    isDirectLoopbackRequestMock.mockReturnValue(true);

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
    });

    expect(requestContext).toMatchObject({
      requestOrigin: "http://127.0.0.1:8080",
      isLoopbackRequest: true,
      isDirectLoopbackRequest: true,
    });
    expect(isLoopbackRequestMock).toHaveBeenCalledWith(event);
    expect(isDirectLoopbackRequestMock).toHaveBeenCalledWith(event);
  });

  it("does not mark a cross-site chat request to localhost as loopback", async () => {
    const event = makeEvent({
      origin: "https://attacker.example",
      "sec-fetch-site": "cross-site",
    });
    isLoopbackRequestMock.mockReturnValue(true);
    isSameOriginRequestMock.mockReturnValueOnce(false);

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "dev@local.test", anonymous: false },
    });

    expect(requestContext.isLoopbackRequest).toBe(false);
    expect(isSameOriginRequestMock).toHaveBeenCalledWith(event);
  });

  it("restores the browser session captured in a durable run payload", async () => {
    const event = makeEvent({
      "x-agent-native-session-id": "dispatch-session",
    });
    event.context.__agentChatBackgroundBody = {
      [AGENT_CHAT_BROWSER_SESSION_ID_FIELD]: "origin-session",
    };

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
      isBackgroundWorker: true,
    });

    expect(requestContext.browserSessionId).toBe("origin-session");
  });

  it("restores the browser's time zone in a durable worker", async () => {
    const event = makeEvent();
    event.context.__agentChatBackgroundBody = {
      [AGENT_CHAT_REQUEST_CONTEXT_FIELD]: {
        requestOrigin: "https://app.example.test",
        timezone: "America/Los_Angeles",
      },
    };

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
      isBackgroundWorker: true,
    });

    expect(requestContext.timezone).toBe("America/Los_Angeles");
  });

  it("reads the UI locale header and ignores unsupported values", async () => {
    const read = (locale: string) =>
      resolveAgentRunRequestContext({
        event: makeEvent({ "x-user-locale": locale }),
        ownerContext: { owner: "alice@example.com", anonymous: false },
      });

    expect((await read("de-DE")).locale).toBe("de-DE");
    expect((await read("es")).locale).toBe("es-ES");
    expect((await read("xx-YY")).locale).toBeUndefined();
    expect((await read("<script>")).locale).toBeUndefined();
  });

  it("restores the UI locale captured in a durable run payload", async () => {
    const event = makeEvent();
    event.context.__agentChatBackgroundBody = {
      [AGENT_CHAT_REQUEST_CONTEXT_FIELD]: {
        requestOrigin: "https://app.example.test",
        locale: "ja-JP",
      },
    };

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
      isBackgroundWorker: true,
    });

    expect(requestContext.locale).toBe("ja-JP");
  });

  it("ignores a durable payload that carries no readable UI locale", async () => {
    const restore = async (captured: unknown) => {
      const event = makeEvent();
      event.context.__agentChatBackgroundBody = {
        [AGENT_CHAT_REQUEST_CONTEXT_FIELD]: captured,
      };
      return (
        await resolveAgentRunRequestContext({
          event,
          ownerContext: { owner: "alice@example.com", anonymous: false },
          isBackgroundWorker: true,
        })
      ).locale;
    };

    expect(await restore(null)).toBeUndefined();
    expect(await restore("ja-JP")).toBeUndefined();
    expect(await restore(["ja-JP"])).toBeUndefined();
    expect(await restore({ locale: "xx-YY" })).toBeUndefined();
  });

  it("does not restore loopback eligibility from a durable payload", async () => {
    const event = makeEvent();
    event.context.__agentChatBackgroundBody = {
      [AGENT_CHAT_REQUEST_CONTEXT_FIELD]: {
        requestOrigin: "http://127.0.0.1:8080",
        isLoopbackRequest: true,
        isDirectLoopbackRequest: true,
      },
    };
    isLoopbackRequestMock.mockReturnValue(false);

    await expect(
      resolveAgentRunRequestContext({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
        isBackgroundWorker: true,
      }),
    ).resolves.toMatchObject({
      requestOrigin: "http://127.0.0.1:8080",
      isLoopbackRequest: false,
      isDirectLoopbackRequest: false,
    });
    expect(isLoopbackRequestMock).not.toHaveBeenCalled();
    expect(isDirectLoopbackRequestMock).not.toHaveBeenCalled();
  });

  it("does not infer durable loopback eligibility from worker request headers", async () => {
    const event = makeEvent();
    event.context.__agentChatBackgroundBody = {};
    isLoopbackRequestMock.mockReturnValue(true);

    await expect(
      resolveAgentRunRequestContext({
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
        isBackgroundWorker: true,
      }),
    ).resolves.toMatchObject({
      isLoopbackRequest: false,
      isDirectLoopbackRequest: false,
    });
    expect(isLoopbackRequestMock).not.toHaveBeenCalled();
    expect(isDirectLoopbackRequestMock).not.toHaveBeenCalled();
  });

  it("does not use dispatch headers when the durable run had no browser session", async () => {
    const event = makeEvent({
      "x-agent-native-session-id": "dispatch-session",
    });
    event.context.__agentChatBackgroundBody = {
      [AGENT_CHAT_BROWSER_SESSION_ID_FIELD]: null,
    };

    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: { owner: "alice@example.com", anonymous: false },
      isBackgroundWorker: true,
    });

    expect(requestContext.browserSessionId).toBeUndefined();
  });

  it("keeps the request-scoped waitUntil callback in the run context", async () => {
    const waitUntil = vi.fn();
    const event = makeEvent({}, waitUntil);

    await runWithAgentRunContext(
      {
        event,
        ownerContext: {
          owner: "alice@example.com",
          anonymous: false,
        },
      },
      async () => {
        expect(getRequestRunContext()?.waitUntil).toBe(waitUntil);
      },
    );
  });

  it("restores platform attribution from an authenticated background payload", async () => {
    const event = makeEvent();
    event.context.__agentNativeClientPlatform = "mobile";
    getSessionMock.mockResolvedValue({ orgId: "org-session" });

    await runWithAgentRunContext(
      {
        event,
        ownerContext: { owner: "alice@example.com", anonymous: false },
      },
      () => {
        expect(getRequestContext()?.clientPlatform).toBe("mobile");
      },
    );
  });

  it("seeds the durable worker from the persisted turn initiator", async () => {
    const event = makeEvent();
    getTurnInitiatorByRunMock.mockResolvedValue({
      email: "editor@example.com",
      authUserId: "editor-user-id",
      orgId: "editor-org",
      orgScope: null,
      anonymous: false,
      firstRunId: "run_123",
    });

    const seeded = await seedBackgroundAgentRunOwnerContext(event, "run_123");

    expect(seeded).toEqual({
      owner: "editor@example.com",
      authUserId: "editor-user-id",
      anonymous: false,
      orgId: "editor-org",
      orgScope: null,
    });
    await expect(resolveAgentRunOwnerContext(event)).resolves.toBe(seeded);
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it("preserves an explicitly org-less foreground initiator", async () => {
    const event = makeEvent();
    getTurnInitiatorByRunMock.mockResolvedValue({
      email: "editor@example.com",
      orgId: null,
      anonymous: false,
      firstRunId: "run_123",
    });
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-from-another-membership",
    });

    const seeded = await seedBackgroundAgentRunOwnerContext(event, "run_123");

    await expect(
      resolveAgentRunOrgId({ event, ownerContext: seeded! }),
    ).resolves.toBeUndefined();
    const requestContext = await resolveAgentRunRequestContext({
      event,
      ownerContext: seeded!,
    });
    expect(requestContext.orgId).toBeUndefined();
    expect(requestContext.orgScope).toBeUndefined();
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  it("preserves a durable initiator's confirmed personal scope", async () => {
    const event = makeEvent();
    getTurnInitiatorByRunMock.mockResolvedValue({
      email: "editor@example.com",
      orgId: null,
      orgScope: "personal",
      anonymous: false,
      firstRunId: "run_123",
    });

    const seeded = await seedBackgroundAgentRunOwnerContext(event, "run_123");

    await expect(
      resolveAgentRunRequestContext({ event, ownerContext: seeded! }),
    ).resolves.toMatchObject({ orgId: undefined, orgScope: "personal" });
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });

  describe("with a signed dispatch", () => {
    const owner = {
      email: "owner@example.com",
      authUserId: "owner-user-id",
      orgId: "owner-org",
      orgScope: null,
      anonymous: false,
    };

    beforeEach(() => {
      vi.stubEnv("A2A_SECRET", "test-dispatch-secret");
      isOrgMemberMock.mockReset();
      isOrgMemberMock.mockResolvedValue(true);
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("seeds the initiator the dispatch was signed for", async () => {
      const event = makeEvent();
      getTurnInitiatorByRunMock.mockResolvedValue({
        ...owner,
        firstRunId: "run_123",
      });

      await expect(
        seedBackgroundAgentRunOwnerContext(
          event,
          "run_123",
          signDispatchedTurnInitiator("run_123", owner),
        ),
      ).resolves.toMatchObject({ owner: "owner@example.com" });
      expect(isOrgMemberMock).toHaveBeenCalledWith(
        "owner-org",
        "owner@example.com",
        expect.anything(),
      );
    });

    it("refuses a stored initiator that differs from the signed one", async () => {
      const event = makeEvent();
      getTurnInitiatorByRunMock.mockResolvedValue({
        ...owner,
        email: "other@example.com",
        authUserId: "other-user-id",
        firstRunId: "run_123",
      });

      await expect(
        seedBackgroundAgentRunOwnerContext(
          event,
          "run_123",
          signDispatchedTurnInitiator("run_123", owner),
        ),
      ).rejects.toMatchObject({ statusCode: 409 });
      await expect(
        seedBackgroundAgentRunOwnerContext(event, "run_123"),
      ).rejects.toMatchObject({ statusCode: 409 });
      await expect(
        seedBackgroundAgentRunOwnerContext(
          event,
          "run_123",
          signDispatchedTurnInitiator("run_other", {
            ...owner,
            email: "other@example.com",
            authUserId: "other-user-id",
          }),
        ),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(event.context.__agentNativeOwnerContext).toBeUndefined();
    });

    it("refuses an initiator who is no longer a member of the stored org", async () => {
      const event = makeEvent();
      getTurnInitiatorByRunMock.mockResolvedValue({
        ...owner,
        firstRunId: "run_123",
      });
      isOrgMemberMock.mockResolvedValue(false);

      await expect(
        seedBackgroundAgentRunOwnerContext(
          event,
          "run_123",
          signDispatchedTurnInitiator("run_123", owner),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  it("fails closed when a legacy run has no persisted initiator", async () => {
    const event = makeEvent();
    getTurnInitiatorByRunMock.mockResolvedValue(null);

    await expect(
      seedBackgroundAgentRunOwnerContext(event, "run_123"),
    ).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: "Agent turn initiator is unavailable",
    });
    expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
  });
});
