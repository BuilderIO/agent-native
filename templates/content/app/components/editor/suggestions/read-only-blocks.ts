import { RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION } from "@agent-native/toolkit/editor";
import { BLOCK_IDENTITY_ATTR } from "@shared/block-identity-ids";
import { Extension } from "@tiptap/core";
import type {
  Fragment,
  Node as ProseMirrorNode,
  Slice,
} from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Selection,
  type Transaction,
} from "@tiptap/pm/state";
import { AttrStep } from "@tiptap/pm/transform";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

import {
  isOpenSuggestionFrame,
  suggestionFrameShape,
  suggestionNodeRole,
} from "./model";

type NodeRange = { from: number; to: number };

const role = (node: ProseMirrorNode) => suggestionNodeRole(node.type.name);
const isFrozen = (node: ProseMirrorNode) => role(node) === "frozen";
const isFrame = (node: ProseMirrorNode) => role(node) === "frame";
const isOpenFrame = (node: ProseMirrorNode) =>
  isOpenSuggestionFrame(node.type.name);

// The start of the innermost ancestor that matches, or -1 for the page.
function enclosingStart(
  doc: ProseMirrorNode,
  pos: number,
  matches: (node: ProseMirrorNode) => boolean,
): number {
  const $pos = doc.resolve(pos);
  for (let depth = $pos.depth; depth > 0; depth--) {
    if (matches($pos.node(depth))) return $pos.before(depth);
  }
  return -1;
}

export function frozenSuggestionRanges(doc: ProseMirrorNode): NodeRange[] {
  const ranges: NodeRange[] = [];
  doc.descendants((node, pos) => {
    if (!isFrozen(node)) return true;
    ranges.push({ from: pos, to: pos + node.nodeSize });
    return false;
  });
  return ranges;
}

// Mark and attribute steps have empty step maps, so read the range each step
// touches from its own fields rather than from its map.
function stepRange(
  step: Transaction["steps"][number],
  doc: ProseMirrorNode,
): NodeRange | null {
  const { from, to, pos } = step as unknown as {
    from?: number;
    to?: number;
    pos?: number;
  };
  if (typeof from === "number" && typeof to === "number") return { from, to };
  if (typeof pos === "number") {
    return { from: pos, to: pos + (doc.nodeAt(pos)?.nodeSize ?? 0) };
  }
  return null;
}

function findsNode(
  content: Fragment,
  from: number,
  to: number,
  matches: (node: ProseMirrorNode, pos: number) => boolean,
): boolean {
  let found = false;
  content.nodesBetween(from, to, (node, pos) => {
    if (found) return false;
    found = matches(node, pos);
    return !found && !isFrozen(node);
  });
  return found;
}

// The editor writes a block's id from the page's block table onto its node,
// images and audio included, so a comment on the block finds it. That changes
// no content and is never a suggestion, so it passes while suggesting.
function setsOnlyBlockIdentityIds(transaction: Transaction): boolean {
  return (
    transaction.steps.length > 0 &&
    transaction.steps.every(
      (step) => step instanceof AttrStep && step.attr === BLOCK_IDENTITY_ATTR,
    )
  );
}

const frames = new WeakMap<ProseMirrorNode, string>();

function frameSignature(doc: ProseMirrorNode): string {
  let signature = frames.get(doc);
  if (signature !== undefined) return signature;
  const parts: string[] = [];
  doc.descendants((node) => {
    if (isFrame(node)) {
      const children: string[] = [];
      node.forEach((child) => children.push(child.type.name));
      parts.push(suggestionFrameShape(node.type.name, node.attrs, children));
    }
    return !isFrozen(node);
  });
  signature = parts.join("\n");
  frames.set(doc, signature);
  return signature;
}

// Loading a draft or the canonical body replaces the whole document outside
// undo history. Select-all followed by typing also replaces the whole
// document, so the history flag is what tells a load from an edit. Steps after
// a load edit the loaded body, so they are checked against it. Moving or
// deleting a whole frame is refused even when every frame keeps its shape.
// Text can't cross a frame's edge either, whether one step joins across it
// (Backspace after a callout) or two steps move a block over it (Shift-Tab
// out of a toggle, a drag): the saved suggestion would replace the frame's
// closing tag, which the server refuses.
export function editsUnsupportedSuggestionNode(
  transaction: Transaction,
): boolean {
  if (transaction.getMeta(RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION)) return false;
  if (setsOnlyBlockIdentityIds(transaction)) return false;
  const loadsBody = transaction.getMeta("addToHistory") === false;
  let base = transaction.before;
  let reachesFrame = false;
  let container: number | undefined;
  for (const [index, step] of transaction.steps.entries()) {
    const doc = transaction.docs[index]!;
    const range = stepRange(step, doc);
    if (!range) return true;
    if (loadsBody && range.from === 0 && range.to === doc.content.size) {
      base = transaction.docs[index + 1] ?? transaction.doc;
      reachesFrame = false;
      container = undefined;
      continue;
    }
    const { slice, gapFrom, gapTo } = step as {
      slice?: Slice;
      gapFrom?: number;
      gapTo?: number;
    };
    const inserted = slice?.content;
    const coversFrame = (node: ProseMirrorNode, pos: number) =>
      isFrame(node) && pos >= range.from && pos + node.nodeSize <= range.to;
    if (
      (inserted && findsNode(inserted, 0, inserted.size, isFrozen)) ||
      findsNode(doc.content, range.from, range.to, isFrozen) ||
      findsNode(doc.content, range.from, range.to, coversFrame)
    ) {
      return true;
    }
    if (slice) {
      const frame = enclosingStart(doc, range.from, isFrame);
      if (
        [range.to, gapFrom, gapTo].some(
          (pos) =>
            pos !== undefined && enclosingStart(doc, pos, isFrame) !== frame,
        )
      ) {
        return true;
      }
      const start = enclosingStart(doc, range.from, isOpenFrame);
      const mapped =
        start < 0 ? -1 : transaction.mapping.slice(index).map(start);
      if (container !== undefined && container !== mapped) return true;
      container = mapped;
    }
    reachesFrame ||=
      (inserted !== undefined &&
        findsNode(inserted, 0, inserted.size, isFrame)) ||
      findsNode(doc.content, range.from, range.to, isFrame);
  }
  return (
    reachesFrame && frameSignature(base) !== frameSignature(transaction.doc)
  );
}

