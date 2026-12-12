import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  actionCallIntent,
  runPreparedActionCall,
  defineAction,
  invocationEffect,
  NoWriteError,
  preparedCallIsFor,
  recordInvalidActionCall,
  runActionWithExecutionOutcome,
  type ActionExecutionOutcome,
} from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import {
  UnusableSchemaError,
  usableInputSchema,
} from "../json-schema/unusable-schema.js";
import {
  deployShapedActionModule,
  loadActionsFromStaticRegistry,
} from "./action-discovery.js";
import { deployedAction } from "./lazy-actions.harness.js";
import {
  ensureActionEntryLoaded,
  isLazyActionModule,
  LazyActionNotLoadedError,
  lazyActionModule,
  loadAllLazyActions,
  preloadedActionModuleSource,
  serializeLazyActionManifest,
} from "./lazy-actions.js";

function makeModule() {
  const run = vi.fn(async (args: { title: string }) => ({
    saved: args.title,
  }));
  return {
    run,
    module: {
      default: defineAction({
        description: "Save a note",
        schema: z.object({ title: z.string().min(1) }),
        readOnly: false,
        needsApproval: async () => true,
        changeResource: (input: { title: string }) => ({
          type: "note",
          id: input.title,
        }),
        run,
      }),
    },
  };
}

function lazyRegistry() {
  const { module, run } = makeModule();
  const eager = loadActionsFromStaticRegistry({ "save-note": module });
  const manifest = JSON.parse(
    JSON.stringify(
      serializeLazyActionManifest(eager["save-note"] as ActionEntry),
    ),
  ) as unknown;
  const load = vi.fn(async () => module);
  const registry = loadActionsFromStaticRegistry({
    "save-note": lazyActionModule("save-note", manifest, load),
  });
  return {
    eager,
    registry,
    entry: registry["save-note"] as ActionEntry,
    load,
    run,
  };
}

