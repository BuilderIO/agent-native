import { H3, type H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getRequestContext } from "./request-context.js";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getOrgContext: vi.fn(),
  resolveOrgScopeForEmail: vi.fn(),
  resolveAgentRunOrgScope: vi.fn(),
  resolveBuilderCredentialsDetailed: vi.fn(),
  discoverAgents: vi.fn(),
  seen: [] as Array<Record<string, unknown> | undefined>,
}));
vi.mock("./auth.js", async (original) => ({
  ...(await original<typeof import("./auth.js")>()),
  getSession: mocks.getSession,
}));
vi.mock("../org/context.js", async (original) => ({
  ...(await original<typeof import("../org/context.js")>()),
  getOrgContext: mocks.getOrgContext,
  resolveOrgScopeForEmail: mocks.resolveOrgScopeForEmail,
}));
vi.mock("./agent-run-context.js", async (original) => ({
  ...(await original<typeof import("./agent-run-context.js")>()),
  resolveAgentRunOrgScope: mocks.resolveAgentRunOrgScope,
}));
vi.mock("./credential-provider.js", async (original) => ({
  ...(await original<typeof import("./credential-provider.js")>()),
  resolveBuilderCredentialsDetailed: mocks.resolveBuilderCredentialsDetailed,
}));
vi.mock("./agent-discovery.js", async (original) => ({
  ...(await original<typeof import("./agent-discovery.js")>()),
  discoverAgents: mocks.discoverAgents,
}));
vi.mock("../deploy/route-discovery.js", async (original) => ({
  ...(await original<typeof import("../deploy/route-discovery.js")>()),
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

import { createCoreRoutesPlugin } from "./core-routes-plugin.js";
import { markSessionResolutionUnavailable } from "./session-resolution-unavailable.js";

function recordContext() {
  const ctx = getRequestContext();
  mocks.seen.push(
    ctx
      ? { userEmail: ctx.userEmail, orgId: ctx.orgId, orgScope: ctx.orgScope }
      : undefined,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.seen.length = 0;
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "fake-agent-route-workspace-test");
  mocks.getSession.mockReset().mockResolvedValue({
    email: "member@example.test",
    orgId: "session-org",
  });
  mocks.getOrgContext.mockReset();
  mocks.resolveOrgScopeForEmail.mockReset();
  mocks.resolveAgentRunOrgScope
    .mockReset()
    .mockResolvedValue({ orgId: "verified-org" });
  mocks.resolveBuilderCredentialsDetailed
    .mockReset()
    .mockImplementation(async () => {
      recordContext();
      return { privateKey: null, publicKey: null, lookupFailed: false };
    });
  mocks.discoverAgents.mockReset().mockImplementation(async () => {
    recordContext();
    return [];
  });
});
afterEach(() => vi.unstubAllEnvs());

type Route = "agents-run" | "probe";

async function request(route: Route) {
  const middleware: Array<
    (event: H3Event, next: () => Promise<unknown>) => unknown
  > = [];
  const plugin = createCoreRoutesPlugin({
    disableHealth: true,
    disableAppState: true,
    disableEmbedRoute: true,
    disablePing: true,
  });
  await plugin({ h3: { "~middleware": middleware } } as Parameters<
    typeof plugin
  >[0]);
  const app = new H3();
  app.use((event: H3Event) => {
    let index = 0;
    const next = async (): Promise<unknown> =>
      index < middleware.length ? middleware[index++](event, next) : undefined;
    return next();
  });
  return route === "agents-run"
    ? app.fetch(
        new Request(
          "https://app.example.test/_agent-native/builder/agents-run",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Agent-Native-CSRF": "1",
            },
            body: JSON.stringify({ userMessage: "Fix the header" }),
          },
        ),
      )
    : app.fetch(
        new Request("https://app.example.test/_agent-native/agents/probe", {
          method: "GET",
        }),
      );
}

const work = {
  "agents-run": "resolveBuilderCredentialsDetailed",
  probe: "discoverAgents",
} as const;

const lookupFailure = (code: string) =>
  Object.assign(new Error("Fake private lookup diagnostics"), { code });

async function expectRefusal(response: Response, code: string) {
  expect(response.status).toBe(code === "57014" ? 503 : 500);
  expect(response.headers.get("retry-after")).toBe(
    code === "57014" ? "5" : null,
  );
  expect(await response.text()).not.toContain("Fake private");
}

describe.each(["agents-run", "probe"] as const)(
  "the %s route's workspace",
  (route) => {
    it("acts in the verified workspace, not the one stored on the sign-in", async () => {
      await request(route);
      expect(mocks.resolveAgentRunOrgScope).toHaveBeenCalledOnce();
      expect(mocks[work[route]]).toHaveBeenCalledOnce();
      expect(mocks.seen).toEqual([
        {
          userEmail: "member@example.test",
          orgId: "verified-org",
          orgScope: undefined,
        },
      ]);
    });

    it("keeps an explicit Personal choice Personal", async () => {
      mocks.resolveAgentRunOrgScope.mockResolvedValue({
        orgScope: "personal",
      });
      await request(route);
      expect(mocks.seen).toEqual([
        {
          userEmail: "member@example.test",
          orgId: undefined,
          orgScope: "personal",
        },
      ]);
    });

    it.each(["57014", "42501"])(
      "refuses before any work when the workspace read fails with %s",
      async (code) => {
        const { resolveAgentRunOrgScope } = await vi.importActual<
          typeof import("./agent-run-context.js")
        >("./agent-run-context.js");
        mocks.resolveAgentRunOrgScope.mockImplementation(
          resolveAgentRunOrgScope,
        );
        mocks.getSession.mockResolvedValue({ email: "member@example.test" });
        mocks.getOrgContext.mockRejectedValue(lookupFailure(code));
        mocks.resolveOrgScopeForEmail.mockRejectedValue(lookupFailure(code));

        await expectRefusal(await request(route), code);
        expect(mocks.getOrgContext).toHaveBeenCalled();
        expect(mocks.resolveBuilderCredentialsDetailed).not.toHaveBeenCalled();
        expect(mocks.discoverAgents).not.toHaveBeenCalled();
      },
    );

    it("answers a session that couldn't be read as unavailable, not signed out", async () => {
      mocks.getSession.mockImplementation(async (event: H3Event) => {
        markSessionResolutionUnavailable(
          event,
          "better-auth",
          lookupFailure("57014"),
        );
        return null;
      });

      const response = await request(route);

      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("5");
      expect(mocks.resolveAgentRunOrgScope).not.toHaveBeenCalled();
    });
  },
);

describe("the agents-run route's Builder credentials", () => {
  it.each(["57014", "42501"])(
    "answers a credential store that fails with %s as a failure, not as not connected",
    async (code) => {
      mocks.resolveBuilderCredentialsDetailed.mockResolvedValue({
        privateKey: null,
        publicKey: null,
        lookupFailed: true,
        cause: lookupFailure(code),
      });

      const response = await request("agents-run");

      await expectRefusal(response, code);
    },
  );
});
