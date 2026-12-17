type Snapshot = { target: object; revision: number };

export function createEditorFlush() {
  let inFlight: { snapshot: Snapshot; promise: Promise<boolean> } | undefined;
  return async function flush(
    snapshot: Snapshot,
    save: () => Promise<boolean>,
    isCurrent: (snapshot: Snapshot) => boolean,
    rerun?: () => Promise<boolean>,
  ): Promise<boolean> {
    if (
      inFlight &&
      rerun &&
      (inFlight.snapshot.target !== snapshot.target ||
        inFlight.snapshot.revision !== snapshot.revision)
    ) {
      await inFlight.promise;
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      return rerun();
    }
    if (!inFlight) {
      const attempt = {
        snapshot,
        promise: Promise.resolve()
          .then(save)
          .catch((error: unknown) => {
            console.error("Calendar event editor save failed", error);
            return false;
          }),
      };
      inFlight = attempt;
      void attempt.promise.then(() => {
        if (inFlight === attempt) inFlight = undefined;
      });
    }
    const attempt = inFlight;
    const saved = await attempt.promise;
    return (
      saved &&
      attempt.snapshot.target === snapshot.target &&
      attempt.snapshot.revision === snapshot.revision &&
      isCurrent(attempt.snapshot)
    );
  };
}
