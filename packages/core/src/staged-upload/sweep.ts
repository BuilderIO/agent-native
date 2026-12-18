import { registerRecurringSweepHandler } from "../jobs/sweep-hooks.js";
import {
  startIntervalJob,
  type IntervalJobHandle,
} from "../server/interval-job.js";
import { shouldDisableInProcessSweeps } from "../server/sweep-runtime.js";
import { sweepExpiredStagedUploads } from "./store.js";

export const STAGED_UPLOAD_SWEEP_ID = "core-staged-upload-cleanup";

const SWEEP_INTERVAL_MS = 15 * 60 * 1000;
const SWEEP_START_DELAY_MS = 30_000;
const SWEEP_TIMEOUT_MS = 5 * 60 * 1000;

let activeStop: (() => void) | undefined;

/**
 * Registers the expired-upload cleanup with the site sweep and, on
 * long-running servers, an in-process interval. Returns a function that
 * stops both; starting again before that returns the same function.
 */
export function startStagedUploadSweep(): () => void {
  if (activeStop) return activeStop;
  const unregister = registerRecurringSweepHandler(
    STAGED_UPLOAD_SWEEP_ID,
    async (context) => {
      await sweepExpiredStagedUploads(context);
    },
  );
  let job: IntervalJobHandle | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  if (!shouldDisableInProcessSweeps()) {
    startTimer = setTimeout(() => {
      startTimer = undefined;
      job = startIntervalJob(
        async (signal) => {
          await sweepExpiredStagedUploads({
            deadlineAt: Date.now() + SWEEP_TIMEOUT_MS,
            signal,
          });
        },
        {
          intervalMs: SWEEP_INTERVAL_MS,
          timeoutMs: SWEEP_TIMEOUT_MS,
          leading: true,
          onError: (error) => {
            console.warn(`[${STAGED_UPLOAD_SWEEP_ID}] sweep failed:`, error);
          },
        },
      );
    }, SWEEP_START_DELAY_MS);
    startTimer.unref();
  }
  activeStop = () => {
    activeStop = undefined;
    if (startTimer) clearTimeout(startTimer);
    startTimer = undefined;
    void job?.stop();
    job = undefined;
    unregister();
  };
  return activeStop;
}
