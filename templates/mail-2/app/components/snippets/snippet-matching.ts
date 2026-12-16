import type { MailSnippet } from "./SnippetLibrary";

export const SNIPPET_PICKER_LIMIT = 5;

export interface SnippetTrigger {
  query: string;
  start: number;
  end: number;
}

function isSnippetTokenChar(ch: string): boolean {
  return (
    ch === "\uFEFF" ||
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    (ch >= "0" && ch <= "9") ||
    ch === "_" ||
    ch === "+" ||
    ch === "-"
  );
}

/** The `;name` token ending at the caret, or null when none is open. */
export function findSnippetTrigger(
  textBeforeCaret: string,
): SnippetTrigger | null {
  const semicolon = textBeforeCaret.lastIndexOf(";");
  if (semicolon === -1) return null;
  const query = textBeforeCaret.slice(semicolon + 1);
  if (query.length === 0) {
    if (semicolon > 0) {
      const prev = textBeforeCaret.charAt(semicolon - 1);
      if (!/\s/.test(prev) || prev === "\uFEFF") return null;
    }
  } else {
    let sawSpace = false;
    for (let i = 0; i < query.length; i++) {
      const ch = query.charAt(i);
      if (ch === " ") {
        if (i === 0 || sawSpace) return null;
        sawSpace = true;
      } else if (isSnippetTokenChar(ch)) {
        sawSpace = false;
      } else {
        return null;
      }
    }
  }
  const prefix = textBeforeCaret.slice(
    Math.max(0, semicolon - 3),
    semicolon + 1,
  );
  if (/(?:^|\s)tl;$/i.test(prefix)) return null;
  return {
    query,
    start: semicolon,
    end: textBeforeCaret.length,
  };
}

// Subsequence score: consecutive and word-start hits score higher; 0 = no match.
function fuzzyScore(haystack: string, needle: string): number {
  const text = haystack.toLocaleLowerCase();
  const query = needle.trim().toLocaleLowerCase();
  if (!query) return 1;
  let score = 0;
  let from = 0;
  let previous = -2;
  for (const char of query) {
    const at = text.indexOf(char, from);
    if (at === -1) return 0;
    score += at === previous + 1 ? 3 : 1;
    if (at === 0 || /[^a-z0-9]/.test(text[at - 1] ?? "")) score += 2;
    previous = at;
    from = at + 1;
  }
  return score;
}

export type SnippetLastUsed = Readonly<Record<string, string>>;

export function rankSnippets(
  snippets: readonly MailSnippet[],
  query: string,
  lastUsed: SnippetLastUsed,
): MailSnippet[] {
  const scored: Array<{ snippet: MailSnippet; score: number }> = [];
  for (const snippet of snippets) {
    let score: number;
    if (query.trim()) {
      score = fuzzyScore(
        `${snippet.name.slice(0, 200)}${snippet.sharedBy ? ` ${snippet.sharedBy}` : ""}`,
        query,
      );
    } else {
      const used = lastUsed[snippet.id];
      const usedAt = used ? new Date(used).getTime() : NaN;
      score = usedAt > 0 ? usedAt : snippet.sharedBy ? 1 : 10;
    }
    if (score > 0) scored.push({ snippet, score });
  }
  return scored
    .sort((a, b) =>
      a.score === b.score
        ? a.snippet.name.localeCompare(b.snippet.name)
        : b.score - a.score,
    )
    .map(({ snippet }) => snippet)
    .slice(0, SNIPPET_PICKER_LIMIT);
}
