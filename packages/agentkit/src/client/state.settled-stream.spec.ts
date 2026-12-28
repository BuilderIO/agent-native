import { expect, it } from "vitest";

import type { AgentEvent } from "../protocol/index.js";
import { createAgentThreadState, reduceAgentEvent } from "./state.js";

it("projects a stopped run's stream tail in sequence and still rejects gaps", () => {
  const event = (sequence: number) => ({
    id: `event-${sequence}`,
    sequence,
    threadId: "thread-1",
    runId: "run-1",
    occurredAt: "2026-08-29T00:00:00.000Z",
  });
  const running = reduceAgentEvent(createAgentThreadState("thread-1"), {
    ...event(1),
    type: "run.started",
  });
  const stopped = {
    ...running,
    runs: {
      "run-1": { id: "run-1", status: "cancelled" as const, lastSequence: 1 },
    },
    activeRunIds: [],
  };
  const cancelled = (sequence: number): AgentEvent => ({
    ...event(sequence),
    type: "run.status",
    status: "cancelled",
  });
  expect(() => reduceAgentEvent(stopped, cancelled(3))).toThrow(
    /must be contiguous; expected 2 after 1, received 3/u,
  );
  expect(
    reduceAgentEvent(stopped, {
      ...event(2),
      type: "message.created",
      message: { id: "late", role: "assistant", parts: [] },
    }),
  ).toBe(stopped);
  const updated = reduceAgentEvent(reduceAgentEvent(stopped, cancelled(2)), {
    ...event(3),
    type: "run.cancelled",
  });
  expect(updated.events.map(({ sequence }) => sequence)).toEqual([1, 2, 3]);
  expect(updated.runs["run-1"]).toMatchObject({
    status: "cancelled",
    lastSequence: 3,
  });
});
