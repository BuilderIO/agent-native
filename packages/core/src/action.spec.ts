import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import Ajv from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, it, expect, vi } from "vitest";
import { z } from "zod";

import {
  actionArgumentsHash,
  UnsupportedActionArgumentError,
} from "./action-arguments-identity.js";
import { LAZY_ACTION_ENTRY, LazyActionNotLoadedError } from "./action-frame.js";
import {
  actionCallIntent,
  ActionInputValidationError,
  defineAction,
  defineActionErrors,
  fail,
  failedCallEmitsChange,
  isAuthoredActionError,
  telemetryInvalidPaths,
  ActionContractError,
  ActionOutputContractError,
  isActionContractError,
  isActionOutputContractError,
  runActionWithExecutionOutcome,
  stripUnsupportedSchemaKeywords,
  invocationEffect,
  NoWriteError,
  noteExternalWrite,
  DEFAULT_TOOL_RESULT_CHARS,
  resolveToolMaxResultChars,
  type ActionExecutionOutcome,
  type ActionRunContext,
  AgentActionStopError,
  AgentConnectionRequiredError,
  isAgentActionStopError,
  isAgentConnectionRequiredError,
  isActionExposedToExternalAgents,
  isActionHiddenFromEveryAgentSurface,
  isMcpToolServed,
  preparedCallApprovalLabel,
  preparedCallArguments,
  preparedCallIsFor,
  recordInvalidActionCall,
  runPreparedActionCall,
  throwIfActionAborted,
  runActionCleanup,
  semanticInputSchema,
  validateActionArgs,
} from "./action.js";
import * as publicAction from "./action.js";
import {
  actionsToEngineTools,
  createPlanModeActionRegistry,
} from "./agent/production-agent.js";
import { createReversibleWriteApprovalPolicy } from "./approval/reversible-write-policy.js";
import * as actionAuditRecord from "./audit/record.js";
import { boundedJsonValueBranches } from "./json-schema/json-value.js";
import {
  derivedTool,
  plainJsonSnapshot,
  UninterpretedSchema,
  usableInputSchema,
  UnusableSchemaError,
} from "./json-schema/unusable-schema.js";
import { assertUsableSchema } from "./json-schema/usable-schema.js";
import { createMCPServerForRequest } from "./mcp/build-server.js";
import { providerSchemaViolations } from "./mcp/provider-schema-conformance.js";
import { mcpToolInputSchema } from "./mcp/tool-input-schema.js";
import {
  isDurableProviderInteractiveScope,
  registerBackgroundWorkerProbe,
  runWithDurableTurnToolScope,
  runWithProviderInteractiveScope,
} from "./provider-api/interactive-scope.js";
import { loadActionsFromStaticRegistry } from "./server/action-discovery.js";
import { createUrlTools } from "./server/agent-chat/context-tools.js";
import { filesystemActionEntry } from "./server/filesystem-action-entry.js";
import { deployedAction } from "./server/lazy-actions.harness.js";
import { ensureActionEntryLoaded } from "./server/lazy-actions.js";

/** Runs `entry` as a dispatcher does: what it observed, and what it threw. */
async function dispatch(
  entry: { run(args: any, ctx?: ActionRunContext): unknown },
  args: unknown,
  ctx: ActionRunContext,
) {
  const outcome: ActionExecutionOutcome = { refused: false };
  const error = await runActionWithExecutionOutcome(
    entry.run as (args: any, ctx?: ActionRunContext) => Promise<any>,
    args,
    ctx,
    outcome,
    entry,
  ).then(
    () => undefined,
    (err: unknown) => err,
  );
  return { outcome, error };
}

describe("ActionContractError", () => {
  it("carries only explicitly safe structured contract details", () => {
    const error = new ActionContractError("Stale schema", {
      errorCode: "SCHEMA_REVISION_CONFLICT",
      details: { expected: "before", actual: "after" },
    });
    expect(isActionContractError(error)).toBe(true);
    expect(error).toMatchObject({
      statusCode: 409,
      errorCode: "SCHEMA_REVISION_CONFLICT",
      details: { expected: "before", actual: "after" },
    });
  });
});

describe("the public action entry", () => {
  it("exposes no frame-evidence helpers", () => {
    for (const name of [
      "runActionInvocation",
      "vouchedOutcome",
      "takeVouchedEvidence",
      "holdInvocationEvidence",
      "currentInvocationEvidence",
      "runOutsideActionInvocation",
      "throwIfCurrentActionAborted",
      "actionExecutionStorage",
    ]) {
      expect(publicAction).not.toHaveProperty(name);
    }
    // No evidence parameter after `entry`.
    expect(runActionWithExecutionOutcome).toHaveLength(5);
  });
});

describe("throwIfActionAborted", () => {
  it("checks the active action frame when no context is supplied", async () => {
    const { actionExecutionStorage } = await import("./action-frame.js");
    if (!actionExecutionStorage) throw new Error("No AsyncLocalStorage.");
    const controller = new AbortController();
    const frame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool" as const, signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    controller.abort();

    expect(() =>
      actionExecutionStorage.run({ frame, failures: new WeakMap() }, () =>
        throwIfActionAborted(),
      ),
    ).toThrow(/aborted/i);
  });

  it("lets compensating cleanup run outside an aborted action frame", async () => {
    const { actionExecutionStorage } = await import("./action-frame.js");
    if (!actionExecutionStorage) throw new Error("No AsyncLocalStorage.");
    const controller = new AbortController();
    const frame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool" as const, signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    controller.abort();

    await expect(
      actionExecutionStorage.run({ frame, failures: new WeakMap() }, () =>
        runActionCleanup(() => throwIfActionAborted()),
      ),
    ).resolves.toBeUndefined();
  });

  it("lets a custom action checkpoint its context after an awaited operation", async () => {
    const controller = new AbortController();
    let actionStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      actionStarted = resolve;
    });
    let releaseAction!: () => void;
    const released = new Promise<void>((resolve) => {
      releaseAction = resolve;
    });
    const action = defineAction({
      description: "Checkpoint cancellation after a long-running operation.",
      schema: z.object({}),
      run: async (_args, ctx) => {
        actionStarted();
        await released;
        throwIfActionAborted(ctx);
      },
    });
    const invocation = dispatch(
      action,
      {},
      {
        caller: "tool",
        signal: controller.signal,
      },
    );

    try {
      await started;
      controller.abort();
      releaseAction();
      const { error } = await invocation;
      expect(error).toMatchObject({ name: "AbortError" });
    } finally {
      releaseAction();
    }
  });
});

describe("defineAction", () => {
  it.each([false, true])(
    "omits audit content when invocation privacy changes during execution (throws=%s)",
    async (throws) => {
      const body = "synthetic-late-private-audit-sentinel";
      let privateTurn = false;
      const audit = vi
        .spyOn(actionAuditRecord, "recordActionAudit")
        .mockResolvedValue(undefined);
      const action = defineAction({
        description: "Run a nested operation",
        parameters: { note: { type: "string" } },
        audit: {
          enabled: true,
          target: () => ({ id: body }),
          summary: () => body,
        },
        run: async () => {
          privateTurn = true;
          if (throws) throw new Error(body);
          return body;
        },
      });
      const context: ActionRunContext = {
        actionName: "nested-operation",
        get omitFromPersistedHistory() {
          return privateTurn ? true : undefined;
        },
      };
      try {
        if (throws)
          await expect(action.run({ note: body }, context)).rejects.toThrow(
            body,
          );
        else expect(await action.run({ note: body }, context)).toBe(body);
        expect(audit).toHaveBeenCalledOnce();
        expect(JSON.stringify(audit.mock.calls)).not.toContain(body);
        expect(audit.mock.calls[0]?.[0].config).toMatchObject({
          recordInputs: false,
        });
        expect(audit.mock.calls[0]?.[0].config?.summary).toBeUndefined();
        expect(audit.mock.calls[0]?.[0].config?.target).toBeUndefined();
      } finally {
        audit.mockRestore();
      }
    },
  );

  it("exposes private chat-history persistence as an opt-in", () => {
    const ordinary = defineAction({
      description: "ordinary result",
      parameters: {},
      run: async () => "ok",
    });
    const privateAction = defineAction({
      description: "private result",
      parameters: {},
      persistInChatHistory: false,
      run: async () => "ok",
    });

    expect(ordinary.persistInChatHistory).toBeUndefined();
    expect(privateAction.persistInChatHistory).toBe(false);
  });

  it("redacts private input failures on direct and prepared calls while preserving public diagnostics", async () => {
    const body = "QA test private search text";
    const schema = z.object({ query: z.string(), limit: z.number() }).strict();
    const run = vi.fn(async () => "ok");
    const privateAction = defineAction({
      description: "private query",
      schema,
      persistInChatHistory: false,
      run,
    });
    const input = { query: body, limit: "invalid" };
    const failure = await privateAction
      .run(input as never)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ActionInputValidationError);
    expect((failure as Error).message).toBe("Invalid action parameters");
    expect((failure as ActionInputValidationError).paths).toEqual(["limit"]);
    const prepared = await actionCallIntent(privateAction, input);
    expect(prepared.valid).toBe(false);
    if (!prepared.valid) {
      expect(prepared.error).toBeInstanceOf(ActionInputValidationError);
      expect((prepared.error as Error).message).toBe(
        "Invalid action parameters",
      );
    }
    expect(run).not.toHaveBeenCalled();
    const publicAction = defineAction({
      description: "ordinary query",
      schema,
      run,
    });
    await expect(publicAction.run(input as never)).rejects.toThrow(body);
  });

  it("infers readOnly=true for GET actions", () => {
    const action = defineAction({
      description: "read things",
      parameters: { id: { type: "string" } },
      http: { method: "GET" },
      run: async () => ({ ok: true }),
    });
    expect(action.readOnly).toBe(true);
  });

  it("carries the grounding declaration through to the entry", () => {
    const action = defineAction({
      description: "query a provider",
      parameters: { q: { type: "string" } },
      http: false,
      grounding: true,
      run: async () => "ok",
    });
    expect(action.grounding).toBe(true);
  });

  it("leaves grounding undefined when the action does not declare it", () => {
    const action = defineAction({
      description: "list saved config",
      parameters: { id: { type: "string" } },
      http: { method: "GET" },
      run: async () => "ok",
    });
    expect(action.grounding).toBeUndefined();
  });

  it("leaves readOnly undefined for default POST actions", () => {
    const action = defineAction({
      description: "write things",
      parameters: { value: { type: "string" } },
      run: async () => ({ ok: true }),
    });
    expect(action.readOnly).toBeUndefined();
  });

  it("leaves readOnly undefined when http is false (agent-only)", () => {
    const action = defineAction({
      description: "agent-only",
      parameters: { x: { type: "string" } },
      http: false,
      run: async () => "ok",
    });
    expect(action.readOnly).toBeUndefined();
  });

  it("leaves readOnly undefined for explicit POST", () => {
    const action = defineAction({
      description: "post",
      parameters: { x: { type: "string" } },
      http: { method: "POST" },
      run: async () => "ok",
    });
    expect(action.readOnly).toBeUndefined();
  });

  it("honors explicit readOnly=true even on POST", () => {
    const action = defineAction({
      description: "read-only post",
      parameters: { x: { type: "string" } },
      http: { method: "POST" },
      readOnly: true,
      run: async () => "ok",
    });
    expect(action.readOnly).toBe(true);
  });

  it("honors explicit readOnly=false even on GET (overrides method inference)", () => {
    const action = defineAction({
      description: "mutating get",
      parameters: { x: { type: "string" } },
      http: { method: "GET" },
      readOnly: false,
      run: async () => "ok",
    });
    expect(action.readOnly).toBe(false);
  });

  it("preserves explicit parallelSafe metadata", () => {
    const action = defineAction({
      description: "safe same-turn write",
      parameters: { x: { type: "string" } },
      parallelSafe: true,
      run: async () => "ok",
    });
    expect(action.parallelSafe).toBe(true);
  });

  it("preserves explicit endsTurn metadata", () => {
    const action = defineAction({
      description: "puts a question form on screen",
      parameters: { x: { type: "string" } },
      endsTurn: true,
      run: async () => "ok",
    });
    expect(action.endsTurn).toBe(true);
  });

  it("preserves explicit duplicate-read opt-out metadata", () => {
    const action = defineAction({
      description: "volatile polling read",
      parameters: { id: { type: "string" } },
      readOnly: true,
      dedupe: false,
      run: async () => "ok",
    });
    expect(action.dedupe).toBe(false);
  });

  it("preserves a typed Plan-mode effect policy", () => {
    const classify = (args: { operation?: string }): "read" | "write" =>
      args.operation === "list" ? "read" : "write";
    const action = defineAction({
      description: "Manage records",
      parameters: {
        operation: {
          type: "string",
          enum: ["list", "create"],
        },
        persist: { type: "string" },
      },
      planMode: {
        effect: classify,
        allowedValues: { operation: ["list"] },
        allowedProperties: ["operation"],
        requiredProperties: ["operation"],
        omittedProperties: ["persist"],
        description: "Only listing is available.",
      },
      run: async () => "ok",
    });

    expect(action.planMode).toEqual({
      effect: classify,
      allowedValues: { operation: ["list"] },
      allowedProperties: ["operation"],
      requiredProperties: ["operation"],
      omittedProperties: ["persist"],
      description: "Only listing is available.",
    });
  });

  it("preserves per-tool timeout and result limits", () => {
    const action = defineAction({
      description: "slow provider call",
      parameters: { x: { type: "string" } },
      timeoutMs: 120_000,
      maxResultChars: 10_000,
      run: async () => "ok",
    });
    expect(action.timeoutMs).toBe(120_000);
    expect(action.maxResultChars).toBe(10_000);
  });

  it("threads through agentTool:false (frontend/HTTP-only, hidden from the agent)", () => {
    const action = defineAction({
      description: "sync UI selection",
      parameters: { id: { type: "string" } },
      agentTool: false,
      run: async () => "ok",
    });
    expect(action.agentTool).toBe(false);
  });

  it("leaves agentTool undefined when not specified (default-exposed)", () => {
    const action = defineAction({
      description: "normal action",
      parameters: { id: { type: "string" } },
      run: async () => "ok",
    });
    expect(action.agentTool).toBeUndefined();
  });

  it("threads through mcpTool and deferLoading, and leaves both undefined by default", () => {
    const external = defineAction({
      description: "share a plan with an external agent",
      parameters: { id: { type: "string" } },
      mcpTool: true,
      deferLoading: false,
      run: async () => "ok",
    });
    expect(external.mcpTool).toBe(true);
    expect(external.deferLoading).toBe(false);

    const inAppOnly = defineAction({
      description: "open the inspector panel",
      parameters: { id: { type: "string" } },
      mcpTool: false,
      deferLoading: true,
      run: async () => "ok",
    });
    expect(inAppOnly.mcpTool).toBe(false);
    expect(inAppOnly.deferLoading).toBe(true);

    const plain = defineAction({
      description: "normal action",
      parameters: { id: { type: "string" } },
      run: async () => "ok",
    });
    expect(plain.mcpTool).toBeUndefined();
    expect(plain.deferLoading).toBeUndefined();

    const unlisted = defineAction({
      description: "read a plan's history",
      parameters: { id: { type: "string" } },
      mcpTool: "search",
      run: async () => "ok",
    });
    expect(unlisted.mcpTool).toBe("search");

    const unknown = defineAction({
      description: "a decision this version doesn't know",
      parameters: { id: { type: "string" } },
      mcpTool: "listed" as never,
      run: async () => "ok",
    });
    expect(unknown.mcpTool).toBeUndefined();
  });

  it("serves an action to external agents for mcpTool true or search", () => {
    expect(isMcpToolServed(true)).toBe(true);
    expect(isMcpToolServed("search")).toBe(true);
    expect(isMcpToolServed(false)).toBe(false);
    expect(isMcpToolServed(undefined)).toBe(false);

    expect(
      isActionExposedToExternalAgents({ agentTool: false, mcpTool: "search" }),
    ).toBe(true);
    expect(
      isActionExposedToExternalAgents({ endsTurn: true, mcpTool: "search" }),
    ).toBe(true);
    expect(
      isActionHiddenFromEveryAgentSurface({
        agentTool: false,
        mcpTool: "search",
      }),
    ).toBe(false);
  });

  it("keeps searchHints off the model-facing tool and through registry loading", () => {
    const hinted = defineAction({
      description: "Create, list, update, or delete inbox rules.",
      parameters: { id: { type: "string" } },
      searchHints: ["auto-archive rule"],
      run: async () => "ok",
    });

    expect(hinted.searchHints).toEqual(["auto-archive rule"]);
    expect(JSON.stringify(hinted.tool)).not.toContain("auto-archive");
    expect(
      loadActionsFromStaticRegistry({ rules: { default: hinted } }).rules
        ?.searchHints,
    ).toEqual(["auto-archive rule"]);
  });

  it("rejects searchHints that are not a short list of short strings", () => {
    const define = (searchHints: unknown) =>
      defineAction({
        description: "d",
        parameters: {},
        searchHints: searchHints as string[],
        run: async () => "ok",
      });

    const twelve = Array.from({ length: 12 }, (_, i) => `h${i}`);
    expect(define(twelve).searchHints).toEqual(twelve);
    expect(define(["x".repeat(60)]).searchHints).toEqual(["x".repeat(60)]);

    expect(() => define(["ok", ""])).toThrow(TypeError);
    expect(() => define(["   "])).toThrow(TypeError);
    expect(() => define([7])).toThrow(TypeError);
    expect(() => define(["x".repeat(61)])).toThrow(TypeError);
    expect(() => define([...twelve, "h12"])).toThrow(TypeError);
    expect(() => define("auto-archive")).toThrow(TypeError);
  });

  it("fails loading a module whose searchHints are malformed, naming the action", () => {
    // oracle-change: malformed hints used to be dropped silently; loading now fails loudly
    const loaded = (searchHints: unknown) =>
      loadActionsFromStaticRegistry({
        "manage-rules": {
          default: {
            tool: { description: "d", parameters: { type: "object" } },
            run: async () => "ok",
            searchHints,
          },
        },
      })["manage-rules"]?.searchHints;

    expect(loaded(["inbox rule"])).toEqual(["inbox rule"]);
    expect(loaded(undefined)).toBeUndefined();
    expect(() => loaded(["inbox rule", 7])).toThrow(
      /Action "manage-rules": searchHints/,
    );
    expect(() => loaded("inbox rule")).toThrow(
      /Action "manage-rules": searchHints/,
    );
  });

  it("resolves external exposure from mcpTool, falling back to agentTool", () => {
    expect(isActionExposedToExternalAgents({})).toBe(true);
    expect(isActionExposedToExternalAgents({ agentTool: false })).toBe(false);
    expect(isActionExposedToExternalAgents({ mcpTool: false })).toBe(false);
    expect(
      isActionExposedToExternalAgents({ agentTool: false, mcpTool: true }),
    ).toBe(true);
    expect(
      isActionExposedToExternalAgents({ agentTool: true, mcpTool: false }),
    ).toBe(false);

    expect(isActionExposedToExternalAgents({ endsTurn: true })).toBe(false);
    expect(
      isActionExposedToExternalAgents({ uiOnly: true, mcpTool: true }),
    ).toBe(false);
    expect(
      isActionExposedToExternalAgents({ endsTurn: true, agentTool: true }),
    ).toBe(false);
    expect(
      isActionExposedToExternalAgents({ endsTurn: true, mcpTool: true }),
    ).toBe(true);

    expect(isActionHiddenFromEveryAgentSurface({ agentTool: false })).toBe(
      true,
    );
    expect(
      isActionHiddenFromEveryAgentSurface({ agentTool: false, mcpTool: true }),
    ).toBe(false);
    expect(isActionHiddenFromEveryAgentSurface({ mcpTool: false })).toBe(false);
    expect(isActionHiddenFromEveryAgentSurface({ uiOnly: true })).toBe(true);
  });

  it("keeps a durable turn grant active through a tool action in a background worker", async () => {
    registerBackgroundWorkerProbe(() => true);
    try {
      const seen: boolean[] = [];
      const action = defineAction({
        description: "reads in the durable turn",
        parameters: {},
        run: async () => {
          seen.push(isDurableProviderInteractiveScope());
          return "ok";
        },
      });
      await runWithProviderInteractiveScope(
        false,
        () =>
          runWithDurableTurnToolScope(
            () => action.run({}, { caller: "tool" }),
            new AbortController().signal,
            { runId: "run-1", turnId: "turn-1", owner: "person@example.test" },
          ),
        {
          turnGrant: {
            owner: "person@example.test",
            runId: "run-1",
            turnId: "turn-1",
            expiresAt: Date.now() + 60_000,
          },
        },
      );
      expect(seen).toEqual([true]);
    } finally {
      registerBackgroundWorkerProbe(() => false);
    }
  });

  it("requires the frontend caller for UI-only actions", async () => {
    const run = vi.fn(async () => "ok");
    const action = defineAction({
      description: "delete data",
      parameters: {},
      uiOnly: true,
      run,
    });

    await expect(action.run({}, { caller: "tool" })).rejects.toMatchObject({
      errorCode: "ui_only_action",
      statusCode: 403,
    });
    await expect(action.run({}, { caller: "frontend" })).resolves.toBe("ok");
    expect(run).toHaveBeenCalledOnce();
  });

  it("carries the signed-in-browser requirement to the route", () => {
    const run = async () => "ok";
    expect(
      defineAction({
        description: "mint a token",
        parameters: {},
        requiresSignedInBrowser: true,
        run,
      }).requiresSignedInBrowser,
    ).toBe(true);
    expect(
      defineAction({ description: "read", parameters: {}, run })
        .requiresSignedInBrowser,
    ).toBeUndefined();
  });

  it("preserves valid MCP Apps resource metadata", () => {
    const action = defineAction({
      description: "review draft",
      parameters: { body: { type: "string" } },
      mcpApp: {
        visibility: ["model", "app"],
        resource: {
          title: "Review draft",
          html: "<!doctype html><html><body>Review</body></html>",
          csp: { connectDomains: ["https://mail.agent-native.com"] },
        },
      },
      run: async () => "ok",
    });
    expect(action.mcpApp?.resource.title).toBe("Review draft");
    expect(action.mcpApp?.resource.csp).toEqual({
      connectDomains: ["https://mail.agent-native.com"],
    });
  });

  it("preserves an action title for WebMCP and MCP hosts", () => {
    const action = defineAction({
      title: "Review draft",
      description: "review draft",
      parameters: {},
      run: async () => "ok",
    });

    expect(action.tool.title).toBe("Review draft");
  });

  it("drops malformed MCP Apps config", () => {
    const action = defineAction({
      description: "bad ui",
      parameters: {},
      mcpApp: { resource: { title: "Missing html" } },
      run: async () => "ok",
    } as any);
    expect(action.mcpApp).toBeUndefined();
  });

  it("drops malformed publicAgent / link / mcpApp config that is wrong-typed", () => {
    const action = defineAction({
      description: "wrong-typed metadata",
      parameters: {},
      publicAgent: ["expose"] as any,
      link: "not-a-function" as any,
      mcpApp: { resource: [] } as any,
      run: async () => "ok",
    } as any);
    expect(action.publicAgent).toBeUndefined();
    expect(action.link).toBeUndefined();
    expect(action.mcpApp).toBeUndefined();
  });

  it("threads through a valid link builder, publicAgent, and toolCallable=false", () => {
    const link = ({ result }: { args: any; result: any }) => ({
      url: `/_agent-native/open?id=${result.id}`,
      label: "Open",
    });
    const action = defineAction({
      description: "admin op",
      parameters: { id: { type: "string" } },
      toolCallable: false,
      publicAgent: { expose: true, readOnly: false },
      link,
      run: async () => ({ id: "abc" }),
    });
    expect(action.toolCallable).toBe(false);
    expect(action.publicAgent).toEqual({ expose: true, readOnly: false });
    expect(action.link).toBe(link);
    expect(action.link({ args: {}, result: { id: "abc" } })).toEqual({
      url: "/_agent-native/open?id=abc",
      label: "Open",
    });
  });

  it("preserves a boolean needsApproval flag on the returned entry", () => {
    const action = defineAction({
      description: "send an email",
      parameters: { to: { type: "string" } },
      needsApproval: true,
      run: async () => "sent",
    });
    expect(action.needsApproval).toBe(true);
  });

  it("preserves a predicate needsApproval gate on the returned entry", () => {
    const gate = (args: { to: string }) => args.to.endsWith("@external.com");
    const action = defineAction({
      description: "send an email",
      parameters: { to: { type: "string" } },
      needsApproval: gate,
      run: async () => "sent",
    });
    expect(action.needsApproval).toBe(gate);
  });

  it("preserves a per-call-only approval policy on the returned entry", () => {
    const action = defineAction({
      description: "send an email",
      parameters: { to: { type: "string" } },
      needsApproval: true,
      allowPersistentApproval: false,
      run: async () => "sent",
    });

    expect(action.allowPersistentApproval).toBe(false);
  });

  it("leaves needsApproval undefined when not specified (default off)", () => {
    const action = defineAction({
      description: "send an email",
      parameters: { to: { type: "string" } },
      run: async () => "sent",
    });
    expect(action.needsApproval).toBeUndefined();
  });

  it("drops a wrong-typed needsApproval value instead of threading it through", () => {
    const action = defineAction({
      description: "send an email",
      parameters: { to: { type: "string" } },
      needsApproval: "yes" as any,
      run: async () => "sent",
    } as any);
    expect(action.needsApproval).toBeUndefined();
  });

  it("omits http from the entry when http is not specified", () => {
    const action = defineAction({
      description: "no http",
      parameters: {},
      run: async () => "ok",
    });
    expect("http" in action).toBe(false);
  });

  it("preserves http:false so the entry stays agent-only", () => {
    const action = defineAction({
      description: "agent-only",
      parameters: {},
      http: false,
      run: async () => "ok",
    });
    expect(action.http).toBe(false);
  });
});

