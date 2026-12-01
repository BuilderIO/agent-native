import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  runs: vi.fn(),
  run: vi.fn(),
  assertAccess: vi.fn(),
  noRunning: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  fail: (message: string, options: object) => {
    throw Object.assign(new Error(message), options);
  },
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../db/index.js", () => ({ schema: {} }));
vi.mock("./an-studio.js", () => ({ requireAnStudio: vi.fn() }));
vi.mock("./full-app-lab.js", () => ({
  isFullAppBuildingEnabled: async () => true,
}));
vi.mock("./app-runs.js", () => ({
  listAppRuns: mocks.runs,
  runFusionAgent: mocks.run,
  assertNoRunningAppRun: mocks.noRunning,
  undoableRunIds: (runs: Array<{ id: string; outcome: string }>) =>
    runs.filter((run) => run.outcome === "completed").map((run) => run.id),
  rejectableRunId: (runs: Array<{ id: string; outcome: string }>) =>
    runs.find((candidate) => candidate.outcome === "completed")?.id ?? null,
}));

import { undoAgentTurn } from "./undo-turn.js";

const run = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  kind: "build",
  outcome: "completed",
  summary: `turn ${id}`,
  changedFiles: ["app/page.tsx"],
  ...overrides,
});

describe("undoAgentTurn", () => {
  beforeEach(() => {
    mocks.assertAccess.mockReset().mockResolvedValue({
      resource: {
        data: {
          fusionApp: { projectId: "p", branchName: "b", draftBranchId: "d" },
        },
      },
    });
    mocks.runs.mockReset().mockResolvedValue([run("b"), run("a")]);
    mocks.run.mockReset().mockResolvedValue({ sent: true, completed: true });
    mocks.noRunning.mockReset().mockResolvedValue(undefined);
  });

  it("rejects the latest turn as a reject run", async () => {
    await undoAgentTurn(
      { designId: "d1", runId: "b", latestOnly: true },
      undefined,
    );
    expect(mocks.run).toHaveBeenCalledWith(
      expect.objectContaining({ designId: "d1", kind: "reject" }),
      expect.objectContaining({ prompt: expect.stringContaining("rejected") }),
    );
    expect(mocks.run).toHaveBeenCalledWith(
      expect.objectContaining({ undoesRunId: "b" }),
      expect.anything(),
    );
  });

  it("asks the agent to undo an older turn while keeping later ones", async () => {
    await undoAgentTurn(
      { designId: "d1", runId: "a", latestOnly: false },
      undefined,
    );
    expect(mocks.run).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        prompt: expect.stringContaining("keep every later turn"),
      }),
    );
  });

  it("refuses Reject on an older turn and a turn that did not complete", async () => {
    await expect(
      undoAgentTurn(
        { designId: "d1", runId: "a", latestOnly: true },
        undefined,
      ),
    ).rejects.toMatchObject({ errorCode: "run_not_latest" });
    mocks.runs.mockResolvedValue([run("b", { outcome: "stopped" })]);
    await expect(
      undoAgentTurn(
        { designId: "d1", runId: "b", latestOnly: false },
        undefined,
      ),
    ).rejects.toMatchObject({ errorCode: "run_not_undoable" });
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("refuses while the agent is still working", async () => {
    mocks.noRunning.mockRejectedValue(
      Object.assign(new Error("still working"), {
        errorCode: "run_in_progress",
      }),
    );
    await expect(
      undoAgentTurn(
        { designId: "d1", runId: "b", latestOnly: false },
        undefined,
      ),
    ).rejects.toMatchObject({ errorCode: "run_in_progress" });
    expect(mocks.run).not.toHaveBeenCalled();
  });
});
