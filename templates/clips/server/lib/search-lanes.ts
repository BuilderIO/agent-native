/**
 * What recording and meeting search share for reading Clips' text through the
 * core search index: the word lane each index answers, the meaning lane, and
 * how the two merge. Access stays with each search: the index only proposes
 * candidates, and every result passes the search's own access rules.
 */
import {
  indexedSearchSql,
  parseSearchQuery,
  prepareSearchIndex,
  reciprocalRankFusion,
  searchQueryNeedles,
  searchSemanticIndex,
  SearchTermTooLongError,
  semanticSearcherAudienceIds,
  type IndexedSearchSql,
  type ParsedSearchQuery,
  type SearchableResourceRegistration,
  type SemanticSearchUnavailableReason,
} from "@agent-native/core/search";
import { getRequestOrgId } from "@agent-native/core/server/request-context";

/**
 * How many results from each lane are merged: the depth Content's
 * question-search bake-off measured. Word matches past it follow the merged
 * results.
 */
export const LANE_DEPTH = 20;
/** Meaning matches read per index, so enough remain after access checks. */
export const SEMANTIC_CANDIDATES = 40;

/** Why a search is answered by scanning text, as search did before the index. */
export type WordIndexSkipReason =
  | "empty-query"
  | "term-too-long"
  | "index-not-ready";

/** Why a search is answered by words alone before the meaning lane is asked. */
export type SemanticSkipReason =
  | WordIndexSkipReason
  | "words-mode"
  | "operators"
  | "no-user";

/** Whether the meaning lane ran for a search, and why not when it didn't. */
export type SemanticSearchStatus =
  | { status: "used" }
  | { status: "off" }
  | { status: "unavailable"; reason: SemanticSearchUnavailableReason }
  | { status: "skipped"; reason: SemanticSkipReason };

export type MatchedBy = "words" | "meaning" | "both";

export type IndexedWordSearch<
  T extends readonly SearchableResourceRegistration[],
> =
  | {
      ready: true;
      parsed: ParsedSearchQuery;
      sql: { [K in keyof T]: IndexedSearchSql };
    }
  | { ready: false; reason: WordIndexSkipReason };

/**
 * The word search each index answers, when every one is complete and current
 * and the query fits them. Otherwise the reason not, and the caller scans its
 * tables as search did before the index.
 */
export async function indexedWordSearch<
  const T extends readonly SearchableResourceRegistration[],
>(query: string, registrations: T): Promise<IndexedWordSearch<T>> {
  const parsed = parseSearchQuery(query);
  if (parsed.empty) return { ready: false, reason: "empty-query" };
  let byIndex: IndexedSearchSql[];
  try {
    // raw-sql-ok: indexedSearchSql binds each of the query's terms as a parameter.
    byIndex = registrations.map((registration) =>
      indexedSearchSql({ registration, query: parsed }),
    );
  } catch (error) {
    if (error instanceof SearchTermTooLongError) {
      return { ready: false, reason: "term-too-long" };
    }
    throw error;
  }
  const states = await Promise.all(
    registrations.map((registration) => prepareSearchIndex(registration)),
  );
  if (!states.every((state) => state.ready)) {
    return { ready: false, reason: "index-not-ready" };
  }
  return {
    ready: true,
    parsed,
    sql: byIndex as { [K in keyof T]: IndexedSearchSql },
  };
}

/**
 * Each index's match for any word the query excludes, or null when it
 * excludes none. An index applies a query's exclusions to its own text only,
 * so a recording whose title passes but whose transcript holds an excluded
 * word would still be found by its title; a search drops those results with
 * these matches, on the text the searcher may read.
 */
export function excludedWordSearch<
  const T extends readonly SearchableResourceRegistration[],
>(
  parsed: ParsedSearchQuery,
  registrations: T,
): { [K in keyof T]: IndexedSearchSql } | null {
  if (!parsed.negatives.length) return null;
  const anyExcluded: ParsedSearchQuery = {
    groups: [
      { terms: parsed.negatives.map((term) => ({ ...term, negated: false })) },
    ],
    negatives: [],
    empty: false,
  };
  return registrations.map((registration) =>
    indexedSearchSql({ registration, query: anyExcluded }),
  ) as { [K in keyof T]: IndexedSearchSql };
}

/**
 * Quotes, OR, excluded words and intitle: ask for exact words, so those
 * searches match words only.
 */
export function usesSearchOperators(parsed: ParsedSearchQuery): boolean {
  return (
    parsed.negatives.length > 0 ||
    parsed.groups.some(
      (group) =>
        group.terms.length > 1 ||
        group.terms.some((term) => term.phrase || term.titleOnly),
    )
  );
}

export interface MeaningHit {
  id: string;
  score: number;
}

/**
 * What each index holds closest in meaning to the query, among what the
 * current user's audiences may see, best first. Hits aren't access checked:
 * the caller keeps only those the searcher may open. The status says when the
 * lane couldn't answer, and search answers by words alone.
 */
export async function meaningSearch<
  const T extends readonly SearchableResourceRegistration[],