describe("defineAction — PostgreSQL transaction conflicts", () => {
  function failingAction(error: unknown) {
    return defineAction({
      description: "Writes a row",
      run: async () => {
        throw error;
      },
    });
  }

  it.each(["40P01", "40001"])(
    "reports a transaction PostgreSQL rolled back with %s as a typed conflict",
    async (sqlState) => {
      // Drizzle wraps the driver error, so the SQLSTATE sits on the cause.
      const driverError = Object.assign(new Error("deadlock detected"), {
        code: sqlState,
      });
      const queryError = new Error(
        'Failed query: update "documents" set "content" = $1',
        { cause: driverError },
      );
      await expect(failingAction(queryError).run({})).rejects.toMatchObject({
        errorCode: "transaction_conflict",
        statusCode: 409,
        details: { sqlState },
        message: expect.stringContaining(
          "rolled back this action's transaction",
        ),
      });
    },
  );

  it("reports a conflict in an authorize check the same way", async () => {
    const run = vi.fn(async () => "ok");
    const action = defineAction({
      description: "Writes a row",
      authorize: async () => {
        throw new Error("Failed query: select ...", {
          cause: Object.assign(new Error("deadlock detected"), {
            code: "40P01",
          }),
        });
      },
      run,
    });
    await expect(action.run({})).rejects.toMatchObject({
      errorCode: "transaction_conflict",
      statusCode: 409,
      details: { sqlState: "40P01" },
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("leaves other database errors and contract errors as they were", async () => {
    const uniqueViolation = Object.assign(new Error("duplicate key"), {
      code: "23505",
    });
    await expect(failingAction(uniqueViolation).run({})).rejects.toBe(
      uniqueViolation,
    );
    const contractError = new ActionContractError("Stale revision", {
      errorCode: "REVISION_CONFLICT",
    });
    await expect(failingAction(contractError).run({})).rejects.toBe(
      contractError,
    );
  });
});

describe("defineAction schema mode — tool parameter JSON Schema", () => {
  it("converts a zod object into a JSON Schema with required vs optional fields", () => {
    const action = defineAction({
      description: "create form",
      schema: z.object({
        title: z.string().describe("Form title"),
        status: z.enum(["draft", "published", "closed"]).default("draft"),
        maxResponses: z.number().int().optional(),
      }),
      run: async () => "ok",
    });

    const params = action.tool.parameters;
    expect(params.type).toBe("object");
    expect(params.properties.title).toMatchObject({ type: "string" });
    expect(params.required).toEqual(["title"]);
    expect(params.properties.status.enum).toEqual([
      "draft",
      "published",
      "closed",
    ]);
    expect(params.properties.title.description).toBe("Form title");
  });

  it("strips the $schema key so the Claude API (draft 2020-12) does not reject it", () => {
    const action = defineAction({
      description: "with schema key",
      schema: z.object({ x: z.string() }),
      run: async () => "ok",
    });
    expect("$schema" in (action.tool.parameters as any)).toBe(false);
  });

  it("strips propertyNames (from z.record) so OpenAI/Gemini function schemas are not rejected", () => {
    const action = defineAction({
      description: "with a record field",
      schema: z.object({
        styleBrief: z.record(z.string(), z.unknown()).optional(),
      }),
      run: async () => "ok",
    });
    const json = JSON.stringify(action.tool.parameters);
    expect(json).not.toContain("propertyNames");
  });

  it("preserves a `propertyNames` data key inside a default value while stripping the schema keyword", () => {
    const action = defineAction({
      description: "record with a default object",
      schema: z.object({
        cfg: z.record(z.string(), z.string()).default({ propertyNames: "x" }),
      }),
      run: async () => "ok",
    });
    const params = action.tool.parameters as any;
    expect("propertyNames" in params.properties.cfg).toBe(false);
    expect(params.properties.cfg.default).toEqual({ propertyNames: "x" });
  });

  it("rewrites oneOf to anyOf so OpenAI does not reject the function schema", () => {
    const action = defineAction({
      description: "with a discriminated union",
      schema: z.object({
        operations: z.array(
          z.discriminatedUnion("op", [
            z.object({ op: z.literal("add"), panelId: z.string() }),
            z.object({
              op: z.literal("remove"),
              panelIds: z.array(z.string()),
            }),
          ]),
        ),
      }),
      run: async () => "ok",
    });
    const json = JSON.stringify(action.tool.parameters);
    expect(json).not.toContain('"oneOf"');
    expect(json).toContain('"anyOf"');
  });

  it("advertises the operation tags from the native Zod 4 serializer", () => {
    const action = defineAction({
      description: "native Zod 4 literal tags",
      schema: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("apply"), x: z.string() }),
        z.object({ kind: z.literal("skip") }),
      ]),
      run: async () => "ok",
    });
    const variants = (action.tool.parameters as any).anyOf;

    expect(variants).toHaveLength(2);
    expect(variants.map((variant: any) => variant.properties.kind)).toEqual([
      { type: "string", const: "apply" },
      { type: "string", const: "skip" },
    ]);
  });

  it.each([
    {
      name: "a oneOf branch",
      emitted: {
        type: "object",
        properties: {
          a: { oneOf: [{ type: "string" }, { type: "number" }] },
          b: { $ref: "#/properties/a/oneOf/0" },
        },
      },
      parameters: {
        type: "object",
        properties: {
          a: { anyOf: [{ type: "string" }, { type: "number" }] },
          b: { $ref: "#/$defs/properties_a_oneOf_0" },
        },
        $defs: { properties_a_oneOf_0: { type: "string" } },
      },
    },
    {
      name: "a not",
      emitted: {
        type: "object",
        not: { type: "string" },
        properties: { x: { $ref: "#/not" } },
      },
      parameters: {
        type: "object",
        properties: { x: { $ref: "#/$defs/not" } },
        $defs: { not: { type: "string" } },
      },
    },
  ])(
    "keeps a reference into $name resolvable after stripping",
    ({ emitted, parameters }) => {
      const action = defineAction({
        description: "Refers into a rewritten keyword",
        schema: {
          "~standard": {
            version: 1,
            vendor: "test",
            validate: (value: unknown) => ({ value }),
            jsonSchema: { input: () => emitted },
          },
        } as never,
        run: async () => "ok",
      });

      expect(action.tool.parameters).toEqual(parameters);
      expect(
        usableInputSchema(action, (parameters) =>
          mcpToolInputSchema("refers", parameters),
        ),
      ).not.toBeInstanceOf(Error);
      expect(
        actionsToEngineTools({ refers: action }).map(({ name }) => name),
      ).toEqual(["refers"]);
    },
  );

  it("keeps every branch when rewriting a nested union", () => {
    const action = defineAction({
      description: "nested union",
      schema: z.object({
        outer: z.object({
          inner: z.discriminatedUnion("kind", [
            z.object({ kind: z.literal("a"), a: z.string() }),
            z.object({ kind: z.literal("b"), b: z.string() }),
            z.object({ kind: z.literal("c"), c: z.string() }),
          ]),
        }),
      }),
      run: async () => "ok",
    });
    const params = action.tool.parameters as any;
    const inner = params.properties.outer.properties.inner;
    expect(inner.oneOf).toBeUndefined();
    expect(inner.anyOf).toHaveLength(3);
  });

  it("serializes Zod 4 literal values through the compatibility fallback", () => {
    const schema = z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("apply"), x: z.string() }),
      z.object({ kind: z.literal("skip") }),
    ]);
    const compatibilitySchema = {
      _zod: schema._zod,
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value }),
      },
    };
    const action = defineAction({
      description: "Zod 4 compatibility schema",
      schema: compatibilitySchema as any,
      run: async () => "ok",
    });
    const variants = (action.tool.parameters as any).anyOf;

    expect(variants).toHaveLength(2);
    expect(variants.map((variant: any) => variant.properties.kind)).toEqual([
      { type: "string", enum: ["apply"] },
      { type: "string", enum: ["skip"] },
    ]);
  });

  it("preserves multiple literal values of different JSON types", () => {
    const schema = z.object({ value: z.literal(["apply", 1, null]) });
    const compatibilitySchema = {
      _zod: schema._zod,
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value }),
      },
    };
    const action = defineAction({
      description: "mixed literal values",
      schema: compatibilitySchema as any,
      run: async () => "ok",
    });

    expect((action.tool.parameters as any).properties.value.anyOf).toEqual([
      { type: "string", enum: ["apply"] },
      { type: "number", const: 1 },
      { type: "null", const: null },
    ]);
  });

  it("gives z.unknown() a typed value union so OpenAI accepts it", () => {
    const action = defineAction({
      description: "typeless field",
      schema: z.object({ value: z.unknown() }),
      run: async () => "ok",
    });
    const value = (action.tool.parameters as any).properties.value;
    expect(Array.isArray(value.anyOf)).toBe(true);
    expect(value.anyOf.map((b: any) => b.type)).toContain("string");
    expect(value.anyOf.map((b: any) => b.type)).toContain("object");
  });

  it("types the value schema inside a record so nothing is left bare", () => {
    const action = defineAction({
      description: "record of unknown",
      schema: z.object({ patch: z.record(z.string(), z.unknown()) }),
      run: async () => "ok",
    });
    const patch = (action.tool.parameters as any).properties.patch;
    expect(patch.type).toBe("object");
    const extra = patch.additionalProperties;
    if (extra && typeof extra === "object") {
      expect(Array.isArray(extra.anyOf)).toBe(true);
    }
  });

  it("leaves an enum-only schema alone", () => {
    const action = defineAction({
      description: "enum field",
      schema: z.object({ mode: z.enum(["a", "b"]) }),
      run: async () => "ok",
    });
    const mode = (action.tool.parameters as any).properties.mode;
    expect(mode.enum).toEqual(["a", "b"]);
    expect(mode.anyOf).toBeUndefined();
  });

  it("stores the original schema on the entry for downstream re-validation", () => {
    const schema = z.object({ x: z.string() });
    const action = defineAction({
      description: "keeps schema",
      schema,
      run: async () => "ok",
    });
    expect(action.schema).toBe(schema);
  });

  const standardSchema = (input: () => unknown) =>
    ({
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value }),
        jsonSchema: { input },
      },
    }) as never;
  const mcpVerdict = (entry: Parameters<typeof usableInputSchema>[0]) =>
    usableInputSchema(entry, (parameters) =>
      mcpToolInputSchema("probe", parameters),
    );
  const DRAFT_07 = "http://json-schema.org/draft-07/schema#";
  async function withMcpClient(
    actions: Record<string, unknown>,
    use: (client: Client) => Promise<void>,
  ) {
    const server = await createMCPServerForRequest(
      { name: "probe", catalogMode: "app", actions } as never,
      undefined,
    );
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);
    try {
      await use(client);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  }
  const validatedSchema = (
    emitted: unknown,
    accepts: (value: unknown) => boolean,
  ) =>
    ({
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) =>
          accepts(value) ? { value } : { issues: [{ message: "invalid" }] },
        jsonSchema: { input: () => emitted },
      },
    }) as never;
  const constBesideRef = (dialect?: string) => ({
    ...(dialect ? { $schema: dialect } : {}),
    type: "object",
    definitions: {
      ObjectInput: {
        type: "object",
        properties: { x: { type: "string" } },
        required: ["x"],
      },
    },
    allOf: [{ $ref: "#/definitions/ObjectInput", const: "ignored" }],
  });

  it.each([
    {
      name: "a const beside a draft-07 reference",
      emitted: constBesideRef(DRAFT_07),
      // Draft-07 section 8.3: every keyword beside `$ref` is ignored.
      accepts: new Ajv({
        strict: false,
        ignoreKeywordsWithRef: true,
      } as never).compile(constBesideRef(DRAFT_07)),
      witness: { x: "ok" },
    },
    {
      name: "a draft-04 boolean exclusiveMinimum",
      emitted: {
        $schema: "http://json-schema.org/draft-04/schema#",
        type: "object",
        properties: {
          x: { type: "number", minimum: 0, exclusiveMinimum: true },
        },
        required: ["x"],
      },
      accepts: (value: any) => typeof value?.x === "number" && value.x > 0,
      witness: { x: 1 },
    },
  ])(
    "lists and calls an action whose input holds $name, unchecked, as main did",
    async ({ emitted, accepts, witness }) => {
      expect([accepts(witness), accepts({})]).toEqual([true, false]);
      const check = defineAction({
        description: "Reads x",
        schema: validatedSchema(emitted, accepts),
        run: async (args: unknown) => args,
      });

      expect(check.tool.parameters).not.toHaveProperty("$schema");
      const verdict = usableInputSchema(check, (parameters) =>
        assertUsableSchema(plainJsonSnapshot(parameters)),
      );
      expect(verdict).toBeInstanceOf(UninterpretedSchema);
      expect(verdict).toMatchObject({ dialect: emitted.$schema });
      expect(actionsToEngineTools({ check }).map(({ name }) => name)).toEqual([
        "check",
      ]);
      await withMcpClient({ check }, async (client) => {
        const { tools } = await client.listTools();
        expect(tools.map(({ name }) => name)).toEqual(["check"]);
        expect(tools[0]!.inputSchema).not.toHaveProperty("$schema");
        await expect(
          client.callTool({ name: "check", arguments: witness }),
        ).resolves.toEqual({
          content: [{ type: "text", text: JSON.stringify(witness) }],
        });
        await expect(
          client.callTool({ name: "check", arguments: {} }),
        ).resolves.toMatchObject({ isError: true });
      });
    },
  );

  it.each([{}, { type: "object" }])(
    "lists and calls an action whose 2020-12 root references its input, beside %j",
    async (beside) => {
      const emitted = {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        ...beside,
        $ref: "#/$defs/Input",
        $defs: {
          Input: {
            type: "object",
            properties: { x: { type: "string" } },
            required: ["x"],
          },
        },
      };
      const check = defineAction({
        description: "Reads x",
        schema: validatedSchema(
          emitted,
          new Ajv2020({ strict: false }).compile(emitted),
        ),
        run: async (args: unknown) => args,
      });

      expect(actionsToEngineTools({ check }).map(({ name }) => name)).toEqual([
        "check",
      ]);
      await withMcpClient({ check }, async (client) => {
        const { tools } = await client.listTools();
        expect(tools.map(({ name }) => name)).toEqual(["check"]);
        expect(providerSchemaViolations(tools[0]!)).toEqual([]);
        const validate = new Ajv2020({ strict: false }).compile(
          tools[0]!.inputSchema,
        );
        expect([validate({ x: "ok" }), validate({})]).toEqual([true, false]);
        await expect(
          client.callTool({ name: "check", arguments: { x: "ok" } }),
        ).resolves.toEqual({
          content: [{ type: "text", text: JSON.stringify({ x: "ok" }) }],
        });
      });
    },
  );

  it("fills the trailing items of a tuple through the any-value writer", () => {
    const writeJsonValue = vi.fn((node: Record<string, unknown>) => {
      node.type = "string";
    });
    const tuple = {
      type: "array",
      prefixItems: [{ type: "number" }],
    };

    stripUnsupportedSchemaKeywords(tuple, writeJsonValue);

    expect(tuple).toEqual({
      type: "array",
      prefixItems: [{ type: "number" }],
      items: { type: "string" },
    });
    expect(writeJsonValue).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      name: "a Zod tuple",
      schema: z.object({ pair: z.tuple([z.number(), z.string()]) }),
      witness: { pair: [1, "a"] },
      trailingItems: { anyOf: boundedJsonValueBranches() },
    },
    {
      name: "a 2020-12 tuple written by hand",
      schema: (() => {
        const emitted = {
          type: "object",
          properties: {
            pair: {
              type: "array",
              prefixItems: [{ type: "number" }, { type: "string" }],
              items: { type: "boolean" },
            },
          },
          required: ["pair"],
        };
        return validatedSchema(
          emitted,
          new Ajv2020({ strict: false }).compile(emitted),
        );
      })(),
      witness: { pair: [1, "a", true] },
      trailingItems: { type: "boolean" },
    },
  ])(
    "lists, conforms and calls an action whose input holds $name",
    async ({ schema, witness, trailingItems }) => {
      const pair = defineAction({
        description: "Reads a pair",
        schema,
        run: async (args: unknown) => args,
      });
      expect(pair.tool.parameters).toMatchObject({
        properties: {
          pair: { prefixItems: [{ type: "number" }, { type: "string" }] },
        },
      });
      const engineTools = actionsToEngineTools({ pair });
      expect(engineTools.map(({ name }) => name)).toEqual(["pair"]);
      const inAppSchema = engineTools[0]!.inputSchema;
      expect(
        providerSchemaViolations({ name: "pair", inputSchema: inAppSchema }),
      ).toEqual([]);
      expect(
        (inAppSchema as { properties: { pair: { items: unknown } } }).properties
          .pair.items,
      ).toEqual(trailingItems);
      const validateInApp = new Ajv2020({ strict: false }).compile(inAppSchema);
      expect([
        validateInApp(witness),
        validateInApp({ pair: ["a", 1] }),
      ]).toEqual([true, false]);

      await withMcpClient({ pair }, async (client) => {
        const { tools } = await client.listTools();
        expect(tools.map(({ name }) => name)).toEqual(["pair"]);
        const inputSchema = tools.find(
          ({ name }) => name === "pair",
        )?.inputSchema;
        if (!inputSchema) throw new Error("Expected the pair tool");
        expect(inputSchema.properties).toMatchObject({
          pair: { prefixItems: [{ type: "number" }, { type: "string" }] },
        });
        expect(providerSchemaViolations({ name: "pair", inputSchema })).toEqual(
          [],
        );
        const validate = new Ajv2020({ strict: false }).compile(inputSchema);
        expect([validate(witness), validate({ pair: ["a", 1] })]).toEqual([
          true,
          false,
        ]);
        await expect(
          client.callTool({ name: "pair", arguments: witness }),
        ).resolves.toEqual({
          content: [{ type: "text", text: JSON.stringify(witness) }],
        });
      });
    },
  );

  it.each([
    undefined,
    "https://json-schema.org/draft/2020-12/schema",
    "http://json-schema.org/draft/2020-12/schema#",
  ])(
    "leaves out an action that puts a const beside a $ref under $schema %s",
    (dialect) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        const check = defineAction({
          description: "Reads x",
          schema: standardSchema(() => constBesideRef(dialect)),
          run: async () => "ok",
        });

        expect(mcpVerdict(check)).toMatchObject({
          path: "",
          reason: "accepts no object",
        });
        expect(actionsToEngineTools({ check })).toEqual([]);
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it("keeps every keyword beside a draft-07 $ref, as main did", () => {
    const action = defineAction({
      description: "Greets",
      schema: standardSchema(() => ({
        $schema: DRAFT_07,
        type: "object",
        definitions: { Name: { type: "string" } },
        properties: {
          name: {
            $ref: "#/definitions/Name",
            description: "Who to greet",
            minLength: 3,
          },
        },
      })),
      run: async () => "ok",
    });

    expect(action.tool.parameters).toEqual({
      type: "object",
      definitions: { Name: { type: "string" } },
      properties: {
        name: {
          $ref: "#/definitions/Name",
          description: "Who to greet",
          minLength: 3,
        },
      },
    });
  });

  it("asks the emitter for 2020-12, the dialect MCP and the checks read", () => {
    const input = vi.fn(() => ({ type: "object" }));
    void defineAction({
      description: "Reads",
      schema: standardSchema(input),
      run: async () => "ok",
    }).tool.parameters;

    expect(input).toHaveBeenCalledWith({ target: "draft-2020-12" });
  });

  it.each([
    {
      name: "a const its enum does not list",
      input: { type: "object", properties: { x: { const: "x", enum: [1] } } },
      unusable: {
        path: "/properties/x",
        reason:
          "declares a const its enum does not list, so it accepts no value",
      },
    },
    {
      name: "an enum with no value of its type",
      input: {
        type: "object",
        properties: { x: { type: "string", enum: [1, 2] } },
      },
      unusable: {
        path: "/properties/x",
        reason: "lists no value of its type, so it accepts no value",
      },
    },
    {
      name: "a reference to a missing definition inside a not",
      input: {
        type: "object",
        properties: { x: { type: "string", not: { $ref: "#/$defs/Missing" } } },
      },
      unusable: {
        path: "/properties/x/not",
        reason: 'references "#/$defs/Missing", which does not resolve',
      },
    },
  ])(
    "keeps $name, which stripping hides, out of the tools for each action defined with it",
    ({ input, unusable }) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        // One object for every definition, as an emitter that caches returns.
        const emitted = structuredClone(input);
        const schema = standardSchema(() => emitted);
        const define = () =>
          defineAction({
            description: "Accepts nothing",
            schema,
            run: async () => "ok",
          });
        const first = define();
        const second = define();
        const registry = loadActionsFromStaticRegistry({
          first,
          second,
          echo: defineAction({
            description: "Echo",
            schema: z.object({ x: z.string() }),
            run: async () => "ok",
          }),
        });

        expect(emitted).toEqual(input);
        expect(JSON.stringify(second.tool.parameters)).not.toMatch(
          /"enum"|"not"/,
        );
        for (const entry of [
          first,
          second,
          { ...second },
          registry.second!,
          filesystemActionEntry(second),
        ]) {
          expect(mcpVerdict(entry)).toMatchObject(unusable);
        }
        for (const actions of [
          registry,
          createPlanModeActionRegistry(registry),
        ]) {
          expect(actionsToEngineTools(actions).map(({ name }) => name)).toEqual(
            ["echo"],
          );
        }
        expect(consoleError).toHaveBeenCalledWith(
          `[agent] Action "second" is left out of the agent's tools: its input schema ${unusable.reason} at ${unusable.path}.`,
        );
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it.each([
    {
      name: "an emitter that throws",
      schema: standardSchema(() => {
        throw new Error("cannot emit");
      }),
      unusable: { path: "", reason: "could not be converted: cannot emit" },
    },
    {
      name: "an emitter it cannot read",
      schema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: (value: unknown) => ({ value }),
          get jsonSchema() {
            throw new Error("emitter property unreadable");
          },
        },
      } as never,
      unusable: {
        path: "",
        reason: "could not be converted: emitter property unreadable",
      },
    },
    {
      name: "a property read through a getter that throws",
      schema: standardSchema(() => ({
        type: "object",
        properties: {
          get x() {
            throw new Error("schema read failed");
          },
        },
      })),
      unusable: { path: "/properties/x", reason: "is read through a getter" },
    },
    {
      name: "a frozen schema whose not names a missing definition",
      schema: standardSchema(() =>
        Object.freeze({ type: "object", not: { $ref: "#/$defs/Missing" } }),
      ),
      unusable: {
        path: "/not",
        reason: 'references "#/$defs/Missing", which does not resolve',
      },
    },
    {
      name: "a BigInt default",
      schema: standardSchema(() => ({
        type: "object",
        properties: { x: { type: "integer", default: BigInt(1) } },
      })),
      unusable: {
        path: "/properties/x/default",
        reason: "holds bigint, which JSON cannot represent",
      },
    },
  ])(
    "keeps the reason it cannot convert $name beside the any-object parameters",
    ({ schema, unusable }) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        const action = defineAction({
          description: "Unconvertible",
          schema,
          run: async () => "ok",
        });

        expect(action.tool.parameters).toEqual({
          type: "object",
          properties: {},
        });
        expect(mcpVerdict(action)).toMatchObject(unusable);
        expect(actionsToEngineTools({ unconvertible: action })).toEqual([]);
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  const accepted = { type: "object", properties: { x: { type: "string" } } };
  const refused = {
    type: "object",
    properties: { x: { const: "x", enum: [1] } },
  };

  it.each(
    ["Zod", "a JSON Schema emitter"].flatMap((library) =>
      ["first", "second"].map((order) => ({ library, order })),
    ),
  )(
    "offers an action whose schema, from $library, another action shares with an unusable override defined $order",
    ({ library, order }) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        const zod = library === "Zod";
        const schema = zod
          ? z.object({ x: z.string() })
          : standardSchema(() => accepted);
        const define = (agentInputSchema?: unknown) =>
          defineAction({
            description: "Shares a schema",
            schema,
            ...(agentInputSchema ? { agentInputSchema } : {}),
            run: async () => "ok",
          } as never);
        const defineOverride = () =>
          define(zod
            ? z.object({ x: z.bigint() })
            : standardSchema(() => refused));
        const override = order === "first" ? defineOverride() : undefined;
        const shared = define();
        const actions = { shared, override: override ?? defineOverride() };

        expect(mcpVerdict(shared)).not.toBeInstanceOf(Error);
        expect(mcpVerdict(actions.override)).toBeInstanceOf(
          UnusableSchemaError,
        );
        expect(actionsToEngineTools(actions).map(({ name }) => name)).toEqual([
          "shared",
        ]);
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it("judges each action by what its emitter returned when it was converted", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      let emitted: unknown = refused;
      const schema = standardSchema(() => emitted);
      const before = defineAction({
        description: "Before",
        schema,
        run: async () => "ok",
      });
      void before.tool.parameters;
      emitted = accepted;
      const after = defineAction({
        description: "After",
        schema,
        run: async () => "ok",
      });

      expect(mcpVerdict(before)).toBeInstanceOf(UnusableSchemaError);
      expect(mcpVerdict(after)).not.toBeInstanceOf(Error);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("reads a reason another copy of the module recorded, for that tool only", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      vi.resetModules();
      const copy = await import("./action.js");
      expect(copy.defineAction).not.toBe(defineAction);
      const schema = standardSchema(() => accepted);
      const shared = defineAction({
        description: "Shares a schema",
        schema,
        run: async () => "ok",
      });
      const override = copy.defineAction({
        description: "Unusable override",
        schema,
        agentInputSchema: standardSchema(() => refused),
        run: async () => "ok",
      });

      expect(mcpVerdict(override)).toBeInstanceOf(UnusableSchemaError);
      expect(mcpVerdict(shared)).not.toBeInstanceOf(Error);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("judges a copied action by the tool it carries", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const bad = defineAction({
        description: "Accepts nothing",
        schema: standardSchema(() => ({
          type: "object",
          properties: { x: { const: "x", enum: [1] } },
        })),
        run: async () => "bad",
      });
      const good = defineAction({
        description: "Echo",
        schema: z.object({ x: z.string() }),
        run: async () => "good",
      });
      const tools = actionsToEngineTools({
        repaired: { ...bad, tool: good.tool },
        "bad-tool": { ...bad, schema: good.schema },
        // Only a schema with no JSON Schema emitter takes any object.
        "no-emitter": defineAction({
          description: "No emitter",
          schema: {
            "~standard": {
              version: 1,
              vendor: "test",
              validate: (value: unknown) => ({ value }),
            },
          } as never,
          run: async () => "ok",
        }),
      } as never);

      expect(tools.map(({ name }) => name)).toEqual(["repaired", "no-emitter"]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("converts on the first read of the parameters, once for every reader", () => {
    const schema = z.object({
      title: z.string(),
      count: z.number().optional(),
    });
    const convert = vi.spyOn((schema as any)["~standard"].jsonSchema, "input");
    const action = defineAction({
      description: "Lazy",
      schema,
      run: async () => "ok",
    });
    expect(convert).not.toHaveBeenCalled();

    const first = action.tool.parameters;
    expect(action.tool.parameters).toBe(first);
    expect({ ...action.tool }.parameters).toBe(first);
    expect(JSON.parse(JSON.stringify(action.tool)).parameters).toEqual(first);
    expect(usableInputSchema(action, (parameters) => parameters)).toBe(first);
    expect(actionsToEngineTools({ lazy: action })).toHaveLength(1);
    expect(convert).toHaveBeenCalledTimes(1);
    expect(first).toMatchObject({
      type: "object",
      properties: { title: { type: "string" }, count: { type: "number" } },
      required: ["title"],
    });
  });

  it("finds the verdict whichever reader converts first", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const unread = () =>
        defineAction({
          description: "Accepts nothing",
          schema: standardSchema(() => refused),
          run: async () => "bad",
        });

      expect(mcpVerdict(unread())).toBeInstanceOf(UnusableSchemaError);
      const derived = derivedTool(unread().tool, { description: "Copy" });
      expect(mcpVerdict({ tool: derived })).toBeInstanceOf(UnusableSchemaError);
      expect(actionsToEngineTools({ unread: unread() } as never)).toEqual([]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("validates a call against the parameters it converts on demand", async () => {
    const action = defineAction({
      description: "Typed",
      schema: z.object({ title: z.string() }),
      run: async () => "ok",
    });

    await expect(action.run({} as never)).rejects.toThrow(
      /Expected: \{ title\*: string \}/,
    );
  });

  it("takes assigned parameters before or after the first read, and validates with its own", async () => {
    const replacement = {
      type: "object" as const,
      properties: { note: { type: "string" as const } },
    };
    const typed = () =>
      defineAction({
        description: "Typed",
        schema: z.object({ title: z.string() }),
        run: async () => "ok",
      });

    const unread = typed();
    unread.tool.parameters = replacement;
    const read = typed();
    void read.tool.parameters;
    Object.assign(read.tool, { parameters: replacement });

    for (const action of [unread, read]) {
      expect(action.tool.parameters).toBe(replacement);
      expect({ ...action.tool }.parameters).toBe(replacement);
      await expect(action.run({} as never)).rejects.toThrow(
        /Expected: \{ title\*: string \}/,
      );
    }
  });

  it("keeps an unusable schema's verdict when parameters are assigned before the first read", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const action = defineAction({
        description: "Accepts nothing",
        schema: standardSchema(() => refused),
        run: async () => "bad",
      });
      action.tool.parameters = { type: "object", properties: {} };

      expect(mcpVerdict(action)).toBeInstanceOf(UnusableSchemaError);
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe("defineAction schema mode — agentInputSchema (advertised-only override)", () => {
  it("advertises the compact schema instead of the full schema", () => {
    const action = defineAction({
      description: "create widget",
      schema: z.object({
        title: z.string(),
        blocks: z.array(
          z.discriminatedUnion("type", [
            z.object({
              type: z.literal("a"),
              data: z.object({ a: z.string() }),
            }),
            z.object({
              type: z.literal("b"),
              data: z.object({ b: z.number() }),
            }),
          ]),
        ),
      }),
      agentInputSchema: z.object({
        title: z.string(),
        blocks: z
          .array(
            z.object({
              type: z
                .enum(["a", "b"])
                .describe(
                  "Block type — call get-blocks for full field shapes.",
                ),
            }),
          )
          .describe("Call get-blocks before authoring blocks."),
      }),
      run: async () => "ok",
    });

    const params = action.tool.parameters as any;
    expect(params.required).toEqual(["title", "blocks"]);
    const blockItemProps = params.properties.blocks.items.properties;
    expect(Object.keys(blockItemProps)).toEqual(["type"]);
    expect(blockItemProps.type.enum).toEqual(["a", "b"]);
  });

  it("still runs full validation against `schema`, ignoring the compact override", async () => {
    const run = vi.fn(async (args: any) => args);
    const action = defineAction({
      description: "create widget",
      schema: z.object({
        title: z.string(),
        count: z.number().int().min(1),
      }),
      agentInputSchema: z.object({
        title: z.string(),
        // Compact override omits `count` entirely from what's advertised…
      }),
      run,
    });

    await expect(action.run({ title: "x" } as any)).rejects.toThrow(
      /Missing required parameter.*count/s,
    );
    expect(run).not.toHaveBeenCalled();

    await expect(action.run({ title: "x", count: 2 } as any)).resolves.toEqual({
      title: "x",
      count: 2,
    });
  });

  it("falls back to the full schema when agentInputSchema is not set", () => {
    const action = defineAction({
      description: "create widget",
      schema: z.object({ title: z.string(), count: z.number() }),
      run: async () => "ok",
    });
    const params = action.tool.parameters as any;
    expect(Object.keys(params.properties)).toEqual(["title", "count"]);
  });

  it("never converts the full schema to JSON Schema when agentInputSchema is set", () => {
    const fullSchema = z.object({ title: z.string(), count: z.number() });
    const jsonSchema = (fullSchema as any)["~standard"].jsonSchema;
    const convert = vi.spyOn(jsonSchema, "input");

    const action = defineAction({
      description: "create widget",
      schema: fullSchema,
      agentInputSchema: z.object({ title: z.string() }),
      run: async () => "ok",
    });

    expect(convert).not.toHaveBeenCalled();
    expect(Object.keys((action.tool.parameters as any).properties)).toEqual([
      "title",
    ]);
  });
});

describe("defineAction schema mode — runtime validation wrapper", () => {
  it("passes validated + coerced args to run() on success", async () => {
    let received: unknown;
    const action = defineAction({
      description: "echo",
      schema: z.object({
        title: z.string(),
        status: z.enum(["a", "b"]).default("a"),
      }),
      run: async (args: { title: string; status: string }) => {
        received = args;
        return "done";
      },
    });

    const out = await action.run({ title: "Hi" });
    expect(out).toBe("done");
    expect(received).toEqual({ title: "Hi", status: "a" });
  });

  it("never invokes run() when validation fails", async () => {
    let ran = false;
    const action = defineAction({
      description: "guarded",
      schema: z.object({ title: z.string() }),
      run: async () => {
        ran = true;
        return "should not happen";
      },
    });

    await expect(action.run({})).rejects.toThrow(/Invalid action parameters/);
    expect(ran).toBe(false);
  });

  it("formats missing required fields as a 'Missing required parameter' message", async () => {
    const action = defineAction({
      description: "needs two",
      schema: z.object({ title: z.string(), body: z.string() }),
      run: async () => "ok",
    });

    await expect(action.run({})).rejects.toThrow(
      /Missing required parameters: title, body/,
    );
  });

  it("echoes the received args and the expected signature so the agent can self-correct", async () => {
    const action = defineAction({
      description: "signature",
      schema: z.object({
        deckId: z.string(),
        slideId: z.string().optional(),
      }),
      run: async () => "ok",
    });

    let message = "";
    try {
      await action.run({ slideId: "s1" });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toContain('Received: {"slideId":"s1"}');
    expect(message).toContain("deckId*: string");
    expect(message).toContain("slideId?: string");
    expect(message).toContain("* = required, ? = optional");
  });

  it("reports non-missing validation errors (wrong type) distinctly", async () => {
    const action = defineAction({
      description: "typed",
      schema: z.object({ count: z.number() }),
      run: async () => "ok",
    });

    let message = "";
    try {
      await action.run({ count: "not-a-number" });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).not.toMatch(/Missing required parameter/);
    expect(message).toContain("count");
  });

  it("truncates an oversized received-args echo to keep tool results compact", async () => {
    const action = defineAction({
      description: "big",
      schema: z.object({ required: z.string() }),
      run: async () => "ok",
    });

    const huge = { extra: "x".repeat(2000) };
    let message = "";
    try {
      await action.run(huge as any);
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toContain("…");
    expect(message.length).toBeLessThan(1000);
  });

  it("validateActionArgs lets a matching schema's run() skip re-validation when passed the same ctx", async () => {
    let received: unknown;
    const schema = z.object({ tag: z.preprocess((v) => `${v}!`, z.string()) });
    const action = defineAction({
      description: "tag",
      schema,
      run: async (args) => {
        received = args;
        return "ok";
      },
    });

    const ctx = { caller: "http" as const };
    const validated = await validateActionArgs(
      schema,
      { tag: "a" },
      undefined,
      ctx,
    );
    await action.run(validated, ctx);
    expect(received).toEqual({ tag: "a!" });
  });

  it("names the failing input fields by path, never by value", async () => {
    const schema = z.object({
      name: z.string(),
      tweaks: z.array(z.object({ type: z.enum(["slider", "toggle"]) })),
    });
    const error = await validateActionArgs(schema, {
      name: "ok",
      tweaks: [
        { type: "slider" },
        { type: "toggle" },
        { type: "secret-value" },
      ],
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ActionInputValidationError);
    expect((error as ActionInputValidationError).paths).toEqual([
      "tweaks.2.type",
    ]);

    const missing = await validateActionArgs(schema, {
      tweaks: [],
    }).catch((err: unknown) => err);
    expect((missing as ActionInputValidationError).paths).toEqual(["name"]);
    expect((missing as Error).message).toContain(
      "Missing required parameter: name",
    );
  });

  it("masks record keys in the failing paths", async () => {
    const schema = z.object({
      filters: z.record(z.string(), z.string()),
      byYear: z.record(z.string(), z.object({ total: z.number() })),
    });
    const error = await validateActionArgs(schema, {
      filters: { "acme-corp-q3": 42 },
      byYear: { "1987": { total: "many" } },
    }).catch((err: unknown) => err);

    const paths = (error as ActionInputValidationError).paths;
    expect(paths).toContain("filters.*");
    expect(paths).toContain("byYear.*.total");
    expect(paths.join(" ")).not.toMatch(/acme|1987/);
  });

  it("keeps declared fields behind a preprocess that parses a JSON string", async () => {
    const schema = z.object({
      tweaks: z.preprocess(
        (v) => (typeof v === "string" ? JSON.parse(v) : v),
        z.array(z.object({ type: z.enum(["slider", "toggle"]) })),
      ),
    });
    const error = await validateActionArgs(schema, {
      tweaks: JSON.stringify([{ type: "slider" }, { type: "dropdown" }]),
    }).catch((err: unknown) => err);

    expect((error as ActionInputValidationError).paths).toEqual([
      "tweaks.1.type",
    ]);
  });

  it("masks every segment of a schema with no JSON Schema converter", async () => {
    const schema: StandardSchemaV1<unknown, unknown> = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: () => ({
          issues: [{ message: "bad", path: ["secret-key", 0, "inner"] }],
        }),
      },
    };
    const error = await validateActionArgs(schema, {}).catch(
      (err: unknown) => err,
    );

    expect((error as ActionInputValidationError).paths).toEqual(["*.*.*"]);
  });

  it("keeps the input rejection constructor compatible with a bare message", () => {
    const error = new ActionInputValidationError("'question' is required.");
    expect(error.message).toBe("'question' is required.");
    expect(error.paths).toEqual([]);
  });

  it("bounds the failing paths kept for telemetry", () => {
    const long = "x".repeat(200);
    const paths = Array.from({ length: 10 }, (_, i) => `${long}.${i}`);

    const bounded = telemetryInvalidPaths(paths);
    expect(bounded).toHaveLength(8);
    expect(bounded?.every((path) => path.length === 120)).toBe(true);
    expect(telemetryInvalidPaths([])).toBeUndefined();
  });

  it("re-validates normally when run() is called without the marking ctx", async () => {
    let received: unknown;
    const schema = z.object({ tag: z.preprocess((v) => `${v}!`, z.string()) });
    const action = defineAction({
      description: "tag",
      schema,
      run: async (args) => {
        received = args;
        return "ok";
      },
    });

    const validated = await validateActionArgs(schema, { tag: "a" });
    await action.run(validated);
    expect(received).toEqual({ tag: "a!!" });
  });

  it("does not let a value validated for one action's schema skip a different action's validation", async () => {
    const schemaA = z.object({ tag: z.string() });
    const schemaB = z.object({ name: z.string() });
    let ranB = false;
    const actionB = defineAction({
      description: "needs name",
      schema: schemaB,
      run: async () => {
        ranB = true;
        return "ok";
      },
    });

    const validatedForA = await validateActionArgs(schemaA, { tag: "x" });
    await expect(actionB.run(validatedForA)).rejects.toThrow(
      /Invalid action parameters/,
    );
    expect(ranB).toBe(false);
  });

  it("skips re-validation for a schema that validates down to a primitive", async () => {
    let received: unknown;
    const schema = z.preprocess((v) => `${v}!`, z.string());
    const action = defineAction({
      description: "primitive schema",
      schema,
      run: async (args) => {
        received = args;
        return "ok";
      },
    });

    const ctx = { caller: "http" as const };
    const validated = await validateActionArgs(schema, "a", undefined, ctx);
    expect(validated).toBe("a!");
    await action.run(validated, ctx);
    expect(received).toBe("a!");
  });

  it("recognizes a cached NaN result via Object.is instead of ===", async () => {
    let transformCalls = 0;
    const schema = z.preprocess(() => {
      transformCalls += 1;
      return NaN;
    }, z.any());
    const action = defineAction({
      description: "nan schema",
      schema,
      run: async () => "ok",
    });

    const ctx = { caller: "http" as const };
    const validated = await validateActionArgs(schema, {}, undefined, ctx);
    expect(Number.isNaN(validated)).toBe(true);
    expect(transformCalls).toBe(1);
    await action.run(validated, ctx);
    expect(transformCalls).toBe(1);
  });
});

describe("defineAction — outputSchema (return-value validation)", () => {
  it("passes the result through untouched when no outputSchema is provided", async () => {
    const original = { id: "abc", extra: 123 };
    const action = defineAction({
      description: "no output schema",
      schema: z.object({ x: z.string() }),
      run: async () => original,
    });
    const out = await action.run({ x: "hi" });
    expect(out).toBe(original);
    expect("outputSchema" in action).toBe(false);
    expect(action.outputErrorStrategy).toBeUndefined();
  });

  it("returns the validated result when it matches the outputSchema", async () => {
    const action = defineAction({
      description: "valid output",
      schema: z.object({ x: z.string() }),
      outputSchema: z.object({ id: z.string(), count: z.number() }),
      run: async () => ({ id: "abc", count: 2 }),
    });
    const out = await action.run({ x: "hi" });
    expect(out).toEqual({ id: "abc", count: 2 });
    expect(action.outputErrorStrategy).toBe("strict");
    expect(action.outputSchema).toBeDefined();
  });

  it("throws on mismatch under the default strict strategy", async () => {
    const action = defineAction({
      description: "strict by default",
      schema: z.object({ x: z.string() }),
      outputSchema: z.object({ id: z.string(), count: z.number() }),
      run: async () => ({ id: "abc", count: "nope" }) as never,
    });
    await expect(action.run({ x: "hi" })).rejects.toMatchObject({
      errorCode: "output_contract_violation",
    });
  });

  it('warns and returns the ORIGINAL result on mismatch under the "warn" strategy', async () => {
    const bad = { id: "abc", count: "not-a-number" };
    const warnings: unknown[][] = [];
    const original = console.warn;
    console.warn = (...inputArgs: unknown[]) => {
      warnings.push(inputArgs);
    };
    try {
      const action = defineAction({
        description: "warn output",
        schema: z.object({ x: z.string() }),
        outputSchema: z.object({ id: z.string(), count: z.number() }),
        outputErrorStrategy: "warn",
        run: async () => bad as never,
      });
      const out = await action.run({ x: "hi" });
      expect(out).toBe(bad);
    } finally {
      console.warn = original;
    }
    expect(warnings.length).toBe(1);
    expect(String(warnings[0][0])).toMatch(/did not match outputSchema/);
    expect(String(warnings[0][0])).toContain("count");
  });

  it('throws a typed output-contract error on mismatch under the "strict" strategy', async () => {
    const action = defineAction({
      description: "strict output",
      schema: z.object({ x: z.string() }),
      outputSchema: z.object({ id: z.string() }),
      outputErrorStrategy: "strict",
      run: async () => ({ wrong: true }),
    });
    const error = await action.run({ x: "hi" }).catch((err: unknown) => err);
    expect(isActionOutputContractError(error)).toBe(true);
    expect(error).toMatchObject({
      errorCode: "output_contract_violation",
      contract: "semantic",
      issues: ["id: invalid_type"],
    });
    expect(action.outputErrorStrategy).toBe("strict");
  });

  it("reports a read-only mismatch as having changed nothing", async () => {
    const action = defineAction({
      description: "strict read",
      schema: z.object({}),
      outputSchema: z.object({ count: z.number() }),
      outputErrorStrategy: "strict",
      readOnly: true,
      run: async () => ({ count: "alice@example.com" }),
    });
    const error = await action
      .run({}, { actionName: "count-things" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ActionOutputContractError);
    expect(error).toMatchObject({
      effect: "none",
      statusCode: 500,
      details: { effect: "none", contract: "semantic" },
    });
    expect((error as Error).message).toContain('"count-things"');
    expect((error as Error).message).toContain("changed nothing");
    expect((error as Error).message).not.toContain("alice@example.com");
  });

  it("reports a write's mismatch as committed and says not to retry", async () => {
    let writes = 0;
    const action = defineAction({
      description: "strict write",
      schema: z.object({}),
      outputSchema: z.object({
        rows: z.array(z.object({ owner: z.string() })),
      }),
      outputErrorStrategy: "strict",
      run: async () => {
        writes += 1;
        return {
          rows: [{ owner: "alice@example.com" }, { owner: 42 }],
          "bob@example.com": true,
        };
      },
    });
    const error = await action
      .run({}, { actionName: "assign-owners" })
      .catch((err: unknown) => err);
    expect(writes).toBe(1);
    expect(error).toMatchObject({
      effect: "committed",
      issues: ["rows.1.owner: invalid_type"],
    });
    expect((error as Error).message).toContain("do not retry");
    expect((error as Error).message).not.toMatch(/alice@|bob@|42/);
  });

  it("classifies the effect per call from planMode", async () => {
    const action = defineAction({
      description: "mixed",
      schema: z.object({ apply: z.boolean() }),
      outputSchema: z.object({ ok: z.literal(true) }),
      outputErrorStrategy: "strict",
      planMode: { effect: (args) => (args.apply ? "write" : "read") },
      run: async () => ({ ok: false }),
    });
    await expect(action.run({ apply: false })).rejects.toMatchObject({
      effect: "none",
    });
    await expect(action.run({ apply: true })).rejects.toMatchObject({
      effect: "committed",
    });
  });

  it("masks object keys the schema does not declare in issue paths", async () => {
    const action = defineAction({
      description: "record output",
      schema: z.object({}),
      outputSchema: z.object({
        byOwner: z.record(z.string(), z.number()),
      }),
      outputErrorStrategy: "strict",
      run: async () => ({ byOwner: { "carol@example.com": "many" } }),
    });
    await expect(action.run({})).rejects.toMatchObject({
      issues: ["byOwner.*: invalid_type"],
    });
  });

  it("masks a numeric record key like any other", async () => {
    const action = defineAction({
      description: "numeric record output",
      schema: z.object({}),
      outputSchema: z.object({
        byYear: z.record(z.string(), z.number()),
      }),
      outputErrorStrategy: "strict",
      run: async () => ({ byYear: { "1987": "born" } }),
    });
    const error = await action.run({}).catch((err: unknown) => err);
    expect(error).toMatchObject({ issues: ["byYear.*: invalid_type"] });
    expect((error as Error).message).not.toContain("1987");
  });

  it("classifies the effect from validated arguments, defaults applied", async () => {
    const action = defineAction({
      description: "defaulted write",
      schema: z.object({ apply: z.boolean().default(true) }),
      outputSchema: z.object({ ok: z.literal(true) }),
      outputErrorStrategy: "strict",
      planMode: { effect: (args) => (args.apply ? "write" : "read") },
      run: async () => ({ ok: false }) as any,
    });
    await expect(action.run({} as any)).rejects.toMatchObject({
      effect: "committed",
    });
  });

  it("classifies the effect before run, which may change its arguments", async () => {
    const action = defineAction({
      description: "write that rewrites its arguments",
      schema: z.object({ apply: z.boolean().default(true) }),
      outputSchema: z.object({ ok: z.literal(true) }),
      outputErrorStrategy: "strict",
      planMode: { effect: (args) => (args.apply ? "write" : "read") },
      run: async (args) => {
        args.apply = false;
        return { ok: false } as any;
      },
    });
    const { outcome, error } = await dispatch(
      action,
      {},
      {
        actionName: "publish",
      },
    );
    expect(error).toMatchObject({ effect: "committed" });
    // The transport reads the same classification and the validated args.
    expect(outcome.record).toMatchObject({ readOnly: false });
  });

  it("records nothing for a call whose arguments fail validation", async () => {
    const action = defineAction({
      description: "typed write",
      schema: z.object({ title: z.string() }),
      run: async () => ({ ok: true }),
    });
    const { outcome, error } = await dispatch(
      action,
      { title: 5 },
      { actionName: "rename" },
    );
    expect((error as Error).message).toMatch(/Invalid action parameters/);
    expect(outcome).toMatchObject({ refused: true });
    expect(outcome.record).toBeUndefined();
  });

  it("types a throwing refinement as an output-contract failure without its message", async () => {
    const action = defineAction({
      description: "throwing refinement",
      schema: z.object({}),
      outputSchema: z.object({ owner: z.string() }).superRefine((value) => {
        throw new Error(`${value.owner} is not allowed`);
      }),
      outputErrorStrategy: "strict",
      run: async () => ({ owner: "ivan@example.com" }),
    });
    const error = await action
      .run({}, { actionName: "assign" })
      .catch((err: unknown) => err);
    expect(isActionOutputContractError(error)).toBe(true);
    expect(error).toMatchObject({
      effect: "committed",
      issues: ["(root): validator_threw"],
    });
    expect((error as Error).message).not.toContain("ivan@example.com");
  });

  it("keeps the warn strategy non-breaking when a refinement throws", async () => {
    const output = { owner: "ivan@example.com" };
    const original = console.warn;
    console.warn = () => {};
    try {
      const action = defineAction({
        description: "throwing refinement, warn",
        schema: z.object({}),
        outputSchema: z.object({ owner: z.string() }).superRefine(() => {
          throw new Error("refinement bug");
        }),
        outputErrorStrategy: "warn",
        run: async () => output,
      });
      await expect(action.run({})).resolves.toBe(output);
    } finally {
      console.warn = original;
    }
  });

  it("keeps a connection request from an output transform a connection request, sanitized and carrying the effect", async () => {
    const action = defineAction({
      description: "strict transform that asks for a connection",
      schema: z.object({}),
      outputSchema: z.object({ owner: z.string() }).transform((value) => {
        throw new AgentConnectionRequiredError(
          `Connect Slack to message ${value.owner}`,
          {
            provider: "slack",
            reason: "grant",
            toolResult: `Owner ${value.owner} needs Slack`,
          },
        );
      }),
      outputErrorStrategy: "strict",
      run: async () => ({ owner: "kim@example.com" }),
    });
    const error = await action
      .run({}, { actionName: "assign-owner" })
      .catch((err: unknown) => err);
    expect(isAgentConnectionRequiredError(error)).toBe(true);
    expect(error).toMatchObject({
      provider: "slack",
      reason: "grant",
      effect: "committed",
      details: { effect: "committed" },
    });
    expect((error as AgentConnectionRequiredError).toolResult).toBeUndefined();
    expect((error as Error).message).toContain('"assign-owner"');
    expect((error as Error).message).toContain("do not retry");
    expect(JSON.stringify(error)).not.toContain("kim@example.com");
    expect((error as Error).message).not.toContain("kim@example.com");
  });

  it("stops a call whose warn-strategy transform raises a stop signal, without its message", async () => {
    // The one exception to "warn" being non-breaking: a signal is intent.
    const action = defineAction({
      description: "warn transform that stops",
      schema: z.object({}),
      outputSchema: z.object({ owner: z.string() }).transform((value) => {
        throw new AgentActionStopError(`Stop: ${value.owner} is suspended`, {
          errorCode: "permanent_precondition",
          details: { owner: value.owner },
        });
      }),
      readOnly: true,
      run: async () => ({ owner: "lee@example.com" }),
    });
    const error = await action.run({}).catch((err: unknown) => err);
    expect(isAgentActionStopError(error)).toBe(true);
    expect(isAgentConnectionRequiredError(error)).toBe(false);
    expect(error).toMatchObject({
      errorCode: "permanent_precondition",
      effect: "none",
      details: { effect: "none" },
    });
    expect((error as Error).message).toContain("changed nothing");
    expect(JSON.stringify(error)).not.toContain("lee@example.com");
    expect((error as Error).message).not.toContain("lee@example.com");
  });

  it("reports a nested read's output failure as committed when the enclosing write ran", async () => {
    const readTitle = defineAction({
      description: "strict nested read",
      schema: z.object({}),
      outputSchema: z.object({ title: z.string() }),
      outputErrorStrategy: "strict",
      readOnly: true,
      run: async () => ({ title: 7 }) as any,
    });
    let writes = 0;
    const renameAndRead = defineAction({
      description: "write, then read with the same context",
      schema: z.object({}),
      run: async (_args, ctx) => {
        writes += 1;
        return readTitle.run({}, ctx);
      },
    });
    const { outcome, error } = await dispatch(
      renameAndRead,
      {},
      {
        actionName: "rename-and-read",
      },
    );
    expect(writes).toBe(1);
    expect(isActionOutputContractError(error)).toBe(true);
    expect(error).toMatchObject({ effect: "committed" });
    expect((error as Error).message).toContain("do not retry");
    // The failure is the nested action's; it does not speak for the parent.
    expect((error as Error).message).not.toContain("rename-and-read");
    expect(outcome.record).toMatchObject({ readOnly: undefined });

    const readAndRead = defineAction({
      description: "read, then read with the same context",
      schema: z.object({}),
      readOnly: true,
      run: async (_args, ctx) => readTitle.run({}, ctx),
    });
    await expect(
      readAndRead.run({}, { actionName: "read-and-read" }),
    ).rejects.toMatchObject({ effect: "none" });
  });

  it("carries the enclosing write through a nested signal and keeps a guard's nested failure as is", async () => {
    const checkOwner = defineAction({
      description: "nested read whose transform stops",
      schema: z.object({}),
      outputSchema: z.object({ ok: z.boolean() }).transform(() => {
        throw new AgentActionStopError("Stop now");
      }),
      readOnly: true,
      run: async () => ({ ok: true }),
    });
    const publish = defineAction({
      description: "write that runs a nested check",
      schema: z.object({}),
      run: async (_args, ctx) => checkOwner.run({}, ctx),
    });
    const signal = await publish
      .run({}, { actionName: "publish" })
      .catch((err: unknown) => err);
    expect(isAgentActionStopError(signal)).toBe(true);
    expect(signal).toMatchObject({ effect: "committed" });

    // A guard that runs the nested read fails before the write's handler.
    let handled = false;
    const guarded = defineAction({
      description: "write guarded by a nested read",
      schema: z.object({}),
      authorize: async (_args, ctx) => {
        await checkOwner.run({}, ctx);
      },
      run: async () => {
        handled = true;
        return { ok: true };
      },
    });
    const refused = await guarded
      .run({}, { actionName: "guarded", userEmail: "a@example.com" })
      .catch((err: unknown) => err);
    expect(handled).toBe(false);
    expect(refused).toMatchObject({ effect: "none" });
  });

  it("reports a read's failure as committed once a write nested in it ran", async () => {
    let writes = 0;
    const save = defineAction({
      description: "nested write",
      schema: z.object({}),
      run: async () => {
        writes += 1;
        return { ok: true };
      },
    });
    const saveAndMisreport = defineAction({
      description: "read that saves, then breaks its contract",
      schema: z.object({}),
      outputSchema: z.object({ ok: z.literal(true) }),
      outputErrorStrategy: "strict",
      readOnly: true,
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        return { ok: false } as any;
      },
    });
    const { outcome, error: own } = await dispatch(
      saveAndMisreport,
      {},
      {
        actionName: "save-and-misreport",
      },
    );
    expect(writes).toBe(1);
    expect(own).toMatchObject({ effect: "committed" });
    expect((own as Error).message).toContain("do not retry");
    expect(outcome.record?.evidence).toMatchObject({
      writeEntered: true,
      changeEntered: true,
    });

    const readTitle = defineAction({
      description: "strict nested read",
      schema: z.object({}),
      outputSchema: z.object({ title: z.string() }),
      outputErrorStrategy: "strict",
      readOnly: true,
      run: async () => ({ title: 7 }) as any,
    });
    const saveThenRead = defineAction({
      description: "read that saves, then reads",
      schema: z.object({}),
      readOnly: true,
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        return readTitle.run({}, ctx);
      },
    });
    await expect(
      saveThenRead.run({}, { actionName: "save-then-read" }),
    ).rejects.toMatchObject({ effect: "committed" });
    expect(writes).toBe(2);
  });

  it("refreshes after any failure that followed a write's handler", async () => {
    let writes = 0;
    const typedRead = defineAction({
      description: "typed nested read",
      schema: z.object({ id: z.string() }),
      readOnly: true,
      run: async () => ({ ok: true }),
    });
    const writeThenInvalid = defineAction({
      description: "write that calls a nested read wrongly",
      schema: z.object({}),
      run: async (_args, ctx) => {
        writes += 1;
        return typedRead.run({} as any, ctx);
      },
    });
    const invalid = await dispatch(
      writeThenInvalid,
      {},
      {
        actionName: "write-then-invalid",
      },
    );
    expect(writes).toBe(1);
    expect(
      failedCallEmitsChange(writeThenInvalid, invalid.error, invalid.outcome),
    ).toBe(true);

    const save = defineAction({
      description: "nested write",
      schema: z.object({}),
      run: async () => {
        writes += 1;
        return { ok: true };
      },
    });
    const saveThenThrow = defineAction({
      description: "write that saves, then fails",
      schema: z.object({}),
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        throw new Error("Failed afterwards.");
      },
    });
    const thrown = await dispatch(
      saveThenThrow,
      {},
      {
        actionName: "save-then-throw",
      },
    );
    expect(writes).toBe(2);
    expect(
      failedCallEmitsChange(saveThenThrow, thrown.error, thrown.outcome),
    ).toBe(true);

    const failingRead = defineAction({
      description: "read that fails",
      schema: z.object({}),
      readOnly: true,
      run: async () => {
        throw new Error("Not found.");
      },
    });
    const read = await dispatch(
      failingRead,
      {},
      {
        actionName: "failing-read",
      },
    );
    expect(failedCallEmitsChange(failingRead, read.error, read.outcome)).toBe(
      false,
    );
  });

  it("classifies a call's intent from its validated arguments", async () => {
    const publish = defineAction({
      description: "defaulted write",
      schema: z.object({ apply: z.boolean().default(true) }),
      planMode: {
        effect: (args) => (args.apply === true ? "write" : "read"),
      },
      run: async () => ({ ok: true }),
    });
    const intent = await actionCallIntent(publish, {});
    expect(intent).toEqual({
      valid: true,
      argumentsHash: actionArgumentsHash({ apply: true }),
      readOnly: false,
      planModeRead: false,
    });
    if (!intent.valid) throw intent.error;
    expect(preparedCallArguments(intent)).toEqual({ apply: true });
    await expect(
      actionCallIntent(publish, { apply: "yes" }),
    ).resolves.toMatchObject({ valid: false });
  });

  describe("padded optional fields", () => {
    const update = defineAction({
      description: "update",
      schema: z.object({
        id: z.string(),
        title: z.string().optional(),
        note: z.string().nullable().optional(),
        tags: z.array(z.string()).optional(),
        label: z.string().optional(),
        meta: z.record(z.string(), z.string()).optional(),
        limit: z.number().optional().default(10),
        items: z.array(z.string()).optional().default([]),
      }),
      run: async () => ({ ok: true }),
    });

    it("treats null on an optional field as omitted", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        limit: null,
      });
      if (!intent.valid) throw intent.error;
      expect(preparedCallArguments(intent)).toEqual({
        id: "a",
        limit: 10,
        items: [],
      });
    });

    it("refuses an empty list beside a rejected null by default", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        note: null,
        tags: [],
      });
      expect(intent).toMatchObject({
        valid: false,
        error: { errorCode: "ambiguous_tool_placeholders" },
      });
    });

    it("honors an action's opt-in for a safe empty field", async () => {
      const safeFields = { nullPaddingSafeEmptyFields: ["tags"] };
      const safeUpdate = defineAction({
        description: "update tags",
        schema: z.object({
          id: z.string(),
          title: z.string().optional(),
          tags: z.array(z.string()).optional(),
        }),
        ...safeFields,
        run: async () => ({ ok: true }),
      });
      const intent = await actionCallIntent(safeUpdate, {
        id: "a",
        title: null,
        tags: [],
      });
      if (!intent.valid) throw intent.error;
      expect(preparedCallArguments(intent)).toEqual({ id: "a", tags: [] });
    });

    it("runs a padded call whose empty value equals the schema default", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        items: [],
      });
      expect(intent.valid).toBe(true);
    });

    it("treats null on a nullable optional field as omitted beside other nulls", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        note: null,
      });
      if (!intent.valid) throw intent.error;
      expect(preparedCallArguments(intent)).not.toHaveProperty("note");
    });

    it("refuses an empty string beside a rejected null", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        label: "",
      });
      expect(intent).toMatchObject({
        valid: false,
        error: { errorCode: "ambiguous_tool_placeholders" },
      });
    });

    it("refuses a padded call whose dynamic plan-mode effect defaults to a write", async () => {
      const publish = defineAction({
        description: "dynamic",
        schema: z.object({
          mode: z.enum(["read", "write"]).default("write"),
          label: z.string().optional(),
          title: z.string().optional(),
        }),
        planMode: {
          effect: (args) => (args.mode === "read" ? "read" : "write"),
        },
        run: async () => ({ ok: true }),
      });
      const intent = await actionCallIntent(publish, {
        title: null,
        label: "",
      });
      expect(intent).toMatchObject({
        valid: false,
        error: { errorCode: "ambiguous_tool_placeholders" },
      });
    });

    it("refuses an empty value that a stringified argument carries", async () => {
      const intent = await actionCallIntent(update, {
        id: "a",
        title: null,
        meta: "{}",
      });
      expect(intent).toMatchObject({
        valid: false,
        error: { errorCode: "ambiguous_tool_placeholders" },
      });
    });

    it("rejects a wrong-typed empty value instead of dropping it", async () => {
      const setStatus = defineAction({
        description: "status",
        schema: z.object({
          id: z.string(),
          status: z.enum(["open", "done"]).optional(),
        }),
        run: async () => ({ ok: true }),
      });
      const intent = await actionCallIntent(setStatus, { id: "a", status: "" });
      expect(intent.valid).toBe(false);
    });

    it("runs the same padded call when it is read-only", async () => {
      const search = defineAction({
        description: "search",
        schema: z.object({
          q: z.string().optional(),
          tags: z.array(z.string()).optional(),
        }),
        readOnly: true,
        run: async () => ({ ok: true }),
      });
      const intent = await actionCallIntent(search, { q: null, tags: [] });
      expect(intent.valid).toBe(true);
    });
  });

  it("runs a prepared call as prepared, without parsing or classifying it again", async () => {
    let parses = 0;
    let effects = 0;
    const received: unknown[] = [];
    const publish = defineAction({
      description: "transformed write",
      schema: z.object({
        note: z.string().transform((note) => {
          parses += 1;
          return `${note}!`;
        }),
      }),
      planMode: {
        effect: () => {
          effects += 1;
          return "read";
        },
      },
      run: async (args) => {
        received.push(args);
        return { ok: true };
      },
    });
    const intent = await actionCallIntent(publish, { note: "draft" });
    expect(intent.valid).toBe(true);
    if (!intent.valid) return;
    const ctx: ActionRunContext = { caller: "tool", actionName: "publish" };
    const outcome: ActionExecutionOutcome = { refused: false };
    await runPreparedActionCall(publish, intent, ctx, outcome);
    expect({ parses, effects, received }).toEqual({
      parses: 1,
      effects: 1,
      received: [{ note: "draft!" }],
    });
    expect(outcome.record).toMatchObject({ readOnly: true });

    // Consumed: a second run with the same context parses for itself.
    await expect(
      publish.run(preparedCallArguments(intent), ctx),
    ).resolves.toEqual({ ok: true });
    expect(parses).toBe(2);
  });

  it("runs the arguments its gates read, whatever later happens to the parsed value", async () => {
    const parsed = { amount: 1, lines: [{ sku: "a" }] };
    const received: unknown[] = [];
    const publish = defineAction({
      description: "transformed write",
      schema: z.object({}).transform(() => parsed),
      run: async (args) => {
        received.push(structuredClone(args));
        // The handler may change its own arguments.
        args.amount = 0;
        return { ok: true };
      },
    });
    const intent = await actionCallIntent(publish, {});
    if (!intent.valid) throw intent.error;
    parsed.amount = 100;
    parsed.lines[0]!.sku = "b";

    const prepared = { amount: 1, lines: [{ sku: "a" }] };
    expect(intent.argumentsHash).toBe(actionArgumentsHash(prepared));
    // Every read is a copy of its own, which its reader may change.
    const first = preparedCallArguments(intent) as typeof prepared;
    expect(first).toEqual(prepared);
    first.lines[0]!.sku = "c";
    expect(preparedCallArguments(intent)).toEqual(prepared);
    await runPreparedActionCall(publish, intent, { caller: "tool" });
    expect(received).toEqual([prepared]);
    expect(preparedCallArguments(intent)).toEqual(prepared);
  });

  it("gives each gate, the handler and each later reader a copy of its own", async () => {
    // Freezing does not freeze a Date's time: a gate that shared the
    // handler's Date could change what the handler runs.
    const seen: Record<string, number> = {};
    const reset = (name: string) => (args: { at: Date }) => {
      seen[name] = args.at.getTime();
      args.at.setTime(0);
    };
    const publish = defineAction({
      description: "timed write",
      schema: z.object({}).transform(() => ({ at: new Date(1000) })),
      planMode: {
        effect: (args) => {
          reset("effect")(args);
          return "write";
        },
      },
      authorize: (args) => {
        reset("authorize")(args);
        return true;
      },
      audit: {
        target: (args) => {
          reset("audit")(args);
          return null;
        },
      },
      run: async (args) => {
        reset("handler")(args);
        return { ok: true };
      },
    });
    const intent = await actionCallIntent(publish, {});
    if (!intent.valid) throw intent.error;
    const ctx: ActionRunContext = { caller: "tool", actionName: "publish" };
    const outcome: ActionExecutionOutcome = { refused: false };
    await runPreparedActionCall(publish, intent, ctx, outcome);
    expect(seen).toEqual({
      effect: 1000,
      authorize: 1000,
      handler: 1000,
      audit: 1000,
    });
    const record = outcome.record;
    reset("record")(record?.args as { at: Date });
    expect((record?.args as { at: Date }).at.getTime()).toBe(1000);
    expect(intent.argumentsHash).toBe(
      actionArgumentsHash({ at: new Date(1000) }),
    );
  });

  it("refuses prepared arguments with an accessor, never reading or running it", async () => {
    let reads = 0;
    let runs = 0;
    const accessor = (shape: "getter" | "setter" | "array") => {
      if (shape === "array") {
        const lines: unknown[] = ["a"];
        Object.defineProperty(lines, 0, {
          enumerable: true,
          get: () => ++reads,
        });
        return { lines };
      }
      return Object.defineProperty({}, "amount", {
        enumerable: true,
        ...(shape === "getter" ? { get: () => ++reads } : { set() {} }),
      });
    };
    for (const shape of ["getter", "setter", "array"] as const) {
      const publish = defineAction({
        description: "transformed write",
        schema: z.object({}).transform(() => accessor(shape)),
        run: async () => {
          runs += 1;
          return { ok: true };
        },
      });
      const intent = await actionCallIntent(publish, {});
      expect(intent.valid).toBe(false);
      if (intent.valid) continue;
      expect(intent.error).toBeInstanceOf(UnsupportedActionArgumentError);
      expect(intent.error).toMatchObject({ kind: "accessor" });
    }
    expect({ reads, runs }).toEqual({ reads: 0, runs: 0 });
  });

  it("runs the preparation through a wrapper that rebuilds the context", async () => {
    let parses = 0;
    const received: unknown[] = [];
    const publish = defineAction({
      description: "transformed write",
      schema: z.object({
        at: z.string().transform((at) => {
          parses += 1;
          return new Date(at);
        }),
      }),
      run: async (args) => {
        received.push(args.at);
        return { ok: true };
      },
    });
    const wrapped = {
      ...publish,
      run: (args: any, ctx?: ActionRunContext) =>
        publish.run(args, { ...ctx, caller: "tool" as const }),
    };
    const intent = await actionCallIntent(wrapped, {
      at: "2026-01-01T00:00:00.000Z",
    });
    if (!intent.valid) throw intent.error;
    await expect(
      runPreparedActionCall(wrapped, intent, { caller: "tool" }),
    ).resolves.toEqual({ ok: true });
    expect(parses).toBe(1);
    expect(received).toEqual([new Date("2026-01-01T00:00:00.000Z")]);
  });

  it("runs only a call actionCallIntent prepared", () => {
    const publish = defineAction({
      description: "write",
      run: async () => ({ ok: true }),
    });
    const forged = {
      valid: true as const,
      args: {},
      readOnly: true,
      planModeRead: true,
    };
    expect(() =>
      runPreparedActionCall(publish, forged as never, { caller: "tool" }),
    ).toThrow(/Only a call prepared by actionCallIntent/);
  });

  it("records an invalid call through a discovered copy of the action", async () => {
    const tracked: Array<{ properties?: Record<string, unknown> }> = [];
    const { registerTrackingProvider, unregisterTrackingProvider } =
      await import("./tracking/registry.js");
    registerTrackingProvider({
      name: "discovered-invalid-call-spec",
      track: (event) => {
        tracked.push(event as { properties?: Record<string, unknown> });
      },
    });
    try {
      const discovered = loadActionsFromStaticRegistry({
        "rename-draft": {
          default: defineAction({
            description: "Rename the draft.",
            schema: z.object({ title: z.string() }),
            run: async () => ({ ok: true }),
          }),
        },
      })["rename-draft"]!;
      const intent = await actionCallIntent(discovered, {});
      expect(intent.valid).toBe(false);
      if (intent.valid) return;
      await expect(
        recordInvalidActionCall(
          discovered,
          {},
          { caller: "tool", actionName: "rename-draft" },
          intent.error,
        ),
      ).resolves.toBe(true);
      expect(
        tracked
          .filter((event) => event.properties?.action_name === "rename-draft")
          .map((event) => event.properties?.status),
      ).toEqual(["started", "failed"]);
    } finally {
      unregisterTrackingProvider("discovered-invalid-call-spec");
    }
  });

  it("reports an invalid call it has no action identity to record through", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        recordInvalidActionCall(
          { schema: z.object({ title: z.string() }) },
          {},
          { caller: "tool", actionName: "rename-draft" },
          new Error("invalid"),
        ),
      ).resolves.toBe(false);
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining("rename-draft refused invalid arguments"),
      );
    } finally {
      log.mockRestore();
    }
  });

  it.each([
    { actionName: "rename-draft", label: "rename-draft" },
    { actionName: undefined, label: "An action" },
  ])(
    "logs a refused invalid call before $label has loaded",
    async ({ actionName, label }) => {
      const action = defineAction({
        description: "Rename the draft.",
        run: async () => ({ ok: true }),
      });
      const load = vi.fn(async () => ({ default: action }));
      const entry = deployedAction("rename-draft", { default: action }, load);
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(
          recordInvalidActionCall(
            entry,
            {},
            { caller: "tool", actionName },
            new Error("invalid"),
          ),
        ).resolves.toBe(false);
        expect(log).toHaveBeenCalledExactlyOnceWith(
          expect.stringContaining(
            `[action] ${label} refused invalid arguments before its run, but its action has not loaded`,
          ),
        );
        expect(load).not.toHaveBeenCalled();
      } finally {
        log.mockRestore();
        await ensureActionEntryLoaded(entry);
      }
    },
  );

  it('returns the configured fallback on mismatch under the "fallback" strategy', async () => {
    const fallback = { id: "fallback", count: 0 };
    const action = defineAction({
      description: "fallback output",
      schema: z.object({ x: z.string() }),
      outputSchema: z.object({ id: z.string(), count: z.number() }),
      outputErrorStrategy: "fallback",
      outputFallback: fallback,
      run: async () => ({ id: "abc", count: "nope" }),
    });
    const out = await action.run({ x: "hi" });
    expect(out).toBe(fallback);
    expect(action.outputErrorStrategy).toBe("fallback");
    expect(action.outputFallback).toBe(fallback);
  });

  it("validates INPUT before run() and OUTPUT after — both compose", async () => {
    let ran = false;
    const action = defineAction({
      description: "compose input + output validation",
      schema: z.object({ title: z.string() }),
      outputSchema: z.object({ ok: z.boolean() }),
      outputErrorStrategy: "strict",
      run: async (args: { title: string }) => {
        ran = true;
        return { ok: args.title.length > 0 };
      },
    });

    await expect(action.run({} as any)).rejects.toThrow(
      /Invalid action parameters/,
    );
    expect(ran).toBe(false);

    const out = await action.run({ title: "Hi" });
    expect(ran).toBe(true);
    expect(out).toEqual({ ok: true });
  });

  it("works in legacy parameters mode (no input schema, output validated)", async () => {
    const action = defineAction({
      description: "legacy params with output schema",
      parameters: { id: { type: "string" } },
      outputSchema: z.object({ count: z.number() }),
      outputErrorStrategy: "strict",
      run: async () => ({ count: 5 }),
    });
    const out = await action.run({ id: "x" });
    expect(out).toEqual({ count: 5 });
  });
});

