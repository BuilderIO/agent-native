import {
  defineAction,
  fail,
  type ActionRunContext,
} from "@agent-native/core/action";
import {
  currentRequestUserIsOrgAdmin,
  getAppConfig,
} from "@agent-native/core/server";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  currentAccess,
  resolveAccess,
  roleSatisfies,
} from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { designDataForAccessRole } from "../server/lib/design-data-access.js";
import { designFileOrder } from "../server/lib/design-file-order.js";
import {
  ensureDesignPages,
  readDesignPages,
} from "../server/lib/design-pages.js";
import { isHumanCaller, trackDesign } from "../server/lib/design-tracking.js";
import { isDesignFirstPromptNoQuestionsEnabled } from "../server/lib/first-prompt-intake.js";
import "../server/db/index.js";
import { getDesignSchema } from "./get-design.schema.js";

const DESIGN_VIEW_TRACK_WINDOW_MS = 30 * 60 * 1000;
const DESIGN_VIEW_TRACK_MAX_KEYS = 5000;
const lastDesignViewTrackedAt = new Map<string, number>();

// The container's preview URL is for the UI and server only; the model repeats whatever it reads.
function previewUrlOf(data: unknown): string | undefined {
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) : data;
    const url = (parsed as { fusionApp?: { previewUrl?: unknown } } | null)
      ?.fusionApp?.previewUrl;
    return typeof url === "string" && url ? url.replace(/\/+$/, "") : undefined;
  } catch (err) {
    console.warn("[get-design] could not read fusionApp.previewUrl", err);
    return undefined;
  }
}

const ANALYTICS_ANONYMOUS_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

// Mirrors core's `readAnalyticsAnonymousId` (server/attribution.ts), which no
// public `@agent-native/core` entry point re-exports yet. Swap to the core
// export once it ships so the cookie contract has one reader.
function readAnonymousId(cookieHeader: string | null | undefined) {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1 || part.slice(0, eq).trim() !== "an_aid") continue;
    const value = part.slice(eq + 1).trim();
    return ANALYTICS_ANONYMOUS_ID_PATTERN.test(value) ? value : undefined;
  }
  return undefined;
}

function shouldTrackDesignView(viewerKey: string, designId: string): boolean {
  const key = `${viewerKey}\u0000${designId}`;
  const now = Date.now();
  const last = lastDesignViewTrackedAt.get(key);
  if (last !== undefined && now - last < DESIGN_VIEW_TRACK_WINDOW_MS) {
    return false;
  }
  lastDesignViewTrackedAt.delete(key);
  lastDesignViewTrackedAt.set(key, now);
  if (lastDesignViewTrackedAt.size > DESIGN_VIEW_TRACK_MAX_KEYS) {
    const oldest = lastDesignViewTrackedAt.keys().next();
    if (!oldest.done) lastDesignViewTrackedAt.delete(oldest.value);
  }
  return true;
}

function trackDesignView(
  ctx: ActionRunContext,
  designId: string,
  role: string,
  visibility: unknown,
): void {
  try {
    const userEmail = ctx.userEmail;
    const anonymousId = userEmail
      ? undefined
      : readAnonymousId(ctx.requestHeaders?.get("cookie"));
    // Viewers with no identity share one key per design: without it every
    // editor poll would record a fresh view, and these rows cannot be
    // attributed to a person anyway.
    const viewerKey = userEmail
      ? `user:${userEmail}`
      : anonymousId
        ? `anon:${anonymousId}`
        : "anon:none";
    if (!shouldTrackDesignView(viewerKey, designId)) return;
    trackDesign(
      "design_viewed",
      {
        caller: ctx.caller,
        output_id: designId,
        output_type: "design",
        is_owner: role === "owner",
        access_role: role,
        viewer_signed_in: Boolean(userEmail),
        visibility,
      },
      userEmail ? ctx : anonymousId ? { anonymousId } : undefined,
    );
  } catch {
    // coercion-ok: a view event is best-effort and must never fail the read.
  }
}

