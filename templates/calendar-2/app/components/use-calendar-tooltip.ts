import { useEffect, useRef, useState } from "react";

export function useCalendarTooltip() {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedule = (next: boolean, delay: number) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (delay === 0) setOpen(next);
    else
      timer.current = setTimeout(() => {
        timer.current = null;
        setOpen(next);
      }, delay);
  };
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  return { open, schedule };
}
