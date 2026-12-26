import {
  usePresence,
  useRecentEdits,
  type AttributedRecentEdit,
} from "@agent-native/core/client/collab";
import { useFeatureFlag } from "@agent-native/core/client/feature-flags";
import {
  callAction,
  getBrowserTabId,
  setClientAppState,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { isEmbedMcpChatBridgeActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { RegistryBlockDataProvider } from "@agent-native/toolkit/app/blocks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { RecentEditHighlights } from "@agent-native/toolkit/collab-ui";
import { type RegistryBlockSideMapBlock } from "@agent-native/toolkit/editor";
import {
  applyDocSurgically,
  createSharedEditorExtensions,
  isListItem,
  RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION,
  TaskListPasteNormalization,
  useCollabReconcile,
  type UseCollabReconcileResult,
} from "@agent-native/toolkit/editor";
import type { ContentLinkTarget } from "@shared/api";
import { appStateKeyForBrowserTab } from "@shared/app-state-tabs";
import type { EditorBlockIds } from "@shared/block-identity-ids";
import { isContentClipUploadMimeType } from "@shared/clips-peer-contract";
import { hasSemanticCollaborationContent } from "@shared/collab-seed";
import { COMMENT_TABLE_ID_BLOCK_TYPES } from "@shared/comment-block-anchor";
import { bodyHoldsChanges } from "@shared/document-intent-merge";
import type { EditorMountMode } from "@shared/editor-mount-outcomes";
import { CLIP_EMBED_FLAG } from "@shared/feature-flags";
import { isMarkdownFilePath } from "@shared/import/paths";
import { canonicalizeNfm, docToNfm, nfmToDoc } from "@shared/nfm";
import {
  serializeRegistryBlockToMdx,
  parseRegistryBlockData,
  type ParsedRegistryBlock,
} from "@shared/nfm-registry";
import type { PublicInteractiveHtml } from "@shared/public-reader";
import { suggestionFormattingSourceRange } from "@shared/suggestion-formatting";
import type { SuggestionPlacement } from "@shared/suggestion-placement";
import {
  suggestionAnchorText,
  suggestionLinkDestinations,
  suggestionTextPresentation,
  suggestionTextPresentationForSource,
  type SuggestionPresentationContext,
} from "@shared/suggestion-text";
import { isPendingWikiHref, wikiHeadingSlug } from "@shared/wiki-link-href";
import { IconMusic, IconPhoto, IconVideo } from "@tabler/icons-react";
import {
  getSchema,
  isNodeEmpty,
  type Editor as CoreEditor,
  type Extensions,
} from "@tiptap/core";
import Blockquote from "@tiptap/extension-blockquote";
import { isChangeOrigin } from "@tiptap/extension-collaboration";
import Link from "@tiptap/extension-link";
import { Table as BaseTable } from "@tiptap/extension-table";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableRow } from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import {
  DOMParser as ProseMirrorDOMParser,
  DOMSerializer,
  Fragment,
  Slice,
  type NodeType,
  type Node as ProseMirrorNode,
  type ResolvedPos,
  type Schema,
} from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  AllSelection,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import { CellSelection, cellAround, isInTable } from "@tiptap/pm/tables";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import {
  useEditor,
  EditorContent,
  Extension,
  Node as TiptapNode,
  mergeAttributes,
} from "@tiptap/react";
import {
  prosemirrorToYDoc,
  ySyncPluginKey,
  yUndoPluginKey,
} from "@tiptap/y-tiptap";
import { defaultMarkdownSerializer } from "prosemirror-markdown";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { Markdown } from "tiptap-markdown";
import { Awareness } from "y-protocols/awareness";
import {
  encodeStateAsUpdate,
  encodeStateVector,
  type Doc as YDoc,
  type Transaction as YTransaction,
} from "yjs";

import { contentBlockRegistry } from "@/blocks/contentBlockRegistry";
import { FileStorageStatusGate } from "@/components/editor/FileStorageStatusGate";
import { Button } from "@/components/ui/button";
import type { CommentThread } from "@/hooks/use-comments";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { isApplePlatform } from "@/lib/platform";
import {
  CONTENT_EDITABLE_MARK,
  markStartupMilestone,
} from "@/lib/startup-timing";

import {
  AnalyticsChartPaste,
  type AnalyticsChartPasteOptions,
} from "./analytics-chart/analytics-chart-paste";
import {
  currentTurnIntoTarget,
  selectedListItem,
  turnBlockInto,
  turnSelectedListItemInto,
  type TurnIntoTarget,
} from "./block-actions";
import {
  blockLinkId,
  blockLinkUrl,
  editorDocBlockIds,
  heldBlockLinkId,
  useBlockIdentityStamps,
  useLinkedBlockReveal,
  usePublicBlockIds,
} from "./block-links";
import type { BlockAt } from "./block-menu-registry";
import { BlockActionsMenu } from "./BlockActionsMenu";
import { bytesToBase64 } from "./body-save-request";
import { BubbleToolbar, ReadOnlyCommentBubble } from "./BubbleToolbar";
import { announceClipCancel } from "./clip-embed/clip-upload-notices";
import {
  holdDroppedClipFile,
  watchClipUploadBlocks,
} from "./clip-embed/clip-uploads";
import { CodeBlockToolbar } from "./CodeBlockToolbar";
import { flushBeforeSave } from "./collab-flush-before-save";
import { ColumnResizeControls } from "./ColumnResizeControls";
import {
  buildDocText,
  captureAnchor,
  resolveAnchor,
  resolveAnchorPoint,
  type CommentTextAnchor,
} from "./comment-anchors";
import {
  commentAnchorBlockAt,
  commentThreadAt,
  threadCommentBlock,
  type CommentBlockTarget,
} from "./comment-block-anchors";
import { buildContentSelectionPayload } from "./content-selection";
import {
  DesignScreenPaste,
  type DesignScreenPasteOptions,
} from "./design-screen/design-screen-paste";
import { DrawDiagramsContext } from "./draw-diagrams";
import {
  isEditorDraftSaveAccepted,
  type EditorDraftSaveResult,
} from "./editor-draft-save";
import { reportEditorMerge } from "./editor-merge-telemetry";
import { observeEditorMount } from "./editor-mount-telemetry";
import {
  EDITOR_NON_EDIT_META,
  currentEditorHistoryPosition,
  currentEditorUndoMarker,
  editorHistoryPosition,
  editorUndoMarker,
  isActiveSlashCommandDraft,
  runPersistableHistoryCommand,
} from "./editor-transaction-meta";
import { AudioNode } from "./extensions/AudioNode";
import {
  BlockIdentityIds,
  withHeldBlockIdentityIds,
} from "./extensions/BlockIdentityIds";
import { BodyElementTiming } from "./extensions/BodyElementTiming";
import {
  DrawingCodeBlock,
  isInteractiveHtmlCodeBlock,
} from "./extensions/CodeBlockNode";
import {
  CommentHighlight,
  type CommentHighlightOptions,
  setCommentHighlights,
  commentHighlightKey,
  type CommentHighlightSpec,
} from "./extensions/CommentHighlight";
import { ContentReferenceNode } from "./extensions/ContentReferenceNode";
import { DragHandle } from "./extensions/DragHandle";
import { ImageNode, type ContentImageOptions } from "./extensions/ImageNode";
import { ListItemKeys } from "./extensions/ListItemKeys";
import {
  LOCAL_FILE_USER_EDIT_META,
  LocalMdxComponentNode,
} from "./extensions/LocalMdxComponentNode";
import {
  CompatibleCode,
  createNotionEditorExtensions,
  TOGGLE_SUMMARY_PLACEHOLDER,
  TOGGLE_TITLE_NODE,
} from "./extensions/NotionExtensions";
import { notionFidelityExtensions } from "./extensions/NotionFidelity";
import {
  createContentBlockId,
  LockedSourceComponentBlocks,
  RegistryBlockNode,
} from "./extensions/registryBlocks";
import {
  SuggestionHighlight,
  acceptedSuggestionAtRange,
  editorDocumentSource,
  isProvisionalDraftSpec,
  setSuggestionHighlights,
  suggestionDecisionHoldsHistory,
  suggestionHighlightKey,
  type SuggestionHighlightSpec,
} from "./extensions/SuggestionHighlight";
import { TablePresentation } from "./extensions/TablePresentation";
import { VideoBlockIds } from "./extensions/VideoBlockIds";
import { VideoNode, type ContentVideoOptions } from "./extensions/VideoNode";
import { useFormCanvas } from "./form-canvas/form-canvas-context";
import {
  ContentFormPaste,
  type ContentFormPasteOptions,
} from "./form-inline/content-form-paste";
import {
  getImageFiles,
  getAudioFiles,
  getVideoFiles,
  hasAudioFiles,
  hasImageFiles,
  hasVideoFiles,
  audioUploadErrorMessage,
  completeImageFileUpload,
  createMediaUploadId,
  ImagePersistenceError,
  ImageRenderError,
  ImageStorageUnavailableError,
  imageUploadErrorMessage,
  uploadAudioFile,
  uploadImageFile,
  waitForRenderedImage,
  uploadVideoFile,
  videoUploadErrorMessage,
} from "./image-upload";
import {
  commitImageUploadPreview,
  failedImageUploadId,
  failImageUploadPreview,
  hasAnyImageUploadPreview,
  hasImageUploadPreview,
  holdImageUploadPreview,
  isFailedImageUploadId,
  noteImageUploadBlockRemoved,
  releaseImageUploadPreview,
  releaseImageUploadPreviewsFor,
  startImageUploadPreview,
  waitForImageUploadsToSettle,
  wasImageUploadBlockRemoved,
} from "./image-upload-previews";
import { InteractiveHtmlContext } from "./interactive-html/interactive-html-context";
import {
  LinkCardPaste,
  type LinkCardPasteContext,
  type LinkCardPasteOptions,
} from "./link-card/link-card-paste";
import { LinkHoverPreview } from "./LinkHoverPreview";
import {
  LIVE_BODY_PARITY_QUIET_MS,
  measureLiveBodyParity,
  reportLiveBodyParity,
} from "./live-body-parity";
import { usePageChecksActions } from "./page-checks/page-checks-context";
import { PageCheckMarks } from "./page-checks/PageCheckMarks";
import { imageDisplaySrc } from "./private-media-src";
import { SlashCommandMenu } from "./SlashCommandMenu";
import {
  expandColumnSpans,
  isSpreadsheetPicture,
  parseSpreadsheetText,
  spreadsheetTableSlice,
  spreadsheetTextForSlice,
} from "./spreadsheet-clipboard";
import { StaticDocumentBody } from "./StaticDocumentBody";
import { suggestionPlacements } from "./suggestion-placement";
import { caretAfterPageSwap } from "./suggestions/keep-caret";
import {
  resolveSuggestionPresentationRange,
  type SuggestionPresentationTransition,
} from "./suggestions/presentation-rebase";
import {
  isSuggestingEdits,
  SuggestingReadOnlyBlocks,
} from "./suggestions/read-only-blocks";
import { ContentTableView, contentTableColumnSizing } from "./table-view";
import { TableHoverControls } from "./TableHoverControls";
import { useTurnCollectionIntoTable } from "./use-turn-collection-into-table";
import { useTurnTableIntoCollection } from "./use-turn-table-into-collection";
import { WidgetLoadDiagnostic } from "./WidgetLoadDiagnostic";

function compareDocumentBodyRevisions(
  first: string,
  second: string,
): number | null {
  const firstMatch = /^body:(0|[1-9]\d*):/.exec(first);
  const secondMatch = /^body:(0|[1-9]\d*):/.exec(second);
  if (!firstMatch || !secondMatch) return null;
  return Number(firstMatch[1]) - Number(secondMatch[1]);
}

export const EmptyLineParagraph = TiptapNode.create({
  name: "paragraph",

  priority: 1000,

  group: "block",
  content: "inline*",

  parseHTML() {
    return [{ tag: "p" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["p", mergeAttributes(HTMLAttributes), 0];
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any, parent: any, index: number) {
          if (node.childCount === 0) {
            state.write("&nbsp;");
            state.closeBlock(node);
            return;
          }

          defaultMarkdownSerializer.nodes.paragraph(state, node, parent, index);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            for (const p of element.querySelectorAll("p")) {
              if (
                p.childNodes.length === 1 &&
                p.firstChild?.nodeType === 3 &&
                p.firstChild.textContent === "\u00A0"
              ) {
                p.innerHTML = "";
              }
            }
          },
        },
      },
    };
  },
});

const MARKDOWN_PATTERNS = [
  /^#{1,6}\s+\S/m, // headings
  /^\s*[-*+]\s+\S/m, // unordered lists
  /^\s*\d+\.\s+\S/m, // ordered lists
  /^\s*[-*_]{3,}\s*$/m, // horizontal rules
  /^\s*>\s+\S/m, // blockquotes
  /^\s*```/m, // code fences
  /^\s*- \[[ x]\]\s/m, // task lists
  /\|.+\|.+\|/m, // tables
];

function hasDelimitedText(text: string, delimiter: string): boolean {
  let start = -1;
  for (let index = 0; index <= text.length - delimiter.length; index++) {
    if (text.slice(index, index + delimiter.length) !== delimiter) continue;

    const before = text[index - 1];
    const after = text[index + delimiter.length];
    if (start === -1) {
      if ((!before || /[\s([{"']/.test(before)) && after && !/\s/.test(after)) {
        start = index;
      }
      continue;
    }

    if (index > start + delimiter.length && before && !/\s/.test(before)) {
      return true;
    }
  }
  return false;
}

function hasMarkdownLink(text: string): boolean {
  let labelStart = -1;
  let destinationStart = -1;

  for (let index = 0; index < text.length; index++) {
    if (destinationStart !== -1) {
      if (text[index] === ")" && index > destinationStart + 2) return true;
      continue;
    }
    if (text[index] === "[") {
      labelStart = index;
      continue;
    }
    if (
      labelStart !== -1 &&
      text[index] === "]" &&
      text[index + 1] === "(" &&
      index > labelStart + 1
    ) {
      destinationStart = index;
      index++;
    }
  }
  return false;
}

function hasUnambiguousBlockMarkdown(text: string): boolean {
  if (/^\s*[-*_]{3,}\s*$/m.test(text)) return true;
  if (/^\s*```[^\n]*\n[\s\S]*^\s*```\s*$/m.test(text)) return true;
  if (/^\s*- \[[ x]\]\s+\S/m.test(text)) return true;
  if (/^\s*\|?.+\|.+\|?\s*\n\s*\|?\s*:?-{3,}/m.test(text)) return true;

  let listLines = 0;
  let quoteLines = 0;
  for (const line of text.split("\n")) {
    if (/^\s*(?:[-*+]\s+|\d+\.\s+)\S/.test(line)) listLines++;
    if (/^\s*>\s+\S/.test(line)) quoteLines++;
    if (listLines >= 2 || quoteLines >= 2) return true;
  }
  return false;
}

function looksLikeMarkdown(text: string): boolean {
  let matches = 0;
  for (const pattern of MARKDOWN_PATTERNS) {
    if (pattern.test(text)) {
      matches++;
      if (matches >= 2) return true;
    }
  }
  if (
    matches === 1 &&
    (/^#{1,6}\s+\S/m.test(text) || hasUnambiguousBlockMarkdown(text))
  )
    return true;
  return (
    hasDelimitedText(text, "**") ||
    hasDelimitedText(text, "*") ||
    hasMarkdownLink(text)
  );
}

export function parseMarkdownClipboardSlice(
  editor: CoreEditor,
  text: string,
  context: ResolvedPos = editor.state.selection.$from,
): Slice | null {
  if (!looksLikeMarkdown(text)) return null;

  const doc = editor.schema.nodeFromJSON(nfmToDoc(text));
  const container = document.createElement("div");
  container.appendChild(
    DOMSerializer.fromSchema(editor.schema).serializeFragment(doc.content),
  );
  return ProseMirrorDOMParser.fromSchema(editor.schema).parseSlice(container, {
    context,
  });
}

function parsePlainTextClipboardSlice(
  editor: CoreEditor,
  text: string,
  context: ResolvedPos,
): Slice {
  const container = document.createElement("div");
  const serializer = DOMSerializer.fromSchema(editor.schema);
  const marks = context.marks();
  text.split(/(?:\r\n?|\n)+/).forEach((block) => {
    const paragraph = container.appendChild(document.createElement("p"));
    if (block) {
      paragraph.appendChild(
        serializer.serializeNode(editor.schema.text(block, marks)),
      );
    }
  });
  return ProseMirrorDOMParser.fromSchema(editor.schema).parseSlice(container, {
    preserveWhitespace: true,
    context,
  });
}

function dispatchLiteralPaste(view: EditorView, slice: Slice): void {
  const from = view.state.selection.from;
  const insertion = view.state.tr
    .replaceSelection(slice)
    .scrollIntoView()
    .setMeta("paste", true)
    .setMeta("uiEvent", "paste");
  const expected = insertion.doc;
  const before = view.state.doc;
  view.dispatch(insertion);
  // A filter refused the paste (for example into a block that is read-only
  // while suggesting); retrying it as a raw range would insert it anyway.
  if (view.state.doc === before) return;

  if (!view.state.doc.eq(expected)) {
    view.dispatch(
      view.state.tr
        .replaceRange(from, view.state.selection.from, slice)
        .setMeta("addToHistory", false),
    );
  }
}

// A table for cells copied as tab-separated text. Suggesting can't add a
// table, so while suggesting the cells paste as text.
function spreadsheetTable(editor: CoreEditor, text: string): Slice | null {
  if (isSuggestingEdits(editor.state)) return null;
  const rows = parseSpreadsheetText(text);
  return rows && spreadsheetTableSlice(editor.schema, rows);
}

const MarkdownPasteDetection = Extension.create({
  name: "markdownPasteDetection",
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: new PluginKey("markdownPasteDetection"),
        props: {
          transformPastedHTML: expandColumnSpans,
          clipboardTextParser(text, _context, plainText) {
            if (!plainText) {
              const table = spreadsheetTable(editor, text);
              if (table) return table;
              const markdown = parseMarkdownClipboardSlice(
                editor,
                text,
                _context,
              );
              if (markdown) return markdown;
            }
            return parsePlainTextClipboardSlice(editor, text, _context);
          },
          // A copied table, or cells of one, goes out as tab-separated text,
          // which spreadsheets paste as cells; anything else as Markdown.
          // This is the only copy serializer: tiptap-markdown's own copy
          // transform is off, since its plugin would run ahead of this one.
          clipboardTextSerializer(slice) {
            const { serializer } = (
              editor.storage as unknown as {
                markdown: {
                  serializer: { serialize(content: Fragment): string };
                };
              }
            ).markdown;
            return (
              spreadsheetTextForSlice(slice, editor.schema) ??
              serializer.serialize(slice.content)
            );
          },
          handlePaste(view, event) {
            const context = view.state.selection.$from;
            const input = (
              view as unknown as {
                input?: { shiftKey: boolean; lastKeyCode: number | null };
              }
            ).input;
            const isPlainTextPaste =
              input?.shiftKey === true && input.lastKeyCode !== 45;
            if (isPlainTextPaste || context.parent.type.spec.code) return false;

            const clipboardData = event.clipboardData;
            if (!clipboardData) return false;

            const html = clipboardData.getData("text/html");
            const plainText = clipboardData.getData("text/plain");

            // Cells copied as text alone. ProseMirror's table plugin fills a
            // table at the caret from the table clipboardTextParser made;
            // anywhere else the table goes in literally, so Markdown paste
            // rules leave the cells' text as it was.
            const table = html ? null : spreadsheetTable(editor, plainText);
            if (table) {
              if (isInTable(view.state)) return false;
              event.preventDefault();
              dispatchLiteralPaste(view, table);
              return true;
            }

            if (!html && plainText && !looksLikeMarkdown(plainText)) {
              const slice = parsePlainTextClipboardSlice(
                editor,
                plainText,
                context,
              );
              event.preventDefault();
              dispatchLiteralPaste(view, slice);
              return true;
            }

            if (!html || !plainText || !looksLikeMarkdown(plainText)) {
              return false;
            }

            const div = new DOMParser().parseFromString(html, "text/html").body;
            const hasRichStructure = div.querySelector(
              "h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, table, a, strong, b, em, i, u, s, code, img, picture, video, audio, iframe, object, embed, svg",
            );
            const wrapper = div.firstElementChild;
            const isCodeWrapper =
              div.childElementCount === 1 &&
              wrapper?.tagName === "PRE" &&
              wrapper.childElementCount === 1 &&
              wrapper.firstElementChild?.tagName === "CODE";

            if (hasRichStructure && !isCodeWrapper) {
              if (div.querySelector("code")) {
                const protectedCode: string[] = [];
                div.querySelectorAll("code").forEach((code) => {
                  const protectTextNodes = (node: Node) => {
                    for (const child of Array.from(node.childNodes)) {
                      if (child.nodeType === Node.TEXT_NODE) {
                        const text = child.textContent ?? "";
                        if (!text) continue;
                        const index = protectedCode.push(text) - 1;
                        child.textContent = `\uE000${index}\uE001`;
                      } else {
                        protectTextNodes(child);
                      }
                    }
                  };
                  protectTextNodes(code);
                });
                const parsed = ProseMirrorDOMParser.fromSchema(
                  editor.schema,
                ).parseSlice(div, { context });
                const restoreCode = (fragment: Fragment): Fragment =>
                  Fragment.fromArray(
                    fragment.content.map((node) => {
                      if (!node.isText)
                        return node.copy(restoreCode(node.content));
                      const text = node.text?.replace(
                        /\uE000(\d+)\uE001/g,
                        (_, index: string) =>
                          protectedCode[Number(index)] ?? "",
                      );
                      return text === node.text
                        ? node
                        : editor.schema.text(text ?? "", node.marks);
                    }),
                  );
                const slice = new Slice(
                  restoreCode(parsed.content),
                  parsed.openStart,
                  parsed.openEnd,
                );
                event.preventDefault();
                dispatchLiteralPaste(view, slice);
                return true;
              }
              return false;
            }

            const slice = parseMarkdownClipboardSlice(
              editor,
              plainText,
              context,
            );
            if (!slice) return false;

            event.preventDefault();
            view.dispatch(
              view.state.tr
                .replaceSelection(slice)
                .scrollIntoView()
                .setMeta("paste", true)
                .setMeta("uiEvent", "paste"),
            );
            return true;
          },
        },
      }),
    ];
  },
});

const ARROW_REPLACEMENTS: [string, string][] = [
  ["->", "→"],
  ["<-", "←"],
  ["=>", "⇒"],
];

const TypographyReplacements = Extension.create({
  name: "typographyReplacements",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("typographyReplacements"),
        props: {
          handleTextInput(view, from, to, text) {
            const { state } = view;
            // Code keeps what was typed: `-->` is a Mermaid edge, not an arrow.
            const $from = state.doc.resolve(from);
            if (
              $from.parent.type.spec.code ||
              $from.marks().some((mark) => mark.type.spec.code)
            )
              return false;
            for (const [trigger, replacement] of ARROW_REPLACEMENTS) {
              const lastChar = trigger[trigger.length - 1];
              if (text !== lastChar) continue;
              const prefix = trigger.slice(0, -1);
              const start = from - prefix.length;
              if (start < 0) continue;
              const before = state.doc.textBetween(start, from, "");
              if (before !== prefix) continue;
              view.dispatch(state.tr.insertText(replacement, start, to));
              return true;
            }
            return false;
          },
        },
      }),
    ];
  },
});

const SelectAllDocument = Extension.create({
  name: "selectAllDocument",
  addKeyboardShortcuts() {
    return {
      "Mod-a": ({ editor }) => {
        const { state, view } = editor;
        view.dispatch(state.tr.setSelection(new AllSelection(state.doc)));
        return true;
      },
    };
  },
});

const JoinFirstBodyBlockToTitle = Extension.create<{
  onJoinTitle?: (text: string) => void;
}>({
  name: "joinFirstBodyBlockToTitle",

  addOptions() {
    return {
      onJoinTitle: undefined,
    };
  },

  addKeyboardShortcuts() {
    const joinFirstBodyBlock = ({ editor }: { editor: CoreEditor }) => {
      const { state, view } = editor;
      const { doc, selection } = state;
      if (!selection.empty) return false;

      const { $from } = selection;
      const firstBlock = doc.firstChild;
      if (
        !firstBlock ||
        $from.depth !== 1 ||
        $from.before() !== 0 ||
        !$from.parent.isTextblock ||
        $from.parentOffset !== 0
      ) {
        return false;
      }

      const text = firstBlock.textContent.trim();
      if (!text) {
        setTimeout(() => this.options.onJoinTitle?.(""), 0);
        return true;
      }

      const paragraph = state.schema.nodes.paragraph;
      const tr =
        doc.childCount === 1 && paragraph
          ? state.tr.replaceWith(0, firstBlock.nodeSize, paragraph.create())
          : state.tr.delete(0, firstBlock.nodeSize);
      view.dispatch(tr.scrollIntoView());
      setTimeout(() => this.options.onJoinTitle?.(text), 0);
      return true;
    };

    return {
      Backspace: joinFirstBodyBlock,
      Delete: joinFirstBodyBlock,
    };
  },
});

const NotionBlockquote = Blockquote.extend({
  addInputRules() {
    return [];
  },
});

const DEFAULT_EMPTY_BLOCK_PLACEHOLDER = "Press ‘/’ for commands";

const CONTENT_RECENT_EDIT_TTL_MS = 6_000;
const RECENT_EDIT_MARKER_WIDTH = 2;
const RECENT_EDIT_MIN_MARKER_HEIGHT = 18;

type EditorCoordinateRect = Pick<DOMRect, "left" | "top" | "bottom">;

export function getRecentEditPresenceMarkerRect(
  anchor: EditorCoordinateRect,
): DOMRect {
  return new DOMRect(
    anchor.left,
    anchor.top,
    RECENT_EDIT_MARKER_WIDTH,
    Math.max(RECENT_EDIT_MIN_MARKER_HEIGHT, anchor.bottom - anchor.top),
  );
}

const LIST_ITEM_MARKERS: ReadonlyArray<[RegExp, TurnIntoTarget]> = [
  [/^[-+*]$/, "bulletedList"],
  [/^\d+[.)]$/, "numberedList"],
  [/^\[[ xX]?\]$/, "todoList"],
  [/^[|"]$/, "quote"],
];

function turnBlockByMarker(view: EditorView, from: number, text: string) {
  const { selection } = view.state;
  const { $from } = selection;
  if (text !== " " || !selection.empty || $from.parent.type.spec.code) {
    return false;
  }
  const marker = view.state.doc.textBetween($from.start(), from);
  const item = selectedListItem(selection);
  const target = item
    ? LIST_ITEM_MARKERS.find(([pattern]) => pattern.test(marker))?.[1]
    : $from.parent.type.name === "paragraph" && /^\d+\)$/.test(marker)
      ? "numberedList"
      : undefined;
  if (
    !target ||
    (item && currentTurnIntoTarget(item.node, $from.node(-2)) === target)
  ) {
    return false;
  }
  const tr = view.state.tr.delete($from.start(), from);
  const turned = item
    ? turnSelectedListItemInto(tr, target)
    : turnBlockInto(tr, $from.before(), target);
  if (!turned) return false;
  const $caret = tr.selection.$from;
  if ($caret.depth >= 3 && isListItem($caret.node(-1))) {
    const start = Number.parseInt(marker, 10);
    const list = $caret.node(-2);
    if (
      list.type.name === "orderedList" &&
      $caret.index(-2) === 0 &&
      start > 1
    ) {
      tr.setNodeAttribute($caret.before(-2), "start", start);
    }
    if (/x/i.test(marker) && "checked" in $caret.node(-1).attrs) {
      tr.setNodeAttribute($caret.before(-1), "checked", true);
    }
  }
  view.dispatch(tr.scrollIntoView());
  return true;
}

const NotionMarkdownShortcuts = Extension.create({
  name: "notionMarkdownShortcuts",
  priority: 1000,

  addProseMirrorPlugins() {
    const editor = this.editor;

    const readBlockShortcut = (
      view: EditorView,
      from: number,
      text: string,
    ) => {
      if (!view.state.selection.empty) return null;

      const { $from } = view.state.selection;
      // A Toggle's title is its own line, not a block to turn into another.
      if (
        !$from.parent.isTextblock ||
        $from.parent.type.spec.code ||
        $from.parent.type.name === TOGGLE_TITLE_NODE
      ) {
        return null;
      }

      const blockStart = $from.start();
      const textBeforeCursor = view.state.doc.textBetween(blockStart, from);
      const quoteMarkers = new Set([">", "|", '"']);
      const marker =
        text === " " && quoteMarkers.has(textBeforeCursor)
          ? textBeforeCursor
          : textBeforeCursor === "" &&
              text.endsWith(" ") &&
              quoteMarkers.has(text.trim())
            ? text.trim()
            : null;

      if (!marker) return null;

      return {
        marker,
        blockFrom: $from.before(),
        blockTo: $from.after(),
      };
    };

    return [
      new Plugin({
        key: new PluginKey("notionMarkdownShortcuts"),
        props: {
          handleTextInput(view, from, _to, text) {
            if (turnBlockByMarker(view, from, text)) return true;
            const shortcut = readBlockShortcut(view, from, text);
            if (!shortcut) return false;

            const { schema } = view.state;
            const paragraph = schema.nodes.paragraph;
            if (!paragraph) return false;

            if (shortcut.marker === ">") {
              const toggle = schema.nodes.notionToggle as NodeType | undefined;
              const title = schema.nodes[TOGGLE_TITLE_NODE] as
                | NodeType
                | undefined;
              if (!toggle || !title) return false;

              // In a list the item leaves the list and becomes the Toggle.
              const item = view.state.selection.$from.node(-1);
              if (["listItem", "taskItem"].includes(item.type.name)) {
                editor.commands.liftListItem(item.type.name);
              }

              // The text after the marker becomes the title, as in Notion.
              const { $from } = view.state.selection;
              const tr = view.state.tr.replaceWith(
                $from.before(),
                $from.after(),
                toggle.create(
                  {
                    open: true,
                    headingLevel:
                      $from.parent.type.name === "heading"
                        ? ($from.parent.attrs.level as number)
                        : null,
                  },
                  title.create(
                    null,
                    $from.parent.content.cut($from.parentOffset),
                  ),
                ),
              );
              tr.setSelection(
                Selection.near(tr.doc.resolve($from.before() + 2)),
              );
              view.dispatch(tr.scrollIntoView());
              return true;
            }

            const blockquote = schema.nodes.blockquote;
            if (!blockquote) return false;

            const { $from } = view.state.selection;
            const tr = view.state.tr.replaceWith(
              shortcut.blockFrom,
              shortcut.blockTo,
              blockquote.create(
                null,
                paragraph.create(
                  null,
                  $from.parent.content.cut($from.parentOffset),
                ),
              ),
            );
            tr.setSelection(
              Selection.near(tr.doc.resolve(shortcut.blockFrom + 2)),
            );
            view.dispatch(tr.scrollIntoView());
            return true;
          },
        },
      }),
    ];
  },
});

const CustomTable = BaseTable.extend({
  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      // Escape leaves the editor (`contentEditorEscape`), and Tab can't leave a
      // table, so from a cell's text the first Escape only selects the cell.
      Escape: ({ editor }) => {
        const { selection } = editor.state;
        if (selection instanceof CellSelection) return false;
        const $cell = cellAround(selection.$from);
        if (!$cell) return false;
        editor.view.dispatch(
          editor.state.tr.setSelection(
            CellSelection.create(editor.state.doc, $cell.pos),
          ),
        );
        return true;
      },
    };
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      headerRow: {
        default: false,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-header-row") === "true",
        renderHTML: (attributes: Record<string, any>) =>
          attributes.headerRow ? { "data-header-row": "true" } : {},
      },
      headerColumn: {
        default: false,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-header-column") === "true",
        renderHTML: (attributes: Record<string, any>) =>
          attributes.headerColumn ? { "data-header-column": "true" } : {},
      },
      fitPageWidth: {
        default: false,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-fit-page-width") === "true",
        renderHTML: (attributes: Record<string, any>) =>
          attributes.fitPageWidth ? { "data-fit-page-width": "true" } : {},
      },
      colMeta: {
        default: null,
        parseHTML: () => null,
        renderHTML: () => ({}),
      },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          state.inTable = true;
          node.forEach((row: any, _p: number, i: number) => {
            state.write("| ");
            row.forEach((col: any, _p: number, j: number) => {
              if (j) {
                state.write(" | ");
              }
              col.forEach((child: any, _offset: number, index: number) => {
                if (index > 0) state.write("<br>");

                if (child.type.name === "image") {
                  const src = child.attrs.src || "";
                  const alt = child.attrs.alt || "";
                  const title = child.attrs.title || "";
                  const escapedTitle = title
                    ? ` "${title.replace(/"/g, '\\"')}"`
                    : "";
                  state.write(
                    `![${state.esc(alt)}](${state.esc(src)}${escapedTitle})`,
                  );
                } else if (child.isTextblock) {
                  const oldWrite = state.write;
                  state.write = function (str?: string) {
                    if (str === undefined) {
                      oldWrite.call(this);
                    } else {
                      oldWrite.call(this, str.replace(/\n/g, "<br>"));
                    }
                  };
                  state.renderInline(child);
                  state.write = oldWrite;
                } else {
                  state.write(
                    state.esc(child.textContent || "").replace(/\n/g, " "),
                  );
                }
              });
            });
            state.write(" |");
            state.ensureNewLine();

            if (i === 0) {
              const delimiterRow = Array.from({ length: row.childCount })
                .map(() => "---")
                .join(" | ");
              state.write(`| ${delimiterRow} |`);
              state.ensureNewLine();
            }
          });
          state.closeBlock(node);
          state.inTable = false;
        },
        parse: {},
      },
    };
  },
  addProseMirrorPlugins() {
    // Ahead of Table's own `columnResizing`, whose mousedown starts a drag.
    return [contentTableColumnSizing(), ...(this.parent?.() ?? [])];
  },
});

const NotionTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...tableAlignmentAttribute };
  },
  // Header cells rendered as <td> before they were <th>, and clipboards may
  // still hold those. The higher priority puts this rule before tableCell's.
  parseHTML() {
    return [
      { tag: "td.content-table-header-cell", priority: 60 },
      ...(this.parent?.() ?? []),
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "th",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: "content-table-header-cell",
      }),
      0,
    ];
  },
});

const tableAlignmentAttribute = {
  textAlign: {
    default: null,
    parseHTML: (element: HTMLElement) => element.getAttribute("data-alignment"),
    renderHTML: (attributes: Record<string, unknown>) =>
      attributes.textAlign ? { "data-alignment": attributes.textAlign } : {},
  },
};

const NotionTableCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...tableAlignmentAttribute };
  },
});

function getNodeChildren(node: ProseMirrorNode | null | undefined) {
  const children: ProseMirrorNode[] = [];
  node?.forEach((child) => children.push(child));
  return children;
}

function isTableHeaderNode(cell: ProseMirrorNode | undefined) {
  return cell?.type.name === "tableHeader";
}

function normalizeTableHeaderCells(
  table: ProseMirrorNode,
  tableCellType: ProseMirrorNode["type"],
  tableHeaderType: ProseMirrorNode["type"],
) {
  const rows = getNodeChildren(table);
  if (rows.length === 0) return table;

  const firstRowCells = getNodeChildren(rows[0]);
  const hasHeaderRow =
    firstRowCells.length > 0 && firstRowCells.every(isTableHeaderNode);
  const hasHeaderColumn = rows.every((row) =>
    isTableHeaderNode(getNodeChildren(row)[0]),
  );
  let changed = false;

  const normalizedRows = rows.map((row, rowIndex) => {
    const cells = getNodeChildren(row);
    let rowChanged = false;
    const normalizedCells = cells.map((cell, columnIndex) => {
      const targetType =
        (hasHeaderRow && rowIndex === 0) ||
        (hasHeaderColumn && columnIndex === 0)
          ? tableHeaderType
          : tableCellType;

      if (cell.type === targetType) return cell;

      changed = true;
      rowChanged = true;
      return targetType.create(cell.attrs, cell.content, cell.marks);
    });

    return rowChanged ? row.copy(Fragment.fromArray(normalizedCells)) : row;
  });

  // Saved tables keep their headers only in these attributes, so update them
  // whenever they no longer produce the header cells, e.g. after a header
  // toggle or after deleting the header row.
  const isHeaderAt = (
    headerRow: boolean,
    headerColumn: boolean,
    rowIndex: number,
    columnIndex: number,
  ) => (headerRow && rowIndex === 0) || (headerColumn && columnIndex === 0);
  const savedHeaderRow = table.attrs.headerRow === true;
  const savedHeaderColumn = table.attrs.headerColumn === true;
  const attrsMatchCells = rows.every((row, rowIndex) =>
    getNodeChildren(row).every(
      (_cell, columnIndex) =>
        isHeaderAt(savedHeaderRow, savedHeaderColumn, rowIndex, columnIndex) ===
        isHeaderAt(hasHeaderRow, hasHeaderColumn, rowIndex, columnIndex),
    ),
  );

  if (!changed && attrsMatchCells) return table;

  const content = changed ? Fragment.fromArray(normalizedRows) : table.content;
  return attrsMatchCells
    ? table.copy(content)
    : table.type.create(
        {
          ...table.attrs,
          headerRow: hasHeaderRow,
          headerColumn: hasHeaderColumn,
        },
        content,
        table.marks,
      );
}

const normalizeTableHeadersPluginKey = new PluginKey("normalizeTableHeaders");

function buildNormalizeTableHeadersTransaction(state: CoreEditor["state"]) {
  const tableCellType = state.schema.nodes.tableCell;
  const tableHeaderType = state.schema.nodes.tableHeader;
  if (!tableCellType || !tableHeaderType) return null;

  let transaction = state.tr;
  let changed = false;

  state.doc.descendants((node, pos) => {
    if (node.type.name !== "table") return true;

    const normalizedTable = normalizeTableHeaderCells(
      node,
      tableCellType,
      tableHeaderType,
    );
    if (normalizedTable !== node) {
      // When only the header attributes change, keep the cells, and the
      // selection inside them, in place.
      transaction =
        normalizedTable.content === node.content
          ? transaction.setNodeMarkup(
              transaction.mapping.map(pos),
              undefined,
              normalizedTable.attrs,
            )
          : transaction.replaceWith(
              transaction.mapping.map(pos),
              transaction.mapping.map(pos + node.nodeSize),
              normalizedTable,
            );
      changed = true;
    }

    return false;
  });

  return changed
    ? transaction
        .setMeta(normalizeTableHeadersPluginKey, true)
        .setMeta(EDITOR_NON_EDIT_META, true)
    : null;
}

function dispatchNormalizeTableHeaders(view: EditorView) {
  const transaction = buildNormalizeTableHeadersTransaction(view.state);
  if (transaction) {
    view.dispatch(transaction);
  }
}

const NormalizeTableHeaders = Extension.create({
  name: "normalizeTableHeaders",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: normalizeTableHeadersPluginKey,
        appendTransaction(transactions, _oldState, newState) {
          if (
            transactions.some((transaction) =>
              transaction.getMeta(normalizeTableHeadersPluginKey),
            ) ||
            !transactions.some((transaction) => transaction.docChanged)
          ) {
            return null;
          }

          return buildNormalizeTableHeadersTransaction(newState);
        },
        view(view) {
          let destroyed = false;

          queueMicrotask(() => {
            if (!destroyed) {
              dispatchNormalizeTableHeaders(view);
            }
          });

          return {
            destroy() {
              destroyed = true;
            },
          };
        },
      }),
    ];
  },
});

const normalizeTableAlignmentPluginKey = new PluginKey(
  "normalizeTableAlignment",
);

const NormalizeTableAlignment = Extension.create({
  name: "normalizeTableAlignment",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: normalizeTableAlignmentPluginKey,
        appendTransaction(transactions, oldState, newState) {
          if (
            transactions.some((transaction) =>
              transaction.getMeta(normalizeTableAlignmentPluginKey),
            ) ||
            !transactions.some((transaction) => transaction.docChanged)
          ) {
            return null;
          }

          const previousTables = new Map<number, ProseMirrorNode>();
          oldState.doc.descendants((node, position) => {
            if (node.type.name !== "table") return true;
            let mappedPosition = position;
            for (const transaction of transactions) {
              const mapped = transaction.mapping.mapResult(mappedPosition, 1);
              if (mapped.deleted) return false;
              mappedPosition = mapped.pos;
            }
            previousTables.set(mappedPosition, node);
            return false;
          });

          let transaction = newState.tr;
          let changed = false;
          newState.doc.descendants((table, position) => {
            if (table.type.name !== "table") return true;
            const previous = previousTables.get(position);
            if (!previous || table.childCount <= previous.childCount)
              return false;

            const previousRows = getNodeChildren(previous);
            const previousRowSet = new Set(previousRows);
            const alignments = getNodeChildren(previousRows[0]).map(
              (_cell, columnIndex) => {
                const alignment =
                  previousRows[0].maybeChild(columnIndex)?.attrs.textAlign;
                if (
                  alignment !== "left" &&
                  alignment !== "center" &&
                  alignment !== "right"
                )
                  return null;
                return previousRows.every(
                  (row) =>
                    row.maybeChild(columnIndex)?.attrs.textAlign === alignment,
                )
                  ? alignment
                  : null;
              },
            );
            if (alignments.every((alignment) => alignment === null))
              return false;

            let tableChanged = false;
            const rows = getNodeChildren(table).map((row) => {
              if (previousRowSet.has(row)) return row;
              let rowChanged = false;
              const cells = getNodeChildren(row).map((cell, columnIndex) => {
                const alignment = alignments[columnIndex];
                if (cell.attrs.textAlign || !alignment || cell.textContent)
                  return cell;
                rowChanged = true;
                return cell.type.create(
                  { ...cell.attrs, textAlign: alignment },
                  cell.content,
                  cell.marks,
                );
              });
              if (!rowChanged) return row;
              tableChanged = true;
              return row.copy(Fragment.fromArray(cells));
            });
            if (!tableChanged) return false;
            transaction = transaction.replaceWith(
              position,
              position + table.nodeSize,
              table.copy(Fragment.fromArray(rows)),
            );
            changed = true;
            return false;
          });

          return changed
            ? transaction.setMeta(normalizeTableAlignmentPluginKey, true)
            : null;
        },
      }),
    ];
  },
});

function pendingNativeSuggestionSelection(
  view: EditorView,
  specs: SuggestionHighlightSpec[],
):
  | { status: "not-applicable" }
  | { status: "unmappable"; error: unknown }
  | { status: "mapped"; selection: TextSelection } {
  const native = view.dom.ownerDocument.getSelection();
  if (
    !view.editable ||
    !view.hasFocus() ||
    !native ||
    native.isCollapsed ||
    native.rangeCount !== 1 ||
    !native.anchorNode?.isConnected ||
    !native.focusNode?.isConnected ||
    !view.dom.contains(native.anchorNode) ||
    !view.dom.contains(native.focusNode) ||
    [native.anchorNode, native.focusNode].some((node) =>
      (node instanceof Element ? node : node.parentElement)?.closest(
        '[contenteditable="false"], [data-suggestion-edit-boundary]',
      ),
    )
  )
    return { status: "not-applicable" };
  try {
    const anchor = view.posAtDOM(native.anchorNode, native.anchorOffset);
    const head = view.posAtDOM(native.focusNode, native.focusOffset);
    if (
      ![anchor, head].every(
        (position) =>
          Number.isInteger(position) &&
          position >= 0 &&
          position <= view.state.doc.content.size,
      ) ||
      anchor === head ||
      (view.state.selection.anchor === anchor &&
        view.state.selection.head === head) ||
      !view.state.doc.resolve(anchor).parent.inlineContent ||
      !view.state.doc.resolve(head).parent.inlineContent ||
      !specs.some(
        (spec) =>
          spec.editableText &&
          Math.min(anchor, head) < spec.to &&
          Math.max(anchor, head) > spec.from,
      )
    )
      return { status: "not-applicable" };
    return {
      status: "mapped",
      selection: TextSelection.create(view.state.doc, anchor, head),
    };
  } catch (error) {
    return { status: "unmappable", error };
  }
}

export interface VisualEditorSuggestion {
  id: string;
  kind:
    | "insert_text"
    | "delete_text"
    | "replace_text"
    | "add_text_block"
    | "set_inline_mark";
  beforeText: string;
  afterText: string;
  beforePresentation?: SuggestionPresentationContext;
  afterPresentation?: SuggestionPresentationContext;
  canonicalOperation?: Parameters<typeof resolveSuggestionPresentationRange>[1];
  canonicalTransition?: SuggestionPresentationTransition;
  observedTransition?: SuggestionPresentationTransition;
  anchor: { from: number; prefix: string; suffix: string };
  settlementReadbackContent?: string | null;
  presentation: "draft" | "canonical" | "settling";
  /** Accepted but not saved yet: its words can't be edited until it is. */
  frozen?: boolean;
  unit?: string;
}

export function acceptedSuggestionRendered(
  actualMarkdown: string,
  readbackMarkdown: string,
  suggestion: VisualEditorSuggestion,
) {
  const afterSource = suggestion.afterPresentation?.source;
  const beforeSource = suggestion.beforePresentation?.source;
  if (afterSource === undefined || beforeSource === undefined) return false;
  const actual = canonicalizeNfm(actualMarkdown);
  const readback = canonicalizeNfm(readbackMarkdown);
  const before = canonicalizeNfm(beforeSource);
  return readback !== before && actual === readback;
}

export function acceptedSuggestionReadbackOutdated(
  actualMarkdown: string,
  readbackMarkdown: string,
  suggestion: VisualEditorSuggestion,
) {
  const beforeSource = suggestion.beforePresentation?.source;
  if (beforeSource === undefined) return false;
  const actual = canonicalizeNfm(actualMarkdown);
  return (
    actual !== canonicalizeNfm(beforeSource) &&
    actual !== canonicalizeNfm(readbackMarkdown)
  );
}

export function canProjectAcceptedSuggestion(
  suggestion: VisualEditorSuggestion,
) {
  return (
    suggestion.kind !== "add_text_block" &&
    !/[\r\n]/.test(suggestion.beforeText + suggestion.afterText) &&
    !suggestion.beforeText.includes("<empty-block/>") &&
    !suggestion.afterText.includes("<empty-block/>")
  );
}

function suggestionAnchorRange(
  doc: ProseMirrorNode,
  suggestion: VisualEditorSuggestion,
): { from: number; to: number } | null {
  const source = editorDocumentSource(doc);
  const rawQuote =
    suggestion.presentation === "draft"
      ? suggestion.afterText
      : suggestion.beforeText;
  const canonicalRange =
    suggestion.presentation === "canonical" && suggestion.canonicalOperation
      ? resolveSuggestionPresentationRange(
          source,
          suggestion.canonicalOperation,
          suggestion.canonicalTransition,
          suggestion.observedTransition,
        )
      : undefined;
  if (canonicalRange === null) return null;
  const anchor = canonicalRange
    ? {
        from: canonicalRange.from,
        prefix: source.slice(
          Math.max(0, canonicalRange.from - 32),
          canonicalRange.from,
        ),
        suffix: source.slice(canonicalRange.to, canonicalRange.to + 32),
      }
    : suggestion.anchor;
  const sourceFrom = anchor.from;
  const sourceTo = sourceFrom + rawQuote.length;
  const sourceMatches =
    source.slice(sourceFrom, sourceTo) === rawQuote &&
    source.slice(Math.max(0, sourceFrom - anchor.prefix.length), sourceFrom) ===
      anchor.prefix &&
    source.slice(sourceTo, sourceTo + anchor.suffix.length) === anchor.suffix;
  const sourceRangeToPm = (from: number, to: number) => {
    const mapped = suggestionFormattingSourceRange(source, from, to);
    if (!mapped) return null;
    const plain = buildDocText(doc);
    if (plain.text !== mapped.text) return null;
    if (mapped.emptyCell) {
      const emptyCells: number[] = [];
      doc.descendants((node, pos) => {
        if (
          (node.type.name === "tableCell" ||
            node.type.name === "tableHeader") &&
          node.childCount === 1 &&
          node.firstChild!.type.name === "paragraph" &&
          node.firstChild!.content.size === 0
        )
          emptyCells.push(pos + 2);
      });
      const at = emptyCells[mapped.emptyCell.index];
      return emptyCells.length === mapped.emptyCell.count && at !== undefined
        ? { from: at, to: at }
        : null;
    }
    const position = (offset: number, affinity: "left" | "right") => {
      let textOffset = 0;
      let result: number | null = null;
      let firstPosition: number | null = null;
      let finalPosition: number | null = null;
      doc.descendants((node, pos) => {
        if (!node.isText || result !== null) return;
        const size = node.text!.length;
        firstPosition ??= pos;
        const startsWithinNode =
          affinity === "left" ? offset > textOffset : offset >= textOffset;
        const endsWithinNode =
          affinity === "left"
            ? offset <= textOffset + size
            : offset < textOffset + size;
        if (startsWithinNode && endsWithinNode)
          result = pos + offset - textOffset;
        textOffset += size;
        finalPosition = pos + size;
      });
      if (result !== null) return result;
      if (offset === 0) return firstPosition;
      return offset === textOffset ? finalPosition : null;
    };
    const pmFrom = position(mapped.from, mapped.fromAffinity);
    const pmTo =
      mapped.from === mapped.to
        ? pmFrom
        : position(mapped.to, mapped.toAffinity);
    return pmFrom !== null && pmTo !== null && pmTo >= pmFrom
      ? { from: pmFrom, to: pmTo }
      : null;
  };
  const collapsedDeletionTextblock = () => {
    const draftSource = suggestion.afterPresentation?.source;
    const emptyBlock = "<empty-block/>";
    const retainsEmptyBlock =
      draftSource?.slice(sourceFrom, sourceFrom + emptyBlock.length) ===
      emptyBlock;
    if (
      suggestion.presentation !== "draft" ||
      suggestion.kind !== "delete_text" ||
      (suggestion.afterText && suggestion.afterText !== emptyBlock) ||
      !suggestion.beforeText ||
      /^\n+$/.test(suggestionAnchorText(suggestion.beforeText)) ||
      draftSource === undefined ||
      suggestion.afterPresentation?.from !== sourceFrom ||
      suggestion.afterPresentation.to !==
        sourceFrom + (retainsEmptyBlock ? emptyBlock.length : 0) ||
      suggestion.beforePresentation?.source !==
        draftSource.slice(0, sourceFrom) +
          suggestion.beforeText +
          draftSource.slice(
            sourceFrom + (retainsEmptyBlock ? emptyBlock.length : 0),
          ) ||
      suggestion.beforePresentation.from !== sourceFrom ||
      suggestion.beforePresentation.to !==
        sourceFrom + suggestion.beforeText.length
    ) {
      return null;
    }
    if (!retainsEmptyBlock && doc.childCount !== 1) return null;

    const matches: number[] = [];
    let childPos = 0;
    let sourceOffset = 0;
    doc.forEach((node) => {
      const singleBlock = doc.type.create(doc.attrs, node, doc.marks);
      const blockSource = docToNfm(singleBlock.toJSON());
      if (
        sourceOffset === sourceFrom &&
        (!retainsEmptyBlock || blockSource === emptyBlock) &&
        node.isTextblock &&
        node.content.size === 0
      ) {
        matches.push(childPos + 1);
      }
      childPos += node.nodeSize;
      sourceOffset += blockSource.length + 1;
    });
    return matches.length === 1 ? { from: matches[0]!, to: matches[0]! } : null;
  };
  const collapsedRange = collapsedDeletionTextblock();
  if (collapsedRange) return collapsedRange;
  if (sourceMatches) {
    // An empty paragraph has no text to map, so a span that opens or closes
    // with one maps the text beside it, or the place it starts when that's
    // all it holds.
    const emptyLine = "<empty-block/>";
    let mapFrom = sourceFrom;
    let mapTo = sourceTo;
    for (;;) {
      if (
        mapTo - mapFrom > emptyLine.length &&
        source.slice(mapTo - emptyLine.length - 1, mapTo) === `\n${emptyLine}`
      )
        mapTo -= emptyLine.length + 1;
      else if (
        mapTo - mapFrom > emptyLine.length &&
        source.startsWith(`${emptyLine}\n`, mapFrom)
      )
        mapFrom += emptyLine.length + 1;
      else break;
    }
    const exactRange = sourceRangeToPm(mapFrom, mapTo);
    if (exactRange) return exactRange;
  }
  const mappedSource = suggestionAnchorText(source);
  if (suggestion.kind === "set_inline_mark") {
    let from = sourceFrom;
    if (!sourceMatches) {
      const needle = anchor.prefix + rawQuote + anchor.suffix;
      const match = source.indexOf(needle);
      if (match < 0 || source.indexOf(needle, match + 1) >= 0) return null;
      from = match + anchor.prefix.length;
    }
    const mappedRange = sourceRangeToPm(from, from + rawQuote.length);
    return mappedRange && mappedRange.to > mappedRange.from
      ? mappedRange
      : null;
  }
  const startOffset =
    sourceMatches && mappedSource === buildDocText(doc, "\n", "\n").text
      ? suggestionAnchorText(source.slice(0, sourceFrom)).length
      : undefined;
  const quote = suggestionAnchorText(
    suggestion.presentation === "draft"
      ? suggestion.afterText
      : suggestion.beforeText,
  );
  const prefix =
    startOffset === undefined
      ? suggestionAnchorText(anchor.prefix)
      : mappedSource.slice(0, startOffset);
  const suffix =
    startOffset === undefined
      ? suggestionAnchorText(anchor.suffix)
      : mappedSource.slice(startOffset + quote.length);
  const from = resolveAnchorPoint(
    doc,
    { prefix, suffix: quote + suffix },
    "\n",
    "\n",
  );
  if (from === null) return null;
  if (!quote) return { from, to: from };
  const to = resolveAnchorPoint(
    doc,
    { prefix: prefix + quote, suffix },
    "\n",
    "\n",
  );
  return to !== null && to > from ? { from, to } : null;
}

