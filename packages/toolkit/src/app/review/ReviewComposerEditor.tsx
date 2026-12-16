import type { CommentMentionCandidate } from "@agent-native/core/review/plain-text";
import type { ReviewMention } from "@agent-native/core/review/types";
import type { Editor } from "@tiptap/core";
import Code from "@tiptap/extension-code";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Fragment,
  Slice,
  type Node as ProseMirrorNode,
  type NodeType,
  type Schema,
} from "@tiptap/pm/model";
import { Selection, TextSelection } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";

import { isComposingKey } from "./comment-send-key.js";
import {
  needsMarkdownSource,
  parseReviewComposerText,
  REVIEW_MENTION_NODE_NAME,
  reviewMentionLeafText,
  serializeReviewComposerDoc,
} from "./ReviewComposerText.js";
import {
  ReviewComposerToolbar,
  type ReviewComposerFormatLabels,
} from "./ReviewComposerToolbar.js";
import { ReviewMentionNode } from "./ReviewMentionChip.js";

const SILENT_META = "reviewComposerSilent";
// Leaf nodes are one position wide, so one character per chip keeps string
// offsets and document positions the same.
const CHIP_PLACEHOLDER = "￼";
const MENTION_TRIGGER = /(?:^|[^\p{L}\p{M}\p{N}_])@([^\s@]*)$/u;

export interface ReviewComposerMentionTrigger {
  /** Document position of the `@`. */
  from: number;
  /** Text typed between the `@` and the caret. */
  query: string;
}

export interface ReviewComposerSelection {
  start: number;
  end: number;
  direction: "forward" | "backward" | "none";
}

function readSelection({
  from,
  to,
  anchor,
  head,
}: Selection): ReviewComposerSelection {
  return {
    start: from,
    end: to,
    direction:
      anchor === head ? "none" : anchor > head ? "backward" : "forward",
  };
}

function mentionNodeType(schema: Schema) {
  const types: Record<string, NodeType | undefined> = schema.nodes;
  const type = types[REVIEW_MENTION_NODE_NAME];
  if (!type) throw new Error("Composer schema has no mention node");
  return type;
}

export interface ReviewComposerEditorHandle {
  replaceMention: (id: string, mention: ReviewMention | null) => boolean;
  getMentionChips: () => ReviewMention[];
  getSelection: () => ReviewComposerSelection | null;
  setSelection: (selection: ReviewComposerSelection) => boolean;
  focus: (position?: "end" | "keep") => boolean;
  /** Inserts at the caret, spacing it off a preceding word. */
  insertText: (text: string) => void;
  /** Replaces the selection with `text` exactly as given. */
  typeText: (text: string) => void;
  /** Swaps `[from, caret]` for a mention chip and returns the new body. */
  insertMention: (
    mention: ReviewMention | null,
    from: number,
    options?: { replaceId?: string; trailingSpace?: boolean },
  ) => string | null;
  getMentionTrigger: () => ReviewComposerMentionTrigger | null;
  /** Everything before the caret as the body string, chips as `@label`. */
  getTextBeforeCaret: () => string;
  followsMention: () => boolean;
  /** Starts a new line, list item or code line, as Enter does in a document. */
  splitBlock: () => void;
  /** Whether the caret is in a list or code block, where Enter goes on with it. */
  enterContinuesBlock: () => boolean;
  /** Whether the caret is in code, where `@` is only a character. */
  isInCode: () => boolean;
}

/**
 * What the editor tells assistive technology about the mention list it drives.
 * DOM focus stays in the editor, so the highlighted option is named through
 * `activeDescendant` rather than by moving focus. The editor is a
 * `role="textbox"`, which does not allow `aria-expanded` or `aria-haspopup`;
 * whether the list is open shows only through `controls`.
 */
export interface ReviewComposerEditorCombobox {
  /** The listbox id, while it is open. */
  controls?: string | undefined;
  /** The highlighted option id, while the list is open. */
  activeDescendant?: string | undefined;
}

const COMBOBOX_ATTRIBUTES = [
  "aria-autocomplete",
  "aria-controls",
  "aria-activedescendant",
] as const;

