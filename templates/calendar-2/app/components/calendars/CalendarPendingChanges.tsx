import type { PendingChangeRow } from "./calendar-pending-changes";

/**
 * The per-field change list the pending-changes confirmation shows before a user commits an edit.
 * It is display-only: the new value first, then the previous value struck through (or the "Added"
 * placeholder when the field did not exist before).
 */
export function CalendarPendingChanges({
  rows,
  title,
  addedLabel,
}: {
  rows: PendingChangeRow[];
  title: string;
  addedLabel: string;
}) {
  if (rows.length === 0) return null;
  return (
    <section
      data-testid="calendar-pending-changes"
      aria-label={title}
      className="max-h-[45vh] overflow-y-auto rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm"
    >
      <p className="mb-1 text-xs font-medium text-muted-foreground">{title}</p>
      <dl className="flex flex-col gap-0.5">
        {rows.map((row) => (
          <div
            key={row.key}
            data-testid={`calendar-pending-change-${row.key}`}
            className="flex items-baseline gap-2"
          >
            <dt className="w-28 shrink-0 text-xs text-muted-foreground">
              {row.label}
            </dt>
            <dd className="flex min-w-0 flex-1 flex-col">
              {/*
 * The current-value block is suppressed for an added field (`showCurrentValues &&
 * !added && currentValue`), so a newly added value reads as one "Added" line rather
 * than value-plus-placeholder.
 */}
              {row.current !== null && !row.added ? (
                <span
                  data-testid="calendar-pending-change-current"
                  className="whitespace-pre-wrap break-words text-foreground"
                >
                  {row.current}
                </span>
              ) : null}
              {row.previous !== null || row.added ? (
                <span
                  data-testid="calendar-pending-change-previous"
                  // Strike the previous value only when the field really changed. An ADDED field's
                  // "Added" placeholder is not a removed value, so it is not struck.
                  className={
                    row.added
                      ? "whitespace-pre-wrap break-words text-muted-foreground"
                      : "whitespace-pre-wrap break-words text-muted-foreground line-through"
                  }
                  {...(row.added ? { title: addedLabel } : {})}
                >
                  {row.previous ?? addedLabel}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
