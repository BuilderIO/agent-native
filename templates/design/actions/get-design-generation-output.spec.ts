import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  callerHasThreadAccess: vi.fn(),
  getCurrentTurnRunEventsForThread: vi.fn(),
  getCurrentTurnRunIdsForThread: vi.fn(),
  getRunStatus: vi.fn(),
  getRunTurnRef: vi.fn(),
  getRequestOrgId: vi.fn(),
  getRequestUserEmail: vi.fn(),
  resolveAccess: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (action: unknown) => action,
}));
vi.mock("@agent-native/core/server", () => ({
  callerHasThreadAccess: mocks.callerHasThreadAccess,
  getCurrentTurnRunEventsForThread: mocks.getCurrentTurnRunEventsForThread,
  getCurrentTurnRunIdsForThread: mocks.getCurrentTurnRunIdsForThread,
  getRunStatus: mocks.getRunStatus,
  getRunTurnRef: mocks.getRunTurnRef,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestOrgId: mocks.getRequestOrgId,
  getRequestUserEmail: mocks.getRequestUserEmail,
}));
vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: mocks.resolveAccess,
}));
vi.mock("../server/db/index.js", () => ({}));

import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import getDesignGenerationOutput from "./get-design-generation-output.js";

const runId = "run-1";
const turnId = "turn-1";

function completedOutputEvents() {
  return [
    { runId, seq: 0, event: { type: "model_stream", status: "start" } },
    {
      runId,
      seq: 1,
      event: {
        type: "tool_done",
        tool: "generate-design",
        input: { designId: "design-1" },
        completedSideEffect: true,
        receipt: designOutputWriteReceipt("design-1", 1),
      },
    },
    { runId, seq: 2, event: { type: "done" } },
  ];
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.resolveAccess.mockResolvedValue({ role: "owner" });
  mocks.getRunTurnRef.mockResolvedValue({ threadId: "thread-1", turnId });
  mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
  mocks.getRequestOrgId.mockReturnValue("org-1");
  mocks.callerHasThreadAccess.mockResolvedValue(true);
  mocks.getRunStatus.mockResolvedValue("completed");
  mocks.getCurrentTurnRunEventsForThread.mockResolvedValue(
    completedOutputEvents(),
  );
  mocks.getCurrentTurnRunIdsForThread.mockResolvedValue([runId]);
});

describe("get-design-generation-output", () => {
  it("exposes the output check only to the UI", () => {
    expect(getDesignGenerationOutput.uiOnly).toBe(true);
  });

  it("confirms output only after the persisted run receipt", async () => {
    const result = await getDesignGenerationOutput.run({
      designId: "design-1",
      runId,
      turnId,
    });

    expect(result).toEqual({ status: "has_output" });
  });

  it("returns no_output when the completed run has no output receipt", async () => {
    mocks.getCurrentTurnRunEventsForThread.mockResolvedValue([
      { runId, seq: 0, event: { type: "model_stream", status: "start" } },
      { runId, seq: 1, event: { type: "done" } },
    ]);

    const result = await getDesignGenerationOutput.run({
      designId: "design-1",
      runId,
      turnId,
    });

    expect(result).toEqual({ status: "no_output" });
  });

  describe("without a run (Desktop-hosted)", () => {
    const first = "attempt_1234567890abcdef";
    const second = "attempt_2234567890abcdef";
    const withData = (data: unknown) =>
      mocks.resolveAccess.mockResolvedValue({
        role: "viewer",
        resource: { data },
      });

    it("confirms output when the marker is exactly the pending token", async () => {
      withData(JSON.stringify({ lastGenerationAttemptId: first }));

      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: first,
        }),
      ).toEqual({ status: "has_output" });
      expect(mocks.getRunTurnRef).not.toHaveBeenCalled();
    });

    it("never turns an unrelated newer marker into output or no_output", async () => {
      withData(JSON.stringify({ lastGenerationAttemptId: second }));

      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: first,
        }),
      ).toEqual({ status: "unknown" });
    });

    it("returns unknown for no marker, unreadable data, a bad token, or no token", async () => {
      withData("{}");
      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: first,
        }),
      ).toEqual({ status: "unknown" });

      withData("{not json");
      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: first,
        }),
      ).toEqual({ status: "unknown" });

      withData(JSON.stringify({ lastGenerationAttemptId: second }));
      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: "not-an-attempt",
        }),
      ).toEqual({ status: "unknown" });
      expect(
        await getDesignGenerationOutput.run({ designId: "design-1" }),
      ).toEqual({ status: "unknown" });
    });

    it("returns unknown without design access", async () => {
      mocks.resolveAccess.mockResolvedValue(null);

      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          generationAttemptId: first,
        }),
      ).toEqual({ status: "unknown" });
    });

    it("never judges a half-specified run by the marker", async () => {
      withData(JSON.stringify({ lastGenerationAttemptId: first }));

      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          runId,
          generationAttemptId: first,
        }),
      ).toEqual({ status: "unknown" });
    });

    it("keeps the exact run path when both ids are present", async () => {
      withData(JSON.stringify({ lastGenerationAttemptId: second }));

      expect(
        await getDesignGenerationOutput.run({
          designId: "design-1",
          runId,
          turnId,
          generationAttemptId: first,
        }),
      ).toEqual({ status: "has_output" });
    });
  });

  it("returns unknown for a mismatched turn", async () => {
    mocks.getRunTurnRef.mockResolvedValue({
      threadId: "thread-1",
      turnId: "other-turn",
    });

    const result = await getDesignGenerationOutput.run({
      designId: "design-1",
      runId,
      turnId,
    });

    expect(result).toEqual({ status: "unknown" });
  });
});
