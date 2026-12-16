import type { H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const getSessionMock = vi.hoisted(() => vi.fn());

vi.mock("h3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("h3")>()),
  getRequestIP: (event: {
    node?: { req?: { socket?: { remoteAddress?: string } } };
  }) => event.node?.req?.socket?.remoteAddress,
}));

vi.mock("./auth.js", () => ({
  getSession: (...args: unknown[]) => getSessionMock(...args),
}));

import { defineAction, type ActionRunContext } from "../action.js";
import {
  PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
  everyRequest,
  guardPrivilegedRun,
  mayRunPrivilegedAction,
  privilegedRouteHandler,
  refusesPrivilegedOAuthCallback,
  refusesPrivilegedOperation,
} from "./privileged-operation.js";
import { runWithRequestContext } from "./request-context.js";

const DEV = "dev@local.test";
const OWNER = "owner@example.com";
const ANON = "anon-1234@agent-native.com";

function routeEvent(
  method: string,
  {
    loopback,
    headers = {},
  }: { loopback: boolean; headers?: Record<string, string> },
): H3Event & { res: { status: number } } {
  const host = loopback ? "127.0.0.1:3000" : "app.example.com";
  return {
    node: {
      req: {
        method,
        headers: { host, ...headers },
        socket: {
          remoteAddress: loopback ? "127.0.0.1" : "203.0.113.7",
          localAddress: "127.0.0.1",
          localPort: 3000,
          encrypted: false,
        },
      },
    },
    req: new Request(`http://${host}/_agent-native/x`, {
      method,
      headers: { host, ...headers },
    }),
    res: { headers: new Headers(), status: 200 },
  } as unknown as H3Event & { res: { status: number } };
}

function asCaller<T>(
  email: string | undefined,
  { loopback = false, anonymousRun = false } = {},
  fn: () => Promise<T>,
): Promise<T> {
  return runWithRequestContext(
    {
      ...(email ? { userEmail: email } : {}),
      isLoopbackRequest: loopback,
      ...(anonymousRun ? { agentRunAnonymous: true } : {}),
    },
    fn,
  );
}

function ctx(email: string | undefined, caller = "http"): ActionRunContext {
  return {
    caller: caller as ActionRunContext["caller"],
    ...(email ? { userEmail: email } : {}),
  };
}

