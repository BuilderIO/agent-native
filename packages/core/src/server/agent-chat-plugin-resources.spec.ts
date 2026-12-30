import { createApp, H3Event } from "h3";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getDbExec } from "../db/client.js";
import { AGENT_CHAT_THREAD_ABSENCE_HEADER } from "../shared/agent-chat.js";
import { ForbiddenError } from "../sharing/access.js";
import { createChatScriptEntries } from "./agent-chat/script-entries.js";
import { registerAgentContextAgentFilter } from "./agent-context-agents.js";

const mocks = vi.hoisted(() => ({
  ensurePersonalDefaults: vi.fn(async () => undefined),
  resourceGetByPath: vi.fn(),
  resourceList: vi.fn(),
  resourceListAllOwners: vi.fn(async () => []),
  resourceListAccessible: vi.fn(),
  resourceGet: vi.fn(),
  resourcePut: vi.fn(async () => undefined),
  discoverAgents: vi.fn(async () => []),
  getWorkspaceAppProfile: vi.fn(async () => null),
  loadAgentsBundle: vi.fn(async () => ({
    workspaceAgentsMd: "",
    agentsMd: "",
    skills: {},
  })),
  generateSkillsPromptBlock: vi.fn(() => ""),
  getRuntimeSkillsForUser: vi.fn(),
  getEnabledSkillLabsForUser: vi.fn(),
  getSession: vi.fn(),
}));

const routeHarness = vi.hoisted(() => ({
  initPromises: [] as Promise<void>[],
}));

const threadStoreMocks = vi.hoisted(() => ({
  forkThread: vi.fn(),
  listThreads: vi.fn(),
  searchThreads: vi.fn(),
  mutateThreadQueuedMessages: vi.fn(),
  resolveThreadAccess: vi.fn(),
  updateThreadData: vi.fn(),
}));

const runStoreMocks = vi.hoisted(() => ({
  listRunsForThread: vi.fn(),
}));

const setupGateMocks = vi.hoisted(() => ({
  requireAgentChatAiSetup: vi.fn(async (..._args: unknown[]) => undefined),
}));

const queueDrainHarness = vi.hoisted(() => ({
  schedule: vi.fn(),
}));

const handlerHarness = vi.hoisted(() => ({
  options: [] as Array<{
    actions: Record<string, unknown>;
    disableAutomaticContextPrefetch?: boolean;
    initialToolNames?: string[];
    reasoningEffort?: string;
    systemPrompt: (event: unknown) => Promise<string>;
  }>,
}));

vi.mock("../agent/production-agent.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/production-agent.js")>();
  return {
    ...actual,
    createProductionAgentHandler: (
      options: Parameters<typeof actual.createProductionAgentHandler>[0],
    ) => {
      handlerHarness.options.push(options as never);
      return actual.createProductionAgentHandler(options);
    },
  };
});

function runtimeSkillsFromBundle(bundle: { skills?: Record<string, any> }) {
  return Object.values(bundle.skills ?? {}).filter(
    (skill: any) => skill?.meta?.scope !== "dev",
  );
}

vi.mock("../resources/store.js", () => ({
  SHARED_OWNER: "__shared__",
  WORKSPACE_OWNER: "__workspace__",
  organizationIdFromResourceOwner: (owner: string) =>
    owner.startsWith("__organization__:")
      ? decodeURIComponent(owner.slice("__organization__:".length))
      : null,
  sharedResourceOwner: (orgId?: string | null) =>
    orgId ? `__organization__:${encodeURIComponent(orgId)}` : "__shared__",
  workspaceResourceOwner: (orgId?: string | null) =>
    orgId
      ? `__workspace__:__organization__:${encodeURIComponent(orgId)}`
      : "__workspace__",
  isWorkspaceResourceOwner: (owner: string) =>
    owner === "__workspace__" || owner.startsWith("__workspace__:"),
  ensurePersonalDefaults: (...args: any[]) =>
    mocks.ensurePersonalDefaults(...args),
  resourceGetByPath: (...args: any[]) => mocks.resourceGetByPath(...args),
  resourceList: (...args: any[]) => mocks.resourceList(...args),
  resourceListAllOwners: (...args: any[]) =>
    mocks.resourceListAllOwners(...args),
  resourceListAccessible: (...args: any[]) =>
    mocks.resourceListAccessible(...args),
  // The prompt reads skills by layer; split the flat fixture by owner.
  resourceListAccessibleLayers: async (...args: any[]) => {
    const rows: Array<{ owner: string }> =
      (await mocks.resourceListAccessible(...args)) ?? [];
    const isWorkspace = (owner: string) =>
      owner === "__workspace__" || owner.startsWith("__workspace__:");
    return {
      personal: rows.filter((row) => row.owner === args[0]),
      organization: rows.filter(
        (row) => row.owner !== args[0] && !isWorkspace(row.owner),
      ),
      workspace: rows.filter((row) => isWorkspace(row.owner)),
    };
  },
  resourceGet: (...args: any[]) => mocks.resourceGet(...args),
  resourceGetMany: (ids: string[], options?: unknown) =>
    Promise.all(ids.map((id) => mocks.resourceGet(id, options))),
  resourceGetManySettled: (ids: string[], options?: unknown) =>
    Promise.allSettled(ids.map((id) => mocks.resourceGet(id, options))),
  withResourceReadSnapshot: (
    _owners: unknown,
    _paths: unknown,
    read: () => Promise<unknown>,
  ) => read(),
  resourcePut: (...args: any[]) => mocks.resourcePut(...args),
}));

vi.mock("../resources/skill-choices.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../resources/skill-choices.js")>()),
  readSkillChoices: async () => ({ switches: {}, marks: {} }),
}));

vi.mock("./agent-discovery.js", () => ({
  discoverAgents: (...args: any[]) => mocks.discoverAgents(...args),
  discoverAgentsWithDirectoryStatus: async (...args: any[]) => ({
    agents: await mocks.discoverAgents(...args),
    directory: { status: "available" },
  }),
  getWorkspaceAppProfile: (...args: any[]) =>
    mocks.getWorkspaceAppProfile(...args),
}));

vi.mock("./agents-bundle.js", () => ({
  loadAgentsBundle: (...args: any[]) => mocks.loadAgentsBundle(...args),
  generateSkillsPromptBlock: (...args: any[]) =>
    mocks.generateSkillsPromptBlock(...args),
  getRuntimeSkillsForUser: (...args: any[]) =>
    mocks.getRuntimeSkillsForUser(...args),
  getEnabledSkillLabsForUser: (...args: any[]) =>
    mocks.getEnabledSkillLabsForUser(...args),
  getRuntimeSkills: (bundle: any) => runtimeSkillsFromBundle(bundle),
}));

vi.mock("./framework-request-handler.js", () => ({
  awaitBootstrap: () => Promise.resolve(),
  getH3App: (nitroApp: { h3App: ReturnType<typeof createApp> }) => ({
    use(
      path: string,
      handler: Parameters<ReturnType<typeof createApp>["use"]>[1],
    ) {
      if (path.endsWith("/runs"))
        return nitroApp.h3App.all(`${path}/**`, handler);
      return nitroApp.h3App.use(path, handler);
    },
  }),
  markDefaultPluginProvided: vi.fn(),
  trackPluginInit: (_nitroApp: unknown, initPromise: Promise<void>) => {
    routeHarness.initPromises.push(initPromise);
  },
}));

vi.mock("./auth.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth.js")>()),
  getSession: (...args: any[]) => mocks.getSession(...args),
}));

vi.mock("../chat-threads/store.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../chat-threads/store.js")>();
  return {
    ...actual,
    forkThread: (...args: any[]) => threadStoreMocks.forkThread(...args),
    listThreads: (...args: any[]) => threadStoreMocks.listThreads(...args),
    searchThreads: (...args: any[]) => threadStoreMocks.searchThreads(...args),
    mutateThreadQueuedMessages: (...args: any[]) =>
      threadStoreMocks.mutateThreadQueuedMessages(...args),
    resolveThreadAccess: (...args: any[]) =>
      threadStoreMocks.resolveThreadAccess(...args),
    updateThreadData: (...args: any[]) =>
      threadStoreMocks.updateThreadData(...args),
  };
});

vi.mock("../agent/run-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../agent/run-store.js")>();
  return {
    ...actual,
    listRunsForThread: (...args: any[]) =>
      runStoreMocks.listRunsForThread(...args),
  };
});

vi.mock("./agent-chat-ai-setup.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./agent-chat-ai-setup.js")>()),
  requireAgentChatAiSetup: (...args: unknown[]) =>
    setupGateMocks.requireAgentChatAiSetup(...args),
}));

vi.mock("./queued-submission-inbox-drain.js", () => ({
  scheduleQueuedSubmissionInboxDrain: (...args: unknown[]) =>
    queueDrainHarness.schedule(...args),
}));

import {
  createAgentChatPlugin,
  disabledGroupsForA2APrompt,
  loadResourcesForPrompt,
  type AgentChatPluginOptions,
} from "./agent-chat-plugin.js";
import {
  promptResourceManifestSections,
  registerPromptContextProvider,
} from "./agent-chat/prompt-resources.js";
import {
  getRequestContext,
  getRequestOrgId,
  runWithRequestContext,
} from "./request-context.js";

const resourcesById = new Map([
  [
    "instructions_guardrails",
    {
      id: "instructions_guardrails",
      path: "instructions/guardrails.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content: "# Workspace Guardrails\n\nProtect customer data.",
    },
  ],
  [
    "shared_instructions_guardrails",
    {
      id: "shared_instructions_guardrails",
      path: "instructions/guardrails.md",
      owner: "__shared__",
      mimeType: "text/markdown",
      content: "# Organization Guardrails\n\nNarrow workspace guardrails.",
    },
  ],
  [
    "personal_instructions_guardrails",
    {
      id: "personal_instructions_guardrails",
      path: "instructions/guardrails.md",
      owner: "user@example.test",
      mimeType: "text/markdown",
      content: "# Personal Guardrails\n\nPrefer concise local overrides.",
    },
  ],
  [
    "context_brand",
    {
      id: "context_brand",
      path: "context/brand.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content:
        "# Brand Guidelines\n\nUse direct language and keep claims grounded.",
    },
  ],
  [
    "context_messaging",
    {
      id: "context_messaging",
      path: "context/messaging.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content:
        "---\ntitle: Messaging\ndescription: Core value props and proof points.\n---\n\n# Messaging",
    },
  ],
  [
    "skills_company_voice",
    {
      id: "skills_company_voice",
      path: "skills/company-voice/SKILL.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content:
        "---\nname: company-voice\ndescription: Workspace voice default.\n---\n\n# Company Voice",
    },
  ],
  [
    "skills_dev_only",
    {
      id: "skills_dev_only",
      path: "skills/dev-only/SKILL.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content:
        "---\nname: dev-only\ndescription: Development-only workflow.\nscope: dev\n---\n\n# Dev Only",
    },
  ],
  [
    "shared_skills_company_voice",
    {
      id: "shared_skills_company_voice",
      path: "skills/company-voice/SKILL.md",
      owner: "__shared__",
      mimeType: "text/markdown",
      content:
        "---\nname: company-voice\ndescription: Organization voice override.\n---\n\n# Company Voice",
    },
  ],
  [
    "personal_skills_company_voice",
    {
      id: "personal_skills_company_voice",
      path: "skills/company-voice/SKILL.md",
      owner: "user@example.test",
      mimeType: "text/markdown",
      content:
        "---\nname: company-voice\ndescription: Personal voice override.\n---\n\n# Company Voice",
    },
  ],
  [
    "lab_required_skill",
    {
      id: "lab_required_skill",
      path: "skills/lab-required/SKILL.md",
      owner: "__shared__",
      mimeType: "text/markdown",
      content:
        "---\nname: lab-required\ndescription: Requires an enabled Lab.\nrequires-lab: reports.preview\n---\n\n# Lab Required",
    },
  ],
]);

function meta(id: string) {
  const resource = resourcesById.get(id);
  if (!resource) throw new Error(`Missing test resource ${id}`);
  const { content, ...rest } = resource;
  return rest;
}

beforeEach(() => {
  vi.clearAllMocks();
  routeHarness.initPromises.length = 0;
  handlerHarness.options.length = 0;
  threadStoreMocks.mutateThreadQueuedMessages.mockReset();
  threadStoreMocks.resolveThreadAccess.mockReset();
  threadStoreMocks.updateThreadData.mockReset();
  threadStoreMocks.updateThreadData.mockResolvedValue(true);
  runStoreMocks.listRunsForThread.mockReset();
  runStoreMocks.listRunsForThread.mockResolvedValue([]);
  queueDrainHarness.schedule.mockReset();
  mocks.getSession.mockResolvedValue(null);
  mocks.getWorkspaceAppProfile.mockReset().mockResolvedValue(null);
  mocks.loadAgentsBundle.mockResolvedValue({
    workspaceAgentsMd: "",
    agentsMd: "",
    skills: {},
  });
  mocks.generateSkillsPromptBlock.mockReturnValue("");
  mocks.getRuntimeSkillsForUser.mockImplementation(
    (bundle: { skills?: Record<string, any> }, userEmail?: string) =>
      runtimeSkillsFromBundle(bundle).filter(
        (skill: any) =>
          !skill.meta.requiresLab || userEmail === "enabled@example.test",
      ),
  );
  mocks.getEnabledSkillLabsForUser.mockResolvedValue(new Set());
  mocks.resourceGetByPath.mockImplementation(async (owner, path) => {
    if (owner === "__workspace__" && path === "AGENTS.md") {
      return { content: "# Workspace Instructions\n\nUse global context." };
    }
    if (owner === "__shared__" && path === "AGENTS.md") {
      return {
        content: "# Organization Instructions\n\nOverride workspace defaults.",
      };
    }
    if (owner === "user@example.test" && path === "AGENTS.md") {
      return {
        content: "# Personal Instructions\n\nOverride organization defaults.",
      };
    }
    if (owner === "__shared__" && path === "LEARNINGS.md") {
      return { content: "# Learnings\n\n- Prefer concise updates." };
    }
    if (owner === "user@example.test" && path === "memory/MEMORY.md") {
      return { content: "# Memory Index\n\n" };
    }
    return null;
  });
  mocks.resourceList.mockImplementation(async (owner, prefix) => {
    if (owner === "__workspace__") {
      if (prefix === "instructions/") {
        return [meta("instructions_guardrails")];
      }
      if (prefix === "skills/") {
        return [meta("skills_company_voice"), meta("skills_dev_only")];
      }
      return [
        {
          id: "workspace_agents",
          path: "AGENTS.md",
          mimeType: "text/markdown",
          owner,
        },
        meta("instructions_guardrails"),
        meta("skills_company_voice"),
        meta("skills_dev_only"),
        meta("context_brand"),
        meta("context_messaging"),
      ];
    }
    if (owner === "user@example.test") {
      if (prefix === "instructions/") {
        return [meta("personal_instructions_guardrails")];
      }
      if (prefix === "skills/") {
        return [meta("personal_skills_company_voice")];
      }
      return [
        { id: "personal_agents", path: "AGENTS.md", mimeType: "text/markdown" },
        meta("personal_instructions_guardrails"),
        meta("personal_skills_company_voice"),
      ];
    }
    if (owner !== "__shared__") return [];
    if (prefix === "instructions/") {
      return [meta("shared_instructions_guardrails")];
    }
    if (prefix === "skills/") {
      return [meta("shared_skills_company_voice")];
    }
    return [
      { id: "shared_agents", path: "AGENTS.md", mimeType: "text/markdown" },
      meta("shared_instructions_guardrails"),
      meta("shared_skills_company_voice"),
    ];
  });
  mocks.resourceListAccessible.mockResolvedValue([
    meta("skills_company_voice"),
    meta("skills_dev_only"),
    meta("shared_skills_company_voice"),
    meta("personal_skills_company_voice"),
  ]);
  mocks.resourceGet.mockImplementation(async (id) => resourcesById.get(id));
});

