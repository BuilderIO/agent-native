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
 * caller cannot already open.
 */
import { accessFilter } from "@agent-native/core/sharing";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { meetingRecordingTranscriptFilter } from "../server/lib/meeting-recording-access.js";
import { booleanParam } from "./lib/cli-params.js";
import {
  AGENT_MEETINGS_PER_CALL,
  isAgentMeetingCaller,
  meetingRowForAgent,
} from "./lib/meeting-content.js";
import { buildCaseInsensitiveSearchPattern } from "./search-recordings-utils.js";

const SNIPPET_RADIUS = 90;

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
  | "transcript";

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
    "Search meetings by title, AI summary, user notes, attendee name/email, or the transcript of the linked recording. Returns each match with a snippet showing why it matched. Use this to find an older call by what was said in it — list-meetings only filters by date. Agent calls get at most 25 matches, each with summaryPreview and hasNotes in place of its whole summary and notes; get-meeting has those and the transcript. hasMore=true means more meetings match than came back; narrow the query to reach them.",
  schema: z.object({
    query: z.string().min(1).max(200).describe("Search text"),
    limit: z.coerce.number().int().min(1).max(100).default(30),
    includeTrashed: booleanParam
      .default(false)
      .describe("Include meetings that have been moved to trash."),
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

    const visible = () => {
      const clauses = [accessFilter(schema.meetings, schema.meetingShares)];
      if (!args.includeTrashed) {
        clauses.push(isNull(schema.meetings.trashedAt));
      }
      return and(...clauses);
    };

    const recencyExpr = sql`COALESCE(${schema.meetings.actualStart}, ${schema.meetings.scheduledStart}, ${schema.meetings.createdAt})`;
    const recencyOrder = desc(recencyExpr);

    const [ownRows, participantMeetingIds, transcriptRows] = await Promise.all([
      db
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
        .limit(limit + 1),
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
        )
        .where(
          and(
            visible(),
            meetingRecordingTranscriptFilter(getRequestUserEmail()),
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
      record(meeting, "transcript", buildSnippet(fullText, args.query));
    }
    for (const row of ownRows) {
      const summarySnippet = buildSnippet(row.summaryMd, args.query);
      if (summarySnippet) {
        record(row, "summary", summarySnippet);
        continue;
      }
      const notesSnippet = buildSnippet(row.userNotesMd, args.query);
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

    const ids = Array.from(merged.keys());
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

    const meetings = Array.from(merged.values())
      .map((meeting) => ({
        ...meeting,
        participants: participantsByMeeting.get(meeting.id) ?? [],
      }))
      .sort((a, b) => {
        const aStart = Date.parse(a.actualStart ?? a.scheduledStart ?? "");
        const bStart = Date.parse(b.actualStart ?? b.scheduledStart ?? "");
        return (
          (Number.isNaN(bStart) ? 0 : bStart) -
          (Number.isNaN(aStart) ? 0 : aStart)
        );
      })
      .slice(0, limit);

    return {
      meetings: forAgent ? meetings.map(meetingRowForAgent) : meetings,
      // Each source reads one past the page, so a match left out shows here.
      hasMore: merged.size > limit,
      query: args.query,
    };
  },
});
