import {
  defineAction,
  defineActionErrors,
  type ActionErrors,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { isAnStudioEnabled } from "../server/lib/an-studio.js";
import {
  MAX_CHANGES_PER_BUILD as MAX_BUILD_CHANGES,
  settleBuildBatch,
} from "../server/lib/build-frame-changes.js";
import { designChangeResource } from "../server/lib/design-change-resource.js";
import {
  mutateDesignData,
  type DesignDataRecord,
} from "../server/lib/design-data-mutation.js";
import {
  CaptureFileStorageUnavailableError,
  CaptureResourceTypeRefusedError,
  moveDataUrlsToFiles,
  hasFrameCapture,
  readFrameCapture,
  saveFrameCapture,
} from "../server/lib/frame-captures.js";
import type {
  AppFrameCapture,
  FrameCaptureScope,
} from "../shared/app-frames.js";
import {
  parseCanvasFrameGeometryById,
  type CanvasFrameGeometry,
} from "../shared/canvas-frames.js";
import { sanitizeMarkup } from "../shared/capture-sanitize.js";
import {
  getDuplicateScreenGeometry,
  type DuplicateScreenGeometry,
} from "../shared/duplicate-screen-geometry.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import {
  CAPTURE_MAX_CHARS,
  CAPTURE_MAX_DIMENSION_PX,
  captureFilename,
  parseInteractCaptureApp,
  shapeCapturedHtml,
  type InteractCaptureMode,
} from "../shared/interact-capture.js";
import { itemAt } from "../shared/item-at.js";
import {
  changeLanded,
  changeKey,
  diffFrameAgainstCapture,
  type PendingChange,
} from "../shared/pending-changes.js";
import { annotateScreenHtmlForPersist } from "../shared/screen-annotation.js";
import createFile from "./create-file.js";
import deleteFile from "./delete-file.js";
import updateFile from "./update-file.js";
import { assertDesignWidgetWriteScope } from "./widget-write-scope.js";

type CaptureErrorCode =
  | "capture_needs_live_page"
  | "capture_too_large"
  | "capture_size_too_large"
  | "capture_source_not_found"
  | "capture_viewport_required"
  | "capture_part_not_found"
  | "capture_part_ambiguous"
  | "capture_document_invalid"
  | "capture_empty"
  | "capture_app_invalid"
  | "capture_file_storage_unavailable"
  | "capture_resource_type_refused"
  | "capture_frame_not_found"
  | "capture_refresh_not_saved"
  | "capture_build_change_unreadable";

const errors: ActionErrors<CaptureErrorCode> = defineActionErrors(
  "capture_needs_live_page",
  "capture_too_large",
  "capture_size_too_large",
  "capture_source_not_found",
  "capture_viewport_required",
  "capture_part_not_found",
  "capture_part_ambiguous",
  "capture_document_invalid",
  "capture_empty",
  "capture_app_invalid",
  "capture_file_storage_unavailable",
  "capture_resource_type_refused",
  "capture_frame_not_found",
  "capture_refresh_not_saved",
  "capture_build_change_unreadable",
);

const DEFAULT_CAPTURE_WIDTH = 1440;
const DEFAULT_CAPTURE_HEIGHT = 1024;

const dimension = z
  .number()
  .positive()
  .describe(`CSS pixels, at most ${CAPTURE_MAX_DIMENSION_PX}`);
const scrollOffset = z
  .number()
  .min(0)
  .max(1_000_000)
  .describe("CSS pixels scrolled");

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function frameFor(
  frames: Record<string, CanvasFrameGeometry>,
  fileId: string,
): CanvasFrameGeometry | undefined {
  return Object.prototype.hasOwnProperty.call(frames, fileId)
    ? frames[fileId]
    : undefined;
}

function isCompleteGeometry(
  geometry: CanvasFrameGeometry | undefined,
): geometry is DuplicateScreenGeometry {
  return (
    typeof geometry?.x === "number" &&
    typeof geometry.y === "number" &&
    typeof geometry.width === "number" &&
    typeof geometry.height === "number"
  );
}

