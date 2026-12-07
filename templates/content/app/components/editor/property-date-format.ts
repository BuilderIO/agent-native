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
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return propertyDateFormat().format(new Date(year, month - 1, day));
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return propertyDateFormat().format(date);
}

/** A date and time as Properties show it, such as "Nov 2, 2026, 3:30 PM". */
export function formatPropertyDateTime(value: string) {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    const [datePart, timePart] = value.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hour, minute] = timePart.split(":").map(Number);
    return propertyDateTimeFormat().format(
      new Date(year, month - 1, day, hour, minute),
    );
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return propertyDateTimeFormat().format(date);
}
