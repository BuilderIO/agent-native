import { defineAction, fail } from "@agent-native/core/action";
import {
  agentEnterDocument,
  agentLeaveDocument,
  agentUpdateSelection,
} from "@agent-native/core/collab";
import { accessFilter, assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import {
  readLiveSourceFile,
  resolveSourceWorkspace,
  SourceWorkspaceEditConflictError,
  writeInlineSourceFile,
  type SourceWorkspaceFile,
} from "../server/source-workspace.js";
import {
  applyVisualEdit,
  buildCodeLayerProjection,
  resolveCodeLayerTarget,
  type AutoLayoutEditIntent,
  type BooleanSubtractEditIntent,
  type ClassEditIntent,
  type CodeLayerSource,
  type EditIntent,
  type UnwrapEditIntent,
  type WrapNodesEditIntent,
} from "../shared/code-layer.js";
import { agentSelectionDescriptor } from "../shared/collab-selection.js";
import { linkedComponentRootForNode } from "../shared/component-links.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import {
  ensureGoogleFontLinkInHtmlString,
  type GoogleFontLinkStatus,
} from "../shared/google-font-link.js";
import {
  planLocalJsxVisualEdit,
  type LocalJsxLeafIntent,
} from "../shared/local-jsx-visual-edit.js";
import { normalizeCssPropertyName } from "../shared/responsive-classes.js";
import { designSourceTypeFromData } from "../shared/source-mode.js";
import applyComponentPropEditAction from "./apply-component-prop-edit.js";
import readLocalFileAction from "./read-local-file.js";
import writeLocalFileAction from "./write-local-file.js";

function editIntentLabel(intent: EditIntent): string {
  switch (intent.kind) {
    case "textContent":
      return "Editing text";
    case "style":
      return "Editing style";
    case "class":
    case "responsive-class":
    case "breakpoint-style":
      return "Editing styles";
    case "moveNode":
      return "Moving element";
    case "wrapNodes":
      return "Grouping elements";
    case "booleanSubtract":
      return "Subtracting selected shapes";
    case "unwrap":
      return "Ungrouping elements";
    case "autoLayout":
      return "Editing layout";
    default:
      return "Editing element";
  }
}

type VisualEditActionSource = CodeLayerSource & { html?: string };

function parseJsonString(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

const sourceSchema = z.preprocess(
  parseJsonString,
  z
    .object({
      kind: z
        .enum(["design-file", "inline-html", "local-file", "remote-url"])
        .default("design-file"),
      designId: z.string().optional(),
      fileId: z.string().optional(),
      filename: z.string().optional(),
      path: z.string().optional(),
      url: z.string().optional(),
      connectionId: z.string().optional(),
      revision: z.string().optional(),
      html: z.string().optional(),
    })
    .superRefine((source, ctx) => {
      if (source.kind === "design-file" && !source.designId && !source.fileId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["designId"],
          message: "designId or fileId is required for design-file sources",
        });
      }
      if (
        source.kind === "local-file" &&
        (!source.designId || !source.connectionId || !source.path)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["path"],
          message:
            "designId, connectionId, and path are required for local-file sources",
        });
      }
    }),
);

const targetSchema = z
  .object({
    nodeId: z.string().optional(),
    selector: z.string().optional(),
    sourceAnchor: z
      .object({
        line: z.number().int().positive(),
        column: z.number().int().positive(),
        positionPrecision: z
          .enum(["authored", "transformed", "unknown"])
          .optional(),
        runtimeMultiplicity: z.number().int().positive().optional(),
        scope: z
          .enum([
            "single-instance",
            "repeated-render",
            "shared-component-definition",
            "unknown",
          ])
          .optional(),
      })
      .optional(),
  })
  .superRefine((target, ctx) => {
    if (!target.nodeId && !target.selector && !target.sourceAnchor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nodeId"],
        message:
          "target.nodeId, target.selector, or target.sourceAnchor is required",
      });
    }
  });

const MAX_STRUCTURE_SIZE_HINT = 1_000_000;
const structureSizeHintCoordinate = z
  .number()
  .finite()
  .min(-MAX_STRUCTURE_SIZE_HINT)
  .max(MAX_STRUCTURE_SIZE_HINT);
const structureSizeHintSchema = z
  .object({
    width: structureSizeHintCoordinate.nonnegative(),
    height: structureSizeHintCoordinate.nonnegative(),
    left: structureSizeHintCoordinate.optional(),
    top: structureSizeHintCoordinate.optional(),
  })
  .strict();

const styleIntentSchema = z
  .object({
    kind: z.literal("style"),
    target: targetSchema,
    property: z
      .string()
      .describe(
        "CSS property to set or remove. Deterministic edits cover the visual editor's common layout, typography, fill, stroke, effect, transform, and spacing properties.",
      ),
    operation: z
      .enum(["set", "remove"])
      .optional()
      .describe(
        '"set" (default) writes the CSS value; "remove" deletes all matching inline declarations so the stylesheet or inherited value applies.',
      ),
    value: z
      .string()
      .optional()
      .describe(
        'CSS value to write; required for "set" and omitted for "remove".',
      ),
  })
  .superRefine((intent, ctx) => {
    if (intent.operation === "remove" && intent.value !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: 'Omit value when operation is "remove".',
      });
    } else if (intent.operation !== "remove" && intent.value === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: 'Provide value when operation is omitted or "set".',
      });
    }
  });

