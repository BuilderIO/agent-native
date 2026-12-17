import type { CalendarEvent } from "@shared/types";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/** Whether the entire current selection can be represented as calendar snapshots. */
export function useCalendarExportAvailability(
  selection: readonly (CalendarEvent | undefined)[],
): { available: boolean; retry: () => void } {
  let key: string | undefined;
  try {
    if (selection.length && selection.every((event) => event !== undefined)) {
      key = JSON.stringify(selection);
    }
  } catch {
    // Unserializable data is not safe to export.
  }
  const [attempt, setAttempt] = useState(0);
  const committedRetry = useRef<(() => void) | null>(null);
  const retry = useCallback(() => {
    if (key !== undefined && committedRetry.current === retry) {
      setAttempt((value) => value + 1);
    }
  }, [key]);
  useLayoutEffect(() => {
    committedRetry.current = retry;
    return () => {
      committedRetry.current = null;
    };
  }, [retry]);
  const [result, setResult] = useState<{
    key: string;
    attempt: number;
    available: boolean;
  }>();

  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);

  useEffect(() => {
    if (key === undefined) return;
    let current = true;
    // Parse the serialized selection so delayed validation cannot observe mutation.
    const events = JSON.parse(key) as CalendarEvent[];
    void import("@shared/calendar-snapshot-export")
      .then(({ calendarSnapshotsForExport }) => {
        const available = Boolean(calendarSnapshotsForExport(events));
        if (current && committedRetry.current === retry) {
          setResult({ key, attempt, available });
        }
      })
      .catch(() => {
        if (current && committedRetry.current === retry) {
          setResult({ key, attempt, available: false });
        }
      });
    return () => {
      current = false;
    };
  }, [key, attempt, retry]);

  return {
    available:
      key !== undefined &&
      result?.key === key &&
      result.attempt === attempt &&
      result.available,
    retry,
  };
}
