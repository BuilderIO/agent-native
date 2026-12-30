import { useT } from "@agent-native/core/client/i18n";
import {
  isLabStateEnabled,
  useLabStates,
} from "@agent-native/core/client/labs";
import {
  ATTACHMENT_ONLY_MESSAGE,
  isAttachmentOnlyMessage,
} from "@agent-native/core/shared";
import {
  preparePromptComposerAgentHandoff,
  useSendToAgentChat,
} from "@agent-native/toolkit/app/chat";
import type {
  PromptComposerFile,
  PromptComposerSubmitOptions,
  Reference,
} from "@agent-native/toolkit/app/chat/composer/index";
import type {
  ContentDatabaseSummary,
  CreateInlineDatabaseResponse,
} from "@shared/api";
import { INTERACTIVE_HTML_LANGUAGE } from "@shared/interactive-html-language";
import {
  CONTENT_SLASH_ADVANCED_CODE,
  CONTENT_SLASH_DEVELOPER_DOCS,
  CONTENT_SLASH_LAYOUTS,
  CONTENT_SLASH_VISUALS,
} from "@shared/labs";
import {
  LINKED_COLLECTION_BLOCK_TYPE,
  linkedCollectionBlockRaw,
} from "@shared/linked-collection-block";
import { renderMathToHtml } from "@shared/math-rendering";
import { collapseExactRepeatedNfm, docToNfm, type PMNode } from "@shared/nfm";
import { serializeRegistryBlockToMdx } from "@shared/nfm-registry";
import {
  IconCheck,
  IconMathFunction,
  IconSquareRoot2,
} from "@tabler/icons-react";
import type { NodeType } from "@tiptap/pm/model";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { Editor, type JSONContent } from "@tiptap/react";
import { yUndoPluginKey } from "@tiptap/y-tiptap";
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

const PromptComposer = React.lazy(() =>
  import("@agent-native/toolkit/app/chat/composer/index").then((m) => ({
    default: m.PromptComposer,
  })),
);

import { contentBlockRegistry } from "@/blocks/contentBlockRegistry";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  contentDatabaseCreationRequest,
  useCreateContentDatabase,
  useCreateInlineContentDatabase,
} from "@/hooks/use-content-database";
import { useCreatePage } from "@/hooks/use-create-page";
import { useRollbackCreatedSlashDocument } from "@/hooks/use-documents";
import { cn } from "@/lib/utils";
import { localContentComponents } from "@/local-components";

import {
  carriedAttrs,
  selectedListItem,
  turnSelectedListItemInto,
  type TurnIntoTarget,
} from "./block-actions";
import { TOGGLE_TITLE_NODE } from "./extensions/NotionExtensions";
import { useFormCanvas } from "./form-canvas/form-canvas-context";
import { formQuestionKindLabel } from "./form-canvas/form-kind-labels";
import {
  buildFormSlashItems,
  formPageAskedPropertyIds,
} from "./form-canvas/form-slash-items";
import { createImagePickerId } from "./image-upload";
import { LinkedCollectionPicker } from "./LinkedCollectionPicker";
import { buildLocalComponentSlashItems } from "./localComponentSlashItems";
import { MathRenderer } from "./MathRenderer";
import {
  menuLabelClass,
  menuRowClass,
  menuRowHighlightClass,
  menuSeparatorClass,
  menuShortcutClass,
  menuSurfaceClass,
} from "./menu-classes";
import { buildRegistrySlashItems } from "./registrySlashItems";

interface SlashCommandMenuProps {
  editor: Editor;
  documentId?: string;
  contentSpaceId?: string;
  suggesting?: boolean;
  directoryWidgetEditing?: boolean;
  onDraftCommitted?: () => boolean | void | Promise<boolean | void>;
  onDraftPersisted?: (markdown: string) => boolean | Promise<boolean>;
  notionPageId?: string | null;
  /** The page saves no body; its body is the live copy. */
  bodyIsLiveCopy?: boolean;
  onAddCheck?: (pos: number) => void;
}

interface EditorMenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  maxHeight?: number;
}

const SLASH_MENU_PREFERRED_HEIGHT = 360;
const SLASH_MENU_GAP = 4;
const SLASH_MENU_VIEWPORT_MARGIN = 16;

export function getSlashMenuVerticalPosition(
  anchor: { top: number; bottom: number },
  container: { top: number; bottom: number },
  viewportHeight: number,
): Pick<EditorMenuPosition, "top" | "bottom" | "maxHeight"> {
  const spaceBelow = viewportHeight - anchor.bottom;
  const spaceAbove = anchor.top;
  const opensAbove =
    spaceBelow < SLASH_MENU_PREFERRED_HEIGHT && spaceAbove > spaceBelow;
  const maxHeight = Math.max(
    0,
    Math.min(
      SLASH_MENU_PREFERRED_HEIGHT,
      (opensAbove ? spaceAbove : spaceBelow) -
        SLASH_MENU_GAP -
        SLASH_MENU_VIEWPORT_MARGIN,
    ),
  );
  if (opensAbove) {
    return {
      bottom: container.bottom - anchor.top + SLASH_MENU_GAP,
      maxHeight,
    };
  }
  return {
    top: anchor.bottom - container.top + SLASH_MENU_GAP,
    maxHeight,
  };
}

export function getSlashMenuPosition(editor: Editor): EditorMenuPosition {
  const wrapper = editor.view.dom.closest(".visual-editor-wrapper");
  const containerRect = (
    wrapper instanceof HTMLElement ? wrapper : editor.view.dom
  ).getBoundingClientRect();

  try {
    const coords = editor.view.coordsAtPos(editor.state.selection.from);
    return {
      ...getSlashMenuVerticalPosition(
        coords,
        containerRect,
        window.innerHeight,
      ),
      left: coords.left - containerRect.left,
    };
  } catch {
    try {
      const domAtSelection = editor.view.domAtPos(editor.state.selection.from);
      const element =
        domAtSelection.node instanceof Element
          ? domAtSelection.node
          : domAtSelection.node.parentElement;
      const rect = element?.getBoundingClientRect();
      if (rect) {
        return {
          ...getSlashMenuVerticalPosition(
            rect,
            containerRect,
            window.innerHeight,
          ),
          left: rect.left - containerRect.left,
        };
      }
    } catch {
      // The editor origin below is a safe, visible final fallback.
    }
    return { top: 4, left: 0 };
  }
}

interface EquationDraft {
  displayMode: boolean;
  insertionRange: { from: number; to: number };
  slashRange: { from: number; to: number };
  position: EditorMenuPosition;
}

export interface CommandItem {
  title: string;
  description: string;
  searchText?: string;
  shortcut?: string;
  suggestionSafe?: boolean;
  directoryWidgetSafe?: boolean;
  preserveSlashRange?: boolean;
  action: (
    editor: Editor,
    context: { slashRange: { from: number; to: number } | null },
  ) => void | boolean | Promise<void>;
}

export function excludeCommandsWithDuplicateTitles<T extends { title: string }>(
  primaryCommands: readonly T[],
  candidateCommands: readonly T[],
): T[] {
  const primaryTitles = new Set(
    primaryCommands.map((command) => command.title.trim().toLocaleLowerCase()),
  );
  return candidateCommands.filter(
    (command) => !primaryTitles.has(command.title.trim().toLocaleLowerCase()),
  );
}

export function slashCommandStartIndex(
  commands: readonly { title: string }[],
  query: string,
): number {
  const normalizedQuery = query.toLowerCase();
  return Math.max(
    0,
    commands.findIndex((command) =>
      command.title.toLowerCase().includes(normalizedQuery),
    ),
  );
}

export function slashCommandsForMode<T extends { suggestionSafe?: boolean }>(
  commands: readonly T[],
  suggesting: boolean,
): T[] {
  return suggesting
    ? commands.filter((command) => command.suggestionSafe === true)
    : [...commands];
}

export function slashCommandsForDirectoryWidget<
  T extends { directoryWidgetSafe?: boolean },
>(commands: readonly T[], directoryWidgetEditing: boolean): T[] {
  return directoryWidgetEditing
    ? commands.filter((command) => command.directoryWidgetSafe === true)
    : [...commands];
}

export function slashCommandAllowedInMode(
  command: Pick<CommandItem, "suggestionSafe">,
  suggesting: boolean,
): boolean {
  return !suggesting || command.suggestionSafe === true;
}

export function runGeneratePromptIfAllowed(
  suggesting: boolean,
  submit: () => void,
): boolean {
  if (suggesting) return false;
  submit();
  return true;
}

