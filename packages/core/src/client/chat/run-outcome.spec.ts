import type { AgentEvent } from "@agent-native/agentkit/protocol";
import { describe, expect, it } from "vitest";

import {
  BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
  BACKGROUND_FUNCTION_WALL_MS,
} from "../../app-config/run-lifecycle-invariants.js";
import {
  LEGACY_RUN_CODES,
  MAX_SUBSCRIBE_FAILURES,
  RUN_OUTCOMES,
  RUN_SIGNED_OUT_MESSAGE,
  RUN_UNVERIFIED_MESSAGE,
  decideAfterStreamClosed,
  runOutcomeForCode,
  runOutcomeOfEvents,
  transition,
  type RunPhase,
  type RunPhaseEvent,
  type RunAuthorityRead,
  type ServerRunState,
  type StreamClosedContext,
} from "./run-outcome.js";

const context = (
  overrides: Partial<StreamClosedContext> = {},
): StreamClosedContext => ({
  runId: "run-1",
  quietReads: 0,
  subscribeFailures: 0,
  nowMs: 1_000_000,
  ...overrides,
});

const read = (state: ServerRunState): RunAuthorityRead => ({
  kind: "read",
  state,
});

const DRAINED = { runId: "run-1", attempts: 3 };

describe("run lifecycle transitions", () => {
  const error = { code: "stale_run", message: "interrupted" };
  const cases: { name: string; events: RunPhaseEvent[]; expected: RunPhase }[] =
    [
      {
        name: "closed stream and successor",
        events: [
          { type: "streamEnded" },
          { type: "streamOpened" },
          { type: "terminal" },
        ],
        expected: { type: "terminal" },
      },
      {
        name: "failed stream and retry",
        events: [{ type: "streamFailed" }, { type: "streamOpened" }],
        expected: { type: "streaming" },
      },
      {
        name: "held interruption and successor",
        events: [
          { type: "interrupted", error },
          { type: "followSuccessor" },
          { type: "streamOpened" },
        ],
        expected: { type: "streaming" },
      },
      {
        name: "held interruption without successor",
        events: [{ type: "interrupted", error }, { type: "terminal" }],
        expected: { type: "terminal" },
      },
      {
        name: "connection continuation",
        events: [
          { type: "awaitContinuation", streamClosed: true },
          { type: "continuationResumed" },
        ],
        expected: { type: "streaming" },
      },
      {
        name: "failed cancel restores interruption",
        events: [
          { type: "interrupted", error },
          { type: "cancelStarted" },
          { type: "cancelFailed" },
        ],
        expected: { type: "holdingInterruption", error },
      },
      {
        name: "failed cancel restores pause",
        events: [
          { type: "awaitContinuation", streamClosed: false },
          { type: "cancelStarted" },
          { type: "cancelFailed" },
        ],
        expected: { type: "awaitingContinuation", streamClosed: false },
      },
      {
        name: "competing terminal does not release a pending cancellation",
        events: [{ type: "cancelStarted" }, { type: "terminal" }],
        expected: { type: "cancelling", previous: { type: "streaming" } },
      },
      {
        name: "failed cancel restores the previous phase after a competing terminal",
        events: [
          { type: "cancelStarted" },
          { type: "terminal" },
          { type: "cancelFailed" },
        ],
        expected: { type: "streaming" },
      },
      {
        name: "successful cancel becomes terminal",
        events: [{ type: "cancelStarted" }, { type: "cancelSucceeded" }],
        expected: { type: "terminal" },
      },
      {
        name: "dispose wins over late cancellation",
        events: [
          { type: "cancelStarted" },
          { type: "dispose" },
          { type: "cancelFailed" },
          { type: "streamOpened" },
          { type: "terminal" },
        ],
        expected: { type: "disposed" },
      },
      {
        name: "terminal ignores late continuation",
        events: [
          { type: "terminal" },
          { type: "awaitContinuation", streamClosed: true },
          { type: "continuationResumed" },
        ],
        expected: { type: "terminal" },
      },
    ];
  it.each(cases)("$name", ({ events, expected }) => {
    expect(events.reduce<RunPhase>(transition, { type: "streaming" })).toEqual(
      expected,
    );
  });
});

