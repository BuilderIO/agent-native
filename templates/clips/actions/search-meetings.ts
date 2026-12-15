import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
/**
 * Search meetings by title, AI summary, user notes, attendee, or the linked
 * recording's transcript.
 *
 * `list-meetings` is a lifecycle list — it answers "what happened around this
 * date". This answers "which call was the one where we talked about X", which
 * is the only way to reach a meeting older than the visible history window.
 *
 * Scope: every source is joined through `accessFilter(meetings, meetingShares)`
 * in the query itself, so a transcript match can never surface a meeting the
 * caller cannot already open. Meaning matches from the core index pass the
 * same filters before they're returned.
 */
import { accessFilter } from "@agent-native/core/sharing";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  meetingSearchIndex,
  transcriptSearchIndex,
} from "../server/db/search.js";
import { meetingRecordingTranscriptFilter } from "../server/lib/meeting-recording-access.js";
import {
  bestMeaningIds,
  excludedWordSearch,
  fuseMatches,
  indexedWordSearch,
  LANE_DEPTH,
  meaningSearch,
  needleSnippet,
  normalizedTitle,
  snippetNeedles,
  usesSearchOperators,
  type MatchedBy,
  type SemanticSearchStatus,
} from "../server/lib/search-lanes.js";
import { booleanParam } from "./lib/cli-params.js";
import {
  AGENT_MEETINGS_PER_CALL,
  isAgentMeetingCaller,
  meetingRowForAgent,
} from "./lib/meeting-content.js";
import { buildCaseInsensitiveSearchPattern } from "./search-recordings-utils.js";

const SNIPPET_RADIUS = 90;

/** The indexes meeting search reads, in the order their lanes come back. */
const SEARCH_INDEXES = [meetingSearchIndex, transcriptSearchIndex] as const;

const MEETING_COLUMNS = {
  id: schema.meetings.id,
  title: schema.meetings.title,
  scheduledStart: schema.meetings.scheduledStart,
  scheduledEnd: schema.meetings.scheduledEnd,
  actualStart: schema.meetings.actualStart,
  actualEnd: schema.meetings.actualEnd,
  createdAt: schema.meetings.createdAt,
  recordingId: schema.meetings.recordingId,
  transcriptStatus: schema.meetings.transcriptStatus,
  summaryMd: schema.meetings.summaryMd,
  userNotesMd: schema.meetings.userNotesMd,
  actionItemsJson: schema.meetings.actionItemsJson,
  source: schema.meetings.source,
  platform: schema.meetings.platform,
  trashedAt: schema.meetings.trashedAt,
  ownerEmail: schema.meetings.ownerEmail,
} as const;

type MeetingRow = Pick<
  typeof schema.meetings.$inferSelect,
  keyof typeof MEETING_COLUMNS
>;

type MeetingMatchType =
  | "title"
  | "summary"
  | "notes"
  | "participant"
  | "transcript"
  | "meaning";

const MATCH_PRECEDENCE: MeetingMatchType[] = [
  "transcript",
  "summary",
  "notes",
  "participant",
  "title",
];

function buildSnippet(
  text: string | null | undefined,
  query: string,
): string | null {
  if (!text || !query) return null;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return null;
  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(text.length, idx + query.length + SNIPPET_RADIUS);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}

