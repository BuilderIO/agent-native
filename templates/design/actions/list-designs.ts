import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { accessFilter } from "@agent-native/core/sharing";
import { resolveUserProfileName } from "@agent-native/core/user-profile";
import { getUserProfiles } from "@agent-native/core/user-profile/server";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { isAnStudioEnabled } from "../server/lib/an-studio.js";
import { newestCapturedFrameIds } from "../server/lib/frame-captures.js";
import { isAppScreenFile } from "../server/lib/fusion-screens.js";
import { isOverviewScreenFile } from "../shared/design-files.js";

const DESIGN_LIST_DEFAULT_PAGE_SIZE = 12;
const DESIGN_LIST_MAX_PAGE_SIZE = 50;

const PREVIEW_MAX_BYTES = 50_000;

function escapeLike(value: string): string {
  return value.replace(/([\\%_])/g, "\\$1");
}

export default defineAction({
  description:
    "List design projects accessible to the current user. Pass page and " +
    "pageSize for pagination; omitted values use the first bounded page. " +
    "Set includeAll only for a lightweight UI picker; it returns the first " +
    "bounded picker page. Returns optional HTML previews. This only reads: " +
    "to also show the user the matches, call navigate with view=list and " +
    "search set to the same text.",
  schema: z.object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .optional()
      .describe("One-based page number"),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(DESIGN_LIST_MAX_PAGE_SIZE)
      .optional()
      .describe("Maximum designs returned in this page"),
    includeAll: z
      .boolean()
      .optional()
      .describe(
        "Set to true only for a lightweight UI picker; it returns the first bounded picker page and hasMore when more exist.",
      ),
    createdBy: z
      .enum(["all", "me", "not-me"])
      .optional()
      .describe(
        "Set to 'me' or 'not-me' to filter by whether the current user owns each design",
      ),
    archived: z
      .boolean()
      .optional()
      .describe(
        "Set to true to list only archived designs. Omitted or false excludes them.",
      ),
    search: z
      .string()
      .trim()
      .max(200)
      .optional()
      .describe("Case-insensitive substring search against design titles"),
    sortBy: z
      .enum(["alphabetical", "created", "modified"])
      .optional()
      .describe(
        "Sort field: alphabetical by title, date created, or last modified. Defaults to modified.",
      ),
    order: z
      .enum(["asc", "desc"])
      .optional()
      .describe(
        "Sort direction. Defaults to desc for dates (newest first) and asc for alphabetical.",
      ),
    compact: z
      .enum(["true", "false"])
      .optional()
      .describe(
        "Set to 'true' for compact output (id, title, projectType only)",
      ),
    includePreview: z
      .enum(["true", "false"])
      .optional()
      .describe(
        "Set to 'true' to include a truncated `previewHtml` field per design (the index.html content). Used by the homepage to render thumbnails.",
      ),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpApp: { compactCatalog: true },
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args) => {
    const includeAll = args.includeAll === true;
    const page = includeAll ? 1 : (args.page ?? 1);
    const pageSize = includeAll
      ? DESIGN_LIST_MAX_PAGE_SIZE
      : (args.pageSize ?? DESIGN_LIST_DEFAULT_PAGE_SIZE);
    const ownerEmail = getRequestUserEmail()?.trim().toLowerCase() || null;
    if (
      (args.createdBy === "me" || args.createdBy === "not-me") &&
      !ownerEmail
    ) {
      return {
        count: 0,
        totalCount: 0,
        hasMore: false,
        page,
        pageSize,
        totalPages: 0,
        designs: [],
      };
    }

    const db = getDb();
    const search = args.search ? args.search.toLowerCase() : null;
    const where = and(
      accessFilter(schema.designs, schema.designShares),
      args.archived === true
        ? isNotNull(schema.designs.archivedAt)
        : isNull(schema.designs.archivedAt),
      args.createdBy === "me"
        ? sql`lower(trim(${schema.designs.ownerEmail})) = ${ownerEmail}`
        : args.createdBy === "not-me"
          ? sql`lower(trim(${schema.designs.ownerEmail})) <> ${ownerEmail}`
          : undefined,
      search
        ? sql`lower(${schema.designs.title}) LIKE ${`%${escapeLike(search)}%`} ESCAPE '\\'`
        : undefined,
    );
    const offset = (page - 1) * pageSize;

    const sortColumn =
      args.sortBy === "alphabetical"
        ? sql`lower(${schema.designs.title})`
        : args.sortBy === "created"
          ? schema.designs.createdAt
          : schema.designs.updatedAt;
    const direction =
      (args.order ?? (args.sortBy === "alphabetical" ? "asc" : "desc")) ===
      "asc"
        ? asc
        : desc;
    const orderBy = [direction(sortColumn), direction(schema.designs.id)];
    const designsQuery = db
      .select({
        id: schema.designs.id,
        title: schema.designs.title,
        description: schema.designs.description,
        projectType: schema.designs.projectType,
        visibility: schema.designs.visibility,
        ownerEmail: schema.designs.ownerEmail,
        createdAt: schema.designs.createdAt,
        updatedAt: schema.designs.updatedAt,
        archivedAt: schema.designs.archivedAt,
      })
      .from(schema.designs)
      .where(where)
      .orderBy(...orderBy);
    const rowsPromise = designsQuery.limit(pageSize).offset(offset);
    const [countRows, rows] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(schema.designs)
        .where(where),
      rowsPromise,
    ]);
    const totalCount = Number(countRows[0]?.count ?? 0);

    const previews = new Map<string, string>();
    if (
      args.includePreview === "true" &&
      args.compact !== "true" &&
      rows.length > 0
    ) {
      const ids = rows.map((r) => r.id);
      const fileRows = await db
        .select({
          id: schema.designFiles.id,
          designId: schema.designFiles.designId,
          filename: schema.designFiles.filename,
          content: sql<string>`substr(${schema.designFiles.content}, 1, ${PREVIEW_MAX_BYTES})`,
          fileType: schema.designFiles.fileType,
        })
        .from(schema.designFiles)
        .where(
          and(
            inArray(schema.designFiles.designId, ids),
            eq(schema.designFiles.fileType, "html"),
          ),
        );

      const skipAppScreens = await isAnStudioEnabled();
      const newestCaptures = skipAppScreens
        ? await newestCapturedFrameIds(ids)
        : new Map<string, string>();
      const byDesign = new Map<string, typeof fileRows>();
      for (const f of fileRows) {
        if (!isOverviewScreenFile(f)) continue;
        if (skipAppScreens && isAppScreenFile(f)) continue;
        const list = byDesign.get(f.designId);
        if (list) list.push(f);
        else byDesign.set(f.designId, [f]);
      }

      for (const [designId, files] of byDesign) {
        const newestCapture = newestCaptures.get(designId);
        const indexFile =
          files.find((f) => f.id === newestCapture) ??
          files.find((f) => f.filename === "index.html") ??
          files[0];
        if (!indexFile?.content) continue;
        const trimmed =
          indexFile.content.length > PREVIEW_MAX_BYTES
            ? indexFile.content.slice(0, PREVIEW_MAX_BYTES)
            : indexFile.content;
        previews.set(designId, trimmed);
      }
    }

    const profiles =
      args.compact === "true"
        ? new Map()
        : await getUserProfiles(rows.map((row) => row.ownerEmail));

    const items = rows.map((row) => {
      if (args.compact === "true") {
        return {
          id: row.id,
          title: row.title,
          projectType: row.projectType,
        };
      }
      const base = {
        id: row.id,
        title: row.title,
        description: row.description,
        projectType: row.projectType,
        visibility: row.visibility,
        ownerEmail: row.ownerEmail,
        ownerName: resolveUserProfileName(
          row.ownerEmail,
          null,
          profiles.get(row.ownerEmail.toLowerCase())?.name,
        ),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        archivedAt: row.archivedAt,
      };
      if (args.includePreview === "true") {
        return { ...base, previewHtml: previews.get(row.id) ?? null };
      }
      return base;
    });

    const hasMore = offset + rows.length < totalCount;
    const totalPages = Math.ceil(totalCount / pageSize);
    return {
      count: totalCount,
      totalCount,
      hasMore,
      page,
      pageSize,
      totalPages,
      designs: items,
    };
  },
});