>(
  query: string,
  registrations: T,
  userEmail: string | null | undefined,
): Promise<{
  status: SemanticSearchStatus;
  hits: { [K in keyof T]: MeaningHit[] };
}> {
  const none = registrations.map(() => []) as unknown as {
    [K in keyof T]: MeaningHit[];
  };
  if (!userEmail) {
    return { status: { status: "skipped", reason: "no-user" }, hits: none };
  }
  const orgId = getRequestOrgId();
  const audienceIds = semanticSearcherAudienceIds({
    userEmail,
    orgIds: orgId ? [orgId] : [],
  });
  const results = await Promise.all(
    registrations.map((registration) =>
      searchSemanticIndex(registration, {
        query,
        audienceIds,
        limit: SEMANTIC_CANDIDATES,
      }),
    ),
  );
  const unavailable = results.find((result) => result.status === "unavailable");
  const status: SemanticSearchStatus = results.some(
    (result) => result.status === "used",
  )
    ? { status: "used" }
    : unavailable?.status === "unavailable"
      ? { status: "unavailable", reason: unavailable.reason }
      : { status: "off" };
  return {
    status,
    hits: results.map((result) =>
      result.status === "used" ? result.hits : [],
    ) as unknown as { [K in keyof T]: MeaningHit[] },
  };
}

/**
 * Meaning hits from several indexes as one list, best first, each id once at
 * its best score. Every index is embedded by the same model, so their scores
 * compare.
 */
export function bestMeaningIds(lists: readonly MeaningHit[][]): string[] {
  const best = new Map<string, number>();
  for (const hit of lists.flat()) {
    best.set(hit.id, Math.max(best.get(hit.id) ?? -Infinity, hit.score));
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

/**
 * Word and meaning matches merged by reciprocal rank, as Content merges them,
 * followed by the word matches past `LANE_DEPTH`. A result titled exactly as
 * searched stays first, as it does in words alone. `matchedBy` says how each
 * result matched among all the matches given, and `omitted` counts the
 * meaning-only matches past `LANE_DEPTH` left out.
 */
export function fuseMatches(
  wordIds: readonly string[],
  meaningIds: readonly string[],
  exactTitleIds: readonly string[],
): { ids: string[]; matchedBy: Map<string, MatchedBy>; omitted: number } {
  const words = wordIds.slice(0, LANE_DEPTH);
  const meaning = meaningIds.slice(0, LANE_DEPTH);
  const ranked = (ids: readonly string[]) =>
    ids.map((id, index) => ({ key: id, value: id, score: ids.length - index }));
  const fused = reciprocalRankFusion(
    { words: ranked(words), meaning: ranked(meaning) },
    { rankConstant: 60, limit: words.length + meaning.length },
  );
  const exact = exactTitleIds.filter((id) => words.includes(id));
  const ids = [
    ...exact,
    ...fused
      .map((candidate) => candidate.key)
      .filter((id) => !exact.includes(id)),
  ];
  const seen = new Set(ids);
  for (const id of wordIds.slice(LANE_DEPTH)) {
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  const byWords = new Set(wordIds);
  const byMeaning = new Set(meaningIds);
  const matchedBy = new Map<string, MatchedBy>(
    ids.map((id) => [
      id,
      byWords.has(id) && byMeaning.has(id)
        ? "both"
        : byWords.has(id)
          ? "words"
          : "meaning",
    ]),
  );
  const omitted = meaningIds.filter((id) => !seen.has(id)).length;
  return { ids, matchedBy, omitted };
}

/** A title or query as the exact-title rule compares them. */
export function normalizedTitle(text: string | null | undefined): string {
  return (text ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

/** The words a snippet looks for: the query's terms, or the whole query. */
export function snippetNeedles(
  query: string,
  parsed: ParsedSearchQuery | null,
): string[] {
  const needles = (parsed ? searchQueryNeedles(parsed) : [])
    .map((needle) => needle.trim())
    .filter(Boolean);
  return needles.length ? needles : [query];
}

const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

/**
 * Where `needle` first starts a word in `lower`, as the index matches body
 * text, or -1. Both are already lowercase.
 */
function wordStartIndex(lower: string, needle: string): number {
  let index = lower.indexOf(needle);
  while (index !== -1) {
    if (index === 0 || !WORD_CHARACTER.test(lower.charAt(index - 1)))
      return index;
    index = lower.indexOf(needle, index + 1);
  }
  return -1;
}

/**
 * Where in `text` the first of `needles` starts, ignoring case: at the start
 * of a word if any does, since body text matches from word starts, otherwise
 * anywhere, since titles and summaries match mid-word.
 */
function firstNeedle(
  text: string,
  needles: readonly string[],
): { index: number; length: number } | null {
  const lower = text.toLowerCase();
  const earliest = (find: (needle: string) => number) => {
    let found: { index: number; length: number } | null = null;
    for (const needle of needles) {
      const index = find(needle.toLowerCase());
      if (index !== -1 && (!found || index < found.index)) {
        found = { index, length: needle.length };
      }
    }
    return found;
  };
  return (
    earliest((needle) => wordStartIndex(lower, needle)) ??
    earliest((needle) => lower.indexOf(needle))
  );
}

/**
 * `radius` characters either side of the first needle in `text`, with
 * ellipses where it's cut, or null when no needle appears.
 */
export function needleSnippet(
  text: string | null | undefined,
  needles: readonly string[],
  radius: number,
): string | null {
  if (!text) return null;
  const found = firstNeedle(text, needles);
  if (!found) return null;
  const start = Math.max(0, found.index - radius);
  const end = Math.min(text.length, found.index + found.length + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}

/** How many of `needles` start a word in `text`, ignoring case. */
export function needleCount(text: string, needles: readonly string[]): number {
  const lower = text.toLowerCase();
  return needles.filter(
    (needle) => wordStartIndex(lower, needle.toLowerCase()) !== -1,
  ).length;
}