describe("lazy action entries", () => {
  it("serves metadata from the manifest without loading the module", () => {
    const { eager, entry, load } = lazyRegistry();

    expect(entry.tool).toEqual(eager["save-note"]?.tool);
    expect(entry.readOnly).toBe(false);
    expect("~standard" in (entry.schema as object)).toBe(true);
    expect(typeof entry.run).toBe("function");
    expect(load).not.toHaveBeenCalled();
  });

  it("loads the module once when run is called, including from copies", async () => {
    const { entry, load, run } = lazyRegistry();
    const copy: ActionEntry = { ...entry };

    const results = await Promise.all([
      entry.run({ title: "a" }),
      copy.run({ title: "b" }),
    ]);

    expect(results).toEqual([{ saved: "a" }, { saved: "b" }]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("validates input through the real schema after loading", async () => {
    const { entry } = lazyRegistry();

    await expect(entry.run({ title: "" })).rejects.toThrow();
  });

  it("fails loudly on a synchronous read before the module loads", async () => {
    const { entry } = lazyRegistry();
    const copy: ActionEntry = { ...entry };

    expect(() => copy.changeResource?.({ title: "x" }, {})).toThrow(
      LazyActionNotLoadedError,
    );
    expect(
      () => (entry.schema as { "~standard": unknown })["~standard"],
    ).toThrow(LazyActionNotLoadedError);

    await ensureActionEntryLoaded(copy);

    expect(copy.changeResource?.({ title: "x" }, {})).toEqual({
      type: "note",
      id: "x",
    });
    const validated = await (
      entry.schema as {
        "~standard": { validate: (value: unknown) => unknown };
      }
    )["~standard"].validate({ title: "ok" });
    expect(validated).toEqual({ value: { title: "ok" } });
  });

  it("lets awaited function fields load the module themselves", async () => {
    const { entry, load } = lazyRegistry();
    const needsApproval = entry.needsApproval as (
      args: unknown,
    ) => Promise<boolean>;

    await expect(needsApproval({ title: "x" })).resolves.toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads every pending action with loadAllLazyActions", async () => {
    const { entry, load } = lazyRegistry();

    await loadAllLazyActions();

    expect(load).toHaveBeenCalledTimes(1);
    expect(entry.changeResource?.({ title: "y" }, {})).toEqual({
      type: "note",
      id: "y",
    });
  });

  it("refuses to serialize values JSON cannot carry", () => {
    const entry = {
      tool: { description: "x", parameters: { type: "object" } },
      run: async () => null,
      access: { since: new Date(0) },
    } as unknown as ActionEntry;

    expect(() => serializeLazyActionManifest(entry)).toThrow(/class instance/);
  });

  it("refuses to serialize a symbol property the manifest would drop", () => {
    const entry = {
      tool: { description: "x", parameters: { type: "object" } },
      run: async () => null,
      [Symbol("app.marker")]: true,
    } as unknown as ActionEntry;

    expect(() => serializeLazyActionManifest(entry)).toThrow(/app\.marker/);
  });

  it("serializes a defined action, whose identity loads with it", () => {
    const { eager } = lazyRegistry();

    expect(() =>
      serializeLazyActionManifest(eager["save-note"] as ActionEntry),
    ).not.toThrow();
  });

  it("classifies a refusal of a loaded entry by the action's own frame", async () => {
    const action = defineAction({
      description: "Patch",
      schema: z.object({ id: z.string() }),
      run: async () => {
        throw new NoWriteError("found no matches");
      },
    });
    const entry = deployedAction("patch", { default: action });
    await ensureActionEntryLoaded(entry);
    const outcome: ActionExecutionOutcome = { refused: false };

    const error = await runActionWithExecutionOutcome(
      entry.run,
      { id: "a" },
      { caller: "tool", actionName: "patch" },
      outcome,
      entry,
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(NoWriteError);
    expect(invocationEffect(entry, outcome, { failed: { error } })).toEqual({
      effect: "none",
      changed: false,
    });
  });

  it("prepares a call of a loaded entry for its action", async () => {
    const { entry } = lazyRegistry();
    await ensureActionEntryLoaded(entry);

    const prepared = await actionCallIntent(entry, { title: "Plan" });

    expect(prepared.valid).toBe(true);
    expect(prepared.valid && preparedCallIsFor(prepared, entry)).toBe(true);
  });

  const unadvertisable = () =>
    defineAction({
      description: "Unadvertisable",
      schema: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: (value: unknown) => ({ value }),
          jsonSchema: {
            input: () => ({
              type: "object",
              properties: { x: { const: "x", enum: [1] } },
            }),
          },
        },
      } as never,
      run: async () => "ok",
    });

  it.each([
    ["before it loads", false, false],
    ["after it loads", true, false],
    ["through a copy taken before it loads", true, true],
  ])(
    "leaves out of tool lists an action whose schema cannot be advertised, %s",
    async (_case, load, copy) => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const standIn = deployedAction("action", { default: unadvertisable() });
        const entry = copy ? { ...standIn } : standIn;
        if (load) await ensureActionEntryLoaded(entry);

        expect(
          usableInputSchema(entry, (parameters) => parameters),
        ).toBeInstanceOf(UnusableSchemaError);
      } finally {
        errors.mockRestore();
      }
    },
  );

  it.each([
    ["the entry", false],
    ["a copy taken before it loads", true],
  ])(
    "validates a prepared call's arguments once, through %s",
    async (_case, copy) => {
      let parses = 0;
      const standIn = deployedAction("action", {
        default: defineAction({
          description: "Count",
          schema: z.object({
            n: z.number().transform((value) => {
              parses += 1;
              return value + 1;
            }),
          }),
          run: async ({ n }) => ({ n }),
        }),
      });
      const entry = copy ? { ...standIn } : standIn;
      await ensureActionEntryLoaded(entry);

      const prepared = await actionCallIntent(entry, { n: 1 });
      const result = await runPreparedActionCall(
        entry as never,
        prepared as never,
        { caller: "tool", actionName: "count" },
      );

      expect(result).toEqual({ n: 2 });
      expect(parses).toBe(1);
    },
  );

  it.each(["reconcile", "fence"] as const)(
    "loads the module when a script write's %s is called",
    async (check) => {
      const answer = { status: "absent" as const };
      const entry = deployedAction("save", {
        tool: { description: "Save", parameters: { type: "object" } },
        run: async () => ({}),
        mcpScript: "write",
        mcpScriptWrite: {
          rowBound: () => 1,
          receiptLocator: () => ({
            scope: "s",
            idempotencyKey: "k",
            payloadDigest: "d",
          }),
          reconcile: async () => answer,
          fence: async () => answer,
          destructive: false,
        },
      });
      const contract = (
        entry as unknown as {
          mcpScriptWrite: Record<typeof check, (locator: unknown) => unknown>;
        }
      ).mcpScriptWrite;

      await expect(contract[check]({})).resolves.toBe(answer);
    },
  );

  it("loads the action to prepare a call", async () => {
    const { entry, load } = lazyRegistry();

    const prepared = await actionCallIntent(entry, { title: "Plan" });

    expect(load).toHaveBeenCalledTimes(1);
    expect(prepared.valid && preparedCallIsFor(prepared, entry)).toBe(true);
  });

  it("loads the action to run a call, and classifies its refusal by the action's frame", async () => {
    const entry = deployedAction("patch", {
      default: defineAction({
        description: "Patch",
        schema: z.object({ id: z.string() }),
        run: async () => {
          throw new NoWriteError("found no matches");
        },
      }),
    });
    const outcome: ActionExecutionOutcome = { refused: false };

    const error = await runActionWithExecutionOutcome(
      entry.run,
      { id: "a" },
      { caller: "tool", actionName: "patch" },
      outcome,
      entry,
    ).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(NoWriteError);
    expect(invocationEffect(entry, outcome, { failed: { error } })).toEqual({
      effect: "none",
      changed: false,
    });
  });

  it("records a refused call through a loaded entry's identity, and never throws for one that has not loaded", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const ctx = { caller: "tool" as const, actionName: "save-note" };
      const { entry: unloaded } = lazyRegistry();
      const { entry: loaded } = lazyRegistry();
      await ensureActionEntryLoaded(loaded);

      await expect(
        recordInvalidActionCall(unloaded, {}, ctx, new Error("invalid")),
      ).resolves.toBe(false);
      await expect(
        recordInvalidActionCall(loaded, {}, ctx, new Error("invalid")),
      ).resolves.toBe(true);
      await ensureActionEntryLoaded(unloaded);
    } finally {
      errors.mockRestore();
    }
  });

  it("throws a module that fails to load from preparing a call", async () => {
    let broken = true;
    const module = makeModule().module;
    const entry = deployedAction("save-note", module, async () => {
      if (broken) throw new Error("Cannot find module");
      return module;
    });
    try {
      await expect(actionCallIntent(entry, { title: "Plan" })).rejects.toThrow(
        "Cannot find module",
      );
    } finally {
      broken = false;
      await ensureActionEntryLoaded(entry);
    }
  });

  it("refuses to serialize a symbol on a function the manifest would drop", () => {
    const needsApproval = Object.assign(async () => true, {
      [Symbol("approval.marker")]: true,
    });
    const entry = {
      tool: { description: "x", parameters: { type: "object" } },
      run: async () => null,
      needsApproval,
    } as unknown as ActionEntry;

    expect(() => serializeLazyActionManifest(entry)).toThrow(
      /approval\.marker/,
    );
  });

  it("reads a module that fails to load as a call that never ran", async () => {
    let broken = true;
    const module = makeModule().module;
    const entry = deployedAction("save-note", module, async () => {
      if (broken) throw new Error("Cannot find module");
      return module;
    });
    const outcome: ActionExecutionOutcome = { refused: false };
    try {
      const error = await runActionWithExecutionOutcome(
        entry.run,
        { title: "Plan" },
        { caller: "tool", actionName: "save-note" },
        outcome,
        entry,
      ).catch((thrown: unknown) => thrown);

      expect(String(error)).toContain("Cannot find module");
      expect(invocationEffect(entry, outcome, { failed: { error } })).toEqual({
        effect: "none",
        changed: false,
      });
    } finally {
      broken = false;
      await ensureActionEntryLoaded(entry);
    }
  });

  it("keeps loading the other actions when one module fails, and names the failure", async () => {
    const { entry: healthy } = lazyRegistry();
    const { module } = makeModule();
    let broken = true;
    const broke = lazyActionModule(
      "broken-note",
      JSON.parse(
        JSON.stringify(
          serializeLazyActionManifest(
            loadActionsFromStaticRegistry({ "broken-note": module })[
              "broken-note"
            ] as ActionEntry,
          ),
        ),
      ) as unknown,
      async () => {
        if (broken) throw new Error("Cannot find module './gone.js'");
        return module;
      },
    );
    const failing = loadActionsFromStaticRegistry({ "broken-note": broke })[
      "broken-note"
    ] as ActionEntry;
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(loadAllLazyActions()).resolves.toBeUndefined();

      expect(healthy.changeResource?.({ title: "a" }, {})).toEqual({
        type: "note",
        id: "a",
      });
      expect(() => failing.changeResource?.({ title: "a" }, {})).toThrow(
        /"broken-note" failed to load, so its changeResource cannot be read: Cannot find module/,
      );
      await expect(failing.run({ title: "a" })).rejects.toThrow(
        "Cannot find module",
      );
      expect(logged).toHaveBeenCalledWith(
        expect.stringContaining('"broken-note" failed to load'),
        expect.any(Error),
      );
    } finally {
      logged.mockRestore();
      broken = false;
      await ensureActionEntryLoaded(failing);
    }
  });

  it("throws when a prepared call is checked against an entry that has not loaded", async () => {
    const { entry: loaded } = lazyRegistry();
    const { entry: unloaded } = lazyRegistry();
    const prepared = await actionCallIntent(loaded, { title: "Plan" });
    try {
      expect(() =>
        prepared.valid ? preparedCallIsFor(prepared, unloaded) : undefined,
      ).toThrow(LazyActionNotLoadedError);
    } finally {
      await ensureActionEntryLoaded(unloaded);
    }
  });
});