beforeEach(() => {
  vi.stubEnv("FUSION_ENVIRONMENT", "");
  vi.stubEnv("FUSION_POD_UID", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  getSessionMock.mockReset();
});

describe("refusesPrivilegedOperation", () => {
  it("refuses a missing identity and anonymous public sessions", () => {
    expect(refusesPrivilegedOperation(undefined, undefined)).toBe(true);
    expect(refusesPrivilegedOperation("  ", undefined)).toBe(true);
    expect(
      refusesPrivilegedOperation(ANON, routeEvent("POST", { loopback: true })),
    ).toBe(true);
  });

  it("refuses the cookie identities public Content and Plan pages give visitors", () => {
    for (const email of [
      "public-0f8fad5b-d9cb-469f-a165-70867728950e@agent-native.local",
      "guest-0f8fad5b-d9cb-469f-a165-70867728950e@agent-native.guest",
    ]) {
      expect(
        refusesPrivilegedOperation(
          email,
          routeEvent("POST", { loopback: true }),
        ),
      ).toBe(true);
    }
  });

  it("treats Plan's shared local owner like the AUTH_DISABLED identity", () => {
    const LOCAL = "local@agent-native.local";
    expect(
      refusesPrivilegedOperation(LOCAL, routeEvent("POST", { loopback: true })),
    ).toBe(false);
    expect(
      refusesPrivilegedOperation(
        LOCAL,
        routeEvent("POST", { loopback: false }),
      ),
    ).toBe(true);
    expect(refusesPrivilegedOperation(LOCAL, undefined)).toBe(true);
  });

  it("allows a signed-in account wherever the request comes from", () => {
    expect(
      refusesPrivilegedOperation(
        OWNER,
        routeEvent("POST", { loopback: false }),
      ),
    ).toBe(false);
    expect(refusesPrivilegedOperation(OWNER, undefined)).toBe(false);
  });

  it("allows the AUTH_DISABLED identity only on the developer's own machine", () => {
    expect(
      refusesPrivilegedOperation(DEV, routeEvent("POST", { loopback: true })),
    ).toBe(false);
    expect(
      refusesPrivilegedOperation(DEV, routeEvent("POST", { loopback: false })),
    ).toBe(true);
    expect(refusesPrivilegedOperation(DEV, undefined)).toBe(true);
  });

  it("refuses the AUTH_DISABLED identity on loopback when another site's page sent the request", () => {
    for (const headers of [
      { origin: "https://attacker.example", "sec-fetch-site": "cross-site" },
      { origin: "https://attacker.example" },
    ]) {
      expect(
        refusesPrivilegedOperation(
          DEV,
          routeEvent("POST", { loopback: true, headers }),
        ),
      ).toBe(true);
    }
    expect(
      refusesPrivilegedOperation(
        DEV,
        routeEvent("POST", {
          loopback: true,
          headers: {
            origin: "http://127.0.0.1:3000",
            "sec-fetch-site": "same-origin",
          },
        }),
      ),
    ).toBe(false);
  });

  it.each([
    ["FUSION_ENVIRONMENT", "cloud-v2"],
    ["FUSION_POD_UID", "pod-uid"],
  ])(
    "refuses the AUTH_DISABLED identity in a Builder cloud dev container (%s), even with its local-dev opt-in",
    (name, value) => {
      vi.stubEnv(name, value);
      vi.stubEnv("AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV", "1");
      vi.stubEnv("NODE_ENV", "development");
      expect(
        refusesPrivilegedOperation(DEV, routeEvent("POST", { loopback: true })),
      ).toBe(true);
    },
  );

  it("refuses the AUTH_DISABLED identity on a production server, even on loopback", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(
      refusesPrivilegedOperation(DEV, routeEvent("POST", { loopback: true })),
    ).toBe(true);
  });
});

describe("refusesPrivilegedOAuthCallback", () => {
  const providerRedirect = {
    "sec-fetch-site": "cross-site",
    referer: "https://slack.com/",
  };

  it("lets the AUTH_DISABLED identity finish a provider redirect on loopback", () => {
    expect(
      refusesPrivilegedOAuthCallback(
        DEV,
        routeEvent("GET", { loopback: true, headers: providerRedirect }),
      ),
    ).toBe(false);
  });

  it("still refuses it off loopback, on a production server and in a cloud dev container", () => {
    expect(
      refusesPrivilegedOAuthCallback(
        DEV,
        routeEvent("GET", { loopback: false, headers: providerRedirect }),
      ),
    ).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    expect(
      refusesPrivilegedOAuthCallback(
        DEV,
        routeEvent("GET", { loopback: true, headers: providerRedirect }),
      ),
    ).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("FUSION_POD_UID", "pod-uid");
    expect(
      refusesPrivilegedOAuthCallback(
        DEV,
        routeEvent("GET", { loopback: true, headers: providerRedirect }),
      ),
    ).toBe(true);
  });

  it("refuses anonymous sessions and allows an owner", () => {
    const event = routeEvent("GET", {
      loopback: true,
      headers: providerRedirect,
    });
    expect(refusesPrivilegedOAuthCallback(undefined, event)).toBe(true);
    expect(refusesPrivilegedOAuthCallback(ANON, event)).toBe(true);
    expect(refusesPrivilegedOAuthCallback(OWNER, event)).toBe(false);
  });
});

