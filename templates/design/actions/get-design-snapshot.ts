import { defineAction, embedApp } from "@agent-native/core";
import { resolveToolMaxResultChars } from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";
import { resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { isAnStudioEnabled } from "../server/lib/an-studio.js";
import { collectPendingChanges } from "../server/lib/build-frame-changes.js";
import { buildDesignSnapshot } from "../server/lib/design-snapshot.js";
import {
  parseDesignTemplateData,
  readDesignTemplateSource,
} from "../server/lib/design-template-data.js";
import { readFrameCapture } from "../server/lib/frame-captures.js";
import { readFrameStatuses } from "../server/lib/frame-status.js";
import { parseDesignDataBlob, readFusionApp } from "../shared/full-app.js";
import { lockedLayerSnapshots } from "../shared/locked-layers.js";
import { resolveScreenFrameType } from "../shared/screen-frame-type.js";
import "../server/db/index.js";

function designDeepLink(designId: string): string {
  return buildDeepLink({
    app: "design",
    view: "editor",
    params: { designId },
  });
}

function resultChars(value: unknown): number {
  return JSON.stringify(value, null, 2).length;
}

const EDITOR_ROLES = new Set(["owner", "editor", "admin"]);
const MAX_UNBUILT_EDITS_PER_FRAME = 20;

async function readCapturedFrames(
  designId: string,
  fileIds: string[],
  canEdit: boolean,
) {
  const reads = await Promise.all(
    fileIds.map(async (fileId) => ({
      fileId,
      read: await readFrameCapture(designId, fileId),
    })),
  );
  const captured = reads.flatMap(({ fileId, read }) =>
    read ? [{ fileId, capture: read.capture }] : [],
  );
  if (captured.length === 0) return [];
  const statuses = await readFrameStatuses(designId);
  const changes = canEdit ? await collectPendingChanges(designId) : [];
  const frameStatuses: Partial<typeof statuses.frames> = statuses.frames;
  return captured.map(({ fileId, capture }) => {
    const status = frameStatuses[fileId];
    const frameChanges = changes.filter((change) => change.frameId === fileId);
    return {
      fileId,
      sourcePage: capture.location,
      codeChanged: status?.codeChanged ?? false,
      statusUnknown: status?.statusUnknown ?? true,
      ...(canEdit
        ? {
            unbuiltEditCount: frameChanges.length,
            unbuiltEdits: frameChanges
              .slice(0, MAX_UNBUILT_EDITS_PER_FRAME)
              .map(({ property, before, after }) => ({
                property,
                before,
                after,
              })),
          }
        : {}),
    };
  });
}

export default defineAction({
  description:
    "Get the CURRENT state of a design for an external agent to continue " +
    "from. Returns live file contents (Yjs collab text when a file is being " +
    "edited live, otherwise the stored content), the design's tweak " +
    "definitions, the user's applied tweak selections, and the resolved CSS " +
    "custom-property values so the agent sees the *tuned* design, not the " +
    "original generated tokens. Pass fileId or filename when continuing from " +
    "one selected screen so large multi-file designs stay bounded. Without " +
    "either, it returns whole screens in order until the result would pass " +
    "its size limit, and lists the remaining screens in omittedFiles to read " +
    "one at a time by fileId. Read-only.",
  schema: z.object({
    designId: z.string().describe("Design project ID to snapshot"),
    fileId: z
      .string()
      .optional()
      .describe(
        "Optional design file ID to return. Use this after a variant pick to snapshot only the kept screen.",
      ),
    filename: z
      .string()
      .optional()
      .describe(
        "Optional design filename to return when fileId is unavailable.",
      ),
  }),
  readOnly: true,
  dedupe: false,
  capabilityScopes: ["visual-edit"],
  http: { method: "GET" },
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  mcpApp: {
    compactCatalog: true,
    resource: embedApp({
      title: "Design snapshot",
      description: "Open the current design in the real Design editor.",
      iframeTitle: "Agent-Native Design",
      openLabel: "Open design",
      height: 680,
    }),
  },
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ designId, fileId, filename }, ctx) => {
    const access = await resolveAccess("design", designId);
    if (!access) {
      const err = new Error("Design not found") as Error & {
        statusCode: number;
      };
      err.statusCode = 404;
      throw err;
    }
    const design = access.resource as typeof schema.designs.$inferSelect;

    const snapshot = await buildDesignSnapshot(designId, design.data);
    const designData = parseDesignDataBlob(design.data);
    const templateSource = readDesignTemplateSource(
      parseDesignTemplateData(design.data),
    );
    const requestedFileId = fileId?.trim();
    const requestedFilename = filename?.trim();
    const files = requestedFileId
      ? snapshot.files.filter((file) => file.id === requestedFileId)
      : requestedFilename
        ? snapshot.files.filter((file) => file.filename === requestedFilename)
        : snapshot.files;

    if ((requestedFileId || requestedFilename) && files.length === 0) {
      const err = new Error("Design file not found") as Error & {
        statusCode: number;
      };
      err.statusCode = 404;
      throw err;
    }
    if (!requestedFileId && requestedFilename && files.length > 1) {
      const err = new Error(
        "Multiple design files match filename; pass fileId instead",
      ) as Error & { statusCode: number };
      err.statusCode = 409;
      throw err;
    }
    const boundedFile = requestedFileId || requestedFilename ? files[0] : null;
    const fusionApp = readFusionApp(designData);
    const studioApp = fusionApp && (await isAnStudioEnabled(designId));
    const capturedFrames = studioApp
      ? await readCapturedFrames(
          designId,
          snapshot.files.map((file) => file.id),
          EDITOR_ROLES.has(access.role),
        )
      : [];
    const resultCap = ctx?.maxResultChars ?? resolveToolMaxResultChars({});
    const describedFiles = files.map((file) => ({
      file,
      summary: {
        id: file.id,
        filename: file.filename,
        fileType: file.fileType,
        frameType: resolveScreenFrameType({
          designData,
          fileId: file.id,
          content: file.content,
        }),
      },
    }));

    const buildResult = (includedCount: number) => {
      const included = describedFiles.slice(0, includedCount);
      const omitted = describedFiles.slice(includedCount);
      return {
        designId,
        title: design.title,
        description: design.description ?? null,
        projectType: design.projectType,
        updatedAt: design.updatedAt,
        ...(templateSource
          ? {
              createdFromTemplate: {
                templateId: templateSource.templateId,
                title: templateSource.title,
                note:
                  "These files are edited copies of the template, not the template itself. " +
                  `Call \`get-design-template --designId="${designId}"\` for the original canvas dimensions, typography, and locked layers, and preserve them in this edit.`,
              },
            }
          : {}),
        files: included.map(({ file, summary }) => ({
          ...summary,
          content: file.content,
          source: file.source,
        })),
        fileCount: included.length,
        totalFileCount: snapshot.files.length,
        ...(omitted.length > 0
          ? {
              omittedFiles: omitted.map(({ file, summary }) => ({
                ...summary,
                contentChars: file.content.length,
              })),
              omittedFilesNote:
                `To stay within ${resultCap} characters, this result has the whole content of only the first ${included.length} of ${describedFiles.length} screens. ` +
                `Call get-design-snapshot with designId ${designId} and a fileId from omittedFiles to read each other screen you need.`,
            }
          : {}),
        tweaks: snapshot.tweaks,
        appliedTweaks: snapshot.appliedTweaks,
        resolvedCssVars: snapshot.resolvedCssVars,
        lockedLayers: included.flatMap(({ file }) =>
          lockedLayerSnapshots(file.content).map((layer) => ({
            fileId: file.id,
            filename: file.filename,
            nodeId: layer.id,
            layerName: layer.label,
          })),
        ),
        deepLink: designDeepLink(designId),
        ...(boundedFile
          ? {
              editTarget: {
                designId,
                fileId: boundedFile.id,
                filename: boundedFile.filename,
              },
              nextRequiredAction:
                `For an in-place refinement, call edit-design with designId ${designId} and fileId ${boundedFile.id} (${boundedFile.filename}). Use one pass or smaller sequential batches when appropriate. If a batch conflicts, none of its edits were saved; re-read the current file with get-design-snapshot and retry all intended edits in the rejected batch with unique context. ` +
                'For a requested HubSpot email rebuild, use this source to author a new email-safe HTML sibling with create-file and frameType "hubspot-email", and preserve the original. ' +
                "Do not call delete-file unless the user requests it.",
            }
          : {}),
        ...(studioApp
          ? {
              fusionApp: {
                projectId: fusionApp.projectId,
                branchName: fusionApp.branchName,
                status: fusionApp.status,
              },
              capturedFrames,
              nextRequiredAction:
                `This design is a Fusion app. Edits the user asks for on a captured frame stay on that frame: change it with edit-design. ` +
                `Requests about the app itself go to code: call send-builder-message with designId ${designId} and the user's request. ` +
                "Moving edits between a frame and code happens only when the user asks: build-frame-changes sends frame edits to code, and capture-screen-to-canvas refreshes a frame from code. " +
                "When you sync, say what you decided and why. When in doubt, keep the user's edits. Never call generate-design or create-file for it.",
            }
          : {}),
      };
    };

    if (boundedFile) return buildResult(describedFiles.length);
    let includedCount = describedFiles.length;
    if (resultChars(buildResult(includedCount)) > resultCap) {
      includedCount = Math.min(1, describedFiles.length);
      while (
        includedCount < describedFiles.length - 1 &&
        resultChars(buildResult(includedCount + 1)) <= resultCap
      ) {
        includedCount += 1;
      }
    }
    return buildResult(includedCount);
  },
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const designId = (result as { designId?: string }).designId;
    if (!designId) return null;
    return {
      url: designDeepLink(designId),
      label: "Open design",
      view: "editor",
    };
  },
});
