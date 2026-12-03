import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  send: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  limits: vi.fn(),
  record: vi.fn(),
  asServiceAccount: false,
}));

vi.mock("@agent-native/core/server", () => ({
  sendFusionBranchMessage: mocks.send,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "pat@example.com",
}));
vi.mock("./an-studio.js", () => ({ isAnStudioEnabled: mocks.enabled }));
vi.mock("@agent-native/core/org", () => ({
  resolveOrgIdForEmail: async () => "org-1",
}));
vi.mock("@agent-native/core/sharing", () => ({
  // The service account has no access to the user's design.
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
    return fn("pat@example.com").finally(() => {
      mocks.asServiceAccount = false;
    });
  },
}));
vi.mock("../db/index.js", () => ({
  schema: { designAppRuns: { id: "id" } },
  getDb: () => ({
    insert: () => ({ values: mocks.insert }),
    update: () => ({
      set: (row: unknown) => ({ where: () => mocks.update(row) }),
    }),
  }),
}));

import {
  outcomeForResult,
  rejectableRunId,
  runFusionAgent,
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
  });

  it("refuses a run at a limit without sending it", async () => {
    mocks.limits.mockRejectedValueOnce(new Error("an_studio_limit_reached"));

    await expect(
      runFusionAgent({ designId: "d1", kind: "build" }, args),
    ).rejects.toThrow("an_studio_limit_reached");

    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("blocks a run when the branch's credits can't be read", async () => {
    mocks.record.mockRejectedValueOnce(new Error("credit_usage_unavailable"));

    await expect(
      runFusionAgent({ designId: "d1", kind: "build" }, args),
    ).rejects.toThrow("credit_usage_unavailable");

    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("logs a completed run with the files its edit tools wrote", async () => {
    sendWithSteps([
      { type: "tool", name: "Edit" },
      { type: "diff", filePath: "app/routes/index.tsx" },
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
        changedFiles: ["app/routes/index.tsx"],
      }),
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
