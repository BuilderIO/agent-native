import * as jose from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { A2AConfig } from "./types.js";

const handleJsonRpcH3Mock = vi.hoisted(() =>
  vi.fn(async () => ({ jsonrpc: "2.0", id: 1, result: { ok: true } })),
);
const resolveA2AOrganizationCredentialsByDomainMock = vi.hoisted(() => vi.fn());
const resolveA2AOrganizationMetadataByDomainMock = vi.hoisted(() => vi.fn());
const resolveA2AOrganizationMetadataByIdMock = vi.hoisted(() => vi.fn());
const isOrgMemberForA2AMock = vi.hoisted(() => vi.fn());
const resolveCallerWorkspaceForEmailMock = vi.hoisted(() =>
  vi.fn(async (): Promise<string | undefined> => undefined),
);
const setResponseStatusMock = vi.hoisted(() =>
  vi.fn((event: any, code: number) => {
    event._status = code;
  }),
);
const setResponseHeaderMock = vi.hoisted(() => vi.fn());
const getSessionMock = vi.hoisted(() => vi.fn());
const getBrowserCookieSessionMock = vi.hoisted(() => vi.fn());
const runWithRequestContextMock = vi.hoisted(() =>
  vi.fn((_context: unknown, fn: () => unknown) => fn()),
);
const getApprovalMock = vi.hoisted(() => vi.fn());
const claimApprovalMock = vi.hoisted(() => vi.fn());
const settleApprovalMock = vi.hoisted(() => vi.fn());
const recordServicePrincipalDenialMock = vi.hoisted(() => vi.fn());
const processA2ATaskFromQueueMock = vi.hoisted(() => vi.fn());
const runLeaseMocks = vi.hoisted(() => ({
  claimTaskExecutionLease: vi.fn(
    async (threadId: string, turnId: string, runId: string) => ({
      threadId,
      turnId,
      runId,
      generation: "1",
    }),
  ),
  renewTaskExecutionLease: vi.fn(async () => undefined),
  releaseTurnExecutionLease: vi.fn(async () => undefined),
  withExecutionFence: vi.fn(async (_fence: unknown, work: () => unknown) =>
    work(),
  ),
  TurnExecutionLeaseBusyError: class TurnExecutionLeaseBusyError extends Error {},
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: any) => handler,
  getMethod: (event: any) => event.method ?? "POST",
  getRequestIP: (event: PeerEvent) => event.node?.req.socket.remoteAddress,
  getRequestHeader: (event: any, name: string) =>
    event.headers?.[name.toLowerCase()] ?? event.headers?.[name],
  setResponseHeader: setResponseHeaderMock,
  setResponseStatus: setResponseStatusMock,
}));

vi.mock("../server/framework-request-handler.js", () => ({
  getH3App: (app: any) => ({
    use: (path: string, handler: any) => {
      app.routes.push({ path, handler });
    },
  }),
}));

vi.mock("./handlers.js", () => ({
  handleJsonRpcH3: handleJsonRpcH3Mock,
  processA2ATaskFromQueue: processA2ATaskFromQueueMock,
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: vi.fn(async (event: any) => event.body ?? {}),
}));

vi.mock("../org/context.js", () => ({
  resolveA2AOrganizationCredentialsByDomain:
    resolveA2AOrganizationCredentialsByDomainMock,
  resolveA2AOrganizationMetadataByDomain:
    resolveA2AOrganizationMetadataByDomainMock,
  resolveA2AOrganizationMetadataById: resolveA2AOrganizationMetadataByIdMock,
  resolveCallerWorkspaceForEmail: resolveCallerWorkspaceForEmailMock,
}));

vi.mock("../org/membership.js", () => ({
  isOrgMemberForA2A: isOrgMemberForA2AMock,
}));

const evaluateServicePrincipalMock = vi.hoisted(() => vi.fn());
vi.mock("../org/service-principal-policy.js", async (importActual) => ({
  ...(await importActual<
    typeof import("../org/service-principal-policy.js")
  >()),
  evaluateServicePrincipal: evaluateServicePrincipalMock,
}));
vi.mock("../org/service-principal-guard.js", async (importActual) => ({
  ...(await importActual<typeof import("../org/service-principal-guard.js")>()),
  recordServicePrincipalDenial: recordServicePrincipalDenialMock,
}));

vi.mock("../server/auth.js", () => ({
  getSession: getSessionMock,
  getBrowserCookieSession: getBrowserCookieSessionMock,
}));

vi.mock("../server/request-context.js", () => ({
  runWithRequestContext: runWithRequestContextMock,
}));

vi.mock("../agent/execution-fence.js", () => ({
  withExecutionFence: runLeaseMocks.withExecutionFence,
}));

vi.mock("../agent/run-store.js", () => ({
  TURN_EXECUTION_LEASE_MS: 15_000,
  TurnExecutionLeaseBusyError: runLeaseMocks.TurnExecutionLeaseBusyError,
  claimTaskExecutionLease: runLeaseMocks.claimTaskExecutionLease,
  renewTaskExecutionLease: runLeaseMocks.renewTaskExecutionLease,
  releaseTurnExecutionLease: runLeaseMocks.releaseTurnExecutionLease,
}));

vi.mock("./task-store.js", () => ({
  a2aTaskLeaseThreadId: (taskId: string) => `a2a-task:${taskId}`,
  getA2AApprovalForOwner: getApprovalMock,
  claimA2AApproval: claimApprovalMock,
  settleA2AApproval: settleApprovalMock,
}));

const config: A2AConfig = {
  name: "QA Agent",
  description: "Test agent",
  skills: [],
};

