export type ScrollScroller = {
  clientHeight: number;
  scrollHeight: number;
  scrollTop: number;
};

export function shouldRecordListScroll(input: {
  suppressed: boolean;
  clientHeight: number;
  scrollHeight: number;
}): boolean {
  return (
    !input.suppressed &&
    input.clientHeight > 0 &&
    input.scrollHeight > input.clientHeight
  );
}

export function restoreListScroll(input: {
  saved: number;
  getScroller: () => ScrollScroller | null;
  schedule: (run: () => void) => number;
  cancel: (handle: number) => void;
  maxAttempts?: number;
}): () => void {
  const { saved, getScroller, schedule, cancel, maxAttempts = 20 } = input;
  let handle = 0;
  let attempts = 0;
  const run = () => {
    const scroller = getScroller();
    if (
      scroller &&
      scroller.clientHeight > 0 &&
      scroller.scrollHeight > scroller.clientHeight
    ) {
      scroller.scrollTop = Math.min(
        saved,
        Math.max(0, scroller.scrollHeight - scroller.clientHeight),
      );
      return;
    }
    if (attempts++ < maxAttempts) handle = schedule(run);
  };
  run();
  return () => cancel(handle);
}
