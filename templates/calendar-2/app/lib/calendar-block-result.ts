/**
 * What an "all events" block actually achieved, read from the counts the action returns.
 *
 * A block rule is persisted, then each attempt to copy the events can fail on its own; the action returns
 * normally with `created`, `moved`, `skipped` and `failed` even when every copy failed. The menu used to show
 * the ordinary success toast regardless, so a rule that produced NO copies read as a completed block
 * (CEN-calendar-2-044). This turns the counts into the one thing the caller must decide: say success, say
 * partial, or say it failed - and the numbers are always available to put in the message.
 */
export type CalendarBlockOutcome =
  | { kind: "success"; created: number; moved: number; skipped: number }
  | {
      kind: "partial";
      created: number;
      moved: number;
      skipped: number;
      failed: number;
    }
  | { kind: "failed"; failed: number }
  // A response with none of the count keys confirms nothing, so it must never read as success.
  | { kind: "unknown" };

export function classifyCalendarBlockResult(
  result: unknown,
): CalendarBlockOutcome {
  const record =
    result && typeof result === "object"
      ? (result as Record<string, unknown>)
      : {};
  const count = (key: string): number => {
    const value = record[key];
    return typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.floor(value)
      : 0;
  };
  const created = count("created");
  const moved = count("moved");
  const skipped = count("skipped");
  const failed = count("failed");
  const hasCounts = ["created", "moved", "skipped", "failed"].some(
    (key) => typeof record[key] === "number",
  );
  if (!hasCounts) return { kind: "unknown" };
  const done = created + moved;
  if (failed === 0) return { kind: "success", created, moved, skipped };
  if (done === 0) return { kind: "failed", failed };
  return { kind: "partial", created, moved, skipped, failed };
}
