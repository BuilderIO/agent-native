import { describe, expect, it, vi } from "vitest";

vi.mock("./shared/optional-node-builtins.js", () => ({
  getAsyncLocalStorageCtor: () => undefined,
}));

import { runActionInvocation } from "./action-invocation.js";
import {
  AgentConnectionRequiredError,
  defineAction,
  runActionWithExecutionOutcome,
} from "./action.js";
import { auditAttribution } from "./audit/attribution.js";
import { deployedAction } from "./server/lazy-actions.harness.js";
import { ensureActionEntryLoaded } from "./server/lazy-actions.js";

describe("action execution without async ancestry", () => {
  it("keeps a nested refusal unknown when the parent write already started", async () => {
    const failure = new AgentConnectionRequiredError("Connect provider", {
      provider: "test-child",
    });
    const child = defineAction({
      description: "Child",
      run: async () => {
        throw failure;
      },
    });
    const effects: string[] = [];
    const parent = defineAction({
      description: "Parent write",
      run: async () => {
        effects.push("sent");
        return child.run({});
      },
    });
    const outcome = { refused: true };
    await expect(
      runActionWithExecutionOutcome(
        parent.run,
        {},
        { caller: "tool" },
        outcome,
      ),
    ).rejects.toBe(failure);
    expect(effects).toEqual(["sent"]);
    expect(outcome.refused).toBe(false);
  });

  it("records no approval or override it cannot tie to one invocation", async () => {
    const seen: unknown[] = [];
    const action = defineAction({
      description: "Approved write",
      audit: { enabled: false },
      run: async (_args, ctx) => {
        const { approval, approvedToolCallKey, mcpClientAccepted, threadId } =
          auditAttribution(ctx);
        seen.push({
          approval,
          approvedToolCallKey,
          mcpClientAccepted,
          threadId,
        });
        return ctx?.approvedToolCallKey;
      },
    });

    const result = await runActionInvocation(
      action,
      {},
      { caller: "tool", threadId: "run-thread", approvedToolCallKey: "key" },
      {
        approvedToolCallKey: "key",
        mcpClientAccepted: true,
        auditOverride: { threadId: "task", approval: "a2a-review" },
      },
    );

    // The approval gate still sees the key; the audit trail records none.
    expect(result).toBe("key");
    expect(seen).toEqual([
      {
        approval: undefined,
        approvedToolCallKey: undefined,
        mcpClientAccepted: undefined,
        threadId: "run-thread",
      },
    ]);
  });
});

describe("action execution with lazy entries", () => {
  function fixture() {
    const run = vi.fn(async () => ({ saved: true }));
    const module = {
      default: defineAction({ description: "Save a note", run }),
    };
    return { module, run };
  }

  it("refuses the call and rethrows the load error before running", async () => {
    const { module, run } = fixture();
    const failure = new Error("Action module could not load");
    const load = vi.fn(async () => module).mockRejectedValueOnce(failure);
    const entry = deployedAction("save-note", module, load);
    const outcome = { refused: false };
    try {
      await expect(
        runActionWithExecutionOutcome(
          run,
          {},
          { caller: "tool" },
          outcome,
          entry,
        ),
      ).rejects.toBe(failure);
      expect(outcome.refused).toBe(true);
      expect(run).not.toHaveBeenCalled();
    } finally {
      load.mockReset().mockResolvedValue(module);
      await ensureActionEntryLoaded(entry);
    }
  });

  it("runs only after the action module has loaded", async () => {
    const { module, run } = fixture();
    const loaded = Promise.withResolvers<typeof module>();
    const load = vi.fn(() => loaded.promise);
    const entry = deployedAction("save-note", module, load);
    const outcome = { refused: true };
    const args = { title: "Plan" };
    const ctx = { caller: "tool" } as const;
    const result = runActionWithExecutionOutcome(
      run,
      args,
      ctx,
      outcome,
      entry,
    );
    const callsBeforeLoad = run.mock.calls.length;
    loaded.resolve(module);

    await expect(result).resolves.toEqual({ saved: true });
    expect(callsBeforeLoad).toBe(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledExactlyOnceWith(args, ctx);
    expect(outcome.refused).toBe(false);
  });

  it("starts running immediately without a registry entry", async () => {
    const run = vi.fn(async () => ({ saved: true }));
    const outcome = { refused: true };
    const args = { title: "Plan" };
    const ctx = { caller: "tool" } as const;

    const result = runActionWithExecutionOutcome(run, args, ctx, outcome);
    expect(run).toHaveBeenCalledExactlyOnceWith(args, ctx);
    await expect(result).resolves.toEqual({ saved: true });
    expect(outcome.refused).toBe(false);
  });
});
