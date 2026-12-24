import { defineAction, fail } from "@agent-native/core/action";
import { seedFromText } from "@agent-native/core/collab";
import { isUniqueViolation } from "@agent-native/core/db";
import { nameTaken, nextFreeName } from "@agent-native/core/free-name/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { designChangeResource } from "../server/lib/design-change-resource.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import { ensureDesignPages } from "../server/lib/design-pages.js";
import { trackDesign } from "../server/lib/design-tracking.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import { readDesignDataForUpdate } from "../server/lib/screen-frame-type-store.js";
import { screenRestoreContentHashes } from "../server/lib/screen-restore-claims.js";
import {
  assertVisualEditBoardDataSize,
  assertVisualEditBoardFileCount,
  assertVisualEditBoardFileSize,
  assertVisualEditCapabilityDesign,
} from "../server/lib/visual-edit-capability.js";
import { withDesignSourceMutationTransaction } from "../server/source-workspace.js";
import {
  mergeCanvasFramePlacements,
  nextFreeCanvasRowY,
  parseCanvasFrameGeometryById,
} from "../shared/canvas-frames.js";
import { getOverviewScreenFileIds } from "../shared/design-files.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import {
  assertDesignHtmlCreateIntegrity,
  describeDesignHtmlIntegrityIssue,
} from "../shared/html-integrity.js";
import { assertHubSpotEmailFileType } from "../shared/hubspot-email-authoring.js";
import {
  HUBSPOT_EMAIL_FRAME_TYPE,
  isHubSpotEmailHtml,
} from "../shared/hubspot-email.js";
import { appFrameScope } from "../shared/interact-location.js";
import { getResponsiveBreakpointWidths } from "../shared/responsive-frame-layout.js";
import { annotateScreenHtmlForPersist } from "../shared/screen-annotation.js";
import {
  frameTypeFromStored,
  resolveScreenFrameType,
  STORED_SCREEN_FRAME_TYPES,
  storedScreenFrameType,
  withScreenFrameTypeLayout,
  withStoredScreenFrameType,
  type ScreenFrameType,
} from "../shared/screen-frame-type.js";
import { normalizeDesignSourceType } from "../shared/source-mode.js";
import { assertDesignWidgetWriteScope } from "./widget-write-scope.js";

