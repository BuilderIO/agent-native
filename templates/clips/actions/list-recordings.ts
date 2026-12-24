import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { getUserProfiles } from "@agent-native/core/user-profile/server";
import { resolveRecordingKind } from "@shared/recording-kind";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  isNotNull,
  lt,
  not,
  notInArray,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";

import {
  cutRangesOf,
  effectiveDuration,
  parseEdits,
} from "../app/lib/timestamp-mapping.js";
import { parseRedactions } from "../app/lib/video-redactions.js";
import { getDb, schema } from "../server/db/index.js";
import {
  agentRecordingAccessFilter,
  isAgentRecordingCaller,
} from "../server/lib/agent-recording-access.js";
import {
  activeUploadFromContent,
  contentPageUrls,
  uploadFromTrashedPage,
} from "../server/lib/content-uploads.js";
import {
  filterLibraryRecordings,
  librarySourceCondition,
  librarySources,
} from "../server/lib/library-filter.js";
import { resolvePlayerThumbnailUrl } from "../server/lib/player-thumbnail-url.js";
import { resolvePlayerVideoUrl } from "../server/lib/player-video-url.js";
import { recordingExpiryQuery } from "../server/lib/recording-expiry-query.js";
import { RECORDING_MADE_BY } from "../server/lib/recording-made-by.js";
import {
  countedViewCondition,
  getActiveOrganizationId,
  ownerEmailMatches,
  parseSpaceIds,
} from "../server/lib/recordings.js";
import { uncutRecordingQuery } from "../server/lib/uncut-recording-query.js";
import { profileNameFor } from "../server/lib/user-identities.js";
import { viewerCuts } from "../server/lib/viewer-cuts.js";
import {
  isDefaultLibraryFilter,
  readLibraryFilter,
  unreadLibraryFilterParts,
  withLibrarySource,
} from "../shared/library-filters.js";
import { transcriptHasTextSql } from "./lib/transcript-text.js";
import { buildCaseInsensitiveSearchPattern } from "./search-recordings-utils.js";

// A calendar date (2026-10-25) or a date-time with its offset
// (2026-10-25T12:00:00Z). Date.parse alone would also take 10/25/2026 and
// roll 2026-02-30 over into March.
const isoDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })], {
  error: "Use an ISO date or date-time, like 2026-10-25.",
});

type RecordingMediaFields = {
  id: string;
  sourceAppName?: string | null;
  sourceWindowTitle?: string | null;
  videoUrl?: string | null;
  videoFormat?: string | null;
};

export function resolveListRecordingMedia(
  recording: RecordingMediaFields,
  includeMedia: boolean,
): { videoUrl: string | null; videoFormat: "webm" | "mp4" | null } {
  if (!includeMedia) {
    return { videoUrl: null, videoFormat: null };
  }

  return {
    videoUrl: resolvePlayerVideoUrl(
      {
        id: recording.id,
        sourceAppName: recording.sourceAppName,
        sourceWindowTitle: recording.sourceWindowTitle,
        videoUrl: recording.videoUrl,
      },
      { proxyRemoteMedia: true },
    ),
    videoFormat:
      recording.videoFormat === "webm" || recording.videoFormat === "mp4"
        ? recording.videoFormat
        : null,
  };
}

type ViewCountRow = { recordingId: string; count: number | string | null };

/**
 * `recording_views` only exists from migration v46, so pre-migration clips have
 * no log rows and must fall back to their counted-viewer count instead of
 * dropping to 0. Same floor as `countRecordingViews`, so a library card and the
 * clip page always agree.
 */
export function mergeViewCounts(
  countedViewerRows: ViewCountRow[],
  viewLogRows: ViewCountRow[],
): Record<string, number> {
  const merged: Record<string, number> = {};
  for (const row of countedViewerRows) {
    merged[row.recordingId] = Number(row.count ?? 0);
  }
  for (const row of viewLogRows) {
    merged[row.recordingId] = Math.max(
      merged[row.recordingId] ?? 0,
      Number(row.count ?? 0),
    );
  }
  return merged;
}

