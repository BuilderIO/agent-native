import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { actionArgumentsHash } from "../../action-arguments-identity.js";
import { isOutsideAgentCall } from "../../action-caller.js";
import { defineAction, type ActionRunContext } from "../../action.js";
import { approvalKeyWithArguments } from "../../agent/approval-key.js";
import {
  toolCallCacheKey,
  type ActionEntry,
} from "../../agent/production-agent.js";
import type { AgentChatEvent } from "../../agent/types.js";
import type { AuditEvent } from "../../audit/types.js";
import { CORE_ACTION_GROUPS } from "../../framework-tools.js";
import { frameworkMcpTool } from "../../mcp/framework-tools.js";
import {
  getRequestRunContext,
  runWithRequestContext,
} from "../request-context.js";
import {
  a2aApprovalNotice,
  addAgentProfileExamples,
  assembleA2AFinalResponse,
  buildAuthenticatedAgentA2ASkills,
  buildPublicAgentA2ASkills,
  executeApprovedA2AToolCall,
  filterDelegatedA2ACapabilityActions,
  filterDelegatedRegistry,
  filterDirectA2AActions,
  filterDirectA2AWriteActions,
  filterMcpOnlyActions,
  resolveDirectA2AAction,
  resolveInitialToolNames,
  runA2AAgentLoop,
  runMCPAgentLoop,
} from "./action-filters-a2a.js";

const auditRows = vi.hoisted(() => [] as AuditEvent[]);
const taskEvents = vi.hoisted(() => new Map<string, AgentChatEvent[]>());
const runStoreReads = vi.hoisted(() => ({
  journal: vi.fn(),
  ledger: vi.fn(),
}));

vi.mock("../../audit/store.js", () => ({
  insertAuditEvent: async (event: AuditEvent) => {
    auditRows.push(event);
  },
}));
vi.mock("../../agent/run-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../agent/run-store.js")>()),
  BACKGROUND_PROCESSING_RUN_STALE_MS: 45_000,
  getCurrentTurnEventsForThread: async (threadId: string) => {
    runStoreReads.journal(threadId);
    return taskEvents.get(threadId) ?? [];
  },
  readLedgerEntry: async (threadId: string) => {
    runStoreReads.ledger(threadId);
    return null;
  },
}));

function action(overrides: Partial<ActionEntry> = {}): ActionEntry {
  return {
    tool: { description: "Read", parameters: { type: "object" } },
    run: vi.fn(),
    http: { method: "GET" },
    readOnly: true,
    publicAgent: {
      expose: true,
      readOnly: true,
      requiresAuth: true,
      isConsequential: false,
    },
    ...overrides,
  };
}

describe("executeApprovedA2AToolCall", () => {
  it("runs the approved call once, under its lease rather than the paused task's journal, and links its row to the task", async () => {
    const input = { to: "ceo@example.test" };
    const approvalKey = toolCallCacheKey("send-email", input);
    // The paused task already holds an identical completed call; read as the
    // replay's journal, it would stand in for the approved one.
    taskEvents.set("task-1", [
      { type: "tool_start", id: "call-0", tool: "send-email", input },
      {
        type: "tool_done",
        id: "call-0",
        tool: "send-email",
        input,
        result: "sent earlier",
        completedSideEffect: true,
      },
    ]);
    auditRows.length = 0;
    runStoreReads.journal.mockClear();
    runStoreReads.ledger.mockClear();
    const sent = vi.fn(async () => "sent");
    const sendEmail = defineAction({
      description: "Send an email",
      schema: z.object({ to: z.string() }),
      http: { method: "POST" },
      needsApproval: true,
      run: async (_args, ctx) => sent(ctx),
    }) as ActionEntry;

    const result = await executeApprovedA2AToolCall(
      {
        id: "approval-1",
        taskId: "task-1",
        ownerEmail: "owner@example.test",
        orgId: "org-1",
        tool: "send-email",
        input,
        // A paused A2A task stores the key bound to the arguments it approved.
        approvalKey: approvalKeyWithArguments(
          approvalKey,
          actionArgumentsHash(input),
        ),
        callId: "call-1",
      },
      {
        actions: { "send-email": sendEmail },
        appId: "mail",
        // The approval route's execution lease: its own thread, the task's turn.
        signal: new AbortController().signal,
        threadId: "a2a-task:task-1",
        turnId: "task-1",
      },
    );

    // The result says whether the call's side effect completed.
    expect(result).toEqual({
      status: "completed",
      output: "sent",
      completedSideEffect: true,
    });
    expect(sent).toHaveBeenCalledOnce();
    const threadsRead = [
      ...runStoreReads.journal.mock.calls,
      ...runStoreReads.ledger.mock.calls,
    ].map(([threadId]) => threadId);
    expect(threadsRead).not.toContain("task-1");
    const ctx = sent.mock.calls[0]![0] as Record<string, unknown>;
    expect(ctx).toMatchObject({
      userEmail: "owner@example.test",
      orgId: "org-1",
      caller: "tool",
      networkProtocol: "a2a",
      networkId: "task-1",
      approvedToolCallKey: approvalKey,
      threadId: "a2a-task:task-1",
      turnId: "task-1",
    });
    expect(isOutsideAgentCall(ctx as ActionRunContext)).toBe(true);
    for (const key of ["runId", "auditOverride"]) {
      expect(ctx[key]).toBeUndefined();
    }
    expect(auditRows).toHaveLength(1);
    // The same network source as the paused task's own rows.
    expect(auditRows[0]).toMatchObject({
      action: "send-email",
      status: "success",
      caller: "tool",
      actorEmail: "owner@example.test",
      threadId: "task-1",
      turnId: "task-1",
      runId: "task-1",
      networkProtocol: "a2a",
      networkId: "task-1",
      networkPeer: null,
      approval: "a2a-review",
    });
  });
});