function captureFrameSize(
  mode: InteractCaptureMode,
  viewport: { width: number; height: number } | undefined,
  size: { width: number; height: number } | undefined,
): { width: number; height: number } {
  const chosen = mode === "visible" ? (viewport ?? size) : (size ?? viewport);
  return {
    width: Math.max(1, Math.round(chosen?.width ?? DEFAULT_CAPTURE_WIDTH)),
    height: Math.max(1, Math.round(chosen?.height ?? DEFAULT_CAPTURE_HEIGHT)),
  };
}

async function prepareAppFrame(
  app: unknown,
  content: string,
  mode: InteractCaptureMode,
  nodeId: string | undefined,
): Promise<
  Omit<Parameters<typeof saveFrameCapture>[0], "designId" | "frameId">
> {
  const parsed = parseInteractCaptureApp(app);
  const scope: FrameCaptureScope | null =
    mode === "page"
      ? "page"
      : mode === "visible"
        ? "viewport"
        : nodeId
          ? { nodeId }
          : null;
  if (!parsed || !scope) {
    errors.fail(
      "The running app's capture details are not valid.",
      "capture_app_invalid",
      { statusCode: 400 },
    );
  }
  const capturedBy = getRequestUserEmail();
  if (!capturedBy) {
    // guard:allow-bare-error — invariant: the editor access check above already required a signed-in user
    throw new Error("A running-app capture needs a signed-in user");
  }
  let html: string;
  try {
    html = await moveDataUrlsToFiles(content, capturedBy);
  } catch (error) {
    if (error instanceof CaptureResourceTypeRefusedError) {
      errors.fail(error.message, "capture_resource_type_refused", {
        statusCode: 422,
      });
    }
    if (!(error instanceof CaptureFileStorageUnavailableError)) throw error;
    errors.fail(error.message, "capture_file_storage_unavailable", {
      statusCode: 422,
    });
  }
  const kept = new Set(
    Array.from(
      html.matchAll(/data-agent-native-node-id="([^"]+)"/g),
      (match) => match[1],
    ),
  );
  return {
    html,
    elements: Object.fromEntries(
      Object.entries(parsed.elements).filter(([id]) => kept.has(id)),
    ),
    location: parsed.location,
    scope,
    capturedBy,
  };
}

const sentChangeSchema = z
  .object({
    nodeId: z.string(),
    property: z.string(),
    before: z.string(),
    after: z.string(),
    anchor: z.object({
      file: z.string(),
      line: z.number(),
      column: z.number(),
    }),
  })
  .passthrough();

async function sentChanges(
  designId: string,
  frameId: string,
): Promise<Array<{ batchId: string | null; change: PendingChange }>> {
  const rows = await getDb()
    .select({
      batchId: schema.designFusionEdits.batchId,
      change: schema.designFusionEdits.change,
    })
    .from(schema.designFusionEdits)
    .where(
      and(
        eq(schema.designFusionEdits.designId, designId),
        eq(schema.designFusionEdits.frameId, frameId),
        eq(schema.designFusionEdits.status, "sent"),
      ),
    )
    .limit(MAX_BUILD_CHANGES);
  return rows.map((row) => {
    const change: unknown = JSON.parse(row.change ?? "null");
    if (!sentChangeSchema.safeParse(change).success) {
      errors.fail(
        "A sent build change could not be read back.",
        "capture_build_change_unreadable",
        { statusCode: 500 },
      );
    }
    return { batchId: row.batchId, change: change as PendingChange };
  });
}

interface RefreshedFrame {
  frame: { id: string; filename: string; content: string };
  unbuilt: PendingChange[];
}