describe("run outcome codes", () => {
  it("maps every legacy 'the agent stopped' code into the closed outcome set", () => {
    // The incident codes users reported as one state: "the agent stopped / is
    // stuck". Each must stay mapped; a code the table forgets is a type error.
    const reported = [
      "agent_run_stream_ended",
      "stream_ended",
      "action_not_started",
      "background_run_lost",
      "run_budget_exhausted",
      "aborted_abort_check_unavailable",
      "connection_error",
      "run_stream_failed",
      "run_timeout",
      "builder_gateway_stream_ended",
      "thread_not_found",
      "interrupted_before_reporting",
      "run_slot_busy",
    ];
    for (const code of reported) {
      expect(LEGACY_RUN_CODES).toContain(code);
    }
    for (const code of LEGACY_RUN_CODES) {
      expect(RUN_OUTCOMES).toContain(runOutcomeForCode(code));
    }
    expect(RUN_OUTCOMES.length).toBeLessThanOrEqual(6);
  });

  it("keeps a still-working thread out of the failure outcomes", () => {
    expect(runOutcomeForCode("run_slot_busy")).toBe("running");
    expect(runOutcomeForCode("background_continuation_dispatch_deferred")).toBe(
      "running",
    );
    expect(runOutcomeForCode("run_subscription_poll_failed")).toBe(
      "unverified",
    );
  });

  it("classifies a server-confirmed stream cut as interrupted", () => {
    expect(runOutcomeForCode("agent_run_stream_ended")).toBe("interrupted");
  });

  it("reports an unmapped code as a real failure, never a success", () => {
    expect(runOutcomeForCode("provider_auth_failed")).toBe("failed");
    expect(runOutcomeForCode(undefined)).toBe("failed");
  });

  it("classifies abort codes by who stopped the run", () => {
    expect(runOutcomeForCode("aborted_user")).toBe("stopped");
    expect(runOutcomeForCode("aborted_user_stuck_cancel")).toBe("stopped");
    expect(runOutcomeForCode("aborted_no_progress")).toBe("interrupted");
    expect(runOutcomeForCode("aborted_adapter-dispose")).toBe("interrupted");
  });

  it("reads the outcome a protocol event log shows", () => {
    const failed = {
      type: "run.failed",
      error: { code: "stale_run", message: "stopped" },
    } as AgentEvent;
    expect(runOutcomeOfEvents([])).toBe("running");
    expect(runOutcomeOfEvents([failed])).toBe("interrupted");
    expect(runOutcomeOfEvents([{ type: "run.completed" } as AgentEvent])).toBe(
      "succeeded",
    );
    expect(runOutcomeOfEvents([{ type: "run.cancelled" } as AgentEvent])).toBe(
      "stopped",
    );
  });
});

