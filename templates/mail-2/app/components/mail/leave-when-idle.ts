const POLL_MS = 100;
const GIVE_UP_MS = 8_000;

/**
 * Runs `leave` once `busy()` reports idle. A click on Back while an autosave or
 * send is in flight used to be dropped, leaving the reader on the thread; this
 * runs the leave as soon as the write settles. Returns false when the wait
 * timed out and `leave` never ran, so the caller can say so.
 */
export function leaveWhenIdle(
  busy: () => boolean,
  leave: () => void,
  { pollMs = POLL_MS, giveUpMs = GIVE_UP_MS } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const tick = () => {
      if (!busy()) {
        leave();
        resolve(true);
        return;
      }
      if (Date.now() - startedAt >= giveUpMs) {
        resolve(false);
        return;
      }
      setTimeout(tick, pollMs);
    };
    tick();
  });
}

export type LatestLeaveOutcome = "left" | "timed-out" | "superseded";

export function createLatestLeaveWhenIdle(options?: {
  pollMs?: number;
  giveUpMs?: number;
}) {
  let generation = 0;
  return async (
    busy: () => boolean,
    leave: () => void,
  ): Promise<LatestLeaveOutcome> => {
    const mine = ++generation;
    let superseded = false;
    const left = await leaveWhenIdle(
      () => mine === generation && busy(),
      () => {
        if (mine !== generation) {
          superseded = true;
          return;
        }
        leave();
      },
      options,
    );
    if (superseded) return "superseded";
    return left ? "left" : "timed-out";
  };
}
