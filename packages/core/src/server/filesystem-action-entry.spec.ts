import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { actionCallIsRetrySafe } from "../action-call-classification.js";
import { actionExecutionKey, LAZY_ACTION_ENTRY } from "../action-frame.js";
import {
  ACTION_EXECUTION_KEY,
  actionCallIntent,
  defineAction,
  isActionDefinitionError,
  preparedCallArguments,
} from "../action.js";
import { loadActionsFromStaticRegistry } from "./action-discovery.js";
import {
  actionDefinition,
  carryExecutionKey,
  filesystemActionEntry,
  importDevActionEntry,
} from "./filesystem-action-entry.js";

const keyOf = (entry: object) =>
  (entry as Record<symbol, unknown>)[ACTION_EXECUTION_KEY];

describe("filesystemActionEntry", () => {
  it("keeps each declared user turn and the required-turn flag, and drops anything else", () => {
    const gate = () => false;
    for (const userTurn of ["read", "approval", "direct"] as const) {
      const entry = filesystemActionEntry({
        description: "Turn",
        userTurn,
        needsApproval: gate,
        run: async () => null,
      } as never);
      expect(entry.userTurn).toBe(userTurn);
      expect(entry.requiresUserTurn).toBeUndefined();
    }
    const unknown = filesystemActionEntry({
      description: "Turn",
      userTurn: "grant",
      run: async () => null,
    } as never);
    expect(unknown.userTurn).toBeUndefined();
    const required = filesystemActionEntry({
      description: "Turn",
      userTurn: "approval",
      requiresUserTurn: true,
      run: async () => null,
    } as never);
    expect(required.requiresUserTurn).toBe(true);
  });

  it("keeps the execution key, retry safety and zoneless-time zone of a defineAction module", () => {
    const action = defineAction({
      description: "Replace the dashboard config",
      schema: z.object({ id: z.string() }),
      retrySafe: true,
      zonelessTimes: "calendar",
      run: async () => ({ ok: true }),
    });
    expect(keyOf(action)).toBeDefined();

    const entry = filesystemActionEntry(action);

    expect(keyOf(entry)).toBe(keyOf(action));
    expect(entry.retrySafe).toBe(true);
    expect(entry.zonelessTimes).toBe("calendar");
    expect(entry.run).toBe(action.run);
    // A registry rebuild spreads entries; the key has to survive the copy.
    expect(keyOf({ ...entry })).toBe(keyOf(action));
  });

  it("keeps an action's word that its empty lists erase nothing", () => {
    const action = defineAction({
      description: "Generate a design",
      schema: z.object({ devices: z.array(z.string()).optional() }),
      emptyListsEraseNothing: true,
      run: async () => ({ ok: true }),
    });

    expect(filesystemActionEntry(action).emptyListsEraseNothing).toBe(true);
    expect(
      loadActionsFromStaticRegistry({ generate: { default: action } }).generate
        ?.emptyListsEraseNothing,
    ).toBe(true);
  });

  it("keeps safe empty-field metadata in filesystem and static registries", () => {
    const action = defineAction({
      description: "Create an event",
      schema: z.object({ attendees: z.array(z.string()).optional() }),
      nullPaddingSafeEmptyFields: ["attendees"],
      run: async () => ({ ok: true }),
    });

    expect(filesystemActionEntry(action).nullPaddingSafeEmptyFields).toEqual([
      "attendees",
    ]);
    expect(
      loadActionsFromStaticRegistry({ create: { default: action } }).create
        .nullPaddingSafeEmptyFields,
    ).toEqual(["attendees"]);
  });

  it("keeps the schema and gates a built registry keeps", () => {
    const action = defineAction({
      description: "Send a message",
      schema: z.object({ to: z.string(), body: z.string() }),
      needsApproval: true,
      requiresAuth: true,
      capabilityScopes: ["messages:send"],
      timeoutMs: 5_000,
      run: async () => ({ ok: true }),
    });

    const entry = filesystemActionEntry(action);
    const {
      mcpAnnotations: _annotations,
      mcpAnnotationDefaults: _defaults,
      ...built
    } = loadActionsFromStaticRegistry({ send: { default: action } }).send!;

    expect(entry).toMatchObject(built);
    expect(entry.schema).toBe(action.schema);
    expect(entry.needsApproval).toBe(true);
    expect(entry.requiresAuth).toBe(true);
    expect(entry.capabilityScopes).toEqual(["messages:send"]);
  });

  it("keeps a script write and its contract in the dev scan and a built registry", () => {
    const contract = {
      rowBound: (args: { ids: string[] }) => args.ids.length,
      receiptLocator: (args: { ids: string[] }) => ({
        scope: "rows",
        idempotencyKey: args.ids.join(","),
        payloadDigest: "digest",
      }),
      reconcile: async () => ({ status: "absent" as const }),
      fence: async () => ({ status: "fenced" as const }),
      destructive: false,
    };
    const action = defineAction({
      description: "Rank rows",
      schema: z.object({ ids: z.array(z.string()) }),
      mcpScript: "write",
      mcpScriptWrite: contract,
      run: async () => ({ ok: true }),
    });

    for (const entry of [
      filesystemActionEntry(action),
      loadActionsFromStaticRegistry({ rank: { default: action } }).rank,
    ]) {
      expect(entry.mcpScript).toBe("write");
      expect(entry.mcpScriptWrite?.rowBound({ ids: ["a", "b"] })).toBe(2);
      expect(entry.mcpScriptWrite?.destructive).toBe(false);
    }
    const { mcpScriptWrite: _contract, ...withoutContract } = action;
    expect(
      filesystemActionEntry(withoutContract as never).mcpScript,
    ).toBeUndefined();
  });

  it("keeps the approval card's question in the dev scan and a built registry", () => {
    const action = defineAction({
      description: "Send a message",
      schema: z.object({ to: z.string() }),
      needsApproval: true,
      approvalLabel: (args) => `Send this to ${args.to}?`,
      run: async () => ({ ok: true }),
    });

    expect(filesystemActionEntry(action).approvalLabel).toBe(
      action.approvalLabel,
    );
    expect(
      loadActionsFromStaticRegistry({ send: { default: action } }).send!
        .approvalLabel,
    ).toBe(action.approvalLabel);
  });

  it("keeps an MCP-only approval, its notice and its proof in the dev scan and a built registry", () => {
    const action = defineAction({
      description: "Read the warehouse",
      schema: z.object({ big: z.boolean() }),
      readOnly: true,
      mcpNeedsApproval: (args) => args.big,
      approvalNotice: () => "Allow up to $5.00 of BigQuery today?",
      approvalProof: "review-page",
      run: async () => ({ rows: 1 }),
    });
    const registry = loadActionsFromStaticRegistry({
      read: { default: action },
    });
    expect(Object.keys(registry)).toEqual(["read"]);

    for (const entry of [
      filesystemActionEntry(action),
      ...Object.values(registry),
    ]) {
      expect(entry.mcpNeedsApproval).toBe(action.mcpNeedsApproval);
      expect(entry.approvalNotice).toBe(action.approvalNotice);
      expect(entry.approvalProof).toBe("review-page");
      expect(entry.needsApproval).toBeUndefined();
    }
  });

  it("drops an MCP-only approval, notice or proof of the wrong shape from a module that skipped defineAction", () => {
    const entry = filesystemActionEntry({
      description: "Read the warehouse",
      mcpNeedsApproval: true,
      approvalNotice: "Allow up to $5.00 of BigQuery today?",
      approvalProof: "client",
      run: async () => null,
    } as never);

    expect(entry.mcpNeedsApproval).toBeUndefined();
    expect(entry.approvalNotice).toBeUndefined();
    expect(entry.approvalProof).toBeUndefined();
  });

  it("refuses an approval proof it doesn't know, or a predicate that isn't a function", () => {
    const base = {
      description: "Read the warehouse",
      schema: z.object({}),
      run: async () => ({}),
    };
    expect(() =>
      defineAction({ ...base, approvalProof: "client" as "review-page" }),
    ).toThrow(/approvalProof is "review-page" or left out/);
    expect(() =>
      defineAction({
        ...base,
        mcpNeedsApproval: true as unknown as () => boolean,
      }),
    ).toThrow("defineAction: mcpNeedsApproval must be a function.");
  });

  it("keeps the browser-persistence opt-out in the dev scan and a built registry", () => {
    const action = defineAction({
      description: "Reveal an API key",
      schema: z.object({ id: z.string() }),
      http: { method: "GET" },
      persistInBrowser: false,
      run: async () => ({ key: "secret" }),
    });

    expect(filesystemActionEntry(action).persistInBrowser).toBe(false);
    expect(
      loadActionsFromStaticRegistry({ reveal: { default: action } }).reveal!
        .persistInBrowser,
    ).toBe(false);
  });

  it("classifies a retrySafe predicate with schema defaults applied", async () => {
    const action = defineAction({
      description: "Append or replace a row",
      schema: z.object({
        id: z.string(),
        mode: z.enum(["append", "replace"]).default("append"),
      }),
      retrySafe: (input) => input.mode !== "append",
      run: async () => ({ ok: true }),
    });
    const entry = filesystemActionEntry(action);

    const intent = await actionCallIntent(entry, { id: "row-1" });
    if (!intent.valid) throw intent.error;

    // The handler appends by default, so the call is not safe to retry.
    expect(preparedCallArguments(intent)).toEqual({
      id: "row-1",
      mode: "append",
    });
    expect(actionCallIsRetrySafe(entry, preparedCallArguments(intent))).toBe(
      false,
    );
  });

  it("preserves read-only metadata and defaults unknown writes to destructive", () => {
    const run = async () => ({});
    const entry = filesystemActionEntry({
      tool: { description: "Plain", parameters: { type: "object" } },
      run,
      readOnly: true,
    });

    expect(entry.run).toBe(run);
    expect(keyOf(entry)).toBeUndefined();
    expect(entry.readOnly).toBe(true);
    expect(entry.mcpAnnotations).toBeUndefined();
    expect(entry.mcpAnnotationDefaults).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: true,
    });
  });

  it("keeps plan-mode effects, so a read-only action that can write defaults to a write", () => {
    const planMode = {
      effect: (args: { method?: string }) =>
        args.method === "POST" ? ("write" as const) : ("read" as const),
    };
    const entry = filesystemActionEntry({
      tool: { description: "Fetch or send", parameters: { type: "object" } },
      run: async () => ({}),
      readOnly: true,
      planMode,
    });

    expect(entry.planMode).toBe(planMode);
    expect(entry.mcpAnnotationDefaults).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
  });

  it("preserves explicit MCP annotations from the action module", () => {
    const mcpAnnotations = {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: true,
    };
    const entry = filesystemActionEntry({
      tool: { description: "Explicit", parameters: { type: "object" } },
      run: async () => ({}),
      readOnly: false,
      mcpAnnotations,
    });

    expect(entry.readOnly).toBe(false);
    expect(entry.mcpAnnotations).toBe(mcpAnnotations);
    expect(entry.mcpAnnotationDefaults).toBeUndefined();
  });

  it("keeps each MCP decision from the action module and drops anything else", () => {
    const decided = (mcpTool: unknown) =>
      filesystemActionEntry({
        tool: { description: "Decided", parameters: { type: "object" } },
        run: async () => ({}),
        mcpTool,
      }).mcpTool;

    expect(decided(true)).toBe(true);
    expect(decided(false)).toBe(false);
    expect(decided("search")).toBe("search");
    expect(decided("yes")).toBeUndefined();
    expect(decided(undefined)).toBeUndefined();
  });

  it("drops malformed MCP annotations and uses the conservative defaults", () => {
    const entry = filesystemActionEntry({
      tool: { description: "Malformed", parameters: { type: "object" } },
      run: async () => ({}),
      readOnly: true,
      mcpAnnotations: { readOnlyHint: "yes" },
    });

    expect(entry.mcpAnnotations).toBeUndefined();
    expect(entry.mcpAnnotationDefaults).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: true,
    });
  });

  it("defaults an unannotated filesystem write to destructive without declaring it", () => {
    const entry = filesystemActionEntry({
      tool: { description: "Write", parameters: { type: "object" } },
      run: async () => ({}),
      readOnly: false,
    });

    expect(entry.mcpAnnotations).toBeUndefined();
    expect(entry.mcpAnnotationDefaults).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
  });

  it("treats a module that does not say it is read-only as a write", () => {
    const entry = filesystemActionEntry({
      tool: { description: "Unknown", parameters: { type: "object" } },
      run: async () => ({}),
    });

    expect(entry.readOnly).toBeUndefined();
    expect(entry.mcpAnnotations).toBeUndefined();
    expect(entry.mcpAnnotationDefaults).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    });
  });
});

