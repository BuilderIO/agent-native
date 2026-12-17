type CalendarSnapshotExport = typeof import("@shared/calendar-snapshot-export");

// The export module measures the file it would produce, which pulls in an HTML
// parser; a static import puts that parser on calendar-2's first paint and over
// its client graph budget. Load it after first paint and read it once ready.
let loaded: CalendarSnapshotExport | undefined;
let loading: Promise<CalendarSnapshotExport> | undefined;

export function loadCalendarSnapshotExport(): Promise<CalendarSnapshotExport> {
  loading ??= import("@shared/calendar-snapshot-export").then(
    (module) => (loaded = module),
    (error: unknown) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}

/** The export module once it has loaded; until then export is not offered. */
export function loadedCalendarSnapshotExport():
  | CalendarSnapshotExport
  | undefined {
  if (!loaded) loadCalendarSnapshotExport().catch(() => undefined);
  return loaded;
}