const intentSchema = z.preprocess(
  parseJsonString,
  z.discriminatedUnion("kind", [
    styleIntentSchema,
    z.object({
      kind: z.literal("class"),
      target: targetSchema,
      operation: z.enum(["add", "remove", "replace", "set"]),
      className: z.string().optional(),
      classNames: z.array(z.string()).optional(),
      from: z.string().optional(),
      to: z.string().optional(),
    }),
    z.object({
      kind: z.literal("breakpoint-style"),
      target: targetSchema,
      maxWidthPx: z
        .number()
        .int()
        .positive()
        .describe(
          "The max-width (px) of the existing '@media (max-width: <bound>px)' override in the <style data-agent-native-breakpoints> block.",
        ),
      property: z
        .string()
        .describe("CSS property to clear (camelCase or kebab-case)."),
      operation: z
        .literal("remove")
        .describe(
          "Deletes the width-scoped override so the base value applies at every width. Designs no longer gain new width-scoped overrides.",
        ),
    }),
    z.object({
      kind: z.literal("textContent"),
      target: targetSchema,
      value: z
        .string()
        .describe(
          "Text content for a leaf HTML element. This REPLACES the element's entire text. view-screen's selection preview caps textContent at 200 chars, so when its textContentTruncated is true, read the element's full text first — writing the preview back deletes everything past the cap.",
        ),
      html: z
        .string()
        .optional()
        .describe(
          "Optional sanitized inner HTML for preserving styled inline text runs.",
        ),
    }),
    z.object({
      kind: z.literal("attribute"),
      target: targetSchema,
      name: z.string().describe("Plain HTML attribute name to set."),
      value: z.string().describe("Attribute value to write."),
    }),
    z.object({
      kind: z.literal("deleteNode"),
      target: targetSchema,
    }),
    z.object({
      kind: z.literal("moveNode"),
      target: targetSchema,
      anchor: targetSchema,
      placement: z.enum(["before", "after", "inside"]),
    }),
    z.object({
      kind: z.literal("wrapNodes"),
      targetIds: z
        .array(z.string())
        .min(1)
        .describe(
          "data-agent-native-node-id values of sibling nodes to group. All must share a common parent.",
        ),
      autoLayout: z
        .boolean()
        .optional()
        .describe(
          "When true the wrapper gets display:flex; flex-direction:column; gap:8px and absolute positioning is stripped from each wrapped child.",
        ),
      wrapperKind: z
        .enum(["group", "frame"])
        .optional()
        .describe(
          "Semantic identity for a non-auto-layout wrapper. Defaults to group; auto-layout wrappers are frames.",
        ),
      sizeHints: z.record(z.string(), structureSizeHintSchema).optional(),
    }) satisfies z.ZodType<WrapNodesEditIntent>,
    z.object({
      kind: z.literal("booleanSubtract"),
      targetIds: z
        .array(z.string())
        .min(2)
        .describe(
          "data-agent-native-node-id values of consecutive sibling rectangles and ellipses to subtract. The first selected shape in source order supplies the result fill; all selected operands remain editable layers inside the new Subtract group.",
        ),
    }) satisfies z.ZodType<BooleanSubtractEditIntent>,
    z.object({
      kind: z.literal("unwrap"),
      targetId: z
        .string()
        .describe(
          "data-agent-native-node-id of the wrapper to remove, promoting its children to the wrapper's parent.",
        ),
    }) satisfies z.ZodType<UnwrapEditIntent>,
    z.object({
      kind: z.literal("autoLayout"),
      targetId: z
        .string()
        .describe(
          "data-agent-native-node-id of the container to convert to/from auto-layout.",
        ),
      enabled: z
        .boolean()
        .describe(
          "true = enable auto-layout (display:flex + direction + gap, strip absolute positioning from direct children); false = set display:block.",
        ),
      direction: z
        .enum(["row", "column"])
        .optional()
        .describe("Flex direction when enabling. Defaults to column."),
      gap: z
        .string()
        .optional()
        .describe("Gap value when enabling. Defaults to 8px."),
      containerStyles: z
        .record(z.string(), z.string())
        .optional()
        .describe(
          "Complete container CSS overrides, including display:grid and grid-template-columns when a grid flow is requested.",
        ),
      childRects: z
        .record(
          z.string(),
          z.object({
            x: z.number(),
            y: z.number(),
            width: z.number().nonnegative(),
            height: z.number().nonnegative(),
            box: z
              .object({
                sizing: z.enum(["border-box", "content-box"]),
                edges: z.object({
                  width: z.number().nonnegative(),
                  height: z.number().nonnegative(),
                }),
              })
              .optional(),
          }),
        )
        .optional()
        .describe(
          "Measured child rectangles relative to the container, required when disabling auto-layout. A child's box (computed box-sizing, padding plus border per axis) lets an inset-sized child with a relative size join the flow.",
        ),
      containerRect: z
        .object({
          width: z.number().nonnegative(),
          height: z.number().nonnegative(),
        })
        .optional()
        .describe(
          "Measured container size used to keep a disabled auto-layout container open.",
        ),
    }) satisfies z.ZodType<AutoLayoutEditIntent>,
  ]),
);