describe("actionDefinition", () => {
  const tool = { description: "Send", parameters: { type: "object" } };
  const run = async () => ({});

  it("takes named tool and run before a default action, as the built registry does", () => {
    const mod = {
      tool,
      run,
      needsApproval: true,
      default: { tool, run, needsApproval: false },
    };

    expect(actionDefinition(mod)).toBe(mod);
    expect(filesystemActionEntry(mod).needsApproval).toBe(true);
    expect(
      loadActionsFromStaticRegistry({ send: mod }).send!.needsApproval,
    ).toBe(true);
  });

  it("keeps the signed-in-browser requirement through the registry", () => {
    const action = { tool, run, requiresSignedInBrowser: true };
    expect(filesystemActionEntry(action).requiresSignedInBrowser).toBe(true);
    expect(
      loadActionsFromStaticRegistry({ rotate: { default: action } }).rotate!
        .requiresSignedInBrowser,
    ).toBe(true);
    expect(
      filesystemActionEntry({ tool, run }).requiresSignedInBrowser,
    ).toBeUndefined();
    expect(
      filesystemActionEntry({ tool, run, opensAnotherAppEmbed: true })
        .opensAnotherAppEmbed,
    ).toBe(true);
  });

  it("takes a default action when the module names none", () => {
    const action = { tool, run };
    expect(actionDefinition({ default: action })).toBe(action);
  });

  it("finds no action in a CLI script", () => {
    expect(actionDefinition({ default: async () => {} })).toBeUndefined();
    expect(actionDefinition({ tool })).toBeUndefined();
  });
});

