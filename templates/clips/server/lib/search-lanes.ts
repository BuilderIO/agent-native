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
import { and, sql, type SQL } from "drizzle-orm";

export const LANE_DEPTH = 20;
export const SEMANTIC_CANDIDATES = 40;

export type WordIndexSkipReason =
  | "empty-query"
  | "term-too-long"
  | "index-not-ready";

export type SemanticSkipReason =
  | WordIndexSkipReason
  | "words-mode"
  | "operators"
  | "no-user";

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

export function withoutExcludedWords(
  excluded: IndexedSearchSql,
  from?: { source: SQL; where: SQL | undefined },
): SQL {
  if (!from) {
    return sql`not exists (select 1 from ${excluded.join} where ${excluded.match})`;
  }
  return sql`not exists (select 1 from ${from.source} inner join ${excluded.join} on ${excluded.on} where ${and(from.where, excluded.match) ?? excluded.match})`;
}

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

export function bestMeaningIds(lists: readonly MeaningHit[][]): string[] {
  const best = new Map<string, number>();
  for (const hit of lists.flat()) {
    best.set(hit.id, Math.max(best.get(hit.id) ?? -Infinity, hit.score));
  }
  return [...best.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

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

export function normalizedTitle(text: string | null | undefined): string {
  return (text ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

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

function wordStartIndex(lower: string, needle: string): number {
  let index = lower.indexOf(needle);
  while (index !== -1) {
    if (index === 0 || !WORD_CHARACTER.test(lower.charAt(index - 1)))
      return index;
    index = lower.indexOf(needle, index + 1);
  }
  return -1;
}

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

export function needleCount(text: string, needles: readonly string[]): number {
  const lower = text.toLowerCase();
  return needles.filter(
    (needle) => wordStartIndex(lower, needle.toLowerCase()) !== -1,
  ).length;
}