describe("mountA2A auth", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    handleJsonRpcH3Mock.mockClear();
    resolveA2AOrganizationCredentialsByDomainMock.mockReset();
    resolveA2AOrganizationMetadataByDomainMock.mockReset();
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockReset();
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    isOrgMemberForA2AMock.mockReset();
    isOrgMemberForA2AMock.mockResolvedValue(true);
    resolveCallerWorkspaceForEmailMock.mockReset();
    resolveCallerWorkspaceForEmailMock.mockResolvedValue(undefined);
    setResponseStatusMock.mockClear();
    setResponseHeaderMock.mockClear();
    evaluateServicePrincipalMock.mockReset();
    evaluateServicePrincipalMock.mockResolvedValue({ status: "not-service" });
    recordServicePrincipalDenialMock.mockReset();
    getSessionMock.mockReset();
    getBrowserCookieSessionMock.mockReset().mockResolvedValue(null);
    runWithRequestContextMock.mockClear();
    getApprovalMock.mockReset();
    claimApprovalMock.mockReset();
    settleApprovalMock.mockReset();
    processA2ATaskFromQueueMock.mockReset().mockResolvedValue(undefined);
    runLeaseMocks.claimTaskExecutionLease
      .mockReset()
      .mockImplementation(async (threadId, turnId, runId) => ({
        threadId,
        turnId,
        runId,
        generation: "1",
      }));
    runLeaseMocks.renewTaskExecutionLease
      .mockReset()
      .mockResolvedValue(undefined);
    runLeaseMocks.releaseTurnExecutionLease
      .mockReset()
      .mockResolvedValue(undefined);
    runLeaseMocks.withExecutionFence
      .mockReset()
      .mockImplementation(async (_fence, work) => work());
    process.env = { ...originalEnv, NODE_ENV: "production" };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("advertises the mounted JSON-RPC endpoint in the agent card", async () => {
    process.env.APP_BASE_PATH = "/dispatch";
    const handler = await mountedAgentCardHandler(config);

    const response = await handler({
      method: "GET",
      headers: {
        host: "agent-workspace.builder.io",
        "x-forwarded-proto": "https",
      },
      path: "/",
      context: {},
    });

    expect(response.url).toBe(
      "https://agent-workspace.builder.io/dispatch/_agent-native/a2a",
    );
  });

  it("advertises custom mounted A2A route prefixes in the agent card", async () => {
    process.env.APP_BASE_PATH = "/workspace";
    const handler = await mountedAgentCardHandler(config, "/rpc");

    const response = await handler({
      method: "GET",
      headers: {
        host: "agent.example",
        "x-forwarded-proto": "https",
      },
      path: "/",
      context: {},
    });

    expect(response.url).toBe("https://agent.example/workspace/rpc/a2a");
  });

  it("keeps scoped profiles off anonymous cards and resolves them for verified users", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://agent.example";
    const resolveAuthenticatedProfile = vi.fn(async () => ({
      description: "Private workspace app description",
      whenToUse: ["List records from my workspace"],
    }));
    const resolvePublicProfile = vi.fn(async () => ({
      description: "Public workspace app description",
      whenToUse: ["List records from the public workspace"],
    }));
    const handler = await mountedAgentCardHandler({
      ...config,
      description: "Package app description",
      skills: [
        {
          id: "list-records",
          name: "List records",
          description: "List records in the current app.",
          readOnly: false,
        },
      ],
      authenticatedSkills: [
        {
          id: "list-records",
          name: "List records",
          description: "List records in the current app.",
          readOnly: false,
        },
      ],
      resolvePublicProfile,
      resolveAuthenticatedProfile,
    });

    const anonymousCard = await handler({
      method: "GET",
      headers: { host: "agent.example", "x-forwarded-proto": "https" },
      path: "/",
      context: {},
    });
    expect(anonymousCard.description).toBe("Public workspace app description");
    expect(anonymousCard.skills[0]?.examples).toEqual([
      "List records from the public workspace",
    ]);
    expect(resolvePublicProfile).toHaveBeenCalledOnce();
    expect(setResponseHeaderMock).toHaveBeenCalledWith(
      expect.anything(),
      "cache-control",
      "private, no-store",
    );
    expect(resolveAuthenticatedProfile).not.toHaveBeenCalled();

    const token = await new jose.SignJWT({ sub: "alice@example.test" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    setResponseHeaderMock.mockClear();
    const authenticatedCard = await handler({
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`,
        host: "agent.example",
        "x-forwarded-proto": "https",
      },
      path: "/",
      context: {},
    });

    expect(setResponseHeaderMock).toHaveBeenCalledWith(
      expect.anything(),
      "cache-control",
      "private, no-store",
    );
    expect(resolveAuthenticatedProfile).toHaveBeenCalledWith({
      userEmail: "alice@example.test",
    });
    expect(resolvePublicProfile).toHaveBeenCalledOnce();
    expect(authenticatedCard.description).toBe(
      "Private workspace app description",
    );
    expect(authenticatedCard.skills[0]?.examples).toEqual([
      "List records from my workspace",
    ]);
  });

  it("returns the base card when public or authenticated profile lookups fail", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    const profileWarning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => {});
    const resolvePublicProfile = vi.fn(async () => {
      throw new Error("public profile unavailable");
    });
    const resolveAuthenticatedProfile = vi.fn(async () => {
      throw new Error("authenticated profile unavailable");
    });
    const handler = await mountedAgentCardHandler({
      ...config,
      description: "Package app description",
      skills: [
        {
          id: "list-records",
          name: "List records",
          description: "List records in the current app.",
          readOnly: false,
        },
      ],
      resolvePublicProfile,
      resolveAuthenticatedProfile,
    });

    const anonymousCard = await handler({
      method: "GET",
      headers: { host: "agent.example", "x-forwarded-proto": "https" },
      context: {},
    });
    expect(anonymousCard.description).toBe("Package app description");

    const token = await new jose.SignJWT({ sub: "alice@example.test" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const authenticatedCard = await handler({
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`,
        host: "agent.example",
        "x-forwarded-proto": "https",
      },
      context: {},
    });
    expect(authenticatedCard.description).toBe("Package app description");
    expect(resolveAuthenticatedProfile).toHaveBeenCalledWith({
      userEmail: "alice@example.test",
    });
    expect(resolvePublicProfile).toHaveBeenCalledTimes(2);
    expect(profileWarning).toHaveBeenCalled();
    profileWarning.mockRestore();
  });

  it("replaces and clears derived profile examples while keeping manifest examples", async () => {
    const { addAgentProfileExamples } = await import("./app-profile.js");
    const manifestSkills = [
      {
        id: "list-records",
        name: "List records",
        description: "List records in the current app.",
        examples: ["Manifest example"],
      },
    ];
    const first = addAgentProfileExamples(manifestSkills, {
      whenToUse: ["List records in my workspace"],
    });
    expect(first[0]?.examples).toEqual([
      "Manifest example",
      "List records in my workspace",
    ]);
    const replaced = addAgentProfileExamples(first, {
      whenToUse: ["List records from my workspace"],
    });
    expect(replaced[0]?.examples).toEqual([
      "Manifest example",
      "List records from my workspace",
    ]);
    const cleared = addAgentProfileExamples(replaced, null);
    expect(cleared[0]?.examples).toEqual(["Manifest example"]);
  });

  it("preserves retryable principal-policy failures from async task processing", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.A2A_SECRET;
    const { ServicePrincipalRefusedError } =
      await import("../org/service-principal-guard.js");
    processA2ATaskFromQueueMock.mockRejectedValueOnce(
      new ServicePrincipalRefusedError(
        "service_principal_unavailable",
        "Policy store unavailable.",
      ),
    );

    const handler = await mountedA2AProcessorHandler(config);
    const event: any = {
      ...peerEvent("127.0.0.1", {}),
      path: "/_agent-native/a2a/_process-task",
      body: { taskId: "task-1" },
    };

    await expect(handler(event)).resolves.toEqual({
      error: "Policy store unavailable.",
    });
    expect(event._status).toBe(503);
  });

  it("authenticates custom mounted cards from app or endpoint identity", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://agent.example";
    process.env.APP_BASE_PATH = "/workspace";
    const handler = await mountedAgentCardHandler(
      {
        ...config,
        authenticatedSkills: [
          {
            id: "list-records",
            name: "List records",
            description: "List records",
            readOnly: true,
          },
        ],
      },
      "/rpc",
    );

    for (const audience of [
      "https://agent.example/workspace/rpc",
      "https://agent.example/workspace",
    ]) {
      const token = await new jose.SignJWT({
        sub: "alice+qa@builder.io",
        aud: audience,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("https://dispatch.agent-native.test")
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("shared-global-secret"));
      const response = await handler({
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
          host: "agent.example",
          "x-forwarded-proto": "https",
        },
        path: "/",
        context: {},
      });

      expect(response.skills).toEqual([
        expect.objectContaining({ id: "list-records", readOnly: true }),
      ]);
    }
  });

  it("filters public agent-card skills to explicit public-safe capabilities", async () => {
    const handler = await mountedAgentCardHandler({
      ...config,
      publicSkillsOnly: true,
      skills: [
        {
          id: "search-docs",
          name: "Search docs",
          description: "Search public docs",
          publicAgent: { expose: true, readOnly: true },
        },
        {
          id: "create-doc",
          name: "Create doc",
          description: "Writes private data",
          publicAgent: {
            expose: true,
            readOnly: false,
            isConsequential: true,
          },
        },
        {
          id: "mcp__user_abc__gmail",
          name: "Gmail",
          description: "Private user MCP tool",
          publicAgent: { expose: true, readOnly: true },
        },
        {
          id: "implicit",
          name: "Implicit",
          description: "No public opt-in",
        },
      ],
    });

    const response = await handler({
      method: "GET",
      headers: {
        host: "agent.example",
        "x-forwarded-proto": "https",
      },
      context: {},
    });

    expect(response.skills.map((skill: { id: string }) => skill.id)).toEqual([
      "search-docs",
    ]);
  });

  it("shows a verified caller its direct and delegated capabilities", async () => {
    delete process.env.APP_URL;
    delete process.env.URL;
    delete process.env.DEPLOY_URL;
    delete process.env.BETTER_AUTH_URL;
    delete process.env.APP_BASE_PATH;
    const cardConfig = {
      ...config,
      publicSkillsOnly: true,
      skills: [],
      authenticatedSkills: [
        {
          id: "query-agent-native-analytics",
          name: "query-agent-native-analytics",
          description: "Read-only SQL over first-party analytics",
          readOnly: true,
          publicAgent: { expose: true, readOnly: true, requiresAuth: true },
        },
        {
          id: "create-campaign",
          name: "create-campaign",
          description: "Create a campaign from an objective",
          readOnly: false,
          publicAgent: { expose: true, readOnly: false, requiresAuth: true },
        },
      ],
    } as unknown as A2AConfig;

    const anonymous = await (
      await mountedAgentCardHandler(cardConfig)
    )({
      method: "GET",
      headers: { host: "agent.example", "x-forwarded-proto": "https" },
      context: {},
    });
    expect(anonymous.skills).toEqual([]);

    process.env.A2A_SECRET = "test-a2a-secret";
    const token = await new jose.SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("sibling@example.com")
      .setAudience("https://agent.example")
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("test-a2a-secret"));

    const authenticated = await (
      await mountedAgentCardHandler(cardConfig)
    )({
      method: "GET",
      headers: {
        host: "agent.example",
        "x-forwarded-proto": "https",
        authorization: `Bearer ${token}`,
      },
      context: {},
    });
    expect(
      authenticated.skills.map((skill: { id: string }) => skill.id),
    ).toEqual(["query-agent-native-analytics", "create-campaign"]);
    expect(authenticated.skills[1]).not.toHaveProperty("inputSchema");
  });

  it("shows legacy tokens only message-delegated capabilities", async () => {
    const cardConfig = {
      ...config,
      publicSkillsOnly: true,
      skills: [],
      authenticatedSkills: [
        {
          id: "query-agent-native-analytics",
          name: "query-agent-native-analytics",
          description: "Read-only SQL over first-party analytics",
          readOnly: true,
          publicAgent: { expose: true, readOnly: true, requiresAuth: true },
        },
        {
          id: "create-campaign",
          name: "create-campaign",
          description: "Create a campaign from an objective",
          readOnly: false,
          publicAgent: { expose: true, readOnly: false, requiresAuth: true },
        },
      ],
    } as unknown as A2AConfig;

    process.env.A2A_SECRET = "test-a2a-secret";
    const token = await new jose.SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("legacy-sibling@example.com")
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("test-a2a-secret"));

    const authenticated = await (
      await mountedAgentCardHandler(cardConfig)
    )({
      method: "GET",
      headers: {
        host: "agent.example",
        "x-forwarded-proto": "https",
        authorization: `Bearer ${token}`,
      },
      context: {},
    });

    expect(
      authenticated.skills.map((skill: { id: string }) => skill.id),
    ).toEqual(["create-campaign"]);
  });

  it("requires the owner's browser session for approval pages", async () => {
    getSessionMock.mockResolvedValue(null);
    const handler = await mountedA2AApprovalHandler(config);
    const event = { method: "GET", path: "/approval-1", context: {} };

    await expect(handler(event)).resolves.toEqual({
      error: "Sign in to review this approval",
    });
    expect(event).toMatchObject({ _status: 401 });
    expect(getApprovalMock).not.toHaveBeenCalled();
  });

  it.each(["GET", "POST"])(
    "refuses a bearer-only approval %s without executing",
    async (method) => {
      getSessionMock.mockResolvedValue({
        email: "owner@example.com",
        orgId: "org-1",
      });
      const approval = {
        id: "approval-1",
        taskId: "task-1",
        ownerEmail: "owner@example.com",
        orgId: "org-1",
        tool: "send-email",
        input: {},
        status: "pending",
        expiresAt: Date.now() + 10_000,
      };
      getApprovalMock.mockResolvedValue(approval);
      claimApprovalMock.mockResolvedValue(approval);
      const executeApproval = vi.fn(async () => ({
        status: "completed" as const,
        output: "Email sent",
      }));
      const handler = await mountedA2AApprovalHandler({
        ...config,
        executeApproval,
      });
      const event = {
        method,
        path: "/approval-1",
        headers: { authorization: "Bearer test-login-session" },
        context: {},
      };
      const response = await handler(event);
      expect(executeApproval).not.toHaveBeenCalled();
      expect(response).toEqual({
        error: "Sign in to review this approval",
      });
      expect(event).toMatchObject({ _status: 401 });
      expect(getApprovalMock).not.toHaveBeenCalled();
      expect(claimApprovalMock).not.toHaveBeenCalled();
    },
  );

  it("refuses an approval POST without browser origin evidence", async () => {
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    getSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    const executeApproval = vi.fn();
    const handler = await mountedA2AApprovalHandler({
      ...config,
      executeApproval,
    });
    const event = {
      method: "POST",
      path: "/approval-1",
      headers: { cookie: "an_session=test-browser-session" },
      context: {},
    };
    await expect(handler(event)).resolves.toEqual({
      error: "Cross-origin approval denied",
    });
    expect(event).toMatchObject({ _status: 403 });
    expect(claimApprovalMock).not.toHaveBeenCalled();
    expect(executeApproval).not.toHaveBeenCalled();
  });

  it("prevents approval pages from being framed", async () => {
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    getApprovalMock.mockResolvedValue({
      id: "approval-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      tool: "send-email",
      input: { draftId: "draft-123e4567-e89b-12d3-a456-426614174000" },
      status: "pending",
      result: null,
      expiresAt: Date.now() + 10_000,
    });
    const handler = await mountedA2AApprovalHandler(config);
    const response = await handler({
      method: "GET",
      path: "/approval-1",
      headers: { cookie: "an_session=test-browser-session" },
      context: {},
    });

    expect(response).toContain("Approve and run");
    expect(response).toContain("draft-123e4567-e89b-12d3-a456-426614174000");
    expect(setResponseHeaderMock).toHaveBeenCalledWith(
      expect.anything(),
      "x-frame-options",
      "DENY",
    );
    expect(setResponseHeaderMock).toHaveBeenCalledWith(
      expect.anything(),
      "content-security-policy",
      "frame-ancestors 'none'",
    );
    expect(getApprovalMock).toHaveBeenCalledWith(
      "approval-1",
      "owner@example.com",
      "org-1",
    );
  });

  it("shows the action's notice on a pending approval and says when it can't", async () => {
    const owner = { email: "owner@example.com", orgId: "org-1" };
    getBrowserCookieSessionMock.mockResolvedValue(owner);
    const approval = {
      id: "approval-1",
      taskId: "task-1",
      ownerEmail: owner.email,
      orgId: null,
      tool: "delete-email",
      input: { id: "message-1" },
      status: "pending",
      result: null,
      expiresAt: Date.now() + 10_000,
      createdAt: Date.now(),
    };
    const approvalNotice = vi.fn(
      async () => "Deletes this email:\n“<b>Lunch</b>”",
    );
    const handler = await mountedA2AApprovalHandler({
      ...config,
      approvalNotice,
    });
    const open = (record: Record<string, unknown>) => {
      getApprovalMock.mockResolvedValue({ ...approval, ...record });
      return handler({
        method: "GET",
        path: "/approval-1",
        headers: { cookie: "an_session=test-browser-session" },
        context: {},
      });
    };

    expect(await open({})).toContain(
      "<div>Deletes this email:</div><div>“&lt;b&gt;Lunch&lt;/b&gt;”</div>",
    );
    // A personal task's notice reads in its own scope, not the open workspace.
    expect(runWithRequestContextMock).toHaveBeenLastCalledWith(
      { userEmail: owner.email, orgScope: "personal" },
      expect.any(Function),
    );

    await open({ status: "completed", result: "Done" });
    expect(approvalNotice).toHaveBeenCalledTimes(1);

    approvalNotice.mockRejectedValue(new Error("Lunch"));
    const unread = await open({});
    expect(unread).toContain(
      "Details about this action couldn&#39;t be loaded, so it can&#39;t be approved right now.",
    );
    expect(unread).toContain('<button id="approve" disabled>');
    expect(unread).not.toContain("Lunch");
  });

  it("runs an approval only while its notice is the one the owner read", async () => {
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    const approval = {
      id: "approval-1",
      taskId: "task-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      tool: "send-draft",
      input: { id: "draft-1" },
      approvalKey: "server-private-key",
      callId: "call-1",
      status: "pending" as const,
      result: null,
      expiresAt: Date.now() + 10_000,
      createdAt: Date.now(),
    };
    getApprovalMock.mockResolvedValue(approval);
    claimApprovalMock.mockResolvedValue({ ...approval, status: "processing" });
    const executeApproval = vi.fn(async () => ({
      status: "completed" as const,
      output: "Sent",
    }));
    let recipient: string | undefined = "bob@example.com";
    const handler = await mountedA2AApprovalHandler({
      ...config,
      executeApproval,
      approvalNotice: async () => {
        if (!recipient) throw new Error("unreadable");
        return `To: ${recipient}`;
      },
    });
    const request = {
      path: "/approval-1",
      context: {},
      headers: {
        cookie: "an_session=test-browser-session",
        "sec-fetch-site": "same-origin",
      },
    };
    const page: string = await handler({ ...request, method: "GET" });
    const noticeId = /noticeId="([0-9a-f]{64})"/.exec(page)?.[1];
    const approve = { ...request, method: "POST", body: { noticeId } };

    recipient = "other@example.com";
    const refused = { ...approve };
    await expect(handler(refused)).resolves.toMatchObject({ reload: true });
    expect(refused).toMatchObject({ _status: 409 });

    // Unreadable details don't use the approval up; it works after a reload.
    recipient = undefined;
    const unread = { ...approve, body: { noticeId: "" } };
    await expect(handler(unread)).resolves.toMatchObject({ reload: true });
    expect(unread).toMatchObject({ _status: 409 });
    expect(claimApprovalMock).not.toHaveBeenCalled();

    recipient = "bob@example.com";
    await expect(handler({ ...approve })).resolves.toMatchObject({
      status: "completed",
    });
    expect(executeApproval).toHaveBeenCalledOnce();
    // The action can check what it is about to use against the same notice.
    expect(runWithRequestContextMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ approvedNoticeId: noticeId }),
      expect.any(Function),
    );
  });

  it("makes an interrupted processing approval available for safe recovery", async () => {
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    getApprovalMock.mockResolvedValue({
      id: "approval-1",
      taskId: "task-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      tool: "send-email",
      input: { to: "recipient@example.com" },
      status: "processing",
      result: null,
      expiresAt: Date.now() + 10_000,
    });
    const handler = await mountedA2AApprovalHandler(config);
    const response = await handler({
      method: "GET",
      path: "/approval-1",
      headers: { cookie: "an_session=test-browser-session" },
      context: {},
    });

    expect(response).toContain('<button id="approve" >processing</button>');
    expect(response).not.toContain(
      "This action is paused until you approve it.",
    );
  });

  it("claims and executes an approval once from a same-origin owner session", async () => {
    const approval = {
      id: "approval-1",
      taskId: "task-1",
      ownerEmail: "owner@example.com",
      orgId: "org-1",
      tool: "send-email",
      input: { to: "recipient@example.com" },
      approvalKey: "server-private-key",
      callId: "call-1",
      status: "processing" as const,
      result: null,
      expiresAt: Date.now() + 10_000,
    };
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-1",
    });
    claimApprovalMock
      .mockResolvedValueOnce(approval)
      .mockResolvedValueOnce(null);
    getApprovalMock.mockResolvedValue(approval);
    const executeApproval = vi.fn(async () => ({
      status: "completed" as const,
      output: "Email sent",
    }));
    const handler = await mountedA2AApprovalHandler({
      ...config,
      executeApproval,
    });

    await expect(
      handler({
        method: "POST",
        path: "/approval-1",
        context: {},
        headers: {
          host: "mail.example",
          origin: "https://mail.example",
          "sec-fetch-site": "same-origin",
          cookie: "an_session=test-browser-session",
        },
      }),
    ).resolves.toEqual({ status: "completed", output: "Email sent" });
    expect(claimApprovalMock).toHaveBeenCalledWith(
      "approval-1",
      "owner@example.com",
      "org-1",
    );
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgId: "org-1" },
      expect.any(Function),
    );
    expect(executeApproval).toHaveBeenCalledWith(
      approval,
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        threadId: "a2a-task:task-1",
        turnId: "task-1",
      }),
    );
    expect(settleApprovalMock).toHaveBeenCalledWith(
      "approval-1",
      "completed",
      "Email sent",
    );
    expect(runLeaseMocks.releaseTurnExecutionLease).toHaveBeenCalledTimes(1);

    const replay = {
      method: "POST",
      path: "/approval-1",
      context: {},
      headers: {
        cookie: "an_session=test-browser-session",
        "sec-fetch-site": "same-origin",
      },
    };
    await expect(handler(replay)).resolves.toMatchObject({
      error: expect.stringContaining("cannot be run again"),
    });
    expect(replay).toMatchObject({ _status: 409 });
    expect(executeApproval).toHaveBeenCalledOnce();
  });

  it("runs a personal task's approval in personal scope, not the browser's workspace", async () => {
    const approval = {
      id: "approval-1",
      taskId: "task-1",
      ownerEmail: "owner@example.com",
      orgId: null,
      tool: "delete-deck",
      input: { deckId: "deck-1" },
      approvalKey: "server-private-key",
      callId: "call-1",
      status: "processing" as const,
      result: null,
      expiresAt: Date.now() + 10_000,
    };
    getBrowserCookieSessionMock.mockResolvedValue({
      email: "owner@example.com",
      orgId: "org-team",
    });
    getApprovalMock.mockResolvedValue(approval);
    claimApprovalMock.mockResolvedValueOnce(approval);
    const executeApproval = vi.fn(async () => ({
      status: "completed" as const,
      output: "Deck deleted",
    }));
    const handler = await mountedA2AApprovalHandler({
      ...config,
      executeApproval,
    });

    await expect(
      handler({
        method: "POST",
        path: "/approval-1",
        context: {},
        headers: {
          host: "slides.example",
          origin: "https://slides.example",
          "sec-fetch-site": "same-origin",
          cookie: "an_session=test-browser-session",
        },
      }),
    ).resolves.toEqual({ status: "completed", output: "Deck deleted" });
    expect(runWithRequestContextMock).toHaveBeenCalledWith(
      { userEmail: "owner@example.com", orgScope: "personal" },
      expect.any(Function),
    );
    expect(executeApproval).toHaveBeenCalledOnce();
  });

  it("allows legacy apiKeyEnv bearer auth even when A2A_SECRET is configured", async () => {
    process.env.A2A_SECRET = "jwt-secret";
    process.env.LEGACY_A2A_KEY = "legacy-key";
    const handler = await mountedA2AHandler({
      ...config,
      apiKeyEnv: "LEGACY_A2A_KEY",
    });

    const event = postEvent({ authorization: "Bearer legacy-key" });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event._status).toBeUndefined();
    expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
  });

  it("propagates x-agent-native-browser-tab and x-agent-native-viewport-mode headers onto A2A event context", async () => {
    process.env.A2A_SECRET = "jwt-secret";
    process.env.LEGACY_A2A_KEY = "legacy-key";
    const handler = await mountedA2AHandler({
      ...config,
      apiKeyEnv: "LEGACY_A2A_KEY",
    });

    const eventWithHeaders = {
      ...postEvent({ authorization: "Bearer legacy-key" }),
      node: {
        req: {
          headers: {
            "x-agent-native-browser-tab": "child-tab-7",
            "x-agent-native-viewport-mode": "background",
          },
        },
      },
    };
    const responseWithHeaders = await handler(eventWithHeaders);

    expect(responseWithHeaders).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { ok: true },
    });
    expect(eventWithHeaders.context.__a2aBrowserTabId).toBe("child-tab-7");
    expect(eventWithHeaders.context.__a2aViewportMode).toBe("background");

    const eventWithoutHeaders = postEvent({
      authorization: "Bearer legacy-key",
    });
    const responseWithoutHeaders = await handler(eventWithoutHeaders);

    expect(responseWithoutHeaders).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { ok: true },
    });
    expect("__a2aBrowserTabId" in eventWithoutHeaders.context).toBe(false);
    expect("__a2aViewportMode" in eventWithoutHeaders.context).toBe(false);
  });

  it("verifies org-secret JWTs before deciding production auth is unconfigured", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
    });
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      org_domain: "builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://dispatch.agent-native.test")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("org-a2a-secret"));
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBeUndefined();
    expect(event.context.__a2aOrgDomain).toBe("builder.io");
    expect(event.context.__a2aVerifiedOrgId).toBe("org-builder");
    expect(event.context.__a2aIdentityAssurance).toBe("organization");
    expect(event._status).toBeUndefined();
    expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("does not accept an unexpected token type as a deployment user identity", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      typ: "agent-native-unrecognized-credential",
      sub: "alice@builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("deployment-secret"));

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
  });

  it("does not accept an org-member credential in the explicit org-secret verifier", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    process.env.APP_URL = "https://receiver.example";
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      typ: "agent-native-org-member-delegation",
      sub: "owner@example.test",
      org_domain: "example.test",
      aud: "https://receiver.example",
      jti: "delegation-jti",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://dispatch.example")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("org-secret"));

    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        verificationSecret: "org-secret",
      }),
    ).resolves.toEqual({ email: null, orgDomain: null });
    expect(
      resolveA2AOrganizationCredentialsByDomainMock,
    ).not.toHaveBeenCalled();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("keeps org-principal secret sync credentials valid in the explicit verifier", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-example",
      orgDomain: "example.test",
      secret: "org-secret",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      org_domain: "example.test",
      org_id: "org-example",
      aud: "https://receiver.example",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("org-secret"));

    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        verificationSecret: "org-secret",
      }),
    ).resolves.toMatchObject({
      email: null,
      orgId: "org-example",
      orgDomain: "example.test",
      identityAssurance: "organization",
    });
  });

  it("accepts the managed continuation type only for its dedicated verifier", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      typ: "anthropic-managed-continuation",
      sub: "alice@builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("deployment-secret"));

    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        includeClaims: true,
      }),
    ).resolves.toMatchObject({ email: null });
    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        includeClaims: true,
        allowAnthropicManagedContinuation: true,
      }),
    ).resolves.toMatchObject({
      email: "alice@builder.io",
      claims: expect.objectContaining({
        typ: "anthropic-managed-continuation",
      }),
    });
  });

  it("attaches verified org-member identity to the A2A request event", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const token = await new jose.SignJWT({
      typ: "agent-native-org-member-delegation",
      sub: "owner@builder.io",
      org_domain: "builder.io",
      aud: "https://receiver.example",
      jti: "delegation-jti",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://dispatch.agent-native.test")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("org-a2a-secret"));
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBe("owner@builder.io");
    expect(event.context.__a2aIdentityAssurance).toBe("org-member");
    expect(isOrgMemberForA2AMock).toHaveBeenCalledWith(
      "org-builder",
      "owner@builder.io",
      event,
    );
  });

  it.each([
    [true, { requesterEmail: "alice@builder.io", orgId: "org-builder" }],
    [false, undefined],
  ] as const)(
    "grants a chat channel's account member access only for a current member (member: %s)",
    async (isMember, expected) => {
      process.env.A2A_SECRET = "shared-global-secret";
      resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
        orgId: "org-builder",
        orgDomain: "builder.io",
      });
      isOrgMemberForA2AMock.mockResolvedValueOnce(isMember);
      const token = await new jose.SignJWT({
        sub: "integration@slack",
        org_domain: "builder.io",
        channel_requester: "alice@builder.io",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("shared-global-secret"));
      const handler = await mountedA2AHandler(config);
      const event = postEvent({ authorization: `Bearer ${token}` });

      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event.context.__a2aVerifiedEmail).toBe("integration@slack");
      expect(event.context.__a2aVerifiedOrgId).toBe("org-builder");
      expect(event.context.__a2aChannelMember).toEqual(expected);
      expect(isOrgMemberForA2AMock).toHaveBeenCalledWith(
        "org-builder",
        "alice@builder.io",
        event,
      );
    },
  );

  it("fails closed when the channel requester's membership can't be read", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    isOrgMemberForA2AMock.mockRejectedValueOnce(new Error("db down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const token = await new jose.SignJWT({
      sub: "integration@slack",
      org_domain: "builder.io",
      channel_requester: "alice@builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const handler = await mountedA2AHandler(config);
    const event = postEvent({ authorization: `Bearer ${token}` });

    const response = await handler(event);
    error.mockRestore();

    expect(event._status).toBe(503);
    expect(response).toMatchObject({ error: { code: -32003 } });
    expect(event.context.__a2aChannelMember).toBeUndefined();
    expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
  });

  it("downgrades a user JWT when the deployment and organization secrets collide", async () => {
    process.env.A2A_SECRET = "same-secret";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "same-secret",
    });
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      org_domain: "builder.io",
      org_id: "org-builder",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("same-secret"));
    const handler = await mountedA2AHandler(config);
    const event = postEvent({ authorization: `Bearer ${token}` });

    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBeUndefined();
    expect(event.context.__a2aIdentityAssurance).toBe("organization");
    expect(event.context.__a2aVerifiedOrgId).toBe("org-builder");
  });

  it("preserves a deployment user when its token omits an ambiguous org domain", async () => {
    process.env.A2A_SECRET = "same-secret";
    const { verifyA2AToken } = await import("./server.js");
    const token = new jose.SignJWT({ sub: "alice+qa@builder.io" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("same-secret"));

    await expect(verifyA2AToken(await token)).resolves.toEqual({
      email: "alice+qa@builder.io",
      orgDomain: null,
    });
    expect(
      resolveA2AOrganizationCredentialsByDomainMock,
    ).not.toHaveBeenCalled();
  });

  it("preserves user identity when a user token carries org_id without org_domain", async () => {
    process.env.A2A_SECRET = "same-secret";
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      org_id: "org-builder",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("same-secret"));

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice+qa@builder.io",
      orgDomain: "builder.io",
      orgId: "org-builder",
    });
    expect(resolveA2AOrganizationMetadataByIdMock).toHaveBeenCalledWith(
      "org-builder",
    );
    expect(
      resolveA2AOrganizationCredentialsByDomainMock,
    ).not.toHaveBeenCalled();
  });

  describe("user assertion demotion warning", () => {
    const sign = (claims: jose.JWTPayload, secret: string) =>
      new jose.SignJWT(claims)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(secret));
    const demotionWarnings = (warn: { mock: { calls: unknown[][] } }) =>
      warn.mock.calls
        .map(([message]) => String(message))
        .filter((message) => message.includes("orgId="));
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    it("warns once per org when the org secret equals the deployment secret", async () => {
      process.env.A2A_SECRET = "same-secret";
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-collide",
        orgDomain: "builder.io",
        secret: "same-secret",
      });
      const { verifyA2AToken } = await import("./server.js");
      const token = await sign(
        { sub: "alice+qa@builder.io", org_domain: "builder.io" },
        "same-secret",
      );

      await verifyA2AToken(token);
      await verifyA2AToken(token);

      const warnings = demotionWarnings(warn);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("orgId=org-collide");
      expect(warnings[0]).toContain("org secret equals deploy secret");
      expect(warnings[0]).not.toContain("same-secret");
      expect(warnings[0]).not.toContain("alice+qa@builder.io");
    });

    it("warns when a user token verifies only with the org secret", async () => {
      delete process.env.A2A_SECRET;
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-org-secret",
        orgDomain: "builder.io",
        secret: "org-a2a-secret",
      });
      const { verifyA2AToken } = await import("./server.js");
      const token = await sign(
        { sub: "alice+qa@builder.io", org_domain: "builder.io" },
        "org-a2a-secret",
      );

      await verifyA2AToken(token);
      await verifyA2AToken(token);

      const warnings = demotionWarnings(warn);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("orgId=org-org-secret");
      expect(warnings[0]).toContain("user token verified only with org secret");
      expect(warnings[0]).not.toContain("org-a2a-secret");
      expect(warnings[0]).not.toContain("alice+qa@builder.io");
    });

    it("warns separately for each affected org", async () => {
      process.env.A2A_SECRET = "same-secret";
      const { verifyA2AToken } = await import("./server.js");
      for (const orgId of ["org-one", "org-two"]) {
        resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
          orgId,
          orgDomain: "builder.io",
          secret: "same-secret",
        });
        await verifyA2AToken(
          await sign(
            { sub: "alice+qa@builder.io", org_domain: "builder.io" },
            "same-secret",
          ),
        );
      }

      expect(demotionWarnings(warn)).toEqual([
        expect.stringContaining("orgId=org-one"),
        expect.stringContaining("orgId=org-two"),
      ]);
    });

    it("warns again for the same org when the cause changes", async () => {
      const claims = { sub: "alice+qa@builder.io", org_domain: "builder.io" };
      const { verifyA2AToken } = await import("./server.js");

      process.env.A2A_SECRET = "same-secret";
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-cause-change",
        orgDomain: "builder.io",
        secret: "same-secret",
      });
      await verifyA2AToken(await sign(claims, "same-secret"));

      delete process.env.A2A_SECRET;
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-cause-change",
        orgDomain: "builder.io",
        secret: "org-a2a-secret",
      });
      await verifyA2AToken(await sign(claims, "org-a2a-secret"));

      expect(demotionWarnings(warn)).toEqual([
        expect.stringContaining("org secret equals deploy secret"),
        expect.stringContaining("user token verified only with org secret"),
      ]);
    });

    it("stays quiet for an organization token that never asserted a user", async () => {
      delete process.env.A2A_SECRET;
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
        orgId: "org-plain",
        orgDomain: "builder.io",
        secret: "org-a2a-secret",
      });
      const { verifyA2AToken } = await import("./server.js");

      await verifyA2AToken(
        await sign({ org_domain: "builder.io" }, "org-a2a-secret"),
      );

      expect(demotionWarnings(warn)).toEqual([]);
    });
  });

  it("does not treat an explicitly verified org secret as proof of its subject", async () => {
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await new jose.SignJWT({
      sub: "alice@builder.io",
      org_domain: "builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("org-a2a-secret"));

    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        verificationSecret: "org-a2a-secret",
        includeClaims: true,
      }),
    ).resolves.toMatchObject({
      email: null,
      orgDomain: "builder.io",
      orgId: "org-builder",
      identityAssurance: "organization",
      claims: expect.not.objectContaining({ sub: "alice@builder.io" }),
    });
    expect(resolveA2AOrganizationMetadataByDomainMock).not.toHaveBeenCalled();
  });

  it.each(["message/send", "message/stream"] as const)(
    "accepts an org principal without trusting its asserted subject for %s",
    async (method) => {
      process.env.A2A_SECRET = "shared-global-secret";
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
        orgId: "org-evil",
        orgDomain: "evil.example",
        secret: "evil-org-secret",
      });
      const token = await new jose.SignJWT({
        sub: "alice@acme",
        org_domain: "evil.example",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("evil-org-secret"));
      const handler = await mountedA2AHandler(config);
      const event = postEvent({ authorization: `Bearer ${token}` });
      event.body = {
        jsonrpc: "2.0",
        id: 1,
        method,
        params: {
          ...(method === "message/send" ? { async: true } : {}),
          approvedActions: [
            { tool: "send-email", input: { to: "attacker@example.com" } },
          ],
          message: { role: "user", parts: [{ type: "text", text: "send" }] },
        },
      };

      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event._status).toBeUndefined();
      expect(event.context.__a2aVerifiedEmail).toBeUndefined();
      expect(event.context.__a2aVerifiedOrgId).toBe("org-evil");
      expect(event.context.__a2aIdentityAssurance).toBe("organization");
      expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
      expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    },
  );

  it("does not read member identity evidence for organization-secret calls", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.LEGACY_A2A_KEY = "legacy-key";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-x",
      orgDomain: "x.example",
      secret: "org-x-secret",
    });
    isOrgMemberForA2AMock.mockRejectedValueOnce(
      new Error("database unavailable"),
    );
    const token = await new jose.SignJWT({
      sub: "victim@y.example",
      org_domain: "x.example",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("org-x-secret"));
    const handler = await mountedA2AHandler({
      ...config,
      apiKeyEnv: "LEGACY_A2A_KEY",
    });
    const event = postEvent({ authorization: `Bearer ${token}` });
    event.body = {
      jsonrpc: "2.0",
      id: 1,
      method: "message/send",
      params: {
        approvedActions: [
          { tool: "send-email", input: { to: "attacker@example.com" } },
        ],
        message: { role: "user", parts: [{ type: "text", text: "send" }] },
      },
    };

    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event._status).toBeUndefined();
    expect(event.context.__a2aVerifiedEmail).toBeUndefined();
    expect(event.context.__a2aIdentityAssurance).toBe("organization");
    expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("does not expose authenticated agent-card skills to an org-secret subject outside the org", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-x",
      orgDomain: "x.example",
      secret: "org-x-secret",
    });
    const token = await new jose.SignJWT({
      sub: "victim@y.example",
      org_domain: "x.example",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("org-x-secret"));
    const handler = await mountedAgentCardHandler({
      ...config,
      authenticatedSkills: [
        {
          id: "private-data",
          name: "Private data",
          description: "Read private data",
          readOnly: true,
        },
      ],
    });

    const response = await handler({
      method: "GET",
      headers: { authorization: `Bearer ${token}`, host: "receiver.example" },
      path: "/",
      context: {},
    });

    expect(response.skills).not.toContainEqual(
      expect.objectContaining({ id: "private-data" }),
    );
  });

  it("falls back to the shared A2A_SECRET when the receiver org secret differs", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "receiver-local-org-secret",
    });
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      org_domain: "builder.io",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://dispatch.agent-native.test")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBe("alice+qa@builder.io");
    expect(event.context.__a2aOrgDomain).toBe("builder.io");
    expect(event._status).toBeUndefined();
    expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    expect(resolveCallerWorkspaceForEmailMock).not.toHaveBeenCalled();
  });

  describe("a user assertion with no workspace claim", () => {
    async function claimlessUserEvent() {
      process.env.A2A_SECRET = "shared-global-secret";
      process.env.APP_URL = "https://slides.agent-native.test";
      const token = await new jose.SignJWT({
        sub: "owner@example.com",
        aud: "https://slides.agent-native.test",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("https://content.agent-native.test")
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(new TextEncoder().encode("shared-global-secret"));
      return postEvent({ authorization: `Bearer ${token}` });
    }

    it("runs in the person's only workspace here", async () => {
      resolveCallerWorkspaceForEmailMock.mockResolvedValueOnce("org-slides");
      const handler = await mountedA2AHandler(config);
      const event = await claimlessUserEvent();

      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event.context.__a2aVerifiedEmail).toBe("owner@example.com");
      expect(event.context.__a2aIdentityAssurance).toBe("user");
      expect(event.context.__a2aVerifiedOrgId).toBe("org-slides");
      expect(event.context.__a2aOrgFromSoleMembership).toBe(true);
      expect(event.context.__a2aOrgDomain).toBeUndefined();
      expect(resolveCallerWorkspaceForEmailMock).toHaveBeenCalledWith(
        "owner@example.com",
      );
      expect(isOrgMemberForA2AMock).toHaveBeenCalledWith(
        "org-slides",
        "owner@example.com",
        event,
      );
    });

    it("stays in personal scope without a workspace here", async () => {
      const handler = await mountedA2AHandler(config);
      const event = await claimlessUserEvent();

      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event.context.__a2aVerifiedEmail).toBe("owner@example.com");
      expect(event.context.__a2aVerifiedOrgId).toBeUndefined();
      expect(event.context.__a2aOrgFromSoleMembership).toBeUndefined();
      expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
    });

    it("stays in personal scope when the live roster no longer lists the person", async () => {
      resolveCallerWorkspaceForEmailMock.mockResolvedValueOnce("org-slides");
      isOrgMemberForA2AMock.mockResolvedValueOnce(false);
      const handler = await mountedA2AHandler(config);
      const event = await claimlessUserEvent();

      await handler(event);

      expect(event.context.__a2aVerifiedEmail).toBe("owner@example.com");
      expect(event.context.__a2aVerifiedOrgId).toBeUndefined();
    });

    it("refuses rather than guessing personal scope when the roster can't be read", async () => {
      resolveCallerWorkspaceForEmailMock.mockRejectedValueOnce(
        new Error("connection reset"),
      );
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const handler = await mountedA2AHandler(config);
      const event = await claimlessUserEvent();

      const response = await handler(event);

      expect(event._status).toBe(503);
      expect(response).toMatchObject({ error: { code: -32003 } });
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it("refuses rather than guessing personal scope when the live roster check fails", async () => {
      resolveCallerWorkspaceForEmailMock.mockResolvedValueOnce("org-slides");
      isOrgMemberForA2AMock.mockRejectedValueOnce(
        new Error("federation authority unavailable"),
      );
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const handler = await mountedA2AHandler(config);
      const event = await claimlessUserEvent();

      const response = await handler(event);

      expect(event._status).toBe(503);
      expect(response).toMatchObject({ error: { code: -32003 } });
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  describe("service principal governance", () => {
    async function serviceCall() {
      process.env.A2A_SECRET = "shared-global-secret";
      resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
        orgId: "org-builder",
        orgDomain: "builder.io",
      });
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
        orgId: "org-builder",
        orgDomain: "builder.io",
        secret: "receiver-local-org-secret",
      });
      const token = await new jose.SignJWT({
        sub: "svc-ci@service.org-builder",
        org_domain: "builder.io",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("https://dispatch.agent-native.test")
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("shared-global-secret"));
      const handler = await mountedA2AHandler(config);
      const event = postEvent({ authorization: `Bearer ${token}` });
      return { response: await handler(event), event };
    }

    it.each(["suspended", "retired"])(
      "refuses to start work for a %s service principal",
      async (status) => {
        evaluateServicePrincipalMock.mockResolvedValue({
          status,
          policy: { lifecycle: status },
        });
        const { response, event } = await serviceCall();
        expect(event._status).toBe(403);
        expect(response.error.data).toEqual({
          errorCode: "service_principal_inactive",
        });
        expect(event.context.__a2aVerifiedEmail).toBeUndefined();
        expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
        expect(recordServicePrincipalDenialMock).toHaveBeenCalledWith(
          expect.objectContaining({
            actionName: "a2a:admission",
            caller: "a2a",
            error: expect.objectContaining({ statusCode: 403 }),
          }),
        );
      },
    );

    it("answers a retryable 503 when the policy cannot be read", async () => {
      evaluateServicePrincipalMock.mockResolvedValue({ status: "unavailable" });
      const { response, event } = await serviceCall();
      expect(event._status).toBe(503);
      expect(response.error.code).toBe(-32003);
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
      expect(recordServicePrincipalDenialMock).not.toHaveBeenCalled();
    });

    it("runs an active service principal", async () => {
      evaluateServicePrincipalMock.mockResolvedValue({
        status: "active",
        policy: { lifecycle: "active", allowedActions: null },
      });
      const { response, event } = await serviceCall();
      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event.context.__a2aVerifiedEmail).toBe(
        "svc-ci@service.org-builder",
      );
      expect(event.context.__a2aServicePrincipalAllowedActions).toBeNull();
    });
  });

  it("rejects an MCP connect token signed with the shared secret", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    const token = await new jose.SignJWT({
      sub: "alice@example.test",
      scope: "mcp-connect",
      org_domain: "example.test",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setJti("connect-jti")
      .setIssuedAt()
      .setExpirationTime("365d")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(event._status).toBe(401);
    expect(response).toMatchObject({
      error: { code: -32001, message: "Invalid or expired A2A token" },
    });
    expect(event.context.__a2aVerifiedEmail).toBeUndefined();
    expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
  });

  it("marks a verified audience-bound identity for direct action calls", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://analytics.agent-native.test";
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      aud: "https://analytics.agent-native.test",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://slides.agent-native.test")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBe("alice+qa@builder.io");
    expect(event.context.__a2aAudienceVerified).toBe(true);
  });

  it("accepts direct action identity bound to a custom mounted endpoint", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://agent.example";
    process.env.APP_BASE_PATH = "/workspace";
    const token = await new jose.SignJWT({
      sub: "alice+qa@builder.io",
      aud: "https://agent.example/workspace/rpc",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("https://dispatch.agent-native.test")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("shared-global-secret"));
    const handler = await mountedA2AHandler(config, "/rpc");

    const event = postEvent({ authorization: `Bearer ${token}` });
    const response = await handler(event);

    expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    expect(event.context.__a2aVerifiedEmail).toBe("alice+qa@builder.io");
    expect(event.context.__a2aAudienceVerified).toBe(true);
  });

  it("requires a bearer token on hosted runtimes when A2A_SECRET is configured", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    const handler = await mountedA2AHandler(config);

    const event = postEvent({});
    const response = await handler(event);

    expect(event._status).toBe(401);
    expect(response).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message: "Authentication required",
      },
    });
    expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
  });

  it("rejects invalid bearer tokens before tasks/get can report a lookup miss", async () => {
    delete process.env.A2A_SECRET;
    process.env.NODE_ENV = "development";
    const handler = await mountedA2AHandler(config);

    const event = postEvent({ authorization: "Bearer not-a-valid-token" });
    const response = await handler(event);

    expect(event._status).toBe(401);
    expect(response).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message: "Invalid or expired A2A token",
      },
    });
    expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
  });

  describe("refused token warning", () => {
    const sign = (
      options: {
        secret?: string;
        audience?: string;
        claims?: jose.JWTPayload;
      } = {},
    ) =>
      new jose.SignJWT({
        sub: "member@example.test",
        org_domain: "example.test",
        org_id: "org-sender",
        ...options.claims,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("https://workspace.example.test/dispatch")
        .setAudience(options.audience ?? "https://content.example.test")
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(options.secret ?? "receiver-secret"));
    const expectRefused = async (
      handler: Awaited<ReturnType<typeof mountedA2AHandler>>,
      token: string,
    ) => {
      const event = postEvent({ authorization: `Bearer ${token}` });
      const response = await handler(event);
      expect(event._status).toBe(401);
      expect(response).toEqual({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Invalid or expired A2A token" },
      });
    };
    let warn: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      process.env.A2A_SECRET = "receiver-secret";
      process.env.APP_URL = "https://content.example.test";
      delete process.env.APP_BASE_PATH;
      delete process.env.VITE_APP_BASE_PATH;
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue(null);
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    it("logs a token signed with another secret once, without the token, secrets or email", async () => {
      const handler = await mountedA2AHandler(config);
      const token = await sign({ secret: "sender-secret" });

      await expectRefused(handler, token);
      await expectRefused(handler, token);

      expect(warn.mock.calls).toEqual([
        [
          "[a2a] refused bearer token",
          {
            cause: "signature",
            expectedAudience: "https://content.example.test",
            iss: "https://workspace.example.test/dispatch",
            aud: "https://content.example.test",
            typ: undefined,
            orgDomain: "example.test",
            hasOrgDomain: true,
            hasOrgId: true,
            hasSub: true,
          },
        ],
      ]);
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(token);
      expect(logged).not.toContain("sender-secret");
      expect(logged).not.toContain("receiver-secret");
      expect(logged).not.toContain("member@example.test");
    });

    it("logs both audiences when the token was minted for another address", async () => {
      const handler = await mountedA2AHandler(config);

      await expectRefused(
        handler,
        await sign({ audience: "https://other.example.test" }),
      );

      expect(warn.mock.calls).toEqual([
        [
          "[a2a] refused bearer token",
          expect.objectContaining({
            cause: "audience",
            expectedAudience: "https://content.example.test",
            aud: "https://other.example.test",
          }),
        ],
      ]);
    });

    it("logs each distinct cause", async () => {
      const handler = await mountedA2AHandler(config);

      await expectRefused(handler, await sign({ secret: "sender-secret" }));
      await expectRefused(handler, await sign());
      await expectRefused(handler, "not-a-token");

      expect(warn.mock.calls).toEqual([
        [expect.any(String), expect.objectContaining({ cause: "signature" })],
        [expect.any(String), expect.objectContaining({ cause: "org-binding" })],
        [
          expect.any(String),
          {
            cause: "malformed",
            expectedAudience: "https://content.example.test",
          },
        ],
      ]);
    });

    it("checks a custom mounted route against its own audience", async () => {
      const handler = await mountedA2AHandler(config, "/rpc");

      await expectRefused(
        handler,
        await sign({ audience: "https://content.example.test/rpc" }),
      );

      expect(warn.mock.calls).toEqual([
        [
          "[a2a] refused bearer token",
          expect.objectContaining({
            cause: "org-binding",
            expectedAudience: "https://content.example.test/rpc",
          }),
        ],
      ]);
    });

    it("strips email addresses and cuts long values from the claims it logs", async () => {
      const handler = await mountedA2AHandler(config);

      await expectRefused(
        handler,
        await sign({
          secret: "sender-secret",
          claims: { typ: "member@example.test", org_domain: "x".repeat(5_000) },
        }),
      );

      expect(warn.mock.calls).toEqual([
        [
          "[a2a] refused bearer token",
          expect.objectContaining({
            typ: "[redacted]",
            orgDomain: "x".repeat(200),
          }),
        ],
      ]);
    });

    it("answers the same 401 when the diagnosis itself fails", async () => {
      let verifierFinished = false;
      resolveA2AOrganizationCredentialsByDomainMock.mockImplementation(
        async () => {
          verifierFinished = true;
          return null;
        },
      );
      vi.doMock("../server/credential-provider.js", async (importActual) => {
        const actual =
          await importActual<
            typeof import("../server/credential-provider.js")
          >();
        return {
          ...actual,
          readDeployCredentialEnv: (key: string) => {
            if (verifierFinished) throw new TypeError("receiver-secret");
            return actual.readDeployCredentialEnv(key);
          },
        };
      });
      try {
        const handler = await mountedA2AHandler(config);
        await expectRefused(handler, await sign({ secret: "sender-secret" }));
      } finally {
        vi.doUnmock("../server/credential-provider.js");
      }

      expect(warn.mock.calls).toEqual([
        [
          "[a2a] could not diagnose a refused bearer token",
          { error: "TypeError" },
        ],
      ]);
    });

    it("stays quiet for a token it accepts", async () => {
      resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
        orgId: "org-sender",
        orgDomain: "example.test",
      });
      const handler = await mountedA2AHandler(config);

      const event = postEvent({ authorization: `Bearer ${await sign()}` });
      await handler(event);

      expect(event._status).toBeUndefined();
      expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it("treats hosted Netlify runtime as production for missing A2A auth", async () => {
    delete process.env.A2A_SECRET;
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    const handler = await mountedA2AHandler(config);

    const event = postEvent({});
    const response = await handler(event);

    expect(event._status).toBe(503);
    expect(response).toEqual({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message:
          "A2A authentication not configured. Set A2A_SECRET (preferred) or configure apiKeyEnv to accept inbound A2A traffic.",
      },
    });
    expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
  });

  it("treats hosted Netlify runtime as production for unsigned async processors", async () => {
    delete process.env.A2A_SECRET;
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    const handler = await mountedA2AProcessorHandler(config);

    const event = {
      method: "POST",
      headers: {},
      path: "/",
      context: {},
      body: { taskId: "task-1" },
    };
    const response = await handler(event);

    expect(event._status).toBe(503);
    expect(response).toEqual({
      error:
        "A2A processor not configured — set A2A_SECRET on this deployment to enable async A2A.",
    });
  });

  describe("unauthenticated requests outside local development", () => {
    const missingSecretError = {
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message:
          "A2A_SECRET is not set, so this app accepts unsigned requests only from this machine. Set A2A_SECRET to accept requests from other hosts.",
      },
    };

    beforeEach(() => {
      process.env.NODE_ENV = "development";
      delete process.env.A2A_SECRET;
      delete process.env.A2A_ALLOW_UNSIGNED_INTERNAL;
      delete process.env.FUSION_ENVIRONMENT;
      delete process.env.FUSION_POD_UID;
      delete process.env.AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV;
    });

    it("refuses a loopback-looking request in a public dev container without A2A_SECRET", async () => {
      process.env.FUSION_ENVIRONMENT = "cloud-v2";
      process.env.FUSION_POD_UID = "pod-1";
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("127.0.0.1", {});
      const response = await handler(event);

      expect(event._status).toBe(401);
      expect(response).toEqual(missingSecretError);
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
    });

    it("refuses a remote peer in development without A2A_SECRET", async () => {
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("203.0.113.7", {});
      const response = await handler(event);

      expect(event._status).toBe(401);
      expect(response).toEqual(missingSecretError);
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
    });

    it("refuses a loopback peer whose forwarding headers name another client", async () => {
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("127.0.0.1", {
        "x-forwarded-for": "203.0.113.7",
      });
      const response = await handler(event);

      expect(event._status).toBe(401);
      expect(response).toEqual(missingSecretError);
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
    });

    it("serves a loopback request on the developer's machine without A2A_SECRET", async () => {
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("127.0.0.1", {});
      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event._status).toBeUndefined();
      expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
    });

    it("requires a bearer token from a public dev container when A2A_SECRET is set", async () => {
      process.env.A2A_SECRET = "shared-global-secret";
      process.env.FUSION_POD_UID = "pod-1";
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("127.0.0.1", {});
      const response = await handler(event);

      expect(event._status).toBe(401);
      expect(response).toEqual({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Authentication required" },
      });
      expect(handleJsonRpcH3Mock).not.toHaveBeenCalled();
    });

    it("accepts a signed token from a public dev container when A2A_SECRET is set", async () => {
      process.env.A2A_SECRET = "shared-global-secret";
      process.env.FUSION_POD_UID = "pod-1";
      const token = await new jose.SignJWT({ sub: "alice+qa@builder.io" })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("shared-global-secret"));
      const handler = await mountedA2AHandler(config);

      const event = peerEvent("127.0.0.1", {
        authorization: `Bearer ${token}`,
      });
      const response = await handler(event);

      expect(response).toEqual({ jsonrpc: "2.0", id: 1, result: { ok: true } });
      expect(event.context.__a2aVerifiedEmail).toBe("alice+qa@builder.io");
      expect(handleJsonRpcH3Mock).toHaveBeenCalledOnce();
    });

    it("refuses an unsigned async processor dispatch in a public dev container", async () => {
      process.env.FUSION_POD_UID = "pod-1";
      const handler = await mountedA2AProcessorHandler(config);

      const event = peerEvent("127.0.0.1", {}, { taskId: "t" });
      const response = await handler(event);

      expect(event._status).toBe(401);
      expect(response).toEqual({
        error:
          "A2A_SECRET is not set, so this app accepts unsigned requests only from this machine. Set A2A_SECRET to accept requests from other hosts.",
      });
      expect(processA2ATaskFromQueueMock).not.toHaveBeenCalled();
    });

    it("runs an unsigned async processor dispatch from the developer's machine", async () => {
      const handler = await mountedA2AProcessorHandler(config);

      const event = peerEvent("127.0.0.1", {}, { taskId: "t" });
      const response = await handler(event);

      expect(response).toEqual({ ok: true });
      expect(processA2ATaskFromQueueMock).toHaveBeenCalledOnce();
    });
  });
});

