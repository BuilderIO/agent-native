import { useCallback, useLayoutEffect, useRef } from "react";

export function useStableHandler<Args extends unknown[], Result>(
  handler: (...args: Args) => Result,
): (...args: Args) => Result;
export function useStableHandler<Args extends unknown[], Result>(
  handler: ((...args: Args) => Result) | undefined,
): ((...args: Args) => Result) | undefined;
export function useStableHandler<Args extends unknown[], Result>(
  handler: ((...args: Args) => Result) | undefined,
): ((...args: Args) => Result) | undefined {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  const stable = useCallback((...args: Args): Result => {
    const current = latest.current;
    if (!current) throw new Error("Stable handler called without a handler.");
    return current(...args);
  }, []);
  return handler ? stable : undefined;
}