export type MediaPlaceholderType = "image" | "video" | "audio";

export function insertMediaPlaceholder(
  editor: Editor,
  type: MediaPlaceholderType,
) {
  const attrs =
    type === "image"
      ? { src: null, alt: "", uploadId: createImagePickerId() }
      : type === "video"
        ? { src: null, sourcePanelOpen: true }
        : { src: null };
  return editor.chain().focus().insertContent({ type, attrs }).run();
}

// The menu's commands turn the block it opens in into another, or put blocks
// there. A Toggle's title is its own line, not a block to turn into another.
function canOpenSlashMenu(editor: Editor) {
  return editor.state.selection.$from.parent.isTextblock;
}

function getActiveSlashCommandRange(editor: Editor) {
  const { state } = editor;
  if (!state.selection.empty) return null;
  const { from, $from } = state.selection;
  if (!canOpenSlashMenu(editor)) return null;

  const blockStart = $from.start();
  const textBefore = state.doc.textBetween(blockStart, from, "\n");
  const slashQuery = parseSlashCommandQuery(textBefore);
  if (slashQuery === null) return null;

  const slashIndex = textBefore.lastIndexOf("/");
  return {
    from: blockStart + slashIndex,
    to: from,
  };
}

/**
 * Removes the typed slash query and returns a function that takes the
 * removal back out of undo history. Undoing a command returns the block as it
 * was before the slash, so the query must not come back as a separate step.
 * When a command changes nothing, the removal has to stay the step undo
 * reverses: Yjs passes over an undo step with nothing left to revert, so
 * undoing the spent typing of the query would revert the edit before it.
 * ProseMirror's own history, used without Yjs, cannot drop a step
 * afterwards, so there the removal stays out of history.
 */
/**
 * A title is its Toggle's own line, so a command run from one makes its block
 * below the Toggle, as in Notion. The query moves down there first, and the
 * command runs as it does on any new line.
 */
function moveSlashQueryBelowToggle(editor: Editor) {
  const { $from } = editor.state.selection;
  if ($from.parent.type.name !== TOGGLE_TITLE_NODE) return;
  const range = getActiveSlashCommandRange(editor);
  const paragraph = editor.schema.nodes.paragraph as NodeType | undefined;
  if (!range || !paragraph) return;
  const after = $from.after(-1);
  const query = editor.state.doc.slice(range.from, range.to).content;
  const tr = editor.state.tr.insert(after, paragraph.create(null, query));
  tr.delete(range.from, range.to);
  // The title lost as much as the new line holds, so its end is where it was.
  tr.setSelection(TextSelection.create(tr.doc, after + 1));
  editor.view.dispatch(tr);
}

function removeSlashQuery(editor: Editor, range: { from: number; to: number }) {
  const undoManager = yUndoPluginKey.getState(editor.state)?.undoManager;
  if (!undoManager) {
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        tr.setMeta("addToHistory", false);
        return true;
      })
      .deleteRange(range)
      .run();
    return () => {};
  }
  undoManager.stopCapturing();
  const depth = undoManager.undoStack.length;
  editor.chain().focus().deleteRange(range).run();
  const removal = undoManager.undoStack.slice(depth);
  undoManager.stopCapturing();
  return () => {
    for (const step of removal) {
      const index = undoManager.undoStack.indexOf(step);
      if (index >= 0) undoManager.undoStack.splice(index, 1);
    }
  };
}

export function waitForEditorUpdateFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * The body to save after an insert, with an exactly repeated body collapsed.
 * A page whose body is its live copy saves no body, so there the collapse
 * edits the document and reaches the server as a collab update. Null when the
 * repeat does not split into two whole copies of the document's blocks.
 */
export function bodyAfterInsert(
  editor: Editor,
  requiredText: string,
  bodyIsLiveCopy: boolean,
): string | null {
  const json = editor.getJSON() as PMNode;
  const body = docToNfm(json);
  const collapsed = collapseExactRepeatedNfm(body, { requiredText });
  if (!bodyIsLiveCopy || collapsed === body) return collapsed;
  const blocks = json.content ?? [];
  const copy = (part: typeof blocks) =>
    docToNfm({ type: "doc", content: part });
  const split = blocks.findIndex(
    (_, index) =>
      index > 0 &&
      copy(blocks.slice(0, index)) === collapsed &&
      copy(blocks.slice(index)) === collapsed,
  );
  if (split < 0) return null;
  const { doc } = editor.state;
  let from = 0;
  for (let index = 0; index < split; index += 1)
    from += doc.child(index).nodeSize;
  editor.view.dispatch(editor.state.tr.delete(from, doc.content.size));
  return collapsed;
}

export interface CommandTemplate extends Omit<
  CommandItem,
  "title" | "description"
> {
  titleKey: string;
  descriptionKey: string;
}

export function turningListItem(
  target: TurnIntoTarget,
  action: CommandTemplate["action"],
  keepsQuery = false,
): CommandTemplate["action"] {
  return (editor, context) => {
    if (selectedListItem(editor.state.selection)) {
      const tr = editor.state.tr;
      if (keepsQuery && context.slashRange) {
        tr.delete(context.slashRange.from, context.slashRange.to);
      }
      if (turnSelectedListItemInto(tr, target)) {
        editor.view.dispatch(tr.scrollIntoView());
        editor.commands.focus();
        return true;
      }
    }
    return action(editor, context);
  };
}

const HEADING_TARGETS: Partial<Record<number, TurnIntoTarget>> = {
  1: "heading1",
  2: "heading2",
  3: "heading3",
};

export const CONTENT_HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

const headingCommandMetadata = [
  {
    level: 1,
    titleKey: "editor.heading1",
    descriptionKey: "editor.slash.heading1Description",
    shortcut: "#",
  },
  {
    level: 2,
    titleKey: "editor.heading2",
    descriptionKey: "editor.slash.heading2Description",
    shortcut: "##",
  },
  {
    level: 3,
    titleKey: "editor.heading3",
    descriptionKey: "editor.slash.heading3Description",
    shortcut: "###",
  },
  {
    level: 4,
    titleKey: "editor.heading4",
    descriptionKey: "editor.slash.heading4Description",
    shortcut: "####",
  },
  {
    level: 5,
    titleKey: "editor.heading5",
    descriptionKey: "editor.slash.heading5Description",
    shortcut: "#####",
  },
  {
    level: 6,
    titleKey: "editor.heading6",
    descriptionKey: "editor.slash.heading6Description",
    shortcut: "######",
  },
] as const satisfies ReadonlyArray<{
  level: (typeof CONTENT_HEADING_LEVELS)[number];
  titleKey: string;
  descriptionKey: string;
  shortcut: string;
}>;

function withListItemTarget(
  target: TurnIntoTarget | undefined,
  action: CommandTemplate["action"],
): CommandTemplate["action"] {
  return target ? turningListItem(target, action) : action;
}

export function buildHeadingCommands(
  behavior: "toggle" | "set",
): CommandTemplate[] {
  return headingCommandMetadata.map((heading) => ({
    ...heading,
    searchText: `h${heading.level}`,
    suggestionSafe: true,
    directoryWidgetSafe: true,
    action: withListItemTarget(HEADING_TARGETS[heading.level], (editor) => {
      const chain = editor.chain().focus();
      return behavior === "toggle"
        ? chain.toggleHeading({ level: heading.level }).run()
        : chain.setHeading({ level: heading.level }).run();
    }),
  }));
}

const toggleHeadingCommandMetadata = [
  {
    titleKey: "editor.slash.toggleHeading1",
    descriptionKey: "editor.slash.toggleHeadingDescription",
    level: 1,
  },
  {
    titleKey: "editor.slash.toggleHeading2",
    descriptionKey: "editor.slash.toggleHeadingDescription",
    level: 2,
  },
  {
    titleKey: "editor.slash.toggleHeading3",
    descriptionKey: "editor.slash.toggleHeadingDescription",
    level: 3,
  },
] as const;

/** A new Toggle is closed, as in Notion, so Enter starts the next one. */
function insertEmptyToggle(
  editor: Editor,
  slashRange: { from: number; to: number } | null,
  headingLevel: number | null,
) {
  const toggle = {
    type: "notionToggle",
    attrs: { open: false, headingLevel },
    content: [{ type: TOGGLE_TITLE_NODE }],
  };
  if (slashRange) {
    editor.chain().focus().insertContentAt(slashRange, toggle).run();
  } else {
    editor.chain().focus().insertContent(toggle).run();
  }
}

