import { describe, expect, it } from "vitest";

import {
  formatExistingTaskWaitInstruction,
  formatInputRequiredWaitInstruction,
  isPendingA2ATaskWaitResult,
} from "./call-agent-wait-instruction.js";

describe("call-agent-wait-instruction", () => {
  it("formats and recognizes a pending existing-task wait instruction", () => {
    const text = formatExistingTaskWaitInstruction(
      "Team Pulse",
      "task-123",
      "team-pulse",
    );

    expect(text).toBe(
      'The Team Pulse task is still running under taskId "task-123". ' +
        "Do not send Team Pulse a new check-in or follow-up message; that would start duplicate work. " +
        'Call call-agent again with agent="team-pulse" and taskId="task-123" (omit message) to continue waiting for this same task.',
    );
    expect(isPendingA2ATaskWaitResult(text)).toBe(true);
  });

  it("rejects strings missing any pending-task marker", () => {
    expect(isPendingA2ATaskWaitResult("")).toBe(false);
    expect(
      isPendingA2ATaskWaitResult(
        'The Team Pulse task is still running under taskId "task-123".',
      ),
    ).toBe(false);
    expect(
      isPendingA2ATaskWaitResult(
        'Call call-agent again with agent="team-pulse" and taskId="task-123"',
      ),
    ).toBe(false);
    expect(
      isPendingA2ATaskWaitResult(
        'The Team Pulse task is still running under taskId "t1". Call call-agent again with agent="team-pulse"',
      ),
    ).toBe(false);
  });

  it("formats input-required instructions with and without taskId/responseText and never matches as pending timeout", () => {
    const withTaskAndDetail = formatInputRequiredWaitInstruction(
      "Team Pulse",
      {
        taskId: "task-approve-1",
        responseText: "  Approve publishing standup.  ",
      },
      "team-pulse",
    );
    expect(withTaskAndDetail).toBe(
      "Approve publishing standup.\n\n" +
        'The Team Pulse agent is waiting for input under taskId "task-approve-1". ' +
        'After providing or approving the requested input, call call-agent with agent="team-pulse" and taskId="task-approve-1" (omit message) to continue this same task. Do not start a new message for this work.',
    );
    expect(isPendingA2ATaskWaitResult(withTaskAndDetail)).toBe(false);

    const withTaskNoDetail = formatInputRequiredWaitInstruction(
      "Team Pulse",
      { taskId: "task-approve-2", responseText: "   " },
      "team-pulse",
    );
    expect(withTaskNoDetail).toBe(
      'The Team Pulse agent is waiting for input under taskId "task-approve-2". ' +
        'After providing or approving the requested input, call call-agent with agent="team-pulse" and taskId="task-approve-2" (omit message) to continue this same task. Do not start a new message for this work.',
    );
    expect(isPendingA2ATaskWaitResult(withTaskNoDetail)).toBe(false);

    const noTaskWithDetail = formatInputRequiredWaitInstruction(
      "Team Pulse",
      { responseText: "Need confirmation." },
      "team-pulse",
    );
    expect(noTaskWithDetail).toBe(
      "Need confirmation.\n\n" +
        "Pending: The Team Pulse agent needs input before it can continue.",
    );
    expect(isPendingA2ATaskWaitResult(noTaskWithDetail)).toBe(false);

    const noTaskNoDetail = formatInputRequiredWaitInstruction(
      "Team Pulse",
      {},
      "team-pulse",
    );
    expect(noTaskNoDetail).toBe(
      "Pending: The Team Pulse agent needs input before it can continue.",
    );
    expect(isPendingA2ATaskWaitResult(noTaskNoDetail)).toBe(false);
  });
});