describe("importDevActionEntry", () => {
  const write = (dir: string, file: string, source: string) => {
    const filePath = path.join(dir, file);
    fs.writeFileSync(filePath, source);
    return filePath;
  };

  it("loads a real action, and leaves CLI scripts to the shell wrapper", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-entry-"));
    try {
      const good = write(
        dir,
        "good.ts",
        `export default { tool: { description: "Rules", parameters: { type: "object" } }, searchHints: ["inbox rule"], run: async () => "ok" };
`,
      );
      const cli = write(dir, "cli.ts", 'throw new Error("runs at import");\n');
      const plain = write(dir, "plain.ts", "export const value = 1;\n");

      expect((await importDevActionEntry(good, "good"))?.searchHints).toEqual([
        "inbox rule",
      ]);
      await expect(importDevActionEntry(cli, "cli")).resolves.toBeNull();
      await expect(importDevActionEntry(plain, "plain")).resolves.toBeNull();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("throws a named definition error instead of falling back to the wrapper", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-entry-"));
    try {
      // What `defineAction` throws at import for bad hints: a definition error
      // that cannot name the file it is in.
      const defined = write(
        dir,
        "defined.ts",
        `throw Object.assign(new TypeError("searchHints must be at most 12 non-empty strings."), { name: "ActionDefinitionError", actionDefinitionError: true });
`,
      );
      const handBuilt = write(
        dir,
        "hand-built.ts",
        `export default { tool: { description: "Rules", parameters: { type: "object" } }, searchHints: "inbox rule", run: async () => "ok" };
`,
      );

      for (const [filePath, name] of [
        [defined, "manage-rules"],
        [handBuilt, "hand-built"],
      ] as const) {
        await expect(importDevActionEntry(filePath, name)).rejects.toSatisfy(
          (error) =>
            isActionDefinitionError(error) &&
            error.actionName === name &&
            error.message.startsWith(`Action "${name}": searchHints`),
        );
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("carryExecutionKey", () => {
  it("carries a lazy entry's link, so the copy finds the key once it loads", () => {
    const key = {};
    const link: { name: string; entry: object | undefined } = {
      name: "save",
      entry: undefined,
    };
    const to = {};

    carryExecutionKey({ [LAZY_ACTION_ENTRY]: link }, to);
    link.entry = { [ACTION_EXECUTION_KEY]: key };

    expect(actionExecutionKey(to)).toBe(key);
  });

  it("carries nothing from an entry with no key", () => {
    const to = {};

    carryExecutionKey({}, to);

    expect(Object.getOwnPropertySymbols(to)).toEqual([]);
  });
});