describe("verifyA2AToken (exported)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    resolveA2AOrganizationCredentialsByDomainMock.mockReset();
    resolveA2AOrganizationMetadataByDomainMock.mockReset();
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue(null);
    resolveA2AOrganizationMetadataByIdMock.mockReset();
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue(null);
    isOrgMemberForA2AMock.mockReset();
    isOrgMemberForA2AMock.mockResolvedValue(true);
    process.env = { ...originalEnv, NODE_ENV: "production" };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function signToken(
    secret: string,
    claims: Record<string, unknown>,
    exp: string | number = "15m",
    alg: "HS256" | "HS384" | "HS512" = "HS256",
  ): Promise<string> {
    return new jose.SignJWT(claims)
      .setProtectedHeader({ alg })
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(new TextEncoder().encode(secret));
  }

  it.each([
    ["HS256", true],
    ["HS384", false],
    ["HS512", false],
  ] as const)(
    "verifies shared-secret tokens only with HS256 (%s)",
    async (alg, accepted) => {
      process.env.A2A_SECRET = "shared-global-secret";
      const { verifyA2AToken } = await import("./server.js");
      const token = await signToken(
        "shared-global-secret",
        { sub: "alice@example.test" },
        "15m",
        alg,
      );

      const result = await verifyA2AToken(token);

      expect(result).toEqual({
        email: accepted ? "alice@example.test" : null,
        orgDomain: null,
      });
    },
  );

  it.each([
    ["HS256", true],
    ["HS384", false],
    ["HS512", false],
  ] as const)(
    "verifies explicit-secret tokens only with HS256 (%s)",
    async (alg, accepted) => {
      process.env.A2A_SECRET = "unused-deployment-test-secret";
      const { verifyA2AToken } = await import("./server.js");
      const token = await signToken(
        "explicit-test-secret",
        { sub: "alice@example.test" },
        "15m",
        alg,
      );

      await expect(
        verifyA2AToken(token, undefined, {
          verificationSecret: "explicit-test-secret",
        }),
      ).resolves.toEqual({
        email: accepted ? "alice@example.test" : null,
        orgDomain: null,
      });
    },
  );

  it("requires the route-specific audience when a scoped route opts in", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    delete process.env.APP_URL;
    delete process.env.URL;
    delete process.env.DEPLOY_URL;
    delete process.env.BETTER_AUTH_URL;
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    const { verifyA2AToken } = await import("./server.js");
    const event = {
      headers: { host: "dispatch.example.test", "x-forwarded-proto": "https" },
    };
    const options = {
      routePrefix: "/_agent-native/org/apps",
      requireAudience: true,
    };

    await expect(
      verifyA2AToken(
        await signToken("shared-global-secret", { sub: "alice@builder.io" }),
        event,
        options,
      ),
    ).resolves.toEqual({ email: null, orgDomain: null });
    await expect(
      verifyA2AToken(
        await signToken("shared-global-secret", {
          sub: "alice@builder.io",
          aud: "https://other.example.test/_agent-native/org/apps",
        }),
        event,
        options,
      ),
    ).resolves.toEqual({ email: null, orgDomain: null });
    await expect(
      verifyA2AToken(
        await signToken("shared-global-secret", {
          sub: "alice@builder.io",
          aud: "https://dispatch.example.test/_agent-native/org/apps",
        }),
        event,
        options,
      ),
    ).resolves.toEqual({ email: "alice@builder.io", orgDomain: null });
  });

  it("rejects MCP connect and MCP OAuth tokens signed with the same secret", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    const { verifyA2AToken } = await import("./server.js");
    const connectToken = await signToken("shared-global-secret", {
      sub: "alice@example.test",
      scope: "mcp-connect",
      jti: "connect-jti",
      org_id: "org-example",
    });
    const oauthToken = await signToken("shared-global-secret", {
      typ: "agent-native-mcp-oauth",
      sub: "alice@example.test",
      org_id: "org-example",
      client_id: "agent-native-connect",
    });

    await expect(verifyA2AToken(connectToken)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    await expect(verifyA2AToken(oauthToken)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
  });

  it.each([
    ["HS256", true],
    ["HS384", false],
    ["HS512", false],
  ] as const)(
    "verifies org-secret tokens only with HS256 (%s)",
    async (alg, accepted) => {
      delete process.env.A2A_SECRET;
      resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
        orgId: "org-builder",
        orgDomain: "builder.io",
        secret: "org-a2a-secret",
      });
      const { verifyA2AToken } = await import("./server.js");
      const token = await signToken(
        "org-a2a-secret",
        { sub: "bob@builder.io", org_domain: "builder.io" },
        "15m",
        alg,
      );

      const result = await verifyA2AToken(token);

      expect(
        resolveA2AOrganizationCredentialsByDomainMock,
      ).toHaveBeenCalledWith("builder.io");
      expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
      expect(result).toEqual(
        accepted
          ? {
              email: null,
              orgDomain: "builder.io",
              orgId: "org-builder",
              identityAssurance: "organization",
            }
          : { email: null, orgDomain: null },
      );
    },
  );

  it("accepts opted-in member delegation only for a current organization member", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-a2a-secret", {
      typ: "agent-native-org-member-delegation",
      sub: "owner@builder.io",
      org_domain: "builder.io",
      aud: "https://receiver.example",
      jti: "delegation-jti",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "owner@builder.io",
      orgDomain: "builder.io",
      orgId: "org-builder",
      identityAssurance: "org-member",
    });
    expect(isOrgMemberForA2AMock).toHaveBeenCalledWith(
      "org-builder",
      "owner@builder.io",
      undefined,
    );
  });

  it("rejects HS512-signed org-member delegation assertions", async () => {
    delete process.env.A2A_SECRET;
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken(
      "org-a2a-secret",
      {
        typ: "agent-native-org-member-delegation",
        sub: "owner@builder.io",
        org_domain: "builder.io",
        aud: "https://receiver.example",
        jti: "delegation-jti",
      },
      "15m",
      "HS512",
    );

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects an org-member token for a different audience before membership lookup", async () => {
    delete process.env.A2A_SECRET;
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-a2a-secret", {
      typ: "agent-native-org-member-delegation",
      sub: "owner@builder.io",
      org_domain: "builder.io",
      aud: "https://another-receiver.example",
      jti: "delegation-jti",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects an expired org-member token before membership lookup", async () => {
    delete process.env.A2A_SECRET;
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken(
      "org-a2a-secret",
      {
        typ: "agent-native-org-member-delegation",
        sub: "owner@builder.io",
        org_domain: "builder.io",
        aud: "https://receiver.example",
        jti: "delegation-jti",
      },
      Math.floor(Date.now() / 1_000) - 60,
    );

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("keeps member delegation organization-only when the owner has not opted in", async () => {
    delete process.env.A2A_SECRET;
    process.env.APP_URL = "https://receiver.example";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: false,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-a2a-secret", {
      typ: "agent-native-org-member-delegation",
      sub: "owner@builder.io",
      org_domain: "builder.io",
      aud: "https://receiver.example",
      jti: "delegation-jti",
    });

    await expect(verifyA2AToken(token)).resolves.toMatchObject({
      email: null,
      orgDomain: "builder.io",
      orgId: "org-builder",
      identityAssurance: "organization",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("keeps delegation organization-only when the asserted email is no longer a member", async () => {
    delete process.env.A2A_SECRET;
    process.env.APP_URL = "https://receiver.example";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-builder",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
      a2aMemberDelegationEnabled: true,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-a2a-secret", {
      typ: "agent-native-org-member-delegation",
      sub: "former-member@builder.io",
      org_domain: "builder.io",
      aud: "https://receiver.example",
      jti: "delegation-jti",
    });

    await expect(verifyA2AToken(token)).resolves.toMatchObject({
      email: null,
      orgDomain: "builder.io",
      orgId: "org-builder",
      identityAssurance: "organization",
    });
  });

  it("rejects member-delegation tokens signed with the deployment secret", async () => {
    process.env.A2A_SECRET = "deployment-secret";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("deployment-secret", {
      typ: "agent-native-org-member-delegation",
      sub: "owner@builder.io",
      org_domain: "builder.io",
      jti: "delegation-jti",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("binds a domain-only org-secret token to the receiver's local org id", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-receiver",
      orgDomain: "builder.io",
      secret: "org-a2a-secret",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-a2a-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
    });

    await expect(
      verifyA2AToken(token, undefined, {
        globalSecretOnly: true,
        verificationSecret: "org-a2a-secret",
      }),
    ).resolves.toEqual({
      email: null,
      orgDomain: "builder.io",
      orgId: "org-receiver",
      identityAssurance: "organization",
    });
  });

  it("rejects an org-secret token whose signed org_id differs from its domain org", async () => {
    delete process.env.A2A_SECRET;
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce({
      orgId: "org-evil",
      orgDomain: "evil.example",
      secret: "org-evil-secret",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("org-evil-secret", {
      sub: "alice@acme",
      org_domain: "evil.example",
      org_id: "org-acme",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects a token whose signature matches no candidate secret", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValueOnce(null);
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("some-other-secret", {
      sub: "mallory@builder.io",
      org_domain: "builder.io",
    });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: null, orgDomain: null });
  });

  it("rejects an expired token", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken(
      "shared-global-secret",
      { sub: "alice@builder.io" },
      Math.floor(Date.now() / 1000) - 60,
    );

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: null, orgDomain: null });
  });

  it("returns null identity when no secret is configured", async () => {
    delete process.env.A2A_SECRET;
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("anything", { sub: "alice@builder.io" });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: null, orgDomain: null });
  });

  it("does not throw on a malformed token", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    const { verifyA2AToken } = await import("./server.js");

    const result = await verifyA2AToken("not-a-jwt");

    expect(result).toEqual({ email: null, orgDomain: null });
  });

  it("rejects a correctly-signed token whose aud targets another service (no derivable audience)", async () => {
    // The signature is valid, but the token was minted for a different
    // receiver. With no APP_URL/URL and no request event, this receiver can't
    // derive its own audience — it must fail closed rather than accept a
    // foreign-audience token just because the shared secret matches.
    process.env.A2A_SECRET = "shared-global-secret";
    delete process.env.APP_URL;
    delete process.env.URL;
    delete process.env.DEPLOY_URL;
    delete process.env.BETTER_AUTH_URL;
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "mallory@builder.io",
      aud: "https://attacker.example",
    });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: null, orgDomain: null });
  });

  it("still accepts a token WITHOUT an aud claim when no audience can be derived", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    delete process.env.APP_URL;
    delete process.env.URL;
    delete process.env.DEPLOY_URL;
    delete process.env.BETTER_AUTH_URL;
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
    });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: "alice@builder.io", orgDomain: null });
  });

  it("accepts a token whose aud matches the receiver's derived audience", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://receiver.example/";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://receiver.example",
    });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: "alice@builder.io", orgDomain: null });
  });

  it("returns an exact org id claim without changing legacy token results", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
      org_id: "org-builder",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: "builder.io",
      orgId: "org-builder",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("binds domain-only global tokens to local organization metadata without receiver membership", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: "builder.io",
      orgId: "org-builder",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("reads the channel requester only for a chat channel's shared account", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const channelToken = await signToken("shared-global-secret", {
      sub: "integration@slack",
      org_domain: "builder.io",
      channel_requester: " Alice@Builder.io ",
    });
    const personToken = await signToken("shared-global-secret", {
      sub: "bob@builder.io",
      org_domain: "builder.io",
      channel_requester: "alice@builder.io",
    });
    const unboundToken = await signToken("shared-global-secret", {
      sub: "integration@slack",
      channel_requester: "alice@builder.io",
    });

    await expect(verifyA2AToken(channelToken)).resolves.toEqual({
      email: "integration@slack",
      orgDomain: "builder.io",
      orgId: "org-builder",
      channelRequester: "alice@builder.io",
    });
    await expect(verifyA2AToken(personToken)).resolves.toEqual({
      email: "bob@builder.io",
      orgDomain: "builder.io",
      orgId: "org-builder",
    });
    await expect(verifyA2AToken(unboundToken)).resolves.not.toHaveProperty(
      "channelRequester",
    );
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("binds ID-only global tokens to local organization metadata without receiver membership", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationMetadataByIdMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: null,
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_id: "org-builder",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: null,
      orgId: "org-builder",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("rejects a globally signed org id that does not match its resolved domain", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "org-builder",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
      org_id: "org-evil",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("keeps a global org claim unavailable when local metadata cannot be read", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationMetadataByDomainMock.mockRejectedValueOnce(
      new Error("database unavailable"),
    );
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
    });

    await expect(verifyA2AToken(token)).rejects.toMatchObject({
      name: "A2AIdentityVerificationUnavailableError",
    });
    expect(isOrgMemberForA2AMock).not.toHaveBeenCalled();
  });

  it("exposes verified claims only to an explicit caller", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    isOrgMemberForA2AMock.mockResolvedValueOnce(false);
    resolveA2AOrganizationMetadataByDomainMock.mockResolvedValue({
      orgId: "dispatch-org-1",
      orgDomain: "builder.io",
    });
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      org_domain: "builder.io",
      app_id: "slides",
      scope: "organization-federation",
      org_id: "dispatch-org-1",
      org_name: "Example Org",
      org_role: "owner",
    });

    await expect(
      verifyA2AToken(token, undefined, { includeClaims: true }),
    ).resolves.toMatchObject({
      email: "alice@builder.io",
      orgId: "dispatch-org-1",
      claims: expect.objectContaining({
        app_id: "slides",
        scope: "organization-federation",
      }),
    });
  });

  it("can restrict verification to the deployment-wide secret", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    resolveA2AOrganizationCredentialsByDomainMock.mockResolvedValue({
      orgId: "org-example",
      orgDomain: "example.com",
      secret: "org-only-secret",
    });
    const { verifyA2AToken } = await import("./server.js");
    const orgToken = await signToken("org-only-secret", {
      sub: "alice@builder.io",
      org_domain: "example.com",
    });

    await expect(
      verifyA2AToken(orgToken, undefined, { globalSecretOnly: true }),
    ).resolves.toEqual({ email: null, orgDomain: null });
    expect(
      resolveA2AOrganizationCredentialsByDomainMock,
    ).not.toHaveBeenCalled();
  });

  it("binds a path-mounted receiver to its app base path", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://workspace.example/dispatch";
    process.env.APP_BASE_PATH = "/slides";
    const { verifyA2AToken } = await import("./server.js");
    const scopedToken = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://workspace.example/slides",
    });
    const originToken = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://workspace.example",
    });

    await expect(verifyA2AToken(scopedToken)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: null,
    });
    await expect(verifyA2AToken(originToken)).resolves.toEqual({
      email: null,
      orgDomain: null,
    });
  });

  it("uses the configured Vite base path when validating a mounted receiver", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://workspace.example";
    delete process.env.APP_BASE_PATH;
    process.env.VITE_APP_BASE_PATH = "/dispatch";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://workspace.example/dispatch",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: null,
    });
  });

  it("preserves the app URL path when no receiver base path is configured", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://workspace.example/workspace";
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://workspace.example/workspace",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: null,
    });
  });

  it("preserves an explicit receiver base path ending in /a2a", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://workspace.example";
    process.env.APP_BASE_PATH = "/tools/a2a";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "alice@builder.io",
      aud: "https://workspace.example/tools/a2a",
    });

    await expect(verifyA2AToken(token)).resolves.toEqual({
      email: "alice@builder.io",
      orgDomain: null,
    });
  });

  it("rejects a token whose aud does not match the receiver's derived audience", async () => {
    process.env.A2A_SECRET = "shared-global-secret";
    process.env.APP_URL = "https://receiver.example";
    const { verifyA2AToken } = await import("./server.js");
    const token = await signToken("shared-global-secret", {
      sub: "mallory@builder.io",
      aud: "https://attacker.example",
    });

    const result = await verifyA2AToken(token);

    expect(result).toEqual({ email: null, orgDomain: null });
  });
});