describe("defineAction privileged", () => {
  const ran = vi.fn();
  const privileged = defineAction({
    description: "Save a provider key.",
    schema: z.object({ value: z.string() }),
    privileged: true,
    run: async (args) => {
      ran(args);
      return "saved";
    },
  });
  const ordinary = defineAction({
    description: "Add a note.",
    schema: z.object({ text: z.string() }),
    run: async () => "noted",
  });

  beforeEach(() => ran.mockReset());

  it("refuses the AUTH_DISABLED identity off loopback with a 403, before the handler runs", async () => {
    const call = asCaller(DEV, {}, () =>
      privileged.run({ value: "sk-1" }, ctx(DEV)),
    );
    await expect(call).rejects.toMatchObject({
      statusCode: 403,
      errorCode: PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
    });
    expect(ran).not.toHaveBeenCalled();
  });

  it("refuses when a signed-in action identity and a shared request identity are both present", async () => {
    for (const [requestEmail, actionEmail] of [
      [DEV, OWNER],
      [OWNER, DEV],
      [ANON, OWNER],
    ]) {
      await expect(
        asCaller(requestEmail, {}, () =>
          privileged.run({ value: "sk-1" }, ctx(actionEmail)),
        ),
      ).rejects.toMatchObject({
        statusCode: 403,
        errorCode: PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
      });
    }
    expect(ran).not.toHaveBeenCalled();
  });

  it("refuses every surface the shared identity can reach", async () => {
    for (const caller of [
      "frontend",
      "tool",
      "mcp",
      "webmcp",
      "a2a",
      "automation",
    ]) {
      await expect(
        asCaller(DEV, {}, () =>
          privileged.run({ value: "sk-1" }, ctx(DEV, caller)),
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
    }
    expect(ran).not.toHaveBeenCalled();
  });

  it("refuses an anonymous public session and an anonymous agent run", async () => {
    await expect(
      asCaller(ANON, {}, () => privileged.run({ value: "x" }, ctx(ANON))),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      asCaller(OWNER, { anonymousRun: true }, () =>
        privileged.run({ value: "x" }, ctx(OWNER, "tool")),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(ran).not.toHaveBeenCalled();
  });

  it("refuses a call with no identity at all with a 401", async () => {
    await expect(
      asCaller(undefined, {}, () =>
        privileged.run({ value: "x" }, ctx(undefined)),
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
  });

  it("refuses when the context names a real user but the request is the shared identity", async () => {
    await expect(
      asCaller(DEV, {}, () => privileged.run({ value: "x" }, ctx(OWNER))),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("runs for a signed-in owner", async () => {
    await expect(
      asCaller(OWNER, {}, () => privileged.run({ value: "sk-1" }, ctx(OWNER))),
    ).resolves.toBe("saved");
    expect(ran).toHaveBeenCalledWith({ value: "sk-1" });
  });

  it("runs for the AUTH_DISABLED identity on the developer's loopback", async () => {
    await expect(
      asCaller(DEV, { loopback: true }, () =>
        privileged.run({ value: "sk-1" }, ctx(DEV)),
      ),
    ).resolves.toBe("saved");
  });

  it("runs from the CLI, a process on this machine", async () => {
    await expect(
      asCaller(DEV, {}, () =>
        privileged.run({ value: "sk-1" }, ctx(DEV, "cli")),
      ),
    ).resolves.toBe("saved");
  });

  it("keeps a public AUTH_DISABLED app's ordinary actions working", async () => {
    await expect(
      asCaller(DEV, {}, () => ordinary.run({ text: "hi" }, ctx(DEV))),
    ).resolves.toBe("noted");
    await expect(
      asCaller(DEV, {}, () => ordinary.run({ text: "hi" }, ctx(DEV, "tool"))),
    ).resolves.toBe("noted");
    expect(ordinary.privileged).toBeUndefined();
  });

  it("gates only the calls a predicate names, from validated arguments", async () => {
    const mixed = defineAction({
      description: "Read or change storage.",
      schema: z.object({ action: z.enum(["get", "save"]) }),
      privileged: (args) => args.action === "save",
      run: async (args) => args.action,
    });
    await expect(
      asCaller(DEV, {}, () => mixed.run({ action: "get" }, ctx(DEV))),
    ).resolves.toBe("get");
    await expect(
      asCaller(DEV, {}, () => mixed.run({ action: "save" }, ctx(DEV))),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("treats a predicate that throws as privileged", async () => {
    const broken = defineAction({
      description: "Broken predicate.",
      schema: z.object({}),
      privileged: () => {
        throw new Error("boom");
      },
      run: async () => "ran",
    });
    await expect(
      asCaller(DEV, {}, () => broken.run({}, ctx(DEV))),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("makes requiresSignedInBrowser actions privileged", async () => {
    const ownerOnly = defineAction({
      description: "Mint a token.",
      schema: z.object({}),
      requiresSignedInBrowser: true,
      run: async () => "minted",
    });
    expect(ownerOnly.privileged).toBe(true);
    await expect(
      asCaller(DEV, {}, () => ownerOnly.run({}, ctx(DEV))),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      asCaller(OWNER, {}, () => ownerOnly.run({}, ctx(OWNER))),
    ).resolves.toBe("minted");
  });
});

describe("guardPrivilegedRun", () => {
  it("checks only the calls its predicate names", async () => {
    const run = vi.fn(async (args: { action: string }) => args.action);
    const guarded = guardPrivilegedRun(run, (args) => args.action === "set");
    await expect(
      asCaller(DEV, {}, () => guarded({ action: "list" }, ctx(DEV, "tool"))),
    ).resolves.toBe("list");
    await expect(
      asCaller(DEV, {}, () => guarded({ action: "set" }, ctx(DEV, "tool"))),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("mayRunPrivilegedAction", () => {
  it("answers what assertPrivilegedActionCaller enforces, without throwing", async () => {
    await expect(
      asCaller(OWNER, {}, async () => mayRunPrivilegedAction(ctx(OWNER))),
    ).resolves.toBe(true);
    await expect(
      asCaller(DEV, {}, async () => mayRunPrivilegedAction(ctx(DEV))),
    ).resolves.toBe(false);
    await expect(
      asCaller(ANON, {}, async () => mayRunPrivilegedAction(ctx(ANON))),
    ).resolves.toBe(false);
    await expect(
      asCaller(undefined, {}, async () =>
        mayRunPrivilegedAction(ctx(undefined)),
      ),
    ).resolves.toBe(false);
    await expect(
      asCaller(OWNER, { anonymousRun: true }, async () =>
        mayRunPrivilegedAction(ctx(OWNER)),
      ),
    ).resolves.toBe(false);
    await expect(
      asCaller(DEV, {}, async () => mayRunPrivilegedAction(ctx(DEV, "cli"))),
    ).resolves.toBe(true);
  });
});

describe("privilegedRouteHandler", () => {
  const inner = vi.fn(async () => ({ ok: true }));
  const handler = privilegedRouteHandler(inner as never);

  beforeEach(() => inner.mockClear());

  it("refuses a write from the AUTH_DISABLED identity off loopback", async () => {
    getSessionMock.mockResolvedValue({ email: DEV });
    const event = routeEvent("POST", { loopback: false });
    await expect(handler(event)).resolves.toMatchObject({
      errorCode: PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
    });
    expect(event.res.status).toBe(403);
    expect(inner).not.toHaveBeenCalled();
  });

  it("refuses a write with no session with a 401", async () => {
    getSessionMock.mockResolvedValue(null);
    const event = routeEvent("DELETE", { loopback: false });
    await handler(event);
    expect(event.res.status).toBe(401);
    expect(inner).not.toHaveBeenCalled();
  });

  it("passes reads through untouched", async () => {
    getSessionMock.mockResolvedValue({ email: DEV });
    await expect(
      handler(routeEvent("GET", { loopback: false })),
    ).resolves.toEqual({ ok: true });
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it("passes a signed-in owner's write and the developer's loopback write", async () => {
    getSessionMock.mockResolvedValue({ email: OWNER });
    await expect(
      handler(routeEvent("POST", { loopback: false })),
    ).resolves.toEqual({ ok: true });
    getSessionMock.mockResolvedValue({ email: DEV });
    await expect(
      handler(routeEvent("POST", { loopback: true })),
    ).resolves.toEqual({ ok: true });
  });

  it("checks every request when told to, such as an OAuth start", async () => {
    getSessionMock.mockResolvedValue({ email: DEV });
    const start = privilegedRouteHandler(inner as never, everyRequest);
    const event = routeEvent("GET", { loopback: false });
    await start(event);
    expect(event.res.status).toBe(403);
    expect(inner).not.toHaveBeenCalled();
  });
});