describe("agent chat thread read route", () => {
  it("returns SQL lifecycle rows only after thread access and scopes them to stored run IDs", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-run-lifecycle-projection";
    const thread = {
      id: threadId,
      scope: null,
      threadData: JSON.stringify({
        messages: [
          { message: { role: "user", metadata: { runId: "run-of-prompt" } } },
          { message: { role: "assistant", metadata: { runId: "run-reply" } } },
        ],
        agentKit: {
          runs: [
            { id: "run-projected" },
            { id: "run-missing-from-sql" },
            { id: "run-projected" },
          ],
        },
      }),
      messageCount: 0,
      title: "Thread",
      preview: "",
    };
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    runStoreMocks.listRunsForThread.mockResolvedValue([
      {
        id: "run-projected",
        status: "errored",
        startedAt: 1000,
        completedAt: 2000,
        errorCode: "run_timeout",
        abortReason: null,
        terminalReason: "run_timeout",
        threadProjectionErrorCode: "tool_call_journal_unreadable",
      },
    ]);

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${threadId}`,
      { userEmail: "user@example.test", orgId: "org-lifecycle" },
    );

    expect(response.status).toBe(200);
    const result = await response.json();
    expect(threadStoreMocks.resolveThreadAccess).toHaveBeenCalledWith(
      "user@example.test",
      threadId,
      "viewer",
      expect.objectContaining({ orgId: expect.any(String) }),
    );
    expect(runStoreMocks.listRunsForThread).toHaveBeenCalledWith(threadId, {
      runIds: ["run-projected", "run-missing-from-sql", "run-reply"],
    });
    expect(result.runLifecycles).toEqual({
      queriedRunIds: ["run-projected", "run-missing-from-sql", "run-reply"],
      runs: [
        {
          id: "run-projected",
          status: "errored",
          startedAt: 1000,
          completedAt: 2000,
          errorCode: "run_timeout",
          abortReason: null,
          terminalReason: "run_timeout",
          threadProjectionErrorCode: "tool_call_journal_unreadable",
        },
      ],
    });
  });

  it("does not query lifecycle rows when the requester cannot read the thread", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(null);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/thread-not-readable",
      { userEmail: "user@example.test" },
    );

    expect(response.status).toBe(404);
    expect(runStoreMocks.listRunsForThread).not.toHaveBeenCalled();
  });
});

async function mountResourceRoutes(options?: {
  threadAccessScope?: AgentChatPluginOptions["threadAccessScope"];
  appId?: string;
  actions?: AgentChatPluginOptions["actions"];
  mentionProviders?: AgentChatPluginOptions["mentionProviders"];
  resolveOrgId?: (
    event: unknown,
  ) => string | null | undefined | Promise<string | null | undefined>;
}) {
  const h3App = createApp();
  createAgentChatPlugin({
    actions: options?.actions ?? (() => ({})),
    appId: options?.appId,
    threadAccessScope: "aggregate",
    a2aAgentDelegation: false,
    frameworkTools: "minimal",
    leanPrompt: true,
    mcp: { enabled: false },
    ...options,
  })({
    h3App,
    hooks: { hook: vi.fn() },
  });
  const initPromise = routeHarness.initPromises.at(-1);
  if (!initPromise) throw new Error("Agent chat routes did not initialize");
  await initPromise;
  return h3App;
}

// The first mount runs the plugin's one-time store migrations against the
// worker's PGlite database. That cold start costs ~25 s on a slow machine, so
// left inside the first test it uses up that test's 30 s budget. When it runs
// out, the abandoned mount keeps consuming the next tests' one-shot mocks.
beforeAll(async () => {
  await mountResourceRoutes();
}, 120_000);

async function fetchWithRequestContext(
  h3App: ReturnType<typeof createApp>,
  path: string,
  context: { userEmail?: string; orgId?: string; orgScope?: "personal" },
  init?: RequestInit,
) {
  return runWithRequestContext(context, () =>
    h3App.fetch(new Request(`http://example.test${path}`, init)),
  );
}

describe("agent profile lookup timing", () => {
  it("does not wait for the profile read before registering chat routes", async () => {
    let releaseProfile!: (profile: { description: string } | null) => void;
    const pendingProfile = new Promise<{ description: string } | null>(
      (resolve) => {
        releaseProfile = resolve;
      },
    );
    mocks.getWorkspaceAppProfile.mockReturnValueOnce(pendingProfile as any);

    const h3App = createApp();
    const handlerCountBefore = handlerHarness.options.length;
    createAgentChatPlugin({
      actions: () => ({}),
      appId: "qr",
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: { hook: vi.fn() },
    });
    const initPromise = routeHarness.initPromises.at(-1);
    expect(initPromise).toBeDefined();

    const initialization = await Promise.race([
      initPromise!.then(() => "ready" as const),
      new Promise<"blocked">((resolve) =>
        setTimeout(() => resolve("blocked"), 1_000),
      ),
    ]);
    releaseProfile(null);

    expect(initialization).toBe("ready");
    expect(mocks.getWorkspaceAppProfile).not.toHaveBeenCalled();
    expect(handlerHarness.options.length).toBeGreaterThan(handlerCountBefore);
  });

  it("resolves the public card profile on the card request", async () => {
    const h3App = await mountResourceRoutes({ appId: "qr" });
    expect(mocks.getWorkspaceAppProfile).not.toHaveBeenCalled();
    mocks.getWorkspaceAppProfile.mockResolvedValueOnce({
      description: "QR app profile",
    });

    const response = await h3App.fetch(
      new Request("https://qr.example/.well-known/agent-card.json"),
    );
    const card = await response.json();

    expect(response.status).toBe(200);
    expect(card.description).toBe("QR app profile");
    expect(mocks.getWorkspaceAppProfile).toHaveBeenCalledWith("qr");
  });
});

describe("A2A prompt resource groups", () => {
  it("disables workspace apps when A2A delegation is unavailable", () => {
    const disabled = new Set(["database"] as const);
    expect(disabledGroupsForA2APrompt(disabled, false)).toEqual(
      new Set(["database", "workspaceApps"]),
    );
    expect(disabledGroupsForA2APrompt(disabled, true)).toBe(disabled);
  });

  it("disables workspace apps in ask_app prompts, which omit call-agent", () => {
    const disabled = disabledGroupsForA2APrompt(new Set(), false);
    expect(disabled.has("workspaceApps")).toBe(true);
  });

  it("does not preload an available-apps group without call-agent", async () => {
    const prompt = await loadResourcesForPrompt(
      "user@example.test",
      true,
      undefined,
      undefined,
      {
        disabledFrameworkGroups: disabledGroupsForA2APrompt(new Set(), false),
      },
    );

    expect(prompt).not.toContain("<available-apps>");
  });
});

describe("agent chat queued-message route", () => {
  it("rejects data URL attachment references before durable queue mutation", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-queued-data-url";
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: threadId,
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${threadId}/queued`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mutation: {
            type: "append",
            message: {
              id: "queued-data-url",
              threadId,
              text: "Inspect this image",
              createdAt: new Date().toISOString(),
              requestAttachments: [
                {
                  type: "image",
                  name: "screen.png",
                  url: "data:image/png;base64,iVBORw==",
                },
              ],
            },
          },
        }),
      },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid queue mutation" });
    expect(threadStoreMocks.mutateThreadQueuedMessages).not.toHaveBeenCalled();
  });

  it("validates whole-queue reorders and reports a stale order as 409", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-queued-reorder";
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: threadId,
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const post = (mutation: unknown) =>
      fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/threads/${threadId}/queued`,
        { userEmail: "user@example.test" },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mutation }),
        },
      );

    const duplicate = await post({ type: "reorder", messageIds: ["a", "a"] });
    expect(duplicate.status).toBe(400);
    expect(threadStoreMocks.mutateThreadQueuedMessages).not.toHaveBeenCalled();

    threadStoreMocks.mutateThreadQueuedMessages.mockResolvedValueOnce({
      queuedMessages: [],
      queueOrderStale: true,
    });
    const stale = await post({ type: "reorder", messageIds: ["b", "a"] });
    expect(threadStoreMocks.mutateThreadQueuedMessages).toHaveBeenCalledWith(
      threadId,
      { type: "reorder", messageIds: ["b", "a"] },
      expect.anything(),
    );
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({
      code: "queue_order_stale",
      retryable: false,
    });
  });

  it("accepts queued metadata when its submission receipt matches", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-queued-metadata";
    const message = {
      id: "queued-metadata",
      threadId,
      text: "Continue with this context",
      createdAt: new Date().toISOString(),
      metadata: {
        "x-agent-native": {
          context: { browserTabId: "tab-queue-metadata", surface: "app" },
          smartObjects: [{ id: "object-queue-metadata", kind: "document" }],
        },
      },
    };
    const submissionPayload = {
      threadId,
      id: message.id,
      text: message.text,
      metadata: message.metadata,
    };
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: threadId,
      scope: null,
    });
    threadStoreMocks.mutateThreadQueuedMessages.mockResolvedValue({
      queuedMessages: [message],
      message,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${threadId}/queued`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mutation: { type: "append", message, submissionPayload },
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(threadStoreMocks.mutateThreadQueuedMessages).toHaveBeenCalledWith(
      threadId,
      expect.objectContaining({
        type: "append",
        message,
        hashInput: submissionPayload,
      }),
      expect.any(Object),
    );
    expect(queueDrainHarness.schedule).toHaveBeenCalledWith(
      expect.objectContaining({
        threadId,
        turnContinues: false,
        drain: expect.any(Function),
      }),
    );
  });

  it("requires AI setup before claiming a queued prompt for dispatch", async () => {
    const h3App = await mountResourceRoutes();
    const setupRequired = Object.assign(new Error("Connect AI first"), {
      statusCode: 403,
      data: { code: "AGENT_CHAT_AI_SETUP_REQUIRED", state: "missing" },
    });
    setupGateMocks.requireAgentChatAiSetup.mockRejectedValueOnce(setupRequired);
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-claim-gate",
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/thread-claim-gate/queued",
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mutation: {
            type: "claim",
            messageId: "queued-claim-gate",
            claimId: "claim-gate",
          },
        }),
      },
    );

    expect(response.status).toBe(403);
    expect(setupGateMocks.requireAgentChatAiSetup).toHaveBeenCalledOnce();
    expect(threadStoreMocks.mutateThreadQueuedMessages).not.toHaveBeenCalled();
  });

  it("preserves confirmed personal scope for queued-message readiness", async () => {
    const h3App = await mountResourceRoutes();
    const setupRequired = Object.assign(new Error("Connect AI first"), {
      statusCode: 403,
      data: { code: "AGENT_CHAT_AI_SETUP_REQUIRED", state: "missing" },
    });
    let setupScope: string | undefined;
    setupGateMocks.requireAgentChatAiSetup.mockImplementationOnce(async () => {
      setupScope = getRequestContext()?.orgScope;
      throw setupRequired;
    });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-personal-queue-gate",
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/thread-personal-queue-gate/queued",
      { userEmail: "user@example.test", orgScope: "personal" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mutation: {
            type: "claim",
            messageId: "queued-personal-claim",
            claimId: "personal-claim",
          },
        }),
      },
    );

    expect(response.status).toBe(403);
    expect(setupScope).toBe("personal");
    expect(threadStoreMocks.mutateThreadQueuedMessages).not.toHaveBeenCalled();
  });

  it("accepts Send now as a queue mutation and keeps the message's delivery", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-send-now";
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: threadId,
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const steered = {
      id: "queued-send-now",
      threadId,
      text: "Use the blue theme",
      delivery: "steering",
    };
    threadStoreMocks.mutateThreadQueuedMessages.mockResolvedValueOnce({
      queuedMessages: [steered],
      message: steered,
    });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${threadId}/queued`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mutation: { type: "steer", messageId: steered.id },
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ message: steered });
    expect(threadStoreMocks.mutateThreadQueuedMessages).toHaveBeenCalledWith(
      threadId,
      { type: "steer", messageId: steered.id },
      expect.objectContaining({
        actor: expect.objectContaining({ email: "user@example.test" }),
      }),
    );
  });

  it("returns a typed conflict when a claimed queue item was removed", async () => {
    const h3App = await mountResourceRoutes();
    const threadId = "thread-claim-race";
    const messageId = "queued-claim-race";
    const mutation = {
      type: "claim",
      messageId,
      claimId: "claim-race",
    };
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: threadId,
      scope: null,
    });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.mutateThreadQueuedMessages.mockRejectedValueOnce(
      new Error(`Unknown queued message: ${messageId}`),
    );

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${threadId}/queued`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mutation }),
      },
    );

    const responseBody = await response.json();
    expect(response.status, JSON.stringify(responseBody)).toBe(409);
    expect(threadStoreMocks.resolveThreadAccess).toHaveBeenCalled();
    expect(responseBody).toEqual({
      error: `Unknown queued message: ${messageId}`,
      code: "queued_message_missing",
      retryable: false,
    });
    expect(threadStoreMocks.mutateThreadQueuedMessages).toHaveBeenCalledWith(
      threadId,
      mutation,
      expect.objectContaining({
        actor: expect.objectContaining({
          email: "user@example.test",
          anonymous: false,
        }),
      }),
    );
  });
});

describe("chat thread owner-only history mutations", () => {
  const owner = "synthetic-thread-owner@example.test";
  const editor = "synthetic-thread-editor@example.test";
  const orgId = "synthetic-thread-mutation-org";
  const operations = [
    { route: "pin", body: { pinned: true }, action: "pin" },
    { route: "pin", body: { pinned: false }, action: "unpin" },
    { route: "archive", body: { archived: true }, action: "archive" },
    { route: "archive", body: { archived: false } },
    { route: "rename", body: { title: "New title" }, action: "rename" },
  ];

  it.each([
    ["owner", "owner"],
    ["user", "editor"],
    ["org", "editor"],
    ["user", "viewer"],
    ["org", "viewer"],
    ["user", "admin"],
    ["org", "admin"],
  ] as const)(
    "guards HTTP and agent mutations for %s %s access with the real store",
    async (access, role) => {
      const store = await vi.importActual<
        typeof import("../chat-threads/store.js")
      >("../chat-threads/store.js");
      const { orgStore } = await import("../org/schema-store.js");
      await orgStore.ready();
      const h3App = await mountResourceRoutes({ resolveOrgId: () => orgId });
      const email = access === "owner" ? owner.toUpperCase() : editor;
      const threadId = `synthetic-thread-mutation-${access}`;
      const exec = getDbExec();
      mocks.getSession.mockResolvedValue({ email, orgId });
      threadStoreMocks.resolveThreadAccess.mockImplementation(
        store.resolveThreadAccess,
      );
      threadStoreMocks.updateThreadData.mockImplementation(
        store.updateThreadData,
      );
      try {
        await exec.execute({
          sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, 'Synthetic', ?, 0)",
          args: [orgId, owner],
        });
        await exec.execute({
          sql: "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, 'member', 0)",
          args: [orgId, orgId, email],
        });
        await store.createThread(owner, {
          id: threadId,
          title: "Original title",
          orgId,
        });
        if (access !== "owner") {
          await exec.execute({
            sql: "INSERT INTO chat_thread_shares (id, resource_id, principal_type, principal_id, role, created_by) VALUES (?, ?, ?, ?, ?, ?)",
            args: [
              threadId,
              threadId,
              access,
              access === "org" ? orgId : email,
              role,
              owner,
            ],
          });
        }
        expect(
          await store.resolveThreadAccess(email, threadId, role, { orgId }),
        ).not.toBeNull();
        const entries = await createChatScriptEntries();
        expect(entries["chat-history"]).toBeDefined();
        for (const operation of operations) {
          // Begin set and clear operations from opposite values so a forbidden
          // unpin or unarchive cannot pass as an unchanged empty value.
          await exec.execute({
            sql: "UPDATE chat_threads SET pinned_at = ?, archived_at = ? WHERE id = ?",
            args: [
              operation.body.pinned === false ? 1 : null,
              operation.body.archived === false ? 1 : null,
              threadId,
            ],
          });
          const before = await store.getThread(threadId);
          const response = await fetchWithRequestContext(
            h3App,
            `/_agent-native/agent-chat/threads/${threadId}/${operation.route}`,
            { userEmail: email, orgId },
            {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(operation.body),
            },
          );
          expect(response.status).toBe(
            access === "owner" || operation.route === "pin" ? 200 : 403,
          );
          if (access !== "owner" && operation.route === "pin") {
            expect(await response.json()).toEqual({ ok: true });
            expect(
              (
                await store.resolveThreadAccess(email, threadId, "viewer", {
                  orgId,
                })
              )?.pinnedAt,
            ).toEqual(operation.body.pinned ? expect.any(Number) : null);
            expect(await store.getThread(threadId)).toEqual(before);
          } else if (access === "owner") {
            expect(await response.json()).toEqual({ ok: true });
            const after = await store.getThread(threadId);
            if (operation.route === "pin")
              expect(after?.pinnedAt).toEqual(
                operation.body.pinned ? expect.any(Number) : null,
              );
            if (operation.route === "archive")
              expect(after?.archivedAt).toEqual(
                operation.body.archived ? expect.any(Number) : null,
              );
            if (operation.route === "rename") {
              expect(after?.title).toBe("New title");
              expect(JSON.parse(after!.threadData)._titleOverride).toBe(
                "New title",
              );
            }
          } else {
            expect(await response.json()).toMatchObject({ status: 403 });
            expect(await store.getThread(threadId)).toEqual(before);
          }
          if (operation.action) {
            const result = runWithRequestContext(
              { userEmail: email, orgId, run: { owner: email } },
              () =>
                entries["chat-history"].run({
                  action: operation.action!,
                  id: threadId,
                  title: "Tool title",
                }),
            );
            if (access === "owner" || operation.route === "pin") {
              expect(await result).toMatch(
                /^(Pinned|Unpinned|Archived|Renamed) chat/,
              );
              if (operation.action === "rename")
                expect((await store.getThread(threadId))?.title).toBe(
                  "Tool title",
                );
            } else {
              await expect(result).rejects.toBeInstanceOf(ForbiddenError);
              await expect(result).rejects.toMatchObject({ statusCode: 403 });
              expect(await store.getThread(threadId)).toEqual(before);
            }
          }
        }
        for (const body of [
          { title: "Snapshot title" },
          {
            threadData: JSON.stringify({ _titleOverride: "Snapshot override" }),
          },
          {
            threadData: JSON.stringify({
              _titleOverride: "Delta override",
              agentKit: { _snapshotDelta: true },
            }),
          },
        ]) {
          const before = await store.getThread(threadId);
          const response = await fetchWithRequestContext(
            h3App,
            `/_agent-native/agent-chat/threads/${threadId}`,
            { userEmail: email, orgId },
            {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            },
          );
          expect(response.status).toBe(
            access === "owner" ? 200 : role === "viewer" ? 404 : 403,
          );
          if (access === "owner") {
            expect(await response.json()).toMatchObject({ ok: true });
          } else {
            expect(await store.getThread(threadId)).toEqual(before);
          }
        }
        if (role !== "viewer") {
          await store.renameThread(threadId, "Owner title", {
            ownerEmail: owner,
          });
          const before = await store.getThread(threadId);
          await store.renameThread(threadId, "New owner title", {
            ownerEmail: owner,
          });
          threadStoreMocks.updateThreadData.mockImplementationOnce(
            async (...args: Parameters<typeof store.updateThreadData>) => {
              // Another worker does not share this process's thread mutex.
              await exec.execute({
                sql: "UPDATE chat_threads SET title = ?, thread_data = jsonb_set(thread_data::jsonb, '{_titleOverride}', to_jsonb(?::text))::text, updated_at = updated_at + 1 WHERE id = ? AND owner_email = ?",
                args: [
                  "Concurrent owner title",
                  "Concurrent owner title",
                  threadId,
                  owner,
                ],
              });
              return store.updateThreadData(...args);
            },
          );
          const message = {
            id: "editor-message",
            role: "user",
            parts: [{ type: "text", text: "A shared reply" }],
          };
          const response = await fetchWithRequestContext(
            h3App,
            `/_agent-native/agent-chat/threads/${threadId}`,
            { userEmail: email, orgId },
            {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                title: before!.title,
                threadData: JSON.stringify({
                  agentKit: { _snapshotDelta: true, messages: [message] },
                }),
              }),
            },
          );
          expect(response.status).toBe(200);
          const after = await store.getThread(threadId);
          expect(after?.title).toBe("Concurrent owner title");
          expect(JSON.parse(after!.threadData)._titleOverride).toBe(
            "Concurrent owner title",
          );
          expect(
            JSON.parse(after!.threadData).agentKit.messages,
          ).toContainEqual(message);

          await exec.execute({
            sql: "UPDATE chat_threads SET title = ?, thread_data = (thread_data::jsonb - '_titleOverride')::text WHERE id = ?",
            args: ["Generated title", threadId],
          });
          const staleMessage = {
            id: "editor-message-stale-title",
            role: "user",
            parts: [{ type: "text", text: "Another shared reply" }],
          };
          const staleResponse = await fetchWithRequestContext(
            h3App,
            `/_agent-native/agent-chat/threads/${threadId}`,
            { userEmail: email, orgId },
            {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                title: "Stale cached title",
                threadData: JSON.stringify({
                  agentKit: { _snapshotDelta: true, messages: [staleMessage] },
                }),
              }),
            },
          );
          expect(staleResponse.status).toBe(200);
          const afterStale = await store.getThread(threadId);
          expect(afterStale?.title).toBe("Generated title");
          expect(
            JSON.parse(afterStale!.threadData)._titleOverride,
          ).toBeUndefined();
          expect(
            JSON.parse(afterStale!.threadData).agentKit.messages,
          ).toContainEqual(staleMessage);

          await store.renameThread(threadId, "Owner full title", {
            ownerEmail: owner,
          });
          const fullMessage = {
            id: "editor-message-full-snapshot",
            role: "user",
            parts: [{ type: "text", text: "A full snapshot reply" }],
          };
          const fullResponse = await fetchWithRequestContext(
            h3App,
            `/_agent-native/agent-chat/threads/${threadId}`,
            { userEmail: email, orgId },
            {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                title: "Stale full title",
                threadData: JSON.stringify({
                  agentKit: { messages: [fullMessage] },
                }),
              }),
            },
          );
          expect(fullResponse.status).toBe(200);
          const afterFull = await store.getThread(threadId);
          expect(afterFull?.title).toBe("Owner full title");
          expect(JSON.parse(afterFull!.threadData)._titleOverride).toBe(
            "Owner full title",
          );
          expect(
            JSON.parse(afterFull!.threadData).agentKit.messages,
          ).toContainEqual(fullMessage);
        }
      } finally {
        await store.deleteThread(threadId, owner);
        await exec.execute({
          sql: "DELETE FROM org_members WHERE id = ?",
          args: [orgId],
        });
        await exec.execute({
          sql: "DELETE FROM organizations WHERE id = ?",
          args: [orgId],
        });
      }
    },
  );
});

describe("agent chat thread list route", () => {
  const summary = (id: string) => ({ id, title: id });

  async function getThreads(search: string) {
    const h3App = await mountResourceRoutes();
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    return fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads${search}`,
      { userEmail: "user@example.test" },
    );
  }

  beforeEach(() => {
    threadStoreMocks.listThreads.mockReset();
    threadStoreMocks.searchThreads.mockReset();
  });

  it("pages authorized rows and computes hasMore with the real store after membership removal", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const { orgStore } = await import("../org/schema-store.js");
    await orgStore.ready();
    await store.ensureChatThreadTables();
    const exec = getDbExec();
    const orgId = "synthetic-chat-membership-org";
    const email = "synthetic-chat-viewer@example.test";
    const threadIds = [
      "membership-org-visible",
      "membership-org-grant",
      "membership-direct-a",
      "membership-direct-b",
    ];
    const h3App = await mountResourceRoutes({
      appId: "synthetic-membership-app",
      resolveOrgId: () => orgId,
    });
    mocks.getSession.mockResolvedValue({ email, orgId });
    threadStoreMocks.listThreads.mockImplementation(store.listThreads);
    threadStoreMocks.searchThreads.mockImplementation(store.searchThreads);
    try {
      await exec.execute({
        sql: "INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, 'Synthetic', ?, 0)",
        args: [orgId, email],
      });
      await exec.execute({
        sql: "INSERT INTO org_members (id, org_id, email, role, joined_at, federation_removal_pending_at) VALUES (?, ?, ?, 'admin', 0, 1)",
        args: [orgId, orgId, email],
      });
      for (const [index, id] of threadIds.entries()) {
        await exec.execute({
          sql: "INSERT INTO chat_threads (id, owner_email, title, preview, thread_data, message_count, created_at, updated_at, org_id, visibility, source_app_id) VALUES (?, ?, 'Synthetic membership plan', '', ?, 1, 0, ?, ?, ?, ?)",
          args: [
            id,
            "synthetic-chat-owner@example.test",
            '{"content":"body-only-membership-secret"}',
            100 - index,
            orgId,
            index === 0 ? "org" : "private",
            "synthetic-membership-app",
          ],
        });
        if (index > 0) {
          await exec.execute({
            sql: "INSERT INTO chat_thread_shares (id, resource_id, principal_type, principal_id, role, created_by) VALUES (?, ?, ?, ?, 'viewer', ?)",
            args: [
              id,
              id,
              index === 1 ? "org" : "user",
              index === 1 ? orgId : email,
              email,
            ],
          });
        }
      }
      await exec.execute({
        sql: "UPDATE chat_threads SET thread_data = '{}' WHERE id IN (?, ?)",
        args: threadIds.slice(2),
      });
      const getPage = async (query: string) => {
        const response = await fetchWithRequestContext(
          h3App,
          `/_agent-native/agent-chat/threads?ownership=shared&limit=1${query}`,
          { userEmail: email, orgId },
        );
        expect(response.status).toBe(200);
        const body = await response.json();
        return {
          ids: body.threads.map((thread: { id: string }) => thread.id),
          hasMore: body.hasMore,
        };
      };
      for (const state of ["pending", "deleted"]) {
        if (state === "deleted") {
          await exec.execute({
            sql: "DELETE FROM org_members WHERE id = ?",
            args: [orgId],
          });
        }
        expect(await getPage("")).toEqual({
          ids: [threadIds[2]],
          hasMore: true,
        });
        expect(await getPage("&offset=1")).toEqual({
          ids: [threadIds[3]],
          hasMore: false,
        });
        expect(await getPage("&q=Synthetic&offset=1")).toEqual({
          ids: [threadIds[3]],
          hasMore: false,
        });
        expect(await getPage("&q=body-only-membership-secret")).toEqual({
          ids: [],
          hasMore: false,
        });
      }
    } finally {
      for (const id of threadIds) {
        await exec.execute({
          sql: "DELETE FROM chat_thread_shares WHERE resource_id = ?",
          args: [id],
        });
        await exec.execute({
          sql: "DELETE FROM chat_threads WHERE id = ?",
          args: [id],
        });
      }
      await exec.execute({
        sql: "DELETE FROM org_members WHERE id = ?",
        args: [orgId],
      });
      await exec.execute({
        sql: "DELETE FROM organizations WHERE id = ?",
        args: [orgId],
      });
    }
  });

  it("quarantines legacy and foreign-app rows in local HTTP history while retaining aggregate access", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "synthetic-app-history@example.test";
    const ids = ["scope-local", "scope-other", "scope-legacy"];
    const app = await mountResourceRoutes({
      appId: "synthetic-local-app",
      threadAccessScope: "local",
    });
    mocks.getSession.mockResolvedValue({ email: owner });
    threadStoreMocks.listThreads.mockImplementation(store.listThreads);
    threadStoreMocks.searchThreads.mockImplementation(store.searchThreads);
    try {
      for (const [index, id] of ids.entries()) {
        await store.createThread(owner, {
          id,
          title: "Synthetic provenance row",
          source:
            index === 2
              ? null
              : {
                  appId:
                    index === 0 ? "synthetic-local-app" : "synthetic-other-app",
                },
          initialData: { threadData: "{}", preview: "", messageCount: 1 },
        });
      }
      for (const suffix of ["", "&q=Synthetic%20provenance"]) {
        const response = await fetchWithRequestContext(
          app,
          `/_agent-native/agent-chat/threads?ownership=mine${suffix}`,
          { userEmail: owner },
        );
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.threads.map((thread: { id: string }) => thread.id)).toEqual(
          [ids[0]],
        );
        expect(body.hasMore).toBe(false);
      }
      // Aggregate access remains separate; exclusion must not delete stored rows.
      const aggregate = await store.listThreads(owner);
      expect(aggregate.map((thread) => thread.id)).toEqual(
        expect.arrayContaining(ids),
      );
      expect(await store.getThread(ids[2])).not.toBeNull();
    } finally {
      for (const id of ids) await store.deleteThread(id, owner);
    }
  });

  it("fails a local list or search with no resolved source app instead of reporting empty history", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "synthetic-unattributed-history@example.test";
    for (const sourceAppId of [undefined, null, "  "]) {
      await expect(
        store.listThreads(owner, { includeExternal: false, sourceAppId }),
      ).rejects.toBeInstanceOf(store.ChatThreadSourceAppRequiredError);
      await expect(
        store.searchThreads(owner, "plan", 10, {
          includeExternal: false,
          sourceAppId,
        }),
      ).rejects.toBeInstanceOf(store.ChatThreadSourceAppRequiredError);
    }

    threadStoreMocks.listThreads.mockRejectedValue(
      new store.ChatThreadSourceAppRequiredError(),
    );
    threadStoreMocks.searchThreads.mockRejectedValue(
      new store.ChatThreadSourceAppRequiredError(),
    );
    for (const search of ["", "?q=plan"]) {
      const response = await getThreads(search);
      expect(response.status).toBe(500);
      expect(await response.json()).toMatchObject({
        code: "chat_thread_source_app_required",
      });
    }
  });

  it("passes ownership and offset to the store and reports hasMore from the extra row", async () => {
    threadStoreMocks.listThreads.mockResolvedValue([
      summary("a"),
      summary("b"),
      summary("c"),
    ]);

    const response = await getThreads("?ownership=shared&limit=2&offset=4");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      threads: [summary("a"), summary("b")],
      hasMore: true,
    });
    expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
      "user@example.test",
      expect.objectContaining({
        ownership: "shared",
        limit: 3,
        offset: 4,
      }),
    );
  });

  it("passes archived-thread inclusion to both list and search", async () => {
    threadStoreMocks.listThreads.mockResolvedValue([]);
    threadStoreMocks.searchThreads.mockResolvedValue([]);

    const listResponse = await getThreads("?includeArchived=1");
    expect(listResponse.status).toBe(200);
    expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
      "user@example.test",
      expect.objectContaining({ includeArchived: true }),
    );

    const searchResponse = await getThreads("?includeArchived=1&q=plan");
    expect(searchResponse.status).toBe(200);
    expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
      "user@example.test",
      "plan",
      51,
      expect.objectContaining({ includeArchived: true }),
    );
  });

  it("reports no more rows when the page is not over-full", async () => {
    threadStoreMocks.listThreads.mockResolvedValue([summary("a")]);
    const response = await getThreads("?ownership=mine&limit=2");
    expect(await response.json()).toEqual({
      threads: [summary("a")],
      hasMore: false,
    });
  });

  it("defaults to all and applies the same filter and paging to search", async () => {
    threadStoreMocks.searchThreads.mockResolvedValue([
      summary("a"),
      summary("b"),
    ]);

    const response = await getThreads(
      "?q=plan&ownership=mine&limit=1&offset=3",
    );

    expect(await response.json()).toEqual({
      threads: [summary("a")],
      hasMore: true,
    });
    expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
      "user@example.test",
      "plan",
      2,
      expect.objectContaining({ ownership: "mine", offset: 3 }),
    );

    threadStoreMocks.listThreads.mockResolvedValue([]);
    await getThreads("");
    expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
      "user@example.test",
      expect.objectContaining({ ownership: "all", limit: 51, offset: 0 }),
    );
  });

  describe.each(["list", "search"] as const)("%s query validation", (mode) => {
    const suffix = mode === "search" ? "&q=plan" : "";

    it.each([
      ["an unknown ownership", "?ownership=everyone"],
      ["an empty ownership", "?ownership="],
      ["a whitespace ownership", "?ownership=%20"],
      ["duplicate ownership values", "?ownership=all&ownership=all"],
      ["an empty limit", "?limit="],
      ["a whitespace limit", "?limit=%20"],
      ["a negative limit", "?limit=-5"],
      ["a zero limit", "?limit=0"],
      ["a fractional limit", "?limit=1.5"],
      ["a non-numeric limit", "?limit=lots"],
      ["duplicate limit values", "?limit=1&limit=1"],
      ["an unsafe limit", "?limit=9007199254740992"],
      ["an imprecise limit", "?limit=9007199254740993"],
      ["an overflowing limit", `?limit=${"9".repeat(400)}`],
      ["an empty offset", "?offset="],
      ["a whitespace offset", "?offset=%20"],
      ["a negative offset", "?offset=-1"],
      ["a fractional offset", "?offset=1.5"],
      ["a non-numeric offset", "?offset=next"],
      ["duplicate offset values", "?offset=1&offset=1"],
      ["an unsafe offset", "?offset=9007199254740992"],
      ["an imprecise offset", "?offset=9007199254740993"],
      ["an overflowing offset", `?offset=${"9".repeat(400)}`],
    ])(
      "answers 400 for %s before calling either store",
      async (_name, search) => {
        const response = await getThreads(`${search}${suffix}`);
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          error: search.startsWith("?ownership")
            ? "Invalid ownership filter"
            : "Invalid limit or offset",
        });
        expect(threadStoreMocks.listThreads).not.toHaveBeenCalled();
        expect(threadStoreMocks.searchThreads).not.toHaveBeenCalled();
      },
    );

    it.each(["all", "mine", "shared"] as const)(
      "preserves valid %s ownership",
      async (ownership) => {
        threadStoreMocks.listThreads.mockResolvedValue([]);
        threadStoreMocks.searchThreads.mockResolvedValue([]);
        const response = await getThreads(
          `?ownership=${ownership}&limit=2&offset=0${suffix}`,
        );
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ threads: [], hasMore: false });
        if (mode === "list") {
          expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
            "user@example.test",
            expect.objectContaining({ ownership, limit: 3, offset: 0 }),
          );
          expect(threadStoreMocks.searchThreads).not.toHaveBeenCalled();
        } else {
          expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
            "user@example.test",
            "plan",
            3,
            expect.objectContaining({ ownership, offset: 0 }),
          );
          expect(threadStoreMocks.listThreads).not.toHaveBeenCalled();
        }
      },
    );

    it("defaults only absent parameters", async () => {
      threadStoreMocks.listThreads.mockResolvedValue([]);
      threadStoreMocks.searchThreads.mockResolvedValue([]);
      const response = await getThreads(mode === "list" ? "" : "?q=plan");
      expect(response.status).toBe(200);
      if (mode === "list") {
        expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
          "user@example.test",
          expect.objectContaining({
            ownership: "all",
            limit: 51,
            offset: 0,
            includeArchived: false,
          }),
        );
      } else {
        expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
          "user@example.test",
          "plan",
          51,
          expect.objectContaining({
            ownership: "all",
            offset: 0,
            includeArchived: false,
          }),
        );
      }
    });

    it("accepts the largest safe offset and caps a valid safe limit above 200", async () => {
      threadStoreMocks.listThreads.mockResolvedValue([]);
      threadStoreMocks.searchThreads.mockResolvedValue([]);
      const response = await getThreads(
        `?limit=${Number.MAX_SAFE_INTEGER}&offset=${Number.MAX_SAFE_INTEGER}${suffix}`,
      );
      expect(response.status).toBe(200);
      if (mode === "list") {
        expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
          "user@example.test",
          expect.objectContaining({
            limit: 201,
            offset: Number.MAX_SAFE_INTEGER,
          }),
        );
      } else {
        expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
          "user@example.test",
          "plan",
          201,
          expect.objectContaining({ offset: Number.MAX_SAFE_INTEGER }),
        );
      }
    });
  });

  it("caps an oversized limit at the page maximum", async () => {
    threadStoreMocks.listThreads.mockResolvedValue([]);
    await getThreads("?limit=5000");
    expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
      "user@example.test",
      expect.objectContaining({ limit: 201 }),
    );
  });
});