export default defineAction({
  description:
    "Read a design by ID. For large boards, pass `includeFileContent=false` for the file index, then pass `fileId` to read one file. Pass `includeDesignData=false` when you only need file data. By default, returns the board data and all associated files.",
  schema: getDesignSchema,
  readOnly: true,
  requiresAuth: false,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  http: { method: "GET" },
  run: async (
    {
      id,
      fileId,
      includeFileContent,
      includeDesignData,
      reviewPreview,
      reviewOrgId,
    },
    ctx,
  ) => {
    const db = getDb();
    let access;
    if (reviewPreview) {
      const orgId = getRequestOrgId();
      if (!orgId || !(await currentRequestUserIsOrgAdmin(orgId))) {
        fail(
          "Only organization owners and admins can preview reviewed designs.",
          { statusCode: 403 },
        );
      }
      const isSuperOrgAdmin = getAppConfig().observability.superOrgId === orgId;
      const targetOrgId = isSuperOrgAdmin ? reviewOrgId : orgId;
      if (!targetOrgId) {
        fail("A customer organization is required for this design preview.", {
          statusCode: 400,
        });
      }
      const [scope] = await db
        .select({
          ownerEmail: schema.designs.ownerEmail,
          orgId: schema.designs.orgId,
        })
        .from(schema.designs)
        .where(
          and(eq(schema.designs.id, id), eq(schema.designs.orgId, targetOrgId)),
        )
        .limit(1);
      if (!scope) fail("Design not found.", { statusCode: 404 });
      const directAccess =
        targetOrgId === orgId ? await resolveAccess("design", id) : null;
      if (directAccess?.resource.orgId === targetOrgId) {
        access = directAccess;
      } else {
        const scopedAccess = await resolveAccess("design", id, {
          userEmail: scope.ownerEmail,
          orgId: targetOrgId,
        });
        if (!scopedAccess || scopedAccess.resource.orgId !== targetOrgId) {
          fail("Design not found.", { statusCode: 404 });
        }
        access = { role: "viewer" as const, resource: scopedAccess.resource };
      }
    } else {
      access = await resolveAccess("design", id);
    }
    if (!access) {
      const error = new Error("Design not found") as Error & {
        statusCode: number;
      };
      error.statusCode = 404;
      throw error;
    }

    const row = access.resource;
    const { authCapability, ...accountAccess } = ctx?.userEmail
      ? currentAccess()
      : {};
    const sourceAccess = authCapability?.startsWith("capability:visual-edit:")
      ? await resolveAccess("design", id, accountAccess, {
          skipResourceBody: true,
        })
      : access;
    const canPersistSource = Boolean(
      !reviewPreview &&
      ctx?.userEmail &&
      sourceAccess &&
      roleSatisfies(sourceAccess.role, "editor"),
    );
    const baseFileFields = {
      id: schema.designFiles.id,
      filename: schema.designFiles.filename,
      fileType: schema.designFiles.fileType,
      pageId: schema.designFiles.pageId,
      contentBytes: sql<
        number | null
      >`octet_length(${schema.designFiles.content})`,
      createdAt: schema.designFiles.createdAt,
      updatedAt: schema.designFiles.updatedAt,
    };
    const fileFilter = fileId
      ? and(
          eq(schema.designFiles.designId, id),
          eq(schema.designFiles.id, fileId),
        )
      : eq(schema.designFiles.designId, id);
    const fileOrder = designFileOrder(schema);
    const files =
      includeFileContent === false
        ? await db
            .select(baseFileFields)
            .from(schema.designFiles)
            .leftJoin(
              schema.designScreenRestoreClaims,
              and(
                eq(
                  schema.designScreenRestoreClaims.designId,
                  schema.designFiles.designId,
                ),
                eq(
                  schema.designScreenRestoreClaims.restoredFileId,
                  schema.designFiles.id,
                ),
              ),
            )
            .where(fileFilter)
            .orderBy(...fileOrder)
        : await db
            .select({ ...baseFileFields, content: schema.designFiles.content })
            .from(schema.designFiles)
            .leftJoin(
              schema.designScreenRestoreClaims,
              and(
                eq(
                  schema.designScreenRestoreClaims.designId,
                  schema.designFiles.designId,
                ),
                eq(
                  schema.designScreenRestoreClaims.restoredFileId,
                  schema.designFiles.id,
                ),
              ),
            )
            .where(fileFilter)
            .orderBy(...fileOrder);

    if (ctx && !reviewPreview && isHumanCaller(ctx)) {
      trackDesignView(ctx, id, access.role, row.visibility);
    }

    const pages = canPersistSource
      ? await ensureDesignPages(id)
      : await readDesignPages(id);
    const previewUrl = previewUrlOf(row.data);
    // The editor loads through this action and needs the URL; only the agent's view is scrubbed.
    const withoutPreviewUrl = <T extends string | null | undefined>(
      text: T,
    ): T =>
      previewUrl && typeof text === "string" && !isHumanCaller(ctx)
        ? (text.split(previewUrl).join("") as T)
        : text;
    const designData =
      includeDesignData === false
        ? null
        : designDataForAccessRole(row.data ?? null, access.role, {
            liveCollaborationEnabled: row.liveCollaborationEnabled === true,
          });
    return {
      id: row.id,
      pages,
      title: row.title,
      description: row.description,
      projectType: row.projectType,
      liveCollaborationEnabled: row.liveCollaborationEnabled === true,
      data:
        typeof designData === "string"
          ? withoutPreviewUrl(designData)
          : designData,
      visibility: row.visibility,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      accessRole: access.role,
      skipIntakeQuestions: isDesignFirstPromptNoQuestionsEnabled(),
      canPersistSource,
      files: files.map((f) => {
        const metadata = {
          id: f.id,
          filename: f.filename,
          fileType: f.fileType,
          pageId: f.pageId,
          contentBytes: f.contentBytes,
          createdAt: f.createdAt,
          updatedAt: f.updatedAt,
        };
        if (includeFileContent === false) return metadata;
        if (!("content" in f)) {
          throw new Error("File content was requested but not selected");
        }
        return {
          ...metadata,
          content: withoutPreviewUrl(f.content as string | null),
        };
      }),
    };
  },
});
