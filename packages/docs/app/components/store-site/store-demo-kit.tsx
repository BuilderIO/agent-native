import { useEffect, useRef, useState } from "react";

import { apps } from "./store-content";
import { joinPlayback } from "./store-demo-playback";

export const icon = (id: string) =>
  `/store-preview/icons/${apps.find((a) => a.id === id)?.icon ?? id + ".png"}`;
export const appName = (id: string) =>
  apps.find((a) => a.id === id)?.name ?? id;

/**
 * Drives a looping, step-based story. Steps advance only while this is the most
 * centred visible demo on the page and it is not paused. With reduced motion it
 * rests on the last step until the visitor presses play. Pressing play on a
 * demo plays it right away, until the next scroll.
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
  const playback = useRef<ReturnType<typeof joinPlayback> | null>(null);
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
    const joined = joinPlayback(el, setActive);
    playback.current = joined;
    return () => {
      playback.current = null;
      joined.leave();
    };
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
    toggle: () => {
      if (paused) playback.current?.claim();
      setUserPaused(!paused);
    },
  };
}