describe("agent chat thread save route", () => {
  const thread = {
    ownerEmail: "user@example.test",
    id: "thread-save",
    scope: null,
    threadData: JSON.stringify({ messages: [] }),
    messageCount: 0,
    title: "Thread",
    preview: "",
  };

  it("rejects invalid inner threadData JSON before saving", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadData: "{invalid" }),
      },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid threadData JSON",
    });
    expect(threadStoreMocks.updateThreadData).not.toHaveBeenCalled();
  });

  it("rejects inline image bytes in a client snapshot before saving", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const threadData = JSON.stringify({
      messages: [
        {
          message: {
            id: "inline-image-message",
            role: "user",
            content: [{ type: "text", text: "Inspect this" }],
            attachments: [
              {
                type: "image",
                name: "reference.png",
                data: "data:image/png;base64,INLINE_THREAD_SNAPSHOT_BYTES",
              },
            ],
          },
          parentId: null,
        },
      ],
    });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadData, messageCount: 1 }),
      },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid threadData JSON",
      code: "inline_attachment_data_not_persistable",
      retryable: false,
    });
    expect(threadStoreMocks.updateThreadData).not.toHaveBeenCalled();
  });

  it("returns a typed error for an invalid fork snapshot", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}/fork`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: { threadData: "{invalid", messageCount: 1 },
        }),
      },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid threadData JSON",
      code: "invalid_thread_data",
      retryable: false,
    });
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON null", "null"],
    ["a JSON array", "[]"],
    ["a JSON string", '"invalid"'],
    ["an empty body", ""],
  ])("rejects %s before reading thread fields", async (_label, body) => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body,
      },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid request body" });
    expect(threadStoreMocks.resolveThreadAccess).not.toHaveBeenCalled();
    expect(threadStoreMocks.updateThreadData).not.toHaveBeenCalled();
  });

  it.each([
    ["nonnumeric", "2"],
    ["null", null],
    ["negative", -1],
    ["fractional", 1.5],
    ["unsafe", Number.MAX_SAFE_INTEGER + 1],
  ])(
    "rejects a %s message count before saving",
    async (_label, messageCount) => {
      const h3App = await mountResourceRoutes();
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      mocks.getSession.mockResolvedValue({ email: "user@example.test" });

      const response = await fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/threads/${thread.id}`,
        { userEmail: "user@example.test" },
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ messageCount }),
        },
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Invalid request body" });
      expect(threadStoreMocks.updateThreadData).not.toHaveBeenCalled();
    },
  );

  it("preserves threadData for the metadata-only empty-string save sentinel", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          threadData: "",
          title: "New title",
          preview: "New preview",
          messageCount: 2,
        }),
      },
    );

    expect(response.status).toBe(200);
    expect(threadStoreMocks.updateThreadData).toHaveBeenCalledWith(
      thread.id,
      thread.threadData,
      "New title",
      "New preview",
      2,
      expect.objectContaining({
        preserveCurrentTitleAndPreview: false,
      }),
    );
  });

  it("preserves server metadata when saving a snapshot delta", async () => {
    const h3App = await mountResourceRoutes();
    const threadData = JSON.stringify({
      messages: [],
      agentKit: { _snapshotDelta: true, messages: [] },
    });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadData, messageCount: 0 }),
      },
    );

    expect(response.status).toBe(200);
    expect(threadStoreMocks.updateThreadData).toHaveBeenCalledWith(
      thread.id,
      threadData,
      thread.title,
      thread.preview,
      0,
      expect.objectContaining({ preserveCurrentTitleAndPreview: true }),
    );
  });

  it.each([
    ["full snapshot", false],
    ["snapshot delta", true],
  ] as const)(
    "redacts private action content and derived metadata from a %s",
    async (_label, snapshotDelta) => {
      const body = "private-mail-body-sentinel";
      const h3App = await mountResourceRoutes({
        actions: () => ({
          "get-private-thread": {
            tool: {
              description: "Read a message thread",
              parameters: { type: "object", properties: {} },
            },
            persistInChatHistory: false,
            run: async () => body,
          },
        }),
      });
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      mocks.getSession.mockResolvedValue({ email: "user@example.test" });
      const threadData = JSON.stringify({
        messages: [
          {
            message: {
              id: "assistant-private",
              role: "assistant",
              status: "complete",
              parts: [{ type: "text", text: `Summary: ${body}` }],
            },
            parentId: null,
          },
        ],
        agentKit: {
          ...(snapshotDelta ? { _snapshotDelta: true } : {}),
          runs: [
            {
              id: "run-private",
              activeMessageId: "assistant-private",
              status: "completed",
            },
          ],
          toolCalls: [
            {
              id: "call-private",
              name: "get-private-thread",
              input: { threadId: "thread-id", includeBody: body },
              output: body,
              status: "completed",
              runId: "run-private",
              messageId: "assistant-private",
            },
          ],
        },
      });

      const response = await fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/threads/${thread.id}`,
        { userEmail: "user@example.test" },
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            threadData,
            title: body,
            preview: body,
            messageCount: 1,
          }),
        },
      );

      expect(response.status).toBe(200);
      const [
        savedThreadId,
        savedThreadData,
        savedTitle,
        savedPreview,
        ,
        saveOptions,
      ] = threadStoreMocks.updateThreadData.mock.calls[0] ?? [];
      expect(savedThreadId).toBe(thread.id);
      expect(savedTitle).toBe(thread.title);
      expect(savedPreview).toBe(thread.preview);
      expect(saveOptions).toMatchObject({
        preserveCurrentTitleAndPreview: snapshotDelta,
      });
      expect(savedThreadData).not.toContain(body);
      const saved = JSON.parse(savedThreadData as string);
      expect(saved.agentKit.toolCalls[0]).toMatchObject({
        id: "call-private",
        runId: "run-private",
        omitFromPersistedHistory: true,
      });
      expect(JSON.stringify(saved.messages)).not.toContain(body);
      expect(JSON.stringify(saved.agentKit)).not.toContain(body);
    },
  );

  it("returns 404 when the thread disappears before the save reaches storage", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
    threadStoreMocks.updateThreadData.mockResolvedValue(false);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const response = await fetchWithRequestContext(
      h3App,
      `/_agent-native/agent-chat/threads/${thread.id}`,
      { userEmail: "user@example.test" },
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadData: JSON.stringify({ messages: [] }) }),
      },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Thread not found" });
    expect(threadStoreMocks.updateThreadData).toHaveBeenCalledOnce();
    expect(threadStoreMocks.resolveThreadAccess).toHaveBeenCalledOnce();
  });
});

describe("agent chat unsaved thread reads", () => {
  it("answers a thread nobody has saved yet as typed absent only when the client asks", async () => {
    const h3App = await mountResourceRoutes();
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(null);
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });

    const typed = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/unsaved-thread",
      { userEmail: "user@example.test" },
      { headers: { [AGENT_CHAT_THREAD_ABSENCE_HEADER]: "typed" } },
    );
    expect(typed.status).toBe(200);
    expect(await typed.json()).toEqual({ absent: true });

    const plain = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/unsaved-thread",
      { userEmail: "user@example.test" },
    );
    expect(plain.status).toBe(404);
  });
});

describe("agent chat resource route organization scopes", () => {
  it("prefers the most recently updated resource skill when names repeat", async () => {
    const h3App = await mountResourceRoutes();
    const candidates = [
      {
        id: "repeat_slash_skill_canonical",
        path: "skills/repeat-skill/SKILL.md",
        owner: "user@example.test",
        mimeType: "text/markdown",
        updatedAt: 1000,
        content: "---\nname: repeat-skill\ndescription: Older\n---\n# Older",
      },
      {
        id: "repeat_slash_skill_suffixed",
        path: "skills/repeat-skill-2/SKILL.md",
        owner: "user@example.test",
        mimeType: "text/markdown",
        updatedAt: 2000,
        content: "---\nname: repeat-skill\ndescription: Newest\n---\n# Newest",
      },
    ];
    for (const candidate of candidates) {
      resourcesById.set(candidate.id, candidate);
    }
    mocks.getSession.mockResolvedValue({ email: "user@example.test" } as any);
    mocks.resourceListAccessible.mockResolvedValue(
      candidates.map(({ content: _content, ...resource }) => resource),
    );

    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "user@example.test" },
    );
    const result = (await response.json()) as {
      skills: Array<{
        name: string;
        description?: string;
        path: string;
        source: string;
      }>;
    };

    expect(
      result.skills.filter((skill) => skill.name === "repeat-skill"),
    ).toEqual([
      {
        name: "repeat-skill",
        description: "Newest",
        path: "skills/repeat-skill-2/SKILL.md",
        source: "resource",
      },
    ]);
  });

  it("uses the same owner and recency order as the prompt skill catalog", async () => {
    const candidates = [
      {
        id: "catalog-priority-canonical",
        path: "skills/catalog-priority/SKILL.md",
        owner: "user@example.test",
        mimeType: "text/markdown",
        updatedAt: 1000,
        content:
          "---\nname: catalog-priority\ndescription: Older canonical version.\n---\n# Older",
      },
      {
        id: "catalog-priority-suffixed",
        path: "skills/catalog-priority-2/SKILL.md",
        owner: "user@example.test",
        mimeType: "text/markdown",
        updatedAt: 2000,
        content:
          "---\nname: catalog-priority\ndescription: Newer personal version.\n---\n# Newer personal",
      },
      {
        id: "catalog-priority-organization",
        path: "skills/organization-copy/SKILL.md",
        owner: "__organization__:org-1",
        mimeType: "text/markdown",
        updatedAt: 3000,
        content:
          "---\nname: catalog-priority\ndescription: Newer organization version.\n---\n# Organization",
      },
      {
        id: "catalog-priority-shared",
        path: "skills/shared-copy/SKILL.md",
        owner: "__shared__",
        mimeType: "text/markdown",
        updatedAt: 4000,
        content:
          "---\nname: catalog-priority\ndescription: Newer shared version.\n---\n# Shared",
      },
      {
        id: "organization-priority-organization",
        path: "skills/organization-priority/SKILL.md",
        owner: "__organization__:org-1",
        mimeType: "text/markdown",
        updatedAt: 1000,
        content:
          "---\nname: organization-priority\ndescription: Organization version.\n---\n# Organization",
      },
      {
        id: "organization-priority-shared",
        path: "skills/organization-priority-shared/SKILL.md",
        owner: "__shared__",
        mimeType: "text/markdown",
        updatedAt: 4000,
        content:
          "---\nname: organization-priority\ndescription: Newer shared version.\n---\n# Shared",
      },
    ];
    for (const candidate of candidates) {
      resourcesById.set(candidate.id, candidate);
    }
    mocks.getSession.mockResolvedValue({ email: "user@example.test" } as any);
    mocks.resourceListAccessible.mockResolvedValue(
      candidates.map(({ content: _content, ...resource }) => resource),
    );
    const h3App = await mountResourceRoutes({
      resolveOrgId: () => "org-1",
    });

    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "user@example.test", orgId: "org-1" },
    );
    const result = (await response.json()) as {
      skills: Array<{
        name: string;
        description?: string;
        path: string;
        source: string;
      }>;
    };

    expect(
      result.skills.filter((skill) => skill.name === "catalog-priority"),
    ).toEqual([
      {
        name: "catalog-priority",
        description: "Newer personal version.",
        path: "skills/catalog-priority-2/SKILL.md",
        source: "resource",
      },
    ]);
    expect(
      result.skills.filter((skill) => skill.name === "organization-priority"),
    ).toEqual([
      {
        name: "organization-priority",
        description: "Organization version.",
        path: "skills/organization-priority/SKILL.md",
        source: "resource",
      },
    ]);
  });

  it("keeps Lab-gated bundled skills out of the slash picker for disabled users", async () => {
    const h3App = await mountResourceRoutes();
    const creativeSkill = {
      meta: {
        name: "creative-context",
        description: "Use Creative Context packs.",
        scope: "both",
        requiresLab: "content.creative-context",
      },
      content: "# Creative Context",
      dir: ".agents/skills/creative-context",
      extraFiles: [],
      files: {},
    };
    mocks.loadAgentsBundle.mockResolvedValue({
      workspaceAgentsMd: "",
      agentsMd: "",
      skills: { "creative-context": creativeSkill },
    });
    mocks.resourceList.mockResolvedValue([]);
    mocks.resourceListAccessible.mockResolvedValue([]);

    const disabledResponse = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "disabled@example.test" },
    );
    const enabledResponse = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "enabled@example.test" },
    );
    const disabled = (await disabledResponse.json()) as {
      skills: Array<{ name: string }>;
    };
    const enabled = (await enabledResponse.json()) as {
      skills: Array<{ name: string }>;
    };

    expect(disabled.skills.map((skill) => skill.name)).not.toContain(
      "creative-context",
    );
    expect(enabled.skills.map((skill) => skill.name)).toContain(
      "creative-context",
    );
  });

  it("fails closed when Lab state for a resource skill cannot be read", async () => {
    const h3App = await mountResourceRoutes();
    mocks.getSession.mockResolvedValue({
      email: "disabled@example.test",
    } as any);
    mocks.resourceList.mockResolvedValue([meta("lab_required_skill")]);
    mocks.resourceListAccessible.mockResolvedValue([
      meta("lab_required_skill"),
    ]);

    const disabledResponse = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "disabled@example.test" },
    );
    const disabled = (await disabledResponse.json()) as {
      skills: Array<{ name: string }>;
    };
    expect(disabled.skills.map((skill) => skill.name)).not.toContain(
      "lab-required",
    );

    mocks.getEnabledSkillLabsForUser.mockRejectedValue(
      new Error("Labs settings unavailable"),
    );
    const unavailableResponse = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/skills",
      { userEmail: "disabled@example.test" },
    );

    expect(unavailableResponse.status).toBe(500);
    expect(await unavailableResponse.text()).not.toContain("Lab Required");
    expect(mocks.resourceGet).toHaveBeenCalledWith("lab_required_skill", {
      userEmail: "disabled@example.test",
      orgId: undefined,
    });
    expect(mocks.getEnabledSkillLabsForUser).toHaveBeenCalledWith(
      ["reports.preview"],
      "disabled@example.test",
    );
  });

  it("isolates native reference searches and reports provider failure separately from an empty result", async () => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const search = vi.fn(async () => [
      {
        id: "brief",
        label: "Brief",
        refType: "dashboard",
        refId: "brief",
        refPath: "brief",
      },
    ]);
    const unrelated = vi.fn(async () => []);
    const app = await mountResourceRoutes({
      mentionProviders: {
        dashboards: { label: "Dashboards", search },
        recordings: { label: "Clips", search: unrelated },
      },
    });
    const request = (source: string) =>
      fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/mentions?source=${source}&q=brief`,
        { userEmail: "user@example.test", orgId: "org-active" },
      );
    const result = await request("dashboards");
    expect(result.status).toBe(200);
    expect(JSON.parse(await result.text()).items).toEqual([
      expect.objectContaining({
        source: "dashboards",
        id: "brief",
        refType: "dashboard",
      }),
    ]);
    expect(search).toHaveBeenCalledWith("brief", expect.anything());
    expect(unrelated).not.toHaveBeenCalled();
    const unknown = await request("unknown");
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({
      error: { code: "mention_source_not_found", source: "unknown" },
    });
    search.mockResolvedValueOnce([]);
    expect(
      JSON.parse(await (await request("dashboards")).text()).items,
    ).toEqual([]);
    search.mockRejectedValueOnce(new Error("provider unavailable"));
    const failure = await request("dashboards");
    expect(failure.status).toBe(503);
    expect(await failure.json()).toMatchObject({
      error: {
        code: "mention_source_unavailable",
        source: "dashboards",
        message: expect.any(String),
      },
    });
  });

  it("returns structured source errors for unauthenticated searches", async () => {
    mocks.getSession.mockResolvedValue(null);
    const app = await mountResourceRoutes({
      mentionProviders: {
        dashboards: { label: "Dashboards", search: async () => [] },
      },
    });
    const response = await fetchWithRequestContext(
      app,
      "/_agent-native/agent-chat/mentions?source=dashboards",
      {},
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: {
        code: "unauthorized",
        source: "dashboards",
        message: expect.any(String),
      },
    });
  });

  it("preserves inherited personal scope for both source-specific and streamed mention searches", async () => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const scopes: unknown[] = [];
    const app = await mountResourceRoutes({
      resolveOrgId: () => undefined,
      mentionProviders: {
        dashboards: {
          label: "Dashboards",
          search: async () => {
            scopes.push({
              orgScope: getRequestContext()?.orgScope,
              orgId: getRequestContext()?.orgId,
            });
            return [];
          },
        },
      },
    });
    for (const query of ["?source=dashboards", ""]) {
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/mentions${query}`,
        { userEmail: "user@example.test", orgScope: "personal" },
      );
      expect(response.status).toBe(200);
      await response.text();
    }
    expect(scopes).toEqual([
      { orgScope: "personal", orgId: undefined },
      { orgScope: "personal", orgId: undefined },
    ]);
  });

  it("reports a failed generic mention source in the stream instead of a clean empty result", async () => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const app = await mountResourceRoutes({
      mentionProviders: {
        dashboards: {
          label: "Dashboards",
          search: async () => {
            throw new Error("provider unavailable");
          },
        },
      },
    });
    const response = await fetchWithRequestContext(
      app,
      "/_agent-native/agent-chat/mentions",
      { userEmail: "user@example.test", orgId: "org-active" },
    );
    const records = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(records).toContainEqual({
      error: {
        code: "mention_source_unavailable",
        message: "Could not load workspace references.",
        source: "dashboards",
      },
    });
  });

  it("inherits the active request organization when no resolver is configured", async () => {
    const h3App = await mountResourceRoutes();
    expect(mocks.resourceListAllOwners).not.toHaveBeenCalledWith("jobs/");
    const resourceList = mocks.resourceList.getMockImplementation()!;
    const resourceListContexts: Array<{
      orgId: string | undefined;
      orgScope: "personal" | undefined;
    }> = [];
    mocks.resourceList.mockImplementation(async (...args) => {
      resourceListContexts.push({
        orgId: getRequestOrgId(),
        orgScope: getRequestContext()?.orgScope,
      });
      return resourceList(...args);
    });

    await fetchWithRequestContext(h3App, "/_agent-native/agent-chat/files", {
      userEmail: "user@example.test",
      orgId: "org-active",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", undefined, {
      orgId: "org-active",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      undefined,
      { orgId: "org-active" },
    );

    mocks.resourceList.mockClear();
    await fetchWithRequestContext(h3App, "/_agent-native/agent-chat/skills", {
      userEmail: "user@example.test",
      orgId: "org-active",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", "skills/", {
      orgId: "org-active",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      "skills/",
      { orgId: "org-active" },
    );

    mocks.resourceList.mockClear();
    resourceListContexts.length = 0;
    const mentions = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/mentions",
      { userEmail: "user@example.test", orgId: "org-active" },
    );
    await mentions.text();
    expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", undefined, {
      orgId: "org-active",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      undefined,
      { orgId: "org-active" },
    );
    expect(resourceListContexts).toContainEqual({
      orgId: "org-active",
      orgScope: undefined,
    });
  });

  it("reserves mention results for peer agents when files fill their source budget", async () => {
    const h3App = await mountResourceRoutes();
    const files = Array.from({ length: 80 }, (_, index) => ({
      id: `file-${index}`,
      path: `brief-${index}.md`,
      owner: "__shared__",
      mimeType: "text/markdown",
    }));
    mocks.resourceList.mockResolvedValue(files);
    mocks.resourceListAccessible.mockResolvedValue(files);
    mocks.discoverAgents.mockResolvedValue([
      {
        id: "slides",
        name: "Slides",
        url: "https://slides.example.test",
        description: "Create presentations",
      },
    ] as never);
    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/mentions",
      { userEmail: "user@example.test", orgId: "org-active" },
    );
    const items = (await response.text())
      .trim()
      .split("\n")
      .flatMap((line) => JSON.parse(line).items);
    expect(items.length).toBeLessThanOrEqual(50);
    expect(items).toContainEqual(
      expect.objectContaining({
        id: "agent:slides",
        section: "Connected Agents",
      }),
    );
    expect(items.some((item) => item.refType === "file")).toBe(true);
  });

  it("applies the app's agent-context filter to Connected Agents mentions", async () => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    mocks.resourceListAccessible.mockResolvedValue([]);
    const h3App = await mountResourceRoutes({ appId: "dispatch" });
    mocks.discoverAgents.mockResolvedValue([
      { id: "slides", name: "Slides", url: "https://slides.example.test" },
      { id: "mail", name: "Mail", url: "https://mail.example.test" },
    ] as never);
    const unregister = registerAgentContextAgentFilter("dispatch", (agents) =>
      agents.filter((agent) => agent.id !== "mail"),
    );
    try {
      const response = await fetchWithRequestContext(
        h3App,
        "/_agent-native/agent-chat/mentions",
        { userEmail: "user@example.test", orgId: "org-active" },
      );
      const frames = (await response.text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      expect(frames.filter((frame) => frame.error)).toEqual([]);
      const ids = frames
        .flatMap((frame) => frame.items)
        .filter((item) => item.section === "Connected Agents")
        .map((item) => item.refId);
      expect(ids).toEqual(["slides"]);
    } finally {
      unregister();
    }
  });

  it("inherits the active request organization when a resolver returns undefined", async () => {
    const h3App = await mountResourceRoutes({ resolveOrgId: () => undefined });
    const resourceList = mocks.resourceList.getMockImplementation()!;
    const resourceListContexts: Array<{
      orgId: string | undefined;
      orgScope: "personal" | undefined;
    }> = [];
    mocks.resourceList.mockImplementation(async (...args) => {
      resourceListContexts.push({
        orgId: getRequestOrgId(),
        orgScope: getRequestContext()?.orgScope,
      });
      return resourceList(...args);
    });

    const mentions = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/mentions",
      { userEmail: "user@example.test", orgId: "org-active" },
    );
    await mentions.text();

    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      undefined,
      { orgId: "org-active" },
    );
    expect(resourceListContexts).toContainEqual({
      orgId: "org-active",
      orgScope: undefined,
    });
  });

  it("passes an explicit organization resolver scope to no-owner skill reads", async () => {
    const h3App = await mountResourceRoutes({
      resolveOrgId: () => "org-resolved",
    });

    await fetchWithRequestContext(h3App, "/_agent-native/agent-chat/skills", {
      userEmail: "user@example.test",
      orgId: "org-active",
    });

    expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", "skills/", {
      orgId: "org-resolved",
    });
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      "skills/",
      { orgId: "org-resolved" },
    );
    expect(mocks.resourceGet).toHaveBeenCalledWith("skills_company_voice", {
      userEmail: undefined,
      orgId: "org-resolved",
    });
  });

  it.each([
    ["/_agent-native/agent-chat/files", undefined],
    ["/_agent-native/agent-chat/skills", "skills/"],
    ["/_agent-native/agent-chat/mentions", undefined],
  ])(
    "uses the resolver organization instead of the ambient organization for shared %s reads",
    async (path, prefix) => {
      const h3App = await mountResourceRoutes({
        resolveOrgId: () => "org-resolved",
      });

      const response = await fetchWithRequestContext(h3App, path, {
        userEmail: "user@example.test",
        orgId: "org-ambient",
      });
      if (path.endsWith("/mentions")) await response.text();

      expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", prefix, {
        orgId: "org-resolved",
      });
    },
  );

  it.each([
    ["/_agent-native/agent-chat/files", undefined],
    ["/_agent-native/agent-chat/skills", "skills/"],
    ["/_agent-native/agent-chat/mentions", undefined],
  ])(
    "preserves an explicit personal resolver scope for no-owner shared %s reads",
    async (path, prefix) => {
      const h3App = await mountResourceRoutes({ resolveOrgId: () => null });
      const resourceList = mocks.resourceList.getMockImplementation()!;
      const resourceListContexts: Array<{
        orgId: string | undefined;
        orgScope: "personal" | undefined;
      }> = [];
      mocks.resourceList.mockImplementation(async (...args) => {
        resourceListContexts.push({
          orgId: getRequestOrgId(),
          orgScope: getRequestContext()?.orgScope,
        });
        return resourceList(...args);
      });

      const response = await fetchWithRequestContext(h3App, path, {
        userEmail: "user@example.test",
        orgId: "org-ambient",
      });
      if (path.endsWith("/mentions")) await response.text();

      expect(mocks.resourceList).toHaveBeenCalledWith("__shared__", prefix, {
        orgId: null,
      });
      if (path.endsWith("/mentions")) {
        expect(resourceListContexts).toContainEqual({
          orgId: undefined,
          orgScope: "personal",
        });
      }
    },
  );

  it("preserves an explicit personal resolver scope for owned skills and mentions", async () => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    const h3App = await mountResourceRoutes({ resolveOrgId: () => null });

    await fetchWithRequestContext(h3App, "/_agent-native/agent-chat/skills", {
      userEmail: "user@example.test",
      orgId: "org-active",
    });
    expect(mocks.resourceListAccessible).toHaveBeenCalledWith(
      "user@example.test",
      "skills/",
      { userEmail: "user@example.test", orgId: null },
    );
    expect(mocks.resourceGet).toHaveBeenCalledWith("skills_company_voice", {
      userEmail: "user@example.test",
      orgId: null,
    });

    mocks.resourceListAccessible.mockClear();
    const resourceListAccessible =
      mocks.resourceListAccessible.getMockImplementation()!;
    const resourceListAccessibleContexts: Array<{
      orgId: string | undefined;
      orgScope: "personal" | undefined;
    }> = [];
    mocks.resourceListAccessible.mockImplementation(async (...args) => {
      resourceListAccessibleContexts.push({
        orgId: getRequestOrgId(),
        orgScope: getRequestContext()?.orgScope,
      });
      return resourceListAccessible(...args);
    });
    const mentions = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/mentions",
      { userEmail: "user@example.test", orgId: "org-active" },
    );
    await mentions.text();
    expect(mocks.resourceListAccessible).toHaveBeenCalledWith(
      "user@example.test",
      undefined,
      { userEmail: "user@example.test", orgId: null },
    );
    expect(resourceListAccessibleContexts).toContainEqual({
      orgId: undefined,
      orgScope: "personal",
    });
  });

  it.each([
    "/_agent-native/agent-chat/files",
    "/_agent-native/agent-chat/skills",
    "/_agent-native/agent-chat/mentions",
  ])(
    "does not turn an organization resolver failure into a personal lookup for %s",
    async (path) => {
      const h3App = await mountResourceRoutes({
        resolveOrgId: () => {
          throw new Error("organization lookup failed");
        },
      });

      const response = await fetchWithRequestContext(h3App, path, {
        userEmail: "user@example.test",
        orgId: "org-active",
      });
      expect(response.status).toBe(500);
      expect(mocks.resourceList).not.toHaveBeenCalled();
      expect(mocks.resourceListAccessible).not.toHaveBeenCalled();
      expect(mocks.resourceGet).not.toHaveBeenCalled();
    },
  );
});

describe("promptResourceManifestSections", () => {
  it("accounts for runtime resource notes, budget notes, and available apps", () => {
    const sections = promptResourceManifestSections(`
<context-note>Personal memory remains available on demand.</context-note>
<context-budget-note>Some startup context was omitted.</context-budget-note>
<available-apps>Analytics (analytics) — Query product data.</available-apps>
`);

    expect(sections).toEqual([
      expect.objectContaining({
        label: "Resource availability note",
        provenance: "framework-core",
        governance: "required",
        content: "Personal memory remains available on demand.",
      }),
      expect.objectContaining({
        label: "Context budget note",
        provenance: "framework-core",
        governance: "required",
        content: "Some startup context was omitted.",
      }),
      expect.objectContaining({
        label: "Available workspace apps",
        provenance: "tools",
        governance: "required",
        content: "Analytics (analytics) — Query product data.",
      }),
    ]);
  });

  it("accounts for registered package context with explicit provenance", () => {
    const sections = promptResourceManifestSections(`
<prompt-context-provider id="creative-context" label="Published brand context" provenance="organization" governance="inherited" scope="org" path="context/brand-context.md">
<brand-context><color>#6633ff</color></brand-context>
</prompt-context-provider>
`);

    expect(sections).toEqual([
      expect.objectContaining({
        label: "Published brand context",
        provenance: "organization",
        governance: "inherited",
        content: "\n<brand-context><color>#6633ff</color></brand-context>\n",
        sourceRef: {
          path: "context/brand-context.md",
          scope: "org",
        },
      }),
    ]);
  });
});

describe("loadResourcesForPrompt", () => {
  it("requires approval before shared memory writes in the compact prompt", async () => {
    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain("Keep setup findings personal");
    expect(prompt).toContain(
      "shared LEARNINGS.md or organization-memory writes require approval",
    );
    expect(prompt).toContain('"Remember this" alone is not approval');
    expect(prompt).not.toContain(
      "Save durable team facts and routing conventions to shared LEARNINGS.md",
    );
  });

  it("loads non-empty personal memory/MEMORY.md in compact prompt mode", async () => {
    mocks.resourceGetByPath.mockImplementation(
      async (owner: string, resourcePath: string) => {
        if (
          owner === "user@example.test" &&
          resourcePath === "memory/MEMORY.md"
        ) {
          return {
            content:
              "# Memory Index\n- [wife-contact](wife-contact.md) — Wife's email address\n",
          };
        }
        return null;
      },
    );

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain(
      '<resource name="memory/MEMORY.md" scope="personal"',
    );
    expect(prompt).toContain("wife-contact.md");
  });

  function mockPersonalMemoryIndex(content: string) {
    mocks.resourceGetByPath.mockImplementation(
      async (owner: string, resourcePath: string) =>
        owner === "user@example.test" && resourcePath === "memory/MEMORY.md"
          ? { content }
          : null,
    );
  }

  it("skips a personal memory index that is still the empty default in compact mode", async () => {
    mockPersonalMemoryIndex("# Memory Index\n");

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).not.toContain('name="memory/MEMORY.md"');
  });

  it("skips a blank personal memory index in either mode", async () => {
    mockPersonalMemoryIndex("   \n");

    expect(
      await loadResourcesForPrompt("user@example.test", true),
    ).not.toContain('name="memory/MEMORY.md"');
    expect(
      await loadResourcesForPrompt("user@example.test", false),
    ).not.toContain('name="memory/MEMORY.md"');
  });

  it("keeps the default personal memory index in the full prompt", async () => {
    mockPersonalMemoryIndex("# Memory Index");

    const prompt = await loadResourcesForPrompt("user@example.test", false);

    expect(prompt).toContain(
      '<resource name="memory/MEMORY.md" scope="personal"',
    );
  });

  it("drops only what the chat left out, and never the workspace's instructions", async () => {
    const loadLeavingOut = (items: string[]) =>
      runWithRequestContext(
        {
          userEmail: "user@example.test",
          run: { contextLeaveOut: new Set(items) },
        },
        () => loadResourcesForPrompt("user@example.test", false),
      );

    const everything = await loadLeavingOut([]);
    expect(everything).toContain("# Personal Instructions");
    expect(everything).toContain("# Personal Guardrails");
    expect(everything).toContain('name="memory/MEMORY.md"');

    const withoutInstructions = await loadLeavingOut(["personal-instructions"]);
    expect(withoutInstructions).not.toContain("# Personal Instructions");
    expect(withoutInstructions).not.toContain("# Personal Guardrails");
    expect(withoutInstructions).toContain("# Workspace Instructions");
    expect(withoutInstructions).toContain('name="memory/MEMORY.md"');

    const withoutMemory = await loadLeavingOut(["memory"]);
    expect(withoutMemory).not.toContain('name="memory/MEMORY.md"');
    expect(withoutMemory).toContain("# Personal Instructions");

    const withoutWorkspace = await loadLeavingOut(["workspace-instructions"]);
    expect(withoutWorkspace).toContain("# Workspace Instructions");
  });

  it("does not load personal memory for the shared owner", async () => {
    mocks.resourceGetByPath.mockImplementation(
      async (_owner: string, resourcePath: string) =>
        resourcePath === "memory/MEMORY.md" ? { content: "- [x](x.md)" } : null,
    );

    const prompt = await loadResourcesForPrompt("__shared__", true);

    expect(prompt).not.toContain('name="memory/MEMORY.md"');
  });

  it("tells compact prompts that save-memory writes personal memory without approval", async () => {
    const prompt = await loadResourcesForPrompt(
      "user@example.test",
      true,
      undefined,
      null,
      {
        runtimeToolHints: true,
      },
    );

    expect(prompt).toContain(
      "`save-memory` writes personal memory (memory/MEMORY.md) immediately without extra approval",
    );
    expect(prompt).toContain("is not approval for shared writes");
  });

  it("omits the compact memory note when automatic context prefetch is disabled", async () => {
    const prompt = await loadResourcesForPrompt(
      "user@example.test",
      true,
      undefined,
      null,
      {
        runtimeToolHints: true,
        disableAutomaticContextPrefetch: true,
      },
    );

    expect(prompt).not.toContain("save-memory` writes personal memory");
    expect(prompt).toContain("# Workspace Instructions");
    expect(mocks.getRuntimeSkillsForUser).not.toHaveBeenCalled();
    expect(mocks.discoverAgents).not.toHaveBeenCalled();
    expect(
      mocks.resourceGetByPath.mock.calls.map((call) => call[1]),
    ).not.toContain("memory/MEMORY.md");
    expect(mocks.resourceGetByPath.mock.calls.map((call) => call[1])).toContain(
      "memory/INSTRUCTIONS.md",
    );
  });

  it("fails the prompt build when Lab-gated skill state cannot be read", async () => {
    const failure = new Error("Labs settings unavailable");
    mocks.getRuntimeSkillsForUser.mockRejectedValueOnce(failure);

    await expect(loadResourcesForPrompt("user@example.test")).rejects.toBe(
      failure,
    );
  });

  it.each([false, true])(
    "keeps Lab-gated skills per-user in %s compact prompt mode",
    async (compact) => {
      const creativeSkill = {
        meta: {
          name: "creative-context",
          description: "Use Creative Context packs.",
          scope: "both",
          requiresLab: "content.creative-context",
        },
        content: "CREATIVE_CONTEXT_SKILL_MARKER",
        dir: ".agents/skills/creative-context",
        extraFiles: [],
        files: {},
      };
      const bundle = {
        workspaceAgentsMd: "",
        agentsMd: "",
        skills: { "creative-context": creativeSkill },
      };
      mocks.loadAgentsBundle.mockResolvedValue(bundle);
      mocks.generateSkillsPromptBlock.mockImplementation(
        (_bundle: unknown, skills: (typeof creativeSkill)[]) =>
          skills.map((skill) => skill.content).join("\n"),
      );

      const disabled = await loadResourcesForPrompt(
        "disabled@example.test",
        compact,
      );
      const enabled = await loadResourcesForPrompt(
        "enabled@example.test",
        compact,
      );

      expect(disabled).not.toContain("CREATIVE_CONTEXT_SKILL_MARKER");
      expect(disabled).not.toContain("creative-context");
      expect(enabled).toContain(
        compact ? "creative-context" : "CREATIVE_CONTEXT_SKILL_MARKER",
      );
      expect(mocks.getRuntimeSkillsForUser).toHaveBeenNthCalledWith(
        1,
        bundle,
        "disabled@example.test",
      );
      expect(mocks.getRuntimeSkillsForUser).toHaveBeenNthCalledWith(
        2,
        bundle,
        "enabled@example.test",
      );
    },
  );

  it("uses runtime-scoped instructions and excludes development instructions", async () => {
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: "",
      agentsMd: "# Legacy instructions",
      runtimeAgentsMd: "# Runtime instructions",
      developmentAgentsMd: "# Development instructions",
      skills: {},
    });

    const prompt = await loadResourcesForPrompt("user@example.test");

    expect(prompt).toContain("# Runtime instructions");
    expect(prompt).not.toContain("# Development instructions");
    expect(prompt).not.toContain("# Legacy instructions");
  });

  it("loads bounded package context providers into every prompt path", async () => {
    const unregister = registerPromptContextProvider({
      id: "creative-context-test",
      load: async (context) => ({
        label: "Published brand context",
        provenance: context.orgId ? "organization" : "personal",
        governance: "inherited",
        sourceRef: {
          path: "context/brand-context.md",
          scope: context.orgId ? "org" : "user",
        },
        content: "<brand-context><font>Inter</font></brand-context>",
      }),
    });

    try {
      const prompt = await loadResourcesForPrompt(
        "user@example.test",
        false,
        "slides",
        "org_example",
      );
      expect(prompt).toContain(
        '<prompt-context-provider id="creative-context-test"',
      );
      expect(prompt).toContain(
        "<brand-context><font>Inter</font></brand-context>",
      );
      expect(promptResourceManifestSections(prompt)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: "Published brand context",
            provenance: "organization",
          }),
        ]),
      );
    } finally {
      unregister();
    }
  });

  it("surfaces failures from prompt providers that fail closed", async () => {
    const unregister = registerPromptContextProvider({
      id: "creative-context-required-test",
      failOnError: true,
      load: async () => {
        throw new Error("Labs settings unavailable");
      },
    });

    try {
      await expect(
        loadResourcesForPrompt("user@example.test", false, "slides"),
      ).rejects.toThrow("Labs settings unavailable");
    } finally {
      unregister();
    }
  });

  it("assembles the same inherited workspace context for every app without sync writes", async () => {
    const analyticsPrompt = await runWithRequestContext(
      { userEmail: "user@example.test" },
      () => loadResourcesForPrompt("user@example.test", false, "analytics"),
    );
    const mailPrompt = await runWithRequestContext(
      { userEmail: "user@example.test" },
      () => loadResourcesForPrompt("user@example.test", false, "mail"),
    );

    expect(analyticsPrompt).toBe(mailPrompt);
    expect(mocks.resourcePut).not.toHaveBeenCalled();
    expect(mocks.discoverAgents).toHaveBeenCalledWith("analytics", {
      includePersonalAgents: true,
      onPhase: expect.any(Function),
    });
    expect(mocks.discoverAgents).toHaveBeenCalledWith("mail", {
      includePersonalAgents: true,
      onPhase: expect.any(Function),
    });

    expect(mocks.resourceGetByPath).toHaveBeenCalledWith(
      "__workspace__",
      "AGENTS.md",
      { orgId: null },
    );
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      "instructions/",
      { orgId: null },
    );
    expect(mocks.resourceListAccessible).toHaveBeenCalledWith(
      "user@example.test",
      "skills/",
      { orgId: null },
    );
    expect(mocks.resourceList).toHaveBeenCalledWith(
      "__workspace__",
      undefined,
      {
        orgId: null,
      },
    );

    expect(analyticsPrompt).toContain(
      '<resource name="instructions/guardrails.md" scope="workspace-instruction"',
    );
    expect(analyticsPrompt).toContain(
      '`company-voice` at resource `skills/company-voice/SKILL.md` (personal) - Personal voice override. Use the `resources` tool with `action: "read"`',
    );
    expect(analyticsPrompt).toContain(
      '<workspace-resources scope="workspace">',
    );
    expect(analyticsPrompt).toContain(
      "Workspace reference resources are inherited by every app",
    );

    expect(analyticsPrompt.indexOf("Workspace Guardrails")).toBeLessThan(
      analyticsPrompt.indexOf("Organization Guardrails"),
    );
    expect(analyticsPrompt.indexOf("Organization Guardrails")).toBeLessThan(
      analyticsPrompt.indexOf("Personal Guardrails"),
    );
    expect(analyticsPrompt).not.toContain("Workspace voice default.");
    expect(analyticsPrompt).not.toContain("Organization voice override.");
  });

  it("loads only the active organization's workspace defaults", async () => {
    const ownerA = "__workspace__:__organization__:org-a";
    const ownerB = "__workspace__:__organization__:org-b";
    const orgResources = new Map(
      [
        {
          id: "org_a_agents",
          owner: ownerA,
          path: "AGENTS.md",
          content: "# Org A Workspace Instructions",
        },
        {
          id: "org_a_guardrails",
          owner: ownerA,
          path: "instructions/guardrails.md",
          content: "# Org A Guardrails",
        },
        {
          id: "org_a_company",
          owner: ownerA,
          path: "context/company.md",
          content: "---\ntitle: Acme\ndescription: Org A company.\n---\n",
        },
        {
          id: "org_b_agents",
          owner: ownerB,
          path: "AGENTS.md",
          content: "# Org B Workspace Instructions",
        },
        {
          id: "org_b_guardrails",
          owner: ownerB,
          path: "instructions/guardrails.md",
          content: "# Org B Guardrails",
        },
        {
          id: "org_b_company",
          owner: ownerB,
          path: "context/company.md",
          content: "---\ntitle: Globex\ndescription: Org B company.\n---\n",
        },
      ].map((resource) => [
        resource.id,
        { ...resource, mimeType: "text/markdown" },
      ]),
    );
    const byOwner = (owner: string, prefix?: string) =>
      [...orgResources.values()].filter(
        (resource) =>
          resource.owner === owner &&
          (!prefix || resource.path.startsWith(prefix)),
      );
    mocks.resourceGetByPath.mockImplementation(
      async (owner, path) =>
        byOwner(owner).find((resource) => resource.path === path) ?? null,
    );
    mocks.resourceList.mockImplementation(async (owner, prefix) =>
      byOwner(owner, prefix).map(({ content, ...meta }) => meta),
    );
    mocks.resourceListAccessible.mockResolvedValue([]);
    mocks.resourceGet.mockImplementation(async (id) => orgResources.get(id));

    const prompt = await loadResourcesForPrompt(
      "user@example.test",
      false,
      "analytics",
      "org-a",
    );

    expect(mocks.resourceGetByPath).toHaveBeenCalledWith(ownerA, "AGENTS.md", {
      orgId: "org-a",
    });
    expect(mocks.resourceGetByPath).not.toHaveBeenCalledWith(
      ownerB,
      "AGENTS.md",
      expect.anything(),
    );
    expect(mocks.resourceGetByPath).not.toHaveBeenCalledWith(
      "__workspace__",
      "AGENTS.md",
      expect.anything(),
    );
    expect(prompt).toContain("# Org A Workspace Instructions");
    expect(prompt).toContain("# Org A Guardrails");
    expect(prompt).toContain("`context/company.md` - Acme: Org A company.");
    expect(prompt).not.toContain("Org B");
    expect(prompt).not.toContain("Globex");
  });

  it("loads inherited workspace instructions and indexes workspace reference resources", async () => {
    const prompt = await loadResourcesForPrompt("user@example.test");

    expect(mocks.ensurePersonalDefaults).toHaveBeenCalledWith(
      "user@example.test",
    );
    expect(prompt).toContain('<resource name="AGENTS.md" scope="workspace"');
    expect(prompt).toContain('<resource name="AGENTS.md" scope="shared"');
    expect(prompt).toContain('<resource name="AGENTS.md" scope="personal"');
    expect(prompt).toContain(
      '<resource name="instructions/guardrails.md" scope="workspace-instruction"',
    );
    expect(prompt).toContain(
      '<resource name="instructions/guardrails.md" scope="shared-instruction"',
    );
    expect(prompt).toContain(
      '<resource name="instructions/guardrails.md" scope="personal-instruction"',
    );
    expect(prompt).toContain("Protect customer data.");
    expect(prompt.indexOf('scope="workspace"')).toBeLessThan(
      prompt.indexOf('scope="shared"'),
    );
    expect(prompt.indexOf('scope="shared"')).toBeLessThan(
      prompt.indexOf('scope="personal"'),
    );
    expect(prompt.indexOf("Workspace Guardrails")).toBeLessThan(
      prompt.indexOf("Organization Guardrails"),
    );
    expect(prompt.indexOf("Organization Guardrails")).toBeLessThan(
      prompt.indexOf("Personal Guardrails"),
    );
    expect(prompt).toContain("<resource-skills>");
    expect(prompt).toContain("`company-voice` at resource");
    expect(prompt).toContain("(personal) - Personal voice override.");
    expect(prompt).toContain(
      'Use the `resources` tool with `action: "read"`, `path: "skills/company-voice/SKILL.md"` and `scope: "personal"`',
    );
    expect(prompt).not.toContain("resource-read --path");
    expect(prompt).not.toContain("Workspace voice default.");
    expect(prompt).not.toContain("Organization voice override.");
    expect(prompt).toContain('<workspace-resources scope="workspace">');
    expect(prompt).toContain("`context/brand.md` - Brand Guidelines");
    expect(prompt).toContain(
      "`context/messaging.md` - Messaging: Core value props and proof points.",
    );
    expect(prompt).not.toContain("Use `resource-read --path <path>");
  });

  it("fails prompt construction when Labs state for a resource skill is unreadable", async () => {
    resourcesById.set("skills_lab_required", {
      id: "skills_lab_required",
      path: "skills/lab-required/SKILL.md",
      owner: "__workspace__",
      mimeType: "text/markdown",
      content:
        "---\nname: lab-required\ndescription: Requires an enabled Lab.\nrequires-lab: reports.preview\n---\n\n# Lab Required",
    });
    mocks.resourceListAccessible.mockResolvedValue([
      meta("skills_lab_required"),
    ]);
    mocks.getEnabledSkillLabsForUser.mockRejectedValue(
      new Error("Labs settings unavailable"),
    );

    await expect(loadResourcesForPrompt("user@example.test")).rejects.toThrow(
      "Labs settings unavailable",
    );
  });

  it("points compact bundled skills at their docs-search skill slugs", async () => {
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: "",
      agentsMd: "",
      skills: {
        "deep-review": {
          meta: {
            name: "deep-review",
            description: "Use when reviewing risky changes.",
            scope: "both",
          },
          content: "---\nname: deep-review\n---\n# Deep Review",
          dir: ".agents/skills/deep-review",
          extraFiles: [],
        },
      },
    });

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain("<skills-summary>");
    expect(prompt).toContain("Prefer concise updates.");
    expect(prompt).toContain(
      'Read with `docs-search --slug "skill-deep-review"` before starting a task it applies to; reuse that page for the rest of the conversation.',
    );
    expect(prompt).toContain("do not repeat an equivalent docs-search lookup");
    expect(prompt).toContain("Do not use MCP resource reads for these skills.");
    expect(prompt).not.toContain("Use `docs-search` to read a skill");
  });

  it("indexes instruction files instead of inlining their markdown in compact mode", async () => {
    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain(
      '<instruction-resources scope="workspace-instruction">',
    );
    expect(prompt).toContain("`instructions/guardrails.md`");
    expect(prompt).not.toContain("Protect customer data.");
    expect(prompt).not.toContain("Narrow workspace guardrails.");
    expect(prompt).not.toContain("Prefer concise local overrides.");
  });

  it("keeps a saved personal AGENTS.md instruction in compact startup context", async () => {
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: "",
      agentsMd: "",
      skills: {},
    });
    mocks.resourceGetByPath.mockImplementation(async (owner, path) => {
      if (path === "AGENTS.md") {
        return {
          content:
            owner === "user@example.test"
              ? "# Saved personal rule\n\nAlways preserve the user's requested output format."
              : `# ${owner} rule\n\n${"context ".repeat(2_000)}`,
        };
      }
      return null;
    });

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain(
      "Always preserve the user's requested output format.",
    );
    expect(prompt).toContain("# Saved personal rule");
  });

  it("fails loudly when a durable AGENTS.md resource cannot be read", async () => {
    mocks.resourceGetByPath.mockImplementation(async (owner, path) => {
      if (owner === "user@example.test" && path === "AGENTS.md") {
        throw new Error("resource backend unavailable");
      }
      return null;
    });

    await expect(
      loadResourcesForPrompt("user@example.test", true),
    ).rejects.toThrow(
      "Unable to read durable AGENTS.md instructions for personal (user@example.test)",
    );
  });

  it("keeps aggregate compact startup resources within a fixed budget", async () => {
    const skills = Object.fromEntries(
      Array.from({ length: 80 }, (_, index) => [
        `skill-${index}`,
        {
          meta: {
            name: `skill-${index}`,
            description: `Runtime workflow ${index} ${"detail ".repeat(40)}`,
            scope: "both",
          },
          content: `# Skill ${index}`,
          dir: `.agents/skills/skill-${index}`,
          extraFiles: [],
        },
      ]),
    );
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: `# Workspace\n${"workspace ".repeat(2_000)}`,
      agentsMd: `# Template\n${"template ".repeat(2_000)}`,
      skills,
    });
    mocks.resourceGetByPath.mockImplementation(async (_owner, path) => {
      if (path === "AGENTS.md" || path === "LEARNINGS.md") {
        return { content: `# ${path}\n${"instruction ".repeat(2_000)}` };
      }
      return null;
    });

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt.length).toBeLessThan(49_000);
    expect(prompt).toContain("<context-budget-note>");
    expect(prompt).toContain("docs-search");
    expect(prompt).toContain("tool-search");
  });

  it("keeps cross-app discovery and names what it dropped when compact context overflows", async () => {
    mocks.discoverAgents.mockResolvedValueOnce(
      Array.from({ length: 30 }, (_, index) => ({
        id: index === 0 ? "analytics" : `app-${index}`,
        name: index === 0 ? "Analytics" : `App ${index}`,
        description: `Query product data ${index}. ${"capability detail ".repeat(20)}`,
      })) as never,
    );
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: `# Workspace\n${"workspace ".repeat(2_000)}`,
      agentsMd: `# Template\n${"template ".repeat(2_000)}`,
      skills: Object.fromEntries(
        Array.from({ length: 80 }, (_, index) => [
          `skill-${index}`,
          {
            meta: {
              name: `skill-${index}`,
              description: `Runtime workflow ${index} ${"detail ".repeat(40)}`,
              scope: "both",
            },
            content: `# Skill ${index}`,
            dir: `.agents/skills/skill-${index}`,
            extraFiles: [],
          },
        ]),
      ),
    });
    mocks.resourceGetByPath.mockImplementation(async (_owner, path) => {
      if (path === "AGENTS.md" || path === "LEARNINGS.md") {
        return { content: `# ${path}\n${"instruction ".repeat(2_000)}` };
      }
      return null;
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const prompt = await loadResourcesForPrompt("user@example.test", true);

      expect(prompt).toContain("<available-apps>");
      expect(prompt).toContain("Analytics (analytics)");
      expect(prompt).toContain("describe-workspace-apps");
      expect(prompt).toContain(
        "This list is a directory, not a request to involve another app.",
      );
      expect(prompt).toContain(
        "Prefer the current app's own connected integrations and tools when they can answer the request",
      );
      expect(prompt).toContain(
        "use a direct FullStory connection for session-replay questions when one is available here",
      );
      expect(prompt).toContain(
        "Use `call-agent` only when the user's requested outcome depends on data or a capability only that app can provide",
      );
      expect(prompt).toContain(
        "Use `describe-workspace-apps` only when that relevant cross-app need exists",
      );
      expect(prompt).toContain(
        "you cannot tell which peer owns it or whether a known peer can provide it",
      );
      expect(prompt).not.toContain(
        "Before building a capability another app may already own",
      );
      expect(prompt).toContain("<context-note>");
      expect(prompt).toMatch(/section\(s\) did not fit the 48,000-character/);
      expect(prompt).toContain("Treat them as unread, not as absent");
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("startup context exceeded"),
      );
      expect(warn).not.toHaveBeenCalledWith(
        expect.stringContaining("required startup context alone exceeds"),
      );
      expect(promptResourceManifestSections(prompt)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            label: "Available workspace apps",
            governance: "required",
          }),
          expect.objectContaining({
            label: "Context budget note",
            governance: "required",
          }),
        ]),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("excludes scope: dev skills from the compact skills summary", async () => {
    mocks.loadAgentsBundle.mockResolvedValueOnce({
      workspaceAgentsMd: "",
      agentsMd: "",
      skills: {
        "runtime-skill": {
          meta: {
            name: "runtime-skill",
            description: "Visible at runtime.",
            scope: "both",
          },
          content: "---\nname: runtime-skill\n---\n# Runtime",
          dir: ".agents/skills/runtime-skill",
          extraFiles: [],
        },
        "dev-only-skill": {
          meta: {
            name: "dev-only-skill",
            description: "For the human coding agent only.",
            scope: "dev",
          },
          content: "---\nname: dev-only-skill\n---\n# Dev only",
          dir: ".agents/skills/dev-only-skill",
          extraFiles: [],
        },
      },
    });

    const prompt = await loadResourcesForPrompt("user@example.test", true);

    expect(prompt).toContain("<skills-summary>");
    expect(prompt).toContain("`runtime-skill`");
    expect(prompt).not.toContain("dev-only-skill");
  });

  it("excludes scope: dev resource skills from the runtime prompt", async () => {
    const prompt = await loadResourcesForPrompt("user@example.test");

    expect(prompt).toContain("`company-voice` at resource");
    expect(prompt).not.toContain("dev-only");
    expect(prompt).not.toContain("Development-only workflow.");
  });

  it("caps an oversized shared LEARNINGS.md instead of inlining it in full in the non-lazy (compact: false) path", async () => {
    const hugeLearnings = `# Learnings\n${"- prior incident detail.\n".repeat(3_000)}`;
    mocks.resourceGetByPath.mockImplementation(async (owner, path) => {
      if (owner === "__shared__" && path === "LEARNINGS.md") {
        return { content: hugeLearnings };
      }
      return null;
    });

    const prompt = await loadResourcesForPrompt("user@example.test", false);

    expect(hugeLearnings.length).toBeGreaterThan(30_000);
    expect(prompt).toContain('<resource name="LEARNINGS.md" scope="shared"');
    expect(prompt).toContain("truncated after 30,000 characters");
    expect(prompt).toContain('Use the `resources` tool with `action: "read"`');
    expect(prompt.length).toBeLessThan(hugeLearnings.length);
  });

  it("caps an oversized personal memory/MEMORY.md instead of inlining it in full in the non-lazy (compact: false) path", async () => {
    const hugeMemory = `# Memory Index\n${"- long-term fact.\n".repeat(3_000)}`;
    mocks.resourceGetByPath.mockImplementation(async (owner, path) => {
      if (owner === "user@example.test" && path === "memory/MEMORY.md") {
        return { content: hugeMemory };
      }
      return null;
    });

    const prompt = await loadResourcesForPrompt("user@example.test", false);

    expect(hugeMemory.length).toBeGreaterThan(30_000);
    expect(prompt).toContain(
      '<resource name="memory/MEMORY.md" scope="personal"',
    );
    expect(prompt).toContain("truncated after 30,000 characters");
    expect(prompt.length).toBeLessThan(hugeMemory.length);
  });
});