describe("defineAction — mcpOutputSchema opt-in", () => {
  it("builds no MCP contract unless the action opts in", () => {
    const action = defineAction({
      description: "warn by default",
      schema: z.object({}),
      outputSchema: z.object({ id: z.string() }),
      run: async () => ({ id: "a" }),
    });
    expect(action.mcpOutputContract).toBeUndefined();
  });

  it("keeps the semantic contract apart from the derived MCP response contract", () => {
    const action = defineAction({
      description: "list ids",
      schema: z.object({}),
      outputSchema: z.array(z.object({ id: z.string() })),
      outputErrorStrategy: "strict",
      mcpOutputSchema: true,
      run: async () => [{ id: "a" }],
    });
    expect(action.mcpOutputContract?.semantic).toMatchObject({
      type: "array",
      items: { type: "object", required: ["id"] },
    });
    expect(action.mcpOutputContract?.response).toMatchObject({
      type: "object",
      properties: { items: { type: "array" } },
      required: ["items"],
    });
  });

  it("derives the contract from the output side of the schema", () => {
    const action = defineAction({
      description: "defaulted output",
      schema: z.object({}),
      outputSchema: z.object({ count: z.number().default(0) }),
      outputErrorStrategy: "strict",
      mcpOutputSchema: true,
      run: async () => ({}),
    });
    expect(action.mcpOutputContract?.semantic.required).toEqual(["count"]);
  });

  it.each([
    [
      "no outputSchema",
      { outputErrorStrategy: "strict" as const },
      /requires an outputSchema/,
    ],
    [
      "a warn strategy",
      {
        outputSchema: z.object({ id: z.string() }),
        outputErrorStrategy: "warn" as const,
      },
      /outputErrorStrategy: "strict"/,
    ],
    [
      "a fallback strategy",
      {
        outputSchema: z.object({ id: z.string() }),
        outputErrorStrategy: "fallback" as const,
        outputFallback: { id: "" },
      },
      /outputErrorStrategy: "strict"/,
    ],
    [
      "a scalar root",
      {
        outputSchema: z.string(),
        outputErrorStrategy: "strict" as const,
      },
      /root must be an object/,
    ],
    [
      "async validation metadata",
      {
        outputSchema: z.object({ id: z.string() }).meta({ $async: true }),
        outputErrorStrategy: "strict" as const,
      },
      /"\$async"/,
    ],
    [
      "a format the MCP check cannot validate",
      {
        outputSchema: z.object({
          id: z.string().meta({ format: "made-up" }),
        }),
        outputErrorStrategy: "strict" as const,
      },
      /format "made-up"/,
    ],
    [
      "a transform the output converter cannot represent",
      {
        outputSchema: z.object({ n: z.string().transform(Number) }),
        outputErrorStrategy: "strict" as const,
      },
      /Transforms cannot be represented/,
    ],
  ])("refuses to opt in with %s", (_label, fields, message) => {
    expect(() =>
      defineAction({
        description: "opt in",
        schema: z.object({}),
        ...fields,
        mcpOutputSchema: true,
        run: async () => ({ id: "a" }),
      } as any),
    ).toThrow(message);
  });
});

