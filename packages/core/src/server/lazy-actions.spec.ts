import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAction } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { loadActionsFromStaticRegistry } from "./action-discovery.js";
import {
  ensureActionEntryLoaded,
  LazyActionNotLoadedError,
  lazyActionModule,
  loadAllLazyActions,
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
});