it("reads an A2A approval's notice as its owner, over A2A", async () => {
  const approvalNotice = vi.fn(async () => "Sends this draft");
  const action = defineAction({
    description: "Send a draft.",
    schema: z.object({ id: z.string(), limit: z.number().default(5) }),
    needsApproval: true,
    approvalNotice,
    run: async () => ({ ok: true }),
  }) as unknown as ActionEntry;

  await expect(
    a2aApprovalNotice(
      {
        id: "approval-1",
        taskId: "task-1",
        ownerEmail: "owner@example.com",
        orgId: "org-1",
        tool: "send-draft",
        input: { id: "draft-1" },
        approvalKey: "key",
        callId: "call-1",
        createdAt: 123,
      },
      {
        actions: { "send-draft": action },
        signal: new AbortController().signal,
      },
    ),
  ).resolves.toBe("Sends this draft");
  expect(approvalNotice).toHaveBeenCalledWith(
    { id: "draft-1", limit: 5 },
    expect.objectContaining({
      networkProtocol: "a2a",
      userEmail: "owner@example.com",
      orgId: "org-1",
      askedAt: 123,
    }),
  );
});

describe("filterDelegatedRegistry", () => {
  const named = (names: string[], make: () => ActionEntry = action) =>
    Object.fromEntries(names.map((name) => [name, make()]));

  it("keeps app actions and the allowlisted framework tools", () => {
    const registry = {
      ...named(["list-decks", "create-deck"]),
      ...named(["share-resource", "manage-automations"], () =>
        frameworkMcpTool(action()),
      ),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual(
      Object.keys(registry),
    );
  });

  it("drops runtime tools by name even when an app action reuses the name", () => {
    const registry = {
      ...named(["list-decks"]),
      ...named(["web-request", "call-agent", "bash", "db-exec", "run-code"]),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "list-decks",
    ]);
  });

  it("drops a framework tool the allowlist does not name, whatever its name", () => {
    const registry = {
      ...named(["list-decks"]),
      ...named(["manage-jobs", "save-data-program"], () =>
        frameworkMcpTool(action()),
      ),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "list-decks",
    ]);
  });

  const rawInput = (field: string, overrides: Partial<ActionEntry> = {}) =>
    action({
      tool: {
        description: "Raw input",
        parameters: {
          type: "object",
          properties: { [field]: { type: "string" } },
          required: [field],
        },
      },
      ...overrides,
    });

  it.each(["sql", "code", "script", "expression"])(
    "keeps an app action that takes a raw %s string, direct MCP opt-out or not",
    (field) => {
      const registry = {
        raw: rawInput(field),
        "raw-direct-opt-out": rawInput(field, { mcpTool: false }),
      };

      expect(Object.keys(filterDelegatedRegistry(registry))).toEqual(
        Object.keys(registry),
      );
    },
  );

  it("keeps an app action that opted out of direct MCP", () => {
    const registry = { "list-decks": action({ mcpTool: false }) };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "list-decks",
    ]);
  });

  it("excludes entries the app agent cannot use after the registry merge", () => {
    const registry = {
      "ui-only": action({ uiOnly: true }),
      "agent-hidden": action({ agentTool: false }),
      "mcp-only": action({ agentTool: false, mcpTool: true }),
      "app-only": action({ mcpTool: false }),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "app-only",
    ]);
  });

  it("drops runtime names whatever their input", () => {
    const registry = {
      "list-decks": action(),
      "web-request": rawInput("code"),
      bash: rawInput("script"),
      "run-code": rawInput("code"),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "list-decks",
    ]);
  });

  it("drops db-, provider-api- and seed- names and CLI wrappers", () => {
    const registry = {
      "list-decks": action(),
      ...named(["db-status", "provider-api-request", "seed-demo-data"]),
      "run-script": action({ cliWrapper: true }),
    };

    expect(Object.keys(filterDelegatedRegistry(registry))).toEqual([
      "list-decks",
    ]);
  });
});

