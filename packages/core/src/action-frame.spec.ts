import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  ACTION_EXECUTION_KEY,
  actionExecutionKey,
  actionExecutionStorage,
  currentActionAutomation,
  currentActionOriginCaller,
  noteObservedWrite,
  throwIfCurrentActionAborted,
  LAZY_ACTION_ENTRY,
  LAZY_SCHEMA_TARGET,
  LazyActionNotLoadedError,
  observingWrites,
  resolvedActionSchema,
  withoutWriteObservation,
  type ActionExecutionFrame,
} from "./action-frame.js";
import { defineAction } from "./action.js";

function frame(
  parent?: ActionExecutionFrame,
  signal?: AbortSignal,
): ActionExecutionFrame {
  return {
    key: {},
    run: async () => undefined,
    handlerEntered: true,
    writeEntered: false,
    changeEntered: false,
    writeObserved: false,
    ...(parent ? { parent } : {}),
    ...(signal ? { context: { caller: "tool", signal } } : {}),
  };
}

function inFrame<T>(current: ActionExecutionFrame, fn: () => T): T {
  if (!actionExecutionStorage) throw new Error("No AsyncLocalStorage.");
  return actionExecutionStorage.run(
    { frame: current, failures: new WeakMap() },
    fn,
  );
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 1));

describe("throwIfCurrentActionAborted", () => {
  it("checks cancellation through enclosing action frames", () => {
    const controller = new AbortController();
    const root = frame(undefined, controller.signal);
    const nested = frame(root);
    controller.abort();

    expect(() => inFrame(nested, throwIfCurrentActionAborted)).toThrow(
      /aborted/i,
    );
  });

  it("ignores a disconnected web request but still stops on an agent cancel", () => {
    const disconnect = new AbortController();
    const requestFrame: ActionExecutionFrame = {
      ...frame(),
      context: {
        caller: "frontend",
        signal: disconnect.signal,
        signalSource: "http-request",
      },
    };
    disconnect.abort();
    expect(() =>
      inFrame(requestFrame, throwIfCurrentActionAborted),
    ).not.toThrow();

    const cancel = new AbortController();
    const agentFrame = frame(requestFrame, cancel.signal);
    cancel.abort();
    expect(() => inFrame(agentFrame, throwIfCurrentActionAborted)).toThrow(
      /aborted/i,
    );
  });

  it("allows frames without a cancellation signal", () => {
    expect(() => inFrame(frame(), throwIfCurrentActionAborted)).not.toThrow();
  });
});

describe("noteObservedWrite", () => {
  it("does nothing outside an action call", () => {
    expect(() => noteObservedWrite("db")).not.toThrow();
    expect(observingWrites()).toBe(false);
  });

  it("marks the running call as its own write, and every enclosing call as nested", () => {
    const root = frame();
    const child = frame(root);
    inFrame(child, () => noteObservedWrite("db"));
    expect(child).toMatchObject({
      writeObserved: true,
      writeObservedChannel: "db",
    });
    expect(child.nestedWriteObserved).toBeUndefined();
    expect(root).toMatchObject({
      writeObserved: true,
      nestedWriteObserved: true,
      writeObservedChannel: "db",
    });
  });

  it("leaves a sibling and a child of the writing call alone", () => {
    const root = frame();
    const writer = frame(root);
    const sibling = frame(root);
    const grandchild = frame(writer);
    inFrame(writer, () => noteObservedWrite("db"));
    expect(sibling.writeObserved).toBe(false);
    expect(grandchild.writeObserved).toBe(false);
  });

  it("only adds evidence: a later note never clears or renames it", () => {
    const only = frame();
    inFrame(only, () => {
      noteObservedWrite("db");
      noteObservedWrite("provider");
    });
    expect(only).toMatchObject({
      writeObserved: true,
      writeObservedChannel: "db",
    });
    expect(only.nestedWriteObserved).toBeUndefined();
  });

  it("is seen by work the call starts and does not await", async () => {
    const only = frame();
    await inFrame(only, async () => {
      await pause();
      noteObservedWrite("db");
    });
    expect(only.writeObserved).toBe(true);
  });
});

describe("withoutWriteObservation", () => {
  it("runs the function and returns its value outside an action call", () => {
    expect(withoutWriteObservation(() => 7)).toBe(7);
  });

  it("keeps bookkeeping from counting as the call's write, across awaits", async () => {
    const only = frame();
    await inFrame(only, async () => {
      await withoutWriteObservation(async () => {
        expect(observingWrites()).toBe(false);
        noteObservedWrite("audit");
        await pause();
        noteObservedWrite("audit");
      });
    });
    expect(only.writeObserved).toBe(false);
  });

  it("counts a write made after the bookkeeping, and one made before it", () => {
    const only = frame();
    inFrame(only, () => {
      withoutWriteObservation(() => noteObservedWrite("audit"));
      expect(observingWrites()).toBe(true);
      noteObservedWrite("db");
    });
    expect(only).toMatchObject({
      writeObserved: true,
      writeObservedChannel: "db",
    });
  });

  it("still counts an action the bookkeeping runs in a frame of its own", () => {
    const outer = frame();
    const inner = frame(outer);
    inFrame(outer, () =>
      withoutWriteObservation(() =>
        inFrame(inner, () => noteObservedWrite("db")),
      ),
    );
    expect(inner.writeObserved).toBe(true);
    expect(outer).toMatchObject({
      writeObserved: true,
      nestedWriteObserved: true,
    });
  });

  it("exempts the work its callback awaits, not a lazy builder it returns", async () => {
    // A Drizzle query builder is a thenable that sends its statement when it
    // is awaited, which for a returned one is after the callback has returned.
    const lazyWrite = (): PromiseLike<void> => ({
      then(onFulfilled) {
        noteObservedWrite("db");
        return Promise.resolve().then(onFulfilled);
      },
    });
    const returned = frame();
    await inFrame(returned, async () => {
      await withoutWriteObservation(() => lazyWrite());
    });
    expect(returned).toMatchObject({
      writeObserved: true,
      writeObservedChannel: "db",
    });

    const awaited = frame();
    await inFrame(awaited, async () => {
      await withoutWriteObservation(async () => {
        await lazyWrite();
      });
    });
    expect(awaited.writeObserved).toBe(false);
  });

  it("does not leak into a call that overlaps it", async () => {
    const quiet = frame();
    const busy = frame();
    await Promise.all([
      inFrame(quiet, () =>
        withoutWriteObservation(async () => {
          await pause();
          noteObservedWrite("audit");
          await pause();
        }),
      ),
      inFrame(busy, async () => {
        await pause();
        noteObservedWrite("db");
      }),
    ]);
    expect(quiet.writeObserved).toBe(false);
    expect(busy.writeObserved).toBe(true);
  });
});