const readOnlyBlocksKey = new PluginKey("suggestingReadOnlyBlocks");

export function isSuggestingEdits(state: EditorState): boolean {
  return readOnlyBlocksKey.get(state)?.spec.isSuggesting?.() === true;
}

export const SUGGESTING_REFUSAL_PROBE = "suggestingRefusalProbe";

const INPUT_EVENTS = [
  "keydown",
  "beforeinput",
  "input",
  "compositionend",
  "paste",
  "drop",
  "cut",
];

const INPUT_WINDOW_MS = 250;

const SUGGESTING_READ_ONLY_ATTRIBUTE = "data-suggesting-read-only";

const EDITING_KEYS = new Set(["Backspace", "Delete", "Enter"]);

export function suggestingReadOnlyBlocksPlugin(
  isSuggesting: () => boolean,
  onRefused?: () => void,
) {
  let cached: { doc: ProseMirrorNode; decorations: DecorationSet } | null =
    null;
  let input: { view: EditorView; at: number } | null = null;
  let pointed: { view: EditorView; selection: Selection } | null = null;
  const inputJustNow = (view: EditorView) =>
    input?.view === view && performance.now() - input.at < INPUT_WINDOW_MS;
  const refusesPointedInput = (view: EditorView) => {
    if (
      !isSuggesting() ||
      pointed?.view !== view ||
      !view.state.selection.eq(pointed.selection)
    )
      return false;
    onRefused?.();
    return true;
  };
  const refusesPointedEvent = (view: EditorView, event: Event) => {
    if (!refusesPointedInput(view)) return false;
    event.preventDefault();
    return true;
  };
  return new Plugin({
    key: readOnlyBlocksKey,
    isSuggesting,
    view(editorView) {
      const page = editorView.dom.ownerDocument;
      const noteInput = (event: Event) => {
        if (
          event.target instanceof Node &&
          editorView.dom.contains(event.target)
        )
          input = { view: editorView, at: performance.now() };
      };
      const notePointer = (event: Event) => {
        const part =
          event.target instanceof Element
            ? event.target.closest(`[${SUGGESTING_READ_ONLY_ATTRIBUTE}]`)
            : null;
        pointed =
          isSuggesting() && part && editorView.dom.contains(part)
            ? { view: editorView, selection: editorView.state.selection }
            : null;
      };
      const forgetPointer = () => {
        if (pointed?.view === editorView) pointed = null;
      };
      for (const type of INPUT_EVENTS)
        page.addEventListener(type, noteInput, true);
      editorView.dom.addEventListener("mousedown", notePointer, true);
      editorView.dom.addEventListener("focusout", forgetPointer);
      return {
        update(view, previous) {
          if (pointed?.view !== view) return;
          if (view.state.doc !== previous.doc && !inputJustNow(view))
            pointed = { view, selection: view.state.selection };
          else if (!view.state.selection.eq(pointed.selection)) pointed = null;
        },
        destroy() {
          for (const type of INPUT_EVENTS)
            page.removeEventListener(type, noteInput, true);
          editorView.dom.removeEventListener("mousedown", notePointer, true);
          editorView.dom.removeEventListener("focusout", forgetPointer);
          forgetPointer();
        },
      };
    },
    filterTransaction: (transaction, state) => {
      if (
        !isSuggesting() ||
        !transaction.docChanged ||
        !editsUnsupportedSuggestionNode(transaction)
      )
        return true;
      if (
        !transaction.getMeta(SUGGESTING_REFUSAL_PROBE) &&
        input?.view.state === state &&
        performance.now() - input.at < INPUT_WINDOW_MS
      )
        onRefused?.();
      return false;
    },
    props: {
      handleDOMEvents: {
        keydown: (view, event) =>
          EDITING_KEYS.has(event.key) && refusesPointedEvent(view, event),
        beforeinput: refusesPointedEvent,
        paste: refusesPointedEvent,
        cut: refusesPointedEvent,
      },
      handleKeyPress: (view) => refusesPointedInput(view),
      decorations(state) {
        if (!isSuggesting()) return null;
        if (cached?.doc !== state.doc) {
          cached = {
            doc: state.doc,
            decorations: DecorationSet.create(
              state.doc,
              frozenSuggestionRanges(state.doc).map(({ from, to }) =>
                Decoration.node(from, to, {
                  contenteditable: "false",
                  [SUGGESTING_READ_ONLY_ATTRIBUTE]: "true",
                }),
              ),
            ),
          };
        }
        return cached.decorations;
      },
    },
  });
}

export const SuggestingReadOnlyBlocks = Extension.create<{
  isSuggesting: () => boolean;
  onRefused?: () => void;
}>({
  name: "suggestingReadOnlyBlocks",

  addOptions() {
    return { isSuggesting: () => false };
  },

  addProseMirrorPlugins() {
    return [
      suggestingReadOnlyBlocksPlugin(
        this.options.isSuggesting,
        this.options.onRefused,
      ),
    ];
  },
});
