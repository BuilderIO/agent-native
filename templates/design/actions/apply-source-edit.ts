import { randomUUID } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import { failOnSourceInputError } from "../server/lib/fail-on-source-input-error.js";
import {
  agentWriteWindowStart,
  isAgentWrite,
  markActionCaller,
} from "../server/lib/frame-element-edits.js";
import {
  findSourceWorkspaceFile,
  readLiveSourceFile,
  SourceWorkspaceEditConflictError,
  resolveSourceWorkspace,
  writeInlineSourceFile,
} from "../server/source-workspace.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import {
  applySourceEdit,
  previewSourceDiff,
} from "../shared/source-workspace.js";
import {
  compileStructuredEdit,
  structuredEditSchemas,
} from "../shared/structured-source.js";

const sourceEditSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("full-replace"),
    content: z.string().describe("Complete replacement file content"),
  }),
  z.object({
    kind: z.literal("exact-replace"),
    search: z.string().min(1).describe("Unique exact text to replace"),
    replace: z.string().describe("Replacement text"),
  }),
  ...structuredEditSchemas,
]);

export default defineAction({
  description:
    "Edit an inline Design source file. Exact/full replacements retain the file revision guard. Structured HTML edits target persistent node IDs, return the committed revision and affected IDs, and can optionally revalidate disjoint changes.",
  schema: z
    .object({
      designId: z.string().describe("Design project ID"),
      path: z
        .string()
        .optional()
        .describe("Source path/filename, such as index.html"),
      fileId: z.string().optional().describe("Design file ID"),
      edit: sourceEditSchema,
      rebaseDisjoint: z
        .boolean()
        .optional()
        .describe(
          "Recheck structured node and property preconditions against the latest committed HTML.",
        ),
      expectedVersionHash: z
        .string()
        .optional()
        .describe("Hash returned by read-source-file or preview-source-edit"),
    })
    .refine((args) => args.path || args.fileId, {
      message: "Provide either path or fileId.",
      path: ["path"],
    }),
  mcpTool: "search",
  run: async (
    { designId, path, fileId, edit, expectedVersionHash, rebaseDisjoint },
    context,
  ) => {
    const workspace = await resolveSourceWorkspace(designId, {
      includeContent: true,
    });
    if (workspace.sourceType !== "inline") {
      fail("Only inline Design files are editable in this MVP.", {
        errorCode: "source_not_inline",
        statusCode: 400,
      });
    }
    const file = findSourceWorkspaceFile(workspace.files, { fileId, path });
    markActionCaller(context);
    const turnStart = (await snapshotDesignBeforeAgentEdit(designId, context))
      ?.createdAt;
    const agentTurnStart = isAgentWrite()
      ? agentWriteWindowStart(turnStart)
      : undefined;
    const turn = agentTurnStart ? { agentTurnStart } : {};
    if (edit.kind !== "full-replace" && edit.kind !== "exact-replace") {
      if (file.fileType !== "html" || expectedVersionHash === undefined) {
        fail(
          "Structured edits require an inline HTML file and its version hash.",
          { errorCode: "structured_edit_input", statusCode: 400 },
        );
      }
      const nodeId =
        edit.kind === "insert-node" ? "an-" + randomUUID() : edit.nodeId;
      let before = "";
      const commit = () =>
        writeInlineSourceFile({
          designId,
          file,
          ...(rebaseDisjoint ? {} : { expectedVersionHash }),
          ...turn,
          content: (current) => {
            before = current;
            return compileStructuredEdit(current, edit, nodeId);
          },
        });
      let write;
      try {
        write = await commit();
      } catch (error) {
        if (
          !rebaseDisjoint ||
          !(error instanceof SourceWorkspaceEditConflictError) ||
          error.errorCode !== "source_version_conflict"
        )
          throw error;
        write = await commit();
      }
      return {
        designId,
        path: file.filename,
        fileId: file.id,
        backendKind: "virtual-inline",
        changed: write.changed,
        _receipt: designOutputWriteReceipt(designId, write.changed ? 1 : 0),
        editsApplied: write.changed ? 1 : 0,
        nodeId,
        affectedNodeIds: [
          ...new Set([
            nodeId,
            ...("parentId" in edit ? [edit.parentId] : []),
            ...(edit.kind === "move-node" ? [edit.expectedParentId] : []),
          ]),
        ],
        versionHash: write.versionHash,
        updatedAt: write.updatedAt,
        ...(write.skipped.length ? { skipped: write.skipped } : {}),
        diff: previewSourceDiff(before, write.content),
      };
    }
    const live = await readLiveSourceFile(file);
    if (
      expectedVersionHash !== undefined &&
      expectedVersionHash !== live.versionHash
    ) {
      fail(
        "Source file changed since it was read. Re-read the file and retry.",
        {
          errorCode: "source_version_conflict",
          statusCode: 409,
        },
      );
    }

    const next = failOnSourceInputError(() =>
      applySourceEdit(live.content, edit),
    );
    const write = await writeInlineSourceFile({
      designId,
      file,
      content: next.content,
      expectedVersionHash: expectedVersionHash ?? live.versionHash,
      ...turn,
    });

    return {
      designId,
      path: file.filename,
      fileId: file.id,
      backendKind: "virtual-inline",
      changed: write.changed,
      _receipt: designOutputWriteReceipt(designId, write.changed ? 1 : 0),
      editsApplied: next.editsApplied,
      versionHash: write.versionHash,
      updatedAt: write.updatedAt,
      ...(write.skipped.length ? { skipped: write.skipped } : {}),
      diff: previewSourceDiff(live.content, write.content),
    };
  },
});