describe("delegated agent loops", () => {
  it.each([
    ["A2A", runA2AAgentLoop],
    ["ask_app", runMCPAgentLoop],
  ])(
    "keep the %s run context on the model and effort each call uses",
    async (_name, runLoop) => {
      const seen: unknown[] = [];
      await runWithRequestContext(
        { userEmail: "owner@example.test", run: { model: "claude-haiku-4-5" } },
        () =>
          runLoop(
            {
              model: "claude-haiku-4-5",
              reasoningEffort: "high",
              onModelSettings: (model, effort) => seen.push([model, effort]),
            } as Parameters<typeof runLoop>[0],
            {},
            undefined,
            {
              runner: (async (loopOptions: Parameters<typeof runLoop>[0]) => {
                loopOptions.onModelSettings?.("claude-haiku-4-5", "high");
                loopOptions.onModelSettings?.("claude-sonnet-5", "medium");
                const run = getRequestRunContext();
                seen.push([run?.model, run?.reasoningEffort]);
              }) as never,
            },
          ),
      );

      expect(seen).toEqual([
        ["claude-haiku-4-5", "high"],
        ["claude-sonnet-5", "medium"],
        ["claude-sonnet-5", "medium"],
      ]);
    },
  );
});

describe("assembleA2AFinalResponse", () => {
  it("preserves the agent loop error code as structured terminal data", () => {
    let thrown: unknown;
    try {
      assembleA2AFinalResponse([], [], {
        outcome: {
          state: "failed",
          code: "missing_credentials",
          retryable: false,
          message: "The provider connection is missing.",
        },
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({
      message: "The provider connection is missing.\ncode: missing_credentials",
      agentNativeErrorCode: "missing_credentials",
    });
  });
});

describe("filterDirectA2AActions", () => {
  it("adds each profile example only to a clearly matching skill", () => {
    const skills = [
      {
        id: "generate-qr-code",
        name: "Generate QR code",
        description: "Generate a QR code image for a URL or text.",
      },
      {
        id: "update-slide",
        name: "Update slide",
        description: "Edit the selected presentation slide.",
      },
    ];

    expect(
      addAgentProfileExamples(skills, {
        whenToUse: [
          "Generate a QR code for this link",
          "Create a QR code for this clip",
          "Add this QR code to the selected slide",
        ],
      }),
    ).toEqual([
      {
        ...skills[0],
        examples: [
          "Generate a QR code for this link",
          "Create a QR code for this clip",
        ],
      },
      skills[1],
    ]);
  });

  it("does not assign an example when multiple skills match equally", () => {
    const skills = [
      { id: "qr-one", name: "QR code one", description: "Generate QR codes" },
      { id: "qr-two", name: "QR code two", description: "Generate QR codes" },
    ];

    expect(
      addAgentProfileExamples(skills, { whenToUse: ["Generate a QR code"] }),
    ).toEqual(skills);
  });

  it("publishes input schemas for public and authenticated skill cards", () => {
    const inputSchema = {
      type: "object",
      properties: { question: { type: "string" } },
      required: ["question"],
    };

    const publicSkills = buildPublicAgentA2ASkills({
      public: action({
        tool: { description: "Ask", parameters: inputSchema },
        publicAgent: {
          expose: true,
          readOnly: true,
          requiresAuth: false,
        },
      }),
    });
    const authenticatedSkills = buildAuthenticatedAgentA2ASkills(
      {
        authenticated: action({
          tool: { description: "Ask", parameters: inputSchema },
        }),
      },
      { connectorCatalog: ["authenticated"] },
    );

    expect(publicSkills[0]?.inputSchema).toEqual(inputSchema);
    expect(authenticatedSkills[0]?.readOnly).toBe(true);
    expect(authenticatedSkills[0]?.inputSchema).toEqual(inputSchema);
  });

  it("never exposes a raw query or code input to a sibling app", () => {
    const rawInput = (field: string) =>
      action({
        tool: {
          description: "Run it",
          parameters: {
            type: "object",
            properties: { [field]: { type: "string" } },
            required: [field],
          },
        },
      });
    const actions = {
      "raw-sql": rawInput("sql"),
      "raw-code": rawInput("code"),
      "raw-script": rawInput("script"),
      "raw-expression": rawInput("expression"),
      "raw-optional-sql": action({
        tool: {
          description: "Run optional SQL",
          parameters: {
            type: "object",
            properties: { sql: { type: ["string", "null"] } },
          },
        },
      }),
      "search-text": rawInput("query"),
      semantic: action({
        tool: {
          description: "Metrics",
          parameters: {
            type: "object",
            properties: { days: { type: "number" } },
          },
        },
      }),
    };

    expect(
      Object.keys(
        filterDirectA2AActions(actions, {
          connectorCatalog: Object.keys(actions),
        }),
      ).sort(),
    ).toEqual(["search-text", "semantic"]);
  });

  it("keeps a read whose MCP calls may ask for approval, and drops one that always may", () => {
    const actions = {
      "mcp-asks": action({
        mcpNeedsApproval: () => true,
        approvalNotice: () => "Allow up to $5.00 of BigQuery today?",
        approvalProof: "review-page",
      }),
      "always-asks": action({ needsApproval: () => true }),
    };

    expect(
      Object.keys(
        filterDirectA2AActions(actions, {
          connectorCatalog: Object.keys(actions),
        }),
      ),
    ).toEqual(["mcp-asks"]);
  });

  it("reads `mcpTool` as catalog membership and as a veto", () => {
    const actions = {
      "list-plans": action({ mcpTool: true }),
      "find-plans": action({ mcpTool: "search" }),
      "get-plan": action(),
      "open-inspector": action({ mcpTool: false }),
    };

    expect(Object.keys(filterDirectA2AActions(actions, {})).sort()).toEqual([
      "find-plans",
      "list-plans",
    ]);

    expect(
      Object.keys(
        filterDirectA2AActions(actions, {
          connectorCatalog: ["get-plan", "open-inspector"],
        }),
      ).sort(),
    ).toEqual(["find-plans", "get-plan", "list-plans"]);
  });

  it("inherits agentTool when mcpTool is undefined, and lets mcpTool override it", () => {
    const actions = {
      "hidden-read": action({ agentTool: false }),
      "mcp-only-read": action({ agentTool: false, mcpTool: true }),
    };

    expect(
      Object.keys(
        filterDirectA2AActions(actions, {
          connectorCatalog: ["hidden-read", "mcp-only-read"],
        }),
      ),
    ).toEqual(["mcp-only-read"]);

    expect(Object.keys(filterDirectA2AActions(actions, {}))).toEqual([
      "mcp-only-read",
    ]);
  });

  it("collects only the MCP-only actions for the external mounts", () => {
    expect(
      Object.keys(
        filterMcpOnlyActions({
          "mcp-only": action({ agentTool: false, mcpTool: true }),
          "mcp-only-unlisted": action({ agentTool: false, mcpTool: "search" }),
          "agent-hidden": action({ agentTool: false }),
          "catalog-member": action({ mcpTool: true }),
          normal: action(),
        }),
      ),
    ).toEqual(["mcp-only", "mcp-only-unlisted"]);
  });

  it("allows a raw query input only with an explicit opt-in", () => {
    const actions = {
      "raw-sql": action({
        tool: {
          description: "Run SQL",
          parameters: {
            type: "object",
            properties: { sql: { type: "string" } },
            required: ["sql"],
          },
        },
        publicAgent: {
          expose: true,
          readOnly: true,
          requiresAuth: true,
          allowRawQueryInput: true,
        },
      }),
    };

    expect(
      Object.keys(
        filterDirectA2AActions(actions, { connectorCatalog: ["raw-sql"] }),
      ),
    ).toEqual(["raw-sql"]);
  });

  it("converts the schema of only the actions every other check selects", () => {
    const exposed = (readOnly: boolean) => {
      const schema = z.object({ id: z.string() });
      const convert = vi.spyOn(
        (schema as any)["~standard"].jsonSchema,
        "input",
      );
      const entry = defineAction({
        description: "Read",
        schema,
        readOnly,
        publicAgent: { expose: true, readOnly: true, requiresAuth: true },
        run: async () => "ok",
      });
      return { entry, convert };
    };
    const allowed = exposed(true);
    const uncataloged = exposed(true);
    const mutation = exposed(false);

    expect(
      Object.keys(
        filterDirectA2AActions(
          {
            allowed: allowed.entry,
            uncataloged: uncataloged.entry,
            mutation: mutation.entry,
          },
          { connectorCatalog: ["allowed", "mutation"] },
        ),
      ),
    ).toEqual(["allowed"]);
    expect(
      [allowed, uncataloged, mutation].map(
        ({ convert }) => convert.mock.calls.length,
      ),
    ).toEqual([1, 0, 0]);
  });

  it("allows only cataloged authenticated reads", () => {
    const actions = {
      allowed: action(),
      uncataloged: action(),
      mutation: action({ readOnly: false }),
      hidden: action({ agentTool: false }),
      approval: action({ needsApproval: true }),
      public: action({
        publicAgent: {
          expose: true,
          readOnly: true,
          requiresAuth: false,
        },
      }),
    };

    expect(
      Object.keys(
        filterDirectA2AActions(actions, {
          connectorCatalog: [
            "allowed",
            "mutation",
            "hidden",
            "approval",
            "public",
          ],
        }),
      ),
    ).toEqual(["allowed"]);
  });

  it("supports authenticated-read auto exposure while honoring denyActions", () => {
    const result = filterDirectA2AActions(
      {
        allowed: action(),
        denied: action(),
        post: action({ http: { method: "POST" } }),
        "db-query": action(),
        "seed-demo": action(),
        "list-extensions": action(),
        "list-browser-sessions": action(),
      },
      {
        externalAgents: {
          authenticatedReads: "auto",
          denyActions: ["denied"],
        },
      },
    );

    expect(Object.keys(result)).toEqual(["allowed"]);
  });

  it("advertises exposed writes as message-only delegated capabilities", () => {
    const write = action({
      tool: {
        description: "Create a campaign.",
        parameters: {
          type: "object",
          properties: { title: { type: "string" } },
          required: ["title"],
        },
      },
      http: { method: "POST" },
      readOnly: false,
      publicAgent: {
        expose: true,
        readOnly: false,
        requiresAuth: true,
      },
    });

    const skills = buildAuthenticatedAgentA2ASkills(
      { "create-campaign": write },
      {},
    );

    expect(skills).toEqual([
      {
        id: "create-campaign",
        name: "create-campaign",
        description: "Create a campaign.",
        publicAgent: write.publicAgent,
        readOnly: false,
      },
    ]);
    expect(skills[0]).not.toHaveProperty("inputSchema");
    expect(filterDirectA2AActions({ "create-campaign": write }, {})).toEqual(
      {},
    );
    expect(buildPublicAgentA2ASkills({ "create-campaign": write })).toEqual([]);
  });

  it("applies agentTool and deny policy to delegated capabilities", () => {
    const write = (overrides: Partial<ActionEntry> = {}) =>
      action({
        http: { method: "POST" },
        readOnly: false,
        publicAgent: {
          expose: true,
          readOnly: false,
          requiresAuth: true,
        },
        ...overrides,
      });
    const actions = {
      allowed: write(),
      denied: write(),
      hidden: write({ agentTool: false }),
      unexposed: write({ publicAgent: undefined }),
    };

    expect(
      Object.keys(
        filterDelegatedA2ACapabilityActions(actions, {
          externalAgents: { denyActions: ["denied"] },
        }),
      ),
    ).toEqual(["allowed"]);
  });
});

describe("filterDirectA2AWriteActions", () => {
  const directWrite = (
    overrides: Partial<ActionEntry> = {},
    exposure: Partial<NonNullable<ActionEntry["publicAgent"]>> = {},
  ) =>
    action({
      http: { method: "POST" },
      readOnly: false,
      mcpTool: true,
      publicAgent: {
        expose: true,
        readOnly: false,
        requiresAuth: true,
        directWrite: true,
        ...exposure,
      },
      ...overrides,
    });

  it("admits only writes that opt in by name and need a signed-in user", () => {
    const actions = {
      "add-note": directWrite(),
      "not-opted-in": directWrite({}, { directWrite: undefined }),
      "no-auth": directWrite({}, { requiresAuth: false }),
      consequential: directWrite({}, { isConsequential: true }),
      approval: directWrite({ needsApproval: true }),
      "not-served": directWrite({ mcpTool: false }),
      "ui-only": directWrite({ uiOnly: true }),
      denied: directWrite(),
      "read-claims-write": directWrite({ readOnly: true }),
    };

    expect(
      Object.keys(
        filterDirectA2AWriteActions(actions, {
          externalAgents: { denyActions: ["denied"] },
        }),
      ),
    ).toEqual(["add-note"]);
  });

  it("keeps an opted-in write out of the read-only path and off the agent card", () => {
    const actions = { "add-note": directWrite() };

    expect(filterDirectA2AActions(actions, {})).toEqual({});
    expect(filterDelegatedA2ACapabilityActions(actions, {})).toEqual({});
    expect(buildAuthenticatedAgentA2ASkills(actions, {})).toEqual([]);
  });
});

describe("resolveDirectA2AAction", () => {
  const actions = {
    "get-note": action({
      readOnly: true,
      mcpTool: true,
      publicAgent: { expose: true, readOnly: true, requiresAuth: true },
    }),
    "add-note": action({
      http: { method: "POST" },
      readOnly: false,
      mcpTool: true,
      publicAgent: {
        expose: true,
        readOnly: false,
        requiresAuth: true,
        directWrite: true,
      },
    }),
  };

  it("runs an opted-in write only for a caller verified as the user", () => {
    expect(resolveDirectA2AAction(actions, {}, "add-note", "user")).toEqual({
      entry: actions["add-note"],
    });
    for (const assurance of ["org-member", "organization", undefined]) {
      expect(
        resolveDirectA2AAction(actions, {}, "add-note", assurance),
      ).toMatchObject({ refused: expect.stringContaining("organization") });
    }
  });

  it("leaves reads to the existing read-only rules", () => {
    expect(
      resolveDirectA2AAction(actions, {}, "get-note", "org-member"),
    ).toEqual({ entry: actions["get-note"] });
    expect(
      resolveDirectA2AAction(actions, {}, "missing", "user"),
    ).toMatchObject({ refused: expect.stringContaining("Unknown") });
  });
});

describe("resolveInitialToolNames", () => {
  it("keeps core framework kits out of the default first-request list", () => {
    const untagged = Object.fromEntries(
      Object.keys(CORE_ACTION_GROUPS).map((name) => [name, action()]),
    );

    expect(
      resolveInitialToolNames({ ...untagged, "create-form": action() }),
    ).toEqual(["create-form"]);
  });

  it("does not mistake an app action for a kit it merely resembles", () => {
    expect(resolveInitialToolNames({ "share-portfolio": action() })).toEqual([
      "share-portfolio",
    ]);
  });

  it("returns the configured list verbatim when one is given", () => {
    expect(
      resolveInitialToolNames({ "share-resource": action() }, [
        "share-resource",
      ]),
    ).toEqual(["share-resource"]);
  });

  it("narrows the derived list to the actions that opted out of deferral", () => {
    expect(
      resolveInitialToolNames({
        "list-forms": action({ deferLoading: false }),
        "create-form": action({ deferLoading: false }),
        "export-form-archive": action(),
      }),
    ).toEqual(["list-forms", "create-form"]);
  });

  it("drops `deferLoading: true` from the derived list", () => {
    expect(
      resolveInitialToolNames({
        "list-forms": action(),
        "export-form-archive": action({ deferLoading: true }),
      }),
    ).toEqual(["list-forms"]);
  });

  it("adds eager actions to a configured list without duplicating it", () => {
    expect(
      resolveInitialToolNames(
        {
          "list-forms": action({ deferLoading: false }),
          "create-form": action({ deferLoading: false }),
          "export-form-archive": action(),
        },
        ["list-forms", "export-form-archive"],
      ),
    ).toEqual(["list-forms", "export-form-archive", "create-form"]);
  });

  it("keeps a configured name that the action marked deferred", () => {
    expect(
      resolveInitialToolNames(
        { "export-form-archive": action({ deferLoading: true }) },
        ["export-form-archive"],
      ),
    ).toEqual(["export-form-archive"]);
  });

  it("honors `deferLoading: false` on a framework kit action", () => {
    const [kitName] = Object.keys(CORE_ACTION_GROUPS);
    expect(
      resolveInitialToolNames({
        [kitName]: action({ deferLoading: false }),
        "create-form": action(),
      }),
    ).toEqual([kitName]);
  });
});
