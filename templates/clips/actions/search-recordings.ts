import { defineAction } from "@agent-native/core";
import { buildDeepLink } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  recordingSearchIndex,
  transcriptSearchIndex,
} from "../server/db/search.js";
import {
  agentRecordingAccessFilter,
  isAgentRecordingCaller,
} from "../server/lib/agent-recording-access.js";
import { listingThumbnailUrl } from "../server/lib/player-thumbnail-url.js";
import {
  liveRecordingComments,
  reviewComments,
  storedVideoTimestampMs,
} from "../server/lib/recording-comments.js";
import { recordingExpiryQuery } from "../server/lib/recording-expiry-query.js";
import { ownerEmailMatches } from "../server/lib/recordings.js";
import {
  bestMeaningIds,
  excludedWordSearch,
  fuseMatches,
  indexedWordSearch,
  LANE_DEPTH,
  meaningSearch,
  needleCount,
  needleSnippet,
  normalizedTitle,
  snippetNeedles,
  usesSearchOperators,
  type SemanticSearchStatus,
} from "../server/lib/search-lanes.js";
import { buildCaseInsensitiveSearchPattern } from "./search-recordings-utils.js";

const SNIPPET_RADIUS = 80;

/** The indexes recording search reads, in the order their lanes come back. */
const SEARCH_INDEXES = [recordingSearchIndex, transcriptSearchIndex] as const;

type RecordingMatchPanel = "transcript" | "comments" | null;

function playerPath(
  recordingId: string,
  options: { matchMs?: number | null; matchPanel?: RecordingMatchPanel } = {},
): string {
  const params = new URLSearchParams();
  if (typeof options.matchMs === "number" && Number.isFinite(options.matchMs)) {
    params.set("t", Math.max(0, Math.floor(options.matchMs / 1000)).toString());
  }
  if (options.matchPanel) params.set("panel", options.matchPanel);
  const query = params.toString();
  return `/r/${encodeURIComponent(recordingId)}${query ? `?${query}` : ""}`;
}

function recordingDeepLink(
  recordingId: string,
  options: { matchMs?: number | null; matchPanel?: RecordingMatchPanel } = {},
): string {
  return buildDeepLink({
    app: "clips",
    view: "recording",
    params: {
      recordingId,
      ...(typeof options.matchMs === "number" &&
      Number.isFinite(options.matchMs)
        ? { t: Math.max(0, Math.floor(options.matchMs / 1000)) }
        : {}),
      ...(options.matchPanel ? { panel: options.matchPanel } : {}),
    },
    to: playerPath(recordingId, options),
  });
}

function buildSnippet(fullText: string, query: string): string | null {
  if (!fullText || !query) return null;
  const lower = fullText.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) return null;
  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(fullText.length, idx + query.length + SNIPPET_RADIUS);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < fullText.length ? "…" : "";
  return `${prefix}${fullText.slice(start, end)}${suffix}`;
}

function parseSegments(raw: string | null | undefined) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((seg) => ({
        startMs: Number(seg?.startMs ?? 0),
        endMs: Number(seg?.endMs ?? seg?.startMs ?? 0),
        text: String(seg?.text ?? ""),
      }))
      .filter((seg) => Number.isFinite(seg.startMs) && seg.text.trim());
  } catch {
    return [];
  }
}

function transcriptMatch(
  fullText: string,
  segmentsJson: string | null | undefined,
  query: string,
): { snippet: string | null; matchMs: number | null } {
  const q = query.toLowerCase();
  for (const segment of parseSegments(segmentsJson)) {
    if (segment.text.toLowerCase().includes(q)) {
      return {
        snippet: buildSnippet(segment.text, query) ?? segment.text,
        matchMs: Math.max(0, Math.floor(segment.startMs)),
      };
    }
  }

  return { snippet: buildSnippet(fullText, query), matchMs: null };
}

/**
 * The moment a transcript matched the index's words: the first segment with
 * the most of the query's words, since the index matches every word anywhere
 * in a transcript, not only side by side.
 */