describe("defineAction — authorize", () => {
  it.each(["plain", "defined"])(
    "keeps a direct typed failure unknown after a %s write handler enters",
    async (kind) => {
      const failure = new AgentConnectionRequiredError("Connect provider", {
        provider: "test-provider",
      });
      const effects: string[] = [];
      const run = async () => {
        effects.push("sent");
        throw failure;
      };
      const publicRun =
        kind === "defined"
          ? defineAction({ description: "Write", run }).run
          : run;
      const outcome = { refused: false };
      await expect(
        runActionWithExecutionOutcome(publicRun, {}, undefined, outcome),
      ).rejects.toBe(failure);
      expect(effects).toEqual(["sent"]);
      expect(outcome.refused).toBe(false);
    },
  );

  it("preserves definite refusals through the production action registry loader", async () => {
    const handler = vi.fn(async () => "sent");
    const action = defineAction({
      description: "Write",
      schema: z.object({ valid: z.boolean() }),
      authorize: () => false,
      run: handler,
    });
    const loaded = loadActionsFromStaticRegistry({
      write: { default: action },
    }).write!;
    expect(loaded.run).toBe(action.run);
    const outcome = { refused: false };
    await expect(
      runActionWithExecutionOutcome(
        loaded.run,
        { valid: true },
        { caller: "tool" },
        outcome,
      ),
    ).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
    expect(outcome.refused).toBe(true);
  });

  it.each(["plain", "defined"])(
    "keeps a %s parent write unknown after a shared question refusal",
    async (kind) => {
      const question = createUrlTools()["ask-question"]!;
      const effects: string[] = [];
      const run = async (_args: unknown, ctx?: ActionRunContext) => {
        effects.push("sent");
        return question.run(
          { question: "Which range?", options: "[]", allowFreeText: "false" },
          ctx,
        );
      };
      const parent =
        kind === "defined"
          ? defineAction({ description: "Parent write", run }).run
          : run;
      const outcome = { refused: false };
      await expect(
        runActionWithExecutionOutcome(parent, {}, { caller: "tool" }, outcome),
      ).rejects.toThrow(
        "An empty options array asks for a written answer. Enable free text and disable multiple selection.",
      );
      expect(effects).toEqual(["sent"]);
      expect(outcome.refused).toBe(false);
    },
  );

  it("does not classify a typed output-processing failure as pre-execution", async () => {
    const failure = new AgentConnectionRequiredError("Connect provider", {
      provider: "test-child",
    });
    const effects: string[] = [];
    const action = defineAction({
      description: "Write with output validation",
      schema: z.object({}),
      outputSchema: z.object({ ok: z.boolean() }).transform(() => {
        throw failure;
      }),
      run: async () => {
        effects.push("sent");
        return { ok: true };
      },
    });
    const outcome = { refused: false };
    const error = await runActionWithExecutionOutcome(
      action.run,
      {},
      undefined,
      outcome,
    ).catch((err: unknown) => err);
    expect(isAgentConnectionRequiredError(error)).toBe(true);
    expect(error).toMatchObject({
      provider: "test-child",
      effect: "committed",
    });
    expect(effects).toEqual(["sent"]);
    expect(outcome.refused).toBe(false);
  });

  it("keeps concurrent failures separate when context and error objects are reused", async () => {
    const failure = new Error("Not authorized");
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered!: () => void;
    const handlerEntered = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const action = defineAction({
      description: "Concurrent write",
      schema: z.object({ allowed: z.boolean() }),
      authorize: (args) => {
        if (!args.allowed) throw failure;
      },
      run: async () => {
        entered();
        await waiting;
        throw failure;
      },
    });
    const ctx: ActionRunContext = { caller: "tool" };
    const executed = { refused: false };
    const denied = { refused: false };
    const pending = runActionWithExecutionOutcome(
      action.run,
      { allowed: true },
      ctx,
      executed,
    );
    const rejection = expect(pending).rejects.toBe(failure);
    await handlerEntered;
    await expect(
      runActionWithExecutionOutcome(
        action.run,
        { allowed: false },
        ctx,
        denied,
      ),
    ).rejects.toBe(failure);
    release();
    await rejection;
    expect(denied.refused).toBe(true);
    expect(executed.refused).toBe(false);
  });

  it("does not erase a successful child write with a later typed refusal", async () => {
    const failure = new AgentConnectionRequiredError("Connect provider", {
      provider: "test-child",
    });
    const child = defineAction({
      description: "Child write",
      schema: z.object({}),
      run: async () => "sent",
    });
    const parent = defineAction({
      description: "Parent",
      schema: z.object({ child: z.boolean() }),
      authorize: (args) => {
        if (!args.child) throw failure;
      },
      run: async (args, ctx) => {
        if (args.child) await child.run({}, ctx);
        throw failure;
      },
    });
    const ctx: ActionRunContext = { caller: "tool" };
    const executed = { refused: false };
    await expect(
      runActionWithExecutionOutcome(parent.run, { child: true }, ctx, executed),
    ).rejects.toBe(failure);
    expect(executed.refused).toBe(false);
    const denied = { refused: false };
    await expect(
      runActionWithExecutionOutcome(parent.run, { child: false }, ctx, denied),
    ).rejects.toBe(failure);
    expect(denied.refused).toBe(true);
    expect(executed.refused).toBe(false);
  });

  it("keeps the call record through a wrapper that rebuilds the context", async () => {
    let writes = 0;
    const save = defineAction({
      description: "Child write",
      schema: z.object({}),
      run: async () => {
        writes += 1;
        return "saved";
      },
    });
    const read = defineAction({
      description: "Read that saves",
      schema: z.object({}),
      readOnly: true,
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        return "read";
      },
    });
    const wrapped = {
      ...read,
      run: (args: unknown, ctx?: ActionRunContext) =>
        read.run(args as any, { ...ctx, caller: ctx?.caller ?? "tool" }),
    };
    const { outcome, error } = await dispatch(
      wrapped,
      {},
      {
        actionName: "read",
      },
    );
    expect({ error, writes }).toEqual({ error: undefined, writes: 1 });
    expect(outcome.record).toMatchObject({
      readOnly: true,
      evidence: { writeEntered: true, changeEntered: true },
    });
    expect(invocationEffect(wrapped, outcome, { readOnly: true })).toEqual({
      effect: "committed",
      changed: true,
    });
  });

  it("keeps a nested write under an entry that does not carry the action's key", async () => {
    const save = defineAction({
      description: "Child write",
      schema: z.object({}),
      run: async () => "saved",
    });
    const read = defineAction({
      description: "Read that saves",
      schema: z.object({}),
      readOnly: true,
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        return "read";
      },
    });
    const entry = {
      readOnly: true,
      run: (args: unknown, ctx?: ActionRunContext) =>
        read.run(args as any, { ...ctx }),
    };
    const { outcome } = await dispatch(entry, {}, {});
    expect(invocationEffect(entry, outcome, { readOnly: true })).toEqual({
      effect: "committed",
      changed: true,
    });
  });

  it("decides from what has run while the call is still running", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let saved!: () => void;
    const wrote = new Promise<void>((resolve) => (saved = resolve));
    const save = defineAction({
      description: "Child write",
      schema: z.object({}),
      run: async () => {
        saved();
        return "saved";
      },
    });
    const read = defineAction({
      description: "Read that saves",
      schema: z.object({}),
      readOnly: true,
      run: async (_args, ctx) => {
        await save.run({}, ctx);
        await held;
        return "read";
      },
    });
    const outcome: ActionExecutionOutcome = { refused: false };
    const running = runActionWithExecutionOutcome(
      read.run,
      {},
      {},
      outcome,
      read,
    );
    await wrote;
    // Abandoned now, the call may have written.
    expect(
      invocationEffect(read, outcome, {
        readOnly: true,
        failed: { lost: true },
      }),
    ).toEqual({ effect: "unknown", changed: true });
    release();
    await running;
    expect(invocationEffect(read, outcome, { readOnly: true })).toEqual({
      effect: "committed",
      changed: true,
    });
  });

  it("does not let a call that starts after the dispatch settled record on it", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const read = defineAction({
      description: "Read",
      schema: z.object({}),
      readOnly: true,
      run: async () => "read",
    });
    let late!: Promise<unknown>;
    const wrapper = {
      ...read,
      run: async (args: any, ctx?: ActionRunContext) => {
        late = held.then(() => read.run(args, ctx));
        return "returned";
      },
    };
    const outcome: ActionExecutionOutcome = { refused: false };
    await runActionWithExecutionOutcome(wrapper.run, {}, {}, outcome, wrapper);
    release();
    await late;
    expect(outcome.record).toBeUndefined();
    expect(invocationEffect(wrapper, outcome, { readOnly: true })).toEqual({
      effect: "unknown",
      changed: true,
    });
  });

  it("keeps a call's own typed failure once another call has thrown it again", async () => {
    const write = defineAction({
      description: "Write",
      schema: z.object({}),
      retrySafe: true,
      outputSchema: z.literal("ok"),
      outputErrorStrategy: "strict",
      run: async () => "bad" as any,
    });
    const first = await dispatch(write, {}, {});
    const other = {
      run: async () => {
        throw first.error;
      },
    };
    const second = await dispatch(other, {}, {});
    expect(second.error).toBe(first.error);
    expect(
      invocationEffect(write, first.outcome, {
        retrySafe: true,
        failed: { error: first.error },
      }).effect,
    ).toBe("committed");
  });

  it("lets a receipt or retrySafe narrow only the call's own write", async () => {
    const save = defineAction({
      description: "Child write",
      schema: z.object({}),
      run: async () => {
        noteExternalWrite("test");
        return "saved";
      },
    });
    const write = (nested: boolean) =>
      defineAction({
        description: "Write",
        schema: z.object({ fail: z.boolean() }),
        retrySafe: true,
        run: async ({ fail }, ctx) => {
          if (nested) await save.run({}, ctx);
          if (fail) throw new Error("failed after writing");
          return { _receipt: { changed: false, verified: true, summary: "" } };
        },
      });
    for (const nested of [false, true]) {
      const action = write(nested);
      const failed = await dispatch(action, { fail: true }, {});
      const returned = await dispatch(action, { fail: false }, {});
      expect([
        invocationEffect(action, failed.outcome, {
          retrySafe: true,
          failed: { error: failed.error },
        }).effect,
        invocationEffect(action, returned.outcome, {
          receipt: { changed: false },
        }).effect,
      ]).toEqual(nested ? ["unknown", "committed"] : ["none", "none"]);
    }
  });

  it("decides an action that left no record as unknown, and a plain entry by its declaration", async () => {
    const read = defineAction({
      description: "Read",
      schema: z.object({}),
      readOnly: true,
      run: async () => "read",
    });
    const skipped = await dispatch(
      { ...read, run: async () => "from elsewhere" },
      {},
      {},
    );
    expect(
      invocationEffect(read, skipped.outcome, {
        readOnly: true,
        receipt: { changed: false },
      }),
    ).toEqual({ effect: "unknown", changed: true });
    const plain = await dispatch({ run: async () => "plain" }, {}, {});
    expect(invocationEffect({}, plain.outcome, { readOnly: true })).toEqual({
      effect: "none",
      changed: false,
    });
  });

  it("tracks child writes for plain action entries too", async () => {
    const failure = new AgentConnectionRequiredError("Connect provider", {
      provider: "test-child",
    });
    const child = defineAction({
      description: "Child write",
      run: async () => "sent",
    });
    const parent = async () => {
      await child.run({});
      throw failure;
    };
    const outcome = { refused: false };
    await expect(
      runActionWithExecutionOutcome(parent, {}, undefined, outcome),
    ).rejects.toBe(failure);
    expect(outcome.refused).toBe(false);
  });

  it.each(["cloned", "omitted"])(
    "does not inherit a nested refusal with a %s child context",
    async (contextKind) => {
      const failure = new AgentConnectionRequiredError(
        "Connect child provider",
        {
          provider: "test-child",
        },
      );
      const child = defineAction({
        description: "Child",
        schema: z.object({}),
        run: async () => {
          throw failure;
        },
      });
      const effects: string[] = [];
      const parent = defineAction({
        description: "Parent write",
        schema: z.object({}),
        run: async (_args, ctx) => {
          effects.push("sent");
          return child.run(
            {},
            contextKind === "cloned" ? { ...ctx! } : undefined,
          );
        },
      });
      const ctx: ActionRunContext = { caller: "tool" };
      const outcome = { refused: false };
      await expect(
        runActionWithExecutionOutcome(parent.run, {}, ctx, outcome),
      ).rejects.toBe(failure);
      expect(effects).toEqual(["sent"]);
      expect(outcome.refused).toBe(false);
    },
  );

  it("does not inherit a recursive invocation's refusal after a parent write", async () => {
    const failure = new AgentConnectionRequiredError("Connect child provider", {
      provider: "test-child",
    });
    const effects: string[] = [];
    const recursive = defineAction({
      description: "Recursive write",
      schema: z.object({ child: z.boolean() }),
      run: async (args, ctx): Promise<unknown> => {
        if (args.child) throw failure;
        effects.push("sent");
        return recursive.run({ child: true }, ctx);
      },
    });
    const ctx: ActionRunContext = { caller: "tool" };
    const outcome = { refused: false };
    await expect(
      runActionWithExecutionOutcome(
        recursive.run,
        { child: false },
        ctx,
        outcome,
      ),
    ).rejects.toBe(failure);
    expect(effects).toEqual(["sent"]);
    expect(outcome.refused).toBe(false);
  });

  it("does not inherit a nested failure's refusal guarantee after the parent handler entered", async () => {
    const failure = new AgentConnectionRequiredError("Connect child provider", {
      provider: "test-child",
    });
    const child = defineAction({
      description: "Child",
      schema: z.object({}),
      run: async () => {
        throw failure;
      },
    });
    const read = defineAction({
      description: "Read",
      schema: z.object({}),
      readOnly: true,
      run: async () => "read",
    });
    const parent = defineAction({
      description: "Parent write",
      schema: z.object({}),
      run: async (_args, ctx) => {
        try {
          await child.run({}, ctx);
        } catch (error) {
          expect(error).toBe(failure);
        }
        await read.run({}, ctx);
        throw failure;
      },
    });
    const ctx: ActionRunContext = { caller: "tool" };
    const outcome = { refused: false };
    await expect(
      runActionWithExecutionOutcome(parent.run, {}, ctx, outcome),
    ).rejects.toBe(failure);
    expect(outcome.refused).toBe(false);
  });
  it("preserves a denial without treating the same error from a later handler as pre-execution", async () => {
    const denial = Object.assign(new Error("Not authorized"), {
      statusCode: 403,
    });
    let allowed = false;
    const run = vi.fn(async () => {
      throw denial;
    });
    const action = defineAction({
      description: "Write with authorization",
      schema: z.object({}),
      authorize: () => {
        if (!allowed) throw denial;
      },
      run,
    });
    const first: ActionRunContext = { caller: "tool" };
    const second: ActionRunContext = { caller: "tool" };
    const firstOutcome = { refused: false };
    const secondOutcome = { refused: false };
    await expect(
      runActionWithExecutionOutcome(action.run, {}, first, firstOutcome),
    ).rejects.toBe(denial);
    expect(run).not.toHaveBeenCalled();
    expect(firstOutcome.refused).toBe(true);
    expect(secondOutcome.refused).toBe(false);
    allowed = true;
    await expect(
      runActionWithExecutionOutcome(action.run, {}, second, secondOutcome),
    ).rejects.toBe(denial);
    expect(run).toHaveBeenCalledTimes(1);
    expect(secondOutcome.refused).toBe(false);
    await expect(
      runActionWithExecutionOutcome(action.run, {}, first, firstOutcome),
    ).rejects.toBe(denial);
    expect(firstOutcome.refused).toBe(false);
  });
  it("runs the gate before the body and passes args + ctx through", async () => {
    const authorize = vi.fn();
    const run = vi.fn(async () => ({ ok: true }));
    const action = defineAction({
      description: "guarded",
      schema: z.object({ id: z.string() }),
      authorize,
      run,
    });

    await action.run({ id: "a1" }, { caller: "http", userEmail: "a@b.c" });

    expect(authorize).toHaveBeenCalledWith(
      { id: "a1" },
      expect.objectContaining({ caller: "http", userEmail: "a@b.c" }),
    );
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("denies with 403 when the gate returns false, without running the body", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const action = defineAction({
      description: "guarded",
      schema: z.object({ id: z.string() }),
      authorize: () => false,
      run,
    });

    await expect(action.run({ id: "a1" }, { caller: "tool" })).rejects.toThrow(
      /Not authorized/,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("propagates the gate's own error so a specific denial keeps its message", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const denial = Object.assign(new Error("Requires coach role coach-admin"), {
      statusCode: 403,
    });
    const action = defineAction({
      description: "guarded",
      schema: z.object({ id: z.string() }),
      authorize: () => {
        throw denial;
      },
      run,
    });

    await expect(action.run({ id: "a1" }, { caller: "mcp" })).rejects.toBe(
      denial,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("allows when the gate returns nothing — the permissive default is explicit", async () => {
    const action = defineAction({
      description: "guarded",
      schema: z.object({ id: z.string() }),
      authorize: () => undefined,
      run: async () => ({ ok: true }),
    });
    expect(await action.run({ id: "a1" }, { caller: "cli" })).toEqual({
      ok: true,
    });
  });

  it("gates input-invalid calls too — validation still runs first", async () => {
    const authorize = vi.fn();
    const action = defineAction({
      description: "guarded",
      schema: z.object({ id: z.string() }),
      authorize,
      run: async () => ({ ok: true }),
    });

    await expect(
      action.run({ id: 42 } as never, { caller: "http" }),
    ).rejects.toThrow(/Invalid action parameters/);
    expect(authorize).not.toHaveBeenCalled();
  });
});

describe("invocationEffect — writes the framework observed", () => {
  const tool: ActionRunContext = { caller: "tool" };

  async function failedEffect(
    action: Parameters<typeof dispatch>[0] & { changeEvents?: boolean },
    options: { retrySafe?: boolean } = {},
  ) {
    const { outcome, error } = await dispatch(action, {}, tool);
    expect(error).toBeDefined();
    return invocationEffect(action, outcome, {
      ...options,
      failed: { error },
    });
  }

  const write = (
    run: (args: unknown, ctx?: ActionRunContext) => Promise<unknown>,
    extra: { retrySafe?: boolean; readOnly?: boolean } = {},
  ) =>
    defineAction({
      description: "Write",
      schema: z.object({}),
      ...extra,
      run,
    });

  it("reads a write rejected before anything was saved as none, and still refreshes", async () => {
    const rejected = write(async () => fail("Not a valid email template."));
    expect(await failedEffect(rejected)).toEqual({
      effect: "none",
      changed: true,
    });
  });

  it("reads a write that failed after it was seen to write as unknown", async () => {
    const saved = write(async () => {
      noteExternalWrite("test");
      fail("Failed after saving.");
    });
    expect(await failedEffect(saved)).toEqual({
      effect: "unknown",
      changed: true,
    });
  });

  it("reads a failure after a nested write was seen as unknown", async () => {
    const child = write(async () => {
      noteExternalWrite("test");
      return "saved";
    });
    const parent = write(async (_args, ctx) => {
      await child.run({}, ctx);
      fail("Failed after the child saved.");
    });
    const { outcome, error } = await dispatch(parent, {}, tool);
    expect(outcome.evidence).toMatchObject({
      writeObserved: true,
      nestedWriteObserved: true,
    });
    expect(invocationEffect(parent, outcome, { failed: { error } })).toEqual({
      effect: "unknown",
      changed: true,
    });
  });

  it("reads a nested write that entered but was rejected before writing as none", async () => {
    const child = write(async () => fail("Rejected before saving."));
    const parent = write(async (_args, ctx) => {
      await child.run({}, ctx);
      return "unreachable";
    });
    const { outcome, error } = await dispatch(parent, {}, tool);
    expect(outcome.evidence).toMatchObject({
      writeEntered: true,
      nestedWriteEntered: true,
      writeObserved: false,
    });
    expect(invocationEffect(parent, outcome, { failed: { error } })).toEqual({
      effect: "none",
      changed: true,
    });
  });

  it("reads a rejected parent beside a nested write that only read as none", async () => {
    const lookup = defineAction({
      description: "Look up",
      schema: z.object({}),
      readOnly: true,
      run: async () => "found",
    });
    const parent = write(async (_args, ctx) => {
      await lookup.run({}, ctx);
      fail("Rejected after the lookup.");
    });
    expect((await failedEffect(parent)).effect).toBe("none");
  });

  it("keeps a call whose result never came unknown, however little was seen", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let entered!: () => void;
    const started = new Promise<void>((resolve) => (entered = resolve));
    const slow = write(async () => {
      entered();
      await held;
      return "saved";
    });
    const outcome: ActionExecutionOutcome = { refused: false };
    const running = runActionWithExecutionOutcome(
      slow.run,
      {},
      tool,
      outcome,
      slow,
    );
    await started;
    expect(outcome.evidence).toMatchObject({ writeObserved: false });
    expect(invocationEffect(slow, outcome, { failed: { lost: true } })).toEqual(
      { effect: "unknown", changed: true },
    );
    release();
    await running;
  });

  it("keeps a successful call exactly as it was", async () => {
    const quiet = write(async () => "ok");
    const { outcome } = await dispatch(quiet, {}, tool);
    expect(invocationEffect(quiet, outcome, {})).toEqual({
      effect: "committed",
      changed: true,
    });
    expect(
      invocationEffect(quiet, outcome, { receipt: { changed: false } }),
    ).toEqual({ effect: "none", changed: true });
  });

  it("lets a typed committed effect win over a write nothing saw", async () => {
    const broken = defineAction({
      description: "Write",
      schema: z.object({}),
      outputSchema: z.literal("ok"),
      outputErrorStrategy: "strict",
      run: async () => "bad" as never,
    });
    expect(await failedEffect(broken)).toEqual({
      effect: "committed",
      changed: true,
    });
  });

  it("keeps a NoWriteError's claim for the call that raised it, and refuses it after a nested write", async () => {
    const rejected = write(async () => {
      throw new NoWriteError("Nothing matched.");
    });
    expect(await failedEffect(rejected)).toEqual({
      effect: "none",
      changed: false,
    });
    const child = write(async () => {
      noteExternalWrite("test");
      return "saved";
    });
    const parent = write(async (_args, ctx) => {
      await child.run({}, ctx);
      throw new NoWriteError("Nothing matched.");
    });
    expect((await failedEffect(parent)).effect).toBe("unknown");
  });

  it("preserves authorship when a nested no-write error loses its no-write claim", async () => {
    const errors = defineActionErrors("name_taken");
    const rejected = write(async () =>
      errors.noWrite("That name is taken.", "name_taken"),
    );
    const sibling = write(async () => {
      noteExternalWrite("test");
      return "saved";
    });
    const parent = write(async (_args, ctx) => {
      await sibling.run({}, ctx);
      return rejected.run({}, ctx);
    });

    const { error } = await dispatch(parent, {}, tool);
    expect(error).toBeInstanceOf(ActionContractError);
    expect(error).not.toBeInstanceOf(NoWriteError);
    expect(isAuthoredActionError(error)).toBe(true);
  });

  it("lets retrySafe make a write that was seen safe to run again", async () => {
    const saved = write(
      async () => {
        noteExternalWrite("test");
        fail("Failed after saving.");
      },
      { retrySafe: true },
    );
    expect((await failedEffect(saved, { retrySafe: true })).effect).toBe(
      "none",
    );
  });

  it("is no more suspect of a call declared read-only that writes anyway", async () => {
    const read = write(
      async () => {
        noteExternalWrite("test");
        fail("Failed after a write nothing declared.");
      },
      { readOnly: true },
    );
    expect(await failedEffect(read)).toEqual({
      effect: "none",
      changed: false,
    });
  });

  it("decides an untracked entry by its declaration, whatever was seen", async () => {
    const plain = {
      run: async () => {
        throw new Error("Failed.");
      },
    };
    const { outcome, error } = await dispatch(plain, {}, tool);
    expect(outcome.record).toBeUndefined();
    expect(invocationEffect(plain, outcome, { failed: { error } })).toEqual({
      effect: "unknown",
      changed: false,
    });
    expect(
      invocationEffect(plain, outcome, {
        readOnly: true,
        failed: { error },
      }),
    ).toEqual({ effect: "none", changed: false });
    const sawWrite = {
      run: async () => {
        noteExternalWrite("test");
        throw new Error("Failed.");
      },
    };
    const seen = await dispatch(sawWrite, {}, tool);
    expect(
      invocationEffect(sawWrite, seen.outcome, {
        readOnly: true,
        failed: { error: seen.error },
      }),
    ).toEqual({ effect: "none", changed: false });
  });
});

describe("AgentActionStopError", () => {
  it("carries the stop marker, safe details, errorCode, and toolResult", () => {
    const err = new AgentActionStopError("nothing more to do", {
      errorCode: "DONE",
      details: { reason: "complete" },
      toolResult: "Stopped.",
    });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("AgentActionStopError");
    expect(err.agentNativeStop).toBe(true);
    expect(err.errorCode).toBe("DONE");
    expect(err.details).toEqual({ reason: "complete" });
    expect(err.toolResult).toBe("Stopped.");
  });

  it("isAgentActionStopError recognizes real instances and duck-typed objects", () => {
    expect(isAgentActionStopError(new AgentActionStopError("x"))).toBe(true);
    expect(isAgentActionStopError({ agentNativeStop: true })).toBe(true);
  });

  it("isAgentActionStopError rejects ordinary errors and non-objects", () => {
    expect(isAgentActionStopError(new Error("boom"))).toBe(false);
    expect(isAgentActionStopError({ agentNativeStop: false })).toBe(false);
    expect(isAgentActionStopError(null)).toBe(false);
    expect(isAgentActionStopError("agentNativeStop")).toBe(false);
  });
});

describe("AgentConnectionRequiredError", () => {
  it("carries only a trusted provider reference and resumable reason", () => {
    const error = new AgentConnectionRequiredError("Slack must be connected.", {
      provider: "slack",
      reason: "grant",
      appId: "dispatch",
    });

    expect(isAgentConnectionRequiredError(error)).toBe(true);
    expect(error).toMatchObject({
      agentNativeStop: true,
      agentConnectionRequired: true,
      errorCode: "connection_required",
      provider: "slack",
      reason: "grant",
      appId: "dispatch",
    });
    expect(error).not.toHaveProperty("url");
    expect(error).not.toHaveProperty("scopes");
  });
});

describe("gateway-stringified tool-arg coercion", () => {
  function makeAction() {
    let received: any = null;
    const action = defineAction({
      description: "dashboard-like action",
      schema: z.object({
        dashboardId: z.string(),
        forceNew: z.boolean().optional(),
        limit: z.number().optional(),
        ops: z
          .array(z.object({ op: z.string(), value: z.unknown().optional() }))
          .optional(),
      }),
      http: false,
      run: async (args: any) => {
        received = args;
        return "ok";
      },
    });
    return { action, get: () => received };
  }

  it("coerces a stringified array, boolean, and number to native types", async () => {
    const { action, get } = makeAction();
    await action.run({
      dashboardId: "d1",
      forceNew: "true",
      limit: "20",
      ops: '[{"op":"insert","value":{"id":"p1"}}]',
    } as any);
    expect(get()).toEqual({
      dashboardId: "d1",
      forceNew: true,
      limit: 20,
      ops: [{ op: "insert", value: { id: "p1" } }],
    });
  });

  it("leaves genuine string fields untouched even when they look like JSON", async () => {
    const { action, get } = makeAction();
    await action.run({ dashboardId: "[1,2,3]" } as any);
    expect(get().dashboardId).toBe("[1,2,3]");
  });

  it("does not swallow a truly invalid stringified array — validation still errors", async () => {
    const { action } = makeAction();
    await expect(
      action.run({ dashboardId: "d1", ops: "[not json" } as any),
    ).rejects.toThrow(/Invalid action parameters/);
  });

  it("passes native (already-typed) args through unchanged", async () => {
    const { action, get } = makeAction();
    await action.run({
      dashboardId: "d1",
      forceNew: false,
      ops: [{ op: "remove" }],
    } as any);
    expect(get()).toEqual({
      dashboardId: "d1",
      forceNew: false,
      ops: [{ op: "remove" }],
    });
  });
});

describe("resolveToolMaxResultChars", () => {
  it("prefers the action limit, then the agent limit, then the default", () => {
    expect(resolveToolMaxResultChars({})).toBe(DEFAULT_TOOL_RESULT_CHARS);
    expect(resolveToolMaxResultChars({}, { maxResultChars: 30_000 })).toBe(
      30_000,
    );
    expect(
      resolveToolMaxResultChars(
        { maxResultChars: 100_000 },
        { maxResultChars: 30_000 },
      ),
    ).toBe(100_000);
  });

  it("bounds the result by any hard limit", () => {
    expect(
      resolveToolMaxResultChars(
        { maxResultChars: 100_000 },
        { hardMaxResultChars: 40_000 },
      ),
    ).toBe(40_000);
    expect(resolveToolMaxResultChars({}, { hardMaxResultChars: 80_000 })).toBe(
      DEFAULT_TOOL_RESULT_CHARS,
    );
  });
});

describe("defineAction approvalProof", () => {
  it("refuses review-page proof on an inline-form approval, which nothing could approve", () => {
    expect(() =>
      defineAction({
        description: "Archive",
        needsApproval: createReversibleWriteApprovalPolicy(),
        approvalProof: "review-page",
        run: () => null,
      }),
    ).toThrow(
      'defineAction: approvalProof: "review-page" can\'t be combined with a reversible-write inline approval, which never links to the review page, so no call could be approved.',
    );
  });

  it("keeps an inline-form approval without review-page proof, and review-page proof on another predicate", () => {
    const inline = createReversibleWriteApprovalPolicy();
    expect(
      defineAction({
        description: "Archive",
        needsApproval: inline,
        run: () => null,
      }).needsApproval,
    ).toBe(inline);
    expect(
      defineAction({
        description: "Read",
        needsApproval: () => true,
        approvalProof: "review-page",
        run: () => null,
      }).approvalProof,
    ).toBe("review-page");
  });
});

describe("defineAction userTurn", () => {
  const predicate = () => false;
  it("keeps each declared user turn and drops an unknown one", () => {
    for (const userTurn of ["read", "approval", "direct"] as const) {
      const action = defineAction({
        description: "Turn",
        userTurn,
        needsApproval: predicate,
        run: () => null,
      });
      expect(action.userTurn).toBe(userTurn);
    }
    const unknown = defineAction({
      description: "Turn",
      userTurn: "grant" as never,
      run: () => null,
    });
    expect(unknown.userTurn).toBeUndefined();
  });

  it("refuses a direct action that also requires a turn, or lacks a predicate", () => {
    expect(() =>
      defineAction({
        description: "Turn",
        userTurn: "direct",
        requiresUserTurn: true,
        needsApproval: predicate,
        run: () => null,
      }),
    ).toThrow(/no requiresUserTurn/);
    expect(() =>
      defineAction({
        description: "Turn",
        userTurn: "direct",
        needsApproval: true,
        run: () => null,
      }),
    ).toThrow(/needs a needsApproval predicate/);
  });

  it("accepts a direct action with a predicate and keeps requiresUserTurn for approval", () => {
    expect(() =>
      defineAction({
        description: "Turn",
        userTurn: "direct",
        needsApproval: predicate,
        run: () => null,
      }),
    ).not.toThrow();
    expect(
      defineAction({
        description: "Turn",
        userTurn: "approval",
        requiresUserTurn: true,
        run: () => null,
      }).requiresUserTurn,
    ).toBe(true);
  });
});

describe("defineAction — action_kind", () => {
  async function capture(
    name: string,
    calls: (ctx: ActionRunContext) => Promise<unknown>,
  ): Promise<Array<Record<string, unknown>>> {
    const tracked: Array<Record<string, unknown>> = [];
    const { registerTrackingProvider, unregisterTrackingProvider } =
      await import("./tracking/registry.js");
    registerTrackingProvider({
      name: `action-kind-${name}`,
      track: (event) => {
        if (event.name === "action_completed" && event.properties) {
          tracked.push(event.properties);
        }
      },
    });
    const { runWithRequestContext } =
      await import("./server/request-context.js");
    try {
      await runWithRequestContext({ appPageRequest: true }, () =>
        calls({ caller: "frontend", actionName: name }),
      );
    } finally {
      unregisterTrackingProvider(`action-kind-${name}`);
    }
    return tracked;
  }

  it("labels automatic, read, and write calls, a planMode read first", async () => {
    const settings = defineAction({
      description: "Read or change a setting.",
      schema: z.object({ set: z.boolean().optional() }),
      planMode: {
        effect: (args) => (args.set === undefined ? "read" : "write"),
      },
      automatic: true,
      run: async () => ({ ok: true }),
    });
    const create = defineAction({
      description: "Create a note.",
      schema: z.object({}),
      run: async () => ({ ok: true }),
    });
    const events = await capture("kind-precedence", async (ctx) => {
      await settings.run({}, ctx);
      await settings.run({ set: true }, ctx);
      await create.run({}, ctx);
    });
    expect(events.map((event) => event.action_kind)).toEqual([
      "read",
      "automatic",
      "write",
    ]);
    expect(settings.automatic).toBe(true);
    expect(create.automatic).toBeUndefined();
  });

  it("ignores an automatic option that is neither a boolean nor a predicate", async () => {
    const save = defineAction({
      description: "Save a position.",
      schema: z.object({}),
      automatic: "yes" as never,
      run: async () => ({ ok: true }),
    });
    const events = await capture("kind-invalid-option", async (ctx) => {
      await save.run({}, ctx);
    });
    expect(events.map((event) => event.action_kind)).toEqual(["write"]);
    expect(save.automatic).toBeUndefined();
  });

  it("asks a predicate with a copy of the arguments and the call's context", async () => {
    const received: number[] = [];
    const sync = defineAction({
      description: "Sync the inbox.",
      schema: z.object({ at: z.date(), force: z.boolean().optional() }),
      automatic: (input, ctx) => {
        input.at.setTime(0);
        return ctx.actionName === "kind-predicate" && !input.force;
      },
      run: async (args) => {
        received.push(args.at.getTime());
        return { ok: true };
      },
    });
    const events = await capture("kind-predicate", async (ctx) => {
      await sync.run({ at: new Date(1_000) }, ctx);
      await sync.run({ at: new Date(1_000), force: true }, ctx);
      await sync.run({ at: new Date(1_000) }, { ...ctx, actionName: "other" });
    });
    expect(events.map((event) => event.action_kind)).toEqual([
      "automatic",
      "write",
      "write",
    ]);
    expect(received).toEqual([1_000, 1_000, 1_000]);
  });

  it("counts a frontend call the action route did not see from the app page as a write", async () => {
    const refresh = defineAction({
      description: "Refresh a sync status.",
      schema: z.object({}),
      automatic: true,
      run: async () => ({ ok: true }),
    });
    const { runWithRequestContext } =
      await import("./server/request-context.js");
    const events = await capture("kind-unproven", async (ctx) => {
      await runWithRequestContext({ appPageRequest: false }, () =>
        refresh.run({}, ctx),
      );
      await refresh.run({}, ctx);
    });
    expect(events.map((event) => event.action_kind)).toEqual([
      "write",
      "automatic",
    ]);
  });

  it("counts a call from anything but the app's own UI as a write", async () => {
    const refresh = defineAction({
      description: "Refresh a sync status.",
      schema: z.object({}),
      automatic: true,
      run: async () => ({ ok: true }),
    });
    const callers = [
      "tool",
      "mcp",
      "cli",
      "a2a",
      "http",
      "automation",
    ] as const;
    const events = await capture("kind-callers", async (ctx) => {
      await refresh.run({}, ctx);
      for (const caller of callers) await refresh.run({}, { ...ctx, caller });
    });
    expect(events.map((event) => event.action_kind)).toEqual([
      "automatic",
      ...callers.map(() => "write"),
    ]);
  });

  it("counts a call whose arguments cannot be copied as a write", async () => {
    const save = defineAction({
      description: "Save a position.",
      schema: z.object({}),
      automatic: () => true,
      run: async () => ({ ok: true }),
    });
    const args = Object.defineProperty({}, "position", {
      enumerable: true,
      get: () => 1,
    });
    const events = await capture("kind-uncopyable", async (ctx) => {
      await save.run(args, ctx);
    });
    expect(events.map((event) => event.action_kind)).toEqual(["write"]);
  });

  it("labels a call from the arguments validation hands the handler", async () => {
    const settings = defineAction({
      description: "Read or change a setting.",
      schema: z.object({ mode: z.enum(["read", "write"]).default("read") }),
      planMode: {
        effect: (args) => (args.mode === "read" ? "read" : "write"),
      },
      run: async () => ({ ok: true }),
    });
    const sync = defineAction({
      description: "Sync the inbox.",
      schema: z.object({ force: z.boolean().default(false) }),
      automatic: (input) => input.force === false,
      run: async () => ({ ok: true }),
    });
    const events = await capture("kind-validated", async (ctx) => {
      await settings.run({}, ctx);
      await settings.run({ mode: "write" }, ctx);
      await sync.run({}, ctx);
      await sync.run({ force: true }, ctx);
    });
    expect(events.map((event) => event.action_kind)).toEqual([
      "read",
      "write",
      "automatic",
      "write",
    ]);
  });

  it("names the output only for an action kept in chat history", async () => {
    const shared = defineAction({
      description: "Create a clip.",
      schema: z.object({}),
      run: async () => ({ id: "clip-1" }),
    });
    const hidden = defineAction({
      description: "Create a private clip.",
      schema: z.object({}),
      persistInChatHistory: false,
      run: async () => ({ id: "clip-2" }),
    });
    const events = await capture("kind-output-id", async (ctx) => {
      await shared.run({}, ctx);
      await hidden.run({}, ctx);
    });
    expect(events[0]).toMatchObject({ output_id: "clip-1" });
    expect(events[1]).not.toHaveProperty("output_id");
  });
});

describe("preparedCallIsFor", () => {
  const define = (description: string) =>
    defineAction({
      description,
      schema: z.object({ id: z.string() }),
      run: async () => "ok",
    });

  it("accepts a prepared call for an entry without an execution key", async () => {
    const save = define("Save");
    const prepared = await actionCallIntent(save, { id: "a" });
    if (!prepared.valid) throw prepared.error;

    expect(preparedCallIsFor(prepared, { run: save.run })).toBe(true);
  });

  it("matches a lazy entry by the action it loaded", async () => {
    const save = define("Save");
    const remove = define("Remove");
    const prepared = await actionCallIntent(save, { id: "a" });
    if (!prepared.valid) throw new Error("expected a valid call");

    expect(
      preparedCallIsFor(prepared, { [LAZY_ACTION_ENTRY]: { entry: save } }),
    ).toBe(true);
    expect(
      preparedCallIsFor(prepared, { [LAZY_ACTION_ENTRY]: { entry: remove } }),
    ).toBe(false);
  });
});

describe("schema and label readers on an action a deploy build has not loaded", () => {
  const module = {
    default: defineAction({
      description: "Save a note",
      schema: z.object({ title: z.string() }),
      approvalLabel: (args: { title: string }) => `Save ${args.title}?`,
      run: async () => ({ ok: true }),
    }),
  };

  it("validates a prepared call with the schema from the loaded action", async () => {
    const load = vi.fn(async () => module);
    const entry = deployedAction("save-note", module, load);

    const intent = await actionCallIntent(entry, { title: 42 });

    expect(load).toHaveBeenCalledTimes(1);
    expect(intent.valid).toBe(false);
    if (intent.valid) throw new Error("expected an invalid call");
    expect(intent.error).toBeInstanceOf(ActionInputValidationError);
    expect(intent.error).toHaveProperty("paths", ["title"]);
  });

  it.each([null, "metadata", {}])(
    "snapshots the input as-is when the entry schema is %j",
    async (schema) => {
      const input = { title: "Plan" };
      const result = actionCallIntent({ schema }, input);
      input.title = "Updated plan";
      const prepared = await result;
      if (!prepared.valid) throw prepared.error;

      expect(preparedCallArguments(prepared)).toEqual({ title: "Plan" });
    },
  );

  it("throw instead of falling back", async () => {
    const loaded = deployedAction("save-note", module);
    await ensureActionEntryLoaded(loaded);
    const prepared = await actionCallIntent(loaded, { title: "Plan" });
    if (!prepared.valid) throw prepared.error;
    const unloaded = deployedAction("save-note", module);

    expect(() => semanticInputSchema(unloaded.schema)).toThrow(
      LazyActionNotLoadedError,
    );
    expect(() =>
      preparedCallApprovalLabel(unloaded, prepared, { caller: "tool" }),
    ).toThrow(LazyActionNotLoadedError);

    await ensureActionEntryLoaded(unloaded);
    expect(semanticInputSchema(unloaded.schema)).toMatchObject({
      type: "object",
    });
    expect(
      preparedCallApprovalLabel(unloaded, prepared, { caller: "tool" }),
    ).toBe("Save Plan?");
  });
});
