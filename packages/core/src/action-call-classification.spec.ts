import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  actionCallEmitsChange,
  actionCallIsAutomatic,
  actionCallIsRetrySafe,
  actionChangeResource,
  classifyActionCall,
} from "./action-call-classification.js";
import { LazyActionNotLoadedError } from "./action-frame.js";
import { defineAction } from "./action.js";
import { createAgentEngineScriptEntries } from "./server/agent-chat/script-entries.js";
import { deployedAction } from "./server/lazy-actions.harness.js";
import { ensureActionEntryLoaded } from "./server/lazy-actions.js";

const emits = (entry: object, params: unknown, fallbackReadOnly = false) =>
  actionCallEmitsChange(entry as never, params, fallbackReadOnly);

describe("actionCallEmitsChange", () => {
  it("does not publish change events for manage-agent-engine reads that the UI polls", async () => {
    const entry = (await createAgentEngineScriptEntries("analytics"))[
      "manage-agent-engine"
    ]!;

    for (const action of ["list", "test", "get-app-default"]) {
      expect(emits(entry, { action }), action).toBe(false);
    }
  });

  it("still publishes for manage-agent-engine writes and for operations it has not classified", async () => {
    const entry = (await createAgentEngineScriptEntries("analytics"))[
      "manage-agent-engine"
    ]!;

    for (const action of ["set", "set-app-default", "reset-app-default"]) {
      expect(emits(entry, { action }), action).toBe(true);
    }
    // A new operation nobody has declared read-only must not go quiet.
    expect(emits(entry, { action: "get-something-new" })).toBe(true);
  });

  it("treats declared read-only actions as quiet and undeclared actions as mutating", () => {
    const get = defineAction({
      description: "read",
      schema: z.object({}),
      http: { method: "GET" },
      run: async () => ({}),
    });
    const flagged = defineAction({
      description: "read",
      schema: z.object({}),
      readOnly: true,
      run: async () => ({}),
    });
    const undeclared = defineAction({
      description: "unknown",
      schema: z.object({}),
      run: async () => ({}),
    });

    expect(emits(get, {})).toBe(false);
    expect(emits(flagged, {})).toBe(false);
    expect(emits(undeclared, {})).toBe(true);
    expect(emits({}, {}, true)).toBe(false);
    expect(emits({}, {}, false)).toBe(true);
  });

  it("lets a mutating action opt out without presenting it as read-only", () => {
    const telemetry = defineAction({
      description: "save playback position",
      schema: z.object({}),
      changeEvents: false,
      run: async () => ({}),
    });

    expect(telemetry.changeEvents).toBe(false);
    expect(emits(telemetry, {})).toBe(false);
    // The opt-out must not leak into read-only semantics (plan mode, result caching).
    expect(telemetry.readOnly).toBeUndefined();
  });

  it("keeps publishing when changeEvents is explicitly true", () => {
    expect(emits({ changeEvents: true }, {})).toBe(true);
  });
});

describe("actionCallIsRetrySafe", () => {
  const replace = defineAction({
    description: "replace",
    schema: z.object({
      overwrite: z.boolean().optional(),
      ops: z.array(z.string()).optional(),
    }),
    retrySafe: (input) =>
      input.overwrite !== true &&
      (Array.isArray(input.ops) ? input.ops.length <= 1 : true),
    run: async () => ({}),
  });
  const retrySafe = (params: unknown) => actionCallIsRetrySafe(replace, params);

  it("accepts a call the predicate clears", () => {
    expect(retrySafe({})).toBe(true);
    expect(retrySafe({ overwrite: false })).toBe(true);
    expect(retrySafe({ ops: ["a"] })).toBe(true);
  });

  it("refuses a call the predicate rejects", () => {
    expect(retrySafe({ overwrite: true })).toBe(false);
    expect(retrySafe({ ops: ["a", "b"] })).toBe(false);
  });

  it("evaluates the predicate on the input validation hands the handler", () => {
    // A gateway that stringifies arguments still reaches the handler as
    // `true` / an array, so the predicate must not see the strings.
    expect(retrySafe({ overwrite: "true" })).toBe(false);
    expect(retrySafe({ ops: '["a","b"]' })).toBe(false);
    expect(retrySafe({ overwrite: "false" })).toBe(true);
  });

  it("keeps an undeclared or throwing declaration conservative", () => {
    expect(actionCallIsRetrySafe({}, {})).toBe(false);
    expect(actionCallIsRetrySafe({ retrySafe: true }, {})).toBe(true);
    expect(
      actionCallIsRetrySafe(
        {
          retrySafe: () => {
            throw new Error("bad input");
          },
        },
        {},
      ),
    ).toBe(false);
  });
});

