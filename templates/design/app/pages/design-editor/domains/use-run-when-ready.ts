import { useCallback, useEffect, useRef } from "react";

const MAX_WAIT_MS = 15_000;

interface HeldRun {
  run: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export function useRunWhenReady({
  ready,
  scope,
  onExpired,
}: {
  ready: boolean;
  scope: string | undefined;
  onExpired: () => void;
}): (run: () => void) => void {
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;
  const heldRef = useRef<HeldRun[]>([]);

  useEffect(() => {
    if (!ready) return;
    const held = heldRef.current;
    heldRef.current = [];
    for (const { run, timer } of held) {
      clearTimeout(timer);
      run();
    }
  }, [ready]);

  useEffect(
    () => () => {
      for (const { timer } of heldRef.current) clearTimeout(timer);
      heldRef.current = [];
    },
    [scope],
  );

  return useCallback((run) => {
    if (readyRef.current) {
      run();
      return;
    }
    const timer = setTimeout(() => {
      heldRef.current = heldRef.current.filter((held) => held.timer !== timer);
      onExpiredRef.current();
    }, MAX_WAIT_MS);
    heldRef.current.push({ run, timer });
  }, []);
}