const intentsSchema = z.preprocess(
  parseJsonString,
  z.union([intentSchema, z.array(intentSchema).min(1)]),
);

// Only intents that set a fixed value may replay. Move, wrap, unwrap, delete, boolean,
// and auto-layout intents act on the already-patched file, so a second run changes it again.
const RETRY_SAFE_INTENT_KINDS = new Set([
  "style",
  "class",
  "responsive-class",
  "breakpoint-style",
  "textContent",
  "attribute",
]);

function visualEditIsRetrySafe(input: {
  source?: unknown;
  intent?: unknown;
}): boolean {
  const source = parseJsonString(input.source);
  if (typeof source !== "object" || source === null) return false;
  const kind = (source as { kind?: unknown }).kind ?? "design-file";
  // Preview-only sources never write; local-file persistence is not covered here.
  if (kind !== "design-file") {
    return kind === "inline-html" || kind === "remote-url";
  }
  const intents = parseJsonString(input.intent);
  return (Array.isArray(intents) ? intents : [intents]).every(
    (intent) =>
      typeof intent === "object" &&
      intent !== null &&
      RETRY_SAFE_INTENT_KINDS.has(String((intent as { kind?: unknown }).kind)),
  );
}

async function resolveEditableDesignFile(
  source: VisualEditActionSource,
): Promise<{
  id: string;
  designId: string;
  filename: string;
  fileType: string;
  content: string;
  versionHash: string;
  designData: string | null;
  codeLayerSource: CodeLayerSource;
}> {
  if (!source.fileId && !source.designId) {
    fail("source.designId or source.fileId is required for design-file.", {
      errorCode: "source_target_missing",
      statusCode: 400,
    });
  }

  const db = getDb();
  const conditions = [
    accessFilter(schema.designs, schema.designShares),
    source.fileId
      ? eq(schema.designFiles.id, source.fileId)
      : eq(schema.designFiles.designId, source.designId ?? ""),
  ];
  if (!source.fileId) {
    conditions.push(
      eq(schema.designFiles.filename, source.filename ?? "index.html"),
    );
  }

  const [file] = await db
    .select({
      id: schema.designFiles.id,
      designId: schema.designFiles.designId,
      filename: schema.designFiles.filename,
      fileType: schema.designFiles.fileType,
      content: schema.designFiles.content,
      designData: schema.designs.data,
    })
    .from(schema.designFiles)
    .innerJoin(
      schema.designs,
      eq(schema.designFiles.designId, schema.designs.id),
    )
    .where(and(...conditions))
    .limit(1);

  if (!file) {
    fail("Design HTML file not found.", {
      errorCode: "source_file_not_found",
      statusCode: 404,
    });
  }
  if (file.fileType !== "html") {
    fail("Visual code-layer edits only support HTML files for now.", {
      errorCode: "source_file_not_html",
      statusCode: 400,
    });
  }
  if (source.designId && file.designId !== source.designId) {
    fail(
      `source.designId "${source.designId}" does not match file "${file.id}"`,
      {
        errorCode: "source_target_mismatch",
        statusCode: 400,
      },
    );
  }
  if (!source.fileId && source.filename && file.filename !== source.filename) {
    fail(
      `source.filename "${source.filename}" does not match file "${file.id}"`,
      {
        errorCode: "source_target_mismatch",
        statusCode: 400,
      },
    );
  }

  await assertAccess("design", file.designId, "editor");

  const workspaceFile: SourceWorkspaceFile = {
    id: file.id,
    designId: file.designId,
    filename: file.filename,
    fileType: file.fileType,
    content: file.content,
    createdAt: null,
    updatedAt: null,
  };
  const live = await readLiveSourceFile(workspaceFile);

  return {
    id: file.id,
    designId: file.designId,
    filename: file.filename,
    fileType: file.fileType,
    content: live.content,
    versionHash: live.versionHash,
    designData: file.designData ?? null,
    codeLayerSource: {
      kind: "design-file",
      designId: file.designId,
      fileId: file.id,
      filename: file.filename,
      revision: source.revision,
    },
  };
}

async function persistDesignFileEdit(file: {
  id: string;
  designId: string;
  filename: string;
  fileType: string;
  content: string;
  expectedVersionHash: string;
}): Promise<void> {
  agentEnterDocument(file.id);
  try {
    await writeInlineSourceFile({
      designId: file.designId,
      file: {
        id: file.id,
        designId: file.designId,
        filename: file.filename,
        fileType: file.fileType,
        content: file.content,
        createdAt: null,
        updatedAt: null,
      },
      content: file.content,
      expectedVersionHash: file.expectedVersionHash,
    });
  } finally {
    agentLeaveDocument(file.id);
  }
}

type VisualEditPatchResult = ReturnType<typeof applyVisualEdit>;