export default defineAction({
  description:
    "Search meetings by title, AI summary, user notes, attendee name/email, or the transcript of the linked recording. Returns each match with a snippet showing why it matched, best matches first. By default a plain query also finds meetings by meaning, so a question finds the call where it was discussed in other words: such results have matchType 'meaning'. When meaning search ran, each result's matchedBy says whether it matched by words, meaning, or both, and semanticSearch says whether meaning was used and why not. Pass mode 'words' to match words only; \"quoted phrases\", OR between words, -excluded words and intitle:word always match words only. Use this to find an older call by what was said in it — list-meetings only filters by date. Agent calls get at most 25 matches, each with summaryPreview and hasNotes in place of its whole summary and notes; get-meeting has those and the transcript. hasMore=true means more meetings match than came back; narrow the query to reach them.",
  schema: z.object({
    query: z.string().min(1).max(200).describe("Search text"),
    limit: z.coerce.number().int().min(1).max(100).default(30),
    includeTrashed: booleanParam
      .default(false)
      .describe("Include meetings that have been moved to trash."),
    mode: z
      .enum(["hybrid", "words"])
      .default("hybrid")
      .describe(
        "hybrid (default) finds meetings by meaning as well as words; words matches words only",
      ),
  }),
  mcpApp: { compactCatalog: true },
  http: { method: "GET" },
  mcpScript: "read",
  run: async (args, ctx) => {
    const db = getDb();
    const pattern = buildCaseInsensitiveSearchPattern(args.query);
    const forAgent = isAgentMeetingCaller(ctx?.caller);
    // Each transcript match loads its whole transcript for the snippet, so
    // agents, who search often, load fewer.
    const limit = forAgent
      ? Math.min(args.limit, AGENT_MEETINGS_PER_CALL)
      : args.limit;
    const userEmail = getRequestUserEmail();

    const visible = () => {
      const clauses = [accessFilter(schema.meetings, schema.meetingShares)];
      if (!args.includeTrashed) {
        clauses.push(isNull(schema.meetings.trashedAt));
      }
      return and(...clauses);
    };

    const recencyExpr = sql`COALESCE(${schema.meetings.actualStart}, ${schema.meetings.scheduledStart}, ${schema.meetings.createdAt})`;
    const recencyOrder = desc(recencyExpr);

    // The core index answers when it is complete and current and the query
    // fits it; otherwise search scans meetings as it did before the index.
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
    const snippetOf = (text: string | null | undefined) =>
      indexed.ready
        ? needleSnippet(text, needles, SNIPPET_RADIUS)
        : buildSnippet(text, args.query);
    const [meetingSearch, transcriptSearch] = indexed.ready
      ? indexed.sql
      : [null, null];
    // Each source reads one past the page, so a match left out shows in
    // hasMore; through the index, at least as deep as the merge with meaning
    // matches ranks.
    const laneLimit = indexed.ready
      ? Math.max(limit + 1, LANE_DEPTH)
      : limit + 1;

    const transcriptQuery = () =>
      // guard:allow-unbounded-read — both callers add the meeting's visibility filter and a limit.
      db
        .select({
          ...MEETING_COLUMNS,
          fullText: schema.recordingTranscripts.fullText,
        })
        .from(schema.meetings)
        .innerJoin(
          schema.recordings,
          eq(schema.recordings.id, schema.meetings.recordingId),
        )
        .innerJoin(
          schema.recordingTranscripts,
          eq(
            schema.meetings.recordingId,
            schema.recordingTranscripts.recordingId,
          ),
        );

    const [ownRows, participantMeetingIds, transcriptRows] = await Promise.all([
      meetingSearch
        ? db
            .select(MEETING_COLUMNS)
            .from(schema.meetings)
            .innerJoin(meetingSearch.join, meetingSearch.on)
            .where(and(visible(), meetingSearch.match))
            .orderBy(...meetingSearch.orderBy, recencyOrder)
            .limit(laneLimit)
        : db
            .select(MEETING_COLUMNS)
            .from(schema.meetings)
            .where(
              and(
                visible(),
                sql`(lower(${schema.meetings.title}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.meetings.summaryMd}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.meetings.userNotesMd}) LIKE ${pattern} ESCAPE '\\')`,
              ),
            )
            .orderBy(recencyOrder)
            .limit(limit + 1),
      db
        .selectDistinct({
          meetingId: schema.meetingParticipants.meetingId,
          recency: recencyExpr,
        })
        .from(schema.meetingParticipants)
        .innerJoin(
          schema.meetings,
          eq(schema.meetingParticipants.meetingId, schema.meetings.id),
        )
        .where(
          and(
            visible(),
            sql`(lower(${schema.meetingParticipants.email}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.meetingParticipants.name}) LIKE ${pattern} ESCAPE '\\')`,
          ),
        )
        .orderBy(recencyOrder)
        .limit(laneLimit),
      transcriptSearch
        ? transcriptQuery()
            .innerJoin(transcriptSearch.join, transcriptSearch.on)
            .where(
              and(
                visible(),
                meetingRecordingTranscriptFilter(userEmail),
                transcriptSearch.match,
              ),
            )
            .orderBy(...transcriptSearch.orderBy, recencyOrder)
            .limit(laneLimit)
        : transcriptQuery()
            .where(
              and(
                visible(),
                meetingRecordingTranscriptFilter(userEmail),
                sql`lower(${schema.recordingTranscripts.fullText}) LIKE ${pattern} ESCAPE '\\'`,
              ),
            )
            .orderBy(recencyOrder)
            .limit(limit + 1),
    ]);

    const participantMeetingIdList = participantMeetingIds.map(
      (row) => row.meetingId,
    );
    const participantRows = participantMeetingIdList.length
      ? await db
          .select({
            ...MEETING_COLUMNS,
            participantName: schema.meetingParticipants.name,
            participantEmail: schema.meetingParticipants.email,
          })
          .from(schema.meetingParticipants)
          .innerJoin(
            schema.meetings,
            eq(schema.meetingParticipants.meetingId, schema.meetings.id),
          )
          .where(
            and(
              inArray(
                schema.meetingParticipants.meetingId,
                participantMeetingIdList,
              ),
              sql`(lower(${schema.meetingParticipants.email}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.meetingParticipants.name}) LIKE ${pattern} ESCAPE '\\')`,
            ),
          )
      : [];

    const merged = new Map<
      string,
      MeetingRow & { matchType: MeetingMatchType; snippet: string | null }
    >();
    // When the index answers, results keep the order each meeting was first
    // found in: title, summary and notes matches by the index's ranking, then
    // attendees, then transcript matches.
    const firstFound = new Map<string, number>();
    for (const row of [...ownRows, ...participantRows, ...transcriptRows]) {
      if (!firstFound.has(row.id)) firstFound.set(row.id, firstFound.size);
    }

    const record = (
      meeting: MeetingRow,
      matchType: MeetingMatchType,
      snippet: string | null,
    ) => {
      const existing = merged.get(meeting.id);
      if (
        existing &&
        MATCH_PRECEDENCE.indexOf(existing.matchType) <=
          MATCH_PRECEDENCE.indexOf(matchType)
      ) {
        return;
      }
      merged.set(meeting.id, { ...meeting, matchType, snippet });
    };

    for (const { fullText, ...meeting } of transcriptRows) {
      record(meeting, "transcript", snippetOf(fullText));
    }
    for (const row of ownRows) {
      const summarySnippet = snippetOf(row.summaryMd);
      if (summarySnippet) {
        record(row, "summary", summarySnippet);
        continue;
      }
      const notesSnippet = snippetOf(row.userNotesMd);
      if (notesSnippet) {
        record(row, "notes", notesSnippet);
        continue;
      }
      record(row, "title", null);
    }
    for (const row of participantRows) {
      const { participantName, participantEmail, ...meeting } = row;
      record(
        meeting,
        "participant",
        participantName?.trim() || participantEmail,
      );
    }

    // A meeting found by its title is still left out when the transcript the
    // searcher may read holds an excluded word, and the other way round.
    const excluded = indexed.ready
      ? excludedWordSearch(indexed.parsed, SEARCH_INDEXES)
      : null;
    if (excluded && merged.size) {
      const [meetingExcluded, transcriptExcluded] = excluded;
      const candidateIds = [...merged.keys()];
      const excludedRows = await Promise.all([
        db
          .select({ id: schema.meetings.id })
          .from(schema.meetings)
          .innerJoin(meetingExcluded.join, meetingExcluded.on)
          .where(
            and(
              inArray(schema.meetings.id, candidateIds),
              meetingExcluded.match,
            ),
          ),
        db
          .select({ id: schema.meetings.id })
          .from(schema.meetings)
          .innerJoin(
            schema.recordings,
            eq(schema.recordings.id, schema.meetings.recordingId),
          )
          .innerJoin(
            schema.recordingTranscripts,
            eq(
              schema.meetings.recordingId,
              schema.recordingTranscripts.recordingId,
            ),
          )
          .innerJoin(transcriptExcluded.join, transcriptExcluded.on)
          .where(
            and(
              inArray(schema.meetings.id, candidateIds),
              meetingRecordingTranscriptFilter(userEmail),
              transcriptExcluded.match,
            ),
          ),
      ]);
      for (const row of excludedRows.flat()) merged.delete(row.id);
    }

    let ordered = Array.from(merged.values()).sort((a, b) => {
      if (indexed.ready) {
        return (
          (firstFound.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (firstFound.get(b.id) ?? Number.MAX_SAFE_INTEGER)
        );
      }
      const aStart = Date.parse(a.actualStart ?? a.scheduledStart ?? "");
      const bStart = Date.parse(b.actualStart ?? b.scheduledStart ?? "");
      return (
        (Number.isNaN(bStart) ? 0 : bStart) -
        (Number.isNaN(aStart) ? 0 : aStart)
      );
    });
    let matchCount = merged.size;
    let matchedBy: Map<string, MatchedBy> | null = null;

    let semanticSearch: SemanticSearchStatus | null = skipMeaning;
    if (meaningPending) {
      const meaning = await meaningPending;
      semanticSearch = meaning.status;
      const [meetingHits, transcriptHits] = meaning.hits;
      // Meaning matches the caller may open: a meeting's own text by the
      // rules for meetings, a transcript's by the rules for the linked
      // recording's transcript. Transcripts are filed under their recording.
      const [meetingVisible, transcriptVisible] = await Promise.all([
        meetingHits.length
          ? db
              .select(MEETING_COLUMNS)
              .from(schema.meetings)
              .where(
                and(
                  visible(),
                  inArray(
                    schema.meetings.id,
                    meetingHits.map((hit) => hit.id),
                  ),
                ),
              )
          : [],
        transcriptHits.length
          ? db
              .select(MEETING_COLUMNS)
              .from(schema.meetings)
              .innerJoin(
                schema.recordings,
                eq(schema.recordings.id, schema.meetings.recordingId),
              )
              .where(
                and(
                  visible(),
                  meetingRecordingTranscriptFilter(userEmail),
                  inArray(
                    schema.meetings.recordingId,
                    transcriptHits.map((hit) => hit.id),
                  ),
                ),
              )
          : [],
      ]);
      const meetingVisibleIds = new Set(meetingVisible.map((row) => row.id));
      const meetingsByRecording = new Map<string, string[]>();
      for (const row of transcriptVisible) {
        if (!row.recordingId) continue;
        const ids = meetingsByRecording.get(row.recordingId) ?? [];
        ids.push(row.id);
        meetingsByRecording.set(row.recordingId, ids);
      }
      const meaningIds = bestMeaningIds([
        meetingHits.filter((hit) => meetingVisibleIds.has(hit.id)),
        transcriptHits.flatMap((hit) =>
          (meetingsByRecording.get(hit.id) ?? []).map((id) => ({
            id,
            score: hit.score,
          })),
        ),
      ]);
      if (meaning.status.status === "used") {
        const searched = normalizedTitle(args.query);
        const fused = fuseMatches(
          ordered.map((meeting) => meeting.id),
          meaningIds,
          ownRows
            .filter((row) => normalizedTitle(row.title) === searched)
            .map((row) => row.id),
        );
        const meaningRowById = new Map(
          [...meetingVisible, ...transcriptVisible].map((row) => [row.id, row]),
        );
        ordered = fused.ids.flatMap((id) => {
          const word = merged.get(id);
          if (word) return [word];
          const row = meaningRowById.get(id);
          return row
            ? [{ ...row, matchType: "meaning" as const, snippet: null }]
            : [];
        });
        matchCount = ordered.length + fused.omitted;
        matchedBy = fused.matchedBy;
      }
    }

    const page = ordered.slice(0, limit);
    const ids = page.map((meeting) => meeting.id);
    const participants = ids.length
      ? await db
          .select()
          .from(schema.meetingParticipants)
          .where(inArray(schema.meetingParticipants.meetingId, ids))
      : [];
    const participantsByMeeting = new Map<string, typeof participants>();
    for (const participant of participants) {
      const list = participantsByMeeting.get(participant.meetingId) ?? [];
      list.push(participant);
      participantsByMeeting.set(participant.meetingId, list);
    }

    const meetings = page.map((meeting) => ({
      ...meeting,
      ...(matchedBy ? { matchedBy: matchedBy.get(meeting.id) } : {}),
      participants: participantsByMeeting.get(meeting.id) ?? [],
    }));

    return {
      meetings: forAgent ? meetings.map(meetingRowForAgent) : meetings,
      hasMore: matchCount > limit,
      query: args.query,
      ...(semanticSearch ? { semanticSearch } : {}),
    };
  },
});