describe("deploy-shaped registry entries", () => {
  it("serves an imported action as a lazy entry whose loader hands back that module", async () => {
    const { module, run } = makeModule();
    const shaped = deployShapedActionModule("save-note", module);

    expect(isLazyActionModule(shaped)).toBe(true);
    expect(preloadedActionModuleSource(shaped)).toBe(module);
    const entry = loadActionsFromStaticRegistry({ "save-note": shaped })[
      "save-note"
    ] as ActionEntry;
    expect(entry.tool.description).toBe("Save a note");
    expect(() => entry.schema?.["~standard"]).toThrow(
      /Action "save-note" is not loaded yet/,
    );

    await ensureActionEntryLoaded(entry);
    await entry.run({ title: "x" }, {} as never);
    expect(run).toHaveBeenCalledWith({ title: "x" }, expect.anything());
  });

  it("builds the entry from metadata that went through JSON", () => {
    const { module } = makeModule();
    const eager = loadActionsFromStaticRegistry({ "save-note": module })[
      "save-note"
    ] as ActionEntry;
    const entry = loadActionsFromStaticRegistry({
      "save-note": deployShapedActionModule("save-note", module),
    })["save-note"] as ActionEntry;

    expect(entry.tool).toEqual(
      JSON.parse(JSON.stringify(serializeLazyActionManifest(eager))).tool,
    );
    expect(entry.tool).not.toBe(eager.tool);
  });

  it("keeps the plain module when the metadata cannot be serialized", () => {
    const dated = {
      default: defineAction({
        description: "Dated note",
        schema: z.object({}),
        http: { since: new Date(0) } as never,
        run: async () => "ok",
      }),
    };
    expect(deployShapedActionModule("dated-note", dated)).toBe(dated);
  });

  it("keeps a module that is not an action unchanged", () => {
    const notAnAction = { helper: () => 1 };
    expect(deployShapedActionModule("helper", notAnAction)).toBe(notAnAction);
  });

  it("returns values that are not preloaded entries unchanged", () => {
    const plain = { default: {} };
    const deferred = lazyActionModule("later", {}, async () => plain);
    expect(preloadedActionModuleSource(plain)).toBe(plain);
    expect(preloadedActionModuleSource(deferred)).toBe(deferred);
    expect(preloadedActionModuleSource(undefined)).toBeUndefined();
  });

  it("keeps pending actions where every copy of core can load them", async () => {
    const { module } = makeModule();
    loadActionsFromStaticRegistry({
      "save-note": deployShapedActionModule("save-note", module),
    });
    const pending = (globalThis as Record<symbol, Set<unknown> | undefined>)[
      Symbol.for("@agent-native/core.unloaded-lazy-actions")
    ];
    expect(pending?.size).toBeGreaterThan(0);

    await loadAllLazyActions();
    expect(pending?.size).toBe(0);
  });
});