describe("compact skills summary and the request registry", () => {
  const deepReviewBundle = {
    workspaceAgentsMd: "",
    agentsMd: "",
    skills: {
      "deep-review": {
        meta: {
          name: "deep-review",
          description: "Use when reviewing risky changes.",
          scope: "both",
        },
        content: "---\nname: deep-review\n---\n# Deep Review",
        dir: ".agents/skills/deep-review",
        extraFiles: [],
      },
    },
  };

  async function mountLeanHandler(
    frameworkTools: AgentChatPluginOptions["frameworkTools"],
    pluginOptions: Pick<
      AgentChatPluginOptions,
      | "validateDataWidget"
      | "reasoningEffort"
      | "actions"
      | "lazyContext"
      | "disableAutomaticContextPrefetch"
      | "initialToolNames"
      | "leanPrompt"
      | "systemPrompt"
    > = {},
  ) {
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools,
      leanPrompt: true,
      mcp: { enabled: false },
      ...pluginOptions,
    })({ h3App: createApp(), hooks: { hook: vi.fn() } });
    await routeHarness.initPromises.at(-1);
    const handler = handlerHarness.options[0];
    if (!handler) throw new Error("Lean agent handler was not created");
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    mocks.loadAgentsBundle.mockResolvedValue(deepReviewBundle);
    const systemPrompt = await runWithRequestContext(
      { userEmail: "user@example.test", orgScope: "personal" },
      () =>
        handler.systemPrompt(
          new H3Event(new Request("https://app.example.test/chat")),
        ),
    );
    return { handler, registry: handler.actions, systemPrompt };
  }

  function toolsNamedBySkillsSummary(systemPrompt: string): string[] {
    const summary =
      /<skills-summary>[\s\S]*<\/skills-summary>/.exec(systemPrompt)?.[0] ?? "";
    return [...summary.matchAll(/`([a-z][a-z0-9-]*) --(?:slug|query)/g)].map(
      (match) => match[1]!,
    );
  }

  it("gives the lean hosted registry every tool the skills summary names", async () => {
    const { registry, systemPrompt } = await mountLeanHandler({
      preset: "minimal",
      docs: true,
    });

    const named = toolsNamedBySkillsSummary(systemPrompt);
    expect(named).toContain("docs-search");
    for (const name of named) expect(registry).toHaveProperty(name);
    // Only the skill reader joins the lean first request.
    expect(registry).not.toHaveProperty("framework-search");
    // The lean prompt omits the compact framework prompt, so it carries the
    // batching rule itself.
    expect(systemPrompt).toContain("emit them in the same step");
  });

  it.each([
    {
      lazyContext: true,
      disableAutomaticContextPrefetch: true,
      deferred: false,
    },
    {
      lazyContext: false,
      disableAutomaticContextPrefetch: true,
      deferred: true,
    },
    {
      lazyContext: true,
      disableAutomaticContextPrefetch: false,
      deferred: true,
    },
  ])(
    "limits widget hints to permitted starter tools for lazy=$lazyContext opt-out=$disableAutomaticContextPrefetch",
    async ({ lazyContext, disableAutomaticContextPrefetch, deferred }) => {
      const widget = (renderer: string) => ({
        tool: {
          description: "Render a chart",
          parameters: { type: "object" as const, properties: {} },
        },
        chatUI: { renderer },
        run: async () => ({}),
      });
      const { handler } = await mountLeanHandler("minimal", {
        leanPrompt: false,
        lazyContext,
        disableAutomaticContextPrefetch,
        initialToolNames: ["starter-chart", "hidden-chart"],
        actions: () => ({
          "starter-chart": widget("starter-widget"),
          "deferred-chart": widget("deferred-widget"),
          "hidden-chart": widget("hidden-widget"),
        }),
      });
      const prompt = await runWithRequestContext(
        {
          userEmail: "user@example.test",
          orgScope: "personal",
          run: { allowedActionNames: ["starter-chart", "deferred-chart"] },
        },
        () =>
          handler.systemPrompt(
            new H3Event(new Request("https://app.example.test/chat")),
          ),
      );
      expect(prompt).toContain("starter-widget");
      expect(prompt.includes("deferred-widget")).toBe(deferred);
      expect(prompt).not.toContain("hidden-widget");
      expect(handler.actions).toHaveProperty("deferred-chart");
    },
  );

  it("forwards the context opt-out and keeps starter tools on the standard prompt path", async () => {
    const { handler, systemPrompt } = await mountLeanHandler(
      { preset: "minimal", docs: true },
      {
        disableAutomaticContextPrefetch: true,
        initialToolNames: ["starter-action"],
        leanPrompt: false,
        systemPrompt: "App-owned system prompt",
      },
    );

    expect(handler.disableAutomaticContextPrefetch).toBe(true);
    expect(handler.initialToolNames).toContain("starter-action");
    expect(handler.actions).toHaveProperty("tool-search");
    expect(systemPrompt).toContain("App-owned system prompt");
    expect(systemPrompt).not.toContain("save-memory` writes personal memory");
  });

  it("forwards the widget validator and configured reasoning effort to the runtime handler", async () => {
    const validateDataWidget = vi.fn(() => {
      throw new Error("Widget rejected by app policy");
    });
    const { handler, registry } = await mountLeanHandler("minimal", {
      validateDataWidget,
      reasoningEffort: "high",
    });

    expect(handler.reasoningEffort).toBe("high");
    const renderDataWidget = registry["render-data-widget"] as
      | { run: (input: unknown, context?: unknown) => Promise<unknown> }
      | undefined;
    expect(renderDataWidget).toBeDefined();
    const input = {
      widget: "data-table",
      table: {
        columns: [{ key: "category", label: "Category" }],
        rows: [{ category: "candidate" }],
      },
    };

    await expect(renderDataWidget!.run(input)).rejects.toThrow(
      "Widget rejected by app policy",
    );
    expect(validateDataWidget).toHaveBeenCalledWith(input, undefined);
  });

  it("drops the skills summary when the registry has no skill-read tool", async () => {
    const { registry, systemPrompt } = await mountLeanHandler("minimal");

    expect(registry).not.toHaveProperty("docs-search");
    expect(systemPrompt).not.toContain("<skills-summary>");
  });

  it("names the skill-read tool the caller passes, and drops the summary for null", async () => {
    mocks.loadAgentsBundle.mockResolvedValue(deepReviewBundle);

    const renamed = await loadResourcesForPrompt(
      "user@example.test",
      true,
      undefined,
      undefined,
      { skillReadTool: "read-skill" },
    );
    expect(renamed).toContain(
      'Read with `read-skill --slug "skill-deep-review"`',
    );
    expect(renamed).not.toContain("docs-search");

    const absent = await loadResourcesForPrompt(
      "user@example.test",
      true,
      undefined,
      undefined,
      { skillReadTool: null },
    );
    expect(absent).not.toContain("<skills-summary>");
    expect(absent).not.toContain("deep-review");
  });
});
describe("shared chat hide transport", () => {
  it("persists HTTP and tool viewer state, filters list/search, and refuses owner and outsider writes", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "hide-transport-owner@example.test";
    const viewer = "hide-transport-viewer@example.test";
    const outsider = "hide-transport-outsider@example.test";
    const id = "hide-transport-thread";
    const app = await mountResourceRoutes({
      appId: "synthetic-hide-app",
      threadAccessScope: "local",
    });
    threadStoreMocks.resolveThreadAccess.mockImplementation(
      store.resolveThreadAccess,
    );
    threadStoreMocks.listThreads.mockImplementation(store.listThreads);
    threadStoreMocks.searchThreads.mockImplementation(store.searchThreads);
    await store.createThread(owner, {
      id,
      title: "Transport plan",
      source: { appId: "synthetic-hide-app" },
      initialData: { threadData: "{}", preview: "", messageCount: 1 },
    });
    await store.grantThreadUserShare(id, viewer, "viewer", owner);
    const tool = (await createChatScriptEntries())["chat-history"];
    const request = async (email: string, path: string, body?: unknown) => {
      mocks.getSession.mockResolvedValue({ email });
      return fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads${path}`,
        { userEmail: email },
        body === undefined
          ? undefined
          : {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            },
      );
    };
    const run = (email: string, action: string, rest = {}) =>
      runWithRequestContext({ userEmail: email, run: { owner: email } }, () =>
        tool.run({ action, id, ...rest }),
      );
    const state = () =>
      getDbExec().execute({
        sql: "SELECT user_email, pinned_at, hidden_at FROM chat_thread_viewer_state WHERE thread_id = ?",
        args: [id],
      });
    try {
      expect(
        (await request(viewer, `/${id}/hide`, { hidden: "yes" })).status,
      ).toBe(400);
      expect((await state()).rows).toEqual([]);
      for (const email of [owner, outsider]) {
        expect(
          (await request(email, `/${id}/hide`, { hidden: true })).status,
        ).toBe(email === owner ? 403 : 404);
        if (email === owner)
          await expect(run(email, "hide")).rejects.toBeInstanceOf(
            ForbiddenError,
          );
        else expect(await run(email, "hide")).toContain("not found");
        if (email === outsider) {
          expect(
            (await request(email, `/${id}/pin`, { pinned: true })).status,
          ).toBe(404);
          expect(await run(email, "pin")).toContain("not found");
        }
      }
      expect((await state()).rows).toEqual([]);
      expect(
        (await request(viewer, `/${id}/pin`, { pinned: true })).status,
      ).toBe(200);
      expect(
        (await request(viewer, `/${id}/hide`, { hidden: true })).status,
      ).toBe(200);
      for (const suffix of ["", "&q=Transport"]) {
        const visible = await request(viewer, `?ownership=shared${suffix}`);
        expect((await visible.json()).threads).toEqual([]);
        const included = await request(
          viewer,
          `?ownership=shared&includeHidden=1${suffix}`,
        );
        expect((await included.json()).threads).toMatchObject([
          { id, pinnedAt: expect.any(Number), hiddenAt: expect.any(Number) },
        ]);
      }
      const single = await request(viewer, `/${id}`);
      expect(single.status).toBe(200);
      expect(await single.json()).toMatchObject({
        id,
        pinnedAt: expect.any(Number),
        hiddenAt: expect.any(Number),
      });
      expect(
        await run(viewer, "search", { query: "Transport", format: "json" }),
      ).toContain('"count": 0');
      expect(
        await run(viewer, "search", {
          query: "Transport",
          format: "json",
          includeHidden: true,
        }),
      ).toContain(id);
      expect(await run(viewer, "unhide")).toMatch(/^Unhidden chat/);
      expect(
        (await (await request(viewer, "?ownership=shared")).json()).threads,
      ).toHaveLength(1);
      expect(await run(viewer, "hide")).toMatch(/^Hidden chat/);
      expect((await store.listThreads(viewer)).length).toBe(0);
      expect(
        (await request(viewer, `/${id}/hide`, { hidden: false })).status,
      ).toBe(200);
      expect((await store.listThreads(viewer)).length).toBe(1);
      expect((await state()).rows).toEqual([
        { user_email: viewer, pinned_at: expect.any(Number), hidden_at: null },
      ]);
      expect((await store.getThread(id))?.pinnedAt).toBeNull();
    } finally {
      await store.deleteThread(id, owner);
    }
  });
});

describe("exclusive fork route validation and access", () => {
  const path = "/_agent-native/agent-chat/threads/thread-exclusive/fork";
  const source = {
    threadData: JSON.stringify({
      messages: [
        {
          id: "question",
          role: "user",
          content: [{ type: "text", text: "Question" }],
        },
      ],
    }),
    messageCount: 1,
  };
  it.each([
    { beforeMessageId: "" },
    { beforeMessageId: 3 },
    { beforeMessageId: "question", fromMessageId: "answer" },
  ])("rejects malformed boundary %j with 400", async (boundary) => {
    const app = await mountResourceRoutes();
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-exclusive",
      ownerEmail: "user@example.test",
      scope: null,
    });
    const response = await fetchWithRequestContext(
      app,
      path,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ source: { ...source, ...boundary } }),
      },
    );
    expect(response.status).toBe(400);
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
  });
  it("does not admit an exclusive fork without access in the active organization", async () => {
    const app = await mountResourceRoutes({ resolveOrgId: () => "org-other" });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue(null);
    const response = await fetchWithRequestContext(
      app,
      path,
      { userEmail: "user@example.test", orgId: "org-other" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: { ...source, beforeMessageId: "question" },
        }),
      },
    );
    expect(response.status).toBe(404);
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
    expect(threadStoreMocks.resolveThreadAccess).toHaveBeenCalledWith(
      "user@example.test",
      "thread-exclusive",
      "viewer",
      { orgId: "org-other" },
    );
  });
  it("rejects an unsupported fork purpose", async () => {
    const app = await mountResourceRoutes({ appId: "route-app" });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-exclusive",
      ownerEmail: "user@example.test",
      scope: null,
    });
    const response = await fetchWithRequestContext(
      app,
      path,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          forkPurpose: "retry",
          source: { ...source, beforeMessageId: "question" },
        }),
      },
    );
    expect(response.status).toBe(400);
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
  });
  it("rejects mismatched scope before parsing a fork body", async () => {
    const app = await mountResourceRoutes({ appId: "route-app" });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-exclusive",
      ownerEmail: "user@example.test",
      scope: { type: "workspace", id: "other" },
    });
    const response = await fetchWithRequestContext(
      app,
      `${path}?scopeType=workspace&scopeId=requested`,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "not json",
      },
    );
    expect(response.status).toBe(404);
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
  });
  it("passes a shared viewer edit through the route without trusting caller lineage", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "fork-owner@example.test";
    const viewer = "fork-viewer@example.test";
    const id = "route-shared-source";
    const newId = "route-shared-edit";
    const app = await mountResourceRoutes({ appId: "route-app" });
    mocks.getSession.mockResolvedValue({ email: viewer });
    const data = JSON.stringify({
      messages: [{ id: "question", role: "user", content: "Question" }],
    });
    try {
      const thread = await store.createThread(owner, {
        id,
        source: { appId: "route-app" },
        initialData: { threadData: data, preview: "Question", messageCount: 1 },
      });
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      threadStoreMocks.forkThread.mockImplementation(store.forkThread);
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads/${id}/fork`,
        { userEmail: viewer },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: newId,
            forkPurpose: "edit",
            editRootId: "spoofed",
            metadata: { editRootId: "spoofed" },
            source: { threadData: data, beforeMessageId: "question" },
          }),
        },
      );
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result.ownerEmail).toBe(viewer);
      expect(result.editRootId).toBeUndefined();
      expect((await store.getThread(newId))?.editRootId).toBeUndefined();
    } finally {
      await store.deleteThread(newId, viewer);
      await store.deleteThread(id, owner);
    }
  });
  it("does not let client app or root fields adopt a foreign app lineage", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "foreign-app-owner@example.test";
    const id = "foreign-app-source";
    const newId = "foreign-app-edit";
    const app = await mountResourceRoutes({ appId: "route-app" });
    mocks.getSession.mockResolvedValue({ email: owner });
    const data = JSON.stringify({
      messages: [{ id: "question", role: "user", content: "Question" }],
    });
    try {
      const thread = await store.createThread(owner, {
        id,
        source: { appId: "another-app" },
        initialData: { threadData: data, preview: "Question", messageCount: 1 },
      });
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      threadStoreMocks.forkThread.mockImplementation(store.forkThread);
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads/${id}/fork`,
        { userEmail: owner },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: newId,
            forkPurpose: "edit",
            appId: "route-app",
            editRootId: "forged",
            metadata: { appId: "route-app", editRootId: "forged" },
            source: {
              threadData: data,
              beforeMessageId: "question",
              editRootId: "forged",
            },
          }),
        },
      );
      expect(response.status).toBe(200);
      const fork = await store.getThread(newId);
      expect(fork?.editRootId).toBeUndefined();
      expect(fork?.source).toBeNull();
    } finally {
      await store.deleteThread(newId, owner);
      await store.deleteThread(id, owner);
    }
  });
  it("passes the collapsed list flag through both list and search routes", async () => {
    const app = await mountResourceRoutes({ appId: "route-app" });
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.listThreads.mockResolvedValue([]);
    threadStoreMocks.searchThreads.mockResolvedValue([]);
    for (const query of ["?collapseEdits=1", "?collapseEdits=1&q=question"]) {
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads${query}`,
        { userEmail: "user@example.test" },
      );
      expect(response.status).toBe(200);
    }
    expect(threadStoreMocks.listThreads).toHaveBeenCalledWith(
      "user@example.test",
      expect.objectContaining({ collapseEdits: true }),
    );
    expect(threadStoreMocks.searchThreads).toHaveBeenCalledWith(
      "user@example.test",
      "question",
      expect.any(Number),
      expect.objectContaining({ collapseEdits: true }),
    );
  });
  it("returns 400 for a missing authoritative exclusive boundary", async () => {
    const { ForkThreadBoundaryError } =
      await import("../chat-threads/store.js");
    const app = await mountResourceRoutes();
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-exclusive",
      ownerEmail: "user@example.test",
      scope: null,
    });
    threadStoreMocks.forkThread.mockRejectedValue(
      new ForkThreadBoundaryError(),
    );
    const response = await fetchWithRequestContext(
      app,
      path,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: { ...source, beforeMessageId: "unknown" },
        }),
      },
    );
    expect(response.status).toBe(400);
  });

  it("passes a valid exclusive boundary through the authenticated route", async () => {
    const app = await mountResourceRoutes();
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "thread-exclusive",
      ownerEmail: "user@example.test",
      scope: null,
    });
    threadStoreMocks.forkThread.mockResolvedValue({ id: "exclusive-fork" });
    const response = await fetchWithRequestContext(
      app,
      path,
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: "exclusive-fork",
          source: { ...source, beforeMessageId: "question" },
        }),
      },
    );
    expect(response.status).toBe(200);
    expect(threadStoreMocks.forkThread).toHaveBeenCalledWith(
      "thread-exclusive",
      "user@example.test",
      {
        id: "exclusive-fork",
        source: expect.objectContaining({
          beforeMessageId: "question",
          threadData: source.threadData,
        }),
        sourceAccessGranted: true,
      },
    );
  });
});