async function frameToRefresh(
  designId: string,
  frameId: string,
  appFrame: unknown,
  buildBatchId: string | undefined,
  discardEdits: boolean,
): Promise<RefreshedFrame> {
  if (!appFrame) {
    errors.fail(
      "Refresh needs a capture from the running app.",
      "capture_app_invalid",
      { statusCode: 400 },
    );
  }
  const frame = await readFrameFile(designId, frameId);
  const capture = frame ? await readFrameCapture(designId, frameId) : null;
  if (!frame || !capture) {
    errors.fail(
      "The frame to refresh is no longer a captured app frame in this design.",
      "capture_frame_not_found",
      { statusCode: 404 },
    );
  }
  if (discardEdits) return { frame, unbuilt: [] };
  const { elements } = capture.capture;
  const sent = await sentChanges(designId, frameId);
  const sentKeys = new Set(sent.map(({ change }) => changeKey(change)));
  const edits = diffFrameAgainstCapture(
    { id: frameId, html: frame.content },
    { html: capture.html, elements },
  ).filter((change) => !sentKeys.has(changeKey(change)));
  const editKeys = new Set(edits.map(changeKey));
  const undos = sent
    .filter(
      ({ batchId, change }) =>
        batchId === buildBatchId &&
        change.property !== "add" &&
        change.property !== "remove",
    )
    .map(({ change }) => change)
    .map((change) => ({
      ...change,
      before: change.after,
      after: change.before,
    }))
    .filter((undo) => changeLanded(undo, frame.content, elements))
    .filter((undo) => !editKeys.has(changeKey(undo)));
  return { frame, unbuilt: [...edits, ...undos] };
}

async function readFrameFile(
  designId: string,
  frameId: string,
): Promise<{ id: string; filename: string; content: string } | undefined> {
  return itemAt(
    await getDb()
      .select({
        id: schema.designFiles.id,
        filename: schema.designFiles.filename,
        content: schema.designFiles.content,
      })
      .from(schema.designFiles)
      .where(
        and(
          eq(schema.designFiles.designId, designId),
          eq(schema.designFiles.id, frameId),
        ),
      )
      .limit(1),
    0,
  );
}

