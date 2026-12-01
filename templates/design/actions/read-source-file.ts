import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  findSourceWorkspaceFile,
  loadSelectedSourceWorkspaceFile,
  readLiveSourceFile,
  resolveSourceWorkspace,
} from "../server/source-workspace.js";
import { SOURCE_FILE_NOT_FOUND_ERROR_CODE } from "../shared/save-conflict.js";

export default defineAction({
  description:
    "Read one Design source file. For inline designs this returns live " +
    "design_files content with a version hash for safe follow-up writes.",
  schema: z
    .object({
      designId: z.string().describe("Design project ID"),
      path: z
        .string()
        .optional()
        .describe("Source path/filename, such as index.html"),
      fileId: z.string().optional().describe("Design file ID"),
    })
    .refine((args) => args.path || args.fileId, {
      message: "Provide either path or fileId.",
      path: ["path"],
    }),
  readOnly: true,
  requiresAuth: false,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId, path, fileId }) => {
    const workspace = await resolveSourceWorkspace(designId);
    if (fileId && workspace.boardFileId && fileId === workspace.boardFileId) {
      return {
        designId,
        path: "__board__.html",
        displayName: "__board__.html",
        fileId,
        sourceType: workspace.sourceType,
        backendKind: "virtual-inline",
        readonly: true,
        language: "html",
        content: "",
        versionHash: "",
        updatedAt: null,
        provenance: {
          kind: "design-file" as const,
          designId,
          fileId,
          filename: "__board__.html",
        },
      };
    }
    const entry = findSourceWorkspaceFile(workspace.files, { fileId, path });
    const file = await loadSelectedSourceWorkspaceFile(entry);
    if (!file) {
      fail(`Source file id "${entry.id}" not found.`, {
        statusCode: 404,
        errorCode: SOURCE_FILE_NOT_FOUND_ERROR_CODE,
      });
    }
    const live = await readLiveSourceFile(file);
    return {
      designId,
      path: file.filename,
      displayName: file.filename,
      fileId: file.id,
      sourceType: workspace.sourceType,
      backendKind: "virtual-inline",
      readonly: !workspace.canEdit || workspace.sourceType !== "inline",
      language: live.language,
      content: live.content,
      versionHash: live.versionHash,
      updatedAt: file.updatedAt,
      provenance: {
        kind: "design-file",
        designId,
        fileId: file.id,
        filename: file.filename,
      },
    };
  },
});
