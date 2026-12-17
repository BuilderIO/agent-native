type Translate = (key: string, values?: Record<string, unknown>) => string;

export function formatReminderTitle(minutes: number, t: Translate): string {
  if (minutes === 0) return t("calendarStudio.reminderAtStart");
  const units = [
    [604800000, "week"],
    [86400000, "day"],
    [3600000, "hour"],
    [60000, "minute"],
  ] as const;
  let remaining = Math.round(Math.abs(minutes * 60_000));
  const parts: string[] = [];
  for (const [size, unit] of units) {
    const count = Math.floor(remaining / size);
    if (count === 0) continue;
    remaining %= size;
    const key =
      unit === "minute"
        ? "reminderMinuteUnit"
        : `reminder${unit.charAt(0).toUpperCase()}${unit.slice(1)}${count === 1 ? "Unit" : "Units"}`;
    parts.push(t(`calendarStudio.${key}`, { count }));
  }
  if (remaining || parts.length === 0) {
    parts.push(
      t("calendarStudio.reminderSecondUnit", { count: remaining / 1_000 }),
    );
  }
  return parts.join(" ");
}

export function formatReminder(minutes: number, t: Translate): string {
  const title = formatReminderTitle(minutes, t);
  return minutes === 0
    ? title
    : t("calendarStudio.reminderDurationBefore", { duration: title });
}
