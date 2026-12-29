import { useEffect, useRef, useState } from "react";

import { watchInView } from "./store-demo-playback";

/**
 * Drives a looping, step-based story. Steps advance while the demo is on
 * screen and not paused. With reduced motion it rests on the last step until
 * the visitor presses play.
 */
export function useDemoSteps(
  durations: readonly number[],
  {
    suspended = false,
    reducedStep = durations.length - 1,
    restartKey = 0,
  }: { suspended?: boolean; reducedStep?: number; restartKey?: number } = {},
) {
  const frameRef = useRef<HTMLDivElement>(null);
  const last = durations.length - 1;
  const [reduced, setReduced] = useState(false);
  const [active, setActive] = useState(false);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    return watchInView(el, setActive);
  }, []);

  const paused = userPaused ?? reduced;
  const live = active && !paused && !suspended;

  useEffect(() => {
    if (!live) return;
    const timer = window.setTimeout(
      () => setStep((s) => (s >= last ? 0 : s + 1)),
      durations[step],
    );
    return () => window.clearTimeout(timer);
  }, [live, step, durations, last, restartKey]);

  return {
    frameRef,
    step: reduced && userPaused === null ? reducedStep : step,
    live,
    paused,
    toggle: () => setUserPaused(!paused),
  };
}