function rebindBatchIntent(
  intent: EditIntent,
  original: string,
  current: string,
  source: CodeLayerSource,
  onlyPropertyEdits: boolean,
): EditIntent {
  const rebind = (id: string): string => {
    if (!id.startsWith("html:path:")) return id;
    const target = { nodeId: id };
    if (resolveCodeLayerTarget(current, target, { source }).resolution.node)
      return id;
    const base = resolveCodeLayerTarget(original, target, { source });
    const node = base.resolution.node;
    if (node && onlyPropertyEdits) {
      const index = base.projection.nodes.indexOf(node);
      const candidate = buildCodeLayerProjection(current, {
        source,
      }).nodes.find((item, i) => i === index && item.tag === node.tag);
      if (candidate) return candidate.id;
    }
    const previous = node?.source;
    if (!previous) return id;
    const fragment = original.slice(previous.start, previous.end);
    const start = current.indexOf(fragment);
    if (
      !fragment ||
      start < 0 ||
      original.indexOf(fragment) !== previous.start ||
      original.indexOf(fragment, previous.start + 1) !== -1 ||
      current.indexOf(fragment, start + 1) !== -1
    )
      return id;
    return (
      buildCodeLayerProjection(current, { source }).nodes.find(
        (node) =>
          node.source?.start === start &&
          node.source.end === start + fragment.length,
      )?.id ?? id
    );
  };
  const keys = <T>(entries: Record<string, T>) =>
    Object.fromEntries(
      Object.entries(entries).map(([id, value]) => [rebind(id), value]),
    );
  const target = (value: { nodeId?: string; selector?: string }) =>
    value.nodeId ? { ...value, nodeId: rebind(value.nodeId) } : value;
  if (intent.kind === "moveNode")
    return {
      ...intent,
      target: target(intent.target),
      anchor: target(intent.anchor),
    };
  if ("target" in intent) return { ...intent, target: target(intent.target) };
  if (intent.kind === "wrapNodes")
    return {
      ...intent,
      targetIds: intent.targetIds.map(rebind),
      ...(intent.sizeHints && { sizeHints: keys(intent.sizeHints) }),
    };
  if (intent.kind === "booleanSubtract")
    return { ...intent, targetIds: intent.targetIds.map(rebind) };
  if (intent.kind === "autoLayout")
    return {
      ...intent,
      targetId: rebind(intent.targetId),
      ...(intent.childRects && { childRects: keys(intent.childRects) }),
    };
  return { ...intent, targetId: rebind(intent.targetId) };
}

function applyIntentBatch(
  html: string,
  intents: EditIntent[],
  source: CodeLayerSource,
): {
  content: string;
  projection: VisualEditPatchResult["projection"];
  results: VisualEditPatchResult["result"][];
} {
  let content = html;
  let onlyPropertyEdits = true;
  let projection: VisualEditPatchResult["projection"] | undefined;
  const results: VisualEditPatchResult["result"][] = [];

  for (const intent of intents) {
    const edit: EditIntent =
      content === html
        ? intent
        : rebindBatchIntent(intent, html, content, source, onlyPropertyEdits);
    const patch = applyVisualEdit(content, edit, { source });
    results.push(patch.result);
    projection = patch.projection;
    if (patch.result.status !== "applied") {
      return {
        content: html,
        projection: buildCodeLayerProjection(html, { source }),
        results,
      };
    }
    content = patch.content;
    onlyPropertyEdits &&=
      ["style", "class", "attribute", "textContent"].includes(edit.kind) &&
      !(edit.kind === "textContent" && edit.html !== undefined);
  }

  return {
    content,
    projection: projection!,
    results,
  };
}

function batchResult(
  results: VisualEditPatchResult["result"][],
  changed: boolean,
): VisualEditPatchResult["result"] {
  const firstFailureIndex = results.findIndex(
    (result) => result.status !== "applied",
  );
  if (results.length === 1) return results[0]!;
  if (firstFailureIndex >= 0) {
    const failure = results[firstFailureIndex]!;
    return {
      ...failure,
      changed: false,
      message: `Intent ${firstFailureIndex + 1} of ${results.length} failed: ${failure.message ?? failure.status}. No batched edits were persisted.`,
    };
  }
  const last = results[results.length - 1]!;
  return {
    ...last,
    changed,
    message: `${results.length} visual edits applied in one persisted write.`,
  };
}

function targetRefsForIntent(
  intent: EditIntent,
  resolvedTarget?: { nodeId?: string; selector?: string },
): Array<{ nodeId?: string; selector?: string }> {
  const refs: Array<{ nodeId?: string; selector?: string }> = [];
  if (resolvedTarget) refs.push(resolvedTarget);
  if ("target" in intent) {
    refs.push(intent.target);
    if (intent.kind === "moveNode") refs.push(intent.anchor);
    return refs;
  }
  if ("targetIds" in intent) {
    refs.push(...intent.targetIds.map((nodeId) => ({ nodeId })));
    return refs;
  }
  if ("targetId" in intent) refs.push({ nodeId: intent.targetId });
  return refs;
}

type FontLinkReport = {
  fontFamily: string;
  status: GoogleFontLinkStatus;
  family?: string;
};