describe("actionCallIsAutomatic", () => {
  const ctx = { caller: "frontend" };

  it("labels only a declaration that is exactly true", () => {
    expect(actionCallIsAutomatic({ automatic: true }, {}, ctx)).toBe(true);
    expect(actionCallIsAutomatic({ automatic: false }, {}, ctx)).toBe(false);
    expect(actionCallIsAutomatic({}, {}, ctx)).toBe(false);
  });

  it("asks a predicate with the arguments and the call's context", () => {
    const automatic = vi.fn(
      (input: { force?: boolean }, call: { caller: string }) =>
        call.caller === "frontend" && !input.force,
    );
    expect(actionCallIsAutomatic({ automatic }, {}, ctx)).toBe(true);
    expect(actionCallIsAutomatic({ automatic }, { force: true }, ctx)).toBe(
      false,
    );
    expect(actionCallIsAutomatic({ automatic }, {}, { caller: "tool" })).toBe(
      false,
    );
    expect(automatic).toHaveBeenCalledWith({ force: true }, ctx);
  });

  it("counts a truthy or throwing predicate's call as one someone asked for", () => {
    expect(
      actionCallIsAutomatic({ automatic: () => 1 as never }, {}, ctx),
    ).toBe(false);
    expect(
      actionCallIsAutomatic(
        {
          automatic: () => {
            throw new Error("bad input");
          },
        },
        {},
        ctx,
      ),
    ).toBe(false);
  });
});

describe("actionChangeResource", () => {
  const resource = { resourceType: "document", resourceId: "doc-1" };

  it("takes the tenant from the changed row returned by the action", () => {
    const entry = {
      changeResource: (_input: unknown, row: { orgId: string }) => ({
        ...resource,
        resourceOrgId: row.orgId,
      }),
    };
    const input = { orgId: "request-org" };
    expect(actionChangeResource(entry, input, { orgId: "row-org" })).toEqual({
      ...resource,
      resourceOrgId: "row-org",
    });
    expect(actionChangeResource(entry, input, { orgId: "  " })).toEqual(
      resource,
    );
    expect(actionChangeResource(entry, input, { orgId: 7 })).toEqual(resource);
  });

  it("returns nothing for an action that declares no resource", () => {
    expect(actionChangeResource({}, { id: "doc-1" }, {})).toBeUndefined();
  });

  it("derives the resource from the call input", () => {
    const entry = defineAction({
      description: "edit",
      schema: z.object({ id: z.string() }),
      changeResource: (input) => ({
        resourceType: "document",
        resourceId: input.id,
      }),
      run: async () => ({}),
    });

    expect(actionChangeResource(entry, { id: "doc-1" }, {})).toEqual(resource);
  });

  it("derives the resource from the result when the input names only a child id", () => {
    const entry = defineAction({
      description: "delete file",
      schema: z.object({ fileId: z.string() }),
      changeResource: (_input, result) =>
        result.changed
          ? { resourceType: "design", resourceId: result.designId }
          : null,
      run: async () => ({ changed: true, designId: "d1" }),
    });

    expect(
      actionChangeResource(
        entry,
        { fileId: "f1" },
        { changed: true, designId: "d1" },
      ),
    ).toEqual({ resourceType: "design", resourceId: "d1" });
    expect(
      actionChangeResource(
        entry,
        { fileId: "f1" },
        { changed: false, designId: "d1" },
      ),
    ).toBeUndefined();
  });

  it("treats null, malformed, and throwing declarations as the actor-only default", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(actionChangeResource({ changeResource: () => null }, {}, {})).toBe(
        undefined,
      );
      expect(
        actionChangeResource(
          {
            changeResource: () => ({
              resourceType: "document",
              resourceId: "",
            }),
          },
          {},
          {},
        ),
      ).toBeUndefined();
      expect(
        actionChangeResource(
          {
            changeResource: () => {
              throw new Error("bad input");
            },
          },
          {},
          {},
        ),
      ).toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      warn.mockRestore();
    }
  });
});

describe("an action a deploy build has not loaded yet", () => {
  const module = {
    default: defineAction({
      description: "Save a note",
      schema: z.object({ title: z.string() }),
      planMode: { effect: () => "read" as const },
      retrySafe: () => true,
      changeResource: (input: { title: string }) => ({
        resourceType: "note",
        resourceId: input.title,
      }),
      run: async () => ({ ok: true }),
    }),
  };

  it("throws instead of answering for its predicates", async () => {
    const entry = deployedAction("save-note", module);
    const args = { title: "a" };

    expect(() => classifyActionCall(entry, args)).toThrow(
      LazyActionNotLoadedError,
    );
    expect(() => actionCallIsRetrySafe(entry, args)).toThrow(
      LazyActionNotLoadedError,
    );
    expect(() => actionChangeResource(entry, args, {})).toThrow(
      LazyActionNotLoadedError,
    );

    await ensureActionEntryLoaded(entry);
    expect(classifyActionCall(entry, args)).toEqual({
      readOnly: true,
      planModeRead: true,
    });
    expect(actionCallIsRetrySafe(entry, args)).toBe(true);
    expect(actionChangeResource(entry, args, {})).toEqual({
      resourceType: "note",
      resourceId: "a",
    });
  });
});