// App-local access/target attribution contract landed in 13c99175b8.
// Historical aggregate route assertions above retain their explicit aggregate setup.
describe("local fork source attribution combined with edit lineage", () => {
  it("lets explicit local mode override aggregate test setup and rejects foreign source before parsing", async () => {
    const app = await mountResourceRoutes({
      appId: "local-fork-app",
      threadAccessScope: "local",
    });
    const owner = "local-fork-foreign@example.test";
    mocks.getSession.mockResolvedValue({ email: owner });
    threadStoreMocks.resolveThreadAccess.mockResolvedValue({
      id: "local-foreign-source",
      ownerEmail: owner,
      scope: null,
      source: { appId: "another-fork-app" },
    });
    const response = await fetchWithRequestContext(
      app,
      "/_agent-native/agent-chat/threads/local-foreign-source/fork",
      { userEmail: owner },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "invalid json that must not be parsed",
      },
    );
    expect(response.status).toBe(404);
    expect(threadStoreMocks.forkThread).not.toHaveBeenCalled();
  });

  it("ignores client source attribution and derives matching edit app and root on the server", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "local-fork-owned@example.test";
    const id = "local-owned-fork-root";
    const newId = "local-owned-fork-edit";
    const app = await mountResourceRoutes({
      appId: "local-fork-app",
      threadAccessScope: "local",
    });
    const data = JSON.stringify({
      messages: [{ id: "question", role: "user", content: "Question" }],
    });
    mocks.getSession.mockResolvedValue({ email: owner });
    try {
      const thread = await store.createThread(owner, {
        id,
        source: { appId: "local-fork-app" },
        initialData: { threadData: data, preview: "Question", messageCount: 1 },
      });
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      threadStoreMocks.forkThread.mockImplementation(store.forkThread);
      const source = {
        threadData: data,
        beforeMessageId: "question",
        title: "Question",
        preview: "Question",
        messageCount: 1,
      };
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads/${id}/fork`,
        { userEmail: owner },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: newId,
            forkPurpose: "edit",
            trustedAppId: "forged-app",
            targetSource: { appId: "forged-app", platform: "external" },
            editRootId: "forged-root",
            source,
          }),
        },
      );
      expect(response.status).toBe(200);
      expect(threadStoreMocks.forkThread).toHaveBeenCalledWith(id, owner, {
        id: newId,
        source,
        sourceAccessGranted: true,
        targetSource: { appId: "local-fork-app" },
        forkPurpose: "edit",
        trustedAppId: "local-fork-app",
      });
      const result = await response.json();
      expect(result.source).toEqual({ appId: "local-fork-app" });
      expect(result.editRootId).toBe(id);
      const persisted = await store.getThread(newId);
      expect(persisted?.source).toEqual({ appId: "local-fork-app" });
      expect(persisted?.editRootId).toBe(id);
    } finally {
      await store.deleteThread(newId, owner);
      await store.deleteThread(id, owner);
    }
  });

  it("keeps edit_root_id for an org-scoped thread when the route resolves the org from the event", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "local-fork-org-owned@example.test";
    const id = "local-org-fork-root";
    const newId = "local-org-fork-edit";
    const data = JSON.stringify({
      messages: [{ id: "question", role: "user", content: "Question" }],
    });
    const app = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: undefined,
      resolveOrgId: () => "acme",
    });
    mocks.getSession.mockResolvedValue({ email: owner, orgId: "acme" });
    try {
      const thread = await store.createThread(owner, {
        id,
        orgId: "acme",
        source: { appId: "app-a" },
        initialData: { threadData: data, preview: "Question", messageCount: 1 },
      });
      threadStoreMocks.resolveThreadAccess.mockResolvedValue(thread);
      threadStoreMocks.forkThread.mockImplementation(store.forkThread);
      // No org in the outer request context: the ALS boundary installs
      // tracking scope only, so the route must supply the event's org.
      const response = await fetchWithRequestContext(
        app,
        `/_agent-native/agent-chat/threads/${id}/fork`,
        { userEmail: owner },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: newId,
            forkPurpose: "edit",
            source: { threadData: data, beforeMessageId: "question" },
          }),
        },
      );
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result.editRootId).toBe(id);
      expect((await store.getThread(newId))?.editRootId).toBe(id);
    } finally {
      await store.deleteThread(newId, owner);
      await store.deleteThread(id, owner);
    }
  });

  it("does not join an owned same-org edit root when the explicit target app differs", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    const owner = "local-fork-target-mismatch@example.test";
    const id = "local-target-mismatch-root";
    const newId = "local-target-mismatch-edit";
    const data = JSON.stringify({
      messages: [{ id: "question", role: "user", content: "Question" }],
    });
    try {
      await store.createThread(owner, {
        id,
        source: { appId: "local-fork-app" },
        initialData: { threadData: data, preview: "Question", messageCount: 1 },
      });
      const fork = await store.forkThread(id, owner, {
        id: newId,
        source: { threadData: data, beforeMessageId: "question" },
        forkPurpose: "edit",
        trustedAppId: "local-fork-app",
        targetSource: { appId: "another-fork-app" },
      });
      expect(fork?.editRootId).toBeUndefined();
      expect(fork?.source).toEqual({ appId: "another-fork-app" });
      const persisted = await store.getThread(newId);
      expect(persisted?.editRootId).toBeUndefined();
      expect(persisted?.source).toEqual({ appId: "another-fork-app" });
    } finally {
      await store.deleteThread(newId, owner);
      await store.deleteThread(id, owner);
    }
  });
});

describe("local app run routes", () => {
  beforeEach(() => {
    mocks.getSession.mockResolvedValue({ email: "user@example.test" });
  });
  async function seedRunBoundary() {
    const db = getDbExec();
    for (const [id, app, owner] of [
      ["run-boundary-local", "app-a", "user@example.test"],
      ["run-boundary-foreign", "app-b", "user@example.test"],
      ["run-boundary-legacy", null, "user@example.test"],
      ["run-boundary-other-owner", "app-a", "other@example.test"],
    ]) {
      await db.execute({
        sql: "INSERT INTO chat_threads (id, owner_email, title, source_app_id, message_count, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1, 1) ON CONFLICT (id) DO NOTHING",
        args: [id, owner, id, app],
      });
      await db.execute({
        sql: "INSERT INTO agent_runs (id, thread_id, turn_id, status, started_at, completed_at) VALUES (?, ?, ?, 'completed', 1, 2) ON CONFLICT (id) DO NOTHING",
        args: [`run-${id}`, id, `turn-${id}`],
      });
    }
  }

  it("defaults thread opens to local app scope and cannot be widened by browser selectors", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    threadStoreMocks.resolveThreadAccess.mockImplementation(
      store.resolveThreadAccess,
    );
    const h3App = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: undefined,
    });
    await seedRunBoundary();
    for (const id of [
      "run-boundary-foreign",
      "run-boundary-legacy",
      "run-boundary-other-owner",
    ]) {
      const response = await fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/threads/${id}?includeExternal=1&sourceAppId=app-b`,
        { userEmail: "user@example.test" },
      );
      expect(response.status, id).toBe(404);
    }
    const allowed = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/run-boundary-local",
      { userEmail: "user@example.test" },
    );
    expect(allowed.status).toBe(200);
    expect((await allowed.json()).id).toBe("run-boundary-local");
    threadStoreMocks.listThreads.mockImplementation(store.listThreads);
    const collection = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads?includeExternal=1&sourceAppId=app-b",
      { userEmail: "user@example.test" },
    );
    expect(collection.status).toBe(200);
    expect(
      (await collection.json()).threads.map(
        (thread: { id: string }) => thread.id,
      ),
    ).toEqual(["run-boundary-local"]);
    for (const id of ["run-boundary-foreign", "run-boundary-legacy"]) {
      const response = await fetchWithRequestContext(
        h3App,
        "/_agent-native/agent-chat/threads?includeExternal=1",
        { userEmail: "user@example.test" },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, title: "changed" }),
        },
      );
      expect(response.status, id).toBe(404);
      expect((await store.getThread(id))?.title).toBe(id);
    }
  });

  it("attributes a new local fork so it can be reopened after reload", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    threadStoreMocks.resolveThreadAccess.mockImplementation(
      store.resolveThreadAccess,
    );
    threadStoreMocks.forkThread.mockImplementation(store.forkThread);
    const h3App = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: undefined,
    });
    await seedRunBoundary();
    const fork = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/run-boundary-local/fork",
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "run-boundary-local-fork" }),
      },
    );
    expect(fork.status).toBe(200);
    expect((await fork.json()).source).toEqual({ appId: "app-a" });
    expect(
      (await store.getThread("run-boundary-local-fork"))?.source?.appId,
    ).toBe("app-a");
    const reopened = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/run-boundary-local-fork",
      { userEmail: "user@example.test" },
    );
    expect(reopened.status).toBe(200);
    expect((await reopened.json()).id).toBe("run-boundary-local-fork");
  });

  it("fails closed on thread opens when the trusted app is missing", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    threadStoreMocks.resolveThreadAccess.mockImplementation(
      store.resolveThreadAccess,
    );
    const h3App = await mountResourceRoutes({
      appId: " ",
      threadAccessScope: undefined,
    });
    await seedRunBoundary();
    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/run-boundary-local",
      { userEmail: "user@example.test" },
    );
    expect(response.status).toBe(404);
    const created = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads",
      { userEmail: "user@example.test" },
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "run-boundary-unattributed-new" }),
      },
    );
    expect(created.status).toBe(404);
    expect(await store.getThread("run-boundary-unattributed-new")).toBeNull();
  });

  it("retains a trusted aggregate host contract for foreign and legacy thread opens", async () => {
    const store = await vi.importActual<
      typeof import("../chat-threads/store.js")
    >("../chat-threads/store.js");
    threadStoreMocks.resolveThreadAccess.mockImplementation(
      store.resolveThreadAccess,
    );
    const h3App = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: "aggregate",
    });
    await seedRunBoundary();
    for (const id of ["run-boundary-foreign", "run-boundary-legacy"]) {
      const response = await fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/threads/${id}`,
        { userEmail: "user@example.test" },
      );
      expect(response.status, id).toBe(200);
      expect((await response.json()).id).toBe(id);
    }
    const foreignOwner = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/threads/run-boundary-other-owner",
      { userEmail: "user@example.test" },
    );
    expect(foreignOwner.status).toBe(404);
  });

  it("lists only the trusted app and owner regardless of browser selectors", async () => {
    const h3App = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: undefined,
    });
    await seedRunBoundary();
    const response = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/runs/list?goalId=chat&sourceAppId=app-b&includeExternal=true",
      { userEmail: "user@example.test" },
    );
    expect(response.status).toBe(200);
    expect(
      (await response.json()).runs.map((run: { id: string }) => run.id),
    ).toEqual(["run-run-boundary-local"]);
  });

  it("denies foreign-app, legacy and foreign-owner run controls and thread lookups", async () => {
    const h3App = await mountResourceRoutes({
      appId: "app-a",
      threadAccessScope: undefined,
    });
    await seedRunBoundary();
    for (const id of [
      "run-boundary-foreign",
      "run-boundary-legacy",
      "run-boundary-other-owner",
    ]) {
      for (const [suffix, method] of [
        ["events", "GET"],
        ["retry-projection", "POST"],
        ["abort", "POST"],
      ]) {
        const response = await fetchWithRequestContext(
          h3App,
          `/_agent-native/agent-chat/runs/run-${id}/${suffix}`,
          { userEmail: "user@example.test" },
          { method },
        );
        expect(response.status, `${id}/${suffix}`).toBe(404);
      }
      for (const suffix of ["active", "latest"]) {
        const response = await fetchWithRequestContext(
          h3App,
          `/_agent-native/agent-chat/runs/${suffix}?threadId=${id}`,
          { userEmail: "user@example.test" },
        );
        if (suffix === "active") {
          expect(response.status, `${id}/${suffix}`).toBe(200);
          expect(await response.json()).toEqual({
            active: false,
            threadId: id,
            status: "unknown",
            heartbeatAt: null,
            lastProgressAt: null,
          });
        } else {
          expect(response.status, `${id}/${suffix}`).toBe(404);
        }
      }
      const response = await fetchWithRequestContext(
        h3App,
        `/_agent-native/agent-chat/runs/turn/turn-${id}/abort`,
        { userEmail: "user@example.test" },
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ threadId: id }),
        },
      );
      expect(response.status, `${id}/turn-abort`).toBe(404);
    }
    const allowed = await fetchWithRequestContext(
      h3App,
      "/_agent-native/agent-chat/runs/run-run-boundary-local/events",
      { userEmail: "user@example.test" },
    );
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("content-type")).toContain("text/event-stream");
    await allowed.body?.cancel();
  });
});
