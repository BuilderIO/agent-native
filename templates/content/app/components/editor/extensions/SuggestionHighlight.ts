import { RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION } from "@agent-native/toolkit/editor";
import type { BuilderBodyDiffLine } from "@shared/builder-body-diff";
import { canonicalizeNfm, docToNfm } from "@shared/nfm";
import { suggestionFormattingSourceRange } from "@shared/suggestion-formatting";
import { WORD_CHARACTER } from "@shared/suggestion-placement";
import {
  resolveMarkdownSuggestionRange,
  resolveMarkdownSuggestionRangeInContext,
} from "@shared/suggestion-rebase";
import {
  suggestionTextPresentationForSource,
  suggestionTextPresentation,
  type SuggestionPresentationContext,
  type SuggestionPresentationNode,
} from "@shared/suggestion-text";
import { Extension } from "@tiptap/core";
import { isChangeOrigin } from "@tiptap/extension-collaboration";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Selection,
  type Transaction,
} from "@tiptap/pm/state";
import type { ReplaceStep } from "@tiptap/pm/transform";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

import { buildDocText } from "../comment-anchors";
import {
  codeSuggestionLines,
  type CodeSuggestionLines,
  type CodeSuggestionPiece,
} from "./code-suggestion-lines";
import {
  commentHighlightEmphasis,
  commentHighlightKey,
  type CommentHighlightState,
} from "./CommentHighlight";
import { isReplaceStep } from "./replace-step";

export type SuggestionHighlightKind =
  | "delete"
  | "replace"
  | "insert"
  | "add_block"
  | "mark";

export interface SuggestionHighlightSpec {
  suggestionId: string;
  kind: SuggestionHighlightKind;
  from: number;
  to: number;
  insertedText?: string;
  deletedText?: string;
  insertedPresentation?: SuggestionPresentationContext;
  deletedPresentation?: SuggestionPresentationContext;
  /**
   * Where the links in a replacement's original text point. The reader sees
   * those links on the Page, so the suggested text does not spell them out.
   */
  replacedLinks?: readonly string[];
  editableBoundary?: boolean;
  editableText?: boolean;
  settling?: boolean;
  /** Accepted but not saved yet, drawn as a suggestion: its words hold still. */
  frozen?: boolean;
  /** The author's own unsaved suggestion, which follows their typing. */
  draft?: boolean;
  /** Decided together with the active suggestion, so it lights up with it. */
  inActiveUnit?: boolean;
  unit?: string;
  /** A marked range of only line breaks, which shows a "↵" as it has no ink. */
  lineBreak?: boolean;
  settlingBeforePresentation?: SuggestionPresentationContext;
  settlingAfterSource?: string;
  settlingReadbackContent?: string | null;
}

export interface SuggestionHighlightState {
  specs: SuggestionHighlightSpec[];
  activeId: string | null;
  /** Whether the author is suggesting, so their typing draws as drafts. */
  drafting: boolean;
  decorations: DecorationSet;
}

export interface SuggestionHighlightMeta {
  specs?: SuggestionHighlightSpec[];
  activeId?: string | null;
  drafting?: boolean;
}

export const suggestionHighlightKey = new PluginKey<SuggestionHighlightState>(
  "suggestionHighlight",
);

interface Range {
  from: number;
  to: number;
}

function clampRange(from: number, to: number, size: number): Range | null {
  const start = Math.max(0, Math.min(from, size));
  const end = Math.max(0, Math.min(to, size));
  return end > start ? { from: start, to: end } : null;
}

function clampPosition(position: number, size: number): number {
  return Math.max(0, Math.min(position, size));
}

// Chrome has no caret spot between a line break and an uneditable element, so
// typing there lands before the break, on the line above. A widget at the start
// of a code line goes before the caret, which keeps typing on its own line.
function widgetSide(doc: ProseMirrorNode, position: number): -1 | 1 {
  return doc.resolve(position).nodeBefore?.text?.endsWith("\n") ? -1 : 1;
}

function classes(base: string, active: boolean): string {
  return active ? `${base} suggestion-highlight--active` : base;
}

function appendPresentationNode(
  parent: HTMLElement,
  node: SuggestionPresentationNode,
  showLinkDestination: (url: string) => boolean,
): void {
  if (node.type === "lineBreak") {
    parent.append(document.createElement("br"));
    return;
  }
  if (node.type === "text" || node.type === "indent" || node.type === "block") {
    parent.append(document.createTextNode(node.value));
    return;
  }

  const element = document.createElement(
    node.type === "strong"
      ? "strong"
      : node.type === "emphasis"
        ? "em"
        : node.type === "strike"
          ? "s"
          : node.type === "underline"
            ? "u"
            : node.type === "code"
              ? "code"
              : "span",
  );
  if (node.type === "code") {
    element.className = "rounded bg-muted px-1 font-mono text-[0.9em]";
  } else if (node.type === "link") {
    element.className = "underline underline-offset-2";
  }
  for (const child of node.children)
    appendPresentationNode(element, child, showLinkDestination);
  parent.append(element);

  if (node.type === "link" && showLinkDestination(node.url)) {
    parent.append(document.createTextNode(` (${node.url})`));
  }
}

function appendSuggestionText(
  parent: HTMLElement,
  content: string,
  context?: SuggestionPresentationContext,
  showLinkDestination: (url: string) => boolean = () => true,
): void {
  const nodes = context
    ? suggestionTextPresentationForSource(content, context)
    : suggestionTextPresentation(content);
  if (!nodes) return;
  for (const node of nodes) {
    appendPresentationNode(parent, node, showLinkDestination);
  }
}

// While the reader can type, a click on suggested text that isn't in the
// document places the caret where the widget sits instead of focusing it.
// `control` takes the button role when the widget itself has a role to keep.
function identifyWidget(
  widget: HTMLElement,
  spec: SuggestionHighlightSpec,
  label: string,
  position = spec.from,
  control = widget,
) {
  widget.setAttribute("data-suggestion-id", spec.suggestionId);
  widget.setAttribute("data-suggestion-widget", "true");
  if (spec.editableBoundary) {
    widget.setAttribute("data-suggestion-edit-boundary", "true");
    widget.setAttribute("data-suggestion-position", String(position));
  } else {
    control.setAttribute("role", "button");
    control.setAttribute("tabindex", "0");
    control.setAttribute("aria-label", label);
  }
}