function turnBlockIntoToggle(editor: Editor, headingLevel: number | null) {
  const { $from } = editor.state.selection;
  const title = $from.parent.content.toJSON() as JSONContent[] | null;
  const toggle = editor.schema.nodes.notionToggle as NodeType | undefined;
  if (!toggle) return;
  editor
    .chain()
    .focus()
    .deleteRange({ from: $from.start(), to: $from.end() })
    .insertContent({
      type: "notionToggle",
      attrs: carriedAttrs($from.parent, toggle, { open: true, headingLevel }),
      content: [
        title
          ? { type: TOGGLE_TITLE_NODE, content: title }
          : { type: TOGGLE_TITLE_NODE },
      ],
    })
    .run();
}

export function setPlainTextBlock(editor: Editor) {
  const chain = editor.chain().focus();
  if (typeof (chain as any).setParagraph === "function") {
    return (chain as any).setParagraph().run();
  }
  return chain.setNode("paragraph").run();
}

export function parseInlineGeneratePrompt(textBeforeCursor: string) {
  const match = textBeforeCursor.match(/^\/generate\s+([\s\S]+)$/i);
  const prompt = match?.[1]?.trim();
  return prompt || null;
}

export function parseSlashCommandQuery(textBeforeCursor: string) {
  const match = textBeforeCursor.match(
    /^\s*\/([a-zA-Z0-9][a-zA-Z0-9 _-]*|)\s*$/,
  );
  if (!match) return null;
  const rawQuery = match[1] ?? "";
  if (/^generate\s+/i.test(rawQuery)) return null;
  return rawQuery.trim();
}

export function inlineDatabaseBlockContent(
  block: CreateInlineDatabaseResponse["block"],
) {
  return {
    type: "registryBlock",
    attrs: {
      blockType: "inline-database",
      blockId: block.ownerBlockId,
      title: null,
      summary: null,
      __raw: serializeRegistryBlockToMdx("inline-database", {
        id: block.ownerBlockId,
        data: block,
      }),
    },
  };
}

export function linkedCollectionBlockContent(
  collection: Pick<ContentDatabaseSummary, "databaseId" | "documentId">,
  blockId = `${LINKED_COLLECTION_BLOCK_TYPE}-${crypto.randomUUID()}`,
) {
  return {
    type: "registryBlock",
    attrs: {
      blockType: LINKED_COLLECTION_BLOCK_TYPE,
      blockId,
      title: null,
      summary: null,
      __raw: linkedCollectionBlockRaw(blockId, {
        databaseId: collection.databaseId,
        databaseDocumentId: collection.documentId,
      }),
    },
  };
}

export function insertInlineDatabaseBlock(
  editor: Editor,
  block: CreateInlineDatabaseResponse["block"],
  position?: number | { from: number; to: number } | null,
) {
  const content = inlineDatabaseBlockContent(block);
  const chain = editor.chain().focus();
  return position != null
    ? chain.insertContentAt(position, content).run()
    : chain.insertContent(content).run();
}

function removeCreatedPageReference(editor: Editor, pageId: string) {
  let range: { from: number; to: number } | null = null;
  const attrsJson = JSON.stringify({ id: pageId });
  editor.state.doc.descendants((node, pos) => {
    if (
      node.type.name === "notionBlockAtom" &&
      node.attrs.tagName === "page" &&
      node.attrs.attrsJson === attrsJson
    ) {
      range = { from: pos, to: pos + node.nodeSize };
      return false;
    }
  });
  if (range) editor.commands.deleteRange(range);
}

function removeCreatedInlineCollection(editor: Editor, blockId: string) {
  let range: { from: number; to: number } | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (
      node.type.name === "registryBlock" &&
      node.attrs.blockType === "inline-database" &&
      node.attrs.blockId === blockId
    ) {
      range = { from: pos, to: pos + node.nodeSize };
      return false;
    }
  });
  if (range) editor.commands.deleteRange(range);
}

export async function cleanupFailedSlashCreation(
  removeReference: () => void,
  trashResource: () => Promise<unknown>,
): Promise<unknown[]> {
  const errors: unknown[] = [];
  try {
    removeReference();
  } catch (error) {
    errors.push(error);
  }
  try {
    await trashResource();
  } catch (error) {
    errors.push(error);
  }
  return errors;
}

export function equationNodeContent(latex: string, displayMode: boolean) {
  return displayMode
    ? {
        type: "notionBlockAtom",
        attrs: { tagName: "equation", attrsJson: "{}", label: latex },
      }
    : {
        type: "notionInlineAtom",
        attrs: { tagName: "math", attrsJson: "{}", label: latex },
      };
}

export function insertEquation(
  editor: Editor,
  latex: string,
  displayMode: boolean,
  range: { from: number; to: number },
) {
  const content = equationNodeContent(latex, displayMode);
  return editor
    .chain()
    .focus()
    .insertContentAt(
      range,
      displayMode ? [content, { type: "paragraph" }] : content,
    )
    .run();
}

export function getEquationInsertionRange(
  editor: Editor,
  slashRange: { from: number; to: number },
  displayMode: boolean,
) {
  if (!displayMode) return slashRange;
  const resolved = editor.state.doc.resolve(slashRange.from);
  return resolved.parent.isTextblock
    ? { from: resolved.before(), to: resolved.after() }
    : slashRange;
}

export function columnSetContent(count: number) {
  return {
    type: "notionColumns",
    content: Array.from({ length: count }, () => ({
      type: "notionColumn",
      content: [{ type: "paragraph" }],
    })),
  };
}

/** Puts a set of empty columns where the menu opened, caret in the first. */
export function insertColumnSet(
  editor: Pick<Editor, "chain" | "commands" | "state">,
  count: number,
) {
  if (!editor.chain().focus().insertContent(columnSetContent(count)).run())
    return false;
  const { $from } = editor.state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name !== "notionColumns") continue;
    // Inside the set, its first column, and that column's paragraph.
    return editor.commands.setTextSelection($from.before(depth) + 3);
  }
  return true;
}

export function setCodeBlockFromSlashCommand(
  editor: Editor,
  slashRange: { from: number; to: number } | null,
  language?: string,
) {
  const chain = editor.chain().focus();
  if (slashRange) chain.deleteRange(slashRange);
  return chain.setCodeBlock(language ? { language } : undefined).run();
}

const commands: CommandTemplate[] = [
  {
    titleKey: "editor.slash.text",
    descriptionKey: "editor.slash.textDescription",
    suggestionSafe: true,
    action: turningListItem("text", setPlainTextBlock),
  },
  ...buildHeadingCommands("toggle"),
  {
    titleKey: "editor.slash.bulletedList",
    descriptionKey: "editor.slash.bulletedListDescription",
    shortcut: "-",
    suggestionSafe: true,
    action: turningListItem("bulletedList", (editor) =>
      editor.chain().focus().toggleBulletList().run(),
    ),
  },
  {
    titleKey: "editor.slash.numberedList",
    descriptionKey: "editor.slash.numberedListDescription",
    shortcut: "1.",
    suggestionSafe: true,
    action: turningListItem("numberedList", (editor) =>
      editor.chain().focus().toggleOrderedList().run(),
    ),
  },
  {
    titleKey: "editor.slash.todoList",
    descriptionKey: "editor.slash.todoListDescription",
    shortcut: "[]",
    suggestionSafe: true,
    action: turningListItem("todoList", (editor) =>
      editor.chain().focus().toggleTaskList().run(),
    ),
  },
  {
    titleKey: "editor.slash.toggle",
    descriptionKey: "editor.slash.toggleDescription",
    shortcut: ">",
    preserveSlashRange: true,
    action: turningListItem(
      "toggle",
      (editor, { slashRange }) => insertEmptyToggle(editor, slashRange, null),
      true,
    ),
  },
  ...toggleHeadingCommandMetadata.map(
    (heading): CommandTemplate => ({
      ...heading,
      preserveSlashRange: true,
      action: turningListItem(
        `toggleHeading${heading.level}`,
        (editor, { slashRange }) =>
          insertEmptyToggle(editor, slashRange, heading.level),
        true,
      ),
    }),
  ),
  {
    titleKey: "editor.slash.codeBlock",
    descriptionKey: "editor.slash.codeBlockDescription",
    shortcut: "```",
    suggestionSafe: true,
    preserveSlashRange: true,
    action: turningListItem(
      "codeBlock",
      (editor, { slashRange }) =>
        setCodeBlockFromSlashCommand(editor, slashRange),
      true,
    ),
  },
  {
    titleKey: "editor.slash.interactiveHtml",
    descriptionKey: "editor.slash.interactiveHtmlDescription",
    suggestionSafe: true,
    preserveSlashRange: true,
    action: (editor, { slashRange }) =>
      setCodeBlockFromSlashCommand(
        editor,
        slashRange,
        INTERACTIVE_HTML_LANGUAGE,
      ),
  },
  {
    titleKey: "editor.slash.quote",
    descriptionKey: "editor.slash.quoteDescription",
    shortcut: '"',
    suggestionSafe: true,
    action: turningListItem("quote", (editor) =>
      editor.chain().focus().toggleBlockquote().run(),
    ),
  },
  {
    titleKey: "editor.slash.callout",
    descriptionKey: "editor.slash.calloutDescription",
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertContent({
          type: "notionCallout",
          attrs: { icon: "💡" },
          content: [{ type: "paragraph" }],
        })
        .run(),
  },
  ...(
    [
      [2, "editor.slash.twoColumns"],
      [3, "editor.slash.threeColumns"],
      [4, "editor.slash.fourColumns"],
    ] as const
  ).map(
    ([count, titleKey]): CommandTemplate => ({
      titleKey,
      descriptionKey: "editor.slash.columnsDescription",
      action: (editor) => insertColumnSet(editor, count),
    }),
  ),
  {
    titleKey: "editor.slash.divider",
    descriptionKey: "editor.slash.dividerDescription",
    shortcut: "---",
    suggestionSafe: true,
    action: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    titleKey: "editor.slash.table",
    descriptionKey: "editor.slash.tableDescription",
    action: (editor) =>
      editor
        .chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: false })
        .run(),
  },
];

