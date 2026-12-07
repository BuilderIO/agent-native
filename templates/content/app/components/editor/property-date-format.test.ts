import { afterEach, describe, expect, it } from "vitest";

import {
  formatPropertyDate,
  formatPropertyDateTime,
} from "./property-date-format";

const DATE_PARTS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

const DATE_TIME_PARTS: Intl.DateTimeFormatOptions = {
  ...DATE_PARTS,
  hour: "numeric",
  minute: "2-digit",
};

const TIME_ZONE_CHANGES: [string, string][] = [
  ["America/Bogota", "America/New_York"],
  ["America/Los_Angeles", "America/New_York"],
];

const previousTimeZone = process.env.TZ;

afterEach(() => {
  if (previousTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = previousTimeZone;
});

function shownLocally(parts: Intl.DateTimeFormatOptions, date: Date) {
  return new Intl.DateTimeFormat(undefined, parts).format(date);
}

describe("property date formats", () => {
  it.each(TIME_ZONE_CHANGES)(
    "keeps a date on its own day when the time zone changes from %s to %s",
    (from, to) => {
      for (const timeZone of [from, to]) {
        process.env.TZ = timeZone;
        expect(formatPropertyDate("2026-12-06")).toBe(
          shownLocally(DATE_PARTS, new Date(2026, 11, 6)),
        );
        expect(formatPropertyDate("2026-07-01")).toBe(
          shownLocally(DATE_PARTS, new Date(2026, 6, 1)),
        );
      }
    },
  );

  it.each(TIME_ZONE_CHANGES)(
    "keeps a date and time at its own hour when the time zone changes from %s to %s",
    (from, to) => {
      for (const timeZone of [from, to]) {
        process.env.TZ = timeZone;
        expect(formatPropertyDateTime("2026-12-06T09:30")).toBe(
          shownLocally(DATE_TIME_PARTS, new Date(2026, 11, 6, 9, 30)),
        );
        expect(formatPropertyDateTime("2026-07-01T09:30")).toBe(
          shownLocally(DATE_TIME_PARTS, new Date(2026, 6, 1, 9, 30)),
        );
      }
    },
  );

  it("shows a moment written with its time zone in the local time zone", () => {
    for (const timeZone of ["America/New_York", "Asia/Tokyo"]) {
      process.env.TZ = timeZone;
      const moment = new Date("2026-12-07T02:30:00Z");
      expect(formatPropertyDate("2026-12-07T02:30:00Z")).toBe(
        shownLocally(DATE_PARTS, moment),
      );
      expect(formatPropertyDateTime("Mon, 07 Dec 2026 02:30:00 GMT")).toBe(
        shownLocally(DATE_TIME_PARTS, moment),
      );
    }
  });
});