function suggestionAttrs(
  spec: SuggestionHighlightSpec,
): Record<string, string> {
  return spec.settling
    ? {}
    : {
        "data-suggestion-id": spec.suggestionId,
        ...(spec.editableText
          ? {}
          : {
              role: "button",
              tabindex: "0",
              "aria-label": "Inspect suggested change",
            }),
      };
}

function insertionClass(spec: SuggestionHighlightSpec) {
  return `${
    spec.kind === "add_block" ? "suggestion-add-block" : "suggestion-insert"
  } suggestion-proposed-text`;
}

interface SettlingCommentHighlight {
  threadId: string;
  threadIds: string[];
  className: string;
}

// An accepted edit's original text is hidden while it settles, and with it
// any comment highlight on that text; its new text carries the highlight until
// the saved Page highlights it again. Like overlapping highlights on text, one
// highlight stands for every thread there, naming the one its card is open for.
function settlingCommentHighlight(
  comments: CommentHighlightState | undefined,
  spec: SuggestionHighlightSpec,
): SettlingCommentHighlight | null {
  if (!comments) return null;
  const threadIds = [
    ...new Set(
      comments.specs
        .filter(
          (comment) =>
            !comment.blockId &&
            comment.to > spec.from &&
            spec.to > comment.from,
        )
        .map((comment) => comment.threadId),
    ),
  ];
  const threadId =
    threadIds.find(
      (id) => id === comments.activeId || id === comments.hoveredId,
    ) ?? threadIds.find(Boolean);
  if (!threadId) return null;
  return {
    threadId,
    threadIds,
    className: `comment-highlight${
      threadIds.length > 1 ? " comment-highlight--overlap" : ""
    }${commentHighlightEmphasis(
      threadIds,
      comments.activeId,
      comments.hoveredId,
    )}`,
  };
}

function settlingWidget(
  spec: SuggestionHighlightSpec,
  comment: SettlingCommentHighlight | null,
) {
  return () => {
    const widget = document.createElement("span");
    widget.className = "suggestion-settling-text suggestion-inline-widget";
    widget.setAttribute("data-suggestion-widget", "true");
    let parent = widget;
    if (comment) {
      parent = document.createElement("span");
      parent.className = comment.className;
      parent.setAttribute("data-comment-thread", comment.threadId);
      parent.setAttribute("data-comment-threads", comment.threadIds.join(" "));
      widget.append(parent);
    }
    appendSuggestionText(
      parent,
      spec.insertedText ?? "",
      spec.insertedPresentation,
      () => false,
    );
    return widget;
  };
}

// A replacement draws its new text right after the struck text, so where it
// swaps whole words the last struck word would run into the first new one
// ("madeNo"). Those get a gap; a change inside a word ("gr~~a~~ey") doesn't.
function replacesWholeWords(
  doc: ProseMirrorNode,
  range: { from: number; to: number },
  insertedText: string | undefined,
) {
  const size = doc.content.size;
  const before = doc.textBetween(Math.max(0, range.from - 1), range.from);
  const after = doc.textBetween(range.to, Math.min(size, range.to + 1));
  return (
    /\S$/.test(doc.textBetween(range.from, range.to)) &&
    /^\S/.test(insertedText ?? "") &&
    !WORD_CHARACTER.test(before) &&
    !WORD_CHARACTER.test(after)
  );
}

function insertionWidget(
  spec: SuggestionHighlightSpec,
  active: boolean,
  part?: { text: string; context?: SuggestionPresentationContext },
  position?: number,
  spaced = false,
) {
  return (view: EditorView) => {
    const widget = document.createElement("span");
    widget.className = classes(
      `${insertionClass(spec)} suggestion-inline-widget${
        spaced ? " suggestion-insert--spaced" : ""
      }`,
      active,
    );
    identifyWidget(widget, spec, "Inspect suggested insertion", position);
    appendSuggestionText(
      widget,
      part ? part.text : (spec.insertedText ?? ""),
      part ? part.context : spec.insertedPresentation,
      (url) => !spec.replacedLinks?.includes(url),
    );
    return widget;
  };
}

function deletionWidget(
  spec: SuggestionHighlightSpec,
  active: boolean,
  part?: { text: string; context?: SuggestionPresentationContext },
) {
  return () => {
    const widget = document.createElement("span");
    widget.className = classes(
      "suggestion-delete-widget suggestion-deleted-text suggestion-inline-widget",
      active,
    );
    identifyWidget(widget, spec, "Inspect suggested deletion");
    appendSuggestionText(
      widget,
      part ? part.text : (spec.deletedText ?? ""),
      part ? part.context : spec.deletedPresentation,
      () => false,
    );
    return widget;
  };
}

const documentSources = new WeakMap<ProseMirrorNode, string>();

/** The editor document's Markdown, serialized once per immutable document. */
export function editorDocumentSource(doc: ProseMirrorNode): string {
  let source = documentSources.get(doc);
  if (source === undefined) {
    source = docToNfm(doc.toJSON());
    documentSources.set(doc, source);
  }
  return source;
}

type SourceSpan = { from: number; to: number };

// How suggested text with line breaks meets the lines around it: the part
// that joins the line before the point, the whole lines it adds or removes,
// and the part that joins the line after.
interface SuggestedLines {
  source: string;
  head: SourceSpan | null;
  lines: SourceSpan[];
  tail: SourceSpan | null;
  side: "before" | "after";
}

