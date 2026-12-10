import { describe, expect, it } from "vitest";

import { recordingClockState } from "./recording-clock";

const recording = {
  startedAt: 1_000,
  accumulatedPauseMs: 0,
  pausedAt: null,
  pauseRequestedAt: null,
};

describe("recordingClockState", () => {
  it("counts recording time while nothing is paused", () => {
    expect(
      recordingClockState({ ...recording, paused: false, now: 11_000 }),
    ).toEqual({ paused: false, elapsedMs: 10_000 });
  });

  it("freezes as soon as a pause is requested", () => {
    const pausing = { ...recording, paused: true, pauseRequestedAt: 11_000 };

    expect(recordingClockState({ ...pausing, now: 11_500 }).elapsedMs).toBe(
      10_000,
    );
    expect(recordingClockState({ ...pausing, now: 30_000 }).elapsedMs).toBe(
      10_000,
    );
  });

  it("keeps the clock frozen while a resume is in flight", () => {
    const resuming = { ...recording, paused: false, pausedAt: 11_000 };

    expect(recordingClockState({ ...resuming, now: 30_000 })).toEqual({
      paused: false,
      elapsedMs: 10_000,
    });
    expect(recordingClockState({ ...resuming, now: 30_400 }).elapsedMs).toBe(
      10_000,
    );
  });

  it("keeps the clock frozen when resume comes before a pending pause applies", () => {
    expect(
      recordingClockState({
        ...recording,
        paused: false,
        pauseRequestedAt: 11_000,
        now: 11_300,
      }),
    ).toEqual({ paused: false, elapsedMs: 10_000 });
  });

  it("runs again from where it froze once the resume is applied", () => {
    expect(
      recordingClockState({
        ...recording,
        paused: false,
        accumulatedPauseMs: 19_000,
        now: 32_000,
      }).elapsedMs,
    ).toBe(12_000);
  });
});