export const listRecordingsSchema = z.object({
  view: z
    .enum([
      "library",
      "shared",
      "space",
      "archive",
      "trash",
      "all",
      "from-content",
    ])
    .default("library")
    .describe("Which list to show"),
  folderId: z
    .string()
    .nullish()
    .describe(
      "Folder id. Omit/null for the unified library or space view; pass a folder id to show only that folder.",
    ),
  spaceId: z
    .string()
    .nullish()
    .describe("Space id — required when view is 'space'"),
  tag: z.string().nullish().describe("Filter to recordings carrying this tag"),
  recordingIds: z
    .array(z.string().min(1))
    .max(100)
    .optional()
    .describe("Restrict results to these recording IDs"),
  kind: z
    .enum(["video", "image", "all"])
    .default("all")
    .describe(
      'Filter by what the row holds: "video" for clips, "image" for screenshots, "all" (the default) for both',
    ),
  search: z.string().nullish().describe("Title / description substring match"),
  createdAfter: isoDate
    .optional()
    .describe("Only recordings created at or after this ISO date or time"),
  createdBefore: isoDate
    .optional()
    .describe(
      "Only recordings created before this ISO date or time, such as a week ago for clips older than a week",
    ),
  visibility: z
    .array(z.enum(["private", "org", "public"]))
    .min(1)
    .optional()
    .describe("Only recordings with one of these visibilities"),
  hasShares: z
    .preprocess(
      // A query string arrives as "true" or "false"; anything else is
      // left for z.boolean() to refuse rather than read as false.
      (v) => (v === "true" ? true : v === "false" ? false : v),
      z.boolean().optional(),
    )
    .describe(
      "Leave this out unless the user asks about sharing: false is not a neutral default, it drops every recording you've shared. true: only your recordings whose share list names at least one person, group or org; false: only your recordings whose share list is empty. This reads the share list, not visibility, so an org or public recording can have an empty list; filter on visibility for that. Either value leaves out recordings you don't own.",
    ),
  madeBy: z
    .enum(RECORDING_MADE_BY)
    .optional()
    .describe(
      "Only recordings a person made (in Clips' apps or a Content page) or an agent made (through Clips' tools, its chat, MCP or A2A). Recordings from before Clips began recording this have madeBy null, so either value leaves them out.",
    ),
  source: z
    .enum(["clips", "content", "all"])
    .optional()
    .describe(
      "For view library without a folder: where the recordings came from. clips, the default, leaves out recordings uploaded from Agent-Native Content pages; content lists only those, each with contentPageUrl; all lists both. Like any filter beyond the default, content and all also look inside folders.",
    ),
  filters: z
    .string()
    .max(4000)
    .optional()
    .describe(
      "For view library without a folder: the Library's filter, written as the query of a Library link, such as source=all&r=madeBy:equals:agent&r=created:is_within:past_7_days. source is clips, content or all; match=any makes one rule enough; each r=field:operator:values adds a rule. Fields: madeBy (person, agent), created (a date, today, or a range like past_7_days, read in the user's time zone), sharing (private, org, public, shared, not_shared), length (under_1m, 1_to_5m, 5_to_20m, over_20m), tag, transcript (is_checked or is_unchecked). With countOnly, also returns the count beside every option and the tags in use. The default (source clips, no rules) lists recordings outside folders, as Library does beside its folder cards; any rule or other source looks inside every folder, as Library does while filtering.",
    ),
  sort: z
    .enum(["recent", "views", "oldest"])
    .default("recent")
    .describe("Sort order"),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
  countOnly: z
    // Robust coercion: a GET query param arrives as the string "true"/"false",
    // and z.coerce.boolean would treat "false" as true. Map strings explicitly.
    .preprocess((v) => (typeof v === "string" ? v === "true" : v), z.boolean())
    .default(false)
    .describe("Return only the total count, skipping the row payload"),
  includeMedia: z
    .preprocess((v) => (typeof v === "string" ? v === "true" : v), z.boolean())
    .default(false)
    .describe("Include playable media fields for editor workflows"),
});