function suggestedLines(
  text: string | undefined,
  context: SuggestionPresentationContext | undefined,
): SuggestedLines | null {
  if (!text || !context || !text.includes("\n")) return null;
  const { source, from, to } = context;
  if (source.slice(from, to) !== text) return null;
  const startsLine = from === 0 || source[from - 1] === "\n";
  const endsLine = to === source.length || source[to] === "\n";
  // Text that splits a line in two has no whole line to show on its own.
  if (!startsLine && !endsLine) return null;
  const spans: SourceSpan[] = [];
  let start = from;
  for (let index = from; index < to; index += 1) {
    if (source[index] !== "\n") continue;
    spans.push({ from: start, to: index });
    start = index + 1;
  }
  spans.push({ from: start, to });
  const head = startsLine ? null : spans.shift()!;
  const tail = endsLine ? null : spans.pop()!;
  const lines = spans.filter((span) => span.to > span.from);
  if (!lines.length) return null;
  return {
    source,
    head: head && head.to > head.from ? head : null,
    lines,
    tail: tail && tail.to > tail.from ? tail : null,
    side: startsLine ? "before" : "after",
  };
}

const LIST_LINE = /^\t*(?:[-*+] (\[[ xX]\] )?|(\d+)[.)] )/;
const LIST = /^(?:bulletList|orderedList|taskList)$/;

// Where a whole line belongs: how far it is indented, and the kind of list
// it adds an item to, if it is a list item.
interface LineShape {
  indent: number;
  list: string | null;
}

function lineShape(text: string): LineShape {
  const list = LIST_LINE.exec(text);
  return {
    indent: /^\t*/.exec(text)![0].length,
    list: !list
      ? null
      : list[1]
        ? "taskList"
        : list[2]
          ? "orderedList"
          : "bulletList",
  };
}

// The document position beside the block at `point` where a whole line
// goes: out of the containers the point sits at the edge of, but no further
// than the line's indentation allows, and into a list only of its own kind.
// A line that can't be placed as written has no position.
function lineBoundary(
  doc: ProseMirrorNode,
  point: number,
  written: "before" | "after",
  shape: LineShape,
): { position: number; inList: boolean; side: "before" | "after" } | null {
  if (point < 0 || point > doc.content.size) return null;
  const $point = doc.resolve(point);
  // Lines added to code are code text, not blocks of their own.
  if (!$point.parent.isTextblock || $point.parent.type.spec.code) return null;
  // The line goes before the block the point starts or after the one it
  // ends. A line written before the next one can still have its point at the
  // end of the block above it, as when it is the last line of a callout or
  // toggle and the next line closes that block.
  const atStart = $point.parentOffset === 0;
  const atEnd = $point.parentOffset === $point.parent.content.size;
  if (!atStart && !atEnd) return null;
  const side = atStart && atEnd ? written : atStart ? "before" : "after";
  // A Page indents a block one tab per block it sits in; a list's items
  // indent their children, so the list itself adds none.
  const indentInside = (depth: number) => {
    let indent = 0;
    for (let level = 1; level <= depth; level += 1) {
      const node = $point.node(level);
      indent += LIST.test(node.type.name) ? 0 : 1;
      indent += Number(node.attrs.indent) || 0;
    }
    return indent;
  };
  let depth = $point.depth;
  while (depth > 1) {
    const container = $point.node(depth - 1);
    if (
      container.type.name === shape.list &&
      indentInside(depth - 1) === shape.indent
    )
      break;
    const index = $point.index(depth - 1);
    if (side === "before" ? index !== 0 : index !== container.childCount - 1)
      break;
    if (indentInside(depth - 2) < shape.indent) break;
    depth -= 1;
  }
  const container = $point.node(depth - 1);
  const inList = LIST.test(container.type.name);
  if (
    indentInside(depth - 1) !== shape.indent ||
    (inList && container.type.name !== shape.list)
  )
    return null;
  return {
    position: side === "before" ? $point.before(depth) : $point.after(depth),
    inList,
    side,
  };
}