export function suggestionHighlightSpec(
  doc: ProseMirrorNode,
  suggestion: VisualEditorSuggestion,
): SuggestionHighlightSpec | null {
  const retainedEmptyBlockDeletion =
    suggestion.kind === "delete_text" &&
    suggestion.afterText === "<empty-block/>";
  const beforePresentation = suggestion.beforePresentation
    ? suggestionTextPresentationForSource(
        suggestion.beforeText,
        suggestion.beforePresentation,
      )
    : undefined;
  const afterPresentation = retainedEmptyBlockDeletion
    ? []
    : suggestion.afterPresentation
      ? suggestionTextPresentationForSource(
          suggestion.afterText,
          suggestion.afterPresentation,
        )
      : undefined;
  if (beforePresentation === null || afterPresentation === null) return null;
  const range = suggestionAnchorRange(doc, suggestion);
  if (!range) return null;
  if (
    suggestion.presentation === "settling" &&
    suggestion.beforePresentation &&
    suggestion.afterPresentation &&
    acceptedSuggestionAtRange(
      doc,
      range,
      suggestion.beforePresentation,
      suggestion.afterPresentation,
    )
  )
    return null;
  if (
    suggestion.presentation === "settling" &&
    canProjectAcceptedSuggestion(suggestion)
  ) {
    return {
      suggestionId: suggestion.id,
      kind:
        suggestion.kind === "delete_text"
          ? "delete"
          : suggestion.kind === "insert_text"
            ? "insert"
            : suggestion.kind === "add_text_block"
              ? "add_block"
              : "replace",
      from: range.from,
      to: range.to,
      insertedText: suggestion.afterText,
      insertedPresentation: suggestion.afterPresentation,
      settling: true,
      settlingBeforePresentation: suggestion.beforePresentation,
      settlingAfterSource: suggestion.afterPresentation?.source,
      settlingReadbackContent: suggestion.settlementReadbackContent,
    };
  }
  if (suggestion.presentation === "draft") {
    const newLines = /^\n+$/.test(suggestionAnchorText(suggestion.afterText));
    // A code line's break is real text, so it takes a highlight. An uneditable
    // widget beside it would send Chrome's caret, typing and Backspace up a line.
    const inCode = !!doc.resolve(range.from).parent.type.spec.code;
    if (
      !inCode &&
      (newLines ||
        (afterPresentation &&
          afterPresentation.length > 0 &&
          afterPresentation.every((node) => node.type === "indent")))
    ) {
      return {
        suggestionId: suggestion.id,
        kind: "insert",
        from: range.from,
        to: range.to,
        insertedText: suggestion.afterText,
        insertedPresentation: suggestion.afterPresentation,
      };
    }
    if (!suggestion.afterText || retainedEmptyBlockDeletion) {
      return {
        suggestionId: suggestion.id,
        kind: "delete",
        from: range.from,
        to: range.to,
        deletedText: suggestion.beforeText,
        deletedPresentation: suggestion.beforePresentation,
        editableBoundary: true,
        draft: true,
      };
    }
    return {
      suggestionId: suggestion.id,
      kind: "mark",
      from: range.from,
      to: range.to,
      draft: true,
      deletedText:
        suggestion.kind === "replace_text" ? suggestion.beforeText : undefined,
      deletedPresentation:
        suggestion.kind === "replace_text"
          ? suggestion.beforePresentation
          : undefined,
      editableBoundary: suggestion.kind === "replace_text",
      editableText: true,
      lineBreak: newLines,
    };
  }
  // Removed syntax with no text, such as indentation, a list marker, or an
  // empty paragraph, is not in the document text, so it is drawn instead.
  const structuralDeletion =
    /^\n+$/.test(suggestionAnchorText(suggestion.beforeText)) ||
    (beforePresentation &&
      beforePresentation.length > 0 &&
      beforePresentation.every(
        (node) =>
          node.type === "indent" ||
          node.type === "block" ||
          (node.type === "text" && /^↵+$/.test(node.value)),
      ));
  return {
    suggestionId: suggestion.id,
    kind:
      suggestion.kind === "delete_text"
        ? "delete"
        : suggestion.kind === "replace_text"
          ? "replace"
          : suggestion.kind === "set_inline_mark"
            ? "mark"
            : suggestion.kind === "add_text_block"
              ? "add_block"
              : "insert",
    from: range.from,
    to: range.to,
    insertedText: suggestion.afterText,
    insertedPresentation: suggestion.afterPresentation,
    deletedText: structuralDeletion ? suggestion.beforeText : undefined,
    deletedPresentation: structuralDeletion
      ? suggestion.beforePresentation
      : undefined,
    ...(suggestion.kind === "replace_text"
      ? {
          replacedLinks: suggestionLinkDestinations(
            beforePresentation ??
              suggestionTextPresentation(suggestion.beforeText),
          ),
        }
      : {}),
    ...(suggestion.frozen ? { frozen: true } : {}),
    ...(suggestion.unit ? { unit: suggestion.unit } : {}),
  };
}

const SELECTION_APP_STATE_KEY = "content-selection";
const SELECTION_SYNC_DEBOUNCE_MS = 300;

function writeContentSelectionState(value: unknown) {
  const tabId = getBrowserTabId();
  const keys = [
    appStateKeyForBrowserTab(SELECTION_APP_STATE_KEY, tabId),
    SELECTION_APP_STATE_KEY,
  ];
  for (const key of keys) {
    setClientAppState(key, value, {
      keepalive: true,
      requestSource: tabId,
    }).catch(() => {});
  }
}

/**
 * Text saved elsewhere to merge into the live document, once per `key`.
 * `merge` gets the text the user has in the editor (null when it isn't
 * editable) and `canHold`, which says whether the editor can show a text. It
 * returns the text to show, or null to leave the editor as is.
 */
export interface VisualEditorExternalContent {
  key: string;
  merge: (
    live: string | null,
    canHold: (text: string) => boolean,
  ) => string | null;
}

interface VisualEditorProps {
  visitKey?: string;
  editorMountMode?: EditorMountMode;
  documentId?: string;
  contentSpaceId?: string;
  content: string;
  contentResetKey?: string | null;
  externalContent?: VisualEditorExternalContent | null;
  contentUpdatedAt?: string | null;
  contentRevision?: string | null;
  acknowledgedLocalSnapshot?: {
    value: string;
    revision: string;
    updatedAt: string;
    sequence: number;
  } | null;
  mergedLocalSave?: {
    sent: string;
    value: string;
    revision: string;
  } | null;
  collabContentRevision?: string | null;
  requestCollabSync?: () => Promise<{
    status: "synced" | "failed" | "unavailable";
  }>;
  flushCollabUpdates?: (options?: { editsSoFar?: boolean }) => Promise<boolean>;
  /** The server refused this tab's updates for good; it won't catch up. */
  collabUpdatesRefused?: boolean;
  onBaseAwareReconcile?: (result: {
    status: "merged" | "conflict" | "failed";
    content: string;
    serverContent: string;
    baseRevision: string;
    serverRevision: string;
  }) => void;
  onRemoteSnapshotChange?: (markdown: string) => void;
  /** The editor's text as just read, before it is handed on to be saved. */
  onContentRead?: ((markdown: string) => void) | undefined;
  /** Whether this tab has saved every edit made in it. */
  holdsNothingUnsaved?: ((liveMarkdown: string) => boolean) | undefined;
  /** The saved body took the place of text only the live copy had. */
  onTypingInHistory?: ((revision: string) => void) | undefined;
  /** The text a live page shows once it has loaded, before any edit here. */
  onLiveContentShown?: (markdown: string) => void;
  isEditorClean?: (liveMarkdown: string) => boolean;
  onChange: (markdown: string) => void;
  onSaveContent?: (
    markdown: string,
  ) => EditorDraftSaveResult | Promise<EditorDraftSaveResult>;
  onEscape?: () => void;
  /** Opens the import dialog for a drop that carries Markdown files. */
  onImportFiles?: (files: File[]) => void;
  ydoc?: YDoc | null;
  /** Shadow mode: compare saves with the body built from the live copy. */
  observeLiveBody?: boolean;
  /** The page saves no body; its body is the live copy. */
  bodyIsLiveCopy?: boolean;
  /**
   * The stored body is on screen in this editor's place until it draws. Read
   * when the editor mounts.
   */
  replacesStoredBody?: boolean;
  collabSynced?: boolean;
  /** The body is this browser's saved copy; the server hasn't answered yet. */
  collabFromLocalCopy?: boolean;
  awareness?: Awareness | null;
  user?: { name: string; color: string; email?: string; avatarUrl?: string };
  editable?: boolean;
  directoryWidgetEditing?: boolean;
  suggesting?: boolean;
  widgetLoadDiagnosticsActive?: boolean;
  localFileMode?: boolean;
  /**
   * Images pasted, dropped or picked into this body go to private storage
   * and load only for people who can open the page.
   */
  privateImageUploads?: boolean;
  mediaUploadsBlockedMessage?: string;
  localFilePath?: string | null;
  referenceDepth?: number;
  drawDiagrams?: boolean;
  /** Off, interactive HTML blocks show their source, with no Run. */
  drawInteractiveHtml?: boolean;
  runInteractiveHtml?: boolean;
  onComment?: (
    quotedText: string,
    offsetTop: number,
    anchor?: CommentTextAnchor,
    range?: { from: number; to: number },
    suggestionId?: string,
  ) => void;
  onSuggestEdit?:
    | ((selection: VisualEditorSelectionSnapshot | null) => void)
    | undefined;
  /** Starts a comment on a whole block, such as a video. */
  onBlockComment?: (target: CommentBlockTarget, offsetTop: number) => void;
  pageCheckMarks?: boolean;
  commentThreads?: CommentThread[];
  activeThreadId?: string | null;
  hoveredThreadId?: string | null;
  pendingHighlight?: { from: number; to: number; blockId?: string } | null;
  onActivateThread?: (threadId: string) => void;
  suggestions?: VisualEditorSuggestion[];
  acceptedDecisionReadback?: { id: string; content: string } | null;
  onAcceptedDecisionRendered?: (id: string) => void;
  onAcceptedDecisionReadbackOutdated?: (
    id: string,
    actualContent: string,
  ) => void;
  proposalDecisionReadback?: {
    generation: number;
    content: string;
    beforeContent: string;
  } | null;
  onProposalDecisionRendered?: (generation: number) => void;
  onProposalDecisionReadbackOutdated?: (
    generation: number,
    actualContent: string,
  ) => void;
  activeSuggestionId?: string | null;
  /** The suggestions decided together with the active one. */
  activeSuggestionUnitIds?: readonly string[];
  onActivateSuggestion?: (suggestionId: string) => void;
  onHoverSuggestion?: (suggestionId: string | null) => void;
  onSuggestionReplacementIntent?: (intent: {
    beforeText: string;
    afterText: string;
    startOffset: number;
    beforeMarkdown: string;
  }) => void;
  initialSelection?: VisualEditorInitialSelection | null;
  onInitialSelectionApplied?: (selection: VisualEditorInitialSelection) => void;
  onSuggestionAnchorsChange?: (suggestionIds: string[]) => void;
  showCommentIndicators?: boolean;
  emptyDocumentPlaceholder?: string | null;
  onJoinTitle?: (text: string) => void;
  onOpenNotionPageLink?: (documentId: string) => void;
  resolveNotionPageLink?: (id: string) => ContentLinkTarget | null;
  notionPageId?: string | null;
  onHistoryControllerChange?: (
    controller: VisualEditorHistoryController | null,
  ) => void;
  onHistoryStateChange?: (state: VisualEditorHistoryState) => void;
  onUndoBeforeHistory?: () => boolean;
  onRedoBeforeHistory?: () => boolean;
  onSelectionControllerChange?: (
    controller: VisualEditorSelectionController | null,
  ) => void;
  onPersistenceControllerChange?: (
    controller: VisualEditorPersistenceController | null,
  ) => void;
  blockLinks?: boolean;
  linkedBlockId?: string | null;
  linkedBlockFullScreen?: boolean;
  onFullScreenClosed?: () => void;
  publicInteractiveHtml?: PublicInteractiveHtml & { documentId: string };
  onBlockIdentityIds?: (markdown: string, ids: EditorBlockIds) => void;
  /** Receives a reader for where the editor shows suggestions' words. */
  onSuggestionPlacementsChange?: (
    read: VisualEditorSuggestionPlacements | null,
  ) => void;
}

export type VisualEditorSuggestionPlacements = (
  suggestionIds: readonly string[],
) => Record<string, SuggestionPlacement>;

export interface VisualEditorHistoryState {
  canUndo: boolean;
  canRedo: boolean;
}

export interface VisualEditorHistoryController {
  undo: () => boolean;
  redo: () => boolean;
  undoMarker: () => unknown;
  currentUndoMarker: () => unknown;
  historyPosition: () => string;
  currentHistoryPosition: () => string;
  replaceWithAuthoritativeContent: (snapshot: {
    content: string;
    contentUpdatedAt: string;
    contentRevision: string | null;
    collabContentRevision?: string | null;
  }) => boolean;
}

export interface VisualEditorSelectionSnapshot {
  anchor: number;
  head: number;
  docJson: string;
}

export type VisualEditorInitialSelection =
  | { from: number; prefix: string; suffix: string }
  | VisualEditorSelectionSnapshot;

export interface VisualEditorSelectionController {
  captureSelection: (options?: {
    includeRemembered?: boolean;
  }) => VisualEditorSelectionSnapshot | null;
  preserveSelection: (snapshot: VisualEditorSelectionSnapshot) => boolean;
  releaseSelectionPreservation: () => void;
  restoreSelection: (snapshot: VisualEditorSelectionSnapshot) => boolean;
  captureTextSelection: () => VisualEditorTextSelection | null;
  focus: (at?: VisualEditorTextSelection | null) => boolean;
}

export interface VisualEditorTextSelection {
  anchor: { prefix: string; suffix: string; startOffset: number };
  head: { prefix: string; suffix: string; startOffset: number };
}

type VisualEditorTextPoint = VisualEditorTextSelection["anchor"];

function captureVisualEditorTextSelection(
  doc: ProseMirrorNode,
  selection: Selection,
): VisualEditorTextSelection | null {
  if (!(selection instanceof TextSelection)) return null;
  const point = (position: number): VisualEditorTextPoint => {
    const { prefix, suffix, startOffset } = captureAnchor(
      doc,
      position,
      position,
    );
    return { prefix, suffix, startOffset };
  };
  return { anchor: point(selection.anchor), head: point(selection.head) };
}

function resolveVisualEditorTextPoint(
  doc: ProseMirrorNode,
  point: VisualEditorTextPoint,
) {
  return (
    resolveAnchorPoint(doc, point) ??
    resolveAnchorPoint(doc, { ...point, suffix: "" }) ??
    resolveAnchorPoint(doc, { ...point, prefix: "" })
  );
}

function resolveVisualEditorTextSelection(
  doc: ProseMirrorNode,
  kept: VisualEditorTextSelection,
): TextSelection | null {
  const anchor = resolveVisualEditorTextPoint(doc, kept.anchor);
  const head = resolveVisualEditorTextPoint(doc, kept.head);
  if (anchor == null || head == null) return null;
  return TextSelection.create(doc, anchor, head);
}

const visualEditorDocJsonCache = new WeakMap<ProseMirrorNode, string>();

function visualEditorDocJson(doc: ProseMirrorNode) {
  const cached = visualEditorDocJsonCache.get(doc);
  if (cached) return cached;
  const serialized = JSON.stringify(doc.toJSON());
  visualEditorDocJsonCache.set(doc, serialized);
  return serialized;
}

export function captureVisualEditorSelection(
  doc: ProseMirrorNode,
  selection: Selection,
): VisualEditorSelectionSnapshot | null {
  if (!(selection instanceof TextSelection)) return null;
  return {
    anchor: selection.anchor,
    head: selection.head,
    docJson: visualEditorDocJson(doc),
  };
}

export function resolveVisualEditorSelection(
  doc: ProseMirrorNode,
  snapshot: VisualEditorSelectionSnapshot,
): TextSelection | null {
  if (snapshot.docJson !== visualEditorDocJson(doc)) return null;
  const { anchor, head } = snapshot;
  if (
    ![anchor, head].every(
      (position) =>
        Number.isInteger(position) &&
        position >= 0 &&
        position <= doc.content.size &&
        doc.resolve(position).parent.inlineContent,
    )
  )
    return null;
  return TextSelection.create(doc, anchor, head);
}

export interface VisualEditorPersistenceController {
  flushLatest: () => Promise<boolean>;
  readonly version: object;
}

export function shouldFlushVisualEditorDraft({
  hasUserEditIntent,
}: {
  hasUserEditIntent: boolean;
}) {
  return hasUserEditIntent;
}

export function suggestionReplacementIntentForTransaction(
  transaction: Transaction,
  selection: Pick<Selection, "from" | "to" | "empty">,
): {
  beforeText: string;
  afterText: string;
  startOffset: number;
  beforeMarkdown: string;
} | null {
  if (
    selection.empty ||
    !transaction.docChanged ||
    transaction.steps.length !== 1
  )
    return null;
  const ranges: Array<{
    oldStart: number;
    oldEnd: number;
    newStart: number;
    newEnd: number;
  }> = [];
  transaction.steps[0]!.getMap().forEach(
    (oldStart, oldEnd, newStart, newEnd) => {
      ranges.push({ oldStart, oldEnd, newStart, newEnd });
    },
  );
  if (ranges.length !== 1 || ranges[0]!.oldEnd <= ranges[0]!.oldStart) {
    return null;
  }
  const { oldStart, oldEnd, newStart, newEnd } = ranges[0]!;
  if (oldStart !== selection.from || oldEnd !== selection.to) return null;
  const beforeText = transaction.before.textBetween(oldStart, oldEnd, "\n");
  const afterText = transaction.doc.textBetween(newStart, newEnd, "\n");
  if (!beforeText || beforeText === afterText) return null;
  const beforeMarkdown = docToNfm(transaction.before.toJSON());
  if (oldStart === 0 && oldEnd === transaction.before.content.size) {
    return {
      beforeText: beforeMarkdown,
      afterText,
      startOffset: 0,
      beforeMarkdown,
    };
  }
  if (
    !transaction.before.resolve(oldStart).parent.isTextblock ||
    !transaction.before.resolve(oldEnd).parent.isTextblock
  )
    return null;
  const token = `selection${globalThis.crypto.randomUUID().replace(/-/g, "")}`;
  const startToken = `${token}start`;
  const endToken = `${token}end`;
  const withMarker = (doc: ProseMirrorNode, position: number, marker: string) =>
    doc.replace(
      position,
      position,
      new Slice(
        Fragment.from(
          doc.type.schema.text(marker, doc.resolve(position).marks()),
        ),
        0,
        0,
      ),
    );
  const marked = docToNfm(
    withMarker(
      withMarker(transaction.before, oldEnd, endToken),
      oldStart,
      startToken,
    ).toJSON(),
  );
  const startOffset = marked.indexOf(startToken);
  const endOffset = marked.indexOf(endToken) - startToken.length;
  if (
    startOffset < 0 ||
    endOffset < startOffset ||
    marked.replace(startToken, "").replace(endToken, "") !== beforeMarkdown
  )
    return null;
  return {
    beforeText: beforeMarkdown.slice(startOffset, endOffset),
    afterText,
    startOffset,
    beforeMarkdown,
  };
}

export function shouldSeedCollaborativeContent({
  content,
  currentMarkdown,
  fragmentLength,
}: {
  content: string;
  currentMarkdown: string;
  fragmentLength: number;
}): boolean {
  return (
    hasSemanticCollaborationContent(content) &&
    (fragmentLength === 0 || !hasSemanticCollaborationContent(currentMarkdown))
  );
}

/**
 * Whether a saved body already holds everything the editor changed since
 * `base`, as the server's merge of the editor's own save does. The editor
 * holds canonical NFM, so the saved body is compared in that form.
 */
export function savedBodyHoldsLiveChanges(
  base: string,
  saved: string,
  live: string,
): boolean {
  return bodyHoldsChanges(base, canonicalizeNfm(saved), live);
}

export function parseNfmForCollabReconcile(
  editor: CoreEditor,
  value: string,
): ProseMirrorNode | null {
  try {
    return editor.schema.nodeFromJSON(nfmToDoc(value) as any);
  } catch {
    return null;
  }
}

export function parseNfmForCollabMerge(
  editor: CoreEditor,
  value: string,
): ProseMirrorNode | null {
  const parsed = parseNfmForCollabReconcile(editor, value);
  return parsed && withHeldBlockIdentityIds(parsed, editor.state.doc);
}

export function shouldApplyExternalContentSync({
  docChanged,
  content,
  lastEmittedMarkdown,
  currentMarkdown,
  nextMarkdown,
  contentUpdatedAt,
  lastAppliedUpdatedAt,
  isLeadClient,
  editorFocused,
  lastTypedAt,
  now,
}: {
  docChanged: boolean;
  content: string;
  lastEmittedMarkdown: string;
  currentMarkdown: string;
  nextMarkdown: string;
  contentUpdatedAt?: string | null;
  lastAppliedUpdatedAt?: string | null;
  isLeadClient: boolean;
  editorFocused: boolean;
  lastTypedAt: number;
  now: number;
}): boolean {
  if (currentMarkdown === nextMarkdown) return false;

  if (content === lastEmittedMarkdown) return false;

  const externalNewer =
    docChanged ||
    !lastAppliedUpdatedAt ||
    (!!contentUpdatedAt && contentUpdatedAt > lastAppliedUpdatedAt);
  if (!externalNewer) return false;

  if (!isLeadClient && !docChanged) return false;

  const typingRightNow = editorFocused && now - lastTypedAt < 1500;
  if (typingRightNow && !docChanged) return false;

  return true;
}

// Another tab's or an agent's change, arriving over the live copy. Undo
// arrives the same way but is this tab's own.
function isRemoteCollabChange(transaction: Transaction): boolean {
  return (
    isChangeOrigin(transaction) &&
    !transaction.getMeta(ySyncPluginKey)?.isUndoRedoOperation
  );
}

// Every local change to the document saves, wherever focus is, unless it
// came from another tab or an agent, or the editor made it itself. Tiptap
// reports a batch under its root, so a click or focus whose appended fix-up
// changes the document isn't an edit.
export function isLocalEditorEdit(transaction: Transaction): boolean {
  return (
    transaction.docChanged &&
    !isRemoteCollabChange(transaction) &&
    !transaction.getMeta(RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION) &&
    transaction.getMeta(EDITOR_NON_EDIT_META) !== true
  );
}

// A load or reconcile can briefly look like a local change that empties the
// editor, so a change that leaves the page empty saves only with this
// evidence. Commands that can empty a page, such as undo and the table menus,
// mark their transactions.
export function hasDirectUserEditEvidence({
  editorFocused,
  explicitUserEdit,
  recentUserEditIntent,
  transactionUiEvent,
}: {
  editorFocused: boolean;
  explicitUserEdit: boolean;
  recentUserEditIntent: boolean;
  transactionUiEvent: unknown;
}) {
  return (
    explicitUserEdit ||
    Boolean(transactionUiEvent) ||
    (editorFocused && recentUserEditIntent)
  );
}

function isEffectivelyEmptyEditorContent(value: string): boolean {
  const normalized = value.trim();
  return normalized === "" || normalized === "<empty-block/>";
}

export function shouldPersistEffectivelyEmptyEditorUpdate({
  nextContent,
  userInitiated,
}: {
  nextContent: string;
  userInitiated: boolean;
}): boolean {
  if (!isEffectivelyEmptyEditorContent(nextContent)) return true;
  return userInitiated;
}

interface VisualEditorExtensionOptions {
  documentId?: string;
  ydoc?: YDoc | null;
  localAwareness?: Awareness | null;
  user?: {
    name: string;
    color: string;
    email?: string;
    avatarUrl?: string;
  } | null;
  /** Starts a comment on the whole image or audio clip at `pos`. */
  onMediaComment?: ContentImageOptions["onImageComment"];
  onVideoComment?: ContentVideoOptions["onVideoComment"];
  canCommentOnVideo?: ContentVideoOptions["canCommentOnVideo"];
  onImageFilePickerRequest?: (request: PendingImagePicker) => void;
  usesPrivateImageUploads?: () => boolean;
  onPickedImageFile?: ContentImageOptions["onPickedImageFile"];
  canMutateMedia?: () => boolean;
  refuseMediaUpload?: () => boolean;
  isSuggesting?: () => boolean;
  onSuggestionRefused?: () => void;
  onJoinTitle?: (text: string) => void;
  onOpenNotionPageLink?: (documentId: string) => void;
  resolveNotionPageLink?: (id: string) => ContentLinkTarget | null;
  localFilePath?: string | null;
  referenceDepth?: number;
  drawDiagrams?: boolean;
  drawInteractiveHtml?: boolean;
  emptyBlockPlaceholder?: string;
  emptyDocumentPlaceholder?: () => string | null;
  onMediaSourceCommitted?: (
    editor: CoreEditor,
    transaction: Transaction,
  ) => void;
  findCommentQuote?: CommentHighlightOptions["findQuote"];
  /** Turns a pasted Analytics panel link into a chart while it returns one. */
  analyticsChartPaste?: AnalyticsChartPasteOptions["getContext"];
  linkCardPaste?: LinkCardPasteOptions["getContext"];
  designScreenPaste?: DesignScreenPasteOptions["getContext"];
  contentFormPaste?: ContentFormPasteOptions["getContext"];
}

export function hasAncestorType(
  editor: CoreEditor,
  pos: number,
  typeName: string,
): boolean {
  const doc = editor.state.doc;
  const clampPosition = (candidate: number) =>
    Math.min(doc.content.size, Math.max(0, candidate));
  const positions = [...new Set([pos - 1, pos, pos + 1].map(clampPosition))];

  return positions.some((candidatePos) => {
    const resolvedPos = doc.resolve(candidatePos);

    for (let depth = resolvedPos.depth; depth >= 0; depth -= 1) {
      if (resolvedPos.node(depth).type.name === typeName) return true;
    }

    return false;
  });
}

type MediaNodeType = "image" | "video" | "audio";

const MEDIA_NODE_TYPES = new Set<MediaNodeType>(["image", "video", "audio"]);

export function runIfMediaCreationAllowed(
  suggesting: boolean,
  action: () => void,
): boolean {
  if (suggesting) return false;
  action();
  return true;
}

// Everything that places a thread's highlight: a change to any of it resolves
// the highlight again.
function threadAnchor(thread: CommentThread) {
  return {
    quotedText: thread.quotedText,
    prefix: thread.prefix ?? undefined,
    suffix: thread.suffix ?? undefined,
    startOffset: thread.startOffset ?? undefined,
    blockId: thread.block?.blockId,
  };
}