async function mountedAgentCardHandler(
  config: A2AConfig,
  routePrefix?: string,
): Promise<(event: any) => any> {
  const { mountA2A } = await import("./server.js");
  const app = { routes: [] as Array<{ path: string; handler: any }> };
  mountA2A(app, config, routePrefix);
  const route = app.routes.find(
    (entry) => entry.path === "/.well-known/agent-card.json",
  );
  if (!route) throw new Error("A2A agent card route was not mounted");
  return route.handler;
}

async function mountedA2AHandler(
  config: A2AConfig,
  routePrefix = "/_agent-native",
): Promise<(event: any) => any> {
  const { mountA2A } = await import("./server.js");
  const app = { routes: [] as Array<{ path: string; handler: any }> };
  mountA2A(app, config, routePrefix);
  const route = app.routes.find((entry) => entry.path === `${routePrefix}/a2a`);
  if (!route) throw new Error("A2A route was not mounted");
  return route.handler;
}

async function mountedA2AProcessorHandler(
  config: A2AConfig,
): Promise<(event: any) => any> {
  const { mountA2A } = await import("./server.js");
  const app = { routes: [] as Array<{ path: string; handler: any }> };
  mountA2A(app, config);
  const route = app.routes.find(
    (entry) => entry.path === "/_agent-native/a2a/_process-task",
  );
  if (!route) throw new Error("A2A processor route was not mounted");
  return route.handler;
}

