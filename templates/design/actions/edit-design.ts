import {
  ActionContractError,
  defineAction,
  NoWriteError,
} from "@agent-native/core/action";
import {
  agentEnterDocument,
  agentLeaveDocument,
  agentUpdateSelection,
} from "@agent-native/core/collab";
import { accessFilter, assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { parseFragment, type DefaultTreeAdapterTypes as Tree } from "parse5";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { trackDesign } from "../server/lib/design-tracking.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import {
  agentWriteWindowStart,
  isAgentWrite,
  markActionCaller,
  type SkippedAgentTarget,
} from "../server/lib/frame-element-edits.js";
import {
  readLiveSourceFile,
  SourceWorkspaceEditConflictError,
  writeInlineSourceFile,
  type SourceWorkspaceFile,
} from "../server/source-workspace.js";
import {
  ApplyEditConflictError,
  applyEditsInOrder,
  applyOneEdit,
  findWhitespaceFlexibleMatches,
  type ApplyEditsResult,
  type DesignEdit,
} from "../shared/apply-edits.js";
import { promoteAuthoredSvgArtworkInHtml } from "../shared/authored-svg-layers.js";
import {
  buildCodeLayerProjection,
  reconcileIntroducedIdsInHtml,
} from "../shared/code-layer.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import {
  assertLockedLayersPreserved,
  LockedLayerEditError,
} from "../shared/locked-layers.js";

const editBlocksSchema = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    try {
      return JSON.parse(v);
    } catch {
      return v;
    }
  },
  z
    .array(
      z.object({
        search: z
          .string()
          .min(1)
          .describe(
            "Exact text to find, with enough surrounding context to be unique",
          ),
        replace: z.string().describe("Replacement text"),
      }),
    )
    .min(1),
);

const stableIdPattern =
  /\sdata-agent-native-node-id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/gi;

function stripStableNodeIdAttributes(value: string): {
  content: string;
  indexMap: number[];
} {
  let content = "";
  const indexMap: number[] = [];
  let cursor = 0;
  for (const match of value.matchAll(stableIdPattern)) {
    const chunk = value.slice(cursor, match.index);
    for (let i = 0; i < chunk.length; i += 1) {
      content += chunk[i];
      indexMap.push(cursor + i);
    }
    cursor = match.index + match[0].length;
  }
  const tail = value.slice(cursor);
  for (let i = 0; i < tail.length; i += 1) {
    content += tail[i];
    indexMap.push(cursor + i);
  }
  indexMap.push(value.length);
  return { content, indexMap };
}

function findUniqueStableIdAgnosticSpan(
  content: string,
  search: string,
  editIndex: number,
): { start: number; end: number } | null {
  const strippedContent = stripStableNodeIdAttributes(content);
  const searchProjection = stripStableNodeIdAttributes(search);
  const strippedSearch = searchProjection.content;
  if (!strippedSearch) return null;

  const firstExact = strippedContent.content.indexOf(strippedSearch);
  if (firstExact === -1) return null;
  if (strippedContent.content.indexOf(strippedSearch, firstExact + 1) !== -1) {
    throw new ApplyEditConflictError(
      `Edit ${editIndex + 1}: "search" matched multiple places (exact) — add more surrounding context so it matches exactly one location.`,
      "ambiguous",
    );
  }
  const matches = findWhitespaceFlexibleMatches(
    strippedContent.content,
    strippedSearch,
  );
  if (matches.length > 1) {
    throw new ApplyEditConflictError(
      `Edit ${editIndex + 1}: "search" matched ${matches.length} places (whitespace-insensitive) — add more surrounding context so it matches exactly one location.`,
      "ambiguous",
    );
  }
  const start = firstExact;
  const end = start + strippedSearch.length;
  const originalStart = strippedContent.indexMap[start] ?? 0;
  const originalEnd =
    (strippedContent.indexMap[end - 1] ?? content.length - 1) + 1;
  const previousEnd =
    start === 0 ? 0 : (strippedContent.indexMap[start - 1] ?? -1) + 1;
  const nextStart = strippedContent.indexMap[end] ?? content.length;
  if (
    originalStart !== previousEnd ||
    originalEnd !== nextStart ||
    searchProjection.indexMap[0] !== 0 ||
    searchProjection.indexMap[strippedSearch.length - 1] !== search.length - 1
  ) {
    throw new ApplyEditConflictError(
      `Edit ${editIndex + 1}: "search" matched at a stable-ID boundary that could belong to several places. Read the current file (get-design-snapshot) and include the complete element in the search.`,
      "ambiguous",
    );
  }
  return { start: originalStart, end: originalEnd };
}

