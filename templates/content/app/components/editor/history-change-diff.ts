import type {
  DocumentHistoryChange,
  DocumentHistoryPageState,
} from "@shared/document-history";

export interface HistoryChangeSpan {
  before: DocumentHistoryPageState;
  after: DocumentHistoryPageState;
}

export function historyChangeSpans(
  changes: readonly DocumentHistoryChange[],
): HistoryChangeSpan[] {
  const spans: HistoryChangeSpan[] = [];
  let last: HistoryChangeSpan | undefined;
  for (const { before, after } of changes) {
    if (
      last &&
      last.after.title === before.title &&
      last.after.content === before.content
    ) {
      last.after = after;
    } else {
      last = { before, after };
      spans.push(last);
    }
  }
  return spans;
}
