import type { CalendarVisibilityUpdate } from "@shared/calendar-visibility";

type Entry = { id: number; updates: CalendarVisibilityUpdate[] };
export class VisibilityQueue {
  private baseline: Map<string, boolean>;
  private pending: Entry[] = [];
  private nextId = 0;
  constructor(calendars: CalendarVisibilityUpdate[]) {
    this.baseline = new Map(
      calendars.map(({ calendarId, visible }) => [calendarId, visible]),
    );
  }
  enqueue(updates: CalendarVisibilityUpdate[]): number {
    const id = ++this.nextId;
    this.pending.push({ id, updates });
    return id;
  }
  settle(id: number, success: boolean): void {
    const first = this.pending[0];
    if (!first || first.id !== id)
      throw new Error("Calendar visibility writes must settle in order.");
    this.pending.shift();
    if (success)
      for (const { calendarId, visible } of first.updates)
        this.baseline.set(calendarId, visible);
  }
  isIdle(): boolean {
    return this.pending.length === 0;
  }
  current(): Map<string, boolean> {
    const result = new Map(this.baseline);
    for (const { updates } of this.pending)
      for (const { calendarId, visible } of updates)
        result.set(calendarId, visible);
    return result;
  }
}

export function isVisibilityOwnerCurrent<T>(
  owner: string,
  currentOwner: string | null,
  state: T,
  currentState: T | null,
): boolean {
  return owner === currentOwner && state === currentState;
}

export async function refreshVisibilityWhenIdle(
  state: { queue: VisibilityQueue; tail: Promise<void> },
  isCurrent: () => boolean,
  refresh: () => Promise<void>,
  apply: () => void,
  clear: () => void,
): Promise<void> {
  await state.tail;
  if (!isCurrent() || !state.queue.isIdle()) return;
  try {
    await refresh();
  } catch (error) {
    apply();
    throw error;
  }
  if (isCurrent()) {
    if (state.queue.isIdle()) clear();
    else apply();
  }
}

export function scheduleVisibilityWrite(
  state: { queue: VisibilityQueue; tail: Promise<void> },
  id: number,
  isCurrent: () => boolean,
  write: () => Promise<void>,
  apply: () => void,
): Promise<void> {
  const result = state.tail.then(async () => {
    if (!isCurrent())
      throw new Error("Calendar owner changed before the visibility write.");
    apply();
    await write();
  });
  state.tail = result.then(
    () => {
      state.queue.settle(id, true);
      apply();
    },
    () => {
      state.queue.settle(id, false);
      apply();
    },
  );
  return result;
}

export class VisibilityWriteRefreshError extends Error {
  readonly errors: readonly [unknown, unknown];

  constructor(writeError: unknown, refreshError: unknown) {
    super("Calendar visibility write and refresh both failed.");
    this.name = "VisibilityWriteRefreshError";
    this.errors = [writeError, refreshError];
  }
}

export async function finishVisibilityWrite(
  result: Promise<void>,
  refresh: () => Promise<void>,
): Promise<void> {
  try {
    await result;
  } catch (writeError) {
    try {
      await refresh();
    } catch (refreshError) {
      throw new VisibilityWriteRefreshError(writeError, refreshError);
    }
    throw writeError;
  }
  await refresh();
}