function mediaSourceCounts(doc: ProseMirrorNode) {
  const counts = new Map<string, number>();
  doc.descendants((node) => {
    if (!MEDIA_NODE_TYPES.has(node.type.name as MediaNodeType)) return true;
    const src = typeof node.attrs.src === "string" ? node.attrs.src : "";
    if (!src) return false;
    const key = `${node.type.name}\u0000${src}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return false;
  });
  return counts;
}

export function didCommitMediaSource(transaction: Transaction): boolean {
  if (!transaction.docChanged) return false;
  const before = mediaSourceCounts(transaction.before);
  const after = mediaSourceCounts(transaction.doc);
  return [...after].some(([key, count]) => count > (before.get(key) ?? 0));
}

const MediaSourceCommit = Extension.create<{
  onMediaSourceCommitted?: (
    editor: CoreEditor,
    transaction: Transaction,
  ) => void;
}>({
  name: "mediaSourceCommit",
  addOptions() {
    return { onMediaSourceCommitted: undefined };
  },
  onTransaction({ editor, transaction }) {
    if (didCommitMediaSource(transaction)) {
      this.options.onMediaSourceCommitted?.(editor, transaction);
    }
  },
});

// Marks the editor's own steps in an image upload, which change a block's
// upload id without the user removing the block.
const IMAGE_UPLOAD_STEP_META = "contentImageUploadStep";

function heldImageUploadIds(doc: ProseMirrorNode): Set<string> {
  const ids = new Set<string>();
  doc.descendants((node) => {
    if (
      node.type.name === "image" &&
      hasImageUploadPreview(node.attrs.uploadId)
    ) {
      ids.add(node.attrs.uploadId as string);
    }
    return true;
  });
  return ids;
}

/**
 * The upload ids of this tab's image blocks inside the ranges `transaction`
 * replaced, so an edit elsewhere on a long page costs no full scan.
 */
function touchedImageUploadIds(transaction: Transaction): Set<string> {
  const ids = new Set<string>();
  // The doc before each step. Typed as possibly missing so the index read is
  // checked; Content's lib predates `.at()`.
  const docs: readonly (ProseMirrorNode | undefined)[] = transaction.docs;
  transaction.steps.forEach((step, index) => {
    const doc = docs[index];
    if (!doc) return;
    step.getMap().forEach((oldStart, oldEnd) => {
      if (oldEnd <= oldStart) return;
      doc.nodesBetween(oldStart, oldEnd, (node) => {
        if (
          node.type.name === "image" &&
          hasImageUploadPreview(node.attrs.uploadId)
        ) {
          ids.add(node.attrs.uploadId as string);
        }
        return true;
      });
    });
  });
  return ids;
}

/**
 * Notes when the user deletes a block this tab is uploading an image for, so
 * its upload doesn't put the block back. A collaborator's change can drop the
 * block too while the page reconciles; its upload restores it then.
 */
const ImageUploadRemovals = Extension.create({
  name: "imageUploadRemovals",
  onTransaction({ transaction }) {
    if (
      !transaction.docChanged ||
      !hasAnyImageUploadPreview() ||
      !isLocalEditorEdit(transaction) ||
      transaction.getMeta(IMAGE_UPLOAD_STEP_META)
    ) {
      return;
    }
    const touched = touchedImageUploadIds(transaction);
    if (touched.size === 0) return;
    // A moved block was replaced too; only one gone from the page is deleted.
    const after = heldImageUploadIds(transaction.doc);
    for (const uploadId of touched) {
      if (!after.has(uploadId)) noteImageUploadBlockRemoved(uploadId);
    }
  },
});

export function shouldSkipMediaDraftPersistence(editor: CoreEditor): boolean {
  let hasPendingUpload = false;
  editor.state.doc.descendants((node) => {
    if (
      MEDIA_NODE_TYPES.has(node.type.name as MediaNodeType) &&
      Boolean(node.attrs.uploadId) &&
      // A failed upload's block keeps what it had before the upload, which
      // can save; only this tab can retry it.
      !isFailedImageUploadId(node.attrs.uploadId)
    ) {
      hasPendingUpload = true;
      return false;
    }
    return !hasPendingUpload;
  });
  if (hasPendingUpload) return true;

  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection)) return false;
  return (
    MEDIA_NODE_TYPES.has(selection.node.type.name as MediaNodeType) &&
    !selection.node.attrs.src
  );
}

export function serializeEditorDraftForPersistence(
  editor: CoreEditor,
): string | null {
  if (shouldSkipMediaDraftPersistence(editor)) return null;
  return bodyMarkdownOf(editor);
}

function bodyMarkdownOf(editor: CoreEditor): string {
  return docToNfm(editor.getJSON() as any);
}

function mediaNodeLabel(typeName: MediaNodeType) {
  if (typeName === "image") return "Image";
  if (typeName === "video") return "Video";
  return "Audio";
}

interface PendingMediaUpload {
  file: File;
  uploadId: string;
  position: number;
}

export interface PendingImagePicker {
  pickerId: string;
  position: number;
  attrs: Record<string, unknown>;
}

interface PendingMediaFiles {
  view: EditorView;
  documentId: string | null;
  imageFiles: File[];
  videoFiles: File[];
  audioFiles: File[];
  position: number;
}

function insertPendingMediaNodes(
  view: EditorView,
  typeName: MediaNodeType,
  files: File[],
  position: number,
  beforeInsert?: (pending: PendingMediaUpload[]) => void,
): PendingMediaUpload[] {
  const nodeType = view.state.schema.nodes[typeName];
  if (!nodeType) {
    throw new Error(
      `${mediaNodeLabel(typeName)} blocks are not available in this editor.`,
    );
  }

  let insertPos = Math.min(position, view.state.doc.content.size);
  let tr = view.state.tr;
  const pendingUploads: PendingMediaUpload[] = [];

  for (const file of files) {
    const uploadId = createMediaUploadId(typeName);
    const node = nodeType.create(
      typeName === "image"
        ? { src: null, alt: "", uploadId }
        : { src: null, uploadId },
    );
    pendingUploads.push({ file, uploadId, position: insertPos });
    tr = tr.insert(insertPos, node);
    insertPos = Math.min(insertPos + node.nodeSize, tr.doc.content.size);
  }

  beforeInsert?.(pendingUploads);
  view.dispatch(tr.scrollIntoView());
  return pendingUploads;
}

function updatePendingMediaNode(
  view: EditorView,
  typeName: MediaNodeType,
  uploadId: string,
  attrs: Record<string, unknown>,
  { addToHistory = true }: { addToHistory?: boolean } = {},
) {
  let found = false;
  let tr = addToHistory
    ? view.state.tr
    : view.state.tr.setMeta("addToHistory", false);

  view.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === typeName && node.attrs.uploadId === uploadId) {
      tr = tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        ...attrs,
        uploadId: attrs.uploadId ?? null,
      });
      found = true;
      return false;
    }
    return true;
  });

  if (found) {
    view.dispatch(tr.setMeta(IMAGE_UPLOAD_STEP_META, true));
  }
  return found;
}

function replacePendingMediaUploadId(
  view: EditorView,
  typeName: MediaNodeType,
  currentUploadId: string,
  nextUploadId: string,
) {
  let found = false;
  // Undo leaves the id swap alone: taking it back would read as the user
  // deleting the upload it starts.
  let tr = view.state.tr
    .setMeta(IMAGE_UPLOAD_STEP_META, true)
    .setMeta("addToHistory", false);

  view.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (
      node.type.name === typeName &&
      node.attrs.uploadId === currentUploadId
    ) {
      tr = tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        uploadId: nextUploadId,
      });
      found = true;
      return false;
    }
    return true;
  });

  if (found) view.dispatch(tr);
  return found;
}

function insertImageNodeAtPendingPosition(
  view: EditorView,
  request: PendingImagePicker,
  attrs: Record<string, unknown>,
  restoreSelection: boolean,
) {
  const imageType = view.state.schema.nodes.image;
  if (!imageType) return false;
  const position = Math.min(
    Math.max(request.position, 0),
    view.state.doc.content.size,
  );
  try {
    let tr = view.state.tr.insert(
      position,
      imageType.create({ ...request.attrs, ...attrs }),
    );
    if (restoreSelection) {
      tr = tr.setSelection(NodeSelection.create(tr.doc, position));
    }
    view.dispatch(tr.setMeta(IMAGE_UPLOAD_STEP_META, true).scrollIntoView());
    if (restoreSelection) view.focus();
    return true;
  } catch (error) {
    console.error("Could not restore the pending image node:", error);
    return false;
  }
}

export function ensurePendingImageUpload(
  view: EditorView,
  request: PendingImagePicker,
  uploadId: string,
) {
  if (replacePendingMediaUploadId(view, "image", request.pickerId, uploadId)) {
    return true;
  }
  return insertImageNodeAtPendingPosition(view, request, { uploadId }, false);
}

/**
 * Writes an upload's progress into its block: the uploaded copy, the finished
 * image or the failure. Undo leaves these alone and takes back the user's own
 * edits, such as adding or deleting the block, since taking back one step
 * would bring back an upload that has already moved on.
 */
export function commitPendingImageUpload(
  view: EditorView,
  request: PendingImagePicker,
  uploadId: string,
  attrs: Record<string, unknown>,
) {
  if (
    updatePendingMediaNode(view, "image", uploadId, attrs, {
      addToHistory: false,
    })
  )
    return true;
  return insertImageNodeAtPendingPosition(view, request, attrs, false);
}

/**
 * The block's image for `src`, once the block shows it. A block drawing its
 * upload's preview holds the picked file's image too, which proves nothing
 * about the uploaded copy.
 */
function findPendingImageElement(
  view: EditorView,
  uploadId: string,
  src: string,
) {
  const image =
    Array.from(view.dom.querySelectorAll<HTMLElement>("[data-image-upload-id]"))
      .find((element) => element.dataset.imageUploadId === uploadId)
      ?.querySelector<HTMLImageElement>("img:not([data-upload-preview])") ??
    null;
  return image?.getAttribute("src") === imageDisplaySrc(src) ? image : null;
}

function hasPendingImageNode(view: EditorView, uploadId: string) {
  let found = false;
  view.state.doc.descendants((node) => {
    if (found) return false;
    found = node.type.name === "image" && node.attrs.uploadId === uploadId;
    return !found;
  });
  return found;
}

interface ImageUploadMessages {
  added: string;
  addedMany: string;
  broken: string;
  someFailed: (failed: number, total: number) => string;
}

const DEFAULT_IMAGE_UPLOAD_MESSAGES: ImageUploadMessages = {
  added: "Image added",
  addedMany: "Images added",
  broken: "Image could not be loaded",
  someFailed: (failed, total) => `${failed} of ${total} image uploads failed.`,
};

export interface ImageUploadOptions {
  /** Saves the page with the image in it; false when the save failed. */
  persist?: () => boolean | Promise<boolean>;
  /** True while the editor can't take the image, such as when suggesting. */
  isBlocked?: () => boolean;
  /** Whose previews these are, so they go when that editor closes. */
  owner?: object;
  messages?: ImageUploadMessages;
}

export type ImageUploadOutcome =
  | { status: "added" }
  | { status: "stopped" }
  | { status: "failed"; error: unknown };

interface ImageUploadRun {
  view: EditorView;
  file: File;
  uploadId: string;
  /** Where the block was and what it held, to restore it from. */
  request: PendingImagePicker;
  /** Set on the image along with its uploaded copy, such as an Assets ID. */
  attrs?: Record<string, unknown> | undefined;
  upload: (file: File) => Promise<string>;
  persist: () => boolean | Promise<boolean>;
  isBlocked?: (() => boolean) | undefined;
  messages: ImageUploadMessages;
  /** Without private storage, puts the image in some other way instead. */
  onStorageUnavailable?: (() => void) | undefined;
}

function imageUploadFailureMessage(
  error: unknown,
  messages: ImageUploadMessages,
) {
  return error instanceof ImageRenderError
    ? messages.broken
    : imageUploadErrorMessage(error);
}

function announceImageUpload(
  outcome: ImageUploadOutcome,
  messages: ImageUploadMessages,
) {
  if (outcome.status === "added") toast.success(messages.added);
  if (outcome.status === "failed") {
    toast.error(imageUploadFailureMessage(outcome.error, messages));
  }
}

/**
 * Uploads the file for the block already in the page as `uploadId`: the one
 * path drops, pastes and the Upload button share. The block draws the picked
 * file while it waits; the uploaded copy replaces it once that copy has drawn
 * and the page has saved it. A failed upload keeps the pick in its block,
 * which offers Retry and Remove, while the page keeps what the block held
 * before. A block the user deleted stays deleted, however late its upload
 * answers.
 */
export async function runImageUpload(
  run: ImageUploadRun,
): Promise<ImageUploadOutcome> {
  const { view, file, uploadId, request, upload, persist, isBlocked } = run;
  const attrs = run.attrs ?? {};
  const closed = () => !view.dom.isConnected;
  const removed = () =>
    wasImageUploadBlockRemoved(uploadId) &&
    !hasPendingImageNode(view, uploadId);
  const canWrite = () => !closed() && !removed() && !isBlocked?.();
  // Deleted while it waited behind earlier files in the same drop.
  if (removed()) {
    releaseImageUploadPreview(uploadId);
    return { status: "stopped" };
  }
  // The editor stopped taking images, such as by starting to suggest, while
  // this file waited: its block goes back as it was, and nothing uploads.
  if (isBlocked?.()) {
    releaseImageUploadPreview(uploadId);
    if (!closed() && hasPendingImageNode(view, uploadId)) {
      restorePendingImagePicker(view, request, uploadId);
    }
    return { status: "stopped" };
  }
  let stagedSrc: string | null = null;
  // Set from the upload's callbacks, so it is read through the object.
  const progress = { committed: false };
  startImageUploadPreview(uploadId);
  try {
    await completeImageFileUpload({
      file,
      upload,
      stageAttributes: (src) => {
        if (!canWrite()) return;
        if (
          commitPendingImageUpload(view, request, uploadId, {
            ...attrs,
            src,
            uploadId,
          })
        )
          stagedSrc = src;
      },
      waitForRender: async () => {
        const src = stagedSrc;
        if (src === null) throw new Error("The image block isn't available.");
        await waitForRenderedImage(
          () => findPendingImageElement(view, uploadId, src),
          () => closed() || removed() || Boolean(isBlocked?.()),
        );
      },
      commitAttributes: (src) => {
        if (!canWrite()) return;
        progress.committed = commitPendingImageUpload(view, request, uploadId, {
          ...attrs,
          src,
          uploadId: null,
        });
        if (progress.committed) commitImageUploadPreview(uploadId);
      },
      persistCommittedImage: async () =>
        progress.committed && !closed() && (await persist()),
    });
    releaseImageUploadPreview(uploadId);
    return { status: "added" };
  } catch (error) {
    if (closed() || removed()) {
      releaseImageUploadPreview(uploadId);
      return { status: "stopped" };
    }
    if (progress.committed) {
      // The image is in the page; only its save failed.
      releaseImageUploadPreview(uploadId);
      return { status: "failed", error };
    }
    if (isBlocked?.()) {
      // The editor stopped taking images, such as by starting to suggest:
      // the block goes back as it was, with nothing to retry or report.
      releaseImageUploadPreview(uploadId);
      restorePendingImagePicker(view, request, uploadId);
      return { status: "stopped" };
    }
    if (
      error instanceof ImageStorageUnavailableError &&
      run.onStorageUnavailable
    ) {
      releaseImageUploadPreview(uploadId);
      restorePendingImagePicker(view, request, uploadId);
      run.onStorageUnavailable();
      return { status: "stopped" };
    }
    const failedId = failedImageUploadId(uploadId);
    // The staged copy may already carry `attrs`, such as an Assets ID and its
    // alt text, so each one goes back to what the block held.
    const restored = Object.fromEntries(
      Object.keys(attrs).map((key) => [key, request.attrs[key] ?? null]),
    );
    const kept =
      hasImageUploadPreview(uploadId) &&
      commitPendingImageUpload(view, request, uploadId, {
        ...restored,
        src: request.attrs.src ?? null,
        uploadId: failedId,
      });
    if (!kept) {
      releaseImageUploadPreview(uploadId);
      restorePendingImagePicker(view, request, uploadId);
      return { status: "failed", error };
    }
    failImageUploadPreview(
      uploadId,
      error instanceof ImageRenderError ? "render" : "upload",
      () => {
        if (isBlocked?.()) return;
        if (!replacePendingMediaUploadId(view, "image", failedId, uploadId))
          return;
        void runImageUpload(run).then((outcome) =>
          announceImageUpload(outcome, run.messages),
        );
      },
    );
    return { status: "failed", error };
  }
}

export function restorePendingImagePicker(
  view: EditorView,
  request: PendingImagePicker,
  currentUploadId = request.pickerId,
) {
  let found = false;
  let nodePosition: number | null = null;
  let tr = view.state.tr;

  view.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === "image" && node.attrs.uploadId === currentUploadId) {
      tr = tr.setNodeMarkup(pos, undefined, {
        ...request.attrs,
        uploadId: null,
      });
      nodePosition = pos;
      found = true;
      return false;
    }
    return true;
  });

  if (found && nodePosition !== null) {
    tr = tr.setSelection(NodeSelection.create(tr.doc, nodePosition));
    // Like the pick it closes, undo leaves this alone: bringing the pick's id
    // back would hold the page's saves with nothing left to finish it.
    view.dispatch(
      tr.setMeta(IMAGE_UPLOAD_STEP_META, true).setMeta("addToHistory", false),
    );
    view.focus();
    return true;
  }
  return insertImageNodeAtPendingPosition(
    view,
    request,
    { uploadId: null },
    true,
  );
}

function getVisualEditorPlaceholder({
  editor,
  node,
  pos,
  hasAnchor,
  emptyBlockPlaceholder = DEFAULT_EMPTY_BLOCK_PLACEHOLDER,
}: {
  editor: CoreEditor;
  node: ProseMirrorNode;
  pos: number;
  hasAnchor: boolean;
  emptyBlockPlaceholder?: string;
}): string {
  if (node.type.name === TOGGLE_TITLE_NODE) return TOGGLE_SUMMARY_PLACEHOLDER;

  const isToggleBody =
    node.type.name === "paragraph" &&
    hasAncestorType(editor, pos, "notionToggle");

  if (isToggleBody) {
    return hasAnchor && editor.isFocused ? emptyBlockPlaceholder : "";
  }

  if (node.type.name === "heading") {
    if (!hasAnchor) return "";
    const level = node.attrs.level;
    if (level === 1) return "Heading 1";
    if (level === 2) return "Heading 2";
    if (level === 3) return "Heading 3";
    if (level === 4) return "Heading 4";
    if (level === 5) return "Heading 5";
    return "Heading 6";
  }

  if (
    node.type.name === "paragraph" &&
    hasAncestorType(editor, pos, "blockquote")
  ) {
    return hasAnchor ? "Empty quote" : "";
  }

  if (
    node.type.name === "paragraph" &&
    (hasAncestorType(editor, pos, "tableCell") ||
      hasAncestorType(editor, pos, "tableHeader"))
  ) {
    return "";
  }

  return hasAnchor && editor.isFocused ? emptyBlockPlaceholder : "";
}

const VisualEditorPlaceholder = Extension.create<{
  emptyBlockPlaceholder: string;
  emptyDocumentPlaceholder?: () => string | null;
}>({
  name: "visualEditorPlaceholder",

  addOptions() {
    return {
      emptyBlockPlaceholder: DEFAULT_EMPTY_BLOCK_PLACEHOLDER,
      emptyDocumentPlaceholder: undefined,
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    const { emptyBlockPlaceholder, emptyDocumentPlaceholder } = this.options;

    return [
      new Plugin({
        key: new PluginKey("visualEditorPlaceholder"),
        props: {
          decorations: ({ doc, selection }) => {
            if (!editor.isEditable) return DecorationSet.empty;

            const documentPlaceholder = emptyDocumentPlaceholder?.();
            const firstBlock = doc.firstChild;
            if (
              documentPlaceholder &&
              editor.isEmpty &&
              firstBlock?.type.name === "paragraph"
            ) {
              return DecorationSet.create(doc, [
                Decoration.node(0, firstBlock.nodeSize, {
                  class: "is-empty is-editor-empty is-new-page-empty",
                  "data-placeholder": documentPlaceholder,
                }),
              ]);
            }

            const { $anchor } = selection;
            let node = $anchor.parent;
            let pos: number;

            if (node.type.isTextblock && $anchor.depth > 0) {
              pos = $anchor.before($anchor.depth);
            } else {
              const adjacentNode = $anchor.nodeAfter ?? $anchor.nodeBefore;
              if (!adjacentNode?.type.isTextblock) return DecorationSet.empty;
              node = adjacentNode;
              pos = $anchor.nodeAfter
                ? $anchor.pos
                : $anchor.pos - node.nodeSize;
            }

            if (!isNodeEmpty(node)) return DecorationSet.empty;

            const placeholder = getVisualEditorPlaceholder({
              editor,
              node,
              pos,
              hasAnchor: true,
              emptyBlockPlaceholder,
            });
            const classes = ["is-empty"];
            if (editor.isEmpty) classes.push("is-editor-empty");

            return DecorationSet.create(doc, [
              Decoration.node(pos, pos + node.nodeSize, {
                class: classes.join(" "),
                "data-placeholder": placeholder,
              }),
            ]);
          },
        },
      }),
    ];
  },
});

/**
 * True when some of these files go to the public file store, so they wait
 * for its setup. Private image uploads go to the page's own image route,
 * which reports missing private storage itself.
 */
function mediaNeedsFileStorage(
  files: { imageFiles: File[]; videoFiles: File[]; audioFiles: File[] },
  privateImages: boolean,
): boolean {
  return (
    (files.imageFiles.length > 0 && !privateImages) ||
    files.videoFiles.length > 0 ||
    files.audioFiles.length > 0
  );
}

export async function uploadAndInsertImageFiles(
  view: EditorView,
  files: File[],
  position: number,
  upload: (file: File) => Promise<string> = uploadImageFile,
  {
    persist = () => true,
    isBlocked,
    owner = view,
    messages = DEFAULT_IMAGE_UPLOAD_MESSAGES,
  }: ImageUploadOptions = {},
): Promise<void> {
  if (files.length === 0) return;

  let pendingUploads: PendingMediaUpload[];
  const heldIds: string[] = [];
  try {
    // Held before the blocks exist, so each draws its file from the start.
    pendingUploads = insertPendingMediaNodes(
      view,
      "image",
      files,
      position,
      (pending) => {
        for (const { uploadId, file } of pending) {
          holdImageUploadPreview(uploadId, file, owner);
          heldIds.push(uploadId);
        }
      },
    );
  } catch (error) {
    for (const uploadId of heldIds) releaseImageUploadPreview(uploadId);
    toast.error(imageUploadErrorMessage(error));
    return;
  }

  let added = 0;
  let failed = 0;
  let firstError: unknown = null;
  // A save skips the page while any of its blocks still waits for an upload,
  // so the batch saves once its last upload has settled, for every image
  // added meanwhile. A Retry that finishes before then waits for that save;
  // one after it saves for itself. Set from the uploads' callbacks, so it is
  // read through the object.
  const batch = {
    running: null as string | null,
    settled: false,
    saveOwed: false,
  };
  let reportBatchSave: (saved: boolean) => void = () => {};
  const batchSave = new Promise<boolean>((resolve) => {
    reportBatchSave = resolve;
  });
  const persistInBatch = (uploadId: string) => () => {
    if (batch.settled) return persist();
    batch.saveOwed = true;
    return batch.running === uploadId ? true : batchSave;
  };

  for (const pending of pendingUploads) {
    if (!view.dom.isConnected) break;
    batch.running = pending.uploadId;
    const outcome = await runImageUpload({
      view,
      file: pending.file,
      uploadId: pending.uploadId,
      request: {
        pickerId: pending.uploadId,
        position: pending.position,
        attrs: { src: null, alt: "", uploadId: pending.uploadId },
      },
      upload,
      persist: persistInBatch(pending.uploadId),
      isBlocked,
      messages,
    });
    if (outcome.status === "added") added += 1;
    if (outcome.status === "failed") {
      failed += 1;
      firstError ??= outcome.error;
    }
  }
  batch.running = null;
  batch.settled = true;
  if (!view.dom.isConnected) {
    reportBatchSave(false);
    return;
  }
  // A Retry may wait on this save, so it settles even when the save throws.
  const saveBatch = async () => {
    try {
      return await persist();
    } catch (error) {
      console.error("Could not save the dropped images:", error);
      return false;
    }
  };
  const saved = !batch.saveOwed || (await saveBatch());
  reportBatchSave(saved);
  if (!saved) {
    toast.error(
      imageUploadFailureMessage(new ImagePersistenceError(), messages),
    );
    return;
  }

  if (failed === 0) {
    if (added > 0) {
      toast.success(added === 1 ? messages.added : messages.addedMany);
    }
  } else if (files.length === 1) {
    toast.error(imageUploadFailureMessage(firstError, messages));
  } else {
    toast.error(
      `${messages.someFailed(failed, files.length)} ${imageUploadFailureMessage(firstError, messages)}`,
    );
  }
}

/**
 * Video files dropped or pasted while Clips in pages is on: each of a type
 * Clips takes becomes an empty video block that uploads its file to Clips as
 * the Upload tab does, never to Content's own file storage. Any other is
 * refused with `refusedMessage` and gets no block.
 */
export function insertVideoFilesForClips(
  view: EditorView,
  files: File[],
  position: number,
  refusedMessage: string,
) {
  const taken = files.filter((file) => isContentClipUploadMimeType(file.type));
  if (taken.length < files.length) toast.error(refusedMessage);
  if (taken.length === 0) return;
  try {
    // The blocks may start as soon as they're in the page, so their files
    // must be waiting first.
    insertPendingMediaNodes(view, "video", taken, position, (pending) => {
      for (const { uploadId, file } of pending) {
        holdDroppedClipFile(uploadId, file);
      }
    });
  } catch (error) {
    toast.error(videoUploadErrorMessage(error));
  }
}

export async function uploadAndInsertVideoFiles(
  view: EditorView,
  files: File[],
  position: number,
): Promise<void> {
  if (files.length === 0) return;

  let pendingUploads: PendingMediaUpload[];
  try {
    pendingUploads = insertPendingMediaNodes(view, "video", files, position);
  } catch (error) {
    toast.error(videoUploadErrorMessage(error));
    return;
  }

  const toastId = toast.loading(
    files.length === 1
      ? "Uploading video..."
      : `Uploading ${files.length} videos...`,
  );

  let failed = 0;
  let firstError: unknown = null;

  for (const pending of pendingUploads) {
    try {
      const src = await uploadVideoFile(pending.file);
      if (!view.dom.isConnected) return;
      updatePendingMediaNode(view, "video", pending.uploadId, { src });
    } catch (error) {
      failed += 1;
      firstError ??= error;
      if (view.dom.isConnected) {
        updatePendingMediaNode(view, "video", pending.uploadId, {});
      }
    }
  }

  if (failed === 0) {
    toast.success(files.length === 1 ? "Video added" : "Videos added", {
      id: toastId,
    });
  } else if (files.length === 1) {
    toast.error(videoUploadErrorMessage(firstError), { id: toastId });
  } else {
    toast.error(
      `${failed} of ${files.length} video uploads failed. ${videoUploadErrorMessage(firstError)}`,
      { id: toastId },
    );
  }
}

export async function uploadAndInsertAudioFiles(
  view: EditorView,
  files: File[],
  position: number,
): Promise<void> {
  if (files.length === 0) return;

  let pendingUploads: PendingMediaUpload[];
  try {
    pendingUploads = insertPendingMediaNodes(view, "audio", files, position);
  } catch (error) {
    toast.error(audioUploadErrorMessage(error));
    return;
  }

  const toastId = toast.loading(
    files.length === 1
      ? "Uploading audio..."
      : `Uploading ${files.length} audio files...`,
  );

  let failed = 0;
  let firstError: unknown = null;

  for (const pending of pendingUploads) {
    try {
      const src = await uploadAudioFile(pending.file);
      if (!view.dom.isConnected) return;
      updatePendingMediaNode(view, "audio", pending.uploadId, { src });
    } catch (error) {
      failed += 1;
      firstError ??= error;
      if (view.dom.isConnected) {
        updatePendingMediaNode(view, "audio", pending.uploadId, {});
      }
    }
  }

  if (failed === 0) {
    toast.success(files.length === 1 ? "Audio added" : "Audio files added", {
      id: toastId,
    });
  } else if (files.length === 1) {
    toast.error(audioUploadErrorMessage(firstError), { id: toastId });
  } else {
    toast.error(
      `${failed} of ${files.length} audio uploads failed. ${audioUploadErrorMessage(firstError)}`,
      { id: toastId },
    );
  }
}

export function createVisualEditorExtensions({
  documentId,
  ydoc,
  localAwareness,
  user,
  onMediaComment,
  onVideoComment,
  canCommentOnVideo,
  onImageFilePickerRequest,
  usesPrivateImageUploads,
  onPickedImageFile,
  canMutateMedia,
  refuseMediaUpload,
  isSuggesting,
  onSuggestionRefused,
  onJoinTitle,
  onOpenNotionPageLink,
  resolveNotionPageLink,
  localFilePath,
  referenceDepth = 0,
  drawDiagrams = true,
  drawInteractiveHtml = true,
  emptyBlockPlaceholder = DEFAULT_EMPTY_BLOCK_PLACEHOLDER,
  emptyDocumentPlaceholder,
  onMediaSourceCommitted,
  findCommentQuote,
  analyticsChartPaste,
  linkCardPaste,
  designScreenPaste,
  contentFormPaste,
}: VisualEditorExtensionOptions = {}): Extensions {
  return createSharedEditorExtensions({
    preset: "content",
    dialect: "nfm",
    features: {
      placeholder: false,
      markdown: false,
      link: false,
      tasks: false,
      tables: false,
      codeBlock: false,
    },
    starterKit: {
      blockquote: false,
      code: false,
      paragraph: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      horizontalRule: {},
      dropcursor: { color: false, width: 3, class: "content-dropcursor" },
    },
    collab:
      ydoc || localAwareness ? { ydoc, awareness: localAwareness, user } : null,
    extraExtensions: [
      CompatibleCode,
      EmptyLineParagraph,
      NotionBlockquote,
      DrawingCodeBlock.configure({ drawDiagrams, drawInteractiveHtml }),
      VisualEditorPlaceholder.configure({
        emptyBlockPlaceholder,
        emptyDocumentPlaceholder,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: "content-link" },
      }),
      TaskList.configure({
        HTMLAttributes: { class: "content-task-list" },
      }),
      TaskItem.configure({
        nested: true,
      }),
      TaskListPasteNormalization,
      ...(referenceDepth === 0
        ? [BodyElementTiming.configure({ documentId })]
        : []),
      ImageNode.configure({
        HTMLAttributes: { class: "content-image" },
        documentId,
        onImageComment: onMediaComment,
        onImageFilePickerRequest,
        usesPrivateImageUploads,
        onPickedImageFile,
        canMutateMedia,
        refuseUpload: refuseMediaUpload,
      }),
      VideoNode.configure({
        HTMLAttributes: { class: "content-video" },
        documentId,
        onVideoComment,
        canCommentOnVideo,
        canMutateMedia,
        refuseUpload: refuseMediaUpload,
      }),
      VideoBlockIds.configure({
        isEdit: isLocalEditorEdit,
        canAssign: canMutateMedia,
      }),
      BlockIdentityIds.configure({ isEdit: isLocalEditorEdit }),
      AudioNode.configure({
        HTMLAttributes: { class: "content-audio" },
        documentId,
        onAudioComment: onMediaComment,
        canMutateMedia,
        refuseUpload: refuseMediaUpload,
      }),
      MediaSourceCommit.configure({ onMediaSourceCommitted }),
      ImageUploadRemovals,
      CustomTable.configure({
        resizable: true,
        View: ContentTableView,
        HTMLAttributes: { class: "notion-table" },
      }),
      TableRow,
      NotionTableHeader,
      NotionTableCell,
      NormalizeTableHeaders,
      NormalizeTableAlignment,
      TablePresentation,
      ...(isSuggesting
        ? [
            SuggestingReadOnlyBlocks.configure({
              isSuggesting,
              ...(onSuggestionRefused
                ? { onRefused: onSuggestionRefused }
                : {}),
            }),
          ]
        : []),
      ...createNotionEditorExtensions({
        documentId,
        onOpenPageLink: onOpenNotionPageLink,
        isEdit: isLocalEditorEdit,
        resolvePageLink: resolveNotionPageLink,
      }),
      ...notionFidelityExtensions,
      RegistryBlockNode,
      LockedSourceComponentBlocks,
      ContentReferenceNode.configure({
        currentPath: localFilePath ?? null,
        documentId: documentId ?? null,
        referenceDepth,
      }),
      LocalMdxComponentNode,
      CommentHighlight.configure({ findQuote: findCommentQuote }),
      SuggestionHighlight,
      DragHandle,
      TypographyReplacements,
      NotionMarkdownShortcuts,
      ListItemKeys,
      ...(analyticsChartPaste
        ? [AnalyticsChartPaste.configure({ getContext: analyticsChartPaste })]
        : []),
      ...(linkCardPaste
        ? [LinkCardPaste.configure({ getContext: linkCardPaste })]
        : []),
      ...(designScreenPaste
        ? [DesignScreenPaste.configure({ getContext: designScreenPaste })]
        : []),
      ...(contentFormPaste
        ? [ContentFormPaste.configure({ getContext: contentFormPaste })]
        : []),
      MarkdownPasteDetection,
      SelectAllDocument,
      JoinFirstBodyBlockToTitle.configure({ onJoinTitle }),
      Markdown.configure({
        html: true,
        transformPastedText: false,
        // MarkdownPasteDetection writes copied text, as Markdown or as
        // tab-separated cells.
        transformCopiedText: false,
      }),
    ],
  });
}

// Node views draw in the task that mounts the editor. The deadline is for one
// that never draws, which would otherwise keep the editor hidden.
const NODE_VIEW_DRAW_DEADLINE_MS = 1000;
// Longer together than an editor that crashed stays listed as open.
const EMPTIED_PAGE_ASKS = 14;
const EMPTIED_PAGE_ASK_EVERY_MS = 1_200;

let contentEditorSchema: Schema | undefined;

/** The editor's schema, for drawing a body before any editor exists. */
export function getContentEditorSchema(): Schema {
  return (contentEditorSchema ??= getSchema(createVisualEditorExtensions()));
}

interface RegistryBlockStoreEntry {
  type: string;
  rawSource: string;
  base?: {
    title?: string;
    summary?: string;
    editable?: boolean;
  };
  data: unknown;
  edited: boolean;
  loadError?: {
    reason: string;
  };
}

export async function hydrateRegistryBlockRaw(
  rawSource: string,
): Promise<
  | { status: "loaded"; block: ParsedRegistryBlock }
  | { status: "error"; message: string; rawSource: string }
> {
  try {
    const block = await parseRegistryBlockData(rawSource);
    if (!block) {
      return {
        status: "error",
        message: "unreadable",
        rawSource,
      };
    }
    return { status: "loaded", block };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "unreadable",
      rawSource,
    };
  }
}

export function isRegistryBlockHydrationCurrent(
  expectedRaw: string,
  pendingRaw: string | undefined,
  liveRaw: string,
): boolean {
  return pendingRaw === expectedRaw && liveRaw === expectedRaw;
}

function serializeRegistryBlockRaw(
  type: string,
  blockId: string,
  node: ProseMirrorNode,
  data: unknown,
  base?: RegistryBlockStoreEntry["base"],
): string {
  return serializeRegistryBlockToMdx(type, {
    id: blockId,
    title:
      typeof node.attrs.title === "string" ? node.attrs.title : base?.title,
    summary:
      typeof node.attrs.summary === "string"
        ? node.attrs.summary
        : base?.summary,
    editable: base?.editable,
    data,
  });
}

const NOTION_COMPATIBLE_BLOCK_TYPES =
  contentBlockRegistry.notionCompatibleTypes();
function isNotionIncompatibleBlockType(blockType: string): boolean {
  return !NOTION_COMPATIBLE_BLOCK_TYPES.has(blockType);
}

function useRegistryBlockStore(editor: CoreEditor | null) {
  const t = useT();
  const cacheRef = useRef<Map<string, RegistryBlockStoreEntry>>(new Map());
  const pendingRef = useRef<Map<string, string>>(new Map());
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const findNode = useCallback(
    (blockId: string): { pos: number; node: ProseMirrorNode } | null => {
      if (!editor || editor.isDestroyed) return null;
      let result: { pos: number; node: ProseMirrorNode } | null = null;
      editor.state.doc.descendants((node, pos) => {
        if (result) return false;
        if (
          node.type.name === "registryBlock" &&
          String(node.attrs.blockId ?? "") === blockId
        ) {
          result = { pos, node };
          return false;
        }
        return true;
      });
      return result;
    },
    [editor],
  );

  const getBlock = useCallback(
    (blockId: string): RegistryBlockSideMapBlock | undefined => {
      const found = findNode(blockId);
      if (!found) return undefined;
      const { node } = found;
      const title =
        typeof node.attrs.title === "string" ? node.attrs.title : undefined;
      const summary =
        typeof node.attrs.summary === "string" ? node.attrs.summary : undefined;
      const raw = typeof node.attrs.__raw === "string" ? node.attrs.__raw : "";

      const cached = cacheRef.current.get(blockId);
      if (cached?.rawSource === raw) {
        return {
          id: blockId,
          title,
          summary,
          data: cached.data,
          loadError: cached.loadError
            ? {
                message: t("editor.registryBlockLoadError", {
                  type:
                    typeof node.attrs.blockType === "string"
                      ? node.attrs.blockType
                      : "registry",
                  message:
                    cached.loadError.reason === "unreadable"
                      ? t("editor.registryBlockUnreadable")
                      : cached.loadError.reason,
                }),
                rawSource: cached.rawSource,
              }
            : undefined,
        };
      }
      if (cached) cacheRef.current.delete(blockId);

      if (pendingRef.current.get(blockId) !== raw) {
        pendingRef.current.set(blockId, raw);
        void hydrateRegistryBlockRaw(raw)
          .then((result) => {
            const live = findNode(blockId);
            const liveRaw =
              live && typeof live.node.attrs.__raw === "string"
                ? live.node.attrs.__raw
                : "";
            if (
              !isRegistryBlockHydrationCurrent(
                raw,
                pendingRef.current.get(blockId),
                liveRaw,
              )
            ) {
              if (pendingRef.current.get(blockId) === raw) {
                pendingRef.current.delete(blockId);
                bump();
              }
              return;
            }
            if (result.status === "loaded") {
              const parsed = result.block;
              const existing = cacheRef.current.get(blockId);
              if (!existing) {
                cacheRef.current.set(blockId, {
                  type: parsed.type,
                  rawSource: raw,
                  base: parsed.base,
                  data: parsed.data,
                  edited: false,
                });

                if (parsed.base.id && parsed.base.id !== blockId) {
                  const live = findNode(blockId);
                  if (
                    live &&
                    typeof live.node.attrs.__raw === "string" &&
                    live.node.attrs.__raw === raw &&
                    editor &&
                    !editor.isDestroyed
                  ) {
                    try {
                      const refreshedRaw = serializeRegistryBlockRaw(
                        parsed.type,
                        blockId,
                        live.node,
                        parsed.data,
                        parsed.base,
                      );
                      const tr = editor.state.tr.setNodeMarkup(
                        live.pos,
                        undefined,
                        {
                          ...live.node.attrs,
                          blockType: parsed.type,
                          __raw: refreshedRaw,
                        },
                      );
                      // The source still names the id the block was copied
                      // from. Every tab holding the copy makes this rewrite,
                      // so saving it would have a tab that only received the
                      // copy save it again. It reaches the saved page with the
                      // next edit.
                      tr.setMeta(EDITOR_NON_EDIT_META, true);
                      editor.view.dispatch(tr);
                      const entry = cacheRef.current.get(blockId);
                      if (entry) entry.rawSource = refreshedRaw;
                    } catch {
                      /* Keep the parsed cache; leave raw untouched if invalid. */
                    }
                  }
                }
                bump();
              }
            } else if (!cacheRef.current.has(blockId)) {
              cacheRef.current.set(blockId, {
                type:
                  typeof node.attrs.blockType === "string"
                    ? node.attrs.blockType
                    : "",
                rawSource: result.rawSource,
                data: undefined,
                edited: false,
                loadError: {
                  reason: result.message,
                },
              });
              bump();
            }
          })
          .finally(() => {
            if (pendingRef.current.get(blockId) === raw) {
              pendingRef.current.delete(blockId);
            }
          });
      }
      return undefined;
    },
    [editor, findNode, bump, t],
  );

  const onBlockDataChange = useCallback(
    (blockId: string, nextData: unknown) => {
      if (!editor || editor.isDestroyed) return;
      const found = findNode(blockId);
      if (!found) return;
      const { pos, node } = found;
      const prior = cacheRef.current.get(blockId);
      const type =
        prior?.type ||
        (typeof node.attrs.blockType === "string" ? node.attrs.blockType : "");
      if (!type) return;

      const base = prior?.base;
      cacheRef.current.set(blockId, {
        type,
        base,
        rawSource: typeof node.attrs.__raw === "string" ? node.attrs.__raw : "",
        data: nextData,
        edited: true,
      });

      let raw: string;
      try {
        raw = serializeRegistryBlockRaw(type, blockId, node, nextData, base);
      } catch {
        bump();
        return;
      }
      const updated = cacheRef.current.get(blockId);
      if (updated) updated.rawSource = raw;

      const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        __raw: raw,
      });
      editor.view.dispatch(tr);
      bump();
    },
    [editor, findNode, bump],
  );

  return useMemo(
    () => ({ getBlock, onBlockDataChange, version }),
    [getBlock, onBlockDataChange, version],
  );
}

export function VisualEditor({
  visitKey,
  editorMountMode,
  documentId,
  contentSpaceId,
  content,
  contentResetKey = null,
  externalContent = null,
  contentUpdatedAt,
  contentRevision,
  acknowledgedLocalSnapshot,
  mergedLocalSave,
  collabContentRevision,
  requestCollabSync,
  flushCollabUpdates,
  collabUpdatesRefused = false,
  onBaseAwareReconcile,
  onRemoteSnapshotChange,
  onContentRead,
  holdsNothingUnsaved,
  onTypingInHistory,
  onLiveContentShown,
  isEditorClean,
  onChange,
  onSaveContent,
  onEscape,
  onImportFiles,
  ydoc,
  observeLiveBody = false,
  bodyIsLiveCopy = false,
  replacesStoredBody = false,
  collabSynced = true,
  collabFromLocalCopy = false,
  awareness,
  user,
  editable = true,
  directoryWidgetEditing = false,
  suggesting = false,
  widgetLoadDiagnosticsActive = false,
  localFileMode = false,
  privateImageUploads = false,
  mediaUploadsBlockedMessage,
  localFilePath,
  referenceDepth,
  drawDiagrams = true,
  drawInteractiveHtml = true,
  runInteractiveHtml = false,
  onComment,
  onSuggestEdit,
  onBlockComment,
  pageCheckMarks = false,
  commentThreads,
  activeThreadId,
  hoveredThreadId,
  pendingHighlight,
  onActivateThread,
  suggestions = [],
  acceptedDecisionReadback = null,
  onAcceptedDecisionRendered,
  onAcceptedDecisionReadbackOutdated,
  proposalDecisionReadback = null,
  onProposalDecisionRendered,
  onProposalDecisionReadbackOutdated,
  activeSuggestionId,
  activeSuggestionUnitIds,
  onActivateSuggestion,
  onHoverSuggestion,
  onSuggestionReplacementIntent,
  initialSelection,
  onInitialSelectionApplied,
  onSuggestionAnchorsChange,
  showCommentIndicators = true,
  emptyDocumentPlaceholder = null,
  onJoinTitle,
  onOpenNotionPageLink,
  resolveNotionPageLink,
  notionPageId,
  onHistoryControllerChange,
  onHistoryStateChange,
  onUndoBeforeHistory,
  onRedoBeforeHistory,
  onSelectionControllerChange,
  onPersistenceControllerChange,
  onSuggestionPlacementsChange,
  blockLinks = false,
  linkedBlockId = null,
  linkedBlockFullScreen = false,
  onFullScreenClosed,
  publicInteractiveHtml,
  onBlockIdentityIds,
}: VisualEditorProps) {
  const t = useT();
  const pageCheckActions = usePageChecksActions();
  const pageChecksHere = pageCheckMarks && !!pageCheckActions?.enabled;
  const addCheckAt =
    pageChecksHere &&
    pageCheckActions.canEdit &&
    !suggesting &&
    !directoryWidgetEditing
      ? pageCheckActions.openAdd
      : undefined;
  const commentFromCheck = useStableCallback(
    (...args: Parameters<NonNullable<VisualEditorProps["onComment"]>>) => {
      onComment?.(...args);
    },
  );
  const tRef = useRef(t);
  tRef.current = t;
  const widgetBridgeActive = isEmbedMcpChatBridgeActive();
  const widgetDiagnosticsActive =
    widgetBridgeActive || widgetLoadDiagnosticsActive;
  const fileUploadStatus = useFileUploadStatus();
  const fileStorageState: "configured" | "missing" | "unknown" =
    fileUploadStatus.isError
      ? "unknown"
      : fileUploadStatus.isSuccess
        ? fileUploadStatus.data?.configured === true
          ? "configured"
          : fileUploadStatus.data?.configured === false
            ? "missing"
            : "unknown"
        : "unknown";
  const fileStorageConfigured = fileStorageState === "configured";
  const fileStorageStateRef = useRef(fileStorageState);
  fileStorageStateRef.current = fileStorageState;
  const [isFileStorageSetupOpen, setIsFileStorageSetupOpen] = useState(false);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const suggestingRef = useRef(suggesting);
  suggestingRef.current = suggesting;
  const mediaUploadsBlockedRef = useRef(mediaUploadsBlockedMessage);
  mediaUploadsBlockedRef.current = mediaUploadsBlockedMessage;
  const refuseBlockedMediaUpload = useCallback(() => {
    const message = mediaUploadsBlockedRef.current;
    if (!message) return false;
    toast(message, { id: "media-uploads-blocked" });
    return true;
  }, []);
  const privateImageTargetRef = useRef<{ documentId: string } | null>(null);
  privateImageTargetRef.current =
    privateImageUploads && documentId ? { documentId } : null;
  const privateImagesEnabled = privateImageTargetRef.current !== null;
  const usesPrivateImageUploads = useCallback(
    () => privateImageTargetRef.current !== null,
    [],
  );
  const uploadBodyImage = useCallback(
    (file: File) => uploadImageFile(file, privateImageTargetRef.current),
    [],
  );
  // Saves the page once an uploaded image is in it. Set below, once the
  // editor and its save path exist.
  const persistUploadedImageRef = useRef<() => Promise<boolean>>(
    async () => false,
  );
  // Whose image previews these are, so closing the editor lets them go.
  const [imageUploadOwner] = useState(() => ({}));
  useEffect(
    () => () => releaseImageUploadPreviewsFor(imageUploadOwner),
    [imageUploadOwner],
  );
  const imageUploadOptions = useCallback(
    (): Required<ImageUploadOptions> => ({
      persist: () => persistUploadedImageRef.current(),
      isBlocked: () => suggestingRef.current,
      owner: imageUploadOwner,
      messages: {
        added: tRef.current("editor.media.imageAdded"),
        addedMany: tRef.current("editor.media.imagesAdded"),
        broken: tRef.current("editor.media.imageBroken"),
        someFailed: (failed, total) =>
          tRef.current("editor.media.imageUploadsFailed", { failed, total }),
      },
    }),
    [imageUploadOwner],
  );
  const uploadBodyImages = useCallback(
    (view: EditorView, files: File[], position: number) =>
      uploadAndInsertImageFiles(
        view,
        files,
        position,
        uploadBodyImage,
        imageUploadOptions(),
      ),
    [imageUploadOptions, uploadBodyImage],
  );
  // Set once the editor exists; the image extension needs a stable callback.
  const uploadPendingImageFileRef =
    useRef<ContentImageOptions["onPickedImageFile"]>(undefined);
  const onPickedImageFile = useCallback<
    NonNullable<ContentImageOptions["onPickedImageFile"]>
  >(
    (request, file, attrs, onStorageUnavailable) =>
      uploadPendingImageFileRef.current?.(
        request,
        file,
        attrs,
        onStorageUnavailable,
      ),
    [],
  );
  const clipsEnabled = useFeatureFlag(CLIP_EMBED_FLAG.key);
  const videosGoToClipsRef = useRef(false);
  videosGoToClipsRef.current = clipsEnabled && Boolean(documentId);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const pendingImagePickerRef = useRef<PendingImagePicker | null>(null);
  const pendingMediaFilesRef = useRef<PendingMediaFiles | null>(null);
  const handleFileStorageSetupOpenChange = useCallback(
    (open: boolean, reason?: "dismiss" | "setup" | "connected") => {
      setIsFileStorageSetupOpen(open);
      if (!open && reason === "dismiss") pendingMediaFilesRef.current = null;
    },
    [],
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const liveBodyObserverRef = useRef<{ documentId: string; ydoc: YDoc } | null>(
    null,
  );
  liveBodyObserverRef.current =
    observeLiveBody && ydoc && documentId ? { documentId, ydoc } : null;
  const liveBodyParityTimerRef = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);
  const scheduleLiveBodyParity = useCallback((editorToMeasure: CoreEditor) => {
    const observer = liveBodyObserverRef.current;
    if (!observer) return;
    clearTimeout(liveBodyParityTimerRef.current);
    liveBodyParityTimerRef.current = setTimeout(() => {
      // Serialize and read the live copy in the same tick: anything later
      // compares two different states.
      let saved: string | null;
      try {
        saved = serializeEditorDraftForPersistence(editorToMeasure);
      } catch (error) {
        console.warn(
          "[content] could not serialize the body to compare",
          error,
        );
        return;
      }
      if (saved === null) return;
      reportLiveBodyParity(
        observer.documentId,
        measureLiveBodyParity(observer.ydoc, saved),
      );
    }, LIVE_BODY_PARITY_QUIET_MS);
  }, []);
  useEffect(() => () => clearTimeout(liveBodyParityTimerRef.current), []);
  const onSaveContentRef = useRef(onSaveContent);
  onSaveContentRef.current = onSaveContent;
  const holdsNothingUnsavedRef = useRef(holdsNothingUnsaved);
  holdsNothingUnsavedRef.current = holdsNothingUnsaved;
  const onTypingInHistoryRef = useRef(onTypingInHistory);
  onTypingInHistoryRef.current = onTypingInHistory;
  const onContentReadRef = useRef(onContentRead);
  onContentReadRef.current = onContentRead;
  const onBlockIdentityIdsRef = useRef(onBlockIdentityIds);
  onBlockIdentityIdsRef.current = onBlockIdentityIds;
  const onActivateThreadRef = useRef(onActivateThread);
  onActivateThreadRef.current = onActivateThread;
  const activeThreadIdRef = useRef(activeThreadId);
  activeThreadIdRef.current = activeThreadId;
  const onActivateSuggestionRef = useRef(onActivateSuggestion);
  onActivateSuggestionRef.current = onActivateSuggestion;
  const onHoverSuggestionRef = useRef(onHoverSuggestion);
  onHoverSuggestionRef.current = onHoverSuggestion;
  const onSuggestionReplacementIntentRef = useRef(
    onSuggestionReplacementIntent,
  );
  onSuggestionReplacementIntentRef.current = onSuggestionReplacementIntent;
  const suggestionTransactionSelections = useRef(
    new WeakMap<Transaction, Selection>(),
  );
  const onHistoryStateChangeRef = useRef(onHistoryStateChange);
  onHistoryStateChangeRef.current = onHistoryStateChange;
  const onUndoBeforeHistoryRef = useRef(onUndoBeforeHistory);
  onUndoBeforeHistoryRef.current = onUndoBeforeHistory;
  const onRedoBeforeHistoryRef = useRef(onRedoBeforeHistory);
  onRedoBeforeHistoryRef.current = onRedoBeforeHistory;
  const historyStateNotificationRef = useRef<VisualEditorHistoryState | null>(
    null,
  );
  const deliveredHistoryStateRef = useRef<VisualEditorHistoryState | null>(
    null,
  );
  const historyStateNotificationQueuedRef = useRef(false);
  const editorMountedRef = useRef(false);
  const lastFocusedSelectionRef = useRef<VisualEditorSelectionSnapshot | null>(
    null,
  );
  const preservedContentEditableRef = useRef<string | null | undefined>(
    undefined,
  );
  useEffect(() => {
    lastFocusedSelectionRef.current = null;
  }, [documentId]);
  const notifyHistoryStateChange = useCallback(
    (state: VisualEditorHistoryState) => {
      historyStateNotificationRef.current = state;
      if (historyStateNotificationQueuedRef.current) return;
      historyStateNotificationQueuedRef.current = true;
      queueMicrotask(() => {
        historyStateNotificationQueuedRef.current = false;
        const next = historyStateNotificationRef.current;
        historyStateNotificationRef.current = null;
        if (!editorMountedRef.current || !next) return;
        const delivered = deliveredHistoryStateRef.current;
        if (
          delivered?.canUndo === next.canUndo &&
          delivered.canRedo === next.canRedo
        )
          return;
        deliveredHistoryStateRef.current = next;
        onHistoryStateChangeRef.current?.(next);
      });
    },
    [],
  );
  useEffect(() => {
    editorMountedRef.current = true;
    return () => {
      editorMountedRef.current = false;
      historyStateNotificationRef.current = null;
    };
  }, []);
  const onMediaSourceCommittedRef = useRef<
    ((editor: CoreEditor, transaction: Transaction) => void) | null
  >(null);
  const onMediaSourceCommitted = useCallback(
    (editor: CoreEditor, transaction: Transaction) => {
      onMediaSourceCommittedRef.current?.(editor, transaction);
    },
    [],
  );
  const threadsRef = useRef(commentThreads);
  threadsRef.current = commentThreads;
  const onBlockCommentRef = useRef(onBlockComment);
  onBlockCommentRef.current = onBlockComment;
  const canCommentOnBlocks = !!onBlockComment;
  const savesVideoIds = useCallback(
    (view: EditorView) => view.editable && !suggestingRef.current,
    [],
  );
  // A tab that can't save an id comments on a video only by the id it already
  // goes by, so a video that goes by none shows no Comment button there.
  const canCommentOnVideo = useCallback(
    (view: EditorView, pos: number) =>
      savesVideoIds(view) || !!commentAnchorBlockAt(view.state.doc, pos),
    [savesVideoIds],
  );
  const onVideoComment = useMemo<ContentVideoOptions["onVideoComment"]>(
    () =>
      canCommentOnBlocks
        ? (view, pos, offsetTop) => {
            const { doc } = view.state;
            const node = doc.nodeAt(pos);
            if (!node) return;
            const canWrite = savesVideoIds(view);
            // A video whose id another video shares goes by none, so it gets
            // an id of its own before a thread can point at it.
            const blockId =
              commentAnchorBlockAt(doc, pos)?.blockId ??
              (canWrite ? createContentBlockId("video") : null);
            if (!blockId) return;
            // A thread names a video saved without an id by its derived id.
            // Writing that down saves the id with the page, so an agent that
            // reads the page finds it instead of minting one that strands it.
            if (node.attrs.blockId !== blockId && canWrite)
              view.dispatch(
                view.state.tr
                  .setNodeAttribute(pos, "blockId", blockId)
                  .setMeta("addToHistory", false),
              );
            onBlockCommentRef.current?.(
              {
                blockId,
                blockType: "video",
                from: pos,
                to: pos + node.nodeSize,
              },
              offsetTop,
            );
          }
        : undefined,
    [canCommentOnBlocks, savesVideoIds],
  );
  const onMediaComment = useMemo<ContentImageOptions["onImageComment"]>(
    () =>
      canCommentOnBlocks
        ? (view, pos, offsetTop) => {
            const node = view.state.doc.nodeAt(pos);
            const block = commentAnchorBlockAt(view.state.doc, pos);
            if (!node || !block) return;
            onBlockCommentRef.current?.(
              {
                blockId: block.blockId,
                blockType: block.blockType,
                from: pos,
                to: pos + node.nodeSize,
              },
              offsetTop,
            );
          }
        : undefined,
    [canCommentOnBlocks],
  );
  const findCommentQuote = useCallback(
    (threadId: string, doc: ProseMirrorNode) => {
      const thread = threadsRef.current?.find((t) => t.threadId === threadId);
      if (!thread || thread.resolved) return null;
      return resolveAnchor(doc, threadAnchor(thread));
    },
    [],
  );
  const onImageFilePickerRequest = useCallback(
    (request: PendingImagePicker) => {
      runIfMediaCreationAllowed(suggestingRef.current, () => {
        if (pendingImagePickerRef.current) return;
        if (refuseBlockedMediaUpload()) {
          const view = historyEditorRef.current?.view;
          if (view) restorePendingImagePicker(view, request);
          return;
        }
        if (
          !privateImageTargetRef.current &&
          fileStorageStateRef.current !== "configured"
        ) {
          if (editor) restorePendingImagePicker(editor.view, request);
          setIsFileStorageSetupOpen(true);
          return;
        }
        pendingImagePickerRef.current = request;
        imageFileInputRef.current?.click();
      });
    },
    [],
  );
  useEffect(() => {
    if (!fileStorageConfigured) return;
    setIsFileStorageSetupOpen(false);
    const pending = pendingMediaFilesRef.current;
    pendingMediaFilesRef.current = null;
    if (
      !pending ||
      pending.documentId !== (documentId ?? null) ||
      !pending.view.dom.isConnected ||
      suggestingRef.current
    ) {
      return;
    }
    if (pending.imageFiles.length > 0) {
      void uploadBodyImages(pending.view, pending.imageFiles, pending.position);
    }
    if (pending.videoFiles.length > 0) {
      void uploadAndInsertVideoFiles(
        pending.view,
        pending.videoFiles,
        pending.position,
      );
    }
    if (pending.audioFiles.length > 0) {
      void uploadAndInsertAudioFiles(
        pending.view,
        pending.audioFiles,
        pending.position,
      );
    }
  }, [documentId, fileStorageConfigured, uploadBodyImages]);
  const canMutateMedia = useCallback(() => !suggestingRef.current, []);
  const isSuggesting = useCallback(() => suggestingRef.current, []);
  const onSuggestionRefused = useCallback(() => {
    toast(tRef.current("editor.blockMenu.lockedSuggesting"), {
      id: "suggesting-refused-block",
    });
  }, []);
  const analyticsLinks = useActionQuery(
    "get-analytics-links",
    {},
    {
      enabled: Boolean(documentId) && editable && !localFileMode,
      staleTime: Infinity,
      retry: false,
    },
  );
  const analyticsLinkOriginsRef = useRef<readonly string[]>([]);
  analyticsLinkOriginsRef.current = analyticsLinks.data?.linkOrigins ?? [];
  const getAnalyticsChartPasteContext = useCallback(
    () =>
      documentId && !localFileMode
        ? {
            documentId,
            canEdit: !suggestingRef.current,
            linkOrigins: analyticsLinkOriginsRef.current,
            t: tRef.current,
          }
        : null,
    [documentId, localFileMode],
  );
  const linkCardOrigins = useActionQuery(
    "get-link-card-origins",
    {},
    {
      enabled: Boolean(documentId) && editable && !localFileMode,
      staleTime: Infinity,
      retry: false,
    },
  );
  const linkCardAppUrlsRef = useRef<LinkCardPasteContext["appUrls"]>({});
  useEffect(() => {
    linkCardAppUrlsRef.current = linkCardOrigins.data ?? {};
  }, [linkCardOrigins.data]);
  const getLinkCardPasteContext = useCallback(
    () =>
      documentId && !localFileMode
        ? {
            canEdit: !suggestingRef.current,
            appUrls: linkCardAppUrlsRef.current,
          }
        : null,
    [documentId, localFileMode],
  );
  const onFormPageRef = useRef(false);
  onFormPageRef.current = useFormCanvas() !== null;
  const getContentFormPasteContext = useCallback(
    () =>
      documentId && !localFileMode
        ? {
            canEdit: !suggestingRef.current,
            appOrigin: window.location.origin,
            onFormPage: onFormPageRef.current,
          }
        : null,
    [documentId, localFileMode],
  );
  const designLinks = useActionQuery(
    "get-design-links",
    {},
    {
      enabled: Boolean(documentId) && editable && !localFileMode,
      staleTime: Infinity,
      retry: false,
    },
  );
  const designLinkOriginsRef = useRef<readonly string[]>([]);
  designLinkOriginsRef.current = designLinks.data?.linkOrigins ?? [];
  const getDesignScreenPasteContext = useCallback(
    () =>
      documentId && !localFileMode
        ? {
            documentId,
            canEdit: !suggestingRef.current,
            linkOrigins: designLinkOriginsRef.current,
            t: tRef.current,
          }
        : null,
    [documentId, localFileMode],
  );
  const isVisualEditorFocused = useCallback((editor: CoreEditor) => {
    if (editor.isFocused) return true;
    const activeElement = editor.view.dom.ownerDocument.activeElement;
    return Boolean(
      activeElement?.matches(".content-toggle__summary") &&
      editor.view.dom.contains(activeElement),
    );
  }, []);

  const fallbackAwareness = useMemo(() => {
    if (awareness) return null;
    if (!ydoc) return null;
    const a = new Awareness(ydoc);
    if (user) {
      a.setLocalStateField("user", user);
    }
    return a;
  }, [awareness, user, ydoc]);
  const localAwareness = awareness ?? fallbackAwareness;

  useEffect(() => {
    if (localAwareness && user) {
      localAwareness.setLocalStateField("user", user);
    }
  }, [localAwareness, user]);

  useEffect(() => {
    return () => {
      fallbackAwareness?.setLocalState(null);
      fallbackAwareness?.destroy();
    };
  }, [fallbackAwareness]);

  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const onImportFilesRef = useRef(onImportFiles);
  onImportFilesRef.current = onImportFiles;
  const emptyDocumentPlaceholderRef = useRef(emptyDocumentPlaceholder);
  const getEmptyDocumentPlaceholder = useCallback(
    () => emptyDocumentPlaceholderRef.current,
    [],
  );
  const extensions = useMemo(
    () => [
      ...createVisualEditorExtensions({
        documentId,
        ydoc,
        localAwareness,
        user,
        onMediaComment,
        onVideoComment,
        canCommentOnVideo,
        onImageFilePickerRequest,
        usesPrivateImageUploads,
        onPickedImageFile,
        canMutateMedia,
        refuseMediaUpload: refuseBlockedMediaUpload,
        isSuggesting,
        onSuggestionRefused,
        onJoinTitle,
        onOpenNotionPageLink,
        resolveNotionPageLink,
        localFilePath,
        referenceDepth,
        drawDiagrams,
        drawInteractiveHtml,
        emptyBlockPlaceholder: t("editor.emptyBlockPlaceholder"),
        emptyDocumentPlaceholder: getEmptyDocumentPlaceholder,
        onMediaSourceCommitted,
        findCommentQuote,
        analyticsChartPaste: getAnalyticsChartPasteContext,
        linkCardPaste: getLinkCardPasteContext,
        designScreenPaste: getDesignScreenPasteContext,
        contentFormPaste: getContentFormPasteContext,
      }),
      Extension.create({
        name: "suggestingCaretOnPageSwap",
        addProseMirrorPlugins() {
          return [
            new Plugin({
              // The suggestion draft starting over from a newer Page swaps the
              // editor's content; the caret stays by the text around it.
              appendTransaction(transactions, oldState, newState) {
                if (
                  !isSuggesting() ||
                  !guardsRef.current?.isSettingContentRef.current ||
                  !oldState.selection.empty ||
                  !transactions.some((transaction) => transaction.docChanged)
                )
                  return null;
                const at = caretAfterPageSwap(
                  oldState.doc,
                  oldState.selection.from,
                  newState.doc,
                );
                if (at === null || at === newState.selection.from) return null;
                return newState.tr.setSelection(
                  TextSelection.create(newState.doc, at),
                );
              },
            }),
          ];
        },
      }),
      Extension.create({
        name: "contentEditorEscape",
        // Last, so editor Escape handlers such as the table's run first. Not 0:
        // TipTap reads a priority of 0 as unset, which puts this first instead.
        priority: 1,
        addProseMirrorPlugins() {
          return [
            new Plugin({
              props: {
                handleKeyDown(view, event) {
                  if (
                    event.key !== "Escape" ||
                    event.defaultPrevented ||
                    event.isComposing ||
                    event.keyCode === 229 ||
                    event.target !== view.dom ||
                    !onEscapeRef.current
                  )
                    return false;
                  event.preventDefault();
                  onEscapeRef.current();
                  return true;
                },
              },
            }),
          ];
        },
      }),
    ],
    [
      documentId,
      ydoc,
      localAwareness,
      user,
      onMediaComment,
      onVideoComment,
      canCommentOnVideo,
      onImageFilePickerRequest,
      usesPrivateImageUploads,
      onPickedImageFile,
      canMutateMedia,
      refuseBlockedMediaUpload,
      isSuggesting,
      onSuggestionRefused,
      onJoinTitle,
      onOpenNotionPageLink,
      resolveNotionPageLink,
      localFilePath,
      referenceDepth,
      drawDiagrams,
      drawInteractiveHtml,
      t,
      getEmptyDocumentPlaceholder,
      onMediaSourceCommitted,
      findCommentQuote,
      getAnalyticsChartPasteContext,
      getLinkCardPasteContext,
      getDesignScreenPasteContext,
      getContentFormPasteContext,
    ],
  );

  const guardsRef = useRef<UseCollabReconcileResult | null>(null);
  const draftEmissionGenerationRef = useRef(0);
  // Parent draft emissions are deferred; verification must see document changes synchronously.
  const documentVersionRef = useRef<object>({});
  const observedDocumentRef = useRef<ProseMirrorNode | null>(null);
  const pendingDraftEmissionsRef = useRef<Array<() => void>>([]);
  const drainPendingDraftEmissions = useCallback(() => {
    const pending = pendingDraftEmissionsRef.current;
    pendingDraftEmissionsRef.current = [];
    for (const emit of pending) emit();
  }, []);
  const lastUserEditIntentAtRef = useRef(0);
  const hasUserEditIntentRef = useRef(false);
  // Set by a person's typing that lands before the live copy's seed check
  // finishes, and cleared when a seed, a restore or another tab replaces it.
  const unseededEditRef = useRef(false);
  // The Page text sent up for each version of the editor's document, so the
  // highlights can tell whether the Page's drafts have caught up with it.
  const sentContentRef = useRef(new WeakMap<ProseMirrorNode, string>());
  const lastLocalFileEmissionRef = useRef<{
    content: string;
    markdown: string;
  } | null>(null);
  const lastLocalFileContentRef = useRef(content);
  if (lastLocalFileContentRef.current !== content) {
    lastLocalFileContentRef.current = content;
    lastLocalFileEmissionRef.current = null;
  }
  const markUserEditIntent = useCallback(() => {
    lastUserEditIntentAtRef.current = Date.now();
    hasUserEditIntentRef.current = true;
  }, []);
  const persistEditorContent = useCallback(
    (
      editorToPersist: CoreEditor,
      options?: {
        markdown?: string;
        immediate?: boolean;
        userInitiated?: boolean;
        strict?: boolean;
      },
    ) => {
      const guards = guardsRef.current;
      if (!guards) return "failed" as const;
      try {
        const serialized = serializeEditorDraftForPersistence(editorToPersist);
        if (serialized === null)
          return options?.strict === true
            ? ("failed" as const)
            : ("unchanged" as const);
        scheduleLiveBodyParity(editorToPersist);
        onContentReadRef.current?.(serialized);
        const normalized = options?.markdown ?? serialized;
        sentContentRef.current.set(editorToPersist.state.doc, normalized);
        onBlockIdentityIdsRef.current?.(
          normalized,
          editorDocBlockIds(editorToPersist.state.doc),
        );
        const lastLocalFileEmission = lastLocalFileEmissionRef.current;
        const localFileBody =
          lastLocalFileEmission?.content === content
            ? lastLocalFileEmission.markdown
            : content;
        if (
          localFileMode &&
          normalized === localFileBody &&
          options?.strict !== true
        )
          return "unchanged" as const;
        if (
          !shouldPersistEffectivelyEmptyEditorUpdate({
            nextContent: normalized,
            userInitiated: options?.userInitiated === true,
          })
        ) {
          return "unchanged" as const;
        }
        if (options?.immediate && onSaveContentRef.current) {
          lastLocalFileEmissionRef.current = { content, markdown: normalized };
          return onSaveContentRef.current(normalized);
        }
        if (options?.immediate) return "failed" as const;
        if (!guards.registerEmitted(normalized)) return "unchanged" as const;
        lastLocalFileEmissionRef.current = { content, markdown: normalized };
        const generation = draftEmissionGenerationRef.current;
        pendingDraftEmissionsRef.current.push(() => {
          if (generation === draftEmissionGenerationRef.current)
            onChangeRef.current(normalized);
        });
        setTimeout(drainPendingDraftEmissions, 0);
        return "scheduled" as const;
      } catch (err: any) {
        toast.error(
          t("editor.markdownSerializationError", { message: err.message }),
        );
        console.error("Markdown serialization error:", err);
        return "failed" as const;
      }
    },
    [
      content,
      drainPendingDraftEmissions,
      localFileMode,
      scheduleLiveBodyParity,
      t,
    ],
  );
  // A remote snapshot is the whole live document, so it already holds local
  // typing whose deferred report has not run. Reporting that typing first keeps
  // it a local edit; otherwise the snapshot absorbs it and an older save's
  // acknowledgment can clear the only journaled copy.
  const reportRemoteSnapshot = useCallback(
    (markdown: string) => {
      drainPendingDraftEmissions();
      onRemoteSnapshotChange?.(markdown);
    },
    [drainPendingDraftEmissions, onRemoteSnapshotChange],
  );
  onMediaSourceCommittedRef.current = async (editorToPersist, transaction) => {
    if (suggestingRef.current) return;
    const guards = guardsRef.current;
    if (!guards || guards.shouldIgnoreUpdate(transaction)) return;
    try {
      const saveResult = await persistEditorContent(editorToPersist, {
        immediate: true,
        userInitiated: true,
      });
      if (!isEditorDraftSaveAccepted(saveResult)) {
        throw new Error(t("empty.genericError"));
      }
    } catch (error) {
      reportWriteFailure(error, { label: t("empty.genericError") });
      console.error("Media source persistence error:", error);
    }
  };

  const historyEditorRef = useRef<CoreEditor | null>(null);
  const acknowledgedRestoreRef = useRef<{
    documentId: string | null;
    content: string;
    contentUpdatedAt: string;
    contentRevision: string | null;
    collabContentRevision?: string | null;
  } | null>(null);
  const selectionSyncTimerRef = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);
  const editableRef = useRef(editable);
  const editor = useEditor({
    onCreate: ({ editor }) => {
      if (editor.isDestroyed || !editor.view.dom.isConnected) return;
      if (documentId && visitKey !== undefined) {
        observeEditorMount(
          editor,
          documentId,
          visitKey,
          editorMountMode ??
            (!editable ? "readonly" : suggesting ? "suggesting" : "editing"),
        );
      }
    },
    extensions,
    content: ydoc ? undefined : nfmToDoc(content),
    editorProps: {
      attributes: () => ({
        class: "content-editor",
        ...(editableRef.current ? {} : { role: "none" }),
      }),
      handleDrop(view, event) {
        const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
        if (
          view.editable &&
          onImportFilesRef.current &&
          droppedFiles.some(
            (file) =>
              isMarkdownFilePath(file.name) || /[.]zip$/i.test(file.name),
          )
        ) {
          event.preventDefault();
          setIsDraggingMedia(false);
          onImportFilesRef.current(droppedFiles);
          return true;
        }
        if (view.editable) markUserEditIntent();
        setIsDraggingMedia(false);
        if (!view.editable || !event.dataTransfer) return false;

        const imageFiles = getImageFiles(event.dataTransfer.files);
        const videoFiles = getVideoFiles(event.dataTransfer.files);
        const audioFiles = getAudioFiles(event.dataTransfer.files);
        if (
          imageFiles.length === 0 &&
          videoFiles.length === 0 &&
          audioFiles.length === 0
        ) {
          return false;
        }
        if (refuseBlockedMediaUpload()) {
          event.preventDefault();
          return true;
        }
        return runIfMediaCreationAllowed(suggestingRef.current, () => {
          event.preventDefault();
          const coords = view.posAtCoords({
            left: event.clientX,
            top: event.clientY,
          });
          const position = coords?.pos ?? view.state.selection.from;
          const videosToClips =
            videosGoToClipsRef.current && videoFiles.length > 0;
          const storedVideoFiles = videosToClips ? [] : videoFiles;
          if (videosToClips) {
            insertVideoFilesForClips(
              view,
              videoFiles,
              position,
              tRef.current("clipEmbed.uploadType"),
            );
            if (imageFiles.length === 0 && audioFiles.length === 0) return;
          }
          if (
            fileStorageStateRef.current !== "configured" &&
            mediaNeedsFileStorage(
              { imageFiles, videoFiles: storedVideoFiles, audioFiles },
              privateImageTargetRef.current !== null,
            )
          ) {
            pendingMediaFilesRef.current = {
              view,
              documentId: documentId ?? null,
              imageFiles,
              videoFiles: storedVideoFiles,
              audioFiles,
              position,
            };
            setIsFileStorageSetupOpen(true);
            return;
          }
          if (imageFiles.length > 0) {
            void uploadBodyImages(view, imageFiles, position);
          }
          if (storedVideoFiles.length > 0) {
            void uploadAndInsertVideoFiles(view, storedVideoFiles, position);
          }
          if (audioFiles.length > 0) {
            void uploadAndInsertAudioFiles(view, audioFiles, position);
          }
        });
      },
      handlePaste(view, event) {
        if (view.editable) markUserEditIntent();
        if (!view.editable || !event.clipboardData) return false;
        // Excel puts a picture of the copied cells beside them: paste the
        // cells as a table, not the picture.
        if (isSpreadsheetPicture(event.clipboardData)) return false;

        const imageFiles = getImageFiles(event.clipboardData.files);
        const videoFiles = getVideoFiles(event.clipboardData.files);
        const audioFiles = getAudioFiles(event.clipboardData.files);
        if (
          imageFiles.length === 0 &&
          videoFiles.length === 0 &&
          audioFiles.length === 0
        ) {
          return false;
        }
        if (refuseBlockedMediaUpload()) {
          event.preventDefault();
          return true;
        }
        return runIfMediaCreationAllowed(suggestingRef.current, () => {
          event.preventDefault();
          const videosToClips =
            videosGoToClipsRef.current && videoFiles.length > 0;
          const storedVideoFiles = videosToClips ? [] : videoFiles;
          if (videosToClips) {
            insertVideoFilesForClips(
              view,
              videoFiles,
              view.state.selection.from,
              tRef.current("clipEmbed.uploadType"),
            );
            if (imageFiles.length === 0 && audioFiles.length === 0) return;
          }
          if (
            fileStorageStateRef.current !== "configured" &&
            mediaNeedsFileStorage(
              { imageFiles, videoFiles: storedVideoFiles, audioFiles },
              privateImageTargetRef.current !== null,
            )
          ) {
            pendingMediaFilesRef.current = {
              view,
              documentId: documentId ?? null,
              imageFiles,
              videoFiles: storedVideoFiles,
              audioFiles,
              position: view.state.selection.from,
            };
            setIsFileStorageSetupOpen(true);
            return;
          }
          if (imageFiles.length > 0) {
            void uploadBodyImages(view, imageFiles, view.state.selection.from);
          }
          if (storedVideoFiles.length > 0) {
            void uploadAndInsertVideoFiles(
              view,
              storedVideoFiles,
              view.state.selection.from,
            );
          }
          if (audioFiles.length > 0) {
            void uploadAndInsertAudioFiles(
              view,
              audioFiles,
              view.state.selection.from,
            );
          }
        });
      },
      handleDOMEvents: {
        beforeinput(view, event) {
          const historyInput =
            event.inputType === "historyUndo" ||
            event.inputType === "historyRedo";
          if (historyInput && suggestionDecisionHoldsHistory(view.state)) {
            event.preventDefault();
            return true;
          }
          if (historyInput && view.editable && historyEditorRef.current) {
            event.preventDefault();
            const undo = event.inputType === "historyUndo";
            const before = undo
              ? onUndoBeforeHistoryRef.current
              : onRedoBeforeHistoryRef.current;
            if (before?.()) return true;
            runPersistableHistoryCommand(
              historyEditorRef.current,
              undo ? "undo" : "redo",
            );
            return true;
          }
          if (view.editable) markUserEditIntent();
          return false;
        },
        keydown(view, event) {
          if (view.editable) markUserEditIntent();
          if (
            (event.metaKey || event.ctrlKey) &&
            !event.altKey &&
            (event.key.toLowerCase() === "z" ||
              event.key.toLowerCase() === "y") &&
            suggestionDecisionHoldsHistory(view.state)
          ) {
            event.preventDefault();
            return true;
          }
          const historyKey = event.key.toLowerCase();
          if (
            view.editable &&
            (event.metaKey || event.ctrlKey) &&
            !event.altKey &&
            (historyKey === "z" ||
              (historyKey === "y" &&
                !event.shiftKey &&
                (isApplePlatform() ? event.metaKey : event.ctrlKey))) &&
            historyEditorRef.current
          ) {
            event.preventDefault();
            const redo = historyKey === "y" || event.shiftKey;
            const before = redo
              ? onRedoBeforeHistoryRef.current
              : onUndoBeforeHistoryRef.current;
            if (before?.()) return true;
            runPersistableHistoryCommand(
              historyEditorRef.current,
              redo ? "redo" : "undo",
            );
            return true;
          }
          return false;
        },
        cut(view) {
          if (view.editable) markUserEditIntent();
          return false;
        },
        dragover(view, event) {
          if (
            !view.editable ||
            (!hasImageFiles(event.dataTransfer) &&
              !hasVideoFiles(event.dataTransfer) &&
              !hasAudioFiles(event.dataTransfer))
          ) {
            return false;
          }
          return runIfMediaCreationAllowed(suggestingRef.current, () => {
            event.preventDefault();
            event.dataTransfer!.dropEffect = "copy";
            if (!mediaUploadsBlockedRef.current) setIsDraggingMedia(true);
          });
        },
        dragleave(view, event) {
          const wrapper = view.dom.closest(".visual-editor-wrapper");
          if (
            !wrapper ||
            !(event.relatedTarget instanceof Node) ||
            !wrapper.contains(event.relatedTarget)
          ) {
            setIsDraggingMedia(false);
          }
          return false;
        },
      },
    },
    editable,
    onTransaction: ({ editor, transaction }) => {
      if (observedDocumentRef.current !== editor.state.doc) {
        observedDocumentRef.current = editor.state.doc;
        documentVersionRef.current = {};
      }
      notifyHistoryStateChange({
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
      });
    },
    onSelectionUpdate: ({ editor }) => {
      if (!documentId) return;
      clearTimeout(selectionSyncTimerRef.current);
      selectionSyncTimerRef.current = setTimeout(() => {
        if (editor.isDestroyed) return;
        const { from, to } = editor.state.selection;
        writeContentSelectionState(
          buildContentSelectionPayload(editor.state.doc, documentId, from, to),
        );
      }, SELECTION_SYNC_DEBOUNCE_MS);
    },
    onUpdate: ({ editor, transaction }) => {
      const guards = guardsRef.current;
      guards?.reportRemoteUpdate(transaction);
      if (!guards) return;
      const userInitiated = hasDirectUserEditEvidence({
        editorFocused: editor.isFocused,
        explicitUserEdit:
          transaction.getMeta(LOCAL_FILE_USER_EDIT_META) === true,
        recentUserEditIntent:
          Date.now() - lastUserEditIntentAtRef.current < 2000,
        transactionUiEvent: transaction.getMeta("uiEvent"),
      });
      if (guards.shouldIgnoreUpdate(transaction)) {
        // The guards drop every edit until the live copy's seed check
        // finishes, so typing that lands first is saved once it does, unless
        // the seed replaces it.
        if (guards.isSettingContentRef.current) {
          unseededEditRef.current = false;
        } else if (
          guards.initialSeedPending &&
          userInitiated &&
          isLocalEditorEdit(transaction)
        ) {
          unseededEditRef.current = true;
        }
        return;
      }
      if (!isLocalEditorEdit(transaction)) return;
      hasUserEditIntentRef.current = true;
      if (isActiveSlashCommandDraft(editor)) return;
      if (shouldSkipMediaDraftPersistence(editor)) return;
      const priorSelection =
        suggestionTransactionSelections.current.get(transaction);
      const replacementIntent =
        onSuggestionReplacementIntentRef.current && priorSelection
          ? suggestionReplacementIntentForTransaction(
              transaction,
              priorSelection,
            )
          : null;
      if (replacementIntent) {
        onSuggestionReplacementIntentRef.current?.(replacementIntent);
      }
      unseededEditRef.current = false;
      void persistEditorContent(editor, { userInitiated });
    },
  });
  historyEditorRef.current = editor;
  const turnTableIntoCollection = useTurnTableIntoCollection({
    editor,
    documentId,
    bodyIsLiveCopy,
    persist: (markdown) =>
      Promise.resolve(
        persistEditorContent(editor, {
          markdown,
          immediate: true,
          userInitiated: true,
        }),
      ).then(isEditorDraftSaveAccepted),
  });
  const turnCollectionIntoTable = useTurnCollectionIntoTable(editor);
  const appliedContentResetKeyRef = useRef(contentResetKey);
  useLayoutEffect(() => {
    if (!editor || appliedContentResetKeyRef.current === contentResetKey)
      return;
    appliedContentResetKeyRef.current = contentResetKey;
    if (ydoc || docToNfm(editor.getJSON() as any) === content) return;
    editor
      .chain()
      .command(({ tr }) => {
        tr.setMeta("addToHistory", false);
        return true;
      })
      .setContent(nfmToDoc(content), { emitUpdate: false })
      .run();
  }, [content, contentResetKey, editor, ydoc]);
  const externalContentRef = useRef(externalContent);
  externalContentRef.current = externalContent;
  const externalContentKey = externalContent?.key ?? null;
  useLayoutEffect(() => {
    if (!editor || externalContentKey === null) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const merge = () => {
      const request = externalContentRef.current;
      if (editor.isDestroyed || request?.key !== externalContentKey) return;
      // A slash command or an upload in progress isn't reported yet, and
      // changing the text mid-composition (an IME) breaks the word being
      // composed.
      const live = editable ? serializeEditorDraftForPersistence(editor) : null;
      if (
        editable &&
        (live === null ||
          isActiveSlashCommandDraft(editor) ||
          editor.view.composing)
      ) {
        retry = setTimeout(merge, 300);
        return;
      }
      // Text the editor can't hold would throw here or empty the editor, so
      // the merge checks its result before committing it.
      const parsedTexts = new Map<string, ProseMirrorNode | null>();
      const parse = (text: string) => {
        if (!parsedTexts.has(text)) {
          parsedTexts.set(text, parseNfmForCollabReconcile(editor, text));
        }
        return parsedTexts.get(text) ?? null;
      };
      const next = request.merge(
        hasUserEditIntentRef.current ? live : null,
        (text) => parse(text) !== null,
      );
      if (next === null || next === live) return;
      const parsed = parse(next);
      if (!parsed) return;
      // The merge holds everything typed so far, so typing that is still
      // being reported would only undo it.
      draftEmissionGenerationRef.current += 1;
      if (applyDocSurgically(editor, parsed) === "failed") {
        editor
          .chain()
          .command(({ tr }) => {
            tr.setMeta("addToHistory", false);
            return true;
          })
          .setContent(parsed.toJSON(), { emitUpdate: false })
          .run();
      }
    };
    merge();
    return () => clearTimeout(retry);
  }, [editable, editor, externalContentKey]);
  useEffect(() => {
    if (!editor) return;
    const capture = ({ transaction }: { transaction: Transaction }) => {
      suggestionTransactionSelections.current.set(
        transaction,
        editor.state.selection,
      );
    };
    editor.on("beforeTransaction", capture);
    return () => {
      editor.off("beforeTransaction", capture);
    };
  }, [editor]);

  // It checks the page's blocks at once, so not before the page is in.
  useEffect(() => {
    if (!documentId || !collabSynced) return;
    return watchClipUploadBlocks(editor, documentId, (upload, cancelled) => {
      void announceClipCancel(cancelled, {
        recordingId: upload.recordingId,
        cancelledKey: "clipEmbed.uploadCancelledBlockGone",
        t: tRef.current,
      });
    });
  }, [collabSynced, documentId, editor]);

  useEffect(() => {
    if (!editor) {
      onPersistenceControllerChange?.(null);
      return;
    }
    if (observedDocumentRef.current !== editor.state.doc) {
      observedDocumentRef.current = editor.state.doc;
      documentVersionRef.current = {};
    }
    onPersistenceControllerChange?.({
      get version() {
        return documentVersionRef.current;
      },
      flushLatest: async () => {
        if (
          !shouldFlushVisualEditorDraft({
            hasUserEditIntent: hasUserEditIntentRef.current,
          })
        ) {
          return true;
        }
        // The save callback owns permission for drafts entered before an edit lock.
        const result = await Promise.resolve(
          persistEditorContent(editor, {
            immediate: true,
            userInitiated: true,
            strict: true,
          }),
        );
        return isEditorDraftSaveAccepted(result);
      },
    });
    return () => onPersistenceControllerChange?.(null);
  }, [editable, editor, onPersistenceControllerChange, persistEditorContent]);

  const savesBlockIds = editable && !suggesting;
  // The saved copy can lack IDs the server's copy has, and stamping those
  // again is a save the page didn't need.
  useBlockIdentityStamps({
    editor,
    documentId,
    enabled: blockLinks && !collabFromLocalCopy && (savesBlockIds || !ydoc),
    kinds: savesBlockIds ? undefined : COMMENT_TABLE_ID_BLOCK_TYPES,
  });
  usePublicBlockIds(editor, publicInteractiveHtml?.blockIds);
  const linkDocumentId = blockLinks
    ? documentId
    : publicInteractiveHtml?.documentId;
  const fullScreenBlockId = linkedBlockFullScreen ? linkedBlockId : null;
  const [fullScreenPos, setFullScreenPos] = useState<number | null>(null);
  const [openedBlockId, setOpenedBlockId] = useState(fullScreenBlockId);
  if (fullScreenBlockId !== openedBlockId) {
    setOpenedBlockId(fullScreenBlockId);
    setFullScreenPos(null);
  }
  useLinkedBlockReveal({
    editor,
    documentId: linkDocumentId,
    blockId: linkDocumentId ? linkedBlockId : null,
    fullScreen: linkedBlockFullScreen,
    ready: collabSynced,
    onRevealed: ({ pos, node }) => {
      if (linkedBlockFullScreen && isInteractiveHtmlCodeBlock(node)) {
        setFullScreenPos(pos);
      }
    },
    onDeleted: () => toast(tRef.current("editor.blockMenu.linkedBlockDeleted")),
    onMissing: () =>
      toast.error(tRef.current("editor.blockMenu.linkedBlockMissing")),
    onFailed: () =>
      toast.error(tRef.current("editor.blockMenu.linkedBlockLookupFailed")),
  });
  const copyBlockLink = useCallback(
    (block: BlockAt, options?: { fullScreen?: boolean }) => {
      if (!linkDocumentId) return;
      const copy = async (id: string | null) => {
        if (!id) {
          toast.error(tRef.current("editor.blockMenu.linkNotReady"));
          return;
        }
        const url = blockLinkUrl(linkDocumentId, id, options);
        if (await writeClipboardText(url)) {
          toast.success(tRef.current("editor.blockMenu.linkCopied"));
        } else {
          toast.error(tRef.current("editor.blockMenu.copyLinkFailed"));
        }
      };
      const held = heldBlockLinkId(editor.state.doc, block);
      if (held) {
        void copy(held);
        return;
      }
      const canWrite = editable && !suggestingRef.current;
      void blockLinkId({
        editor,
        block,
        documentId: linkDocumentId,
        stamp: canWrite,
        save: canWrite
          ? async () => {
              if (bodyIsLiveCopy) {
                if (
                  flushCollabUpdates &&
                  !(await flushBeforeSave(() =>
                    flushCollabUpdates({ editsSoFar: true }),
                  ))
                )
                  return false;
                await requestCollabSync?.();
              } else {
                await persistEditorContent(editor, {
                  immediate: true,
                  userInitiated: true,
                });
              }
              return true;
            }
          : undefined,
      }).then(copy, () =>
        toast.error(tRef.current("editor.blockMenu.linkNotReady")),
      );
    },
    [
      bodyIsLiveCopy,
      editable,
      editor,
      flushCollabUpdates,
      linkDocumentId,
      persistEditorContent,
      requestCollabSync,
    ],
  );
  const publicDisplaySources = publicInteractiveHtml?.displaySources ?? null;
  const interactiveHtml = useMemo(
    () => ({
      runsOnOpen: runInteractiveHtml,
      displaySources: publicDisplaySources,
      fullScreenPos,
      onFullScreenClosed: () => {
        setFullScreenPos(null);
        onFullScreenClosed?.();
      },
      copyLink: linkDocumentId
        ? (pos: number) => {
            const node = editor.state.doc.nodeAt(pos);
            if (node) copyBlockLink({ pos, node }, { fullScreen: true });
          }
        : null,
    }),
    [
      copyBlockLink,
      editor,
      fullScreenPos,
      linkDocumentId,
      onFullScreenClosed,
      publicDisplaySources,
      runInteractiveHtml,
    ],
  );

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      onHistoryControllerChange?.(null);
      return;
    }
    onHistoryControllerChange?.({
      undo: () =>
        onUndoBeforeHistoryRef.current?.() ||
        runPersistableHistoryCommand(editor, "undo"),
      redo: () =>
        onRedoBeforeHistoryRef.current?.() ||
        runPersistableHistoryCommand(editor, "redo"),
      undoMarker: () => editorUndoMarker(editor),
      currentUndoMarker: () => currentEditorUndoMarker(editor),
      historyPosition: () => editorHistoryPosition(editor),
      currentHistoryPosition: () => currentEditorHistoryPosition(editor),
      replaceWithAuthoritativeContent: (snapshot) => {
        const liveDocumentHoldsSnapshot = Boolean(
          ydoc &&
          snapshot.collabContentRevision &&
          snapshot.collabContentRevision === snapshot.contentRevision,
        );
        const parsed = parseNfmForCollabReconcile(editor, snapshot.content);
        if (!parsed) return false;
        if (!liveDocumentHoldsSnapshot) applyDocSurgically(editor, parsed);
        let applied =
          liveDocumentHoldsSnapshot ||
          canonicalizeNfm(docToNfm(editor.getJSON() as any)) ===
            canonicalizeNfm(snapshot.content);
        if (!applied) {
          editor
            .chain()
            .command(({ tr }) => {
              tr.setMeta("addToHistory", false);
              return true;
            })
            .setContent(nfmToDoc(snapshot.content), { emitUpdate: false })
            .run();
          applied =
            canonicalizeNfm(docToNfm(editor.getJSON() as any)) ===
            canonicalizeNfm(snapshot.content);
        }
        if (applied) {
          unseededEditRef.current = false;
          draftEmissionGenerationRef.current += 1;
          acknowledgedRestoreRef.current = {
            documentId: documentId ?? null,
            ...snapshot,
          };
          yUndoPluginKey.getState(editor.state)?.undoManager.clear();
          notifyHistoryStateChange({ canUndo: false, canRedo: false });
        }
        return applied;
      },
    });
    const initialHistoryState = {
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    };
    deliveredHistoryStateRef.current = initialHistoryState;
    onHistoryStateChange?.(initialHistoryState);
    return () => onHistoryControllerChange?.(null);
  }, [
    editor,
    documentId,
    notifyHistoryStateChange,
    onHistoryControllerChange,
    onHistoryStateChange,
    ydoc,
  ]);

  useEffect(() => {
    if (!onSuggestionPlacementsChange) return;
    onSuggestionPlacementsChange((suggestionIds) =>
      editor.isDestroyed
        ? {}
        : suggestionPlacements(editor.state, suggestionIds),
    );
    return () => onSuggestionPlacementsChange(null);
  }, [editor, onSuggestionPlacementsChange]);

  useEffect(() => {
    emptyDocumentPlaceholderRef.current = emptyDocumentPlaceholder;
    if (editor.isDestroyed) return;
    editor.view.dispatch(
      editor.state.tr
        .setMeta("addToHistory", false)
        .setMeta("visualEditorPlaceholder", emptyDocumentPlaceholder),
    );
  }, [editor, emptyDocumentPlaceholder]);

  useEffect(() => {
    if (!editor) {
      onSelectionControllerChange?.(null);
      return;
    }
    const releaseSelectionPreservation = () => {
      const previous = preservedContentEditableRef.current;
      if (previous === undefined) return;
      preservedContentEditableRef.current = undefined;
      if (previous == null) editor.view.dom.removeAttribute("contenteditable");
      else editor.view.dom.setAttribute("contenteditable", previous);
    };
    const rememberFocusedSelection = () => {
      if (editor.isDestroyed || !editor.isFocused) return;
      lastFocusedSelectionRef.current = captureVisualEditorSelection(
        editor.state.doc,
        editor.state.selection,
      );
    };
    editor.on("selectionUpdate", rememberFocusedSelection);
    editor.on("focus", rememberFocusedSelection);
    const clearRememberedSelectionOutsideEditorControls = (
      event: FocusEvent,
    ) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (editor.view.dom.contains(target)) return;
      if (target.closest("[data-editor-selection-continuation]")) return;
      lastFocusedSelectionRef.current = null;
    };
    document.addEventListener(
      "focusin",
      clearRememberedSelectionOutsideEditorControls,
    );
    rememberFocusedSelection();
    onSelectionControllerChange?.({
      captureSelection: (options) => {
        if (editor.isDestroyed) return null;
        const { selection, doc } = editor.state;
        const current = captureVisualEditorSelection(doc, selection);
        if (editor.isFocused) {
          lastFocusedSelectionRef.current = current;
          return current;
        }
        if (!options?.includeRemembered) return null;
        const remembered = lastFocusedSelectionRef.current;
        return remembered && resolveVisualEditorSelection(doc, remembered)
          ? remembered
          : null;
      },
      preserveSelection: (snapshot) => {
        if (editor.isDestroyed) return false;
        const selection = resolveVisualEditorSelection(
          editor.state.doc,
          snapshot,
        );
        if (!selection) return false;
        editor.view.dispatch(editor.state.tr.setSelection(selection));
        if (preservedContentEditableRef.current === undefined) {
          preservedContentEditableRef.current =
            editor.view.dom.getAttribute("contenteditable");
        }
        editor.view.dom.setAttribute("contenteditable", "false");
        const anchor = editor.view.domAtPos(selection.anchor);
        const head = editor.view.domAtPos(selection.head);
        window
          .getSelection()
          ?.setBaseAndExtent(
            anchor.node,
            anchor.offset,
            head.node,
            head.offset,
          );
        lastFocusedSelectionRef.current = snapshot;
        return true;
      },
      releaseSelectionPreservation,
      restoreSelection: (snapshot) => {
        if (editor.isDestroyed) return false;
        releaseSelectionPreservation();
        const selection = resolveVisualEditorSelection(
          editor.state.doc,
          snapshot,
        );
        if (!selection) return false;
        editor.view.dispatch(editor.state.tr.setSelection(selection));
        editor.view.focus();
        lastFocusedSelectionRef.current = snapshot;
        return true;
      },
      captureTextSelection: () => {
        if (editor.isDestroyed || !editor.isFocused) return null;
        return captureVisualEditorTextSelection(
          editor.state.doc,
          editor.state.selection,
        );
      },
      focus: (at) => {
        if (editor.isDestroyed || !editor.isEditable) return false;
        const selection =
          at && resolveVisualEditorTextSelection(editor.state.doc, at);
        if (selection)
          editor.view.dispatch(editor.state.tr.setSelection(selection));
        editor.view.focus();
        return editor.isFocused;
      },
    });
    return () => {
      editor.off("selectionUpdate", rememberFocusedSelection);
      editor.off("focus", rememberFocusedSelection);
      document.removeEventListener(
        "focusin",
        clearRememberedSelectionOutsideEditorControls,
      );
      releaseSelectionPreservation();
      onSelectionControllerChange?.(null);
    };
  }, [editor, onSelectionControllerChange]);

  useEffect(() => {
    return () => {
      clearTimeout(selectionSyncTimerRef.current);
      writeContentSelectionState(null);
    };
  }, [documentId]);

  // Uploads `file` as the image `request` placeholds, then sets `attrs` on it.
  const uploadPendingImageFile = useCallback(
    async (
      request: PendingImagePicker,
      file: File,
      attrs: Record<string, unknown>,
      onStorageUnavailable?: () => void,
    ) => {
      if (suggestingRef.current) return;
      if (refuseBlockedMediaUpload()) {
        restorePendingImagePicker(editor.view, request);
        return;
      }
      if (
        !privateImageTargetRef.current &&
        fileStorageStateRef.current !== "configured"
      ) {
        restorePendingImagePicker(editor.view, request);
        setIsFileStorageSetupOpen(true);
        return;
      }

      const uploadId = createMediaUploadId("image");
      const options = imageUploadOptions();
      // Held before the block takes the upload, so it draws the file at once.
      holdImageUploadPreview(uploadId, file, imageUploadOwner);
      if (!ensurePendingImageUpload(editor.view, request, uploadId)) {
        releaseImageUploadPreview(uploadId);
        return;
      }

      const outcome = await runImageUpload({
        view: editor.view,
        file,
        uploadId,
        request,
        attrs,
        upload: uploadBodyImage,
        persist: options.persist,
        isBlocked: options.isBlocked,
        messages: options.messages,
        onStorageUnavailable,
      });
      if (!editor.isDestroyed) announceImageUpload(outcome, options.messages);
    },
    [
      editor,
      imageUploadOptions,
      imageUploadOwner,
      refuseBlockedMediaUpload,
      uploadBodyImage,
    ],
  );
  persistUploadedImageRef.current = async () => {
    // The page doesn't save while another of this editor's images is still on
    // its way, so the save waits for those rather than being skipped.
    await waitForImageUploadsToSettle(imageUploadOwner);
    if (editor.isDestroyed || suggestingRef.current) return false;
    // Strict, so a save the page skips, such as while another block waits on
    // its picker, reports as failed instead of "Image added".
    return isEditorDraftSaveAccepted(
      await persistEditorContent(editor, {
        immediate: true,
        userInitiated: true,
        strict: true,
      }),
    );
  };

  useEffect(() => {
    uploadPendingImageFileRef.current = (
      request,
      file,
      attrs,
      onStorageUnavailable,
    ) => {
      void uploadPendingImageFile(request, file, attrs, onStorageUnavailable);
    };
  }, [uploadPendingImageFile]);

  const handleImageFileInputChange = useCallback(
    async (event: Event) => {
      const input = event.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      input.value = "";
      const request = pendingImagePickerRef.current;
      pendingImagePickerRef.current = null;
      if (!file || !request) return;
      // A file the author uploads replaces any image copied from Assets.
      await uploadPendingImageFile(request, file, { assetId: null });
    },
    [uploadPendingImageFile],
  );

  const handleImageFileInputCancel = useCallback(() => {
    const request = pendingImagePickerRef.current;
    pendingImagePickerRef.current = null;
    if (!editor || !request) return;
    restorePendingImagePicker(editor.view, request);
  }, [editor]);

  useEffect(() => {
    const input = imageFileInputRef.current;
    if (!input) return;
    input.addEventListener("change", handleImageFileInputChange);
    input.addEventListener("cancel", handleImageFileInputCancel);
    return () => {
      input.removeEventListener("change", handleImageFileInputChange);
      input.removeEventListener("cancel", handleImageFileInputCancel);
    };
  }, [editor, handleImageFileInputCancel, handleImageFileInputChange]);

  let acknowledgedRestore = acknowledgedRestoreRef.current;
  if (
    acknowledgedRestore &&
    acknowledgedRestore.documentId !== (documentId ?? null)
  ) {
    acknowledgedRestoreRef.current = null;
    acknowledgedRestore = null;
  } else if (
    acknowledgedRestore &&
    contentUpdatedAt &&
    contentUpdatedAt >= acknowledgedRestore.contentUpdatedAt
  ) {
    acknowledgedRestore = {
      documentId: documentId ?? null,
      content,
      contentUpdatedAt,
      contentRevision: contentRevision ?? null,
    };
    acknowledgedRestoreRef.current = acknowledgedRestore;
  }
  const propsPredateAcknowledgedRestore = Boolean(
    acknowledgedRestore &&
    (!contentUpdatedAt ||
      contentUpdatedAt < acknowledgedRestore.contentUpdatedAt),
  );
  const initialSeedErrorShownRef = useRef(false);
  const requestInitialSeed = useCallback(
    async (seedEditor: CoreEditor, markdown: string): Promise<Uint8Array> => {
      if (!documentId)
        throw new Error("A document ID is required to seed collaboration.");
      const seedDoc = prosemirrorToYDoc(
        seedEditor.schema.nodeFromJSON(nfmToDoc(markdown)),
        "default",
      );
      try {
        const update = encodeStateAsUpdate(seedDoc);
        let binary = "";
        for (const byte of update) binary += String.fromCharCode(byte);
        const ask = () =>
          callAction<{ stateBase64: string; openEditorSeenAt?: number }>(
            "seed-document-collab",
            {
              id: documentId,
              seedUpdateBase64: btoa(binary),
              ...(ydoc ? { editorClientId: ydoc.clientID } : {}),
            },
          );
        let result = await ask();
        // Another editor emptied the page and hasn't saved that. An open one
        // soon saves or shows it is there; one that crashed never does, and the
        // server then fills the page again.
        const seenAt = result.openEditorSeenAt;
        for (
          let asked = 1;
          seenAt !== undefined &&
          result.openEditorSeenAt !== undefined &&
          result.openEditorSeenAt <= seenAt &&
          asked < EMPTIED_PAGE_ASKS;
          asked += 1
        ) {
          await new Promise((resolve) =>
            setTimeout(resolve, EMPTIED_PAGE_ASK_EVERY_MS),
          );
          result = await ask();
        }
        initialSeedErrorShownRef.current = false;
        return Uint8Array.from(atob(result.stateBase64), (char) =>
          char.charCodeAt(0),
        );
      } finally {
        seedDoc.destroy();
      }
    },
    [documentId, ydoc],
  );
  const adoptBackupToastRef = useRef<{
    key: string;
    toastId: string | number;
  } | null>(null);
  const adoptMountedRef = useRef(true);
  const adoptAttemptGenRef = useRef(0);
  const dismissAdoptBackupToast = useCallback(() => {
    if (adoptBackupToastRef.current) {
      toast.dismiss(adoptBackupToastRef.current.toastId);
      adoptBackupToastRef.current = null;
    }
  }, []);
  useEffect(() => {
    adoptMountedRef.current = true;
    adoptAttemptGenRef.current += 1;
    dismissAdoptBackupToast();
    return () => {
      adoptMountedRef.current = false;
      adoptAttemptGenRef.current += 1;
      dismissAdoptBackupToast();
    };
  }, [documentId, contentRevision, dismissAdoptBackupToast]);
  const collabUpdatesRefusedRef = useRef(collabUpdatesRefused);
  collabUpdatesRefusedRef.current = collabUpdatesRefused;
  // The server places a saved change by the text it has, so this tab's typing
  // goes there first. Answers what the server then has at least.
  const sendTypingFirst = useCallback(async () => {
    if (!ydoc || !flushCollabUpdates) return null;
    const vector = encodeStateVector(ydoc);
    if (await flushBeforeSave(() => flushCollabUpdates({ editsSoFar: true })))
      return vector;
    if (collabUpdatesRefusedRef.current) return null;
    throw new Error("This tab's typing has not reached the server yet.");
  }, [flushCollabUpdates, ydoc]);
  const adoptSnapshot = useCallback(
    async ({
      revision,
      update,
      last = false,
    }: {
      revision: string;
      /** Null asks the server to merge on its own or leave things be. */
      update: Uint8Array | null;
      /** `update` is the whole saved body, and the server's merge refused. */
      last?: boolean;
    }) => {
      if (!documentId)
        throw new Error("A document ID is required to adopt a snapshot.");
      const vector = await sendTypingFirst();
      const holdsUnsaved =
        !editor.isDestroyed &&
        holdsNothingUnsavedRef.current?.(bodyMarkdownOf(editor)) === false;
      const toastKey = `${documentId}:${revision}`;
      const attemptGen = ++adoptAttemptGenRef.current;
      if (
        adoptBackupToastRef.current &&
        adoptBackupToastRef.current.key !== toastKey
      ) {
        dismissAdoptBackupToast();
      }
      try {
        const result = await callAction<{
          status: "adopted" | "already-adopted" | "rebase" | "stale";
          adoptedRevision: string | null;
          adoptedBody: string | null;
          stateBase64: string;
          typingInHistory?: true;
        }>("adopt-document-snapshot", {
          id: documentId,
          revision,
          ...(update
            ? {
                adoptionUpdateBase64: bytesToBase64(update),
                mergeOnServer: last ? "last" : "first",
              }
            : { mergeOnServer: "only" }),
          ...(vector ? { editorStateVectorBase64: bytesToBase64(vector) } : {}),
          ...(ydoc ? { editorClientId: ydoc.clientID } : {}),
          ...(holdsUnsaved ? { editorHoldsUnsaved: true } : {}),
        });
        if (
          adoptMountedRef.current &&
          adoptAttemptGenRef.current === attemptGen
        ) {
          dismissAdoptBackupToast();
        }
        if (result.typingInHistory) onTypingInHistoryRef.current?.(revision);
        return {
          status: result.status,
          adoptedRevision: result.adoptedRevision,
          adoptedBody: result.adoptedBody,
          state: Uint8Array.from(atob(result.stateBase64), (char) =>
            char.charCodeAt(0),
          ),
        };
      } catch (error) {
        if (
          !adoptMountedRef.current ||
          adoptAttemptGenRef.current !== attemptGen
        ) {
          throw error;
        }
        const errCode =
          error && typeof error === "object"
            ? "errorCode" in error && typeof error.errorCode === "string"
              ? error.errorCode
              : "code" in error && typeof error.code === "string"
                ? error.code
                : null
            : null;
        if (errCode === "history_backup_failed") {
          if (adoptBackupToastRef.current?.key !== toastKey) {
            dismissAdoptBackupToast();
            const toastId = toast.error(
              "We couldn't back up your latest text, so the newer version isn't shown yet. Your text is still here. We'll keep trying.",
              { duration: Infinity },
            );
            adoptBackupToastRef.current = { key: toastKey, toastId };
          }
        } else {
          dismissAdoptBackupToast();
        }
        throw error;
      }
    },
    [documentId, dismissAdoptBackupToast, editor, sendTypingFirst, ydoc],
  );
  const requestServerMerge = useCallback(
    ({ revision }: { revision: string }) =>
      adoptSnapshot({ revision, update: null }),
    [adoptSnapshot],
  );
  const requestSavedBody = useCallback(
    (request: { revision: string; update: Uint8Array }) =>
      adoptSnapshot({ ...request, last: true }),
    [adoptSnapshot],
  );
  const onInitialSeedError = useCallback(
    (error: unknown) => {
      if (initialSeedErrorShownRef.current) return;
      initialSeedErrorShownRef.current = true;
      toast.error(t("empty.genericError"));
      console.error("Collaborative editor seed failed:", error);
    },
    [t],
  );
  const getCollabMarkdown = useCallback(
    (editorToSerialize: CoreEditor) =>
      docToNfm(editorToSerialize.getJSON() as any),
    [],
  );
  const setCollabContent = useCallback(
    (
      editorToUpdate: CoreEditor,
      value: string,
      options: { emitUpdate?: boolean; addToHistory?: boolean },
    ) => {
      if (!editable) return;
      const doc = nfmToDoc(value);
      if (options.addToHistory === false) {
        editorToUpdate
          .chain()
          .command(({ tr }) => {
            tr.setMeta("addToHistory", false);
            return true;
          })
          .setContent(doc, { emitUpdate: options.emitUpdate })
          .run();
        return;
      }
      editorToUpdate.commands.setContent(doc);
    },
    [editable],
  );
  const shouldSeedCollabContent = useCallback(
    ({
      value,
      currentMarkdown,
      fragmentLength,
    }: {
      value: string;
      currentMarkdown: string;
      fragmentLength: number;
    }) =>
      editable &&
      shouldSeedCollaborativeContent({
        content: value,
        currentMarkdown,
        fragmentLength,
      }),
    [editable],
  );
  const collabState = useCollabReconcile({
    editor,
    ydoc,
    collabSynced,
    awareness: localAwareness,
    value: propsPredateAcknowledgedRestore
      ? acknowledgedRestore!.content
      : content,
    contentUpdatedAt: propsPredateAcknowledgedRestore
      ? acknowledgedRestore!.contentUpdatedAt
      : contentUpdatedAt,
    contentRevision: propsPredateAcknowledgedRestore
      ? acknowledgedRestore!.contentRevision
      : contentRevision,
    compareContentRevisions: compareDocumentBodyRevisions,
    acknowledgedLocalSnapshot,
    mergedLocalSave,
    collabContentRevision: propsPredateAcknowledgedRestore
      ? (acknowledgedRestore?.collabContentRevision ?? null)
      : collabContentRevision,
    requestCollabSync,
    onBaseAwareReconcile,
    onBaseAwareMerge: documentId
      ? (outcome) => reportEditorMerge(documentId, "open_editor", outcome)
      : undefined,
    serverHoldsLiveChanges: savedBodyHoldsLiveChanges,
    onRemoteSnapshotChange: onRemoteSnapshotChange
      ? reportRemoteSnapshot
      : undefined,
    isEditorClean,
    requestInitialSeed:
      ydoc && editable && documentId ? requestInitialSeed : undefined,
    requestSnapshotAdoption:
      ydoc && editable && documentId ? adoptSnapshot : undefined,
    requestServerMerge:
      ydoc && editable && documentId ? requestServerMerge : undefined,
    requestSavedBody:
      ydoc && editable && documentId ? requestSavedBody : undefined,
    holdsNothingUnsaved,
    onInitialSeedError,
    overlapPolicy: "prefer-live",
    keepTrailingBlankLine: !suggesting,
    editable,
    isEditorFocused: isVisualEditorFocused,
    getMarkdown: getCollabMarkdown,
    setContent: setCollabContent,
    normalizeValue: canonicalizeNfm,
    parseValue: parseNfmForCollabMerge,
    shouldSeed: shouldSeedCollabContent,
    initialAppliedUpdatedAt: null,
  });
  guardsRef.current = collabState;
  useEffect(() => {
    if (!editor || editor.isDestroyed || !editable) return;
    if (collabState.initialSeedPending || !unseededEditRef.current) return;
    unseededEditRef.current = false;
    hasUserEditIntentRef.current = true;
    if (isActiveSlashCommandDraft(editor)) return;
    if (shouldSkipMediaDraftPersistence(editor)) return;
    void persistEditorContent(editor, { userInitiated: true });
  }, [collabState.initialSeedPending, editable, editor, persistEditorContent]);
  const onLiveContentShownRef = useRef(onLiveContentShown);
  onLiveContentShownRef.current = onLiveContentShown;
  useEffect(() => {
    if (editor.isDestroyed || !editable || !ydoc) return;
    if (!collabSynced || collabState.initialSeedPending) return;
    onLiveContentShownRef.current?.(getCollabMarkdown(editor));
  }, [
    collabState.initialSeedPending,
    collabSynced,
    editable,
    editor,
    getCollabMarkdown,
    ydoc,
  ]);
  // Another tab's change that deletes what this tab wrote replaces the typing.
  // A change elsewhere on the page merges with it, and the page saves both.
  useEffect(() => {
    if (!ydoc) return;
    const dropReplacedEdit = (transaction: YTransaction) => {
      if (
        !transaction.local &&
        transaction.deleteSet.clients.has(ydoc.clientID)
      ) {
        unseededEditRef.current = false;
      }
    };
    ydoc.on("afterTransaction", dropReplacedEdit);
    return () => ydoc.off("afterTransaction", dropReplacedEdit);
  }, [ydoc]);
  // A live copy nobody has opened yet is empty until the server seeds it from
  // the stored body, a round trip after this editor mounts. The stored body
  // stands in for it until then, so the page never shows an empty editor.
  const awaitingInitialSeed =
    collabState.initialSeedPending &&
    !!editor &&
    !!ydoc &&
    ydoc.getXmlFragment("default").length === 0 &&
    hasSemanticCollaborationContent(content);
  // Node views and their images can draw after the editor's DOM mounts. Keep
  // the already drawn body until its replacement can hold the same layout.
  const [holdsStoredBody, setHoldsStoredBody] = useState(replacesStoredBody);
  const awaitingNodeViews = holdsStoredBody && !!editor;
  useLayoutEffect(() => {
    if (!editor || !awaitingNodeViews || awaitingInitialSeed) return;
    const dom = editor.view.dom;
    const undrawn = () =>
      [...dom.querySelectorAll(".react-renderer")].filter((renderer) => {
        if (renderer.parentElement?.closest(".ProseMirror") !== dom)
          return false;
        // Before its component renders, a view holds at most its content hole.
        const first = renderer.firstElementChild;
        return !first || first.hasAttribute("data-node-view-content-react");
      });
    const pendingImages = () => {
      const loadedSources = new Set(
        [
          ...(wrapperRef.current?.querySelectorAll<HTMLImageElement>(
            "[data-static-document-body] img.media-block__content",
          ) ?? []),
        ]
          .filter((image) => image.complete && image.naturalWidth > 0)
          .map((image) => image.src),
      );
      return [
        ...dom.querySelectorAll<HTMLImageElement>("img.media-block__content"),
      ].filter(
        (image) =>
          image.closest(".ProseMirror") === dom &&
          loadedSources.has(image.src) &&
          !image.complete,
      );
    };
    const pending = () => undrawn().length || pendingImages().length;
    const drawn = () => setHoldsStoredBody(false);
    if (!pending()) {
      drawn();
      return;
    }
    const check = () => {
      if (pending()) return;
      cleanup();
      drawn();
    };
    const observer = new MutationObserver(check);
    observer.observe(dom, { childList: true, subtree: true });
    dom.addEventListener("load", check, true);
    dom.addEventListener("error", check, true);
    const cleanup = () => {
      observer.disconnect();
      dom.removeEventListener("load", check, true);
      dom.removeEventListener("error", check, true);
      clearTimeout(deadline);
    };
    const deadline = setTimeout(() => {
      cleanup();
      console.warn("[content] editor body did not draw", {
        nodeViews: undrawn().map((renderer) => renderer.className),
        images: pendingImages().length,
      });
      drawn();
    }, NODE_VIEW_DRAW_DEADLINE_MS);
    return cleanup;
  }, [editor, awaitingNodeViews, awaitingInitialSeed]);
  const showStoredBody = awaitingInitialSeed || awaitingNodeViews;

  const localClientId = ydoc?.clientID ?? null;
  const { others } = usePresence(localAwareness, localClientId);
  const recentEdits = useRecentEdits(others);

  const resolveRecentEditRect = useCallback(
    (edit: AttributedRecentEdit): DOMRect | null => {
      if (!editor || editor.isDestroyed) return null;
      if (edit.descriptor.kind !== "text") return null;
      const quote =
        typeof edit.descriptor.quote === "string"
          ? edit.descriptor.quote.trim()
          : "";
      if (!quote) return null;

      const needle = quote.slice(0, 60);

      const doc = editor.state.doc;
      let found: { from: number; to: number } | null = null;
      let acc = "";
      let accStart = -1;
      doc.descendants((node, pos) => {
        if (found) return false;
        if (!node.isText || typeof node.text !== "string") return true;
        if (accStart === -1) accStart = pos;
        acc += node.text;
        const idx = acc.indexOf(needle);
        if (idx !== -1) {
          const from = accStart + idx;
          found = { from, to: from + needle.length };
          return false;
        }
        if (acc.length > needle.length * 2) {
          const drop = acc.length - needle.length;
          acc = acc.slice(drop);
          accStart += drop;
        }
        return true;
      });
      if (!found) return null;

      try {
        const { from } = found;
        const start = editor.view.coordsAtPos(from);
        return getRecentEditPresenceMarkerRect(start);
      } catch {
        return null;
      }
    },
    [editor],
  );

  const registryBlockStore = useRegistryBlockStore(editor);
  const registryBlockDataValue = useMemo(
    () => ({
      editable,
      getBlock: registryBlockStore.getBlock,
      onBlockDataChange: registryBlockStore.onBlockDataChange,
      notionSync: !!notionPageId,
      isNotionIncompatibleType: isNotionIncompatibleBlockType,
    }),
    [editable, registryBlockStore, notionPageId],
  );

  const editableMarkedRef = useRef(false);
  useEffect(() => {
    if (editor && !editor.isDestroyed && documentId && visitKey !== undefined) {
      observeEditorMount.contextChanged(
        editor,
        documentId,
        visitKey,
        editorMountMode ??
          (!editable ? "readonly" : suggesting ? "suggesting" : "editing"),
      );
    }
  }, [editor, editable, documentId, visitKey, suggesting, editorMountMode]);
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editableRef.current = editable;
    editor.setEditable(editable);
  }, [editor, editable]);
  useEffect(() => {
    if (
      !editor ||
      editor.isDestroyed ||
      !editable ||
      showStoredBody ||
      referenceDepth ||
      editableMarkedRef.current
    )
      return;
    editableMarkedRef.current = true;
    markStartupMilestone(CONTENT_EDITABLE_MARK, documentId);
  }, [editor, editable, showStoredBody, referenceDepth, documentId]);

  const threadsSignature = useMemo(
    () =>
      (commentThreads ?? [])
        .map(
          (t) =>
            `${t.threadId}:${t.resolved ? 1 : 0}:${JSON.stringify(threadAnchor(t))}`,
        )
        .join("|"),
    [commentThreads],
  );
  const pendingKey = pendingHighlight
    ? `${pendingHighlight.from}-${pendingHighlight.to}-${pendingHighlight.blockId ?? ""}`
    : "";
  const resolvedQuotesRef = useRef(new Map<string, string>());

  const applyHighlights = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    const view = editor.view;
    const current = commentHighlightKey.getState(view.state);
    const mapped = new Map((current?.specs ?? []).map((s) => [s.threadId, s]));
    const specs: CommentHighlightSpec[] = [];
    if (!showCommentIndicators) {
      setCommentHighlights(view, {
        specs,
        pending: pendingHighlight ?? null,
        activeId: activeThreadId ?? null,
        hoveredId: hoveredThreadId ?? null,
      });
      return;
    }
    for (const thread of threadsRef.current ?? []) {
      if (thread.resolved) continue;
      const existing = mapped.get(thread.threadId);
      // A highlight stands for the quote it was resolved from, so only a
      // thread's own new quote, such as the one an accepted edit re-anchors
      // to, replaces it. Re-resolving an unchanged quote can pick another
      // copy of its text once edits leave its stored context behind; the
      // highlight plugin follows the text through edits and swaps instead.
      const anchor = threadAnchor(thread);
      const quote = JSON.stringify(anchor);
      if (
        existing &&
        resolvedQuotesRef.current.get(thread.threadId) === quote
      ) {
        specs.push(existing);
        continue;
      }
      const block = threadCommentBlock(view.state.doc, thread);
      const range = block
        ? {
            from: block.pos,
            to: block.pos + block.nodeSize,
            blockId: block.blockId,
          }
        : thread.block
          ? null
          : resolveAnchor(view.state.doc, anchor);
      if (range) {
        resolvedQuotesRef.current.set(thread.threadId, quote);
        specs.push({ threadId: thread.threadId, ...range });
      } else if (existing) {
        // An edit to the quoted text, such as an accepted suggestion, can
        // reach the editor before the thread's re-anchored quote does.
        specs.push(existing);
      }
    }
    setCommentHighlights(view, {
      specs,
      pending: pendingHighlight ?? null,
      activeId: activeThreadId ?? null,
      hoveredId: hoveredThreadId ?? null,
    });
  }, [
    activeThreadId,
    editor,
    hoveredThreadId,
    pendingHighlight,
    showCommentIndicators,
  ]);

  const applyRef = useRef(applyHighlights);
  applyRef.current = applyHighlights;
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduleApply = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => applyRef.current(), 0);
  }, []);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  // Before paint: a thread's card can render under a new id, as an optimistic
  // thread is saved, and anything that finds the card's highlight by that id
  // misses it until this runs.
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    let stopped = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (stopped || editor.isDestroyed) return;
      applyRef.current();
      attempts += 1;
      const present = new Set(
        (commentHighlightKey.getState(editor.view.state)?.specs ?? []).map(
          (s) => s.threadId,
        ),
      );
      const allPresent = (threadsRef.current ?? [])
        .filter((t) => !t.resolved)
        .every((t) => present.has(t.threadId));
      if (!allPresent && attempts < 25) timer = setTimeout(tick, 150);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [editor, threadsSignature]);

  // Loaded content can bring a quote that was not in the document before.
  useEffect(() => {
    scheduleApply();
  }, [
    activeThreadId,
    content,
    contentUpdatedAt,
    editor,
    hoveredThreadId,
    pendingKey,
    scheduleApply,
    showCommentIndicators,
  ]);

  const suggestionsSignature = useMemo(
    () =>
      suggestions
        .map(
          (suggestion) =>
            `${suggestion.id}:${suggestion.kind}:${suggestion.beforeText}:${suggestion.afterText}:${suggestion.presentation}`,
        )
        .join("|"),
    [suggestions],
  );
  const applySuggestionsRef = useRef<
    ((report?: boolean, transaction?: Transaction) => void) | null
  >(null);

  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const apply = (report = true, transaction?: Transaction) => {
      if (editor.isDestroyed) return;
      const drafting = suggesting && editable;
      // The Page redraws the author's drafts a frame or two after their
      // typing, and until then the highlight plugin moves the drafts along
      // with it. Undo puts the original words back, so it waits instead.
      const typed =
        drafting && !transaction?.getMeta("history$")
          ? (suggestionHighlightKey.getState(editor.state)?.specs ?? [])
          : [];
      const sent = sentContentRef.current.get(editor.state.doc);
      let lagging = !!transaction || (sent !== undefined && sent !== content);
      const specs = suggestions
        .map((suggestion) => {
          const spec = suggestionHighlightSpec(editor.state.doc, suggestion);
          if (!spec && drafting && suggestion.presentation === "draft") {
            lagging = true;
            return (
              typed.find(
                (held) => held.draft && held.suggestionId === suggestion.id,
              ) ?? null
            );
          }
          const unitSpec =
            spec && activeSuggestionUnitIds?.includes(suggestion.id)
              ? { ...spec, inActiveUnit: true }
              : spec;
          // While suggesting, a saved suggestion's text outside the document
          // is somewhere to type beside, not a control to focus.
          return unitSpec &&
            suggesting &&
            editable &&
            suggestion.presentation === "canonical"
            ? { ...unitSpec, editableBoundary: true }
            : unitSpec;
        })
        .filter((spec): spec is SuggestionHighlightSpec => spec !== null);
      if (lagging) specs.push(...typed.filter(isProvisionalDraftSpec));
      if (report)
        onSuggestionAnchorsChange?.(
          Array.from(
            new Set(
              specs
                .filter((spec) => !isProvisionalDraftSpec(spec))
                .map((spec) => spec.suggestionId),
            ),
          ),
        );
      // A decision that's saving keeps its words drawn and held either way.
      const visibleSpecs = showCommentIndicators
        ? specs
        : specs.filter((spec) => spec.settling || spec.frozen);
      const selection = pendingNativeSuggestionSelection(
        editor.view,
        visibleSpecs,
      );
      setSuggestionHighlights(
        editor.view,
        {
          specs: visibleSpecs,
          activeId: activeSuggestionId ?? null,
          drafting,
        },
        selection.status === "mapped" ? selection.selection : undefined,
      );
    };
    applySuggestionsRef.current = apply;
    apply();
    return () => {
      applySuggestionsRef.current = null;
    };
  }, [
    activeSuggestionId,
    activeSuggestionUnitIds,
    content,
    editable,
    editor,
    onSuggestionAnchorsChange,
    suggesting,
    suggestions,
    suggestionsSignature,
    showCommentIndicators,
  ]);

  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    // Prop updates must not move reconciliation behind other transaction consumers.
    const onTransaction = ({ transaction }: { transaction: Transaction }) => {
      // While suggesting, the draft reaches the parent a tick after the doc
      // changes, so these are the previous draft's suggestions; reporting
      // their anchors would mark text the author is typing as unplaced.
      // Collaboration redraws an identical Page when the editor's plugins
      // change, and the highlight plugin keeps its highlights for that.
      if (transaction.docChanged && !transaction.before.eq(transaction.doc))
        applySuggestionsRef.current?.(!suggestingRef.current, transaction);
    };
    editor.on("transaction", onTransaction);
    return () => {
      editor.off("transaction", onTransaction);
    };
  }, [editor]);

  // Callers build the readbacks inline and render again on every report, so
  // these checks key on the readbacks' fields and report each divergent body
  // once: keyed on the objects, each report re-runs its check until React
  // aborts the render.
  const acceptedReadbackId = acceptedDecisionReadback?.id ?? null;
  const acceptedReadbackContent = acceptedDecisionReadback?.content ?? null;
  useLayoutEffect(() => {
    if (
      !editor ||
      editor.isDestroyed ||
      acceptedReadbackId === null ||
      acceptedReadbackContent === null
    )
      return;
    const settlingSuggestion = suggestions.find(
      (suggestion) => suggestion.id === acceptedReadbackId,
    );
    if (!settlingSuggestion) return;
    let reported: string | null = null;
    const check = () => {
      if (editor.isDestroyed) return;
      const actualContent = docToNfm(editor.getJSON() as any);
      if (
        acceptedSuggestionRendered(
          actualContent,
          acceptedReadbackContent,
          settlingSuggestion,
        )
      ) {
        onAcceptedDecisionRendered?.(acceptedReadbackId);
      } else if (
        actualContent !== reported &&
        acceptedSuggestionReadbackOutdated(
          actualContent,
          acceptedReadbackContent,
          settlingSuggestion,
        )
      ) {
        reported = actualContent;
        onAcceptedDecisionReadbackOutdated?.(acceptedReadbackId, actualContent);
      }
    };
    editor.on("transaction", check);
    check();
    return () => {
      editor.off("transaction", check);
    };
  }, [
    acceptedReadbackContent,
    acceptedReadbackId,
    editor,
    onAcceptedDecisionRendered,
    onAcceptedDecisionReadbackOutdated,
    suggestions,
  ]);

  const proposalReadbackGeneration =
    proposalDecisionReadback?.generation ?? null;
  const proposalReadbackContent = proposalDecisionReadback?.content ?? null;
  const proposalReadbackBefore =
    proposalDecisionReadback?.beforeContent ?? null;
  useLayoutEffect(() => {
    if (
      !editor ||
      editor.isDestroyed ||
      proposalReadbackGeneration === null ||
      proposalReadbackContent === null ||
      proposalReadbackBefore === null
    )
      return;
    let reported: string | null = null;
    const check = () => {
      if (editor.isDestroyed) return;
      const actual = canonicalizeNfm(docToNfm(editor.getJSON() as any));
      if (actual === canonicalizeNfm(proposalReadbackContent))
        onProposalDecisionRendered?.(proposalReadbackGeneration);
      else if (
        actual !== reported &&
        actual !== canonicalizeNfm(proposalReadbackBefore)
      ) {
        reported = actual;
        onProposalDecisionReadbackOutdated?.(
          proposalReadbackGeneration,
          actual,
        );
      }
    };
    editor.on("transaction", check);
    check();
    return () => {
      editor.off("transaction", check);
    };
  }, [
    editor,
    onProposalDecisionReadbackOutdated,
    onProposalDecisionRendered,
    proposalReadbackBefore,
    proposalReadbackContent,
    proposalReadbackGeneration,
  ]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (!editable || !initialSelection) return;
    let selection: TextSelection | null = null;
    if ("docJson" in initialSelection) {
      selection = resolveVisualEditorSelection(
        editor.state.doc,
        initialSelection,
      );
      if (!selection) return;
    } else {
      const position = resolveAnchorPoint(
        editor.state.doc,
        {
          prefix: initialSelection.prefix,
          suffix: initialSelection.suffix,
          startOffset: initialSelection.from,
        },
        "\n",
      );
      if (position == null) return;
      selection = TextSelection.create(editor.state.doc, position);
    }
    const frame = requestAnimationFrame(() => {
      if (!editor.isDestroyed) {
        editor.view.dispatch(editor.state.tr.setSelection(selection!));
        editor.view.focus();
        onInitialSelectionApplied?.(initialSelection);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [editable, editor, initialSelection, onInitialSelectionApplied]);

  useEffect(() => {
    if (editor.isDestroyed) return;
    const wanted = headingFromHash(window.location.hash);
    if (!wanted.text) return;
    const headingPosition = (): number | null => {
      const exact: number[] = [];
      const similar: number[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (exact.length) return false;
        if (node.type.name !== "heading") return true;
        const text = node.textContent.trim();
        if (text === wanted.text) exact.push(pos);
        else if (wanted.slug && wikiHeadingSlug(text) === wanted.slug) {
          similar.push(pos);
        }
        return false;
      });
      const [found = null] = exact;
      const [near = null] = similar;
      return found ?? near;
    };
    const scrollToHeading = () => {
      const found = headingPosition();
      if (found === null) return;
      const dom = editor.view.nodeDOM(found);
      if (!(dom instanceof HTMLElement) || !dom.getClientRects().length) return;
      dom.scrollIntoView({ block: "start" });
      stop();
    };
    const resized = new ResizeObserver(scrollToHeading);
    const stop = () => {
      resized.disconnect();
      editor.off("transaction", scrollToHeading);
      editor.off("focus", stop);
    };
    resized.observe(editor.view.dom);
    editor.on("transaction", scrollToHeading);
    editor.on("focus", stop);
    scrollToHeading();
    return stop;
  }, [editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const handleClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLAnchorElement>("a.content-link");
      if (link && isPendingWikiHref(link.getAttribute("href"))) {
        event.preventDefault();
      }
      const editBoundary = target?.closest<HTMLElement>(
        "[data-suggestion-edit-boundary]",
      );
      if (editBoundary) {
        const requested = Number(editBoundary.dataset.suggestionPosition);
        if (Number.isFinite(requested)) {
          event.preventDefault();
          editor
            .chain()
            .focus()
            .setTextSelection(
              Math.max(0, Math.min(requested, editor.state.doc.content.size)),
            )
            .run();
        }
        return;
      }
      const suggestion = target?.closest<HTMLElement>("[data-suggestion-id]");
      if (suggestion?.dataset.suggestionId) {
        onActivateSuggestionRef.current?.(suggestion.dataset.suggestionId);
        return;
      }
      const threadId = commentThreadAt(target, activeThreadIdRef.current);
      if (threadId) onActivateThreadRef.current?.(threadId);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target instanceof Element ? event.target : null;
      const suggestion = target?.closest<HTMLElement>("[data-suggestion-id]");
      if (!suggestion?.dataset.suggestionId) return;
      event.preventDefault();
      onActivateSuggestionRef.current?.(suggestion.dataset.suggestionId);
    };
    const suggestionIdForTarget = (target: EventTarget | null) =>
      target instanceof Element
        ? (target.closest<HTMLElement>("[data-suggestion-id]")?.dataset
            .suggestionId ?? null)
        : null;
    const handlePointerOver = (event: PointerEvent) => {
      const nextId = suggestionIdForTarget(event.target);
      if (!nextId || nextId === suggestionIdForTarget(event.relatedTarget)) {
        return;
      }
      onHoverSuggestionRef.current?.(nextId);
    };
    const handlePointerOut = (event: PointerEvent) => {
      const previousId = suggestionIdForTarget(event.target);
      if (
        !previousId ||
        previousId === suggestionIdForTarget(event.relatedTarget)
      ) {
        return;
      }
      onHoverSuggestionRef.current?.(null);
    };
    editor.view.dom.addEventListener("click", handleClick, true);
    editor.view.dom.addEventListener("keydown", handleKeyDown, true);
    editor.view.dom.addEventListener("pointerover", handlePointerOver);
    editor.view.dom.addEventListener("pointerout", handlePointerOut);
    return () => {
      editor.view.dom.removeEventListener("click", handleClick, true);
      editor.view.dom.removeEventListener("keydown", handleKeyDown, true);
      editor.view.dom.removeEventListener("pointerover", handlePointerOver);
      editor.view.dom.removeEventListener("pointerout", handlePointerOut);
      onHoverSuggestionRef.current?.(null);
    };
  }, [editor]);

  if (!editor) {
    const skeleton = (
      <div className="flex flex-col gap-3 px-8 py-6 animate-pulse">
        <div className="h-4 w-2/3 rounded bg-muted" />
        <div className="h-4 w-full rounded bg-muted" />
        <div className="h-4 w-5/6 rounded bg-muted" />
        <div className="h-4 w-3/4 rounded bg-muted" />
      </div>
    );
    return (
      <WidgetLoadDiagnostic
        active={widgetDiagnosticsActive}
        stage={t("editor.widgetEditorInitStage")}
        action="VisualEditor.useEditor"
        fallback={skeleton}
      />
    );
  }

  const suggestEditFromSelection =
    onSuggestEdit && !suggesting
      ? () => {
          const { doc, selection } = editor.state;
          onSuggestEdit(
            captureVisualEditorSelection(
              doc,
              selection instanceof TextSelection
                ? selection
                : TextSelection.between(selection.$anchor, selection.$head),
            ),
          );
        }
      : undefined;

  return (
    <div
      ref={wrapperRef}
      className={`visual-editor-wrapper${isDraggingMedia ? " visual-editor-wrapper--dragging" : ""}`}
    >
      <RecentEditHighlights
        edits={recentEdits}
        resolveRect={resolveRecentEditRect}
        containerRef={wrapperRef}
        ttlMs={CONTENT_RECENT_EDIT_TTL_MS}
      />
      {editable ? (
        <BubbleToolbar
          editor={editor}
          onComment={onComment}
          onSuggestEdit={suggestEditFromSelection}
        />
      ) : onComment || suggestEditFromSelection ? (
        <ReadOnlyCommentBubble
          editor={editor}
          onComment={onComment}
          onSuggestEdit={suggestEditFromSelection}
        />
      ) : null}
      {editable ? (
        <SlashCommandMenu
          editor={editor}
          documentId={documentId}
          contentSpaceId={contentSpaceId}
          suggesting={suggesting}
          directoryWidgetEditing={directoryWidgetEditing}
          notionPageId={notionPageId}
          bodyIsLiveCopy={bodyIsLiveCopy}
          onDraftCommitted={() =>
            Promise.resolve(
              persistEditorContent(editor, { userInitiated: true }),
            ).then(isEditorDraftSaveAccepted)
          }
          onDraftPersisted={(markdown) =>
            Promise.resolve(
              persistEditorContent(editor, {
                markdown,
                immediate: true,
                userInitiated: true,
              }),
            ).then(isEditorDraftSaveAccepted)
          }
          onAddCheck={addCheckAt}
        />
      ) : null}
      <LinkHoverPreview editor={editor} editable={editable} />
      {editable && !suggesting ? <TableHoverControls editor={editor} /> : null}
      {editable && !suggesting ? (
        <ColumnResizeControls editor={editor} />
      ) : null}
      <CodeBlockToolbar editor={editor} canEdit={editable && !suggesting} />
      {editable ? (
        <BlockActionsMenu
          documentId={documentId}
          editor={editor}
          onComment={onComment}
          onCopyLink={blockLinks && documentId ? copyBlockLink : undefined}
          onAddCheck={addCheckAt ? (block) => addCheckAt(block.pos) : undefined}
          onTurnTableIntoCollection={
            documentId && !directoryWidgetEditing
              ? turnTableIntoCollection
              : undefined
          }
          onTurnCollectionIntoTable={
            documentId && !directoryWidgetEditing
              ? turnCollectionIntoTable
              : undefined
          }
          suggesting={suggesting}
        />
      ) : null}
      {editable && isDraggingMedia ? (
        <div className="media-drop-overlay">
          <div className="media-drop-overlay__content">
            <IconPhoto size={16} />
            <IconVideo size={16} />
            <IconMusic size={16} />
            <span>{t("editor.dropMedia")}</span>
          </div>
        </div>
      ) : null}
      <FileStorageStatusGate
        status={fileUploadStatus}
        open={isFileStorageSetupOpen}
        onOpenChange={handleFileStorageSetupOpenChange}
      />
      <RegistryBlockDataProvider value={registryBlockDataValue}>
        <InteractiveHtmlContext.Provider value={interactiveHtml}>
          {showStoredBody ? (
            <StaticDocumentBody
              schema={editor.schema}
              content={content}
              documentId={referenceDepth ? undefined : documentId}
              runInteractiveHtml={runInteractiveHtml}
            />
          ) : null}
          <DrawDiagramsContext.Provider value={drawDiagrams}>
            <EditorContent editor={editor} hidden={showStoredBody} />
          </DrawDiagramsContext.Provider>
        </InteractiveHtmlContext.Provider>
      </RegistryBlockDataProvider>
      {pageChecksHere && !showStoredBody ? (
        <PageCheckMarks
          editor={editor}
          wrapperRef={wrapperRef}
          onComment={onComment ? commentFromCheck : undefined}
          suggesting={suggesting}
        />
      ) : null}
      {collabState.initialSeedFailed ? (
        <div
          role="alert"
          className="flex items-center gap-2 px-4 py-2 text-sm text-destructive"
        >
          <span>{t("empty.genericError")}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={collabState.retryInitialSeed}
          >
            {t("comments.retry")}
          </Button>
        </div>
      ) : null}
      <input
        ref={imageFileInputRef}
        type="file"
        disabled={!fileStorageConfigured && !privateImagesEnabled}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />
    </div>
  );
}

function headingFromHash(hash: string): { text: string; slug: string } {
  const text = decodedHash(hash).trim();
  return { text, slug: wikiHeadingSlug(text) };
}

function decodedHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}
