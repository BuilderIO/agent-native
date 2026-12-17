export interface CalendarEventWriteQueue {
  enqueue<T>(eventIds: readonly string[], run: () => Promise<T>): Promise<T>;
  idle(): Promise<void>;
}

export function createCalendarEventWriteQueue(): CalendarEventWriteQueue {
  const tails = new Map<string, Promise<void>>();

  return {
    async idle() {
      while (tails.size > 0) await Promise.all([...tails.values()]);
    },
    enqueue<T>(eventIds: readonly string[], run: () => Promise<T>): Promise<T> {
      const keys = [...new Set(eventIds.filter((id) => id.length > 0))];
      if (keys.length === 0) return run();

      const prior = keys
        .map((key) => tails.get(key))
        .filter((promise): promise is Promise<void> => promise !== undefined);

      let release: (() => void) | undefined;
      const done = new Promise<void>((resolve) => {
        release = resolve;
      });
      for (const key of keys) {
        tails.set(key, done);
      }

      const execute = async (): Promise<T> => {
        if (prior.length > 0) {
          await Promise.all(prior);
        }
        try {
          return await run();
        } finally {
          for (const key of keys) {
            if (tails.get(key) === done) {
              tails.delete(key);
            }
          }
          release?.();
        }
      };

      return execute();
    },
  };
}

export function createOwnEventTitleHistory(limit: number) {
  const sent = new Map<string, string[]>();
  return function withOwnTitles<
    T extends { eventId?: string; title?: string; expectedTitles?: string[] },
  >(input: T): T {
    const { eventId, title, expectedTitles } = input;
    if (!eventId || title === undefined) return input;
    const own = sent.get(eventId) ?? [];
    sent.set(
      eventId,
      [title, ...own.filter((value) => value !== title)].slice(0, limit),
    );
    if (!expectedTitles) return input;
    return {
      ...input,
      expectedTitles: [...new Set([...expectedTitles, ...own])].slice(0, limit),
    };
  };
}