const turnIntoCommands: CommandTemplate[] = [
  {
    titleKey: "editor.slash.text",
    descriptionKey: "editor.slash.textDescription",
    suggestionSafe: true,
    action: turningListItem("text", setPlainTextBlock),
  },
  ...buildHeadingCommands("set"),
  {
    titleKey: "editor.slash.bulletedList",
    descriptionKey: "editor.slash.bulletedListDescription",
    shortcut: "-",
    suggestionSafe: true,
    action: turningListItem("bulletedList", (editor) =>
      editor.chain().focus().toggleBulletList().run(),
    ),
  },
  {
    titleKey: "editor.slash.numberedList",
    descriptionKey: "editor.slash.numberedListDescription",
    shortcut: "1.",
    suggestionSafe: true,
    action: turningListItem("numberedList", (editor) =>
      editor.chain().focus().toggleOrderedList().run(),
    ),
  },
  {
    titleKey: "editor.slash.todoList",
    descriptionKey: "editor.slash.todoListDescription",
    shortcut: "[]",
    suggestionSafe: true,
    action: turningListItem("todoList", (editor) =>
      editor.chain().focus().toggleTaskList().run(),
    ),
  },
  {
    titleKey: "editor.slash.toggle",
    descriptionKey: "editor.slash.collapsibleBlockDescription",
    shortcut: ">",
    action: turningListItem("toggle", (editor) => {
      turnBlockIntoToggle(editor, null);
    }),
  },
  ...toggleHeadingCommandMetadata.map(
    (heading): CommandTemplate => ({
      ...heading,
      action: turningListItem(`toggleHeading${heading.level}`, (editor) =>
        turnBlockIntoToggle(editor, heading.level),
      ),
    }),
  ),
  {
    titleKey: "editor.slash.codeBlock",
    descriptionKey: "editor.slash.codeBlockDescription",
    shortcut: "```",
    suggestionSafe: true,
    preserveSlashRange: true,
    action: turningListItem(
      "codeBlock",
      (editor, { slashRange }) =>
        setCodeBlockFromSlashCommand(editor, slashRange),
      true,
    ),
  },
  {
    titleKey: "editor.slash.quote",
    descriptionKey: "editor.slash.quoteDescription",
    shortcut: '"',
    suggestionSafe: true,
    action: turningListItem("quote", (editor) =>
      editor.chain().focus().toggleBlockquote().run(),
    ),
  },
  {
    titleKey: "editor.slash.callout",
    descriptionKey: "editor.slash.calloutDescription",
    action: (editor) => {
      const { state } = editor;
      const { $from } = state.selection;
      const text = $from.parent.textContent;
      const blockStart = $from.start();
      const blockEnd = $from.end();
      editor
        .chain()
        .focus()
        .deleteRange({ from: blockStart, to: blockEnd })
        .insertContent({
          type: "notionCallout",
          attrs: { icon: "💡" },
          content: text
            ? [{ type: "paragraph", content: [{ type: "text", text }] }]
            : [{ type: "paragraph" }],
        })
        .run();
    },
  },
];

