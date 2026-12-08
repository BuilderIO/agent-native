export interface RecordingClockInput {
  paused: boolean;
  now: number;
  startedAt: number;
  accumulatedPauseMs: number;
  pausedAt: number | null;
  pauseRequestedAt: number | null;
}

export function recordingClockState({
  paused,
  now,
  startedAt,
  accumulatedPauseMs,
  pausedAt,
  pauseRequestedAt,
}: RecordingClockInput): { paused: boolean; elapsedMs: number } {
  const pauseStartedAt = pausedAt ?? pauseRequestedAt;
  const runningPauseMs = pauseStartedAt === null ? 0 : now - pauseStartedAt;
  return {
    paused,
    elapsedMs: Math.max(
      0,
      now - startedAt - accumulatedPauseMs - runningPauseMs,
    ),
  };
}
