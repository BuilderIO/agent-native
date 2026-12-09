import { expect, it, vi } from "vitest";

import type { Resource } from "../resources/store.js";
import { inspectAutomationRecovery } from "./automation-recovery.js";

const mocks = vi.hoisted(() => ({
  history: vi.fn(),
  reap: vi.fn(),
  get: vi.fn(),
  ref: vi.fn(),
  runEvents: vi.fn(),
  countRuns: vi.fn().mockResolvedValue(1),
  unsettledWrite: vi.fn().mockResolvedValue(false),
}));

vi.mock("./run-history.js", () => ({
  getAutomationRun: mocks.history,
  listAutomationRuns: vi.fn(),
  automationRunClaimLeaseMs: () => 900_000,
}));
vi.mock("../agent/run-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/run-store.js")>()),
  reapIfStale: mocks.reap,
  getRunById: mocks.get,
  getRunTurnRef: mocks.ref,
  getCurrentTurnRunEventsForThread: mocks.runEvents,
  countRunsForTurn: mocks.countRuns,
  hasUnsettledNonReplayableExecutionStep: mocks.unsettledWrite,
}));

it.each([false, true])(
  "uses the execution ledger when recovery has no tool completion (unsettled: %s)",
  async (unsettled) => {
    const now = new Date("2026-10-05T17:30:00Z");
    const startedAt = now.getTime() - 120_000;
    const resource = {
      owner: "owner@example.com",
      path: "jobs/digest.md",
    } as Resource;
    mocks.history.mockResolvedValue({
      id: "history-1",
      owner: resource.owner,
      path: resource.path,
      runId: "job-1",
      threadId: "thread-1",
      startedAt,
      status: "running",
      finishedAt: null,
    });
    mocks.reap.mockResolvedValue(true);
    mocks.get.mockResolvedValue({
      id: "job-1",
      status: "errored",
      errorCode: "stale_run",
    });
    mocks.ref.mockResolvedValue({ threadId: "thread-1", turnId: "job-1" });
    mocks.runEvents.mockResolvedValue([
      {
        runId: "job-1",
        seq: 0,
        event: { type: "tool_start", tool: "send-report" },
      },
    ]);
    mocks.unsettledWrite.mockResolvedValueOnce(unsettled);
    const recovery = await inspectAutomationRecovery(
      resource,
      {
        enabled: true,
        lastStatus: "running",
        lastHistoryId: "history-1",
        lastRun: new Date(startedAt).toISOString(),
      },
      now,
    );
    expect(mocks.unsettledWrite).toHaveBeenCalledWith("thread-1", "job-1");
    if (unsettled) {
      expect(recovery).toMatchObject({
        state: "settle",
        status: "error",
        errorCode: "write_tool_outcome_unknown",
      });
    } else {
      expect(recovery).toMatchObject({
        state: "resume",
        resume: { previousRunId: "job-1" },
      });
    }
  },
);

it("preserves an unknown action on recovery without configured delivery", async () => {
  const now = new Date("2026-10-05T17:30:00Z");
  const startedAt = now.getTime() - 120_000;
  const resource = {
    owner: "owner@example.com",
    path: "jobs/digest.md",
  } as Resource;
  const history = {
    id: "history-1",
    owner: resource.owner,
    appId: null,
    runId: "job-1",
    threadId: "thread-1",
    path: resource.path,
    startedAt,
    status: "running",
    finishedAt: null,
  };
  const events = [
    {
      type: "tool_done",
      tool: "send-report",
      isError: true,
      outcomeUnknown: true,
      errorCode: "http_503",
      result: `PRIVATE_CUSTOMER_SENTINEL ${"provider response ".repeat(100)}`,
    },
    {
      type: "tool_done",
      tool: "send-report",
      isError: true,
      result: "Retry refused",
    },
  ];
  mocks.history.mockResolvedValue(history);
  mocks.reap.mockResolvedValue(true);
  mocks.get.mockResolvedValue({ id: "job-1", status: "completed" });
  mocks.ref.mockResolvedValue({ threadId: "thread-1", turnId: "job-1" });
  mocks.runEvents.mockResolvedValue(
    events.map((event, seq) => ({ runId: "job-1", seq, event })),
  );

  const recovery = await inspectAutomationRecovery(
    resource,
    {
      enabled: true,
      schedule: "*/2 * * * *",
      lastStatus: "running",
      lastHistoryId: history.id,
      lastRun: new Date(startedAt).toISOString(),
    },
    now,
  );
  expect(recovery).toMatchObject({
    state: "settle",
    status: "error",
    errorCode: "write_tool_outcome_unknown",
    error: expect.stringContaining("An action may already have applied."),
  });
  if (recovery?.state !== "settle") throw new Error("Expected settlement");
  expect(recovery.error).toContain("Delivery outcome is unknown");
  expect(recovery.error).not.toContain("provider response");
  expect(recovery.error).not.toContain("PRIVATE_CUSTOMER_SENTINEL");
});
