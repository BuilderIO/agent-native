import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { useEffect, useRef } from "react";

export const CALENDAR_RESUME_REFRESH_MIN_AGE_MS = 15 * 1000;

export function useCalendarResumeRefresh(input: {
  enabled: boolean;
  lastReadAt: number;
  onResume: () => void;
}): void {
  const onResumeRef = useRef(input.onResume);
  onResumeRef.current = input.onResume;
  const lastReadAtRef = useRef(input.lastReadAt);
  lastReadAtRef.current = input.lastReadAt;
  const lastResumeAtRef = useRef(0);
  const { enabled } = input;
  useEffect(() => {
    if (!enabled) return;
    const resume = () => {
      if (isSurfaceHidden()) return;
      const now = Date.now();
      const freshest = Math.max(lastReadAtRef.current, lastResumeAtRef.current);
      if (now - freshest < CALENDAR_RESUME_REFRESH_MIN_AGE_MS) return;
      lastResumeAtRef.current = now;
      onResumeRef.current();
    };
    const removeVisibilityListener = addSurfaceVisibilityListener(resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      removeVisibilityListener();
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [enabled]);
}