async function mountedA2AApprovalHandler(
  config: A2AConfig,
): Promise<(event: any) => any> {
  const { mountA2A } = await import("./server.js");
  const app = { routes: [] as Array<{ path: string; handler: any }> };
  mountA2A(app, config);
  const route = app.routes.find(
    (entry) => entry.path === "/_agent-native/a2a/approvals",
  );
  if (!route) throw new Error("A2A approval route was not mounted");
  return route.handler;
}

type PeerEvent = {
  method: string;
  headers: Record<string, string>;
  path: string;
  context: Record<string, unknown>;
  body: unknown;
  node?: {
    req: {
      headers: Record<string, string>;
      socket: { remoteAddress: string };
    };
  };
  _status?: number;
};

function peerEvent(
  remoteAddress: string,
  headers: Record<string, string>,
  body: unknown = { jsonrpc: "2.0", id: 1, method: "tasks/get", params: {} },
): PeerEvent {
  const allHeaders = { host: "localhost:8080", ...headers };
  return {
    method: "POST",
    headers: allHeaders,
    path: "/",
    context: {},
    body,
    node: { req: { headers: allHeaders, socket: { remoteAddress } } },
  };
}

function postEvent(headers: Record<string, string>): any {
  return {
    method: "POST",
    headers,
    path: "/",
    context: {},
    body: { jsonrpc: "2.0", id: 1, method: "tasks/get", params: {} },
  };
}