function fontFamilyValuesFrom(editIntents: EditIntent[]): string[] {
  const values: string[] = [];
  for (const editIntent of editIntents) {
    if (editIntent.kind !== "style" && editIntent.kind !== "breakpoint-style") {
      continue;
    }
    if (
      editIntent.operation === "remove" ||
      editIntent.value === undefined ||
      normalizeCssPropertyName(editIntent.property) !== "font-family" ||
      values.includes(editIntent.value)
    ) {
      continue;
    }
    values.push(editIntent.value);
  }
  return values;
}

// The editor links a font whenever it commits a font-family
// (commit-visual-styles); the action must leave the screen loading it too.
function ensureFontLinks(
  html: string,
  fontFamilies: string[],
): { html: string; reports: FontLinkReport[] } {
  let next = html;
  const reports: FontLinkReport[] = [];
  for (const fontFamily of fontFamilies) {
    const outcome = ensureGoogleFontLinkInHtmlString(next, fontFamily);
    next = outcome.html;
    reports.push({
      fontFamily,
      status: outcome.status,
      ...(outcome.family ? { family: outcome.family } : {}),
    });
  }
  return { html: next, reports };
}

function describeFontLinks(
  result: VisualEditPatchResult["result"],
  reports: FontLinkReport[],
  linksAdded: boolean,
): VisualEditPatchResult["result"] {
  const notes = reports.flatMap((report) =>
    report.status === "added"
      ? [`Added the Google Fonts link for ${report.family}.`]
      : [],
  );
  if (notes.length === 0) return result;
  return {
    ...result,
    changed: result.changed || linksAdded,
    message: [result.message, ...notes].filter(Boolean).join(" "),
  };
}

