export function createCalendarReadTiming() {
  const started = performance.now();
  const durations: Record<string, number> = {};
  return {
    async measure<T>(step: string, read: () => Promise<T>): Promise<T> {
      const start = performance.now();
      try {
        return await read();
      } finally {
        durations[step] = Math.round(performance.now() - start);
      }
    },
    finish(outcome: "success" | "error") {
      console.info(
        JSON.stringify({
          event: "calendar.list_events.timing",
          outcome,
          totalMs: Math.round(performance.now() - started),
          durationsMs: durations,
        }),
      );
    },
  };
}

export type CalendarReadTiming = ReturnType<typeof createCalendarReadTiming>;