function preserveLiveNodeIds(live: string, replacement: string, index: number) {
  function ambiguous(): never {
    throw new ApplyEditConflictError(
      `Edit ${index + 1}: cannot uniquely place a stable node ID. Re-read the current file and edit a smaller span.`,
      "ambiguous",
    );
  }

  const attribute = "data-agent-native-node-id";
  function elements(html: string) {
    const paths = new Map<string, Tree.Element | null>();
    const ids = new Map<string, string>();
    function visit(parent: Tree.ParentNode, prefix: string) {
      for (const node of parent.childNodes) {
        if (!("tagName" in node)) continue;
        const path = `${prefix}/${node.tagName}`;
        paths.set(path, paths.has(path) ? null : node);
        const location = node.sourceCodeLocation?.attrs?.[attribute];
        if (location) {
          ids.set(path, html.slice(location.startOffset, location.endOffset));
        }
        visit(node, path);
      }
    }
    visit(parseFragment(html, { sourceCodeLocationInfo: true }), "");
    if (ids.size !== (html.match(stableIdPattern)?.length ?? 0)) ambiguous();
    return { paths, ids };
  }

  const before = elements(live);
  const after = elements(replacement);
  const patches: { start: number; end: number; text: string }[] = [];
  for (const path of new Set([...before.ids.keys(), ...after.ids.keys()])) {
    const id = before.ids.get(path);
    const target = after.paths.get(path);
    if (!id || !target) ambiguous();
    const location = target.sourceCodeLocation;
    const tag = location?.startTag;
    if (!tag) ambiguous();
    for (let key = path; key; key = key.slice(0, key.lastIndexOf("/"))) {
      if (!before.paths.get(key) || !after.paths.get(key)) ambiguous();
    }
    const existing = location.attrs?.[attribute];
    const start =
      existing?.startOffset ?? tag.startOffset + 1 + target.tagName.length;
    patches.push({
      start,
      end: existing?.endOffset ?? start,
      text: existing ? id : " " + id,
    });
  }
  for (const { start, end, text } of patches.sort(
    (a, b) => b.start - a.start,
  )) {
    replacement = replacement.slice(0, start) + text + replacement.slice(end);
  }
  return replacement;
}

function applyOneEditWithStableIdFallback(
  content: string,
  edit: DesignEdit,
  index: number,
): string {
  try {
    return applyOneEdit(content, edit, index);
  } catch (error) {
    if (!(error instanceof ApplyEditConflictError)) throw error;
    if (error.kind === "not_found") {
      const span = findUniqueStableIdAgnosticSpan(content, edit.search, index);
      if (span) {
        const replacement = preserveLiveNodeIds(
          content.slice(span.start, span.end),
          edit.replace,
          index,
        );
        return `${content.slice(0, span.start)}${replacement}${content.slice(span.end)}`;
      }
    }
    throw error;
  }
}

function designEditConflictOptions() {
  return { errorCode: "design_edit_conflict", statusCode: 409 } as const;
}

export function applySearchReplaceEdits(
  content: string,
  edits: DesignEdit[],
): ApplyEditsResult {
  try {
    return applyEditsInOrder(content, edits, applyOneEditWithStableIdFallback);
  } catch (error) {
    if (!(error instanceof ApplyEditConflictError)) throw error;
    throw new NoWriteError(
      `${error.message} None of the edits in this batch were saved to the file. Re-read the current file with get-design-snapshot, then retry all intended edits in the rejected batch with enough context to uniquely identify each match. Use one pass or smaller sequential batches when appropriate.`,
      designEditConflictOptions(),
    );
  }
}