describe("decideAfterStreamClosed", () => {
  it("never ends a run the server cannot be reached about", () => {
    for (const quietReads of [0, 1, 5, 50]) {
      const decision = decideAfterStreamClosed(
        { kind: "unreachable", error: new TypeError("Failed to fetch") },
        context({ quietReads, waitingSinceMs: 0 }),
      );
      expect(decision.type).toBe("wait");
    }
  });

  it("never ends a run the server says is running, and follows its successor", () => {
    expect(
      decideAfterStreamClosed(
        read({ status: "running", runId: "run-1" }),
        context({ quietReads: 3, drain: DRAINED }),
      ),
    ).toMatchObject({ type: "resubscribe", runId: "run-1", drain: false });
    expect(
      decideAfterStreamClosed(
        read({ status: "running", runId: "run-2", turnId: "turn-1" }),
        context({ quietReads: 3 }),
      ),
    ).toEqual({
      type: "resubscribe",
      runId: "run-2",
      turnId: "turn-1",
      delayMs: 0,
      drain: false,
    });
  });

  it("re-reads a terminal run once to receive the server's own terminal event", () => {
    for (const status of [
      "completed",
      "errored",
      "aborted",
      "truncated",
    ] as const) {
      expect(
        decideAfterStreamClosed(
          read({ status, runId: "run-1", terminalReason: null }),
          context(),
        ),
      ).toMatchObject({ type: "resubscribe", runId: "run-1", drain: true });
    }
  });

  it("retries reading a finished run's stream a bounded number of times", () => {
    const completed = read({
      status: "completed",
      runId: "run-1",
      terminalReason: "done",
    });
    const attempt = (attempts: number) =>
      decideAfterStreamClosed(
        completed,
        context({ drain: { runId: "run-1", attempts } }),
      );
    expect(attempt(1)).toMatchObject({
      type: "resubscribe",
      drain: true,
      delayMs: 250,
    });
    expect(attempt(2)).toMatchObject({ type: "resubscribe", drain: true });
    // oracle-change: a completed run whose terminal event never arrived is unverified, not succeeded
    expect(attempt(3)).toMatchObject({
      type: "terminal",
      outcome: "unverified",
      error: { code: "run_events_incomplete", message: RUN_UNVERIFIED_MESSAGE },
    });
  });

  it("keeps lease loss terminal when the stream ended without its warning", () => {
    expect(
      decideAfterStreamClosed(
        read({
          status: "aborted",
          runId: "run-1",
          terminalReason: "aborted:execution_lease_lost",
        }),
        context({ drain: DRAINED }),
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: {
        code: "aborted_execution_lease_lost",
        message:
          "The agent run stopped because the server lost track of it. Unsaved output may be missing.",
        retryable: false,
      },
    });
  });

  it("ends a drained run with the server's recorded outcome", () => {
    const drained = context({ drain: DRAINED });
    expect(
      decideAfterStreamClosed(
        read({
          status: "aborted",
          runId: "run-1",
          terminalReason: "aborted:user",
        }),
        drained,
      ),
    ).toEqual({ type: "terminal", outcome: "stopped" });
    expect(
      decideAfterStreamClosed(
        read({
          status: "errored",
          runId: "run-1",
          terminalReason: "error:provider_auth_failed",
        }),
        drained,
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "failed",
      error: { code: "provider_auth_failed", retryable: false },
    });
    expect(
      decideAfterStreamClosed(
        read({
          status: "errored",
          runId: "run-1",
          terminalReason: "error:stale_run",
        }),
        drained,
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "stale_run", retryable: true },
    });
    expect(
      decideAfterStreamClosed(
        read({
          status: "aborted",
          runId: "run-1",
          terminalReason: "aborted:auto_stuck_retry",
        }),
        drained,
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "aborted_auto_stuck_retry" },
    });
  });

  it("waits for a continuation's successor before reporting the chunk as interrupted", () => {
    const truncated = read({
      status: "truncated",
      runId: "run-1",
      terminalReason: "run_timeout",
    });
    const startedAt = 1_000_000;
    expect(
      decideAfterStreamClosed(
        truncated,
        context({ drain: DRAINED, nowMs: startedAt }),
      ),
    ).toMatchObject({ type: "wait" });
    expect(
      decideAfterStreamClosed(
        truncated,
        context({
          drain: DRAINED,
          waitingSinceMs: startedAt,
          nowMs: startedAt + BACKGROUND_FUNCTION_WALL_HEADROOM_MS - 1,
        }),
      ),
    ).toMatchObject({ type: "wait" });
    expect(
      decideAfterStreamClosed(
        truncated,
        context({
          drain: DRAINED,
          waitingSinceMs: startedAt,
          nowMs: startedAt + BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
        }),
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "run_timeout", retryable: true },
    });
    expect(
      decideAfterStreamClosed(
        read({
          status: "aborted",
          runId: "run-1",
          terminalReason: "aborted:run_timeout",
        }),
        context({ drain: DRAINED }),
      ),
    ).toMatchObject({ type: "wait" });
  });

  it("backs off a successor whose event stream would not open, then stops following it as unverified", () => {
    const successor = read({ status: "running", runId: "run-2" });
    const delays = [0, 1, 2, 3].map(
      (subscribeFailures) =>
        (
          decideAfterStreamClosed(
            successor,
            context({ subscribeFailures }),
          ) as {
            delayMs: number;
          }
        ).delayMs,
    );
    expect(delays).toEqual([0, 250, 500, 1_000]);
    const exhausted = decideAfterStreamClosed(
      successor,
      context({ subscribeFailures: MAX_SUBSCRIBE_FAILURES }),
    );
    expect(exhausted).toMatchObject({
      type: "terminal",
      outcome: "unverified",
      error: {
        code: "run_events_unreachable",
        message: RUN_UNVERIFIED_MESSAGE,
        retryable: true,
      },
    });
    expect(runOutcomeForCode("run_events_unreachable")).toBe("unverified");
  });

  it("keeps following a running background run whose stream will not open until its wall deadline", () => {
    const startedAt = 1_000_000;
    const deadline =
      startedAt +
      BACKGROUND_FUNCTION_WALL_MS -
      BACKGROUND_FUNCTION_WALL_HEADROOM_MS;
    const background = read({
      status: "running",
      runId: "run-1",
      startedAt,
      dispatchMode: "background-processing",
    });
    const exhausted = { subscribeFailures: MAX_SUBSCRIBE_FAILURES };

    expect(
      decideAfterStreamClosed(
        background,
        context({ ...exhausted, nowMs: deadline - 1 }),
      ),
    ).toMatchObject({ type: "resubscribe", runId: "run-1", delayMs: 15_000 });
    expect(
      decideAfterStreamClosed(
        background,
        context({ ...exhausted, nowMs: deadline }),
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "unverified",
      error: { code: "run_events_unreachable" },
    });
    // Without a start time, or for a foreground run, the usual budget applies.
    for (const state of [
      { dispatchMode: "background-processing" },
      { startedAt, dispatchMode: "foreground" },
    ]) {
      expect(
        decideAfterStreamClosed(
          read({ status: "running", runId: "run-1", ...state }),
          context({ ...exhausted, nowMs: deadline - 1 }),
        ),
      ).toMatchObject({ type: "terminal", outcome: "unverified" });
    }
  });

  it("ends as unverified when the server refuses to say how the run is doing", () => {
    expect(
      decideAfterStreamClosed({ kind: "refused", status: 401 }, context()),
    ).toMatchObject({
      type: "terminal",
      outcome: "unverified",
      error: { code: "run_state_unreadable", message: RUN_SIGNED_OUT_MESSAGE },
    });
    for (const refusal of [{ status: 403 }, { status: 400 }, {}]) {
      expect(
        decideAfterStreamClosed({ kind: "refused", ...refusal }, context()),
      ).toMatchObject({
        type: "terminal",
        outcome: "unverified",
        error: {
          code: "run_state_unreadable",
          message: RUN_UNVERIFIED_MESSAGE,
        },
      });
    }
    expect(runOutcomeForCode("run_state_unreadable")).toBe("unverified");
  });

  it("reports a run the server has no record of as interrupted, with the server's code", () => {
    expect(
      decideAfterStreamClosed(read({ status: "missing" }), context()),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "run_record_missing", retryable: true },
    });
  });
});

