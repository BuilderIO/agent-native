const DATE_PARTS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

let formatsTimeZoneOffset: number | undefined;
let dateFormat: Intl.DateTimeFormat | undefined;
let dateTimeFormat: Intl.DateTimeFormat | undefined;

function forgetFormatsAfterTimeZoneChange() {
  const offset = new Date().getTimezoneOffset();
  if (offset === formatsTimeZoneOffset) return;
  formatsTimeZoneOffset = offset;
  dateFormat = undefined;
  dateTimeFormat = undefined;
}

function propertyDateFormat() {
  forgetFormatsAfterTimeZoneChange();
  return (dateFormat ??= new Intl.DateTimeFormat(undefined, DATE_PARTS));
}

function propertyDateTimeFormat() {
  forgetFormatsAfterTimeZoneChange();
  return (dateTimeFormat ??= new Intl.DateTimeFormat(undefined, {
    ...DATE_PARTS,
    hour: "numeric",
    minute: "2-digit",
  }));
}

/** A date as Properties show it, such as "Nov 2, 2026". */
export function formatPropertyDate(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    return propertyDateFormat().format(
      new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3]),
      ),
    );
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return propertyDateFormat().format(date);
}

/** A date and time as Properties show it, such as "Nov 2, 2026, 3:30 PM". */
export function formatPropertyDateTime(value: string) {
  const dateAndTime = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (dateAndTime) {
    return propertyDateTimeFormat().format(
      new Date(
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
  return propertyDateTimeFormat().format(date);
}