export function preCheckpointNoWriteError(error: unknown): NoWriteError {
  if (error instanceof NoWriteError) return error;
  return new NoWriteError(
    error instanceof Error ? error.message : String(error),
    error instanceof ActionContractError
      ? { errorCode: error.errorCode, statusCode: error.statusCode }
      : undefined,
  );
}

function scopeConflict(): never {
  throw new ActionContractError(
    "The edit changed source outside the requested layers, or their IDs were missing, duplicated, nested or reordered. Read get-design-snapshot again and edit only the named HTML subtrees. Keep their IDs.",
    { errorCode: "design_edit_out_of_scope", statusCode: 409 },
  );
}

function outsideTargets(html: string, targets: Set<string>) {
  const parts: string[] = [];
  const found = new Set<string>();
  let cursor = 0;
  for (const node of buildCodeLayerProjection(html).nodes) {
    const stamped = node.dataAttributes["data-agent-native-node-id"];
    const id = stamped || node.attributes.id;
    if (typeof id !== "string" || !targets.has(id)) continue;
    const span = node.source;
    if (!span || found.has(id) || span.start < cursor) scopeConflict();
    found.add(id);
    parts.push(html.slice(cursor, span.start), stamped ? "stamp" : "id", id);
    cursor = span.end;
  }
  if (found.size !== targets.size) scopeConflict();
  parts.push(html.slice(cursor));
  return parts;
}

function assertEditScope(
  before: string,
  after: string,
  targetNodeIds: string[],
) {
  const targets = new Set(targetNodeIds);
  const previous = outsideTargets(before, targets);
  const next = outsideTargets(after, targets);
  if (previous.some((part, index) => part !== next[index])) scopeConflict();
}

