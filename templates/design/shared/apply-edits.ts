import {
  editRemovedTextMessage,
  findEditThatRemovedText,
  findTargetedMatches,
} from "@agent-native/core/shared";

export interface DesignEdit {
  search: string;
  replace: string;
}

export interface ApplyEditsResult {
  content: string;
  applied: number;
}

export class ApplyEditConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApplyEditConflictError";
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + 1);
  }
  return count;
}

export function applyOneEdit(
  content: string,
  edit: DesignEdit,
  index = 0,
): string {
  const { search, replace } = edit;
  if (typeof search !== "string" || search.length === 0) {
    throw new Error(`Edit ${index + 1}: "search" must be a non-empty string.`);
  }
  if (typeof replace !== "string") {
    throw new Error(`Edit ${index + 1}: "replace" must be a string.`);
  }

  const exact = countOccurrences(content, search);
  if (exact === 1) return content.split(search).join(replace);

  // Lookahead so self-overlapping hits ("aa" in "aaa") count as ambiguous
  // instead of silently editing the first one.
  const re = new RegExp(
    `(?=(${escapeRegExp(search).replace(/\s+/g, "\\s+")}))`,
    "g",
  );
  const matches = Array.from(content.matchAll(re));
  const flexible = matches.length;
  if (flexible > 1 || exact > 1) {
    const detail =
      exact > 1
        ? `${exact} places (exact) and ${flexible} places (whitespace-insensitive)`
        : `${flexible} places (whitespace-insensitive)`;
    throw new ApplyEditConflictError(
      `Edit ${index + 1}: "search" matched ${detail}${matchLinesHint(content, re)} — add more surrounding context so it matches exactly one location.`,
    );
  }
  const only = matches[0];
  if (only?.index !== undefined && only[1] !== undefined) {
    return `${content.slice(0, only.index)}${replace}${content.slice(only.index + only[1].length)}`;
  }

  throw new ApplyEditConflictError(
    `Edit ${index + 1}: search text was not found in the file.${nearMissHint(content, search)} Read the current file (get-design-snapshot) and copy the exact text you want to change.`,
  );
}

const MAX_LISTED_MATCH_LINES = 8;

function matchLinesHint(content: string, re: RegExp | null): string {
  if (!re) return "";
  const lines: number[] = [];
  let total = 0;
  for (const match of content.matchAll(re)) {
    total += 1;
    if (lines.length < MAX_LISTED_MATCH_LINES) {
      lines.push(content.slice(0, match.index).split("\n").length);
    }
  }
  const more = total > lines.length ? `, +${total - lines.length} more` : "";
  return ` (starting at line ${lines.join(", ")}${more})`;
}

function nearMissHint(content: string, search: string): string {
  const result = findTargetedMatches(content, search);
  if (result.ok || result.reason !== "not_found") return "";
  const lines = (kind: "escaped" | "whitespaceOnly") =>
    result.candidates
      .filter((c) => c[kind])
      .map((c) => c.line)
      .join(", ");
  const escaped = lines("escaped");
  if (escaped) {
    return ` It has backslash escapes such as \\n where the file has real line breaks, tabs, or quotes (line ${escaped}): send the real characters in both search and replace.`;
  }
  const whitespace = lines("whitespaceOnly");
  return whitespace
    ? ` The file has this text with different whitespace at line ${whitespace}.`
    : "";
}

export function applyEditsInOrder(
  content: string,
  edits: DesignEdit[],
  applyOne: (content: string, edit: DesignEdit, index: number) => string,
): ApplyEditsResult {
  let next = content;
  const contentBeforeEachEdit: string[] = [];
  edits.forEach((edit, i) => {
    contentBeforeEachEdit.push(next);
    try {
      next = applyOne(next, edit, i);
    } catch (error) {
      if (!(error instanceof ApplyEditConflictError)) throw error;
      const removerIndex = next.includes(edit.search)
        ? null
        : findEditThatRemovedText(contentBeforeEachEdit, edit.search);
      if (removerIndex === null) throw error;
      throw new ApplyEditConflictError(editRemovedTextMessage(i, removerIndex));
    }
  });
  return { content: next, applied: edits.length };
}

export function applyEdits(
  content: string,
  edits: DesignEdit[],
): ApplyEditsResult {
  return applyEditsInOrder(content, edits, applyOneEdit);
}
