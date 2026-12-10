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

let writtenDateFormat: Intl.DateTimeFormat | undefined;
let writtenDateTimeFormat: Intl.DateTimeFormat | undefined;

/** A date as Properties show it, such as "Nov 2, 2026". */
export function formatPropertyDate(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    writtenDateFormat ??= new Intl.DateTimeFormat(undefined, {
      ...DATE_PARTS,
      timeZone: "UTC",
    });
    return writtenDateFormat.format(
      Date.UTC(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3]),
      ),
    );
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, DATE_PARTS).format(date);
}

/** A date and time as Properties show it, such as "Nov 2, 2026, 3:30 PM". */
export function formatPropertyDateTime(value: string) {
  const dateAndTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (dateAndTime) {
    writtenDateTimeFormat ??= new Intl.DateTimeFormat(undefined, {
      ...DATE_TIME_PARTS,
      timeZone: "UTC",
    });
    return writtenDateTimeFormat.format(
      Date.UTC(
        Number(dateAndTime[1]),
        Number(dateAndTime[2]) - 1,
        Number(dateAndTime[3]),
        Number(dateAndTime[4]),
        Number(dateAndTime[5]),
      ),
    );
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, DATE_TIME_PARTS).format(date);
}
