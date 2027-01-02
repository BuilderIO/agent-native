export const PREPARING_AFTER_COUNTDOWN_DELAY_MS = 1_500;

export interface PreparingAfterCountdown {
  done(): Promise<void>;
}

export interface PreparingOverlay {
  show(): Promise<void>;
  hide(): Promise<void>;
  onShowFailed?(error: unknown): void;
  onHideFailed?(error: unknown): void;
  delayMs?: number;
}

export function showPreparingAfterCountdown(
  countdown: Promise<unknown>,
  options: PreparingOverlay,
): PreparingAfterCountdown {
  const delayMs = options.delayMs ?? PREPARING_AFTER_COUNTDOWN_DELAY_MS;
  let finished = false;
  const isFinished = () => finished;
  let showing: Promise<void> | null = null;
  void countdown.then(
    async () => {
      if (isFinished()) return;
      await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
      if (isFinished()) return;
      showing = options.show().catch((err: unknown) => {
        console.error("[clips-recorder] showing Preparing failed:", err);
        if (isFinished()) return;
        try {
          options.onShowFailed?.(err);
        } catch (noticeErr) {
          console.error(
            "[clips-recorder] Preparing show-failure notice failed:",
            noticeErr,
          );
        }
      });
    },
    () => {},
  );
  return {
    async done() {
      finished = true;
      const pending = showing;
      if (!pending) return;
      showing = null;
      await pending;
      let lastError: unknown;
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          await options.hide();
          return;
        } catch (err) {
          lastError = err;
          console.error(
            `[clips-recorder] hiding Preparing failed (attempt ${attempt}/2):`,
            err,
          );
        }
      }
      try {
        options.onHideFailed?.(lastError);
      } catch (err) {
        console.error(
          "[clips-recorder] Preparing hide-failure notice failed:",
          err,
        );
      }
    },
  };
}