export interface ReviewComposerEditorProps {
  trackChips?: boolean;
  resolvePastedMention?:
    | ((id: string) => ReviewMention | undefined)
    | undefined;
  preserveMarkdown?: boolean;
  initialCaret?: "start" | "end" | undefined;
  value: string;
  mentions: readonly CommentMentionCandidate[];
  placeholder?: string;
  disabled?: boolean;
  attributes?: Record<string, string>;
  /** Omit when the field has no list; the editor is then a plain textbox. */
  combobox?: ReviewComposerEditorCombobox | undefined;
  className?: string;
  formatLabels?: Partial<ReviewComposerFormatLabels> | undefined;
  /** User edits only; programmatic changes to `value` never call this. */
  onTextChange: (text: string) => void;
  onCaretChange?: () => void;
  onSelectionChange?:
    | ((selection: ReviewComposerSelection) => void)
    | undefined;
  /** Return true to stop the editor handling the key. */
  onKeyDown?: (event: KeyboardEvent) => boolean;
  /**
   * Image files pasted or dropped into the editor. Return true to take them,
   * so the editor doesn't paste or drop them itself.
   */
  onImageFiles?: ((files: File[]) => boolean) | undefined;
  onReady?: () => void;
}

export const ReviewComposerEditor = forwardRef(function ReviewComposerEditor(
  {
    trackChips = false,
    resolvePastedMention,
    preserveMarkdown = false,
    initialCaret,
    value,
    mentions,
    placeholder,
    disabled = false,
    attributes,
    combobox,
    className,
    formatLabels,
    onTextChange,
    onCaretChange,
    onSelectionChange,
    onKeyDown,
    onImageFiles,
    onReady,
  }: ReviewComposerEditorProps,
  ref: Ref<ReviewComposerEditorHandle>,
) {
  const latest = useRef({
    placeholder,
    mentions,
    resolvePastedMention,
    onTextChange,
    onCaretChange,
    onSelectionChange,
    onKeyDown,
    onImageFiles,
    onReady,
  });
  latest.current = {
    placeholder,
    mentions,
    resolvePastedMention,
    onTextChange,
    onCaretChange,
    onSelectionChange,
    onKeyDown,
    onImageFiles,
    onReady,
  };
  // The body the editor last said it holds, or was last given. A `value` equal
  // to it is the editor's own, so it never resets the editor and its caret.
  const lastValueRef = useRef(value);
  const lastControlledValue = useRef(value);
  // The people the editor last read the body's chips with.
  const mentionsKey = JSON.stringify(
    mentions.map(({ label, email, id, at }) => [
      label,
      email ?? null,
      id ?? null,
      at ?? null,
    ]),
  );
  const lastMentionsKeyRef = useRef(mentionsKey);
  // True while Shift+Enter runs Enter through the editor's own keymaps, so the
  // host's Enter (send) stays out of it.
  const replayingEnterRef = useRef(false);
  // The link field's text while it's open.
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const openLinkField = () => {
    const instance = editorRef.current;
    if (!instance || instance.isDestroyed || !instance.isEditable) return;
    takePageSelection(instance.view);
    const href: unknown = instance.getAttributes("link").href;
    setLinkDraft(typeof href === "string" ? href : "");
  };
  const pressEnter = () => {
    const instance = editorRef.current;
    if (!instance || instance.isDestroyed) return;
    const { view } = instance;
    const enter = new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      bubbles: true,
      cancelable: true,
    });
    replayingEnterRef.current = true;
    try {
      // Run as a real key press, not through `keyboardShortcut`, which keeps
      // only the steps of what Enter does and drops the caret's move, as when
      // a third Enter leaves a code block.
      view.someProp("handleKeyDown", (handle) => handle(view, enter));
    } finally {
      replayingEnterRef.current = false;
    }
  };

  const [source] = useState(
    () => preserveMarkdown && needsMarkdownSource(value, mentions),
  );
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: parseReviewComposerText(value, mentions, source),
    enableInputRules: !source,
    // Copied text keeps its lines, the way a paste of it reads them.
    coreExtensionOptions: { clipboardTextSerializer: { blockSeparator: "\n" } },
    // A paste reads Markdown once, below. Paste rules would also bold the
    // asterisks in a page's text, or in text pasted as plain.
    enablePasteRules: false,
    extensions: [
      // What a comment can show: bold, italic, struck, code and links, with
      // lists, quotes and code blocks. Markdown typed as you go formats.
      StarterKit.configure({
        ...(source
          ? ({
              bold: false,
              italic: false,
              strike: false,
              codeBlock: false,
              blockquote: false,
              bulletList: false,
              orderedList: false,
              listItem: false,
              listKeymap: false,
            } as const)
          : {}),
        code: false,
        dropcursor: false,
        gapcursor: false,
        hardBreak: false,
        heading: false,
        horizontalRule: false,
        link: source
          ? false
          : {
              openOnClick: false,
              autolink: true,
              linkOnPaste: true,
              defaultProtocol: "https",
              HTMLAttributes: {
                rel: "noopener noreferrer nofollow",
                target: null,
              },
            },
        trailingNode: false,
        underline: false,
      }),
      // In a comment, code can be bold or a link, as **`x`** and [`x`](url)
      // are; TipTap's code mark takes no other mark.
      ...(source ? [] : [Code.extend({ excludes: "code" })]),
      Placeholder.configure({
        placeholder: () => latest.current.placeholder ?? "",
        emptyEditorClass: "is-editor-empty",
        showOnlyCurrent: false,
        showOnlyWhenEditable: false,
      }),
      ReviewMentionNode,
    ],
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        // Cmd/Ctrl+K links here; the app's command menu leaves it alone.
        "data-command-menu-shortcut": "own",
        ...attributes,
        ...(className ? { class: className } : {}),
      },
      handleKeyDown: (view, event) => {
        if (replayingEnterRef.current) return false;
        if (latest.current.onKeyDown?.(event)) return true;
        if (isComposingKey(event)) return false;
        if (
          event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          (event.key === "Home" || event.key === "End")
        ) {
          event.preventDefault();
          const { state } = view;
          const edge =
            event.key === "Home"
              ? Selection.atStart(state.doc)
              : Selection.atEnd(state.doc);
          const selection = event.shiftKey
            ? TextSelection.between(state.selection.$anchor, edge.$head)
            : edge;
          view.dispatch(state.tr.setSelection(selection).scrollIntoView());
          return true;
        }
        if (event.key === "Enter" && event.shiftKey) {
          event.preventDefault();
          pressEnter();
          return true;
        }
        if (
          !source &&
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          !event.shiftKey &&
          event.key.toLowerCase() === "k"
        ) {
          // The box's own shortcut, not the page's.
          event.preventDefault();
          event.stopPropagation();
          openLinkField();
          return true;
        }
        return false;
      },
      // A copied image comes alone, or with HTML naming it. A spreadsheet's
      // cells come as text with a picture of them, and paste as the text.
      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        if (!data || data.getData("text/plain")) return false;
        const files = imageFiles(data.files);
        if (!files.length || !latest.current.onImageFiles?.(files))
          return false;
        event.preventDefault();
        return true;
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (moved) return false;
        const files = imageFiles(event.dataTransfer?.files);
        if (!files.length || !latest.current.onImageFiles?.(files))
          return false;
        event.preventDefault();
        return true;
      },
      // Pasted text reads as the Markdown it shows as; Shift pastes it as
      // plain lines. Rich text from a page comes as HTML and skips this.
      transformPasted: (slice, view) =>
        trackChips
          ? resolvePastedChips(
              slice,
              view.state.schema,
              latest.current.mentions,
              latest.current.resolvePastedMention,
            )
          : slice,
      clipboardTextParser: (text, _context, plain, view) => {
        const doc =
          plain || source
            ? plainLinesDoc(text)
            : parseReviewComposerText(text, latest.current.mentions);
        return Slice.maxOpen(view.state.schema.nodeFromJSON(doc).content);
      },
    },
    onCreate: ({ editor: instance }) => {
      if (
        initialCaret === "end" &&
        !instance.isFocused &&
        instance.state.selection.eq(Selection.atStart(instance.state.doc))
      ) {
        instance.view.dispatch(
          instance.state.tr
            .setSelection(Selection.atEnd(instance.state.doc))
            .setMeta(SILENT_META, "initialCaret"),
        );
      }
      latest.current.onReady?.();
    },
    onUpdate: ({ editor: instance, transaction }) => {
      if (transaction.getMeta(SILENT_META)) return;
      const text = serializeReviewComposerDoc(instance.state.doc, source);
      lastValueRef.current = text;
      latest.current.onTextChange(text);
      latest.current.onCaretChange?.();
    },
    onSelectionUpdate: ({ editor: instance, transaction }) => {
      latest.current.onCaretChange?.();
      if (transaction.getMeta(SILENT_META) === "initialCaret") return;
      latest.current.onSelectionChange?.(
        readSelection(instance.state.selection),
      );
    },
  });
  const editorRef = useRef(editor);
  editorRef.current = editor;

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const mentionsChanged = mentionsKey !== lastMentionsKeyRef.current;
    lastMentionsKeyRef.current = mentionsKey;
    const bodyChanged = lastControlledValue.current !== value;
    lastControlledValue.current = value;
    if (value === lastValueRef.current) {
      if (mentionsChanged && !(trackChips && bodyChanged))
        showMentionChips(editor, value, mentions, source);
      return;
    }
    lastValueRef.current = value;
    if (serializeReviewComposerDoc(editor.state.doc, source) === value) return;
    editor
      .chain()
      .setContent(parseReviewComposerText(value, mentions, source), {
        emitUpdate: false,
      })
      .command(({ tr }) => {
        tr.setSelection(Selection.atEnd(tr.doc));
        return true;
      })
      .run();
  }, [editor, value, mentions, mentionsKey, trackChips, source]);

  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(!disabled, false);
    // A box that can't change closes its link field.
    if (disabled) setLinkDraft(null);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom;
    for (const [name, attribute] of Object.entries(attributes ?? {})) {
      dom.setAttribute(name, attribute);
    }
  }, [editor, attributes]);

  const comboboxEnabled = combobox !== undefined;
  const comboboxControls = combobox?.controls;
  const comboboxActiveDescendant = combobox?.activeDescendant;
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom;
    const next: Record<string, string | undefined> = comboboxEnabled
      ? {
          "aria-autocomplete": "list",
          "aria-controls": comboboxControls,
          "aria-activedescendant": comboboxActiveDescendant,
        }
      : {};
    // Set on the live node rather than through `editorProps`, which would
    // need a ProseMirror transaction to refresh and can only add attributes.
    for (const name of COMBOBOX_ATTRIBUTES) {
      const attribute = next[name];
      if (attribute === undefined) dom.removeAttribute(name);
      else dom.setAttribute(name, attribute);
    }
  }, [editor, comboboxEnabled, comboboxControls, comboboxActiveDescendant]);

  useImperativeHandle(
    ref,
    () => ({
      replaceMention: (id, mention) => {
        const instance = editorRef.current;
        if (!id || !instance || instance.isDestroyed || !instance.isEditable)
          return false;
        const { state, view } = instance;
        const type = mentionNodeType(state.schema);
        const positions: number[] = [];
        state.doc.descendants((node, pos) => {
          if (node.type === type && node.attrs.id === id) positions.push(pos);
        });
        const first = positions.at(0);
        const tr = state.tr;
        if (!mention) {
          for (const pos of positions.reverse()) tr.delete(pos, pos + 1);
        } else {
          const attrs = {
            label: mention.label,
            email: mention.email ?? null,
            id: mention.id ?? id,
          };
          if (first === undefined) {
            const end = Selection.atEnd(state.doc).$to;
            const chip = type.create(attrs);
            if (end.parent.canReplaceWith(end.index(), end.index(), type)) {
              const space =
                end.parentOffset && !/\s$/u.test(end.nodeBefore?.text ?? "");
              tr.insert(end.pos, space ? [state.schema.text(" "), chip] : chip);
            } else {
              tr.insert(
                state.doc.content.size,
                state.schema.node("paragraph", null, chip),
              );
            }
          } else {
            for (const pos of positions.slice(1).reverse())
              tr.delete(pos, pos + 1);
            const original = state.doc.nodeAt(first);
            if (
              original &&
              !original.eq(type.create(attrs, null, original.marks))
            ) {
              tr.setNodeMarkup(first, type, attrs, original.marks);
            }
          }
        }
        if (tr.docChanged) view.dispatch(tr);
        return true;
      },
      getMentionChips: () => {
        const instance = editorRef.current;
        const chips: ReviewMention[] = [];
        if (!instance || instance.isDestroyed) return chips;
        instance.state.doc.descendants((node) => {
          if (node.type.name !== REVIEW_MENTION_NODE_NAME || node.attrs.mailto)
            return;
          const { label, email, id }: Record<string, unknown> = node.attrs;
          if (typeof label !== "string") return;
          chips.push({
            label,
            email: typeof email === "string" ? email : null,
            ...(typeof id === "string" ? { id } : {}),
          });
        });
        return chips;
      },
      getSelection: () => {
        const instance = editorRef.current;
        return instance && !instance.isDestroyed
          ? readSelection(instance.state.selection)
          : null;
      },
      setSelection: ({ start, end, direction }) => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed || !instance.isEditable)
          return false;
        if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
        const { state, view } = instance;
        const resolve = (position: number) =>
          state.doc.resolve(
            Math.max(0, Math.min(position, state.doc.content.size)),
          );
        const anchor = resolve(direction === "backward" ? end : start);
        const head = resolve(direction === "backward" ? start : end);
        view.dispatch(
          state.tr.setSelection(TextSelection.between(anchor, head)),
        );
        view.focus();
        return view.hasFocus();
      },
      focus: (position = "end") => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return false;
        if (position === "end") instance.commands.focus("end");
        else instance.view.focus();
        return instance.view.hasFocus();
      },
      insertText: (text) => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return;
        const { state, view } = instance;
        const before = state.doc.textBetween(
          0,
          state.selection.from,
          "\n",
          reviewMentionLeafText,
        );
        const separator = before && !/\s$/.test(before) ? " " : "";
        view.dispatch(state.tr.insertText(`${separator}${text}`));
        view.focus();
      },
      typeText: (text) => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return;
        const { state, view } = instance;
        view.dispatch(state.tr.insertText(text));
        view.focus();
      },
      insertMention: (mention, from, options) => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return null;
        const { state, view } = instance;
        const type = mentionNodeType(state.schema);
        const tr = state.tr.delete(from, state.selection.to);
        let caret = from;
        if (mention) {
          const attrs = {
            label: mention.label,
            email: mention.email ?? null,
            id: mention.id ?? null,
          };
          const positions: number[] = [];
          if (options?.replaceId) {
            tr.doc.descendants((node, pos) => {
              if (node.type === type && node.attrs.id === options.replaceId)
                positions.push(pos);
            });
          }
          const first = positions.at(0);
          if (first === undefined) {
            tr.insert(from, type.create(attrs));
            caret++;
            if (options?.trailingSpace) tr.insertText(" ", caret++);
          } else {
            for (const pos of positions.slice(1).reverse())
              tr.delete(pos, pos + 1);
            tr.setNodeMarkup(first, type, attrs);
            caret = tr.mapping.map(from);
          }
        }
        tr.setSelection(TextSelection.create(tr.doc, caret));
        tr.setMeta(SILENT_META, true);
        view.dispatch(tr);
        view.focus();
        const text = serializeReviewComposerDoc(tr.doc, source);
        lastValueRef.current = text;
        return text;
      },
      getMentionTrigger: () => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return null;
        const { $from, from } = instance.state.selection;
        const blockText = instance.state.doc.textBetween(
          $from.start(),
          from,
          "\n",
          CHIP_PLACEHOLDER,
        );
        const match = MENTION_TRIGGER.exec(blockText);
        if (!match) return null;
        const query = match.at(1);
        if (query === undefined)
          throw new Error("MENTION_TRIGGER must capture the typed query");
        return { from: from - query.length - 1, query };
      },
      followsMention: () => {
        const instance = editorRef.current;
        return (
          !!instance &&
          !instance.isDestroyed &&
          instance.state.selection.$from.nodeBefore?.type.name ===
            REVIEW_MENTION_NODE_NAME
        );
      },
      getTextBeforeCaret: () => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return "";
        return instance.state.doc.textBetween(
          0,
          instance.state.selection.from,
          "\n",
          reviewMentionLeafText,
        );
      },
      splitBlock: pressEnter,
      enterContinuesBlock: () => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return false;
        return instance.isActive("listItem") || instance.isActive("codeBlock");
      },
      isInCode: () => {
        const instance = editorRef.current;
        if (!instance || instance.isDestroyed) return false;
        return instance.isActive("codeBlock") || instance.isActive("code");
      },
    }),
    [],
  );

  return (
    <>
      <EditorContent editor={editor} />
      {!source && (
        <ReviewComposerToolbar
          editor={editor}
          labels={formatLabels}
          linkDraft={linkDraft}
          onLinkDraftChange={setLinkDraft}
          onOpenLink={openLinkField}
        />
      )}
    </>
  );
});

