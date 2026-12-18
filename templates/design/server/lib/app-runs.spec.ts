import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  send: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  limits: vi.fn(),
  record: vi.fn(),
  track: vi.fn(),
  mutate: vi.fn(),
  requester: "pat@example.com",
  asServiceAccount: false,
}));

vi.mock("@agent-native/core/server", () => ({
  sendFusionBranchMessage: mocks.send,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "pat@example.com",
}));
vi.mock("./design-data-mutation.js", () => ({
  mutateDesignData: mocks.mutate,
}));
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));
vi.mock("./app-events.js", () => ({ trackAppEvent: mocks.track }));
vi.mock("@agent-native/core/org", () => ({
  resolveOrgIdForEmail: async () => "org-1",
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: async () => {
    if (mocks.asServiceAccount) throw new Error("No access to design d1");
    return { resource: { ownerEmail: "pat@example.com" } };
  },
}));
vi.mock("./an-studio-limits.js", () => ({
  assertWithinCreditLimits: mocks.limits,
  recordBranchCredits: mocks.record,
}));
vi.mock("./owner-access.js", () => ({
  withOwnerBuilderAccess: (
    _designId: string,
    fn: (caller: string) => Promise<unknown>,
  ) => {
    mocks.asServiceAccount = true;
    return fn(mocks.requester).finally(() => {
      mocks.asServiceAccount = false;
    });
  },
}));
vi.mock("../db/index.js", () => ({
  schema: { designAppRuns: { id: "id" } },
  getDb: () => ({
    insert: () => ({ values: mocks.insert }),
    update: () => ({
      set: (row: unknown) => ({
        where: () => ({ returning: () => mocks.update(row) }),
      }),
    }),
  }),
}));

import {
  outcomeForResult,
  rejectableRunId,
  runFusionAgent,
  trackAppRunFinished,
  undoableRunIds,
} from "./app-runs.js";

const args = {
  projectId: "p1",
  branchName: "dev",
  prompt: "make the button blue",
  fireAndForget: false,
};

function sendWithSteps(steps: Record<string, unknown>[]) {
  mocks.send.mockImplementation(
    async (sent: { onEvent?: (step: Record<string, unknown>) => void }) => {
      for (const step of steps) sent.onEvent?.(step);
      return { sent: true, completed: true, response: "done" };
    },
  );
}