function transcriptNeedleMatch(
  fullText: string,
  segmentsJson: string | null | undefined,
  needles: readonly string[],
): { snippet: string | null; matchMs: number | null } {
  let best: { text: string; startMs: number; count: number } | null = null;
  for (const segment of parseSegments(segmentsJson)) {
    const count = needleCount(segment.text, needles);
    if (count > (best?.count ?? 0)) {
      best = { text: segment.text, startMs: segment.startMs, count };
      if (count === needles.length) break;
    }
  }
  if (best) {
    return {
      snippet: needleSnippet(best.text, needles, SNIPPET_RADIUS) ?? best.text,
      matchMs: Math.max(0, Math.floor(best.startMs)),
    };
  }
  return {
    snippet: needleSnippet(fullText, needles, SNIPPET_RADIUS),
    matchMs: null,
  };
}

/** Where a kind of match ranks among word matches when the index answers. */
function wordGroup(matchType: string): number {
  if (matchType.startsWith("title-")) return 0;
  return matchType === "transcript" ? 1 : 2;
}

export default defineAction({
  description:
    "Search recordings by title, description, transcript text, or comments, including recordings in the caller's Trash. Best matches come first; among equally good ones, recordings the caller owns or watched recently. By default a plain query also finds recordings by meaning, so a question finds the call where it was discussed in other words: such results have matchType 'meaning' and open at the start. When meaning search ran, each result's matchedBy says whether it matched by words, meaning, or both, and semanticSearch says whether meaning was used and why not. Pass mode 'words' to match words only; \"quoted phrases\", OR between words, -excluded words and intitle:word always match words only. Transcript and comment matches include timestamps for jumping to the matching moment. Public/unlisted recordings are searchable only when owned by or previously viewed by the current user. Read-only search: to filter the Library UI to matching clips call navigate with view='library' and search='<query>', or call navigate with view='recording' and recordingId to open a single matching clip.",
  schema: z.object({
    query: z.string().min(1).describe("Search text"),
    limit: z.coerce.number().int().min(1).max(100).default(30),
    mode: z
      .enum(["hybrid", "words"])
      .default("hybrid")
      .describe(
        "hybrid (default) finds recordings by meaning as well as words; words matches words only",
      ),
  }),
  mcpApp: { compactCatalog: true },
  http: { method: "GET" },
  mcpScript: "read",
  run: async (args, ctx) => {
    const db = getDb();
    const recordingAccess = {
      agentOnly: isAgentRecordingCaller(ctx?.caller),
      ...(ctx?.userEmail === undefined ? {} : { userEmail: ctx.userEmail }),
    };
    const userEmail = ctx?.userEmail ?? getRequestUserEmail();
    const ownerFilter = userEmail
      ? ownerEmailMatches(schema.recordings.ownerEmail, userEmail)
      : sql`false`;
    const expiry = recordingExpiryQuery(userEmail);
    const expiryNeedsRepair = expiry.needsRepair;
    const lifecycleFilter = sql`case when ${ownerFilter} then true else
      ${schema.recordings.trashedAt} is null and ${expiry.available}
    end`;
    const access = () =>
      agentRecordingAccessFilter(
        schema.recordings,
        schema.recordingShares,
        schema.recordingViewers,
        recordingAccess,
      );
    // A public recording's password hides its transcript from everyone but
    // its owner.
    const transcriptAllowed = or(
      ownerFilter,
      ne(schema.recordings.visibility, "public"),
      isNull(schema.recordings.password),
      eq(schema.recordings.password, ""),
    );
    const recordingColumns = {
      id: schema.recordings.id,
      title: schema.recordings.title,
      description: schema.recordings.description,
      thumbnailUrl: schema.recordings.thumbnailUrl,
      kind: schema.recordings.kind,
      mediaUpdatedAt: schema.recordings.mediaUpdatedAt,
      trashedAt: schema.recordings.trashedAt,
      expiryNeedsRepair,
      durationMs: schema.recordings.durationMs,
      ownerEmail: schema.recordings.ownerEmail,
      visibility: schema.recordings.visibility,
      createdAt: schema.recordings.createdAt,
      updatedAt: schema.recordings.updatedAt,
    };

    // The core index answers when it is complete and current and the query
    // fits it; otherwise search scans recordings as it did before the index.
    const indexed = await indexedWordSearch(args.query, SEARCH_INDEXES);
    const skipMeaning: SemanticSearchStatus | null = !indexed.ready
      ? { status: "skipped", reason: indexed.reason }
      : args.mode === "words"
        ? { status: "skipped", reason: "words-mode" }
        : usesSearchOperators(indexed.parsed)
          ? { status: "skipped", reason: "operators" }
          : null;
    // The meaning lane runs beside the word lanes, never before them.
    const meaningPending = skipMeaning
      ? null
      : meaningSearch(args.query, SEARCH_INDEXES, userEmail);
    const needles = indexed.ready
      ? snippetNeedles(args.query, indexed.parsed)
      : [args.query];

    // Among equally good matches, the caller's own and recently watched
    // recordings first, then the most recently updated.
    const viewerEmail = userEmail?.trim().toLowerCase() || null;
    const lastViewedByMe = viewerEmail
      ? sql`(select max(${schema.recordingViewers.lastViewedAt}) from ${schema.recordingViewers}
          where ${schema.recordingViewers.recordingId} = ${schema.recordings.id}
            and lower(${schema.recordingViewers.viewerEmail}) = ${viewerEmail})`
      : null;
    const signalOrder: SQL[] = lastViewedByMe
      ? [
          sql`case when ${ownerFilter} or ${lastViewedByMe} is not null then 1 else 0 end desc`,
          sql`${lastViewedByMe} desc nulls last`,
          desc(schema.recordings.updatedAt),
        ]
      : [desc(schema.recordings.updatedAt)];

    const pattern = buildCaseInsensitiveSearchPattern(args.query);
    const [recordingSearch, transcriptSearch] = indexed.ready
      ? indexed.sql
      : [null, null];
    // Through the index each lane reads at least as deep as the merge with
    // meaning matches ranks, whatever the page size.
    const laneLimit = indexed.ready
      ? Math.max(args.limit, LANE_DEPTH)
      : args.limit;

    const recMatches = await (recordingSearch
      ? db
          .select(recordingColumns)
          .from(schema.recordings)
          .innerJoin(recordingSearch.join, recordingSearch.on)
          .where(and(access(), lifecycleFilter, recordingSearch.match))
          .orderBy(...recordingSearch.orderBy, ...signalOrder)
          .limit(laneLimit)
      : db
          .select(recordingColumns)
          .from(schema.recordings)
          .where(
            and(
              access(),
              lifecycleFilter,
              sql`(lower(${schema.recordings.title}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.recordings.description}) LIKE ${pattern} ESCAPE '\\')`,
            ),
          )
          .limit(args.limit));

    const transcriptColumns = {
      recordingId: schema.recordingTranscripts.recordingId,
      fullText: schema.recordingTranscripts.fullText,
      segmentsJson: schema.recordingTranscripts.segmentsJson,
      ...recordingColumns,
    };
    const transcriptRows = await (transcriptSearch
      ? db
          .select(transcriptColumns)
          .from(schema.recordingTranscripts)
          .innerJoin(
            schema.recordings,
            eq(schema.recordingTranscripts.recordingId, schema.recordings.id),
          )
          .innerJoin(transcriptSearch.join, transcriptSearch.on)
          .where(
            and(
              access(),
              lifecycleFilter,
              transcriptAllowed,
              transcriptSearch.match,
            ),
          )
          .orderBy(...transcriptSearch.orderBy, ...signalOrder)
          .limit(laneLimit)
      : db
          .select(transcriptColumns)
          .from(schema.recordingTranscripts)
          .innerJoin(
            schema.recordings,
            eq(schema.recordingTranscripts.recordingId, schema.recordings.id),
          )
          .where(
            and(
              access(),
              lifecycleFilter,
              transcriptAllowed,
              sql`lower(${schema.recordingTranscripts.fullText}) LIKE ${pattern} ESCAPE '\\'`,
            ),
          )
          .limit(args.limit));

    const commentRows = await db
      .select({
        recordingId: reviewComments.resourceId,
        content: reviewComments.body,
        anchorJson: reviewComments.anchorJson,
        ...recordingColumns,
      })
      .from(reviewComments)
      .innerJoin(
        schema.recordings,
        eq(reviewComments.resourceId, schema.recordings.id),
      )
      .where(
        and(
          liveRecordingComments(),
          access(),
          lifecycleFilter,
          or(
            ownerFilter,
            and(
              eq(schema.recordings.enableComments, true),
              or(
                ne(schema.recordings.visibility, "public"),
                isNull(schema.recordings.password),
                eq(schema.recordings.password, ""),
              ),
            ),
          ),
          sql`lower(${reviewComments.body}) LIKE ${pattern} ESCAPE '\\'`,
        ),
      )
      .limit(laneLimit);

    const transcriptMatches = transcriptRows.map((r) => ({
      recordingId: r.recordingId,
      ...(indexed.ready
        ? transcriptNeedleMatch(r.fullText, r.segmentsJson, needles)
        : transcriptMatch(r.fullText, r.segmentsJson, args.query)),
    }));
    const transcriptRecordings = transcriptRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      thumbnailUrl: listingThumbnailUrl(r),
      trashedAt: r.trashedAt,
      durationMs: r.durationMs,
      ownerEmail: r.ownerEmail,
      visibility: r.visibility,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
    const commentRecordings = commentRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      thumbnailUrl: listingThumbnailUrl(r),
      trashedAt: r.trashedAt,
      durationMs: r.durationMs,
      ownerEmail: r.ownerEmail,
      visibility: r.visibility,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      snippet: buildSnippet(r.content, args.query) ?? r.content,
      matchMs: Math.max(0, Math.floor(storedVideoTimestampMs(r.anchorJson))),
    }));

    const transcriptById = new Map<
      string,
      { snippet: string | null; matchMs: number | null }
    >();
    for (const t of transcriptMatches) {
      if (t.recordingId) {
        transcriptById.set(t.recordingId, {
          snippet: t.snippet,
          matchMs: t.matchMs,
        });
      }
    }

    const merged = new Map<string, any>();
    for (const r of recMatches) {
      merged.set(r.id, {
        ...r,
        thumbnailUrl: listingThumbnailUrl(r),
        matchType: "title-description",
        snippet: indexed.ready
          ? needleSnippet(r.description, needles, SNIPPET_RADIUS)
          : buildSnippet(r.description, args.query),
        matchMs: null,
        matchPanel: null,
      });
    }
    for (const r of transcriptRecordings) {
      const existing = merged.get(r.id);
      const match = transcriptById.get(r.id);
      const snippet = match?.snippet ?? null;
      if (existing) {
        existing.matchType = "title-transcript";
        existing.snippet = snippet;
        existing.matchMs = match?.matchMs ?? null;
        existing.matchPanel = "transcript";
      } else {
        merged.set(r.id, {
          ...r,
          matchType: "transcript",
          snippet,
          matchMs: match?.matchMs ?? null,
          matchPanel: "transcript",
        });
      }
    }
    for (const r of commentRecordings) {
      const existing = merged.get(r.id);
      if (existing) {
        if (existing.matchPanel !== "transcript") {
          existing.matchType =
            existing.matchType === "title-description"
              ? "title-comment"
              : "comment";
          existing.snippet = r.snippet;
          existing.matchMs = r.matchMs;
          existing.matchPanel = "comments";
        }
      } else {
        merged.set(r.id, {
          ...r,
          matchType: "comment",
          matchPanel: "comments",
        });
      }
    }

    // A recording found by its title is still left out when its transcript
    // holds an excluded word the searcher may read, and the other way round.
    const excluded = indexed.ready
      ? excludedWordSearch(indexed.parsed, SEARCH_INDEXES)
      : null;
    if (excluded && merged.size) {
      const [recordingExcluded, transcriptExcluded] = excluded;
      const candidateIds = [...merged.keys()];
      const excludedRows = await Promise.all([
        db
          .select({ id: schema.recordings.id })
          .from(schema.recordings)
          .innerJoin(recordingExcluded.join, recordingExcluded.on)
          .where(
            and(
              inArray(schema.recordings.id, candidateIds),
              recordingExcluded.match,
            ),
          ),
        db
          .select({ id: schema.recordings.id })
          .from(schema.recordingTranscripts)
          .innerJoin(
            schema.recordings,
            eq(schema.recordingTranscripts.recordingId, schema.recordings.id),
          )
          .innerJoin(transcriptExcluded.join, transcriptExcluded.on)
          .where(
            and(
              inArray(schema.recordings.id, candidateIds),
              transcriptAllowed,
              transcriptExcluded.match,
            ),
          ),
      ]);
      for (const row of excludedRows.flat()) merged.delete(row.id);
    }

    const byRecency = (
      a: { updatedAt?: string | null },
      b: { updatedAt?: string | null },
    ) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
    let results = indexed.ready
      ? // Title and description matches in the index's order, then transcript
        // matches in its order, then comment matches, newest first. Sorting
        // is stable, so each lane keeps its order.
        Array.from(merged.values()).sort(
          (a, b) =>
            wordGroup(a.matchType) - wordGroup(b.matchType) ||
            (wordGroup(a.matchType) === 2 ? byRecency(a, b) : 0),
        )
      : Array.from(merged.values()).sort((a, b) => {
          const order: Partial<Record<string, number>> = {
            "title-description": 0,
            "title-transcript": 1,
            "title-comment": 2,
            transcript: 3,
            comment: 4,
          };
          const oa = order[a.matchType] ?? 5;
          const ob = order[b.matchType] ?? 5;
          if (oa !== ob) return oa - ob;
          return byRecency(a, b);
        });

    let semanticSearch: SemanticSearchStatus | null = skipMeaning;
    const meaningRows: Array<(typeof recMatches)[number]> = [];
    if (meaningPending) {
      const meaning = await meaningPending;
      semanticSearch = meaning.status;
      const [recordingHits, transcriptHits] = meaning.hits;
      // Meaning matches the caller may open: a recording's own text by the
      // rules for its title, a transcript's by the rules for transcripts.
      const [recordingVisible, transcriptVisible] = await Promise.all([
        recordingHits.length
          ? db
              .select(recordingColumns)
              .from(schema.recordings)
              .where(
                and(
                  access(),
                  lifecycleFilter,
                  inArray(
                    schema.recordings.id,
                    recordingHits.map((hit) => hit.id),
                  ),
                ),
              )
          : [],
        transcriptHits.length
          ? db
              .select(recordingColumns)
              .from(schema.recordings)
              .where(
                and(
                  access(),
                  lifecycleFilter,
                  transcriptAllowed,
                  inArray(
                    schema.recordings.id,
                    transcriptHits.map((hit) => hit.id),
                  ),
                ),
              )
          : [],
      ]);
      meaningRows.push(...recordingVisible, ...transcriptVisible);
      const recordingVisibleIds = new Set(recordingVisible.map((r) => r.id));
      const transcriptVisibleIds = new Set(transcriptVisible.map((r) => r.id));
      const meaningIds = bestMeaningIds([
        recordingHits.filter((hit) => recordingVisibleIds.has(hit.id)),
        transcriptHits.filter((hit) => transcriptVisibleIds.has(hit.id)),
      ]);
      if (meaning.status.status === "used") {
        const searched = normalizedTitle(args.query);
        const fused = fuseMatches(
          results.map((r) => r.id),
          meaningIds,
          recMatches
            .filter((r) => normalizedTitle(r.title) === searched)
            .map((r) => r.id),
        );
        const meaningRowById = new Map(meaningRows.map((r) => [r.id, r]));
        results = fused.ids.flatMap((id) => {
          const word = merged.get(id);
          if (word) return [{ ...word, matchedBy: fused.matchedBy.get(id) }];
          const r = meaningRowById.get(id);
          if (!r) return [];
          // A meaning match opens at the start: the index doesn't say where
          // in a transcript it matched.
          return [
            {
              id: r.id,
              title: r.title,
              description: r.description,
              thumbnailUrl: listingThumbnailUrl(r),
              trashedAt: r.trashedAt,
              durationMs: r.durationMs,
              ownerEmail: r.ownerEmail,
              visibility: r.visibility,
              createdAt: r.createdAt,
              updatedAt: r.updatedAt,
              matchType: "meaning",
              snippet: null,
              matchMs: null,
              matchPanel: null,
              matchedBy: "meaning",
            },
          ];
        });
      }
    }

    const invalidExpiryIds = Array.from(
      new Set(
        [...recMatches, ...transcriptRows, ...commentRows, ...meaningRows]
          .filter((row) => row.expiryNeedsRepair)
          .map((row) => row.id),
      ),
    );
    return {
      query: args.query,
      results: results.slice(0, args.limit),
      ...(semanticSearch ? { semanticSearch } : {}),
      warnings: invalidExpiryIds.length
        ? [{ code: "invalid_recording_expiry", recordingIds: invalidExpiryIds }]
        : [],
    };
  },
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const results = (result as { results?: unknown }).results;
    if (!Array.isArray(results) || results.length === 0) return null;
    const first = results[0] as {
      id?: string;
      matchMs?: number | null;
      matchPanel?: RecordingMatchPanel;
    };
    if (!first.id) return null;
    return {
      url: recordingDeepLink(first.id, {
        matchMs: first.matchMs,
        matchPanel: first.matchPanel ?? null,
      }),
      label: "Open clip in Clips",
      view: "recording",
    };
  },
});