const CREATED_SCREEN_WIDTH = 1440;
const CREATED_SCREEN_HEIGHT = 1024;
const CREATED_SCREEN_GAP = 96;
const EDIT_INSTEAD_HINT =
  "To change the existing file, use edit-design instead.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function screenRestoreSnapshotMatches(
  rawSnapshot: string,
  filename: string,
  fileType: string,
  contentHashes: readonly string[],
): { createdAt?: string | null } | null {
  let snapshot: unknown;
  try {
    snapshot = JSON.parse(rawSnapshot);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (
    !isRecord(snapshot) ||
    snapshot.filename !== filename ||
    snapshot.fileType !== fileType ||
    !Array.isArray(snapshot.contentHashes) ||
    !snapshot.contentHashes.some(
      (hash) => typeof hash === "string" && contentHashes.includes(hash),
    )
  ) {
    return null;
  }
  let createdAt: string | null | undefined;
  if (Object.prototype.hasOwnProperty.call(snapshot, "createdAt")) {
    if (snapshot.createdAt === null) {
      createdAt = null;
    } else if (
      typeof snapshot.createdAt !== "string" ||
      !Number.isFinite(Date.parse(snapshot.createdAt))
    ) {
      return null;
    } else {
      createdAt = snapshot.createdAt;
    }
  }
  const hasConnectionMetadata = [
    snapshot.screenMetadata,
    snapshot.localhostScreen,
  ].some(
    (metadata) =>
      isRecord(metadata) &&
      typeof metadata.connectionId === "string" &&
      metadata.connectionId.length > 0,
  );
  return createdAt !== undefined || hasConnectionMetadata
    ? { createdAt }
    : null;
}

const NODE_ID_ATTR = /data-agent-native-node-id=(['"])([^'"]*)\1/g;
const nodeIdsInOrder = (html: string): string[] =>
  [...html.matchAll(NODE_ID_ATTR)].map((m) => String(m[2]));

export default defineAction({
  description:
    "Add a new file to a design project. Validates that the design exists and " +
    "the user has editor access. For HubSpot conversion, save email-safe HTML as a new sibling while preserving its source and pass frameType=hubspot-email. Returns the new file's ID, filename, frameType, and design URL path when the file is renderable.",
  schema: z.object({
    designId: z.string().describe("Design project ID to add the file to"),
    filename: z.string().describe("Filename (e.g. 'index.html', 'styles.css')"),
    content: z.string().describe("File content"),
    restoreClaimId: z
      .string()
      .optional()
      .describe(
        "One-use authorization for restoring a previously deleted Screen.",
      ),
    duplicateSourceFileId: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "Screen in this design to copy metadata from while duplicating.",
      ),
    pageId: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "Page (list-design-pages) to add the frame to. Omit for the first page.",
      ),
    ifNameTaken: z
      .enum(["fail", "next-free"])
      .optional()
      .default("fail")
      .describe(
        'What to do when another file in the design already has this filename. "fail" (the default) refuses with errorCode name_taken and details.suggestion, a free name. "next-free" saves under that free name instead, such as "home-2.html", and the result\'s filename says which. A restore always fails.',
      ),
    fileType: z
      .enum(["html", "css", "jsx", "asset"])
      .optional()
      .default("html")
      .describe("Type of file"),
    frameType: z
      .enum(STORED_SCREEN_FRAME_TYPES)
      .optional()
      .describe(
        'Set "hubspot-email" only for a HubSpot marketing email HTML frame: it is placed 600px wide with no device variants and keeps email authoring rules on later edits. "web" keeps a copied screen ordinary when its HTML still carries a legacy email marker. Omit for every other screen.',
      ),
  }),
  capabilityScopes: ["visual-edit"],
  run: async (
    {
      designId,
      filename,
      content,
      fileType,
      frameType,
      restoreClaimId,
      duplicateSourceFileId,
      pageId,
      ifNameTaken,
    },
    context,
  ) => {
    assertDesignWidgetWriteScope(designId, context, {
      actionName: "create-file",
    });
    if (context?.caller === "mcp-widget-write" && duplicateSourceFileId) {
      fail(
        "This Design widget write capability does not permit copying Screen metadata.",
        {
          errorCode: "mcp_widget_data_path_not_allowed",
          statusCode: 403,
        },
      );
    }
    if (restoreClaimId && duplicateSourceFileId) {
      fail("A Screen cannot be restored and duplicated in the same request.", {
        errorCode: "screen_create_proof_conflict",
        statusCode: 400,
      });
    }
    if (
      filename.includes("..") ||
      filename.includes("/") ||
      filename.includes("\\")
    ) {
      throw new Error("Invalid filename: path traversal not allowed");
    }

    await assertAccess("design", designId, "editor");
    assertVisualEditCapabilityDesign(designId);
    assertVisualEditBoardFileSize(content);
    if (
      pageId &&
      !(await ensureDesignPages(designId)).some((page) => page.id === pageId)
    ) {
      fail("Page not found", { errorCode: "not_found", statusCode: 404 });
    }

    assertHubSpotEmailFileType({
      fileType,
      frameType:
        frameType === undefined
          ? isHubSpotEmailHtml(content)
            ? HUBSPOT_EMAIL_FRAME_TYPE
            : null
          : frameTypeFromStored(frameType),
    });
    const annotatedContent = annotateScreenHtmlForPersist(content, fileType);
    const restoredContentHashes = restoreClaimId
      ? screenRestoreContentHashes(annotatedContent, fileType)
      : [];

    const advisory = assertDesignHtmlCreateIntegrity({
      content: annotatedContent,
      fileType: fileType ?? "html",
      filename,
    });

    await snapshotDesignBeforeAgentEdit(designId, context);

    const requestedId = nanoid();
    const now = new Date().toISOString();

    const insertFile = () =>
      withDesignSourceMutationTransaction(designId, async (tx) => {
        let restoreClaim:
          | {
              id: string;
              designId: string;
              sourceFileId: string;
              snapshot: string;
              consumedAt: string | null;
              restoredFileId: string | null;
            }
          | undefined;
        let id = requestedId;
        let existingRestoredFile:
          | {
              id: string;
              filename: string;
              fileType: string;
              content: string;
              createdAt: string | null;
            }
          | undefined;
        let restoreCreatedAt: string | null | undefined;
        if (restoreClaimId) {
          const [candidate] = await tx
            .select({
              id: schema.designScreenRestoreClaims.id,
              designId: schema.designScreenRestoreClaims.designId,
              sourceFileId: schema.designScreenRestoreClaims.sourceFileId,
              snapshot: schema.designScreenRestoreClaims.snapshot,
              consumedAt: schema.designScreenRestoreClaims.consumedAt,
              restoredFileId: schema.designScreenRestoreClaims.restoredFileId,
            })
            .from(schema.designScreenRestoreClaims)
            .where(
              and(
                eq(schema.designScreenRestoreClaims.id, restoreClaimId),
                eq(schema.designScreenRestoreClaims.designId, designId),
              ),
            )
            .limit(1);
          if (!candidate) {
            fail("This Screen restore is no longer available.", {
              errorCode: "screen_restore_claim_invalid",
              statusCode: 403,
            });
          }
          if (!candidate.sourceFileId) {
            fail("This Screen restore is no longer available.", {
              errorCode: "screen_restore_claim_invalid",
              statusCode: 403,
            });
          }
          if (candidate.restoredFileId) {
            const [boundFile] = await tx
              .select({
                id: schema.designFiles.id,
                filename: schema.designFiles.filename,
                fileType: schema.designFiles.fileType,
                content: schema.designFiles.content,
                createdAt: schema.designFiles.createdAt,
              })
              .from(schema.designFiles)
              .where(
                and(
                  eq(schema.designFiles.designId, designId),
                  eq(schema.designFiles.id, candidate.restoredFileId),
                ),
              )
              .limit(1);
            if (boundFile) {
              if (
                boundFile.filename !== filename ||
                boundFile.fileType !== fileType
              ) {
                fail("This Screen restore is no longer available.", {
                  errorCode: "screen_restore_claim_invalid",
                  statusCode: 403,
                });
              }
              existingRestoredFile = boundFile;
              id = boundFile.id;
            } else {
              const snapshot = screenRestoreSnapshotMatches(
                candidate.snapshot,
                filename,
                fileType,
                restoredContentHashes,
              );
              if (candidate.consumedAt !== null || !snapshot) {
                fail("This Screen restore is no longer available.", {
                  errorCode: "screen_restore_claim_invalid",
                  statusCode: 403,
                });
              }
              id = candidate.restoredFileId;
              restoreCreatedAt = snapshot.createdAt;
            }
          } else {
            const snapshot = screenRestoreSnapshotMatches(
              candidate.snapshot,
              filename,
              fileType,
              restoredContentHashes,
            );
            if (candidate.consumedAt !== null || !snapshot) {
              fail("This Screen restore is no longer available.", {
                errorCode: "screen_restore_claim_invalid",
                statusCode: 403,
              });
            }
            restoreClaim = candidate;
            restoreCreatedAt = snapshot.createdAt;
          }
        }

        if (existingRestoredFile) {
          return {
            id,
            filename: existingRestoredFile.filename,
            content: existingRestoredFile.content,
            fileType: existingRestoredFile.fileType,
            createdAt: existingRestoredFile.createdAt,
            created: false,
            frameType: resolveScreenFrameType({
              designData: await readDesignDataForUpdate(tx, designId),
              fileId: id,
              content: existingRestoredFile.content,
            }),
          };
        }

        const [existing] = await tx
          .select({ id: schema.designFiles.id })
          .from(schema.designFiles)
          .where(
            and(
              eq(schema.designFiles.designId, designId),
              eq(schema.designFiles.filename, filename),
            ),
          )
          .limit(1);
        // The design's lock is held, so a free name picked here is still free
        // at the insert: two copies made at once both save, under two names.
        let savedFilename = filename;
        if (existing) {
          const takenFilenames = new Set(
            (
              await tx
                .select({ filename: schema.designFiles.filename })
                .from(schema.designFiles)
                .where(eq(schema.designFiles.designId, designId))
            ).map((file) => file.filename),
          );
          const freeFilename = nextFreeName(filename, takenFilenames);
          if (ifNameTaken !== "next-free" || restoreClaimId) {
            throw nameTaken("file", filename, freeFilename, {
              hint: EDIT_INSTEAD_HINT,
            });
          }
          savedFilename = freeFilename;
        }

        let duplicateDesignData: string | undefined;
        let copiedDesignData: Record<string, unknown> | undefined;
        let duplicateSourceContent = "";
        if (duplicateSourceFileId) {
          if (fileType !== "html" && fileType !== "jsx") {
            fail("Only a Screen can be duplicated.", {
              errorCode: "design_duplicate_source_invalid",
              statusCode: 400,
            });
          }
          const [sourceFile] = await tx
            .select({
              id: schema.designFiles.id,
              fileType: schema.designFiles.fileType,
              content: schema.designFiles.content,
            })
            .from(schema.designFiles)
            .where(
              and(
                eq(schema.designFiles.designId, designId),
                eq(schema.designFiles.id, duplicateSourceFileId),
              ),
            )
            .limit(1);
          if (
            !sourceFile ||
            (sourceFile.fileType !== "html" && sourceFile.fileType !== "jsx") ||
            sourceFile.fileType !== fileType
          ) {
            fail("The Screen to duplicate is no longer available.", {
              errorCode: "design_duplicate_source_not_found",
              statusCode: 404,
            });
          }
          duplicateSourceContent = sourceFile.content;

          const [design] = await tx
            .select({ data: schema.designs.data })
            .from(schema.designs)
            .where(eq(schema.designs.id, designId))
            .for("update");
          if (!design) {
            fail("Design not found.", {
              errorCode: "not_found",
              statusCode: 404,
            });
          }
          let parsedData: unknown;
          try {
            parsedData = JSON.parse(design.data);
          } catch {
            fail("Design data must be valid JSON.", {
              errorCode: "invalid_design_data",
              statusCode: 400,
            });
          }
          if (!isRecord(parsedData)) {
            fail("Design data must be a JSON object.", {
              errorCode: "invalid_design_data",
              statusCode: 400,
            });
          }
          const nextData = { ...parsedData };
          let copiedMetadata = false;
          for (const mapName of [
            "screenMetadata",
            "localhostScreens",
          ] as const) {
            const currentMap = isRecord(parsedData[mapName])
              ? parsedData[mapName]
              : {};
            const sourceMetadata = currentMap[duplicateSourceFileId];
            if (!isRecord(sourceMetadata)) continue;
            // A copy of the live frame must not inherit its Fusion type, or the copy is locked too.
            const copyOfLiveFrame =
              mapName === "screenMetadata" &&
              normalizeDesignSourceType(sourceMetadata.sourceType) ===
                "fusion" &&
              appFrameScope(sourceMetadata) === null;
            nextData[mapName] = {
              ...currentMap,
              [id]: {
                ...sourceMetadata,
                ...(copyOfLiveFrame ? { sourceType: "inline" } : {}),
              },
            };
            copiedMetadata = true;
          }
          if (copiedMetadata) {
            copiedDesignData = nextData;
            duplicateDesignData = JSON.stringify(nextData);
          }
        }
        // The type commits with the insert: markerless email HTML has no
        // other record of being an email if the placement write below fails.
        // A duplicate copies its source's stored type, which a leftover
        // marker in the copied HTML must not override.
        const insertedFrameType =
          frameType ??
          (storedScreenFrameType(copiedDesignData, id) === undefined &&
          isHubSpotEmailHtml(annotatedContent)
            ? HUBSPOT_EMAIL_FRAME_TYPE
            : undefined);
        if (insertedFrameType !== undefined) {
          const base =
            copiedDesignData ?? (await readDesignDataForUpdate(tx, designId));
          // The type's layout commits with it. A web copy of an email source
          // arrives with the source's email layout metadata, which the web
          // type must not keep.
          duplicateDesignData = JSON.stringify(
            withScreenFrameTypeLayout(
              base,
              id,
              insertedFrameType,
              insertedFrameType === "web"
                ? resolveScreenFrameType({
                    designData: base,
                    fileId: id,
                    content: annotatedContent,
                  })
                : null,
            ),
          );
        }

        const createdAt =
          restoreCreatedAt === undefined ? now : restoreCreatedAt;
        // Counted under the design's source-mutation lock, so concurrent
        // creates cannot all see room for one more file.
        await assertVisualEditBoardFileCount(designId, tx);
        await tx.insert(schema.designFiles).values({
          id,
          designId,
          filename: savedFilename,
          fileType: fileType ?? "html",
          content: annotatedContent,
          pageId: pageId ?? null,
          createdAt,
          updatedAt: now,
        });

        if (duplicateSourceFileId) {
          // A copy has no capture of its own; without one Build skips its edits.
          const sourceCaptures = await tx
            .select()
            .from(schema.designFrameCaptures)
            .where(
              and(
                eq(schema.designFrameCaptures.designId, designId),
                eq(schema.designFrameCaptures.frameId, duplicateSourceFileId),
              ),
            )
            .orderBy(desc(schema.designFrameCaptures.capturedAt))
            .limit(1);
          // The client gives a copy fresh node ids; the capture must follow or
          // nothing in the copy matches it and Build reports the whole frame removed.
          const oldIds = nodeIdsInOrder(duplicateSourceContent);
          const newIds = nodeIdsInOrder(annotatedContent);
          const idMap =
            oldIds.length === newIds.length
              ? new Map(
                  oldIds.flatMap((old, i) => {
                    const next = newIds[i];
                    return next ? [[old, next] as const] : [];
                  }),
                )
              : new Map<string, string>();
          for (const sourceCapture of sourceCaptures) {
            await tx.insert(schema.designFrameCaptures).values({
              ...sourceCapture,
              id: nanoid(),
              frameId: id,
              html: sourceCapture.html.replace(NODE_ID_ATTR, (m, q, old) =>
                idMap.has(old)
                  ? `data-agent-native-node-id=${q}${idMap.get(old)}${q}`
                  : m,
              ),
              elements: Object.fromEntries(
                Object.entries(sourceCapture.elements).map(([key, el]) => [
                  idMap.get(key) ?? key,
                  el,
                ]),
              ),
            });
          }
        }

        if (restoreClaim) {
          const [boundClaim] = await tx
            .update(schema.designScreenRestoreClaims)
            .set({ restoredFileId: id })
            .where(
              and(
                eq(schema.designScreenRestoreClaims.id, restoreClaim.id),
                eq(schema.designScreenRestoreClaims.designId, designId),
                isNull(schema.designScreenRestoreClaims.consumedAt),
                isNull(schema.designScreenRestoreClaims.restoredFileId),
              ),
            )
            .returning({ id: schema.designScreenRestoreClaims.id });
          if (!boundClaim) {
            fail("This Screen restore was already used.", {
              errorCode: "screen_restore_claim_used",
              statusCode: 403,
            });
          }
        }

        if (duplicateDesignData !== undefined) {
          assertVisualEditBoardDataSize(duplicateDesignData);
        }
        await tx
          .update(schema.designs)
          .set({
            updatedAt: now,
            ...(duplicateDesignData === undefined
              ? {}
              : { data: duplicateDesignData }),
          })
          .where(eq(schema.designs.id, designId));
        return {
          id,
          filename: savedFilename,
          content: annotatedContent,
          fileType: fileType ?? "html",
          createdAt,
          created: true,
          frameType:
            insertedFrameType === undefined
              ? resolveScreenFrameType({
                  designData: copiedDesignData,
                  fileId: id,
                  content: annotatedContent,
                })
              : frameTypeFromStored(insertedFrameType),
        };
      });
    // A writer that doesn't take the design's lock, such as an import, can
    // claim the name between the check and the insert. The unique index
    // refuses this file then, so nothing is overwritten.
    const insertUnderFreeName = async (
      attempt: number,
    ): Promise<Awaited<ReturnType<typeof insertFile>>> => {
      try {
        return await insertFile();
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const taken = new Set(
          (
            await getDb()
              .select({ filename: schema.designFiles.filename })
              .from(schema.designFiles)
              .where(eq(schema.designFiles.designId, designId))
          ).map((file) => file.filename),
        );
        // If the name is still free, some other key refused the insert, and
        // that error stands.
        if (!taken.has(filename)) throw error;
        // A create that asked for the free name looks for it again.
        if (ifNameTaken === "next-free" && !restoreClaimId && attempt < 3) {
          return insertUnderFreeName(attempt + 1);
        }
        throw nameTaken("file", filename, nextFreeName(filename, taken), {
          hint: EDIT_INSTEAD_HINT,
        });
      }
    };
    const createdFile = await insertUnderFreeName(1);

    const { id } = createdFile;
    await seedFromText(id, createdFile.content);

    const db = getDb();

    const resolvedFileType = createdFile.fileType;
    const renderable =
      (resolvedFileType === "html" || resolvedFileType === "jsx") &&
      createdFile.content.trim().length > 0;

    let createdFrameType: ScreenFrameType | null = createdFile.frameType;
    if (renderable && createdFile.created) {
      const screenFiles = await db
        .select({
          id: schema.designFiles.id,
          filename: schema.designFiles.filename,
          fileType: schema.designFiles.fileType,
        })
        .from(schema.designFiles)
        .where(eq(schema.designFiles.designId, designId));
      const screenFileIds = getOverviewScreenFileIds(screenFiles);

      await mutateDesignData({
        designId,
        mutate: (current) => {
          const existingFrames = parseCanvasFrameGeometryById(
            current.canvasFrames,
          );
          // A duplicate arrives with its source's metadata, which may already
          // say "web" for HTML that still carries the legacy email marker.
          createdFrameType =
            frameType === undefined
              ? resolveScreenFrameType({
                  designData: current,
                  fileId: id,
                  content: createdFile.content,
                })
              : frameTypeFromStored(frameType);
          if (id in existingFrames) {
            const storedType = frameType ?? createdFrameType;
            return storedType
              ? withStoredScreenFrameType(current, id, storedType)
              : current;
          }
          const emailFrame = createdFrameType === HUBSPOT_EMAIL_FRAME_TYPE;
          const currentScreenMetadata = isRecord(current.screenMetadata)
            ? current.screenMetadata
            : {};
          const merged = mergeCanvasFramePlacements({
            existing: current.canvasFrames,
            placements: [
              {
                fileId: id,
                filename: createdFile.filename,
                x: 0,
                y: nextFreeCanvasRowY(
                  current.canvasFrames,
                  CREATED_SCREEN_GAP,
                  {
                    responsiveLayout: {
                      screenFileIds,
                      screenMetadataByFileId: current.screenMetadata,
                      breakpointWidths: getResponsiveBreakpointWidths(
                        current.breakpointSet,
                      ),
                    },
                  },
                ),
                width: emailFrame ? 600 : CREATED_SCREEN_WIDTH,
                height: emailFrame ? 800 : CREATED_SCREEN_HEIGHT,
              },
            ],
            resolveFileId: (placement) => placement.fileId,
          });
          const placed = {
            ...current,
            canvasFrames: merged.canvasFrames,
            ...(emailFrame
              ? {
                  screenMetadata: {
                    ...currentScreenMetadata,
                    [id]: {
                      ...(isRecord(currentScreenMetadata[id])
                        ? currentScreenMetadata[id]
                        : {}),
                      width: 600,
                      height: 800,
                      heightMode: "hug",
                      heightPinned: false,
                      breakpointWidths: [],
                      frameType: HUBSPOT_EMAIL_FRAME_TYPE,
                    },
                  },
                }
              : {}),
          };
          return placed;
        },
        isApplied: (current) =>
          Boolean(parseCanvasFrameGeometryById(current.canvasFrames)[id]) &&
          (createdFrameType === HUBSPOT_EMAIL_FRAME_TYPE
            ? storedScreenFrameType(current, id) === HUBSPOT_EMAIL_FRAME_TYPE
            : frameType !== "web" ||
              storedScreenFrameType(current, id) === "web"),
      });

      trackDesign(
        "design_output_created",
        {
          output_id: designId,
          output_type: "design",
          file_type: resolvedFileType,
          source: "create_file_action",
        },
        context,
      );
    }

    return {
      id,
      designId,
      filename: createdFile.filename,
      fileType: resolvedFileType,
      frameType: createdFrameType,
      createdAt: createdFile.createdAt,
      renderable,
      _receipt: designOutputWriteReceipt(designId, createdFile.created ? 1 : 0),
      urlPath: renderable
        ? `/design/${encodeURIComponent(designId)}?editorView=overview&screen=${encodeURIComponent(id)}`
        : null,
      ...(advisory.length > 0
        ? { warnings: advisory.map(describeDesignHtmlIntegrityIssue) }
        : {}),
    };
  },
  changeResource: (p, result) => designChangeResource(p.designId, result),
});