export function SlashCommandMenu({
  editor,
  documentId,
  contentSpaceId,
  suggesting = false,
  directoryWidgetEditing = false,
  notionPageId,
  onDraftCommitted,
  onDraftPersisted,
  bodyIsLiveCopy = false,
  onAddCheck,
}: SlashCommandMenuProps) {
  const t = useT();
  const labs = useLabStates();
  const { send, isGenerating } = useSendToAgentChat();
  const navigate = useNavigate();
  const createPage = useCreatePage({ navigate: false, awaitPersist: true });
  const rollbackCreatedSlashDocument = useRollbackCreatedSlashDocument();
  const createInlineDatabase = useCreateInlineContentDatabase(
    documentId ?? null,
  );
  const createFullPageDatabase = useCreateContentDatabase(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isTurnInto, setIsTurnInto] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [position, setPosition] = useState<EditorMenuPosition | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedItemRef = useRef<HTMLButtonElement>(null);
  const slashPosRef = useRef<number | null>(null);
  const suggestingRef = useRef(suggesting);
  suggestingRef.current = suggesting;

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generatePos, setGeneratePos] = useState<EditorMenuPosition | null>(
    null,
  );

  const [equationDraft, setEquationDraft] = useState<EquationDraft | null>(
    null,
  );
  const [equationLatex, setEquationLatex] = useState("");
  const equationInputRef = useRef<HTMLTextAreaElement>(null);
  const [linkedViewDraft, setLinkedViewDraft] = useState<{
    position: EditorMenuPosition;
  } | null>(null);
  const linkedViewRangeRef = useRef<{ from: number; to: number } | null>(null);
  useEffect(() => {
    if (!linkedViewDraft) return;
    const mapRange = ({ transaction }: { transaction: Transaction }) => {
      const range = linkedViewRangeRef.current;
      if (!range || !transaction.docChanged) return;
      linkedViewRangeRef.current = {
        from: transaction.mapping.map(range.from),
        to: transaction.mapping.map(range.to, -1),
      };
    };
    editor.on("transaction", mapRange);
    return () => {
      editor.off("transaction", mapRange);
    };
  }, [editor, linkedViewDraft]);
  const slashDraftOpen = linkedViewDraft !== null || equationDraft !== null;
  const equationResult = useMemo(
    () => renderMathToHtml(equationLatex, equationDraft?.displayMode ?? false),
    [equationDraft?.displayMode, equationLatex],
  );

  const submitGeneratePrompt = useCallback(
    async (
      prompt: string,
      files: PromptComposerFile[],
      references: Reference[],
      options: PromptComposerSubmitOptions,
    ) => {
      const trimmed = prompt.trim();
      const message =
        trimmed || (files.length > 0 ? ATTACHMENT_ONLY_MESSAGE : "");
      if (!message) return;
      if (!runGeneratePromptIfAllowed(suggestingRef.current, () => {})) {
        setGenerateOpen(false);
        return;
      }
      if (!documentId) {
        toast.error(t("editor.noDocumentSelected"));
        return;
      }
      const handoff = await preparePromptComposerAgentHandoff(
        files,
        options,
        t("agentChat.composer.submitFailed"),
      );
      const content = (
        editor.storage as unknown as { markdown: { getMarkdown: () => string } }
      ).markdown.getMarkdown();
      const attachmentOnly = isAttachmentOnlyMessage(trimmed);
      const allowed = runGeneratePromptIfAllowed(suggestingRef.current, () => {
        setGenerateOpen(false);
        send({
          ...handoff,
          references,
          model: options.model,
          engine: options.engine,
          effort: options.effort,
          message,
          context: `${
            attachmentOnly
              ? `The user attached files from the Generate prompt of their document (id: ${documentId}) without typing a request. Only if the attached text is a task asking for document content, use update-document to write the generated markdown. If it is reference material or unclear, summarize it, ask what they want, and leave the document unchanged.`
              : `The user is asking you to generate content for their document (id: ${documentId}). Use update-document to write the generated markdown.`
          }${
            attachmentOnly
              ? ""
              : ` Do NOT use db-exec or raw SQL - use \`update-document --id ${documentId} --content "..."\` (and \`--title\` if appropriate).`
          }${content ? `\n\nCurrent document content:\n${content}` : "\n\nThe document is currently empty."}`,
          submit: true,
        });
      });
      if (!allowed) setGenerateOpen(false);
    },
    [documentId, editor, send, t],
  );

  const getSelectionMenuPosition = useCallback(() => {
    return getSlashMenuPosition(editor);
  }, [editor]);

  const openGeneratePopover = useCallback(
    (menuPosition: EditorMenuPosition | null = null) => {
      const nextPosition = menuPosition ?? getSelectionMenuPosition();
      if (!nextPosition) return false;

      setGeneratePos(nextPosition);
      setGenerateOpen(true);
      return true;
    },
    [getSelectionMenuPosition],
  );

  const readInlineGenerateCommand = useCallback(() => {
    const { state } = editor;
    if (!state.selection.empty) return null;
    const from = state.selection.from;
    const $from = state.doc.resolve(from);
    if (!$from.parent.isTextblock) return null;

    const blockStart = $from.start();
    const textBeforeCursor = state.doc.textBetween(blockStart, from, "\n");
    const prompt = parseInlineGeneratePrompt(textBeforeCursor);
    if (!prompt) return null;

    return { from: blockStart, to: from, prompt };
  }, [editor]);

  const generateCommand: CommandItem = {
    title: t("editor.slash.generate"),
    description: t("editor.slash.generateDescription"),
    action: () => {
      openGeneratePopover(position);
    },
  };

  const imageCommand: CommandItem = {
    title: t("editor.slash.image"),
    description: t("editor.slash.imageDescription"),
    action: (editor) => {
      insertMediaPlaceholder(editor, "image");
    },
  };

  const videoCommand: CommandItem = {
    title: t("editor.slash.video"),
    description: t("editor.slash.videoDescription"),
    action: (editor) => {
      insertMediaPlaceholder(editor, "video");
    },
  };

  const audioCommand: CommandItem = {
    title: t("editor.slash.audio"),
    description: t("editor.slash.audioDescription"),
    action: (editor) => {
      insertMediaPlaceholder(editor, "audio");
    },
  };

  const pageCommand: CommandItem = {
    title: t("editor.slash.page"),
    description: t("editor.slash.pageDescription"),
    preserveSlashRange: true,
    action: async (_editor, { slashRange }) => {
      if (!documentId) {
        toast.error(t("editor.noDocumentSelected"));
        return;
      }
      const pageId = crypto.randomUUID();
      try {
        await createPage(documentId, pageId);
      } catch (error) {
        try {
          await rollbackCreatedSlashDocument.mutateAsync({
            id: pageId,
            parentId: documentId,
          });
        } catch (cleanupError) {
          toast.error(t("editor.failedToCreatePage"), {
            description: [error, cleanupError]
              .map((value) =>
                value instanceof Error
                  ? value.message
                  : t("empty.genericError"),
              )
              .join("; "),
          });
        }
        return;
      }
      let parentPersisted = false;
      try {
        const pageReference = {
          type: "notionBlockAtom",
          attrs: {
            tagName: "page",
            attrsJson: JSON.stringify({ id: pageId }),
            label: "Untitled",
          },
        };
        const insertContent = [pageReference, { type: "paragraph" }];
        const range = slashRange
          ? (() => {
              const $from = editor.state.doc.resolve(slashRange.from);
              return $from.parent.isTextblock
                ? { from: $from.before(), to: $from.after() }
                : slashRange;
            })()
          : null;
        if (range) {
          editor.chain().focus().insertContentAt(range, insertContent).run();
        } else {
          const { $from } = editor.state.selection;
          editor
            .chain()
            .focus()
            .insertContentAt($from.after(), insertContent)
            .run();
        }
        await waitForEditorUpdateFrame();
        const content = bodyAfterInsert(
          editor,
          `id="${pageId}"`,
          bodyIsLiveCopy,
        );
        if (content === null) throw new Error(t("empty.genericError"));
        if (onDraftPersisted) {
          const persisted = await onDraftPersisted(content);
          if (!persisted) throw new Error(t("empty.genericError"));
        } else {
          const committed = await onDraftCommitted?.();
          if (committed === false) throw new Error(t("empty.genericError"));
        }
        parentPersisted = true;
      } catch (error) {
        const cleanupErrors = parentPersisted
          ? []
          : await cleanupFailedSlashCreation(
              () => removeCreatedPageReference(editor, pageId),
              () =>
                rollbackCreatedSlashDocument.mutateAsync({
                  id: pageId,
                  parentId: documentId,
                }),
            );
        toast.error(t("editor.failedToCreatePage"), {
          description: [error, ...cleanupErrors]
            .map((value) =>
              value instanceof Error ? value.message : t("empty.genericError"),
            )
            .join("; "),
        });
        return;
      }
      void navigate(`/page/${pageId}`, { flushSync: true });
    },
  };

  const inlineCollectionCommand: CommandItem = {
    title: t("editor.slash.collectionInline"),
    description: t("editor.slash.collectionInlineDescription"),
    searchText: "database collection inline",
    preserveSlashRange: true,
    action: async (editor, { slashRange }) => {
      if (!documentId) {
        toast.error(t("editor.noDocumentSelected"));
        return;
      }
      const toastId = toast.loading(t("editor.creatingDatabase"));
      const createdDocumentId = crypto.randomUUID();
      const createdOwnerBlockId = `inline-database-${crypto.randomUUID()}`;
      let createdBlock: CreateInlineDatabaseResponse["block"] | null = null;
      let parentPersisted = false;
      try {
        const result = await createInlineDatabase.mutateAsync({
          hostDocumentId: documentId,
          title: t("editor.untitledDatabase"),
          newDocumentId: createdDocumentId,
          ownerBlockId: createdOwnerBlockId,
        });
        createdBlock = result.block;
        const inserted = insertInlineDatabaseBlock(
          editor,
          result.block,
          slashRange,
        );
        if (!inserted) throw new Error(t("empty.genericError"));
        await waitForEditorUpdateFrame();
        const content = bodyAfterInsert(
          editor,
          result.block.ownerBlockId,
          bodyIsLiveCopy,
        );
        if (content === null) throw new Error(t("empty.genericError"));
        if (onDraftPersisted) {
          const persisted = await onDraftPersisted(content);
          if (!persisted) throw new Error(t("empty.genericError"));
        } else {
          const committed = await onDraftCommitted?.();
          if (committed === false) throw new Error(t("empty.genericError"));
        }
        parentPersisted = true;
        toast.success(t("editor.databaseCreated"), { id: toastId });
      } catch (error) {
        const blockToCleanup = createdBlock;
        const cleanupErrors = !parentPersisted
          ? await cleanupFailedSlashCreation(
              () =>
                removeCreatedInlineCollection(
                  editor,
                  blockToCleanup?.ownerBlockId ?? createdOwnerBlockId,
                ),
              () =>
                rollbackCreatedSlashDocument.mutateAsync({
                  id: createdDocumentId,
                  parentId: documentId,
                }),
            )
          : [];
        toast.error(t("editor.failedToCreateDatabase"), {
          id: toastId,
          description: [error, ...cleanupErrors]
            .map((value) =>
              value instanceof Error ? value.message : t("empty.genericError"),
            )
            .join("; "),
        });
      }
    },
  };

  const fullPageCollectionCommand: CommandItem = {
    title: t("editor.slash.collectionFullPage"),
    description: t("editor.slash.collectionFullPageDescription"),
    searchText: "database collection full page",
    preserveSlashRange: true,
    action: async (editor, { slashRange }) => {
      if (!documentId) {
        toast.error(t("editor.noDocumentSelected"));
        return;
      }
      const toastId = toast.loading(t("editor.creatingDatabase"));
      let createdPageId: string | null = null;
      let parentPersisted = false;
      try {
        const newDocumentId = crypto.randomUUID();
        const request = contentDatabaseCreationRequest({
          newDocumentId,
          parentId: documentId,
          spaceId: contentSpaceId,
          title: t("editor.untitledDatabase"),
        });
        createdPageId = newDocumentId;
        const result = await createFullPageDatabase
          .mutateAsync(request)
          .catch(() => createFullPageDatabase.mutateAsync(request));
        const pageId = result.database.documentId;
        createdPageId = pageId;
        const pageReference = {
          type: "notionBlockAtom",
          attrs: {
            tagName: "page",
            attrsJson: JSON.stringify({ id: pageId }),
            label: t("editor.untitledDatabase"),
          },
        };
        const insertContent = [pageReference, { type: "paragraph" }];
        const range = slashRange
          ? (() => {
              const $from = editor.state.doc.resolve(slashRange.from);
              return $from.parent.isTextblock
                ? { from: $from.before(), to: $from.after() }
                : slashRange;
            })()
          : null;
        if (range) {
          editor.chain().focus().insertContentAt(range, insertContent).run();
        } else {
          const { $from } = editor.state.selection;
          editor
            .chain()
            .focus()
            .insertContentAt($from.after(), insertContent)
            .run();
        }
        await waitForEditorUpdateFrame();
        const content = bodyAfterInsert(
          editor,
          `id="${pageId}"`,
          bodyIsLiveCopy,
        );
        if (content === null) throw new Error(t("empty.genericError"));
        if (onDraftPersisted) {
          const persisted = await onDraftPersisted(content);
          if (!persisted) throw new Error(t("empty.genericError"));
        } else {
          const committed = await onDraftCommitted?.();
          if (committed === false) throw new Error(t("empty.genericError"));
        }
        parentPersisted = true;
        toast.success(t("editor.databaseCreated"), { id: toastId });
        navigate(`/page/${pageId}`, { flushSync: true });
      } catch (error) {
        const pageIdToCleanup = createdPageId;
        const cleanupErrors =
          pageIdToCleanup && !parentPersisted
            ? await cleanupFailedSlashCreation(
                () => {
                  if (createdPageId)
                    removeCreatedPageReference(editor, createdPageId);
                },
                () =>
                  rollbackCreatedSlashDocument.mutateAsync({
                    id: pageIdToCleanup,
                    parentId: documentId,
                  }),
              )
            : [];
        toast.error(t("editor.failedToCreateDatabase"), {
          id: toastId,
          description: [error, ...cleanupErrors]
            .map((value) =>
              value instanceof Error ? value.message : t("empty.genericError"),
            )
            .join("; "),
        });
      }
    },
  };

  const openEquationComposer = useCallback(
    (displayMode: boolean, slashRange: { from: number; to: number } | null) => {
      const menuPosition = position ?? getSelectionMenuPosition();
      if (!slashRange || !menuPosition) return false;
      setEquationLatex("");
      setEquationDraft({
        displayMode,
        slashRange,
        insertionRange: getEquationInsertionRange(
          editor,
          slashRange,
          displayMode,
        ),
        position: menuPosition,
      });
      setTimeout(() => equationInputRef.current?.focus(), 0);
      return true;
    },
    [editor, getSelectionMenuPosition, position],
  );

  const cancelEquation = useCallback(() => {
    const draft = equationDraft;
    setEquationDraft(null);
    setEquationLatex("");
    if (draft) {
      editor.chain().focus().deleteRange(draft.slashRange).run();
    }
  }, [editor, equationDraft]);

  const submitEquation = useCallback(() => {
    if (!equationDraft || !equationResult.ok) return;
    const latex = equationLatex.trim();
    const { displayMode, insertionRange } = equationDraft;
    setEquationDraft(null);
    setEquationLatex("");
    const inserted = insertEquation(editor, latex, displayMode, insertionRange);
    if (!inserted) {
      toast.error(t("editor.slash.equationInsertFailed"));
      return;
    }
    void onDraftCommitted?.();
  }, [
    editor,
    equationDraft,
    equationLatex,
    equationResult.ok,
    onDraftCommitted,
    t,
  ]);

  const linkedViewCommand: CommandItem = {
    title: t("editor.slash.linkedView"),
    description: t("editor.slash.linkedViewDescription"),
    searchText: "linked view collection database embed existing",
    preserveSlashRange: true,
    action: (_editor, { slashRange }) => {
      if (!slashRange) return;
      linkedViewRangeRef.current = slashRange;
      setLinkedViewDraft({
        position: position ?? getSelectionMenuPosition(),
      });
    },
  };

  const takeLinkedViewRange = useCallback(() => {
    const range = linkedViewRangeRef.current;
    linkedViewRangeRef.current = null;
    setLinkedViewDraft(null);
    if (!range) return null;
    const holdsSlashCommand =
      range.from < range.to &&
      editor.state.doc.textBetween(range.from, range.to, "\n").startsWith("/");
    return holdsSlashCommand ? range : { from: range.from, to: range.from };
  }, [editor]);

  const cancelLinkedView = useCallback(() => {
    const range = takeLinkedViewRange();
    if (range && range.from < range.to) {
      editor.chain().focus().deleteRange(range).run();
    } else {
      editor.commands.focus();
    }
  }, [editor, takeLinkedViewRange]);

  const insertLinkedView = useCallback(
    (collection: ContentDatabaseSummary) => {
      const range = takeLinkedViewRange();
      if (!range) return;
      const inserted = editor
        .chain()
        .focus()
        .insertContentAt(range, linkedCollectionBlockContent(collection))
        .run();
      if (!inserted) {
        toast.error(t("empty.genericError"));
        return;
      }
      void onDraftCommitted?.();
    },
    [editor, onDraftCommitted, t, takeLinkedViewRange],
  );

  const equationCommands: CommandItem[] = isTurnInto
    ? []
    : [
        {
          title: t("editor.slash.blockEquation"),
          description: t("editor.slash.blockEquationDescription"),
          searchText: "latex katex math formula",
          preserveSlashRange: true,
          action: (_editor, { slashRange }) =>
            openEquationComposer(true, slashRange),
        },
        {
          title: t("editor.slash.inlineEquation"),
          description: t("editor.slash.inlineEquationDescription"),
          searchText: "latex katex math formula",
          preserveSlashRange: true,
          action: (_editor, { slashRange }) =>
            openEquationComposer(false, slashRange),
        },
      ];

  const registryCommands = useMemo<CommandItem[]>(
    () =>
      isTurnInto
        ? []
        : (buildRegistrySlashItems(contentBlockRegistry, {
            notionCompatibleOnly: !!notionPageId,
            policy: {
              advancedCode: isLabStateEnabled(
                labs,
                CONTENT_SLASH_ADVANCED_CODE.key,
              ),
              layouts: isLabStateEnabled(labs, CONTENT_SLASH_LAYOUTS.key),
              visuals: isLabStateEnabled(labs, CONTENT_SLASH_VISUALS.key),
              developerDocs: isLabStateEnabled(
                labs,
                CONTENT_SLASH_DEVELOPER_DOCS.key,
              ),
            },
          }) as unknown as CommandItem[]),
    [isTurnInto, labs, notionPageId],
  );
  const formCanvas = useFormCanvas();
  const formPage =
    formCanvas?.mode === "edit" &&
    formCanvas.canEdit &&
    !!documentId &&
    formCanvas.form?.pageDocumentId === documentId
      ? formCanvas
      : null;
  const formSlashItems = useMemo(
    () =>
      isOpen && formPage && !isTurnInto && !directoryWidgetEditing
        ? buildFormSlashItems({
            columns: formPage.columns,
            asked: formPageAskedPropertyIds(editor.state.doc),
            kindLabel: (kind) => formQuestionKindLabel(t, kind),
            questionLabel: t("formCanvas.slashQuestionDescription"),
            searchWords: t("formCanvas.slashSearch"),
            prepareQuestion: formPage.prepareQuestion,
          })
        : [],
    [directoryWidgetEditing, editor, formPage, isOpen, isTurnInto, t],
  );
  const formQuestionCommands = formSlashItems
    .filter((item) => item.group === "questions")
    .map(
      (item): CommandItem => ({
        title: item.title,
        description: item.description,
        searchText: item.searchText,
        action: (target) => item.action(target),
      }),
    );
  const formColumnCommands = formSlashItems
    .filter((item) => item.group === "columns")
    .map(
      (item): CommandItem => ({
        title: item.title,
        description: item.description,
        searchText: item.searchText,
        action: (target) => item.action(target),
      }),
    );
  const localComponentCommands = useMemo<CommandItem[]>(
    () =>
      isTurnInto
        ? []
        : (buildLocalComponentSlashItems(localContentComponents, {
            description: t("editor.localMdxComponent"),
          }) as unknown as CommandItem[]),
    [isTurnInto, t],
  );

  const aiCommands = isTurnInto ? [] : [generateCommand];
  const localizeCommand = (cmd: CommandTemplate): CommandItem => ({
    ...cmd,
    title: t(cmd.titleKey),
    description: t(cmd.descriptionKey),
  });
  const blockCommands = [
    ...(isTurnInto ? turnIntoCommands : commands).map(localizeCommand),
    ...equationCommands,
  ].map((command) => ({ ...command, directoryWidgetSafe: true }));
  const uniqueRegistryCommands = excludeCommandsWithDuplicateTitles(
    blockCommands,
    registryCommands,
  );
  const pageCommands = isTurnInto
    ? []
    : [
        pageCommand,
        inlineCollectionCommand,
        fullPageCollectionCommand,
        linkedViewCommand,
      ];
  const mediaCommands = isTurnInto
    ? []
    : [imageCommand, videoCommand, audioCommand];
  const checkCommands: CommandItem[] =
    isTurnInto || !onAddCheck
      ? []
      : [
          {
            title: t("pageChecks.addCheck"),
            description: t("pageChecks.addCheckDescription"),
            searchText: "check",
            action: (editor, { slashRange }) => {
              onAddCheck(slashRange?.from ?? editor.state.selection.from);
            },
          },
        ];
  const normalizedQuery = query.toLowerCase();
  const commandMatchesQuery = (cmd: CommandItem) =>
    cmd.title.toLowerCase().includes(normalizedQuery) ||
    cmd.description.toLowerCase().includes(normalizedQuery) ||
    cmd.searchText?.toLowerCase().includes(normalizedQuery);
  const availableAiCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(aiCommands, suggesting);
  const availableBlockCommands = slashCommandsForMode(
    slashCommandsForDirectoryWidget(blockCommands, directoryWidgetEditing),
    suggesting,
  );
  const availableRegistryCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(uniqueRegistryCommands, suggesting);
  const availableLocalComponentCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(localComponentCommands, suggesting);
  const availablePageCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(pageCommands, suggesting);
  const availableMediaCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(mediaCommands, suggesting);
  const availableCheckCommands = directoryWidgetEditing
    ? []
    : slashCommandsForMode(checkCommands, suggesting);
  const availableFormQuestionCommands = slashCommandsForMode(
    formQuestionCommands,
    suggesting,
  );
  const availableFormColumnCommands = slashCommandsForMode(
    formColumnCommands,
    suggesting,
  );
  const filteredFormQuestionCommands =
    availableFormQuestionCommands.filter(commandMatchesQuery);
  const filteredFormColumnCommands =
    availableFormColumnCommands.filter(commandMatchesQuery);
  const filteredAiCommands = availableAiCommands.filter(commandMatchesQuery);
  const filteredBlockCommands =
    availableBlockCommands.filter(commandMatchesQuery);
  const filteredRegistryCommands =
    availableRegistryCommands.filter(commandMatchesQuery);
  const filteredLocalComponentCommands =
    availableLocalComponentCommands.filter(commandMatchesQuery);
  const filteredPageCommands =
    availablePageCommands.filter(commandMatchesQuery);
  const filteredMediaCommands =
    availableMediaCommands.filter(commandMatchesQuery);
  const filteredCheckCommands =
    availableCheckCommands.filter(commandMatchesQuery);
  const allCommands = [
    ...availableFormQuestionCommands,
    ...availableFormColumnCommands,
    ...availableAiCommands,
    ...availableBlockCommands,
    ...availableRegistryCommands,
    ...availableLocalComponentCommands,
    ...availableMediaCommands,
    ...availablePageCommands,
    ...availableCheckCommands,
  ];
  const filteredCommands = [
    ...filteredFormQuestionCommands,
    ...filteredFormColumnCommands,
    ...filteredAiCommands,
    ...filteredBlockCommands,
    ...filteredRegistryCommands,
    ...filteredLocalComponentCommands,
    ...filteredMediaCommands,
    ...filteredPageCommands,
    ...filteredCheckCommands,
  ];
  const activeIndex =
    selectedIndex ?? slashCommandStartIndex(filteredCommands, query);

  const renderCommand = (cmd: CommandItem) => {
    const globalIndex = filteredCommands.indexOf(cmd);
    return (
      <CommandButton
        key={globalIndex}
        cmd={cmd}
        isSelected={globalIndex === activeIndex}
        buttonRef={globalIndex === activeIndex ? selectedItemRef : undefined}
        onExecute={() => executeCommand(cmd)}
        onHover={() => setSelectedIndex(globalIndex)}
      />
    );
  };

  const executeCommand = useCallback(
    async (cmd: CommandItem) => {
      if (editor.isDestroyed) return;
      if (!slashCommandAllowedInMode(cmd, suggestingRef.current)) return;
      moveSlashQueryBelowToggle(editor);
      const beforeDoc = editor.state.doc;
      const slashRange =
        getActiveSlashCommandRange(editor) ??
        (slashPosRef.current !== null
          ? { from: slashPosRef.current, to: editor.state.selection.from }
          : null);
      const removeQueryFromHistory =
        slashRange && !cmd.preserveSlashRange
          ? removeSlashQuery(editor, slashRange)
          : null;
      const docWithoutQuery = editor.state.doc;
      setIsOpen(false);
      setIsTurnInto(false);
      setQuery("");
      slashPosRef.current = null;
      await cmd.action(editor, { slashRange });
      if (!editor.isDestroyed && !editor.state.doc.eq(beforeDoc)) {
        if (!editor.state.doc.eq(docWithoutQuery)) removeQueryFromHistory?.();
        const persisted = await onDraftCommitted?.();
        if (persisted === false) {
          toast.error(t("empty.genericError"));
        }
      }
    },
    [editor, onDraftCommitted, t],
  );

  useEffect(() => {
    if (!editor) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (slashDraftOpen) return;
      if (
        !isOpen &&
        e.key === "Enter" &&
        !e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const slashRange = getActiveSlashCommandRange(editor);
        const liveQuery = slashRange
          ? editor.state.doc
              .textBetween(slashRange.from + 1, slashRange.to, "\n")
              .trim()
              .toLowerCase()
          : "";
        const exactCommand = liveQuery
          ? allCommands.find(
              (command) => command.title.toLowerCase() === liveQuery,
            )
          : undefined;
        if (exactCommand) {
          e.preventDefault();
          e.stopPropagation();
          void executeCommand(exactCommand);
          return;
        }
      }

      if (!isOpen) {
        if (
          e.key === "Enter" &&
          !e.shiftKey &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.altKey
        ) {
          const inlineGenerate = readInlineGenerateCommand();
          if (
            inlineGenerate &&
            runGeneratePromptIfAllowed(suggestingRef.current, () => {
              e.preventDefault();
              editor
                .chain()
                .focus()
                .deleteRange({
                  from: inlineGenerate.from,
                  to: inlineGenerate.to,
                })
                .run();
              void submitGeneratePrompt(inlineGenerate.prompt, [], [], {});
            })
          ) {
            return;
          }
        }
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        if (filteredCommands.length === 0) return;
        setSelectedIndex((activeIndex + 1) % filteredCommands.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        if (filteredCommands.length === 0) return;
        setSelectedIndex(
          (activeIndex - 1 + filteredCommands.length) % filteredCommands.length,
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        const command = filteredCommands.find(
          (_, index) => index === activeIndex,
        );
        if (command) void executeCommand(command);
      } else if (e.key === "Escape") {
        e.stopPropagation();
        setIsOpen(false);
        setIsTurnInto(false);
        setQuery("");
        slashPosRef.current = null;
        void onDraftCommitted?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [
    slashDraftOpen,
    isOpen,
    activeIndex,
    filteredCommands,
    executeCommand,
    editor,
    onDraftCommitted,
    onDraftPersisted,
    openGeneratePopover,
    readInlineGenerateCommand,
    submitGeneratePrompt,
    allCommands,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const menu = menuRef.current;
    const item = selectedItemRef.current;
    if (!menu || !item) return;

    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;
    const visibleTop = menu.scrollTop;
    const visibleBottom = visibleTop + menu.clientHeight;

    if (itemTop < visibleTop) {
      menu.scrollTop = itemTop;
    } else if (itemBottom > visibleBottom) {
      menu.scrollTop = itemBottom - menu.clientHeight;
    }
  }, [filteredCommands.length, isOpen, activeIndex]);

  useEffect(() => {
    if (!editor) return;

    const handleTransaction = () => {
      const { state } = editor;
      const { from } = state.selection;
      const { $from } = state.selection;
      if (!canOpenSlashMenu(editor)) {
        if (isOpen) {
          setIsOpen(false);
          setIsTurnInto(false);
          setQuery("");
          slashPosRef.current = null;
        }
        return;
      }

      const blockStart = $from.start();
      const textBefore = state.doc.textBetween(blockStart, from, "\n");
      const slashQuery = parseSlashCommandQuery(textBefore);

      if (slashQuery !== null) {
        const slashIndex = textBefore.lastIndexOf("/");
        const slashStart = blockStart + slashIndex;
        slashPosRef.current = slashStart;
        setQuery(slashQuery);
        setSelectedIndex(null);

        const resolved = state.doc.resolve(slashStart);
        const parentNode = resolved.parent;
        const offsetInParent = resolved.parentOffset;
        const blockHasOtherContent =
          parentNode.textContent.length > textBefore.length - slashIndex;
        const slashAtBlockStart = offsetInParent === 0;
        // A command from a title makes its block below the Toggle instead.
        setIsTurnInto(
          slashAtBlockStart &&
            blockHasOtherContent &&
            parentNode.type.name !== TOGGLE_TITLE_NODE,
        );

        setPosition(getSlashMenuPosition(editor));
        setIsOpen(true);
      } else {
        if (isOpen) {
          setIsOpen(false);
          setIsTurnInto(false);
          setQuery("");
          slashPosRef.current = null;
        }
      }
    };

    editor.on("transaction", handleTransaction);
    return () => {
      editor.off("transaction", handleTransaction);
    };
  }, [editor, isOpen]);

  useEffect(() => {
    if (!isOpen || editor.isDestroyed) return;

    let frame = 0;
    const updatePosition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          setPosition(getSlashMenuPosition(editor));
        }
      });
    };

    updatePosition();
    document.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [editor, isOpen]);

  return (
    <>
      {/* Slash command menu */}
      {isOpen && position && filteredCommands.length > 0 && !slashDraftOpen && (
        <div
          ref={menuRef}
          className={cn(
            "slash-command-menu w-60 overflow-y-auto",
            menuSurfaceClass,
          )}
          style={{
            position: "absolute",
            top: position.top,
            bottom: position.bottom,
            left: 0,
            maxHeight: position.maxHeight ?? "min(360px, calc(100vh - 2rem))",
            maxWidth: "calc(100vw - 2rem)",
            marginLeft: Math.min(position.left, 16),
            zIndex: 50,
          }}
        >
          {(
            [
              [
                "formQuestions",
                t("formCanvas.slashQuestions"),
                filteredFormQuestionCommands,
              ],
              [
                "formColumns",
                t("formCanvas.slashColumns"),
                filteredFormColumnCommands,
              ],
              ["ai", t("editor.slash.ai"), filteredAiCommands],
              [
                "basic",
                isTurnInto
                  ? t("editor.slash.turnInto")
                  : t("editor.slash.basicBlocks"),
                filteredBlockCommands,
              ],
              ["blocks", t("editor.slash.blocks"), filteredRegistryCommands],
              [
                "local",
                t("editor.slash.localComponents"),
                filteredLocalComponentCommands,
              ],
              ["media", t("editor.slash.media"), filteredMediaCommands],
              ["pages", t("editor.slash.pages"), filteredPageCommands],
              ["checks", t("pageChecks.title"), filteredCheckCommands],
            ] as const
          )
            .filter(([, , commands]) => commands.length > 0)
            .map(([key, label, commands], index) => (
              <React.Fragment key={key}>
                {index > 0 ? <div className={menuSeparatorClass} /> : null}
                <div className={menuLabelClass}>{label}</div>
                {commands.map(renderCommand)}
              </React.Fragment>
            ))}
        </div>
      )}

      {/* Generate prompt popover */}
      {generatePos && (
        <Popover open={generateOpen} onOpenChange={setGenerateOpen}>
          <PopoverTrigger asChild>
            <span
              className="absolute h-0 w-0 pointer-events-none"
              style={{
                top: generatePos.top,
                left: Math.min(generatePos.left, 16),
              }}
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            side="bottom"
            className="relative w-[calc(100vw-2rem)] p-3 sm:w-[420px]"
          >
            <p className="px-1 pb-2 text-sm font-semibold text-foreground">
              {t("editor.generateWithAi")}
            </p>
            <React.Suspense
              fallback={
                <div className="flex h-[72px] items-center rounded-md border border-input px-3 text-sm text-muted-foreground" />
              }
            >
              <PromptComposer
                autoFocus
                requireAgentEngine
                disabled={isGenerating}
                inlineTextAttachments={false}
                placeholder={t("editor.describeWhatToGenerate")}
                draftScope={`content:generate:${documentId ?? "document"}`}
                onSubmit={submitGeneratePrompt}
              />
            </React.Suspense>
          </PopoverContent>
        </Popover>
      )}

      {linkedViewDraft && (
        <LinkedCollectionPicker
          position={linkedViewDraft.position}
          onPick={insertLinkedView}
          onCancel={cancelLinkedView}
        />
      )}

      {equationDraft && (
        <Popover
          open
          onOpenChange={(open: boolean) => {
            if (!open) cancelEquation();
          }}
        >
          <PopoverTrigger asChild>
            <span
              className="pointer-events-none absolute size-0"
              style={{
                top: equationDraft.position.top,
                left: Math.min(equationDraft.position.left, 16),
              }}
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            side="bottom"
            className="w-[calc(100vw-2rem)] max-w-md rounded-xl p-0"
            onOpenAutoFocus={(event: Event) => {
              event.preventDefault();
              equationInputRef.current?.focus();
            }}
          >
            <div className="p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {equationDraft.displayMode ? (
                  <IconMathFunction
                    className="text-muted-foreground"
                    size={16}
                  />
                ) : (
                  <IconSquareRoot2
                    className="text-muted-foreground"
                    size={16}
                  />
                )}
                {equationDraft.displayMode
                  ? t("editor.slash.blockEquation")
                  : t("editor.slash.inlineEquation")}
              </div>
              <textarea
                ref={equationInputRef}
                value={equationLatex}
                onChange={(event) => setEquationLatex(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.metaKey || event.ctrlKey) &&
                    equationResult.ok
                  ) {
                    event.preventDefault();
                    submitEquation();
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    cancelEquation();
                  }
                }}
                rows={equationDraft.displayMode ? 3 : 2}
                placeholder={t("editor.slash.equationPlaceholder")}
                aria-label={t("editor.slash.equationInputLabel")}
                aria-invalid={equationLatex.length > 0 && !equationResult.ok}
                aria-describedby="equation-preview-status"
                className="mt-3 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="mt-3 min-h-20 rounded-lg border border-border bg-muted/30 p-3">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {t("editor.slash.equationPreview")}
                </div>
                <div className="flex min-h-9 items-center justify-center overflow-x-auto text-foreground">
                  {equationResult.ok ? (
                    <MathRenderer
                      latex={equationLatex}
                      displayMode={equationDraft.displayMode}
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      {equationLatex
                        ? t("editor.slash.equationNeedsRepair")
                        : t("editor.slash.equationPreviewEmpty")}
                    </span>
                  )}
                </div>
              </div>
              <p
                id="equation-preview-status"
                className={cn(
                  "mt-2 min-h-5 text-xs",
                  equationLatex && !equationResult.ok
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {equationLatex && !equationResult.ok
                  ? equationResult.error
                  : t("editor.slash.equationSubmitHint")}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
              <Button variant="ghost" size="sm" onClick={cancelEquation}>
                {t("editor.slash.cancelEquation")}
              </Button>
              <Button
                size="sm"
                onClick={submitEquation}
                disabled={!equationResult.ok}
              >
                <IconCheck />
                {t("editor.slash.insertEquation")}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

export function CommandButton({
  cmd,
  isSelected,
  buttonRef,
  onExecute,
  onHover,
}: {
  cmd: CommandItem;
  isSelected: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  onExecute: () => void;
  onHover: () => void;
}) {
  const pendingExecutionRef = useRef(false);
  const onExecuteRef = useRef(onExecute);
  onExecuteRef.current = onExecute;

  const executeOnce = () => {
    if (pendingExecutionRef.current) return;
    pendingExecutionRef.current = true;
    onExecuteRef.current();
    queueMicrotask(() => {
      pendingExecutionRef.current = false;
    });
  };

  return (
    <button
      ref={buttonRef}
      onMouseDown={(event) => {
        event.preventDefault();
        if (event.button === 0) executeOnce();
      }}
      onClick={executeOnce}
      onMouseEnter={onHover}
      className={cn(menuRowClass, isSelected && menuRowHighlightClass)}
    >
      <span className="min-w-0 truncate">{cmd.title}</span>
      {cmd.shortcut ? (
        <span className={menuShortcutClass}>{cmd.shortcut}</span>
      ) : null}
    </button>
  );
}