describe("observingWrites", () => {
  it("is true inside a call until it has seen a write", () => {
    const only = frame();
    inFrame(only, () => {
      expect(observingWrites()).toBe(true);
      noteObservedWrite("db");
      expect(observingWrites()).toBe(false);
    });
  });
});

describe("currentActionOriginCaller", () => {
  it("is undefined outside an action call", () => {
    expect(currentActionOriginCaller()).toBeUndefined();
  });

  it("names the outermost call's caller, not a nested call's own", () => {
    const root = { ...frame(), context: { caller: "mcp" as const } };
    const child = { ...frame(root), context: { caller: "tool" as const } };
    expect(inFrame(child, () => currentActionOriginCaller())).toBe("mcp");
  });

  it("skips an outer frame whose arguments were not validated yet", () => {
    const root = frame();
    const child = { ...frame(root), context: { caller: "mcp" as const } };
    expect(inFrame(child, () => currentActionOriginCaller())).toBe("mcp");
  });

  it("reads the caller a dispatcher passed to the action, through a nested action", async () => {
    const seen: unknown[] = [];
    const inner = defineAction({
      description: "Inner",
      schema: z.object({}),
      run: async () => {
        seen.push(currentActionOriginCaller());
        return "inner";
      },
    });
    const outer = defineAction({
      description: "Outer",
      schema: z.object({}),
      run: async () => {
        seen.push(currentActionOriginCaller());
        return inner.run({}, { caller: "tool" });
      },
    });
    await outer.run({}, { caller: "mcp" });
    await outer.run({}, { caller: "frontend" });
    expect(seen).toEqual(["mcp", "mcp", "frontend", "frontend"]);
  });
});

describe("currentActionAutomation", () => {
  const run = { triggerId: "trigger-1", triggerName: "Enrich new records" };

  it("is undefined outside an action call", () => {
    expect(currentActionAutomation()).toBeUndefined();
  });

  it("names the run a nested call belongs to, whatever caller label the run used", () => {
    const root = {
      ...frame(),
      context: { caller: "mcp" as const, automation: run },
    };
    const child = { ...frame(root), context: { caller: "tool" as const } };
    expect(inFrame(child, () => currentActionAutomation())).toEqual(run);
  });

  it("is undefined for calls no automation started", () => {
    const root = { ...frame(), context: { caller: "frontend" as const } };
    const child = { ...frame(root), context: { caller: "tool" as const } };
    expect(inFrame(child, () => currentActionAutomation())).toBeUndefined();
  });

  it("reads the automation the runner passed to the action, through a nested action", async () => {
    const seen: unknown[] = [];
    const inner = defineAction({
      description: "Inner",
      schema: z.object({}),
      run: async () => {
        seen.push(currentActionAutomation());
        return "inner";
      },
    });
    const outer = defineAction({
      description: "Outer",
      schema: z.object({}),
      run: async () => inner.run({}, { caller: "tool" }),
    });
    await outer.run({}, { caller: "automation", automation: run });
    await outer.run({}, { caller: "frontend" });
    expect(seen).toEqual([run, undefined]);
  });
});

describe("actionExecutionKey", () => {
  const key = {};

  it("reads an entry's own key", () => {
    expect(actionExecutionKey({ [ACTION_EXECUTION_KEY]: key })).toBe(key);
  });

  it("reads a lazy entry's key from the action it loaded", () => {
    const loaded = { [ACTION_EXECUTION_KEY]: key };

    expect(actionExecutionKey({ [LAZY_ACTION_ENTRY]: { entry: loaded } })).toBe(
      key,
    );
  });

  it("throws for a lazy entry that has not loaded", () => {
    expect(() =>
      actionExecutionKey({
        [LAZY_ACTION_ENTRY]: { name: "save", entry: undefined },
      }),
    ).toThrow(LazyActionNotLoadedError);
  });

  it.each([null, "key", 1])(
    "ignores a key that is not an object (%s)",
    (value) => {
      expect(
        actionExecutionKey({ [ACTION_EXECUTION_KEY]: value }),
      ).toBeUndefined();
      expect(
        actionExecutionKey({
          [LAZY_ACTION_ENTRY]: { entry: { [ACTION_EXECUTION_KEY]: value } },
        }),
      ).toBeUndefined();
    },
  );
});

describe("resolvedActionSchema", () => {
  it("answers a schema stand-in with the schema it stands for", () => {
    const schema = z.string();

    expect(resolvedActionSchema({ [LAZY_SCHEMA_TARGET]: schema })).toBe(schema);
  });

  it.each([z.string(), undefined, null, "schema"])(
    "returns anything else as it is (%s)",
    (schema) => {
      expect(resolvedActionSchema(schema)).toBe(schema);
    },
  );
});