describe("runFusionAgent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled.mockResolvedValue(true);
    mocks.update.mockResolvedValue([{ id: "run-1" }]);
    mocks.requester = "pat@example.com";
  });

  const tracked = (name: string) =>
    mocks.track.mock.calls.filter(([event]) => event === name);

  it("refuses a run at a limit without sending it", async () => {
    mocks.limits.mockRejectedValueOnce(new Error("an_studio_limit_reached"));

    await expect(
      runFusionAgent({ designId: "d1", kind: "build" }, args),
    ).rejects.toThrow("an_studio_limit_reached");

    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("stamps the run finished unless the send failed outright", async () => {
    mocks.send.mockResolvedValueOnce({ sent: true, unconfirmed: true });
    await runFusionAgent({ designId: "d1", kind: "build" }, args);
    expect(mocks.mutate).toHaveBeenCalledTimes(1);

    mocks.send.mockResolvedValueOnce({ sent: false, error: "boom" });
    await runFusionAgent({ designId: "d1", kind: "build" }, args);
    expect(mocks.mutate).toHaveBeenCalledTimes(1);
  });

  it("blocks a run when the branch's credits can't be read", async () => {
    mocks.record.mockRejectedValueOnce(new Error("credit_usage_unavailable"));

    await expect(
      runFusionAgent({ designId: "d1", kind: "build" }, args),
    ).rejects.toThrow("credit_usage_unavailable");

    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("logs a completed run with only the files its edit tools wrote successfully", async () => {
    sendWithSteps([
      {
        type: "tool",
        toolName: "Edit",
        id: "t1",
        content: JSON.stringify({ file_path: "app/routes/index.tsx" }),
      },
      {
        type: "tool",
        name: "Edit",
        id: "t2",
        content: JSON.stringify({ file_path: "app/root.tsx" }),
      },
      { type: "tool_result", result: { tool_use_id: "t2", is_error: true } },
      { type: "tool_result", result: { tool_use_id: "t1", is_error: false } },
      {
        type: "tool",
        name: "Write",
        content: JSON.stringify({ file_path: "app/new.tsx" }),
      },
      { type: "tool_result", result: { is_error: false } },
    ]);

    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        designId: "d1",
        kind: "build",
        requestedBy: "pat@example.com",
        outcome: "running",
      }),
    );
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ userEmail: "pat@example.com" }),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "completed",
        changedFiles: ["app/routes/index.tsx", "app/new.tsx"],
      }),
    );
  });

  it("marks the files unknown when an edit's result or error flag is unreadable", async () => {
    sendWithSteps([
      {
        type: "tool",
        name: "Edit",
        id: "t1",
        content: JSON.stringify({ file_path: "app/root.tsx" }),
      },
      { type: "tool_result", result: { tool_use_id: "t1", is_error: "yes" } },
      {
        type: "tool",
        name: "Edit",
        id: "t2",
        content: JSON.stringify({ file_path: "app/a.tsx" }),
      },
      { type: "tool_result", result: null },
    ]);

    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "completed", changedFiles: null }),
    );
  });

  it("marks the files unknown when an edit tool's path can't be read", async () => {
    sendWithSteps([{ type: "tool", name: "Edit", content: "{" }]);

    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "completed", changedFiles: null }),
    );
  });

  it("marks the files unknown when the run also used a shell", async () => {
    sendWithSteps([
      { type: "diff", filePath: "app/routes/index.tsx" },
      { type: "tool", name: "Bash" },
    ]);

    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "completed", changedFiles: null }),
    );
  });

  it("logs nothing while an-studio is off", async () => {
    mocks.enabled.mockResolvedValue(false);
    sendWithSteps([]);

    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("reports one start and one finish for a run, as the person who ran it", async () => {
    sendWithSteps([]);

    await runFusionAgent(
      { designId: "d1", kind: "build", buildBatchId: "batch-1" },
      args,
    );

    const started = tracked("app_run_started");
    const finished = tracked("app_run_finished");
    expect(started).toHaveLength(1);
    expect(finished).toHaveLength(1);
    expect(started[0]).toEqual([
      "app_run_started",
      expect.objectContaining({
        output_id: "d1",
        output_type: "design",
        run_kind: "build",
        build_batch_id: "batch-1",
        is_owner: true,
      }),
      { userId: "pat@example.com" },
    ]);
    expect(finished[0]?.[1]).toMatchObject({
      app_run_id: started[0]?.[1].app_run_id,
      outcome: "completed",
      ms: expect.any(Number),
    });
  });

  it("reports the run with the action's caller and turn when it has them", async () => {
    sendWithSteps([]);
    const ctx = {
      caller: "tool",
      actionName: "send-builder-message",
      runId: "agent-run-1",
      turnId: "turn-1",
      userEmail: "pat@example.com",
    } as const;

    await runFusionAgent({ designId: "d1", kind: "interact-chat", ctx }, args);

    expect(
      mocks.track.mock.calls.map(([name, , source]) => [name, source]),
    ).toEqual([
      ["app_run_started", ctx],
      ["app_run_finished", ctx],
    ]);
  });

  it("keeps the run's own user when the action ran as someone else", async () => {
    sendWithSteps([]);
    const ctx = {
      caller: "tool",
      actionName: "send-builder-message",
      userEmail: "agent@example.com",
    } as const;

    await runFusionAgent({ designId: "d1", kind: "interact-chat", ctx }, args);

    expect(mocks.track.mock.calls.map(([, , source]) => source)).toEqual([
      { userId: "pat@example.com" },
      { userId: "pat@example.com" },
    ]);
  });

  it("leaves the app and run ids out of a private turn's run", async () => {
    sendWithSteps([]);
    const ctx = {
      caller: "tool",
      actionName: "build-frame-changes",
      userEmail: "pat@example.com",
      omitFromPersistedHistory: true,
    } as const;

    await runFusionAgent(
      { designId: "d1", kind: "build", buildBatchId: "batch-1", ctx },
      args,
    );

    const properties = mocks.track.mock.calls.map(([, props]) => props);
    expect(properties).toHaveLength(2);
    for (const props of properties) {
      expect(props).toMatchObject({ run_kind: "build", is_owner: true });
      expect(props).not.toHaveProperty("output_id");
      expect(props).not.toHaveProperty("app_run_id");
      expect(props).not.toHaveProperty("build_batch_id");
    }
  });

  it("reports a run ended outside its own turn with ids unless that turn is private", () => {
    const run = {
      id: "run-9",
      designId: "d1",
      kind: "build" as const,
      requestedBy: "sam@example.com",
      startedAt: "2026-12-10T10:00:00.000Z",
      buildBatchId: "batch-9",
    };

    trackAppRunFinished(run, "pat@example.com", "stopped");
    trackAppRunFinished(run, "pat@example.com", "stopped", undefined, true);

    expect(mocks.track.mock.calls).toEqual([
      [
        "app_run_finished",
        {
          output_id: "d1",
          output_type: "design",
          app_run_id: "run-9",
          run_kind: "build",
          is_owner: false,
          build_batch_id: "batch-9",
          outcome: "stopped",
          ms: expect.any(Number),
        },
        { userId: "sam@example.com" },
      ],
      [
        "app_run_finished",
        {
          output_type: "design",
          run_kind: "build",
          is_owner: false,
          outcome: "stopped",
          ms: expect.any(Number),
        },
        { userId: "sam@example.com" },
      ],
    ]);
  });

  it("marks a run by someone other than the owner", async () => {
    mocks.requester = "sam@example.com";
    sendWithSteps([]);

    await runFusionAgent({ designId: "d1", kind: "interact-chat" }, args);

    expect(tracked("app_run_started")[0]?.[1]).toMatchObject({
      is_owner: false,
    });
    expect(tracked("app_run_started")[0]?.[2]).toEqual({
      userId: "sam@example.com",
    });
  });

  it("reports a run whose send threw as failed", async () => {
    mocks.send.mockRejectedValueOnce(new Error("container unreachable"));

    await expect(
      runFusionAgent({ designId: "d1", kind: "prompt" }, args),
    ).rejects.toThrow("container unreachable");

    expect(tracked("app_run_finished")).toEqual([
      [
        "app_run_finished",
        expect.objectContaining({ run_kind: "prompt", outcome: "failed" }),
        { userId: "pat@example.com" },
      ],
    ]);
  });

  it("reports no finish when Stop already ended the run", async () => {
    mocks.update.mockResolvedValue([]);
    sendWithSteps([]);

    await runFusionAgent({ designId: "d1", kind: "interact-chat" }, args);

    expect(tracked("app_run_started")).toHaveLength(1);
    expect(tracked("app_run_finished")).toEqual([]);
  });

  it("reports no run for a run refused at a limit or while an-studio is off", async () => {
    mocks.limits.mockRejectedValueOnce(new Error("an_studio_limit_reached"));
    await expect(
      runFusionAgent({ designId: "d1", kind: "build" }, args),
    ).rejects.toThrow("an_studio_limit_reached");

    mocks.enabled.mockResolvedValue(false);
    sendWithSteps([]);
    await runFusionAgent({ designId: "d1", kind: "build" }, args);

    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("logs a fire-and-forget run that reported an error as failed", () => {
    expect(outcomeForResult({ sent: true, error: "boom" }, true)).toBe(
      "failed",
    );
    expect(outcomeForResult({ sent: true }, true)).toBe("unconfirmed");
    expect(outcomeForResult({ sent: true, timedOut: true }, false)).toBe(
      "unconfirmed",
    );
  });
});

describe("rejectableRunId", () => {
  const turn = (id: string, extra: Record<string, unknown> = {}) =>
    ({
      id,
      kind: "build",
      outcome: "completed",
      undoesRunId: null,
      ...extra,
    }) as never;

  it("is the newest completed turn no completed reject has undone", () => {
    expect(
      rejectableRunId([turn("c", { outcome: "failed" }), turn("b"), turn("a")]),
    ).toBe("b");
    expect(
      rejectableRunId([
        turn("r", { kind: "reject", undoesRunId: "b" }),
        turn("b"),
        turn("a"),
      ]),
    ).toBe("a");
  });

  it("keeps the newest turn rejectable when a reject undid an older one", () => {
    const runs = [
      turn("r", { kind: "reject", undoesRunId: "a" }),
      turn("b"),
      turn("a"),
    ];
    expect(rejectableRunId(runs)).toBe("b");
    expect(undoableRunIds(runs)).toEqual(["b"]);
  });
});