/**
 * Takes up the page's selection in the editor. The browser tells the editor
 * about a selection made with the keyboard a moment after making it, and the
 * editor stops listening once the link field takes focus, so Cmd/Ctrl+K
 * pressed right after Shift+Arrow would link where the caret had been.
 */
function takePageSelection(view: Editor["view"]) {
  const page = view.dom.ownerDocument.getSelection();
  if (!page?.anchorNode || !page.focusNode) return;
  if (!view.dom.contains(page.anchorNode) || !view.dom.contains(page.focusNode))
    return;
  let anchor: number;
  let head: number;
  try {
    anchor = view.posAtDOM(page.anchorNode, page.anchorOffset);
    head = view.posAtDOM(page.focusNode, page.focusOffset);
  } catch {
    // A point the editor can't place in its document.
    return;
  }
  const { doc, selection } = view.state;
  if (selection.anchor === anchor && selection.head === head) return;
  view.dispatch(
    view.state.tr.setSelection(
      TextSelection.between(doc.resolve(anchor), doc.resolve(head)),
    ),
  );
}

/**
 * Chips for the people a comment mentions, when the list of them changes
 * after its text, as when it loads later. Only what differs is replaced, so
 * the caret stays where it was, and it's not a step to undo.
 */
function showMentionChips(
  editor: Editor,
  value: string,
  mentions: readonly ReviewMention[],
  source: boolean,
) {
  const { state } = editor;
  const next = state.schema.nodeFromJSON(
    parseReviewComposerText(value, mentions, source),
  );
  const start = state.doc.content.findDiffStart(next.content);
  const end = state.doc.content.findDiffEnd(next.content);
  if (start === null || end === null) return;
  // Where the change repeats the text beside it, the two ends can cross.
  const overlap = Math.max(0, start - Math.min(end.a, end.b));
  editor.view.dispatch(
    state.tr
      .replace(start, end.a + overlap, next.slice(start, end.b + overlap))
      .setMeta(SILENT_META, true)
      .setMeta("addToHistory", false),
  );
}