// A whole suggested line drawn as the block it would become.
function lineWidget(
  spec: SuggestionHighlightSpec,
  active: boolean,
  className: string,
  label: string,
  text: string,
  nodes: SuggestionPresentationNode[],
  inList: boolean,
) {
  return () => {
    const list = LIST_LINE.exec(text);
    const heading = /^\t*(#{1,6}) /.exec(text);
    const quote = /^\t*> /.test(text);
    const widget = document.createElement(inList ? "li" : "div");
    widget.className = classes(`${className} suggestion-block-widget`, active);
    const block = document.createElement(
      heading ? `h${heading[1]!.length}` : "p",
    );
    if (list?.[1])
      block.append(document.createTextNode(/x/i.test(list[1]) ? "☑ " : "☐ "));
    // The element and where it sits show the line's structure, so its
    // indentation and marker aren't repeated; an empty paragraph keeps its
    // pilcrow so the line can be seen.
    for (const node of nodes)
      if (
        node.type !== "indent" &&
        (node.type !== "block" || node.value === "¶")
      )
        appendPresentationNode(
          block,
          node,
          (url) => !spec.replacedLinks?.includes(url),
        );
    let content: HTMLElement = block;
    if (quote) {
      content = document.createElement("blockquote");
      content.append(block);
    }
    if (list && !inList) {
      const item = document.createElement("li");
      item.append(content);
      content = document.createElement(list[2] ? "ol" : "ul");
      // Each line is its own list, so a numbered line keeps its number.
      if (list[2]) content.setAttribute("start", list[2]);
      content.append(item);
    }
    widget.append(content);
    // An item in a list stays a list item to assistive tech; its content is
    // the button.
    identifyWidget(widget, spec, label, undefined, inList ? content : widget);
    return widget;
  };
}

// Whole suggested lines go beside the block at the point, in order; the
// parts that join a line stay inline at the point.
function lineDecorations(
  doc: ProseMirrorNode,
  spec: SuggestionHighlightSpec,
  active: boolean,
  lines: SuggestedLines,
  deleted: boolean,
  attrs: Record<string, string>,
): Decoration[] | null {
  const className = deleted
    ? "suggestion-delete-widget suggestion-deleted-text"
    : insertionClass(spec);
  const label = deleted
    ? "Inspect suggested deletion"
    : "Inspect suggested insertion";
  const placed = lines.lines.map((line) => {
    const text = lines.source.slice(line.from, line.to);
    return {
      line,
      boundary: lineBoundary(doc, spec.from, lines.side, lineShape(text)),
      nodes: suggestionTextPresentationForSource(text, {
        source: lines.source,
        ...line,
      }),
    };
  });
  if (placed.some(({ boundary, nodes }) => !boundary || !nodes)) return null;
  // The lines share one point, so they all go on one side of its block.
  const side = placed[0]?.boundary?.side ?? lines.side;
  // Text that continues a line is drawn at the point, so it keeps its order
  // only beside lines on the side they were written.
  if ((lines.head || lines.tail) && side !== lines.side) return null;
  const decorations: Decoration[] = [];
  const inline = (span: SourceSpan | null, part: "head" | "tail") => {
    if (!span) return;
    const text = lines.source.slice(span.from, span.to);
    const context = { source: lines.source, ...span };
    decorations.push(
      Decoration.widget(
        spec.from,
        deleted
          ? deletionWidget(spec, active, { text, context })
          : insertionWidget(spec, active, { text, context }),
        {
          key: JSON.stringify([
            spec.suggestionId,
            part,
            spec.from,
            text,
            active,
            !!spec.editableBoundary,
          ]),
          marks: [],
          side: part === "head" ? 1 : 2,
          ...attrs,
        },
      ),
    );
  };
  inline(lines.head, "head");
  placed.forEach(({ line, boundary, nodes }, index) => {
    decorations.push(
      Decoration.widget(
        boundary!.position,
        lineWidget(
          spec,
          active,
          className,
          label,
          lines.source.slice(line.from, line.to),
          nodes!,
          boundary!.inList,
        ),
        {
          key: JSON.stringify([
            spec.suggestionId,
            deleted ? "deleted-line" : "inserted-line",
            boundary!.position,
            lines.source.slice(line.from, line.to),
            boundary!.inList,
            active,
            !!spec.editableBoundary,
          ]),
          marks: [],
          side: side === "before" ? index - placed.length : index + 1,
          ...attrs,
        },
      ),
    );
  });
  inline(lines.tail, "tail");
  return decorations;
}

// Whole blocks a saved deletion removes are marked as blocks, so the
// paragraph itself reads as removed rather than only its text.
function deletedBlockDecorations(
  doc: ProseMirrorNode,
  range: Range,
  active: boolean,
): Decoration[] {
  const decorations: Decoration[] = [];
  doc.nodesBetween(range.from, range.to, (node, position) => {
    if (!node.isTextblock) return true;
    const contentFrom = position + 1;
    const contentTo = position + 1 + node.content.size;
    if (
      node.content.size > 0 &&
      range.from <= contentFrom &&
      range.to >= contentTo
    )
      decorations.push(
        Decoration.node(position, position + node.nodeSize, {
          class: classes("suggestion-delete-block", active),
        }),
      );
    return false;
  });
  return decorations;
}

function insertionAtOperationAnchor(
  doc: ProseMirrorNode,
  from: number,
  inserted: string | undefined,
) {
  return Boolean(
    inserted &&
    from >= 0 &&
    from + inserted.length <= doc.content.size &&
    doc.textBetween(from, from + inserted.length) === inserted,
  );
}

function anchoredNfmMatches(
  doc: ProseMirrorNode,
  from: number,
  to: number,
  expectedSource: string,
): boolean {
  const range = clampRange(from, to, doc.content.size);
  const { paragraph, doc: documentNode } = doc.type.schema.nodes;
  if (!range || !paragraph || !documentNode) return false;
  const selected = doc.slice(range.from, range.to);
  if (selected.content.content.some((node) => !node.isText)) return false;
  const isolatedDocument = documentNode.create(
    null,
    paragraph.create(null, selected.content),
  );
  return (
    canonicalizeNfm(docToNfm(isolatedDocument.toJSON())) ===
    canonicalizeNfm(expectedSource)
  );
}

export function acceptedSuggestionAtRange(
  doc: ProseMirrorNode,
  mounted: Range,
  before: SuggestionPresentationContext,
  after: SuggestionPresentationContext,
): boolean {
  const source = editorDocumentSource(doc);
  const beforeText = before.source.slice(before.from, before.to);
  const afterText = after.source.slice(after.from, after.to);
  const operation = (
    original: SuggestionPresentationContext,
    proposed: SuggestionPresentationContext,
  ) => ({
    before: {
      markdown: original.source,
      changedText: original.source.slice(original.from, original.to),
    },
    after: {
      markdown: proposed.source,
      changedText: proposed.source.slice(proposed.from, proposed.to),
    },
    anchor: {
      from: original.from,
      to: original.to,
      prefix: original.source.slice(
        Math.max(0, original.from - 32),
        original.from,
      ),
      suffix: original.source.slice(original.to, original.to + 32),
    },
  });
  if (
    beforeText === afterText ||
    (beforeText &&
      resolveMarkdownSuggestionRange(source, operation(before, after)))
  )
    return false;
  const accepted = resolveMarkdownSuggestionRangeInContext(
    source,
    operation(after, before),
  );
  if (!accepted) return false;
  const mapped = suggestionFormattingSourceRange(
    source,
    accepted.from,
    accepted.to,
  );
  if (!mapped || mapped.text !== buildDocText(doc).text) return false;
  const from = doc.textBetween(0, mounted.from, "").length;
  const to = doc.textBetween(0, mounted.to, "").length;
  // Insertions map to the accepted span's end when canonical text arrives.
  return before.from === before.to
    ? from === mapped.from || from === mapped.to
    : Math.min(from, to) === mapped.from && Math.max(from, to) === mapped.to;
}

function settledAtOperation(
  doc: ProseMirrorNode,
  spec: SuggestionHighlightSpec,
) {
  const presentation = spec.insertedPresentation;
  if (!presentation) return false;
  const before = spec.settlingBeforePresentation;
  if (before && acceptedSuggestionAtRange(doc, spec, before, presentation))
    return true;
  if (spec.kind === "insert")
    return insertionAtOperationAnchor(doc, spec.from, spec.insertedText);
  if (spec.kind !== "delete" && spec.kind !== "replace") return false;
  if (!before) return false;
  if (spec.kind === "replace")
    return anchoredNfmMatches(doc, spec.from, spec.to, spec.insertedText ?? "");
  const removed = before.source.slice(before.from, before.to);
  if (
    removed &&
    doc.textBetween(spec.from, spec.from + removed.length) === removed
  )
    return false;
  const right = presentation.source.slice(
    presentation.from,
    presentation.from + 32,
  );
  if (right)
    return doc.textBetween(spec.from, spec.from + right.length) === right;
  const left = presentation.source.slice(
    Math.max(0, presentation.from - 32),
    presentation.from,
  );
  return Boolean(
    left &&
    spec.from >= left.length &&
    doc.textBetween(spec.from - left.length, spec.from) === left,
  );
}

function codeLinesWidget(
  spec: SuggestionHighlightSpec,
  active: boolean,
  lines: readonly BuilderBodyDiffLine[],
  position: number,
) {
  return () => {
    const widget = document.createElement("span");
    widget.className = classes(
      "suggestion-code-lines suggestion-proposed-text",
      active,
    );
    identifyWidget(widget, spec, "Inspect suggested insertion", position);
    for (const { text, changedFrom, changedTo } of lines) {
      const row = document.createElement("span");
      row.className = "suggestion-code-line";
      if (
        changedFrom === undefined ||
        changedTo === undefined ||
        changedTo <= changedFrom
      ) {
        row.append(text || " ");
      } else {
        const changed = document.createElement("span");
        changed.className = "suggestion-code-added-change";
        changed.append(text.slice(changedFrom, changedTo));
        row.append(text.slice(0, changedFrom), changed, text.slice(changedTo));
      }
      widget.append(row);
    }
    return widget;
  };
}

function codeTextOfPiece(
  spec: SuggestionHighlightSpec,
  text: string,
  offset: number,
): string | null {
  if (spec.kind === "delete") return spec.insertedText ? null : "";
  const inserted = spec.insertedText ?? "";
  if (!inserted.includes("\n")) return inserted;
  const context = spec.insertedPresentation;
  if (!context) return null;
  const { source, from } = context;
  const sourceLine = from === 0 ? 0 : source.lastIndexOf("\n", from - 1) + 1;
  const textLine = offset === 0 ? 0 : text.lastIndexOf("\n", offset - 1) + 1;
  const indentEnd = from - (offset - textLine);
  const indent = source.slice(sourceLine, indentEnd);
  if (
    indentEnd < sourceLine ||
    !/^[\t ]*$/.test(indent) ||
    source.slice(indentEnd, from) !== text.slice(textLine, offset)
  )
    return null;
  const lines: string[] = [];
  for (const [index, line] of inserted.split("\n").entries()) {
    if (index === 0) lines.push(line);
    else if (line.startsWith(indent)) lines.push(line.slice(indent.length));
    else if (indent.startsWith(line)) lines.push("");
    else return null;
  }
  return lines.join("\n");
}

interface CodeLineUnit {
  lead: SuggestionHighlightSpec;
  members: SuggestionHighlightSpec[];
  base: number;
  plan: CodeSuggestionLines;
}

function codeLineUnit(
  doc: ProseMirrorNode,
  unit: string,
  members: SuggestionHighlightSpec[],
): CodeLineUnit | null {
  const lead = members.find((spec) => spec.suggestionId === unit);
  const size = doc.content.size;
  if (
    !lead ||
    members.some(
      (spec) =>
        spec.settling ||
        spec.draft ||
        (spec.kind !== "replace" &&
          spec.kind !== "insert" &&
          spec.kind !== "add_block" &&
          spec.kind !== "delete") ||
        spec.from < 0 ||
        spec.to > size ||
        spec.to < spec.from ||
        (spec.deletedText !== undefined &&
          doc.textBetween(spec.from, spec.to) !== spec.deletedText),
    )
  )
    return null;
  const sorted = [...members].sort(
    (left, right) => left.from - right.from || left.to - right.to,
  );
  const $start = doc.resolve(Math.min(...sorted.map(({ from }) => from)));
  const block = $start.parent;
  if (!block.isTextblock || !block.type.spec.code) return null;
  const base = $start.start();
  if (sorted.some((spec) => spec.to > $start.end())) return null;
  const text = block.textContent;
  const pieces: CodeSuggestionPiece[] = [];
  for (const spec of sorted) {
    const from = spec.from - base;
    const inserted = codeTextOfPiece(spec, text, from);
    if (inserted === null) return null;
    pieces.push({ from, to: spec.to - base, text: inserted });
  }
  const plan = codeSuggestionLines(text, pieces);
  return plan ? { lead, members, base, plan } : null;
}

function codeLineDecorations(
  doc: ProseMirrorNode,
  specs: readonly SuggestionHighlightSpec[],
  activeId: string | null,
): { decorations: Decoration[]; drawn: Set<SuggestionHighlightSpec> } {
  const byUnit = new Map<string, SuggestionHighlightSpec[]>();
  for (const spec of specs) {
    if (spec.unit)
      byUnit.set(spec.unit, [...(byUnit.get(spec.unit) ?? []), spec]);
  }
  const units = [...byUnit]
    .map(([unit, members]) => codeLineUnit(doc, unit, members))
    .filter((unit): unit is CodeLineUnit => unit !== null);
  const decorations: Decoration[] = [];
  const drawn = new Set<SuggestionHighlightSpec>();
  for (const unit of units) {
    const { lead, members, base, plan } = unit;
    if (
      units.some(
        (other) =>
          other !== unit &&
          other.base === base &&
          other.plan.from <= plan.to &&
          plan.from <= other.plan.to,
      )
    )
      continue;
    const active = members.some(
      (spec) => activeId === spec.suggestionId || spec.inActiveUnit === true,
    );
    const attrs = suggestionAttrs(lead);
    const lineAttrs: Record<string, string> = plan.added.length
      ? { "data-suggestion-id": lead.suggestionId }
      : attrs;
    const removedClass = classes(
      "suggestion-code-removed suggestion-deleted-text",
      active,
    );
    const blockEnd = base + doc.resolve(base).parent.content.size;
    for (const line of plan.removed) {
      if (line.to > line.from) {
        decorations.push(
          Decoration.inline(base + line.from, base + line.to, {
            nodeName: "span",
            ...lineAttrs,
            class: removedClass,
          }),
        );
        if (line.changed && line.changed.to > line.changed.from)
          decorations.push(
            Decoration.inline(
              base + line.changed.from,
              base + line.changed.to,
              { class: classes("suggestion-code-removed-change", active) },
            ),
          );
      } else if (base + line.from < blockEnd) {
        decorations.push(
          Decoration.inline(base + line.from, base + line.from + 1, {
            nodeName: "span",
            ...lineAttrs,
            class: `${removedClass} suggestion-line-break`,
          }),
        );
      }
    }
    for (const member of members) {
      if (member.suggestionId !== lead.suggestionId && member.to > member.from)
        decorations.push(
          Decoration.inline(member.from, member.to, {
            nodeName: "span",
            "data-suggestion-id": member.suggestionId,
          }),
        );
      drawn.add(member);
    }
    for (const { at, lines } of plan.added) {
      const position = base + at;
      const side = widgetSide(doc, position);
      decorations.push(
        Decoration.widget(
          position,
          codeLinesWidget(lead, active, lines, position),
          {
            key: JSON.stringify([
              lead.suggestionId,
              "code-lines",
              position,
              lines,
              active,
              !!lead.editableBoundary,
              side,
            ]),
            marks: [],
            side,
            ...attrs,
          },
        ),
      );
    }
  }
  return { decorations, drawn };
}

function buildDecorations(
  doc: ProseMirrorNode,
  specs: SuggestionHighlightSpec[],
  activeId: string | null,
  comments?: CommentHighlightState,
): DecorationSet {
  const codeLines = codeLineDecorations(doc, specs, activeId);
  const decorations: Decoration[] = codeLines.decorations;
  const size = doc.content.size;
  const canonicalContent = new Map<string, string>();
  const canonicalizeContent = (content: string) => {
    const canonical = canonicalContent.get(content);
    if (canonical !== undefined) return canonical;
    const normalized = canonicalizeNfm(content);
    canonicalContent.set(content, normalized);
    return normalized;
  };
  const settledContent = specs.some((spec) => spec.settling)
    ? canonicalizeContent(editorDocumentSource(doc))
    : null;

  for (const spec of specs) {
    if (codeLines.drawn.has(spec)) continue;
    if (
      spec.settling &&
      settledContent !== null &&
      ((spec.insertedPresentation !== undefined &&
        settledContent ===
          canonicalizeContent(spec.insertedPresentation.source)) ||
        settledAtOperation(doc, spec) ||
        (spec.settlingReadbackContent !== null &&
          spec.settlingReadbackContent !== undefined &&
          settledContent === canonicalizeContent(spec.settlingReadbackContent)))
    )
      continue;
    const active = activeId === spec.suggestionId || spec.inActiveUnit === true;
    const range = clampRange(spec.from, spec.to, size);
    const attrs = suggestionAttrs(spec);

    if (spec.settling) {
      if (range && range.to > range.from) {
        decorations.push(
          Decoration.inline(range.from, range.to, {
            class: "suggestion-settling-original",
          }),
        );
      }
      if (spec.kind !== "delete") {
        const comment = settlingCommentHighlight(comments, spec);
        const position = clampPosition(range ? range.to : spec.from, size);
        const side = widgetSide(doc, position);
        decorations.push(
          Decoration.widget(position, settlingWidget(spec, comment), {
            key: JSON.stringify([
              spec.suggestionId,
              "settling",
              range?.from ?? spec.from,
              range?.to ?? spec.from,
              spec.insertedText,
              spec.insertedPresentation?.from,
              spec.insertedPresentation?.to,
              comment?.threadId,
              comment?.threadIds.join(" "),
              comment?.className,
              side,
            ]),
            marks: [],
            side,
          }),
        );
      }
      continue;
    }

    if (spec.kind === "delete" || spec.kind === "replace") {
      if (range) {
        decorations.push(
          Decoration.inline(range.from, range.to, {
            ...attrs,
            class: classes("suggestion-delete suggestion-deleted-text", active),
          }),
        );
        if (spec.kind === "delete")
          decorations.push(...deletedBlockDecorations(doc, range, active));
      }
    } else if (spec.kind === "mark" && range) {
      decorations.push(
        Decoration.inline(range.from, range.to, {
          ...attrs,
          class: classes(
            `suggestion-change suggestion-proposed-text${spec.lineBreak ? " suggestion-line-break" : ""}`,
            active,
          ),
        }),
      );
    }

    if (
      spec.kind === "replace" ||
      spec.kind === "insert" ||
      spec.kind === "add_block"
    ) {
      const lines =
        spec.kind === "replace"
          ? null
          : suggestedLines(spec.insertedText, spec.insertedPresentation);
      const lineParts =
        lines && lineDecorations(doc, spec, active, lines, false, attrs);
      const anchor = clampPosition(
        spec.kind === "replace" && range ? range.to : spec.from,
        size,
      );
      if (lineParts) decorations.push(...lineParts);
      else {
        const side = widgetSide(doc, anchor);
        const spaced =
          spec.kind === "replace" &&
          !!range &&
          replacesWholeWords(doc, range, spec.insertedText);
        decorations.push(
          Decoration.widget(
            anchor,
            insertionWidget(spec, active, undefined, anchor, spaced),
            {
              // ProseMirror reuses a widget's element while its key holds, so
              // the key covers everything the element shows and where it sits.
              key: `${spec.suggestionId}:inserted:${anchor}:${JSON.stringify([
                spec.insertedText,
                active,
                !!spec.editableBoundary,
                side,
                spaced,
              ])}`,
              marks: [],
              side,
              ...attrs,
            },
          ),
        );
      }
    }
    const deletedLines =
      spec.deletedText &&
      suggestedLines(spec.deletedText, spec.deletedPresentation);
    const deletedLineParts =
      deletedLines &&
      lineDecorations(doc, spec, active, deletedLines, true, attrs);
    if (deletedLineParts) decorations.push(...deletedLineParts);
    else if (spec.deletedText) {
      const position = clampPosition(spec.from, size);
      const side = widgetSide(doc, position);
      decorations.push(
        Decoration.widget(position, deletionWidget(spec, active), {
          key: JSON.stringify([
            spec.suggestionId,
            "deleted",
            position,
            spec.deletedText,
            active,
            !!spec.editableBoundary,
            side,
          ]),
          marks: [],
          side,
          ...attrs,
        }),
      );
    }
  }

  return DecorationSet.create(doc, decorations);
}

/**
 * Whether a local edit touches words an accepted suggestion is replacing.
 * They stay fixed until the server's change arrives over live sync, so a
 * keystroke can't land in text that's about to be replaced.
 */
export function editsSettlingSuggestion(
  transaction: Transaction,
  specs: readonly SuggestionHighlightSpec[],
): boolean {
  if (
    !transaction.docChanged ||
    isChangeOrigin(transaction) ||
    transaction.getMeta(RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION) ||
    transaction.getMeta("addToHistory") === false
  )
    return false;
  // Each held range as the transaction moves it, and where it began.
  let ranges = specs
    .filter((spec) => spec.settling || spec.frozen)
    .map(({ from, to }) => ({ from, to, was: { from, to } }));
  for (const step of transaction.steps) {
    if (ranges.length === 0) return false;
    const touched: Array<{ from: number; to: number }> = [];
    const { from, to } = step as { from?: unknown; to?: unknown };
    if (typeof from === "number" && typeof to === "number")
      touched.push({ from, to });
    const map = step.getMap();
    map.forEach((oldStart, oldEnd) =>
      touched.push({ from: oldStart, to: oldEnd }),
    );
    // Typing right beside the words leaves them as reviewed. A point has no
    // inside, so typing exactly there waits.
    if (
      touched.some((edit) =>
        ranges.some((range) =>
          range.from === range.to
            ? edit.from <= range.to && edit.to >= range.from
            : edit.from < range.to && edit.to > range.from,
        ),
      )
    )
      return true;
    ranges = ranges.map((range) => ({
      from: map.map(range.from, 1),
      to: map.map(range.to, -1),
      was: range.was,
    }));
  }
  // A letter typed onto either end, or a space taken away there, makes a
  // different word than was reviewed, which the server would turn down. So
  // that waits too. An end that is a space or punctuation has no word to join.
  return ranges.some(
    (range) =>
      range.was.from !== range.was.to &&
      (["before", "after"] as const).some((side) => {
        const was = side === "before" ? range.was.from : range.was.to;
        const is = side === "before" ? range.from : range.to;
        const outside = characterBeside(transaction.doc, is, side);
        return (
          WORD_CHARACTER.test(outside) &&
          WORD_CHARACTER.test(
            characterBeside(
              transaction.doc,
              is,
              side === "before" ? "after" : "before",
            ),
          ) &&
          outside !== characterBeside(transaction.before, was, side)
        );
      }),
  );
}

/** The character beside `position` within its textblock, or "". */
function characterBeside(
  doc: ProseMirrorNode,
  position: number,
  side: "before" | "after",
): string {
  const $position = doc.resolve(position);
  const { parent, parentOffset: offset } = $position;
  if (!parent.isTextblock) return "";
  const characters = Array.from(
    side === "before"
      ? parent.textBetween(Math.max(0, offset - 2), offset, "", "￼")
      : parent.textBetween(
          offset,
          Math.min(parent.content.size, offset + 2),
          "",
          "￼",
        ),
  );
  // Empty at either end of the textblock.
  return (
    side === "before" ? characters.slice(-1) : characters.slice(0, 1)
  ).join("");
}

/**
 * Whether undo and redo wait for a decision to save. Undo comes back through
 * live sync, where an edit can't be refused, and it could rewrite the words
 * an accepted suggestion is replacing.
 */
export function suggestionDecisionHoldsHistory(state: EditorState): boolean {
  return (suggestionHighlightKey.getState(state)?.specs ?? []).some(
    (spec) => spec.settling || spec.frozen,
  );
}

/** Drafts drawn from a keystroke before the Page has redrawn its drafts. */
const PROVISIONAL_DRAFT_PREFIX = "draft-provisional:";
let provisionalDrafts = 0;

export function isProvisionalDraftSpec(spec: SuggestionHighlightSpec): boolean {
  return spec.suggestionId.startsWith(PROVISIONAL_DRAFT_PREFIX);
}

/** Whether an edit is the author's own typing, not a sync, load or undo. */
function isTyping(transaction: Transaction): boolean {
  return !(
    isChangeOrigin(transaction) ||
    transaction.getMeta(RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION) ||
    transaction.getMeta("addToHistory") === false ||
    transaction.getMeta("history$")
  );
}

/** The plain text an edit inside one paragraph removes, or null otherwise. */
function typedRemoval(doc: ProseMirrorNode, step: ReplaceStep): string | null {
  const $from = doc.resolve(step.from);
  if (!$from.parent.isTextblock || !$from.sameParent(doc.resolve(step.to)))
    return null;
  if (step.slice.openStart !== 0 || step.slice.openEnd !== 0) return null;
  const inline: ProseMirrorNode[] = [];
  step.slice.content.forEach((node) => {
    inline.push(node);
  });
  doc.nodesBetween(step.from, step.to, (node) => {
    if (node.isInline) inline.push(node);
  });
  return inline.every((node) => node.isText)
    ? doc.textBetween(step.from, step.to)
    : null;
}

/**
 * While suggesting, the Page redraws the author's drafts a frame or two after
 * each keystroke, and until then the old drafts no longer match the text. So
 * drafts follow the typing: text typed at a draft's edge joins it, text
 * removed beside one joins its struck-out words, and text typed or removed
 * anywhere else shows as a new draft at once instead of blinking out.
 */
function typedDraftSpecs(
  tr: Transaction,
  specs: SuggestionHighlightSpec[],
): SuggestionHighlightSpec[] {
  const step = tr.steps.length === 1 ? tr.steps[0] : null;
  const removed =
    step && isReplaceStep(step) ? typedRemoval(tr.before, step) : null;
  let next = specs;
  let typed: SuggestionHighlightSpec | null = null;
  if (step && isReplaceStep(step) && removed !== null) {
    const drafts = specs.filter((spec) => spec.draft && !spec.settling);
    const inside = drafts.some(
      (spec) => spec.from <= step.from && step.to <= spec.to,
    );
    const before = removed
      ? drafts.find(
          (spec) =>
            spec.from === step.to && (spec.deletedText || spec.editableText),
        )
      : undefined;
    const after = removed
      ? drafts.find(
          (spec) =>
            spec.to === step.from && (spec.deletedText || spec.editableText),
        )
      : undefined;
    const joined = before ?? after;
    if (!inside && joined) {
      next = specs.map((spec) => {
        if (spec !== joined) return spec;
        const { deletedPresentation: _presentation, ...rest } = spec;
        return {
          ...rest,
          deletedText: before
            ? removed + (spec.deletedText ?? "")
            : (spec.deletedText ?? "") + removed,
          editableBoundary: true,
        };
      });
    } else if (
      !inside &&
      (removed || step.slice.size > 0) &&
      !drafts.some((spec) => step.from <= spec.to && step.to >= spec.from)
    ) {
      provisionalDrafts += 1;
      typed = {
        suggestionId: `${PROVISIONAL_DRAFT_PREFIX}${provisionalDrafts}`,
        kind: step.slice.size > 0 ? "mark" : "delete",
        from: step.from,
        to: step.from + step.slice.size,
        ...(removed ? { deletedText: removed } : {}),
        editableBoundary: !!removed,
        editableText: step.slice.size > 0,
        draft: true,
      };
    }
  }
  const mapped = next.map((spec) => {
    if (!spec.draft || spec.settling)
      return {
        ...spec,
        from: tr.mapping.map(spec.from, 1),
        to: tr.mapping.map(spec.to, -1),
      };
    // Typing at either edge of a draft is part of it.
    const from = tr.mapping.map(spec.from, -1);
    const to = tr.mapping.map(spec.to, 1);
    if (spec.kind === "delete" && to > from)
      return { ...spec, from, to, kind: "mark" as const, editableText: true };
    return spec.lineBreak
      ? {
          ...spec,
          from,
          to,
          lineBreak: /^\n+$/.test(tr.doc.textBetween(from, to)),
        }
      : { ...spec, from, to };
  });
  return typed ? [...mapped, typed] : mapped;
}

export function createSuggestionHighlightPlugin(): Plugin<SuggestionHighlightState> {
  // A settling edit's new text carries the comment highlight, so its widgets
  // follow the comment state, which changes without a transaction of ours.
  let settlingDecorations: {
    value: SuggestionHighlightState;
    comments: CommentHighlightState | undefined;
    decorations: DecorationSet;
  } | null = null;
  return new Plugin<SuggestionHighlightState>({
    key: suggestionHighlightKey,
    state: {
      init: () => ({
        specs: [],
        activeId: null,
        drafting: false,
        decorations: DecorationSet.empty,
      }),
      apply(tr, value, _oldState, newState) {
        const meta = tr.getMeta(suggestionHighlightKey) as
          | SuggestionHighlightMeta
          | undefined;
        let specs = value.specs;
        let activeId = value.activeId;
        let drafting = value.drafting;

        if (meta) {
          if (meta.specs !== undefined) specs = meta.specs;
          if (meta.activeId !== undefined) activeId = meta.activeId;
          if (meta.drafting !== undefined) drafting = meta.drafting;
        } else if (tr.docChanged) {
          // Collaboration redraws the whole Page when the editor's plugins
          // change; an identical Page keeps every highlight where it was.
          if (tr.before.eq(tr.doc))
            return {
              ...value,
              decorations: DecorationSet.create(
                tr.doc,
                value.decorations.find(),
              ),
            };
          specs =
            drafting && isTyping(tr)
              ? typedDraftSpecs(tr, specs)
              : specs.flatMap((spec) => {
                  const from = tr.mapping.mapResult(spec.from, 1);
                  const to = tr.mapping.mapResult(spec.to, -1);
                  // Live sync redraws the whole Page for a peer's edit. A
                  // draft it ran through waits for the Page to draw it again,
                  // rather than keep its struck-out words where it collapsed.
                  if (spec.draft && (from.deletedAcross || to.deletedAcross))
                    return [];
                  return [{ ...spec, from: from.pos, to: to.pos }];
                });
          specs = specs.filter((spec) =>
            spec.kind === "insert" ||
            spec.kind === "add_block" ||
            ((spec.kind === "delete" || spec.draft) && !!spec.deletedText)
              ? true
              : spec.to > spec.from,
          );
        } else {
          return value;
        }

        return {
          specs,
          activeId,
          drafting,
          decorations: buildDecorations(newState.doc, specs, activeId),
        };
      },
    },
    filterTransaction: (transaction, state) =>
      !editsSettlingSuggestion(
        transaction,
        suggestionHighlightKey.getState(state)?.specs ?? [],
      ),
    props: {
      decorations(state) {
        const value = suggestionHighlightKey.getState(state);
        if (!value?.specs.some((spec) => spec.settling))
          return value?.decorations ?? null;
        const comments = commentHighlightKey.getState(state);
        if (
          settlingDecorations?.value !== value ||
          settlingDecorations.comments !== comments
        )
          settlingDecorations = {
            value,
            comments,
            decorations: buildDecorations(
              state.doc,
              value.specs,
              value.activeId,
              comments,
            ),
          };
        return settlingDecorations.decorations;
      },
    },
  });
}

export const SuggestionHighlight = Extension.create({
  name: "suggestionHighlight",

  addProseMirrorPlugins() {
    return [createSuggestionHighlightPlugin()];
  },
});

export function setSuggestionHighlights(
  view: EditorView,
  meta: SuggestionHighlightMeta,
  selection?: Selection,
): void {
  const transaction = view.state.tr.setMeta(suggestionHighlightKey, meta);
  if (selection) transaction.setSelection(selection);
  view.dispatch(transaction);
}