describe("continuing a turn the server stopped at its time limit", () => {
  const timeLimit = (dispatchMode: string): RunAuthorityRead =>
    read({
      status: "truncated",
      runId: "run-1",
      turnId: "turn-1",
      dispatchMode,
      terminalReason: "run_timeout",
    });
  const canContinue = (
    asked: ReadonlyMap<string, "auto_continue_cap_reached" | null> = new Map(),
  ) => ({ autoContinue: { asked } });

  it("continues a foreground time-limit stop at once, in the same turn", () => {
    expect(
      decideAfterStreamClosed(
        timeLimit("foreground"),
        context({ drain: DRAINED, ...canContinue() }),
      ),
    ).toEqual({ type: "continue", runId: "run-1", turnId: "turn-1" });
  });

  it("gives a run the server can still hand off its successor grace first", () => {
    for (const dispatchMode of [
      "background-processing",
      "foreground-self-chain",
    ]) {
      expect(
        decideAfterStreamClosed(
          timeLimit(dispatchMode),
          context({ drain: DRAINED, ...canContinue() }),
        ),
      ).toMatchObject({ type: "wait" });
      expect(
        decideAfterStreamClosed(
          timeLimit(dispatchMode),
          context({
            drain: DRAINED,
            waitingSinceMs: 1_000_000,
            nowMs: 1_000_000 + BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
            ...canContinue(),
          }),
        ),
      ).toEqual({ type: "continue", runId: "run-1", turnId: "turn-1" });
    }
  });

  it("never continues after an error, a stop, a cancellation, or a credential or rate limit", () => {
    for (const state of [
      { status: "errored", terminalReason: "run_timeout" },
      { status: "errored", terminalReason: "error:credits-limit-daily" },
      { status: "errored", terminalReason: "error:provider_rate_limited" },
      { status: "errored", terminalReason: "missing_api_key" },
      { status: "aborted", terminalReason: "aborted:user" },
      { status: "aborted", terminalReason: "aborted:protocol-cancel" },
      { status: "truncated", terminalReason: "rate_limited" },
      { status: "truncated", terminalReason: "loop_limit" },
      { status: "truncated", terminalReason: "stream_ended" },
    ] as const) {
      const decision = decideAfterStreamClosed(
        read({
          ...state,
          runId: "run-1",
          turnId: "turn-1",
          dispatchMode: "foreground",
        }),
        context({
          drain: DRAINED,
          waitingSinceMs: 1_000_000,
          nowMs: 1_000_000 + BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
          ...canContinue(),
        }),
      );
      expect(decision.type, JSON.stringify(state)).toBe("terminal");
    }
  });

  it("ends a turn the server refused to continue as stopped with Continue available", () => {
    expect(
      decideAfterStreamClosed(
        timeLimit("foreground"),
        context({
          drain: DRAINED,
          ...canContinue(new Map([["run-1", "auto_continue_cap_reached"]])),
        }),
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "auto_continue_cap_reached", retryable: true },
    });
  });

  it("asks once per stopped run, then reports it like any unfinished handoff", () => {
    const asked = canContinue(new Map([["run-1", null]]));
    expect(
      decideAfterStreamClosed(
        timeLimit("foreground"),
        context({ drain: DRAINED, ...asked }),
      ),
    ).toMatchObject({ type: "wait" });
    expect(
      decideAfterStreamClosed(
        timeLimit("foreground"),
        context({
          drain: DRAINED,
          waitingSinceMs: 1_000_000,
          nowMs: 1_000_000 + BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
          ...asked,
        }),
      ),
    ).toMatchObject({
      type: "terminal",
      outcome: "interrupted",
      error: { code: "run_timeout" },
    });
  });

  it("keeps the old outcome for a reader that cannot continue a turn", () => {
    expect(
      decideAfterStreamClosed(
        timeLimit("foreground"),
        context({ drain: DRAINED }),
      ),
    ).toMatchObject({ type: "wait" });
  });
});