/** Text as its lines, each kept as typed. */
function plainLinesDoc(text: string) {
  return {
    type: "doc",
    content: text
      .split(/\r\n?|\n/)
      .map((line) =>
        line
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
  };
}

function resolvePastedChips(
  slice: Slice,
  schema: Schema,
  mentions: readonly ReviewMention[],
  resolveMention: ((id: string) => ReviewMention | undefined) | undefined,
) {
  const known = new Map(mentions.map((mention) => [mention.id, mention]));
  const resolve = (fragment: Fragment): Fragment => {
    const nodes: ProseMirrorNode[] = [];
    fragment.forEach((node) => {
      const id: unknown = node.attrs.id;
      if (
        node.type.name === REVIEW_MENTION_NODE_NAME &&
        typeof id === "string" &&
        id
      ) {
        const mention = resolveMention ? resolveMention(id) : known.get(id);
        nodes.push(
          mention && mention.id === id && mention.label === node.attrs.label
            ? node.type.create(
                { id, label: mention.label, email: mention.email ?? null },
                null,
                node.marks,
              )
            : schema.text(reviewMentionLeafText(node), node.marks),
        );
      } else {
        nodes.push(node.isLeaf ? node : node.copy(resolve(node.content)));
      }
    });
    return Fragment.fromArray(nodes);
  };
  return new Slice(resolve(slice.content), slice.openStart, slice.openEnd);
}

function imageFiles(files: FileList | null | undefined): File[] {
  return Array.from(files ?? []).filter((file) =>
    file.type.startsWith("image/"),
  );
}