export default defineAction({
  description:
    "Copy a running Interact page onto the canvas as a new editable HTML screen placed to the right of its source screen. " +
    'mode "page" keeps the whole page at its document scroll size (pass size; without it the screen hugs its content), "visible" keeps a viewport-sized frame of what was on screen (needs viewport), and "part" keeps one element and the page styles (needs nodeId or a marked element). ' +
    "html is the live page's DOM snapshot, which only the open Interact preview can produce; without it the action fails with capture_needs_live_page. Returns the new screen's id.",
  errors,
  capabilityScopes: ["visual-edit"],
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  schema: z.object({
    designId: z.string().min(1).describe("Design project ID."),
    sourceFileId: z
      .string()
      .min(1)
      .describe("Screen the page was captured from; the copy goes beside it."),
    html: z
      .string()
      .optional()
      .describe(
        "Serialized DOM of the live page from the Interact preview. Required: the server cannot render a page itself.",
      ),
    mode: z
      .enum(["page", "visible", "part"])
      .describe(
        'What to keep: "page" (whole page), "visible" (what was on screen), or "part" (one element).',
      ),
    nodeId: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        'For mode "part": the data-agent-native-node-id of the element to keep, when html has no capture marker.',
      ),
    viewport: z
      .object({
        width: dimension,
        height: dimension,
        scrollX: scrollOffset,
        scrollY: scrollOffset,
      })
      .optional()
      .describe(
        'The page viewport and scroll position at capture time. Required for mode "visible".',
      ),
    app: z
      .unknown()
      .optional()
      .describe(
        "Running-app capture details from the Interact preview: the page's route, state and width, and each element's code location keyed by data-agent-native-node-id.",
      ),
    buildBatchId: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Refresh after a Build: the batch whose changes this frame is waiting on. Marks each change landed or missed and re-applies the missed ones.",
      ),
    refreshFrameId: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Refresh: replace this captured app frame with the new capture instead of adding a screen. Needs app. The frame keeps its place, and its previous capture stays in its history.",
      ),
    discardEdits: z
      .boolean()
      .optional()
      .describe(
        "Refresh: drop the frame's unbuilt edits, and the edits of the Build being settled that missed, and show the new capture as is. Without it, those edits are re-applied and any that cannot be placed come back in build.unplaced.",
      ),
    size: z
      .object({ width: dimension, height: dimension })
      .optional()
      .describe(
        'Frame size for the new screen. For mode "page", the document\'s full scroll size (scrollWidth/scrollHeight, or the viewport when the document does not scroll); for mode "part", the picked element\'s size. Mode "visible" uses the viewport.',
      ),
  }),
  outputSchema: z.object({
    id: z.string(),
    designId: z.string(),
    filename: z.string(),
    mode: z.enum(["page", "visible", "part"]),
    placement: z.enum(["beside-source", "next-row", "refreshed"]),
    width: z.number(),
    height: z.number(),
    urlPath: z.string().nullable(),
    message: z.string(),
    appCapture: z.object({ firstCapture: z.boolean() }).optional(),
    build: z
      .object({
        landed: z.number(),
        missed: z.number(),
        reapplied: z.number(),
        unplaced: z.array(
          z.object({
            nodeId: z.string(),
            property: z.string(),
            before: z.string(),
            after: z.string(),
          }),
        ),
      })
      .optional(),
    _receipt: z.object({
      changed: z.boolean(),
      verified: z.boolean(),
      summary: z.string(),
      subject: z.string(),
    }),
  }),
  run: async (
    {
      designId,
      sourceFileId,
      html,
      mode,
      nodeId,
      viewport,
      size,
      app,
      refreshFrameId,
      buildBatchId,
      discardEdits,
    },
    context,
  ) => {
    assertDesignWidgetWriteScope(designId, context, {
      actionName: "capture-screen-to-canvas",
    });
    await assertAccess("design", designId, "editor");
    const studio =
      (app ?? refreshFrameId ?? buildBatchId) !== undefined &&
      (await isAnStudioEnabled(designId));
    if (studio && discardEdits && !refreshFrameId) {
      errors.fail(
        "discardEdits only goes with a refresh.",
        "capture_app_invalid",
        { statusCode: 400 },
      );
    }
    if (studio && buildBatchId && !refreshFrameId) {
      errors.fail(
        "A Build's batch id only goes with the frame being refreshed.",
        "capture_app_invalid",
        { statusCode: 400 },
      );
    }

    if (!html?.trim()) {
      errors.fail(
        "A capture needs the live page. Use Capture to the canvas from the Interact toolbar, which reads the open preview.",
        "capture_needs_live_page",
        { statusCode: 422 },
      );
    }
    if (html.length > CAPTURE_MAX_CHARS) {
      errors.fail(
        "This page is too large to capture. Try What's on screen or Pick a part.",
        "capture_too_large",
        {
          statusCode: 413,
          details: { maxChars: CAPTURE_MAX_CHARS, chars: html.length },
        },
      );
    }
    const oversize = [viewport, size].find(
      (box) =>
        box !== undefined &&
        (box.width > CAPTURE_MAX_DIMENSION_PX ||
          box.height > CAPTURE_MAX_DIMENSION_PX),
    );
    if (oversize) {
      errors.fail(
        `Capture frames are at most ${CAPTURE_MAX_DIMENSION_PX}px on each side; pass a smaller size, such as the top ${CAPTURE_MAX_DIMENSION_PX}px of the page.`,
        "capture_size_too_large",
        {
          statusCode: 400,
          details: {
            maxPx: CAPTURE_MAX_DIMENSION_PX,
            width: oversize.width,
            height: oversize.height,
          },
        },
      );
    }
    if (mode === "visible" && !viewport) {
      errors.fail(
        'mode "visible" needs the viewport and scroll position.',
        "capture_viewport_required",
        { statusCode: 400 },
      );
    }

    const source = itemAt(
      await getDb()
        .select({
          id: schema.designFiles.id,
          filename: schema.designFiles.filename,
          fileType: schema.designFiles.fileType,
          pageId: schema.designFiles.pageId,
        })
        .from(schema.designFiles)
        .where(
          and(
            eq(schema.designFiles.designId, designId),
            eq(schema.designFiles.id, sourceFileId),
          ),
        )
        .limit(1),
      0,
    );
    if (!source || source.fileType !== "html") {
      errors.fail(
        "The screen this capture came from is no longer in the design.",
        "capture_source_not_found",
        { statusCode: 404 },
      );
    }

    const shaped = shapeCapturedHtml(html, {
      mode,
      ...(nodeId !== undefined ? { nodeId } : {}),
      ...(viewport !== undefined ? { viewport } : {}),
    });
    if (!shaped.ok) {
      if (shaped.reason === "part-not-found") {
        errors.fail(
          "The picked part is not in the captured page.",
          "capture_part_not_found",
          { statusCode: 422 },
        );
      }
      if (shaped.reason === "part-ambiguous") {
        errors.fail(
          "More than one element in the captured page has that id; pick the part again.",
          "capture_part_ambiguous",
          { statusCode: 422 },
        );
      }
      if (shaped.reason === "viewport-required") {
        errors.fail(
          'mode "visible" needs the viewport and scroll position.',
          "capture_viewport_required",
          { statusCode: 400 },
        );
      }
      errors.fail(
        "The captured page is not an HTML document.",
        "capture_document_invalid",
        { statusCode: 422 },
      );
    }
    const content = sanitizeMarkup(shaped.html, {
      keepStyleElements: true,
      allowDataImages: true,
    }).trim();
    if (!/<body\b[^>]*>[\s\S]*<[a-z]/i.test(content)) {
      errors.fail(
        "Nothing was left to place after removing scripts and embeds from the capture.",
        "capture_empty",
        { statusCode: 422 },
      );
    }
    if (content.length > CAPTURE_MAX_CHARS) {
      errors.fail(
        "This page is too large to capture. Try What's on screen or Pick a part.",
        "capture_too_large",
        {
          statusCode: 413,
          details: { maxChars: CAPTURE_MAX_CHARS, chars: content.length },
        },
      );
    }

    const appFrame =
      studio && app !== undefined
        ? await prepareAppFrame(app, content, mode, nodeId)
        : null;

    const refreshed =
      studio && refreshFrameId
        ? await frameToRefresh(
            designId,
            refreshFrameId,
            appFrame,
            buildBatchId,
            discardEdits === true,
          )
        : null;
    if (refreshed && appFrame) {
      await updateFile.run(
        { id: refreshed.frame.id, content: appFrame.html },
        context,
      );
      const written = await readFrameFile(designId, refreshed.frame.id);
      if (
        written?.content !== annotateScreenHtmlForPersist(appFrame.html, "html")
      ) {
        errors.fail(
          "The refreshed frame was not saved; it still shows the previous capture.",
          "capture_refresh_not_saved",
          { statusCode: 409 },
        );
      }
    }
    const created = refreshed
      ? {
          ...refreshed.frame,
          urlPath: `/design/${encodeURIComponent(designId)}?editorView=overview&screen=${encodeURIComponent(refreshed.frame.id)}`,
        }
      : await createFile.run(
          {
            designId,
            filename: captureFilename(source.filename),
            content: appFrame?.html ?? content,
            fileType: "html",
            ...(source.pageId ? { pageId: source.pageId } : {}),
            ifNameTaken: "next-free",
          },
          context,
        );

    let savedCapture: AppFrameCapture | null = null;
    let firstAppCapture = false;
    if (appFrame) {
      firstAppCapture = !(await hasFrameCapture(designId));
      try {
        savedCapture = await saveFrameCapture({
          ...appFrame,
          // Must match what createFile persists, or the diff counts save-time ids and text wrappers as edits.
          html: annotateScreenHtmlForPersist(appFrame.html, "html"),
          designId,
          frameId: created.id,
          sourceScreenId: sourceFileId,
        });
      } catch (error) {
        if (refreshed) {
          await updateFile.run(
            { id: refreshed.frame.id, content: refreshed.frame.content },
            context,
          );
        } else {
          await deleteFile.run({ id: created.id, designId }, context);
        }
        throw error;
      }
    }

    const frameSize = captureFrameSize(mode, viewport, size);
    const fixedHeight =
      mode === "visible" || (mode === "page" && size !== undefined);
    const placed: { placement: "beside-source" | "next-row" | "refreshed" } = {
      placement: refreshed ? "refreshed" : "next-row",
    };
    await mutateDesignData({
      designId,
      mutate: (current: DesignDataRecord) => {
        const frames = parseCanvasFrameGeometryById(current.canvasFrames);
        const sourceGeometry = frameFor(frames, sourceFileId);
        const createdGeometry = frameFor(frames, created.id) ?? {};
        let nextGeometry: CanvasFrameGeometry = {
          ...createdGeometry,
          ...frameSize,
        };
        if (!refreshed && isCompleteGeometry(sourceGeometry)) {
          const occupied = Object.entries(frames)
            .filter(([frameId]) => frameId !== created.id)
            .map(([, geometry]) => geometry)
            .filter(isCompleteGeometry);
          const { rotation: _rotation, ...unrotated } = sourceGeometry;
          nextGeometry = getDuplicateScreenGeometry(
            { ...unrotated, ...frameSize },
            occupied,
          );
          placed.placement = "beside-source";
        }
        const screenMetadata = isRecord(current.screenMetadata)
          ? current.screenMetadata
          : {};
        const createdMetadata = isRecord(screenMetadata[created.id])
          ? screenMetadata[created.id]
          : {};
        return {
          ...current,
          canvasFrames: {
            ...(isRecord(current.canvasFrames) ? current.canvasFrames : {}),
            [created.id]: nextGeometry,
          },
          screenMetadata: {
            ...screenMetadata,
            [created.id]: {
              ...(createdMetadata as Record<string, unknown>),
              width: frameSize.width,
              height: frameSize.height,
              heightMode: fixedHeight ? "fixed" : "hug",
              heightPinned: fixedHeight,
              // A copy without its own type inherits the design's Fusion type and reads as the live frame.
              ...(refreshed ? {} : { sourceType: "inline" }),
              ...(savedCapture
                ? {
                    appCapture: {
                      location: savedCapture.location,
                      scope: savedCapture.scope,
                      capturedAt: savedCapture.capturedAt,
                      capturedAfterRunId: savedCapture.capturedAfterRunId,
                      currentCaptureId: savedCapture.currentCaptureId,
                    },
                  }
                : {}),
            },
          },
        };
      },
      isApplied: (persisted) => {
        const frame = frameFor(
          parseCanvasFrameGeometryById(persisted.canvasFrames),
          created.id,
        );
        const metadata = isRecord(persisted.screenMetadata)
          ? persisted.screenMetadata[created.id]
          : undefined;
        const appCapture = isRecord(metadata) ? metadata.appCapture : undefined;
        return (
          frame?.width === frameSize.width &&
          (!savedCapture ||
            (isRecord(appCapture) &&
              appCapture.currentCaptureId === savedCapture.currentCaptureId))
        );
      },
    });

    const settled =
      refreshed && (buildBatchId || refreshed.unbuilt.length > 0)
        ? await settleBuildBatch(
            designId,
            buildBatchId,
            refreshed.frame.id,
            context,
            { reapply: refreshed.unbuilt, keepMissed: discardEdits !== true },
          )
        : null;

    const { placement } = placed;
    return {
      id: created.id,
      designId,
      filename: created.filename,
      mode,
      placement,
      width: frameSize.width,
      height: frameSize.height,
      urlPath: created.urlPath,
      message:
        placement === "refreshed"
          ? `Refreshed ${created.filename} from ${source.filename}; its previous capture is kept in its history.`
          : placement === "beside-source"
            ? `Captured ${source.filename} as ${created.filename}, placed to its right.`
            : `Captured ${source.filename} as ${created.filename}; the source screen has no canvas position, so the copy went on the next row.`,
      ...(savedCapture
        ? { appCapture: { firstCapture: firstAppCapture } }
        : {}),
      ...(settled
        ? {
            build: {
              ...settled,
              unplaced: settled.unplaced.map(
                ({ nodeId, property, before, after }) => ({
                  nodeId,
                  property,
                  before,
                  after,
                }),
              ),
            },
          }
        : {}),
      _receipt: designOutputWriteReceipt(designId, 1),
    };
  },
  changeResource: (p, result) => designChangeResource(p.designId, result),
});