export default defineAction({
  mcpApp: { compactCatalog: true },
  readOnly: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "List recordings visible to the current user. Supports filtering by view (library/shared/space/archive/trash/all/from-content), folder, space, tag, creation date, visibility, whether you've shared it with anyone, whether a person or an agent made it, where it came from, free-text, and sort. Trash returns only recordings owned by the current user, even when an organization share exists. Public/unlisted recordings are discoverable only when owned by or previously viewed by the current user; the shared view returns accessible recordings owned by someone else. Library leaves out Clips uploaded from Agent-Native Content pages unless source or filters asks for them; each such Clip has `contentPageUrl`. Library lists only recordings outside folders until source or filters narrows it; then it looks inside every folder. The from-content view lists those uploads wherever they're filed, for older callers. For the exact list the user sees in Library, pass the filters from their Library link. Read-only: call navigate with view='library' and search='<query>' when showing matching clips in the Library UI.",
  schema: listRecordingsSchema,
  http: { method: "GET" },
  mcpScript: "read",
  run: async (args, ctx) => {
    const unread = unreadLibraryFilterParts(args.filters ?? "");
    if (unread.length > 0) {
      fail(
        `Library's filter can't read ${unread.join(", ")}. Each rule is r=field:operator:values, with the fields and values the filters argument lists.`,
        { errorCode: "invalid_filters", details: { unread } },
      );
    }
    const db = getDb();
    const libraryFilter =
      args.view === "library" && args.folderId == null
        ? args.source
          ? withLibrarySource(
              readLibraryFilter(args.filters ?? ""),
              args.source,
            )
          : readLibraryFilter(args.filters ?? "")
        : null;
    const filterInMemory =
      libraryFilter !== null &&
      (libraryFilter.items.length > 0 ||
        (args.countOnly === true && args.filters != null));

    const whereClauses = [
      recordingExpiryQuery(ctx?.userEmail ?? getRequestUserEmail()).available,
      agentRecordingAccessFilter(
        schema.recordings,
        schema.recordingShares,
        schema.recordingViewers,
        {
          agentOnly: isAgentRecordingCaller(ctx?.caller),
          userEmail: ctx?.userEmail,
        },
      ),
      not(uploadFromTrashedPage()),
    ];

    if (args.recordingIds) {
      whereClauses.push(
        args.recordingIds.length
          ? inArray(schema.recordings.id, args.recordingIds)
          : sql`1 = 0`,
      );
    }

    const orgId = await getActiveOrganizationId();
    let listWithin: SQL | undefined;

    if (args.view === "library" || args.view === "from-content") {
      const email = getRequestUserEmail();
      if (email) {
        whereClauses.push(
          ownerEmailMatches(schema.recordings.ownerEmail, email),
        );
      }
      if (orgId) {
        whereClauses.push(eq(schema.recordings.organizationId, orgId));
      }
      if (args.view === "from-content") {
        whereClauses.push(activeUploadFromContent());
      } else if (libraryFilter && !filterInMemory) {
        const source = librarySourceCondition(libraryFilter);
        if (source) whereClauses.push(source);
      }
    }

    if (args.view === "shared") {
      const email = getRequestUserEmail();
      whereClauses.push(
        email
          ? not(ownerEmailMatches(schema.recordings.ownerEmail, email))
          : sql`1 = 0`,
      );
    }

    if (args.view === "library" || args.view === "shared") {
      const resolvedDb = await Promise.resolve(db);
      const meetingRecordingIds = resolvedDb
        .select({ id: schema.meetings.recordingId })
        .from(schema.meetings)
        .where(isNotNull(schema.meetings.recordingId));
      whereClauses.push(notInArray(schema.recordings.id, meetingRecordingIds));
    }

    if (args.view === "trash") {
      const email = ctx?.userEmail ?? getRequestUserEmail();
      whereClauses.push(
        email
          ? ownerEmailMatches(schema.recordings.ownerEmail, email)
          : sql`1 = 0`,
      );
      whereClauses.push(isNotNull(schema.recordings.trashedAt));
      if (orgId) {
        whereClauses.push(eq(schema.recordings.organizationId, orgId));
      }
    } else {
      whereClauses.push(isNull(schema.recordings.trashedAt));
      if (args.view === "archive") {
        whereClauses.push(isNotNull(schema.recordings.archivedAt));
      } else if (args.view !== "all") {
        whereClauses.push(isNull(schema.recordings.archivedAt));
      }
    }

    const searchTerm = args.search?.trim();

    if (args.view === "library" || args.view === "space") {
      if (args.folderId !== undefined && args.folderId !== null) {
        whereClauses.push(eq(schema.recordings.folderId, args.folderId));
      } else if (
        (!searchTerm || args.kind === "image") &&
        (!libraryFilter || isDefaultLibraryFilter(libraryFilter))
      ) {
        if (filterInMemory) listWithin = isNull(schema.recordings.folderId);
        else whereClauses.push(isNull(schema.recordings.folderId));
      }
    }

    if (args.view === "space") {
      if (!args.spaceId) {
        throw new Error("spaceId is required when view='space'");
      }
      if (orgId) {
        whereClauses.push(eq(schema.recordings.organizationId, orgId));
      }
      const needle = `%"${args.spaceId.replace(/%/g, "")}"%`;
      whereClauses.push(sql`${schema.recordings.spaceIds} LIKE ${needle}`);
    }

    if (searchTerm) {
      const pattern = buildCaseInsensitiveSearchPattern(searchTerm);
      const email = ctx?.userEmail ?? getRequestUserEmail();
      const owner = email
        ? ownerEmailMatches(schema.recordings.ownerEmail, email)
        : sql`false`;
      const canSearchTranscript = sql`(${owner} OR (${uncutRecordingQuery(schema.recordings.editsJson)} AND (${schema.recordings.visibility} <> 'public' OR ${schema.recordings.password} IS NULL OR ${schema.recordings.password} = '')))`;
      whereClauses.push(
        sql`(lower(${schema.recordings.title}) LIKE ${pattern} ESCAPE '\\' OR lower(${schema.recordings.description}) LIKE ${pattern} ESCAPE '\\' OR (${canSearchTranscript} AND EXISTS (SELECT 1 FROM ${schema.recordingTranscripts} rt WHERE rt.recording_id = ${schema.recordings.id} AND lower(rt.full_text) LIKE ${pattern} ESCAPE '\\')))`,
      );
    }

    // Screenshots and clips live in one table; the Screenshots view is this
    // filter, and the unified library passes "all" so it still shows both.
    if (args.kind === "image" || args.kind === "video") {
      whereClauses.push(eq(schema.recordings.kind, args.kind));
    }

    // createdAt is text, and every insert writes toISOString(), so comparing
    // it with another ISO-8601 UTC string compares times (the recent sort
    // relies on the same).
    if (args.createdAfter) {
      whereClauses.push(
        gte(
          schema.recordings.createdAt,
          new Date(args.createdAfter).toISOString(),
        ),
      );
    }
    if (args.createdBefore) {
      whereClauses.push(
        lt(
          schema.recordings.createdAt,
          new Date(args.createdBefore).toISOString(),
        ),
      );
    }

    if (args.visibility) {
      whereClauses.push(inArray(schema.recordings.visibility, args.visibility));
    }

    if (args.madeBy) {
      whereClauses.push(eq(schema.recordings.madeBy, args.madeBy));
    }

    // Who a recording is shared with is the owner's to see, so this filter
    // only ever matches the caller's own recordings.
    if (args.hasShares !== undefined) {
      const email = ctx?.userEmail ?? getRequestUserEmail();
      const shared = sql`EXISTS (SELECT 1 FROM ${schema.recordingShares} WHERE ${schema.recordingShares.resourceId} = ${schema.recordings.id})`;
      whereClauses.push(
        email
          ? sql`(${ownerEmailMatches(schema.recordings.ownerEmail, email)} AND ${args.hasShares ? shared : not(shared)})`
          : sql`1 = 0`,
      );
    }

    // Tag filter — join-ish via subquery
    if (args.tag) {
      whereClauses.push(
        sql`EXISTS (SELECT 1 FROM ${schema.recordingTags} rt WHERE rt.recording_id = ${schema.recordings.id} AND rt.tag = ${args.tag})`,
      );
    }

    const countedViewerCount = sql<number>`(
      SELECT COUNT(1)
      FROM ${schema.recordingViewers}
      WHERE ${schema.recordingViewers.recordingId} = ${schema.recordings.id}
        AND ${countedViewCondition()}
    )`;
    const viewLogCount = sql<number>`(
      SELECT COUNT(1)
      FROM ${schema.recordingViews}
      WHERE ${schema.recordingViews.recordingId} = ${schema.recordings.id}
    )`;
    // Same floor as `countRecordingViews`: `recording_views` only exists from
    // migration v46, so pre-migration clips have no log rows and must fall back
    // to the counted-viewer count instead of sorting as zero. CASE keeps the
    // ordering expression explicit about which count wins.
    const viewCountOrder = sql<number>`(
      CASE WHEN ${viewLogCount} > ${countedViewerCount}
        THEN ${viewLogCount}
        ELSE ${countedViewerCount}
      END
    )`;
    const orderBy =
      args.sort === "oldest"
        ? [asc(schema.recordings.createdAt)]
        : args.sort === "views"
          ? [desc(viewCountOrder), desc(schema.recordings.createdAt)]
          : [desc(schema.recordings.createdAt)];

    const filtered =
      libraryFilter && filterInMemory
        ? await filterLibraryRecordings({
            where: whereClauses,
            state: libraryFilter,
            orderBy,
            listWithin,
          })
        : null;

    if (args.countOnly) {
      if (filtered) {
        return {
          recordings: [],
          total: filtered.counts.matching,
          counts: filtered.counts,
          tags: filtered.tags,
        };
      }
      const totalRows = await db
        .select({ count: sql<number>`COUNT(1)` })
        .from(schema.recordings)
        .where(and(...whereClauses));
      return { recordings: [], total: Number(totalRows[0]?.count ?? 0) };
    }

    const pageIds = filtered
      ? filtered.ids.slice(args.offset, args.offset + args.limit)
      : null;
    if (pageIds?.length === 0) return { recordings: [] };
    if (pageIds) whereClauses.push(inArray(schema.recordings.id, pageIds));

    const rows = await db
      .select({
        recording: {
          id: schema.recordings.id,
          title: schema.recordings.title,
          titleSource: schema.recordings.titleSource,
          sourceAppName: schema.recordings.sourceAppName,
          sourceWindowTitle: schema.recordings.sourceWindowTitle,
          description: schema.recordings.description,
          kind: schema.recordings.kind,
          thumbnailUrl: schema.recordings.thumbnailUrl,
          animatedThumbnailUrl: schema.recordings.animatedThumbnailUrl,
          mediaUpdatedAt: schema.recordings.mediaUpdatedAt,
          durationMs: schema.recordings.durationMs,
          editsJson: schema.recordings.editsJson,
          status: schema.recordings.status,
          uploadProgress: schema.recordings.uploadProgress,
          failureReason: schema.recordings.failureReason,
          failureCode: schema.recordings.failureCode,
          visibility: schema.recordings.visibility,
          madeBy: schema.recordings.madeBy,
          madeByAgent: schema.recordings.madeByAgent,
          hasPassword: sql<number>`(
            CASE WHEN ${schema.recordings.password} IS NOT NULL
              AND ${schema.recordings.password} <> ''
              THEN 1 ELSE 0
            END
          )`,
          expiresAt: schema.recordings.expiresAt,
          ownerEmail: schema.recordings.ownerEmail,
          folderId: schema.recordings.folderId,
          spaceIds: schema.recordings.spaceIds,
          createdAt: schema.recordings.createdAt,
          updatedAt: schema.recordings.updatedAt,
          archivedAt: schema.recordings.archivedAt,
          trashedAt: schema.recordings.trashedAt,
          hasAudio: schema.recordings.hasAudio,
          hasCamera: schema.recordings.hasCamera,
          width: schema.recordings.width,
          height: schema.recordings.height,
          videoUrl: args.includeMedia
            ? schema.recordings.videoUrl
            : sql<string | null>`NULL`,
          videoFormat: args.includeMedia
            ? schema.recordings.videoFormat
            : sql<string | null>`NULL`,
        },
        transcriptStatus: schema.recordingTranscripts.status,
        transcriptHasText: sql<number>`(
          CASE WHEN ${transcriptHasTextSql()} THEN 1 ELSE 0 END
        )`,
      })
      .from(schema.recordings)
      .leftJoin(
        schema.recordingTranscripts,
        eq(schema.recordingTranscripts.recordingId, schema.recordings.id),
      )
      .where(and(...whereClauses))
      .orderBy(...orderBy)
      .limit(args.limit)
      .offset(pageIds ? 0 : args.offset);
    if (pageIds) {
      const order = new Map(pageIds.map((id, index) => [id, index]));
      rows.sort(
        (a, b) =>
          (order.get(a.recording.id) ?? 0) - (order.get(b.recording.id) ?? 0),
      );
    }

    const ids = rows.map((r) => r.recording.id);
    const ownerProfilesPromise = getUserProfiles(
      rows.map((row) => row.recording.ownerEmail),
    );

    const tagRowsPromise = ids.length
      ? db
          .select()
          .from(schema.recordingTags)
          .where(inArray(schema.recordingTags.recordingId, ids))
      : Promise.resolve([]);
    const viewRowsPromise = ids.length
      ? Promise.all([
          db
            .select({
              recordingId: schema.recordingViewers.recordingId,
              count: sql<number>`COUNT(1)`,
            })
            .from(schema.recordingViewers)
            .where(
              and(
                inArray(schema.recordingViewers.recordingId, ids),
                countedViewCondition(),
              ),
            )
            .groupBy(schema.recordingViewers.recordingId),
          db
            .select({
              recordingId: schema.recordingViews.recordingId,
              count: sql<number>`COUNT(1)`,
            })
            .from(schema.recordingViews)
            .where(inArray(schema.recordingViews.recordingId, ids))
            .groupBy(schema.recordingViews.recordingId),
          db
            .select({
              recordingId: schema.recordingAgentViews.recordingId,
              count: sql<number>`COUNT(1)`,
            })
            .from(schema.recordingAgentViews)
            .where(inArray(schema.recordingAgentViews.recordingId, ids))
            .groupBy(schema.recordingAgentViews.recordingId),
        ])
      : Promise.resolve(null);
    const contentPagesPromise =
      args.view === "from-content" ||
      (libraryFilter && librarySources(libraryFilter).includes("content"))
        ? contentPageUrls(ids)
        : Promise.resolve(new Map<string, string>());
    const [ownerProfiles, tagRows, viewRows, contentPages] = await Promise.all([
      ownerProfilesPromise,
      tagRowsPromise,
      viewRowsPromise,
      contentPagesPromise,
    ]);

    const tagsByRec: Record<string, string[]> = {};
    for (const t of tagRows) {
      tagsByRec[t.recordingId] ??= [];
      tagsByRec[t.recordingId].push(t.tag);
    }

    let viewsByRec: Record<string, number> = {};
    let agentViewsByRec: Record<string, number> = {};
    if (viewRows) {
      const [countedViewerRows, viewLogRows, agentViewRows] = viewRows;
      viewsByRec = mergeViewCounts(countedViewerRows, viewLogRows);
      agentViewsByRec = Object.fromEntries(
        agentViewRows.map((r) => [r.recordingId, Number(r.count ?? 0)]),
      );
    }

    const callerEmail = (ctx?.userEmail ?? getRequestUserEmail())
      ?.trim()
      .toLowerCase();
    const recordings = rows.map((row) => {
      const r = row.recording;
      const edits = parseEdits(r.editsJson);
      const held =
        (!callerEmail ||
          !r.ownerEmail ||
          callerEmail !== r.ownerEmail.trim().toLowerCase()) &&
        viewerCuts(r.editsJson, r.ownerEmail) !== "original";
      return {
        id: r.id,
        title: r.title,
        titleSource: r.titleSource,
        sourceAppName: held ? null : r.sourceAppName,
        sourceWindowTitle: held ? null : r.sourceWindowTitle,
        description: r.description,
        // A screenshot card has no duration, play affordance or transcript,
        // so the grid has to be able to tell the two apart.
        kind: resolveRecordingKind(r.kind),
        thumbnailUrl: resolvePlayerThumbnailUrl(r),
        animatedThumbnailUrl: r.animatedThumbnailUrl
          ? resolvePlayerThumbnailUrl(r, { animated: true })
          : null,
        durationMs: r.durationMs,
        effectiveDurationMs: effectiveDuration(r.durationMs, edits),
        status: r.status,
        uploadProgress: r.uploadProgress,
        failureReason: r.failureReason,
        failureCode: r.failureCode,
        visibility: r.visibility,
        madeBy: r.madeBy ?? null,
        madeByAgent: r.madeByAgent ?? null,
        hasPassword: Number(r.hasPassword ?? 0) > 0,
        expiresAt: r.expiresAt,
        ownerEmail: r.ownerEmail,
        ownerName: profileNameFor(r.ownerEmail, null, ownerProfiles),
        folderId: r.folderId,
        spaceIds: parseSpaceIds(r.spaceIds),
        tags: tagsByRec[r.id] ?? [],
        pendingRedactions: parseRedactions(edits.overlays).length,
        viewCount: viewsByRec[r.id] ?? 0,
        agentViewCount: agentViewsByRec[r.id] ?? 0,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        archivedAt: r.archivedAt,
        trashedAt: r.trashedAt,
        hasAudio: Boolean(r.hasAudio),
        hasCamera: Boolean(r.hasCamera),
        width: r.width,
        height: r.height,
        ...resolveListRecordingMedia(r, args.includeMedia && !held),
        // Stitching re-encodes the stored media, so it needs the cuts and the
        // media revision it can prove the export still matches.
        ...(args.includeMedia && args.view === "library"
          ? { cuts: cutRangesOf(edits), mediaUpdatedAt: r.mediaUpdatedAt }
          : {}),
        transcriptStatus: row.transcriptStatus ?? null,
        transcriptHasText: Number(row.transcriptHasText ?? 0) > 0,
        ...(contentPages.has(r.id)
          ? { contentPageUrl: contentPages.get(r.id) ?? null }
          : {}),
      };
    });

    return { recordings };
  },
});
