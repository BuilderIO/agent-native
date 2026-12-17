export type SchedulingTimeMark = {
  date: string;
  start: string;
  end: string;
  timeZone?: string;
};

type Listener = (mark: SchedulingTimeMark) => void;

let listener: Listener | null = null;

export function claimSchedulingTimeMarks(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

function clock(minuteOfDay: number): string {
  const clamped = Math.min(minuteOfDay, 24 * 60 - 1);
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

export function markSchedulingTimeRange(range: {
  date: Date;
  hour: number;
  minute?: number | undefined;
  endMinute?: number | undefined;
  allDay?: boolean | undefined;
  timeZone?: string | undefined;
}): boolean {
  if (!listener || range.allDay) return false;
  const startMinute = range.hour * 60 + (range.minute ?? 0);
  const endMinute = range.endMinute ?? startMinute + 30;
  listener({
    date: `${range.date.getFullYear()}-${pad(range.date.getMonth() + 1)}-${pad(range.date.getDate())}`,
    start: clock(startMinute),
    end: clock(endMinute),
    ...(range.timeZone ? { timeZone: range.timeZone } : {}),
  });
  return true;
}