export default defineAction({
  description:
    "Edit ONE file in a design after reading it with get-design-snapshot. " +
    "To move an element to another screen use move-design-element, not two " +
    "edits here. " +
    '`mode` defaults to "search-replace" (apply edit blocks); use ' +
    '`mode: "replace-file"` with `replacementContent` only for the ' +
    "broad-replacement cases below. For small localized refinements, apply " +
    "surgical search/replace edits — the " +
    "preferred way to refine an existing design without regenerating the whole " +
    "file (cheaper, faster, and it preserves everything you don't touch). Each " +
    "edit's `search` must match the current file exactly and uniquely, so " +
    "include enough surrounding context. Read the file first with " +
    "`get-design-snapshot`. Prefer restyling an existing parent over adding a " +
    "wrapper; add one only when no existing element can hold the layout. Keep " +
    "every px length a whole number. For broad copy-only " +
    'changes such as translating all visible text, use `mode: "replace-file"` ' +
    "with `replacementContent`: the complete updated file content copied from " +
    "the snapshot with only the requested copy changed. After a variant pick " +
    "or any other selected-screen follow-up, pass the exact `fileId` from " +
    '`get-design-snapshot` and use `mode: "replace-file"` when replacing ' +
    "the representative placeholder with a complete but compact UI in the chosen " +
    "direction; prioritize the primary workflow and render secondary details " +
    "as visible controls, states, or affordances when needed. For a style change " +
    "(colors, fonts, spacing, dark mode), call `index-design-tokens` first and reuse " +
    "the design's existing tokens so the edited screen matches its siblings; " +
    "introduce values the design does not already use only when asked. " +
    "When refining email HTML, preserve email-safe tables, inline-compatible styles, required HubL footer tokens and any existing internal marker; validate its handoff with export-hubspot-html, which accepts any HTML frame. To rebuild an ordinary frame as a HubSpot email, read it first and use create-file for a new sibling rather than overwriting the source. Use `generate-design` instead only for brand-new files.",
  schema: z
    .object({
      designId: z.string().describe("Design project ID"),
      fileId: z
        .string()
        .optional()
        .describe(
          "Optional exact design file ID to edit. Use this after a variant pick or selected-screen snapshot; when provided, it wins over filename.",
        ),
      filename: z
        .string()
        .optional()
        .describe(
          "File to edit (e.g. 'index.html'). Defaults to index.html only when fileId is omitted.",
        ),
      targetNodeIds: z
        .array(z.string().min(1).max(256))
        .max(25)
        .optional()
        .describe(
          "For scoped HTML repairs, list up to 25 non-overlapping data-agent-native-node-id values (HTML id for unstamped elements). Preserves these IDs and all source outside their subtrees. Omit for an unscoped edit.",
        ),
      mode: z
        .enum(["search-replace", "replace-file"])
        .optional()
        .describe(
          "Defaults to search-replace. Use replace-file for selected variant expansion or broad copy-only edits after reading get-design-snapshot.",
        ),
      edits: editBlocksSchema
        .optional()
        .describe(
          "Search/replace blocks, applied in order. Use for small localized edits.",
        ),
      replacementContent: z
        .string()
        .min(1)
        .optional()
        .describe(
          "Complete updated file content. Use only with mode=replace-file for selected variant expansion or broad copy-only changes; preserve all HTML structure, CSS, scripts, and tweaks from get-design-snapshot. For selected variants, keep the replacement complete but compact instead of expanding secondary details into an oversized payload.",
        ),
    })
    .superRefine((value, ctx) => {
      const mode =
        value.mode ??
        (value.replacementContent !== undefined
          ? "replace-file"
          : "search-replace");

      if (value.edits && value.replacementContent !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Use either edits or replacementContent in one edit-design call, not both.",
          path: ["replacementContent"],
        });
      }

      if (mode === "search-replace" && !value.edits) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "search-replace mode requires at least one edit block in edits.",
          path: ["edits"],
        });
      }

      if (mode === "replace-file" && value.replacementContent === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "replace-file mode requires replacementContent with the complete updated file.",
          path: ["replacementContent"],
        });
      }
    }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  // replace-file writes a fixed end state; search-replace can re-match its own
  // replacement text, so a replay after a lost result may apply an edit twice.
  retrySafe: (input) =>
    (input.mode ??
      (input.replacementContent !== undefined
        ? "replace-file"
        : "search-replace")) === "replace-file",
  run: async (
    {
      designId,
      fileId,
      filename,
      edits,
      mode,
      replacementContent,
      targetNodeIds,
    },
    context,
  ) => {
    await assertAccess("design", designId, "editor");
    markActionCaller(context);
    const db = getDb();
    const requestedFileId = fileId?.trim();
    const targetFilename = requestedFileId
      ? undefined
      : filename?.trim() || "index.html";
    const targetCondition = requestedFileId
      ? eq(schema.designFiles.id, requestedFileId)
      : eq(schema.designFiles.filename, targetFilename!);

    const [file] = await db
      .select({
        id: schema.designFiles.id,
        designId: schema.designFiles.designId,
        filename: schema.designFiles.filename,
        fileType: schema.designFiles.fileType,
        content: schema.designFiles.content,
      })
      .from(schema.designFiles)
      .innerJoin(
        schema.designs,
        eq(schema.designFiles.designId, schema.designs.id),
      )
      .where(
        and(
          eq(schema.designFiles.designId, designId),
          targetCondition,
          accessFilter(schema.designs, schema.designShares),
        ),
      )
      .limit(1);

    if (!file) {
      throw new NoWriteError(
        requestedFileId
          ? `File id "${requestedFileId}" not found in design ${designId}`
          : `File "${targetFilename}" not found in design ${designId}`,
        { errorCode: "design_file_not_found", statusCode: 404 },
      );
    }

    const resolvedMode =
      mode ??
      (replacementContent !== undefined ? "replace-file" : "search-replace");

    const MAX_EDIT_CONFLICT_RETRIES = 2;

    let live: Awaited<ReturnType<typeof readLiveSourceFile>>;
    let base = "";
    let nextContent = "";
    let applied = 0;
    let changed = false;
    let checkpointed = false;
    let turnStart: string | undefined;
    let skipped: SkippedAgentTarget[] = [];

    for (let attempt = 0; ; attempt += 1) {
      const currentContent =
        attempt === 0
          ? file.content
          : (
              await db
                .select({ content: schema.designFiles.content })
                .from(schema.designFiles)
                .where(eq(schema.designFiles.id, file.id))
                .limit(1)
            )[0]?.content;

      const workspaceFile: SourceWorkspaceFile = {
        id: file.id,
        designId: file.designId,
        filename: file.filename ?? "",
        fileType: file.fileType ?? "html",
        content: currentContent,
        createdAt: null,
        updatedAt: null,
      };
      live = await readLiveSourceFile(workspaceFile);
      base = live.content;

      if (resolvedMode === "replace-file") {
        ({ content: nextContent, applied } = {
          content: replacementContent ?? "",
          applied: 0,
        });
      } else {
        try {
          ({ content: nextContent, applied } = applySearchReplaceEdits(
            base,
            edits ?? [],
          ));
        } catch (error) {
          if (!checkpointed) {
            throw preCheckpointNoWriteError(error);
          }
          if (error instanceof NoWriteError) {
            throw new ActionContractError(error.message, {
              errorCode: error.errorCode,
              statusCode: error.statusCode,
            });
          }
          throw error;
        }
      }
      if (file.fileType === "html") {
        nextContent = promoteAuthoredSvgArtworkInHtml(nextContent, {
          previousHtml: base,
        }).content;
      }
      if (targetNodeIds?.length) {
        try {
          if (file.fileType !== "html") scopeConflict();
          // Check the same ID reconciliation the writer applies to copied layers.
          nextContent = reconcileIntroducedIdsInHtml(base, nextContent).content;
          assertEditScope(base, nextContent, targetNodeIds);
        } catch (error) {
          if (checkpointed) throw error;
          throw preCheckpointNoWriteError(error);
        }
      }
      changed = nextContent !== base;

      if (!changed) break;

      try {
        assertLockedLayersPreserved(base, nextContent);
      } catch (error) {
        if (error instanceof LockedLayerEditError) {
          if (checkpointed) throw error;
          throw new NoWriteError(error.message, {
            errorCode: error.errorCode,
            statusCode: error.statusCode,
          });
        }
        throw error;
      }

      if (!checkpointed) {
        turnStart = (await snapshotDesignBeforeAgentEdit(designId, context))
          ?.createdAt;
        checkpointed = true;
      }

      agentEnterDocument(file.id);
      agentUpdateSelection(file.id, {
        selection: null,
        editingFile: file.filename,
        designId,
      });

      try {
        const write = await writeInlineSourceFile({
          designId: file.designId,
          file: { ...workspaceFile, content: base },
          content: nextContent,
          expectedVersionHash: live.versionHash,
          ...(isAgentWrite()
            ? { agentTurnStart: agentWriteWindowStart(turnStart) }
            : {}),
        });
        skipped = write.skipped;
        changed = write.changed;
      } catch (error) {
        if (
          error instanceof SourceWorkspaceEditConflictError &&
          resolvedMode === "search-replace" &&
          attempt < MAX_EDIT_CONFLICT_RETRIES
        ) {
          continue;
        }
        throw error;
      } finally {
        agentLeaveDocument(file.id);
      }
      break;
    }

    trackDesign(
      "design_edited",
      {
        output_id: designId,
        output_type: "design",
        edit_type: resolvedMode,
        edits_count: applied,
      },
      context,
    );

    return {
      designId,
      filename: file.filename,
      fileId: file.id,
      mode: resolvedMode,
      editsApplied: applied,
      changed,
      _receipt: designOutputWriteReceipt(designId, changed ? 1 : 0),
      ...(targetNodeIds?.length
        ? { scope: { targetNodeIds, outsideSourcePreserved: true as const } }
        : {}),
      bytesBefore: base.length,
      bytesAfter: nextContent.length,
      ...(skipped.length ? { skipped } : {}),
    };
  },
});
