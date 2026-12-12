export type StartedDuringStopOutcome = "cancel" | "finish-stop" | "keep";

export class RecordingStartStopState {
  private captureMayBeLive = false;
  private stopRequested = false;

  markCaptureMayBeLive(): void {
    this.captureMayBeLive = true;
  }

  get mayBeLive(): boolean {
    return this.captureMayBeLive;
  }

  requestStop(): boolean {
    this.stopRequested = true;
    return !this.captureMayBeLive;
  }

  outcomeForStarted(attemptAborted: boolean): StartedDuringStopOutcome {
    if (!this.captureMayBeLive) return attemptAborted ? "cancel" : "keep";
    return this.stopRequested || attemptAborted ? "finish-stop" : "keep";
  }
}

export function stopDuringStart(
  state: RecordingStartStopState | null,
  cancelStart: () => void,
): "cancelled" | "finishing" {
  if (state && !state.requestStop()) return "finishing";
  cancelStart();
  return "cancelled";
}

export function captureIdentityOnStartAttempt(
  current: string | null,
  recordingId: string | null,
): string | null {
  return current ?? recordingId;
}
