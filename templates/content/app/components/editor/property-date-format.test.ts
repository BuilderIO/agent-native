import { afterEach, describe, expect, it } from "vitest";

import {
  formatPropertyDate,
  formatPropertyDateTime,
} from "./property-date-format";

const previousTimeZone = process.env.TZ;

afterEach(() => {
  if (previousTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = previousTimeZone;
});

function localDate(...parts: [number, number, number, number?, number?]) {
  const [year, monthIndex, day, hour = 0, minute = 0] = parts;
  return new Date(year, monthIndex, day, hour, minute);
}

describe("property date formats", () => {
  it("keeps a date on its own day after the time zone changes", () => {
    process.env.TZ = "America/Los_Angeles";
    expect(formatPropertyDate("2026-12-06")).toBe(
      new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(localDate(2026, 11, 6)),
    );

    process.env.TZ = "America/New_York";
    expect(formatPropertyDate("2026-12-06")).toBe(
      new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(localDate(2026, 11, 6)),
    );
  });

  it("keeps a date and time at its own hour after the time zone changes", () => {
    const dateTimeParts: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    };
    process.env.TZ = "America/Los_Angeles";
    expect(formatPropertyDateTime("2026-12-06T09:30")).toBe(
      new Intl.DateTimeFormat(undefined, dateTimeParts).format(
        localDate(2026, 11, 6, 9, 30),
      ),
    );

    process.env.TZ = "America/New_York";
    expect(formatPropertyDateTime("2026-12-06T09:30")).toBe(
      new Intl.DateTimeFormat(undefined, dateTimeParts).format(
        localDate(2026, 11, 6, 9, 30),
      ),
    );
  });
});
