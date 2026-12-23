export interface CalendarQaFixtureSeedInput {
  anchorDate: string;
  timeZone: string;
}

export interface CalendarQaFixtureSeedResult {
  created: boolean;
  calendarCount: number;
  eventCount: number;
  refused?: "connected-account";
}

export function shouldPrepareCalendarQaFixture(
  app: string,
  readOnlyMode: boolean,
): boolean {
  return app === "calendar-2" && !readOnlyMode;
}

export async function prepareCalendarQaFixture(input: {
  now: Date;
  displayTimeZone: string | null;
  browserTimeZone: string;
  reload: () => Promise<void>;
  seed: (
    seedInput: CalendarQaFixtureSeedInput,
  ) => Promise<CalendarQaFixtureSeedResult>;
}) {
  const timeZone = input.displayTimeZone ?? input.browserTimeZone;
  const anchorDate = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(input.now);
  const result = await input.seed({ anchorDate, timeZone });
  if (result.calendarCount === 0 && result.refused !== "connected-account") {
    throw new Error("Calendar QA fixture has no available calendar");
  }
  await input.reload();
  return {
    prepared: true as const,
    anchorDate,
    timeZone,
    ...result,
  };
}