export default defineAction({
  description:
    "Apply one deterministic visual edit to a code-backed HTML design layer. " +
    "Pass one intent or an ordered array of intents; batched intents are folded into one persisted write. " +
    "Supports safe inline style, class, and leaf textContent edits on inline/SQL HTML files, plus diff-first literal leaf JSX edits on consented localhost files; escalates ambiguous, dynamic, repeated, shared, or structural JSX edits without writing. " +
    "Intent kinds (intent.kind, exact literal required): style, class, breakpoint-style, textContent (leaf text — there is no 'set-text' kind), attribute, deleteNode, moveNode, wrapNodes, booleanSubtract, unwrap, autoLayout. booleanSubtract creates an editable SVG mask from at least two consecutive sibling rectangles/ellipses; operands must be positioned with pixel geometry and solid fills. " +
    "Edits apply at every width. For layouts that adapt to width, edit the intrinsic layout instead: flex wrap, fill/hug sizing, min/max sizes, and auto-fit grid columns (grid-template-columns: repeat(auto-fit, minmax(<min>, 1fr))). breakpoint-style only removes a width-scoped override an older design already has. " +
    "Setting font-family on a design-file also links the family's Google Fonts stylesheet in the screen's <head>, like the editor, but only for fonts in the toolkit's built-in list; any other family (system fonts, or a Google font the list lacks) is not linked and the result's fontLinks reports it as unlisted.",
  schema: z.object({
    source: sourceSchema.describe(
      "Edit source. Use kind=design-file with designId/filename or fileId to persist into SQL; kind=inline-html with html for a preview-only patch.",
    ),
    intent: intentsSchema.describe(
      "One visual edit intent, or a non-empty ordered array of intents, targeting CodeLayerProjection nodeIds or selectors. Batched intents are folded into one persisted write.",
    ),
    includeContent: z
      .boolean()
      .optional()
      .default(false)
      .describe("Include patched HTML content in the response."),
    persist: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "For local-file sources only, persist the proposed edit through write-local-file. Omit/false to return a proposed diff without writing. Local persistence requires the existing human write-consent grant and an exact bridge version hash.",
      ),
  }),
  retrySafe: visualEditIsRetrySafe,
  mcpTool: "search",
  run: async ({ source, intent, includeContent, persist }, context) => {
    const actionSource = source as VisualEditActionSource;
    const editIntents = (
      Array.isArray(intent) ? intent : [intent]
    ) as EditIntent[];
    if (actionSource.kind === "local-file") {
      if (editIntents.length !== 1) {
        return {
          result: {
            status: "needsAgent" as const,
            changed: false,
            message:
              "Batched local-file JSX edits require semantic source inspection and are not written by this deterministic path.",
          },
          persisted: false,
        };
      }
      const editIntent = editIntents[0]!;
      const target =
        "target" in editIntent
          ? (editIntent.target as {
              nodeId?: string;
              selector?: string;
              sourceAnchor?: {
                line: number;
                column: number;
                positionPrecision?: "authored" | "transformed" | "unknown";
                runtimeMultiplicity?: number;
                scope?:
                  | "single-instance"
                  | "repeated-render"
                  | "shared-component-definition"
                  | "unknown";
              };
            })
          : undefined;
      const sourceAnchor = target?.sourceAnchor;
      if (
        !actionSource.designId ||
        !actionSource.connectionId ||
        !actionSource.path ||
        !sourceAnchor
      ) {
        return {
          result: {
            status: "conflict" as const,
            changed: false,
            message:
              "Local visual edits require designId, connectionId, path, and a complete sourceAnchor from the live selection.",
          },
          persisted: false,
        };
      }
      const pathSegments = actionSource.path
        .replace(/\\/g, "/")
        .split("/")
        .filter(Boolean);
      if (
        pathSegments.some((segment) =>
          [
            "node_modules",
            "dist",
            "build",
            "coverage",
            ".next",
            ".nuxt",
            ".output",
            "generated",
          ].includes(segment.toLowerCase()),
        )
      ) {
        return {
          result: {
            status: "unsupported" as const,
            changed: false,
            message:
              "Generated and dependency output files are not eligible for deterministic visual write-back.",
          },
          persisted: false,
        };
      }
      if (
        editIntent.kind !== "textContent" &&
        editIntent.kind !== "class" &&
        editIntent.kind !== "style" &&
        editIntent.kind !== "attribute"
      ) {
        return {
          result: {
            status: "needsAgent" as const,
            changed: false,
            message:
              "Structural and semantic JSX edits require coding-agent inspection and are never written by the deterministic local-file path.",
          },
          persisted: false,
        };
      }
      if (editIntent.kind === "style" && editIntent.operation === "remove") {
        return {
          result: {
            status: "needsAgent" as const,
            changed: false,
            message:
              "Removing inline styles from JSX requires semantic source editing; no file was changed.",
          },
          persisted: false,
        };
      }

      const read = await readLocalFileAction.run({
        designId: actionSource.designId,
        connectionId: actionSource.connectionId,
        path: actionSource.path,
      });
      if (!read.versionHash) {
        throw new Error(
          "The local bridge did not return a version hash; no source was written.",
        );
      }
      const planned = planLocalJsxVisualEdit({
        content: read.content,
        anchor: sourceAnchor,
        intent: editIntent as LocalJsxLeafIntent,
      });
      let persisted = false;
      let versionHash = read.versionHash;
      if (
        persist &&
        planned.result.status === "applied" &&
        planned.result.changed
      ) {
        const write = await writeLocalFileAction.run({
          designId: actionSource.designId,
          connectionId: actionSource.connectionId,
          relPath: actionSource.path,
          content: planned.content,
          expectedVersionHash: read.versionHash,
          requireExpectedVersionHash: true,
        });
        persisted = write.written;
        versionHash = write.versionHash ?? versionHash;
      }
      return {
        result: planned.result,
        source: {
          kind: "local-file" as const,
          path: actionSource.path,
          connectionId: actionSource.connectionId,
        },
        proposedDiff: planned.proposedDiff,
        currentVersionHash: read.versionHash,
        versionHash,
        persisted,
        patchedContent: includeContent ? planned.content : undefined,
        bytesBefore: read.content.length,
        bytesAfter: planned.content.length,
      };
    }

    if (actionSource.kind === "inline-html") {
      const codeLayerSource: CodeLayerSource = {
        kind: "inline-html",
        filename: actionSource.filename,
        revision: actionSource.revision,
      };
      const originalContent = actionSource.html ?? "";
      const batch = applyIntentBatch(
        originalContent,
        editIntents,
        codeLayerSource,
      );
      const allApplied = batch.results.every(
        (result) => result.status === "applied",
      );
      const changed =
        allApplied &&
        batch.results.some((result) => result.changed) &&
        batch.content !== originalContent;
      return {
        result: batchResult(batch.results, changed),
        results: batch.results,
        projection: batch.projection,
        patchedContent: includeContent
          ? allApplied
            ? batch.content
            : originalContent
          : undefined,
        bytesBefore: originalContent.length,
        bytesAfter: allApplied ? batch.content.length : originalContent.length,
      };
    }

    if (actionSource.kind !== "design-file") {
      const codeLayerSource: CodeLayerSource = {
        kind: actionSource.kind,
        path: actionSource.path,
        url: actionSource.url,
        filename: actionSource.filename,
        revision: actionSource.revision,
      };
      const batch = applyIntentBatch("", editIntents, codeLayerSource);
      return {
        result: batchResult(batch.results, false),
        results: batch.results,
        projection: batch.projection,
      };
    }

    const file = await resolveEditableDesignFile(actionSource);
    const batch = applyIntentBatch(
      file.content,
      editIntents,
      file.codeLayerSource,
    );
    const allApplied = batch.results.every(
      (result) => result.status === "applied",
    );
    const changed =
      allApplied &&
      batch.results.some((result) => result.changed) &&
      batch.content !== file.content;

    const sourceProjection = buildCodeLayerProjection(file.content, {
      source: file.codeLayerSource,
    });
    const nodeForTarget = (target: { nodeId?: string; selector?: string }) => {
      const { resolution } = resolveCodeLayerTarget(file.content, target, {
        source: file.codeLayerSource,
      });
      return resolution.status === "resolved" ? resolution.node : undefined;
    };
    const hasLinkedTarget =
      allApplied &&
      editIntents.some((editIntent, index) =>
        targetRefsForIntent(editIntent, batch.results[index]?.target).some(
          (target) => {
            const node = nodeForTarget(target);
            return node
              ? linkedComponentRootForNode(node, sourceProjection) !== null
              : false;
          },
        ),
      );

    if (hasLinkedTarget) {
      const noWrite = (
        status: "needsAgent" | "conflict",
        message: string,
        extra: Record<string, unknown> = {},
      ) => {
        const failure = {
          status,
          changed: false,
          message,
        } as const;
        const results = batch.results.map((result) => ({
          ...failure,
          target: result.target,
        }));
        return {
          result: failure,
          results,
          projection: sourceProjection,
          designId: file.designId,
          fileId: file.id,
          filename: file.filename,
          persisted: false,
          ...(extra.ctaRequired ? { ctaRequired: true } : {}),
          ...(includeContent ? { patchedContent: file.content } : {}),
          bytesBefore: file.content.length,
          bytesAfter: file.content.length,
        };
      };
      const oneStyle =
        editIntents.length === 1 &&
        editIntents[0]?.kind === "style" &&
        editIntents[0].operation !== "remove";
      const oneText =
        editIntents.length === 1 &&
        editIntents[0]?.kind === "textContent" &&
        editIntents[0].html === undefined;
      const styleBatch =
        editIntents.length > 1 &&
        editIntents.every(
          (editIntent) =>
            editIntent.kind === "style" &&
            editIntent.operation !== "remove" &&
            editIntent.value !== undefined,
        );
      if (!oneStyle && !oneText && !styleBatch) {
        return noWrite(
          "needsAgent",
          "This linked component edit is not supported by the deterministic linked path. Use apply-component-prop-edit for linked style, text, or layer-name edits; inspect structural, class, removed-style, and breakpoint-scoped changes before writing.",
        );
      }

      const nodeIdFor = (
        editIntent: EditIntent,
        index: number,
      ): string | null => {
        if (!("target" in editIntent)) return null;
        const node = nodeForTarget(
          batch.results[index]?.target ?? editIntent.target,
        );
        const durableNodeId =
          node?.dataAttributes["data-agent-native-node-id"]?.trim();
        if (durableNodeId) return durableNodeId;
        return node &&
          linkedComponentRootForNode(node, sourceProjection) === null
          ? node.id
          : null;
      };

      let componentEdit:
        | { kind: "style"; property: string; value: string }
        | { kind: "textContent"; value: string }
        | {
            kind: "styleTargetsBatch";
            targets: Array<{
              fileId: string;
              nodeId: string;
              styles: Record<string, string>;
            }>;
          };
      let componentNodeId: string;
      const firstIntent = editIntents[0];
      if (
        oneStyle &&
        firstIntent?.kind === "style" &&
        firstIntent.operation !== "remove" &&
        firstIntent.value !== undefined
      ) {
        const editIntent = firstIntent;
        componentNodeId = nodeIdFor(editIntent, 0) ?? "";
        if (!componentNodeId) {
          return noWrite(
            "needsAgent",
            "The linked style target has no stable node id. Refresh its source anchor before applying the linked component edit.",
          );
        }
        componentEdit = {
          kind: "style",
          property: editIntent.property,
          value: editIntent.value!,
        };
      } else if (oneText && firstIntent?.kind === "textContent") {
        const editIntent = firstIntent;
        componentNodeId = nodeIdFor(editIntent, 0) ?? "";
        if (!componentNodeId) {
          return noWrite(
            "needsAgent",
            "The linked text target has no stable node id. Refresh its source anchor before applying the linked component edit.",
          );
        }
        componentEdit = { kind: "textContent", value: editIntent.value };
      } else {
        const targets = new Map<
          string,
          { fileId: string; nodeId: string; styles: Record<string, string> }
        >();
        for (const [index, editIntent] of editIntents.entries()) {
          if (editIntent.kind !== "style" || editIntent.operation === "remove")
            continue;
          const nodeId = nodeIdFor(editIntent, index);
          if (!nodeId) {
            return noWrite(
              "needsAgent",
              "A linked style-batch target has no stable node id. Refresh its source anchor before applying the linked component edit.",
            );
          }
          const target = targets.get(nodeId) ?? {
            fileId: file.id,
            nodeId,
            styles: {},
          };
          target.styles[editIntent.property] = editIntent.value!;
          targets.set(nodeId, target);
        }
        const [firstTarget] = targets.values();
        if (!firstTarget) {
          return noWrite(
            "needsAgent",
            "The linked style batch has no resolvable targets. No source was changed.",
          );
        }
        componentNodeId = firstTarget.nodeId;
        componentEdit = {
          kind: "styleTargetsBatch",
          targets: [...targets.values()],
        };
      }

      if (designSourceTypeFromData(file.designData) !== "inline") {
        return noWrite(
          "needsAgent",
          "Linked component persistence is available only for inline designs. Use the existing source-mode handoff; no source was changed.",
          { ctaRequired: true },
        );
      }

      const workspace = await resolveSourceWorkspace(file.designId, {
        includeContent: true,
        includeBoard: true,
      });
      if (workspace.sourceType !== "inline") {
        return noWrite(
          "needsAgent",
          "Linked component persistence is available only for inline designs. Use the existing source-mode handoff; no source was changed.",
          { ctaRequired: true },
        );
      }
      const htmlFiles = workspace.files.filter(
        (sourceFile) => sourceFile.fileType === "html",
      );
      const liveBases = await Promise.all(
        htmlFiles.map(async (sourceFile) => ({
          fileId: sourceFile.id,
          versionHash: (await readLiveSourceFile(sourceFile)).versionHash,
        })),
      );
      const primaryBase = liveBases.find((base) => base.fileId === file.id);
      if (!primaryBase || primaryBase.versionHash !== file.versionHash) {
        return noWrite(
          "conflict",
          "The selected source changed while linked component versions were being prepared. Refresh and retry; no source was changed.",
        );
      }

      let linkedResult: Record<string, unknown>;
      try {
        linkedResult = await applyComponentPropEditAction.run(
          {
            designId: file.designId,
            fileId: file.id,
            nodeId: componentNodeId,
            edit: componentEdit,
            source: { expectedFiles: liveBases },
          },
          context,
        );
      } catch (error) {
        if (!(error instanceof SourceWorkspaceEditConflictError)) throw error;
        return noWrite(
          "conflict",
          "A linked source changed before the atomic component write. Refresh and retry; no source was changed.",
        );
      }

      const conflict = linkedResult.conflict === true;
      const ctaRequired = linkedResult.ctaRequired === true;
      const error =
        typeof linkedResult.error === "string"
          ? linkedResult.error
          : typeof linkedResult.ctaMessage === "string"
            ? linkedResult.ctaMessage
            : "The linked component edit could not be applied.";
      if (conflict || ctaRequired || linkedResult.error) {
        return noWrite(conflict ? "conflict" : "needsAgent", error, {
          ctaRequired,
        });
      }

      const persisted = linkedResult.persisted === true;
      const changes = Array.isArray(linkedResult.changes)
        ? (linkedResult.changes as Array<{
            fileId?: string;
            after?: string;
          }>)
        : [];
      const targetContent =
        changes.find((change) => change.fileId === file.id)?.after ??
        file.content;
      const results = batch.results.map((result) => ({
        ...result,
        changed: persisted && result.changed,
      }));
      const aggregate = batchResult(results, persisted);
      const result =
        results.length === 1
          ? {
              ...aggregate,
              changed: persisted,
              message: persisted
                ? "Linked component edit persisted with its non-overridden instances."
                : aggregate.message,
            }
          : aggregate;
      return {
        result,
        _receipt: designOutputWriteReceipt(
          file.designId,
          persisted
            ? Math.max(
                1,
                new Set(
                  changes
                    .map((change) => change.fileId)
                    .filter(
                      (fileId): fileId is string => typeof fileId === "string",
                    ),
                ).size,
              )
            : 0,
        ),
        results,
        projection: buildCodeLayerProjection(targetContent, {
          source: file.codeLayerSource,
        }),
        designId: file.designId,
        fileId: file.id,
        filename: file.filename,
        persisted,
        changes: linkedResult.changes,
        sourceBases: linkedResult.sourceBases,
        ...(includeContent ? { patchedContent: targetContent } : {}),
        bytesBefore: file.content.length,
        bytesAfter: targetContent.length,
      };
    }

    const fontFamilies = allApplied ? fontFamilyValuesFrom(editIntents) : [];
    const fontLinks =
      fontFamilies.length > 0
        ? ensureFontLinks(batch.content, fontFamilies)
        : null;
    const nextContent = fontLinks?.html ?? batch.content;
    const linksAdded = nextContent !== batch.content;
    const nextProjection = linksAdded
      ? buildCodeLayerProjection(nextContent, { source: file.codeLayerSource })
      : batch.projection;
    const persistChange = changed || linksAdded;

    const lastResult = batch.results[batch.results.length - 1];
    const lastIntent = editIntents.reduce<EditIntent | null>(
      (_, intent) => intent,
      null,
    );
    if (lastResult?.target) {
      agentUpdateSelection(file.id, {
        selection: agentSelectionDescriptor(
          lastResult.target,
          lastIntent ? editIntentLabel(lastIntent) : undefined,
        ),
        nodeId: lastResult.target.nodeId,
        editingFile: file.filename,
        designId: file.designId,
      });
    }

    if (persistChange) {
      await snapshotDesignBeforeAgentEdit(file.designId, context);
      await persistDesignFileEdit({
        id: file.id,
        designId: file.designId,
        filename: file.filename,
        fileType: file.fileType,
        content: nextContent,
        expectedVersionHash: file.versionHash,
      });
    }

    const batched = batchResult(batch.results, persistChange);
    return {
      result: fontLinks
        ? describeFontLinks(batched, fontLinks.reports, linksAdded)
        : batched,
      _receipt: designOutputWriteReceipt(file.designId, persistChange ? 1 : 0),
      results: batch.results,
      projection: nextProjection,
      designId: file.designId,
      fileId: file.id,
      filename: file.filename,
      persisted: persistChange,
      ...(fontLinks ? { fontLinks: fontLinks.reports } : {}),
      patchedContent: includeContent
        ? allApplied
          ? nextContent
          : file.content
        : undefined,
      bytesBefore: file.content.length,
      bytesAfter: allApplied ? nextContent.length : file.content.length,
    };
  },
});
