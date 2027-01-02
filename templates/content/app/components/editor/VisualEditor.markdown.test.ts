// @vitest-environment happy-dom

import { docToNfm, nfmToDoc } from "@shared/nfm";
import {
  VISUAL_INDENT,
  parseNfmForEditor,
  serializeEditorToNfm,
} from "@shared/notion-markdown";
import {
  suggestionFormattingSourceRange,
  suggestionFormattingSourceSlice,
} from "@shared/suggestion-formatting";
import { suggestionTextPresentationForSource } from "@shared/suggestion-text";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Editor, getSchema, type JSONContent } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import {
  NodeSelection,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { prosemirrorToYDoc } from "@tiptap/y-tiptap";
import {
  act,
  createElement,
  useCallback,
  useState,
  type ComponentProps,
  type ComponentType,
} from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";
import { Markdown } from "tiptap-markdown";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

import { TooltipProvider } from "@/components/ui/tooltip";

import { mockSelectionSync } from "./__tests__/mock-selection-cleanup";
import {
  createSuggestionDraftSession,
  previewSuggestionDraft,
  recordSuggestionReplacementIntent,
  suggestionDraftOperations,
} from "./suggestions/draft-session";

it("maps a native escaped-backtick code proposal and preserves native Undo", () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: nfmToDoc("\\`"),
  });
  try {
    const baseline = docToNfm(editor.getJSON() as any);
    const session = createSuggestionDraftSession({
      id: "undo-format",
      baseContent: baseline,
      baseRevision: "one",
      startedAt: "2026-09-08T00:00:00.000Z",
    });
    editor.commands.setTextSelection({ from: 1, to: 2 });
    editor.commands.toggleCode();
    const draft = docToNfm(editor.getJSON() as any);
    expect(draft).toBe("`` ` ``");
    const operations = suggestionDraftOperations(session, draft);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({
      kind: "set_inline_mark",
      before: { changedText: "\\`" },
      after: { changedText: "`` ` ``" },
    });
    expect(previewSuggestionDraft(session, draft, null).status).toBe("ready");
    for (const presentation of ["draft", "canonical"] as const) {
      const source = presentation === "draft" ? draft : baseline;
      const sourceEditor = createMarkdownEditor(source);
      try {
        const anchor =
          presentation === "draft"
            ? draftSuggestionAnchors(operations, draft)[0]!
            : operations[0]!.anchor;
        expect(
          suggestionHighlightSpec(sourceEditor.state.doc, {
            id: `escaped-backtick-${presentation}`,
            kind: operations[0]!.kind,
            beforeText: operations[0]!.before.changedText,
            afterText: operations[0]!.after.changedText,
            anchor,
            presentation,
          }),
        ).not.toBeNull();
      } finally {
        sourceEditor.destroy();
      }
    }
    expect(docToNfm(editor.getJSON() as any)).toBe(draft);
    expect(session.baseContent).toBe(baseline);
    expect(editor.commands.undo()).toBe(true);
    expect(
      previewSuggestionDraft(session, docToNfm(editor.getJSON() as any), null),
    ).toEqual({ status: "ready", suggestions: [] });
  } finally {
    editor.destroy();
  }
});

type TooltipProviderProps = Omit<
  ComponentProps<typeof TooltipProvider>,
  "children"
>;
const TooltipProviderWithoutChildren =
  TooltipProvider as ComponentType<TooltipProviderProps>;

import {
  preciseDraftSuggestionPresentations,
  replaceAcceptedProposalPresentations,
  replaceAcceptedSuggestionPresentations,
  suggestionPresentations,
} from "./DocumentEditor";
import { EDITOR_NON_EDIT_META } from "./editor-transaction-meta";
import { CodeBlock } from "./extensions/CodeBlockNode";
import {
  EMPTY_TOGGLE_BODY_PLACEHOLDER,
  NotionToggle,
} from "./extensions/NotionExtensions";
import { setSuggestionHighlights } from "./extensions/SuggestionHighlight";
import { ImageStorageUnavailableError } from "./image-upload";
import {
  holdImageUploadPreview,
  releaseImageUploadPreviewsFor,
  retryImageUpload,
} from "./image-upload-previews";
import { createPreviewDocumentSaveController } from "./previewDocumentSaveController";
import { insertMediaPlaceholder } from "./SlashCommandMenu";
import {
  draftSuggestionAnchors,
  markdownSuggestionOperation,
  markdownSuggestionOperations,
} from "./suggestions/markdown-operation";
import {
  createObservedSuggestionPresentationTransition,
  hydrateSuggestionPresentationTransitions,
  retainCommittedSuggestionPresentationTransitions,
  suggestionPresentationTransitionKey,
  type SuggestionPresentationTransitions,
} from "./suggestions/presentation-rebase";
import {
  acceptedSuggestionRendered,
  acceptedSuggestionReadbackOutdated,
  canProjectAcceptedSuggestion,
  createVisualEditorExtensions,
  commitPendingImageUpload,
  didCommitMediaSource,
  EmptyLineParagraph,
  getRecentEditPresenceMarkerRect,
  hasAncestorType,
  hasDirectUserEditEvidence,
  isLocalEditorEdit,
  parseNfmForCollabReconcile,
  parseMarkdownClipboardSlice,
  ensurePendingImageUpload,
  type PendingImagePicker,
  restorePendingImagePicker,
  runIfMediaCreationAllowed,
  runImageUpload,
  uploadAndInsertAudioFiles,
  uploadAndInsertImageFiles,
  uploadAndInsertVideoFiles,
  shouldApplyExternalContentSync,
  shouldPersistEffectivelyEmptyEditorUpdate,
  shouldFlushVisualEditorDraft,
  shouldSkipMediaDraftPersistence,
  shouldSeedCollaborativeContent,
  serializeEditorDraftForPersistence,
  suggestionReplacementIntentForTransaction,
  type VisualEditorSuggestion,
  VisualEditor,
  suggestionHighlightSpec,
  type VisualEditorHistoryController,
} from "./VisualEditor";

describe("suggestion replacement intent", () => {
  it("keeps a plain-word replacement on the canonical paragraph/list revision", () => {
    const canonical =
      "Alpha bravo charlie delta.\n\n- Echo foxtrot golf\n- Hotel india juliet\n- Kilo lima mike";
    const editor = createMarkdownEditor(canonical);
    const session = createSuggestionDraftSession({
      id: "paragraph-list-word",
      baseContent: canonical,
      baseRevision: "one",
      startedAt: "now",
    });
    try {
      const from = 7;
      const to = from + "bravo".length;
      const transaction = editor.state.tr.insertText("BRAVISSIMO", from, to);
      const intent = suggestionReplacementIntentForTransaction(transaction, {
        from,
        to,
        empty: false,
      });
      expect(intent).toMatchObject({
        beforeText: "bravo",
        afterText: "BRAVISSIMO",
        startOffset: canonical.indexOf("bravo"),
      });
      recordSuggestionReplacementIntent(
        session,
        intent!,
        intent!.beforeMarkdown,
      );
      editor.view.dispatch(transaction);
      const draft = docToNfm(editor.state.doc.toJSON());
      const operations = suggestionDraftOperations(session, draft);

      expect(operations).toHaveLength(1);
      expect(operations[0]).toMatchObject({
        kind: "replace_text",
        before: { markdown: canonical, changedText: "bravo" },
        after: {
          markdown: canonical.replace("bravo", "BRAVISSIMO"),
          changedText: "BRAVISSIMO",
        },
        anchor: {
          from: canonical.indexOf("bravo"),
          to: canonical.indexOf("bravo") + "bravo".length,
        },
      });
      const draftAnchor = draftSuggestionAnchors(operations, draft)[0]!;
      expect(
        suggestionTextPresentationForSource(operations[0]!.after.changedText, {
          source: operations[0]!.after.markdown,
          from: operations[0]!.anchor.from,
          to:
            operations[0]!.anchor.from +
            operations[0]!.after.changedText.length,
        }),
      ).not.toBeNull();
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "paragraph-list-word",
          kind: operations[0]!.kind,
          beforeText: operations[0]!.before.changedText,
          afterText: operations[0]!.after.changedText,
          beforePresentation: {
            source: operations[0]!.before.markdown,
            from: operations[0]!.anchor.from,
            to: operations[0]!.anchor.to,
          },
          afterPresentation: {
            source: operations[0]!.after.markdown,
            from: operations[0]!.anchor.from,
            to:
              operations[0]!.anchor.from +
              operations[0]!.after.changedText.length,
          },
          anchor: draftAnchor,
          presentation: "draft",
        }),
      ).not.toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("maps three raw-revision replacements to every draft preview and highlight", () => {
    const raw = "one alpha.\n\n- two beta\n- three gamma";
    const draft = "ONE alpha.\n- TWO beta\n- THREE gamma";
    const session = createSuggestionDraftSession({
      id: "three-replacements",
      baseContent: raw,
      baseRevision: "one",
      startedAt: "now",
    });
    const operations = suggestionDraftOperations(session, draft);
    expect(
      operations.map(({ before, after }) => [
        before.changedText,
        after.changedText,
      ]),
    ).toEqual([
      ["one", "ONE"],
      ["two", "TWO"],
      ["three", "THREE"],
    ]);
    expect(
      operations.every((operation) => operation.before.markdown === raw),
    ).toBe(true);

    const anchors = draftSuggestionAnchors(operations, draft);
    const editor = createMarkdownEditor(draft);
    try {
      operations.forEach((operation, index) => {
        const anchor = anchors[index]!;
        expect(draft.slice(anchor.from, anchor.to)).toBe(
          operation.after.changedText,
        );
        expect(
          suggestionTextPresentationForSource(operation.after.changedText, {
            source: operation.after.markdown,
            from: operation.anchor.from,
            to: operation.anchor.from + operation.after.changedText.length,
          }),
        ).not.toBeNull();
        expect(
          suggestionHighlightSpec(editor.state.doc, {
            id: `three-replacements-${index}`,
            kind: operation.kind,
            beforeText: operation.before.changedText,
            afterText: operation.after.changedText,
            beforePresentation: {
              source: operation.before.markdown,
              from: operation.anchor.from,
              to: operation.anchor.to,
            },
            afterPresentation: {
              source: operation.after.markdown,
              from: operation.anchor.from,
              to: operation.anchor.from + operation.after.changedText.length,
            },
            anchor,
            presentation: "draft",
          }),
        ).not.toBeNull();
      });
    } finally {
      editor.destroy();
    }
  });

  it("keeps a suffix Add after native backspaces cancel an insertion in a mixed session", () => {
    const editor = createMarkdownEditor(
      "This reads better compared to the original.\n\nEditors publish carefully.\n\nFinal sentence.",
    );
    const baseContent = docToNfm(editor.state.doc.toJSON());
    const session = createSuggestionDraftSession({
      id: "mixed-native",
      baseContent,
      baseRevision: "one",
      startedAt: "now",
    });
    editor.on("beforeTransaction", ({ transaction }) => {
      const intent = suggestionReplacementIntentForTransaction(
        transaction,
        editor.state.selection,
      );
      if (intent)
        recordSuggestionReplacementIntent(
          session,
          intent,
          intent.beforeMarkdown,
        );
    });
    const select = (from: number, to = from) =>
      editor.view.dispatch(
        editor.state.tr.setSelection(
          TextSelection.create(editor.state.doc, from, to),
        ),
      );
    const find = (text: string) => {
      let found = -1;
      editor.state.doc.descendants((node, pos) => {
        if (node.isText && node.text?.includes(text))
          found = pos + node.text.indexOf(text);
      });
      expect(found).toBeGreaterThanOrEqual(0);
      return found;
    };
    try {
      const original = "This reads better compared to the original.";
      const replacement = "This reads more clearly than the original.";
      select(find(original), find(original) + original.length);
      editor.view.dispatch(editor.state.tr.insertText(replacement));
      select(find("publish"), find("publish") + "publish".length);
      editor.view.dispatch(editor.state.tr.deleteSelection());
      const canceled = " Added words.";
      select(find("Final sentence.") + "Final sentence".length);
      for (const character of canceled)
        editor.view.dispatch(editor.state.tr.insertText(character));
      for (let index = 0; index < canceled.length; index++) {
        const caret = editor.state.selection.from;
        editor.view.dispatch(editor.state.tr.delete(caret - 1, caret));
      }
      const canceledOperations = suggestionDraftOperations(
        session,
        docToNfm(editor.state.doc.toJSON()),
      );
      expect(canceledOperations).toHaveLength(2);
      select(find("Final sentence.") + "Final sentence.".length);
      for (const character of canceled)
        editor.view.dispatch(editor.state.tr.insertText(character));
      expect(
        suggestionDraftOperations(
          session,
          docToNfm(editor.state.doc.toJSON()),
        ).map((operation) => [
          operation.kind,
          operation.before.changedText,
          operation.after.changedText,
        ]),
      ).toEqual([
        ["replace_text", original, replacement],
        ["delete_text", "publish", ""],
        ["insert_text", "", canceled],
      ]);
    } finally {
      editor.destroy();
    }
  });

  it("does not treat collapsed-caret deletion as selected overwrite", () => {
    const editor = createMarkdownEditor("Final sentence. Added words.");
    try {
      const caret = editor.state.doc.content.size - 1;
      expect(
        suggestionReplacementIntentForTransaction(
          editor.state.tr.delete(caret - 1, caret),
          { from: caret, to: caret, empty: true },
        ),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it("captures whole-document replacement without inserting inline markers at the root", () => {
    const editor = createMarkdownEditor(
      "First paragraph.\n\nSecond paragraph.",
    );
    try {
      const intent = suggestionReplacementIntentForTransaction(
        editor.state.tr.insertText(
          "Replacement",
          0,
          editor.state.doc.content.size,
        ),
        { from: 0, to: editor.state.doc.content.size, empty: false },
      );
      expect(intent).not.toBeNull();
      expect(intent!.beforeText).toBe(intent!.beforeMarkdown);
      expect(intent!.startOffset).toBe(0);
    } finally {
      editor.destroy();
    }
  });

  it("maps repeated text after a link to its serialized selection", () => {
    const content =
      "same\n\n[abcdefghijklmnopqrst](https://example.test/a-very-long-link-path)\n\nsame";
    const editor = createMarkdownEditor(content);
    try {
      let last = 0;
      editor.state.doc.descendants((node, position) => {
        if (node.isText && node.text === "same") last = position;
      });
      const intent = suggestionReplacementIntentForTransaction(
        editor.state.tr.insertText("different", last, last + 4),
        { from: last, to: last + 4, empty: false },
      );
      expect(intent).not.toBeNull();
      expect(intent!.startOffset).toBe(
        intent!.beforeMarkdown.lastIndexOf("same"),
      );
      expect(intent!.beforeText).toBe("same");
    } finally {
      editor.destroy();
    }
  });

  it("captures an exact native selected-text replacement", () => {
    const editor = createMarkdownEditor("Use this workflow today.");
    try {
      const transaction = editor.state.tr.insertText("workflows", 10, 18);

      expect(
        suggestionReplacementIntentForTransaction(transaction, {
          from: 10,
          to: 18,
          empty: false,
        }),
      ).toEqual({
        beforeText: "workflow",
        afterText: "workflows",
        startOffset: 9,
        beforeMarkdown: "Use this workflow today.",
      });
    } finally {
      editor.destroy();
    }
  });

  it("does not reinterpret an ordinary insertion as a replacement", () => {
    const editor = createMarkdownEditor("Use this workflow today.");
    try {
      const transaction = editor.state.tr.insertText("s", 18);
      expect(
        suggestionReplacementIntentForTransaction(transaction, {
          from: 18,
          to: 18,
          empty: true,
        }),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
});

// The server's accepted text reaches the editor as a content load, never as
// typing, which can't touch the words an accepted suggestion is replacing.
function loadAcceptedContent(editor: Editor, markdown: string) {
  editor
    .chain()
    .command(({ tr }) => {
      tr.setMeta("addToHistory", false);
      return true;
    })
    .setContent(nfmToDoc(markdown))
    .run();
}

function createMarkdownEditor(content: string) {
  return new Editor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        paragraph: false,
      }),
      CodeBlock,
      EmptyLineParagraph,
      NotionToggle,
      Markdown.configure({
        html: true,
        transformPastedText: true,
        transformCopiedText: true,
      }),
    ],
    content: parseNfmForEditor(content),
  });
}

function createFullEditor(content = "") {
  return new Editor({
    extensions: createVisualEditorExtensions(),
    content: content
      ? parseNfmForEditor(content)
      : { type: "doc", content: [{ type: "paragraph" }] },
  });
}

const EMPTY_TOGGLE_BODY_SELECTOR =
  ".content-toggle__body-placeholder--empty-node";

// React node views render only under a mounted EditorContent; a headless
// editor gives them an empty placeholder element, so tests that read their DOM
// must mount.
async function mountVisualEditor(
  content: JSONContent,
  extensionOptions?: Parameters<typeof createVisualEditorExtensions>[0],
) {
  const actEnvironment = globalThis as typeof globalThis & {
    IS_REACT_ACT_ENVIRONMENT?: boolean;
  };
  const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient();
  const editor = new Editor({
    extensions: createVisualEditorExtensions(extensionOptions),
    content,
  });
  await act(async () =>
    root.render(
      createElement(
        TooltipProviderWithoutChildren,
        { delayDuration: 0 },
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(EditorContent, { editor }),
        ),
      ),
    ),
  );
  return {
    editor,
    async dispose() {
      await act(async () => root.unmount());
      editor.destroy();
      queryClient.clear();
      container.remove();
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    },
  };
}

// happy-dom doesn't draw images, so this has every image draw at 640 by 480.
// Returns what puts the real behavior back.
function pretendImagesDraw() {
  const proto = HTMLImageElement.prototype;
  const originals = (["complete", "naturalWidth"] as const).map((key) => ({
    key,
    descriptor: Object.getOwnPropertyDescriptor(proto, key),
  }));
  Object.defineProperty(proto, "complete", {
    configurable: true,
    get: () => true,
  });
  Object.defineProperty(proto, "naturalWidth", {
    configurable: true,
    get: () => 640,
  });
  const bounds = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 640, 480));
  return () => {
    for (const { key, descriptor } of originals) {
      if (descriptor) Object.defineProperty(proto, key, descriptor);
      else delete (proto as unknown as Record<string, unknown>)[key];
    }
    bounds.mockRestore();
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((settle, fail) => {
    resolve = settle;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("markdown clipboard parsing", () => {
  it("parses a large multi-block Markdown document as block content", () => {
    const section = [
      "## A section heading",
      "",
      "A paragraph with **bold text** and [a link](https://example.test).",
      "",
      "- First item",
      "- Second item",
      "",
      "```ts",
      'const message = "still responsive";',
      "```",
    ].join("\n");
    const markdown = ["# Large pasted draft", ...Array(120).fill(section)].join(
      "\n\n",
    );
    const editor = createFullEditor();

    try {
      expect(markdown.length).toBeGreaterThan(15_000);
      const slice = parseMarkdownClipboardSlice(editor, markdown);
      expect(slice).not.toBeNull();
      expect(slice?.openStart).toBeGreaterThan(0);
      expect(slice?.openEnd).toBeGreaterThan(0);

      editor.view.dispatch(
        editor.state.tr.replaceSelection(slice!).scrollIntoView(),
      );
      const saved = docToNfm(editor.state.doc.toJSON());
      expect(saved).toContain("# Large pasted draft");
      expect(saved.match(/^## A section heading$/gm)).toHaveLength(120);
      expect(saved).toContain('const message = "still responsive";');
    } finally {
      editor.destroy();
    }
  });

  it("leaves non-Markdown clipboard text to the default paste behavior", () => {
    const editor = createFullEditor();
    try {
      expect(
        parseMarkdownClipboardSlice(
          editor,
          "An ordinary plain text paragraph.",
        ),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("preserves top-level Markdown block types", () => {
    const editor = createFullEditor();
    try {
      const slice = parseMarkdownClipboardSlice(
        editor,
        "# Heading\n\n- list item\n\n> quoted",
      );
      expect(slice).not.toBeNull();
      editor.view.dispatch(editor.state.tr.replaceSelection(slice!));

      expect(editor.state.doc.firstChild?.type.name).toBe("heading");
      expect(
        editor.state.doc.content.content.some(
          (node) => node.type.name === "bulletList",
        ),
      ).toBe(true);
      expect(
        editor.state.doc.content.content.some(
          (node) => node.type.name === "blockquote",
        ),
      ).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("fits Markdown to a nested list-item selection", () => {
    const editor = createFullEditor();
    try {
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "bulletList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Existing item" }],
                  },
                ],
              },
            ],
          },
        ],
      });
      let cursor = 1;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "paragraph")
          cursor = pos + node.content.size + 1;
      });
      editor.commands.setTextSelection(cursor);
      const slice = parseMarkdownClipboardSlice(
        editor,
        "Nested paragraph with **bold** text.\n\n- nested item",
      );
      expect(slice).not.toBeNull();
      editor.view.dispatch(editor.state.tr.replaceSelection(slice!));

      expect(editor.state.doc.firstChild?.type.name).toBe("bulletList");
      expect(editor.state.doc.textContent).toContain("Existing item");
      expect(editor.state.doc.textContent).toContain("Nested paragraph");
      expect(editor.state.doc.textContent).toContain("nested item");
    } finally {
      editor.destroy();
    }
  });

  it.each([
    ["**bold**", "bold"],
    ["*italic*", "italic"],
    ["[link](https://example.test)", "link"],
  ])("preserves standalone inline Markdown %s", (markdown, markName) => {
    const editor = createFullEditor();
    try {
      const slice = parseMarkdownClipboardSlice(editor, markdown);
      expect(slice).not.toBeNull();
      editor.view.dispatch(editor.state.tr.replaceSelection(slice!));
      expect(editor.state.doc.firstChild?.firstChild?.marks[0]?.type.name).toBe(
        markName,
      );
    } finally {
      editor.destroy();
    }
  });

  it.each([
    ["**bold**after", "bold"],
    ["*italic*after", "italic"],
  ])(
    "recognizes inline Markdown followed by text: %s",
    (markdown, markName) => {
      const editor = createFullEditor();
      try {
        const slice = parseMarkdownClipboardSlice(editor, markdown);
        expect(slice).not.toBeNull();
        editor.view.dispatch(editor.state.tr.replaceSelection(slice!));
        expect(
          editor.state.doc.firstChild?.firstChild?.marks[0]?.type.name,
        ).toBe(markName);
        expect(editor.state.doc.textContent).toBe(markdown.replace(/\*/g, ""));
      } finally {
        editor.destroy();
      }
    },
  );

  it.each([
    ["- first\n- second", "bulletList"],
    ["1. first\n2. second", "orderedList"],
    ["> first\n> second", "blockquote"],
    ["```ts\nconst value = 1;\n```", "codeBlock"],
  ])("parses standalone block Markdown: %s", (markdown, nodeName) => {
    const editor = createFullEditor();
    try {
      const slice = parseMarkdownClipboardSlice(editor, markdown);
      expect(slice).not.toBeNull();
      editor.view.dispatch(editor.state.tr.replaceSelection(slice!));
      expect(
        editor.state.doc.content.content.some(
          (node) => node.type.name === nodeName,
        ),
      ).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it.each(["Formula: 2*3*4", "Use * asterisk * literally"])(
    "keeps ordinary asterisk text literal: %s",
    (text) => {
      const editor = createFullEditor();
      try {
        expect(parseMarkdownClipboardSlice(editor, text)).toBeNull();
      } finally {
        editor.destroy();
      }
    },
  );

  it("keeps ordinary asterisks literal through the paste event", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/plain",
      "Formula: 2*3*4\n\nUse * asterisk * literally",
    );
    const pasteMetadata: unknown[][] = [];
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged && transaction.getMeta("paste")) {
        pasteMetadata.push([
          transaction.getMeta("paste"),
          transaction.getMeta("uiEvent"),
        ]);
      }
    });

    try {
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.textContent).toBe(
        "Formula: 2*3*4Use * asterisk * literally",
      );
      expect(
        editor.state.doc.firstChild?.firstChild?.marks.map(
          (mark) => mark.type.name,
        ),
      ).toEqual([]);
      expect(editor.state.doc.lastChild?.firstChild?.marks).toHaveLength(0);
      expect(pasteMetadata).toContainEqual([true, "paste"]);
    } finally {
      editor.destroy();
    }
  });

  it("rejects large unmatched link delimiters without reparsing", () => {
    const editor = createFullEditor();
    try {
      expect(
        parseMarkdownClipboardSlice(editor, "[".repeat(100_000)),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("keeps paste-as-plain-text Markdown literal", () => {
    const editor = createFullEditor();
    const markdown = "# Plain paste heading\n\n- first\n- second";
    try {
      const slice = editor.view.someProp("clipboardTextParser", (parse) =>
        parse(markdown, editor.state.selection.$from, true, editor.view),
      );
      expect(slice).toBeDefined();
      editor.view.dispatch(editor.state.tr.replaceSelection(slice!));

      expect(editor.state.doc.textContent).toContain("# Plain paste heading");
      expect(editor.state.doc.textContent).toContain("- first");
      expect(editor.state.doc.childCount).toBe(3);
      expect(
        Array.from(
          { length: editor.state.doc.childCount },
          (_, index) => editor.state.doc.child(index).type.name,
        ),
      ).toEqual(["paragraph", "paragraph", "paragraph"]);
    } finally {
      editor.destroy();
    }
  });

  it("keeps dual-format paste-as-plain-text Markdown literal", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      "<pre><code># Plain paste heading\n\n- first</code></pre>",
    );
    clipboardData.setData("text/plain", "# Plain paste heading\n\n- first");

    try {
      const input = (
        editor.view as unknown as {
          input: { shiftKey: boolean; lastKeyCode: number | null };
        }
      ).input;
      input.shiftKey = true;
      input.lastKeyCode = 86;
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.textContent).toContain("# Plain paste heading");
      expect(editor.state.doc.textContent).toContain("- first");
      expect(
        editor.state.doc.content.content.some(
          (node) =>
            node.type.name === "heading" || node.type.name === "bulletList",
        ),
      ).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("keeps Markdown literal when pasting into a code block", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      "<pre><code># Literal heading\n**literal bold**</code></pre>",
    );
    clipboardData.setData("text/plain", "# Literal heading\n**literal bold**");

    try {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "codeBlock" }],
      });
      editor.commands.setTextSelection(1);
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.firstChild?.type.name).toBe("codeBlock");
      expect(editor.state.doc.textContent).toContain("# Literal heading");
      expect(editor.state.doc.textContent).toContain("**literal bold**");
      expect(editor.state.doc.firstChild?.firstChild?.marks).toHaveLength(0);
    } finally {
      editor.destroy();
    }
  });

  it("preserves inline code HTML instead of reparsing its text", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", "<p><code>**literal**</code></p>");
    clipboardData.setData("text/plain", "**literal**");
    const pasteMetadata: unknown[][] = [];
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged && transaction.getMeta("paste")) {
        pasteMetadata.push([
          transaction.getMeta("paste"),
          transaction.getMeta("uiEvent"),
        ]);
      }
    });

    try {
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      const text = editor.state.doc.firstChild?.firstChild;
      expect(text?.text).toBe("**literal**");
      expect(text?.marks.map((mark) => mark.type.name)).toEqual(["code"]);
      expect(pasteMetadata).toContainEqual([true, "paste"]);
    } finally {
      editor.destroy();
    }
  });

  it("accepts empty inline code HTML without creating an empty text node", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", "<p><code></code></p>");
    clipboardData.setData("text/plain", "**literal**");

    try {
      expect(() =>
        editor.view.dom.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        ),
      ).not.toThrow();
      expect(editor.state.doc.textContent).toBe("");
    } finally {
      editor.destroy();
    }
  });

  it("preserves line breaks inside rich inline code HTML", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", "<p><code>first<br>second</code></p>");
    clipboardData.setData("text/plain", "first\nsecond");

    try {
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.firstChild?.childCount).toBe(3);
      expect(editor.state.doc.firstChild?.child(1).type.name).toBe("hardBreak");
      expect(editor.state.doc.firstChild?.child(0).marks[0]?.type.name).toBe(
        "code",
      );
      expect(editor.state.doc.firstChild?.child(2).marks[0]?.type.name).toBe(
        "code",
      );
    } finally {
      editor.destroy();
    }
  });

  it("marks intercepted code-wrapper Markdown as a paste transaction", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", "<pre><code># Heading</code></pre>");
    clipboardData.setData("text/plain", "# Heading");
    const pasteMetadata: unknown[][] = [];
    editor.on("transaction", ({ transaction }) => {
      if (transaction.docChanged) {
        pasteMetadata.push([
          transaction.getMeta("paste"),
          transaction.getMeta("uiEvent"),
        ]);
      }
    });

    try {
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.firstChild?.type.name).toBe("heading");
      expect(pasteMetadata).toContainEqual([true, "paste"]);
    } finally {
      editor.destroy();
    }
  });

  it("preserves paragraph-only rich HTML instead of reparsing its text", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      "<p><strong># Rich heading</strong></p><p><em>- first</em><br>- second</p>",
    );
    clipboardData.setData("text/plain", "# Rich heading\n\n- first\n- second");

    try {
      editor.view.dom.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(editor.state.doc.firstChild?.type.name).toBe("paragraph");
      expect(editor.state.doc.firstChild?.firstChild?.marks[0]?.type.name).toBe(
        "bold",
      );
      expect(editor.state.doc.textContent).toContain("# Rich heading");
      expect(
        editor.state.doc.content.content.some(
          (node) => node.type.name === "heading",
        ),
      ).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("preserves media-bearing rich HTML instead of dropping the media", () => {
    const editor = createFullEditor();
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      '<p># Caption</p><img src="https://example.test/image.png">',
    );
    clipboardData.setData("text/plain", "# Caption\n\n**alt text**");

    try {
      const event = new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      });
      editor.view.dom.dispatchEvent(event);

      expect(editor.state.doc.textContent).toContain("# Caption");
      expect(JSON.stringify(editor.state.doc.toJSON())).toContain(
        '"type":"image"',
      );
      expect(
        editor.state.doc.content.content.some(
          (node) => node.type.name === "heading",
        ),
      ).toBe(false);
    } finally {
      editor.destroy();
    }
  });
});

describe("suggestions inside frames", () => {
  const page = [
    "Intro.",
    "",
    "| Name | Value |",
    "| --- | --- |",
    "| alpha cell | beta cell |",
    "",
    '<callout icon="💡">',
    "\tCallout text.",
    "</callout>",
    "",
    "<details open>",
    "<summary>Title</summary>",
    "\tToggle text.",
    "</details>",
    "",
    "<columns>",
    "\t<column>",
    "\t\tLeft text.",
    "\t</column>",
    "\t<column>",
    "\t\tRight text.",
    "\t</column>",
    "</columns>",
    "",
    "Closing.",
  ].join("\n");

  // Highlights one suggested change in the draft and in the canonical page.
  function highlights(draftSource: string, base = page) {
    const session = createSuggestionDraftSession({
      id: "frame-suggestion",
      baseContent: base,
      baseRevision: "one",
      startedAt: "2026-10-02T00:00:00.000Z",
    });
    const draft = docToNfm(nfmToDoc(draftSource));
    const operations = suggestionDraftOperations(session, draft);
    expect(operations).toHaveLength(1);
    const operation = operations[0]!;
    return (["draft", "canonical"] as const).map((presentation) => {
      const editor = new Editor({
        extensions: createVisualEditorExtensions(),
        content: nfmToDoc(presentation === "draft" ? draft : base),
      });
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: `frame-suggestion-${presentation}`,
          kind: operation.kind,
          beforeText: operation.before.changedText,
          afterText: operation.after.changedText,
          anchor:
            presentation === "draft"
              ? draftSuggestionAnchors(operations, draft)[0]!
              : operation.anchor,
          canonicalOperation:
            presentation === "canonical" ? operation : undefined,
          presentation,
        });
        expect(spec).not.toBeNull();
        const { from, to } = spec!;
        const { doc } = editor.state;
        const $from = doc.resolve(from);
        return {
          from,
          to,
          text: doc.textBetween(from, to),
          cell: {
            type: $from.node(-1).type.name,
            index: $from.index(-2),
            row: $from.node(-2).textContent,
          },
          before: (length: number) => doc.textBetween(from - length, from),
          after: (length: number) => doc.textBetween(to, to + length),
        };
      } finally {
        editor.destroy();
      }
    });
  }

  it.each([
    ["callout", "Callout text.", "\t"],
    ["toggle", "Toggle text.", "\t"],
    ["column", "Left text.", "\t\t"],
  ])("highlights a paragraph added inside a %s", (_, text, indent) => {
    const [draft, canonical] = highlights(
      page.replace(text, `${text}\n${indent}Added.`),
    );
    expect(draft!.text).toBe("Added.");
    expect(canonical!.to).toBe(canonical!.from);
    expect(canonical!.before(text.length)).toBe(text);
  });

  it("highlights text inserted at the start of a pipe-table cell", () => {
    const [draft, canonical] = highlights(
      page.replace("beta cell", "pasted beta cell"),
    );
    expect(draft!.text).toBe("pasted ");
    expect(canonical!.to).toBe(canonical!.from);
    expect(canonical!.after("beta".length)).toBe("beta");
  });

  it("highlights text typed into an empty pipe-table cell", () => {
    const base = page.replace(
      "| alpha cell | beta cell |",
      "| alpha cell | beta cell |\n| gamma cell |  |\n|  | delta cell |",
    );
    const [draft, canonical] = highlights(
      base.replace("|  | delta cell |", "| Filled | delta cell |"),
      base,
    );
    expect(draft!.text).toBe("Filled");
    expect(canonical!.to).toBe(canonical!.from);
    expect(canonical!.cell).toEqual({
      type: "tableCell",
      index: 0,
      row: "delta cell",
    });
  });
});

describe("live suggestion presentation", () => {
  function createSuggestionEditor(content: string) {
    return new Editor({
      extensions: createVisualEditorExtensions(),
      content: nfmToDoc(content),
    });
  }
  it.each([true, false])(
    "acknowledges a grouped readback only after the mounted editor renders it (suggesting=%s)",
    async (suggesting) => {
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      const queryClient = new QueryClient();
      const onRendered = vi.fn();
      const before = "Before";
      const accepted = " AddedBefore";
      const renderEditor = (content: string, resetKey: string | null) =>
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProviderWithoutChildren,
            { delayDuration: 0 },
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(VisualEditor, {
                content,
                contentResetKey: resetKey,
                contentUpdatedAt: "2026-09-28T12:00:00.000Z",
                onChange: () => {},
                suggesting,
                proposalDecisionReadback:
                  resetKey === null
                    ? null
                    : {
                        generation: 7,
                        content: accepted,
                        beforeContent: before,
                      },
                onProposalDecisionRendered: onRendered,
              }),
            ),
          ),
        );

      try {
        await act(async () => root.render(renderEditor(before, null)));
        expect(container.querySelector(".ProseMirror")?.textContent).toBe(
          before,
        );

        await act(async () =>
          root.render(renderEditor(before, "proposal:7:pending")),
        );
        expect(onRendered).not.toHaveBeenCalled();

        await act(async () =>
          root.render(
            renderEditor(`${accepted} peer`, "proposal:7:readback-peer"),
          ),
        );
        expect(container.querySelector(".ProseMirror")?.textContent).toBe(
          `${accepted} peer`,
        );
        expect(onRendered).not.toHaveBeenCalled();

        await act(async () =>
          root.render(renderEditor(accepted, "proposal:7:readback")),
        );
        expect(container.querySelector(".ProseMirror")?.textContent).toBe(
          accepted,
        );
        expect(onRendered).toHaveBeenCalledWith(7);
      } finally {
        await act(async () => root.unmount());
        queryClient.clear();
        container.remove();
      }
    },
  );
  it("acknowledges grouped rejection from the mounted in-mode editor", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    const onRendered = vi.fn();
    const before = "Before";
    const renderEditor = (readback: boolean) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              content: before,
              contentResetKey: readback ? "proposal:8:readback" : null,
              onChange: () => {},
              suggesting: true,
              proposalDecisionReadback: readback
                ? { generation: 8, content: before, beforeContent: before }
                : null,
              onProposalDecisionRendered: onRendered,
            }),
          ),
        ),
      );

    try {
      await act(async () => root.render(renderEditor(false)));
      expect(onRendered).not.toHaveBeenCalled();
      await act(async () => root.render(renderEditor(true)));
      expect(onRendered).toHaveBeenCalledWith(8);
      expect(container.querySelector(".ProseMirror")?.textContent).toBe(before);
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });
  it("takes in another tab's text in the closing empty line without keeping an extra one while suggesting", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const emitted: string[] = [];
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean | undefined;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const renderEditor = (content: string, contentUpdatedAt: string) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              content,
              contentUpdatedAt,
              onChange: (markdown) => emitted.push(markdown),
              suggesting: true,
            }),
          ),
        ),
      );
    const editorParagraphs = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(".content-editor > p"),
        (node) => node.textContent,
      );
    const waitForParagraphs = (expected: string[]) =>
      vi.waitFor(
        () => {
          expect(editorParagraphs()).toEqual(expected);
        },
        { timeout: 5000, interval: 20 },
      );

    try {
      act(() => {
        root.render(
          renderEditor(
            "Alpha one two three four five.\nBeta paragraph stays put.\n<empty-block/>",
            "2026-12-03T05:00:00.000Z",
          ),
        );
      });
      await act(() =>
        waitForParagraphs([
          "Alpha one two three four five.",
          "Beta paragraph stays put.",
          "",
        ]),
      );
      const mounted = (
        container.querySelector(".ProseMirror") as HTMLElement & {
          editor: Editor;
        }
      ).editor;
      act(() => {
        mounted.commands.setTextSelection(mounted.state.doc.content.size - 1);
      });

      act(() => {
        root.render(
          renderEditor(
            "Alpha one two three four five.\nBeta paragraph stays put.\ntyped by tab B",
            "2026-12-03T05:00:01.000Z",
          ),
        );
      });
      await act(() =>
        waitForParagraphs([
          "Alpha one two three four five.",
          "Beta paragraph stays put.",
          "typed by tab B",
        ]),
      );
      expect(mounted.state.selection.$from.parent.textContent).toBe(
        "typed by tab B",
      );

      const four = "Alpha one two three ".length + 1;
      act(() => {
        mounted.view.dispatch(
          mounted.state.tr.insertText("FOUR", four, four + "four".length),
        );
      });
      await act(() =>
        vi.waitFor(
          () => {
            expect(emitted[emitted.length - 1]).toBe(
              "Alpha one two three FOUR five.\nBeta paragraph stays put.\ntyped by tab B",
            );
          },
          { timeout: 5000, interval: 20 },
        ),
      );
      expect(
        emitted.filter((markdown) => markdown.includes("<empty-block/>")),
      ).toEqual([]);
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }
  });
  it("keeps a gap suggestion visible while a multi-span replacement settles", () => {
    const before = "We shipped quickly, and the results were good.";
    const after = "We shipped quickly and the results were excellent.";
    const accepted = {
      id: "accepted",
      status: "pending" as const,
      operations: [markdownSuggestionOperation(before, after)!],
    };
    const unrelated = {
      id: "unrelated",
      status: "pending" as const,
      operations: [
        markdownSuggestionOperation(
          before,
          before.replace("results", "findings"),
        )!,
      ],
    };
    const acceptedSpans = suggestionPresentations(accepted, before);
    const unrelatedSpans = suggestionPresentations(unrelated, before);
    const overlays = acceptedSpans.map((span) => ({
      ...span,
      presentation: "settling" as const,
    }));
    const editor = createSuggestionEditor(before);
    try {
      expect(acceptedSpans).toHaveLength(2);
      expect(acceptedSpans.map((span) => span.kind)).toEqual([
        "delete_text",
        "replace_text",
      ]);
      const presentations = replaceAcceptedSuggestionPresentations(
        [...acceptedSpans, ...unrelatedSpans],
        overlays,
      );
      const specs = presentations.map((presentation) =>
        suggestionHighlightSpec(editor.state.doc, presentation),
      );
      expect(specs.every((spec) => spec !== null)).toBe(true);
      setSuggestionHighlights(editor.view, {
        specs: specs.filter((spec) => spec !== null),
      });

      expect(
        editor.view.dom.querySelectorAll('[data-suggestion-id="accepted"]'),
      ).toHaveLength(0);
      expect(
        editor.view.dom.querySelectorAll(".suggestion-settling-text"),
      ).toHaveLength(1);
      expect(
        editor.view.dom.querySelectorAll(".suggestion-settling-original"),
      ).toHaveLength(2);
      expect(
        editor.view.dom.querySelectorAll('[data-suggestion-id="unrelated"]')
          .length,
      ).toBeGreaterThanOrEqual(unrelatedSpans.length);
      expect(
        editor.view.dom.querySelector(
          '[data-suggestion-id="unrelated"][data-suggestion-widget="true"]',
        )?.textContent,
      ).toBe("finding");
      expect(
        Array.from(
          editor.view.dom.querySelectorAll(".suggestion-settling-original"),
        ).every((node) => !node.textContent?.includes("results")),
      ).toBe(true);
      expect(docToNfm(editor.getJSON() as any)).toBe(before);
    } finally {
      editor.destroy();
    }
  });
  it.each(
    [
      {
        fixture: "following pending span",
        before:
          "Old red lanterns shine through the western pines. Nearby insects glow softly.",
        after:
          "Bright red lanterns shine through the eastern pines. Nearby insects glow softly.",
        pendingText: "insects",
        proposedText: "crickets",
        overlappingText: "wasps",
        proposedMarkdown: undefined,
        acceptedSpanCount: 2,
      },
      {
        fixture: "interleaved pending span",
        before: "We shipped quickly, and the results were good.",
        after: "We shipped quickly and the results were excellent.",
        pendingText: "results",
        proposedText: "findings",
        overlappingText: "outcomes",
        proposedMarkdown: undefined,
        acceptedSpanCount: 2,
      },
      {
        fixture: "wide pending envelope",
        before: "We shipped quickly, and the results were good.",
        after: "We shipped quickly, and the findings were good.",
        pendingText: "good",
        proposedText: "great",
        proposedMarkdown: "They shipped quickly, and the results were great.",
        overlappingText: "excellent",
        acceptedSpanCount: 1,
      },
    ].flatMap((fixture) =>
      (
        [
          "readback-first",
          "collaboration-first",
          "single-before-response",
          "group-before-response",
          "single-before-response-failure",
          "group-before-response-failure",
          "append-first",
          "cold-parent-before",
        ] as const
      ).map((deliveryOrder) => ({
        ...fixture,
        deliveryOrder,
      })),
    ),
  )(
    "keeps $fixture mounted through $deliveryOrder acceptance",
    async ({
      before,
      after,
      pendingText,
      proposedText,
      overlappingText,
      deliveryOrder,
      proposedMarkdown,
      acceptedSpanCount,
    }) => {
      const accepted = {
        id: "accepted-lanterns",
        status: "pending" as const,
        operations: [
          {
            ...markdownSuggestionOperation(before, after)!,
            before: {
              markdown: before,
              changedText: before.slice(0, before.indexOf(".") + 1),
            },
            after: {
              markdown: after,
              changedText: after.slice(0, after.indexOf(".") + 1),
            },
            anchor: {
              from: 0,
              to: before.indexOf(".") + 1,
              prefix: "",
              suffix: before.slice(before.indexOf(".") + 1),
            },
          },
        ],
      };
      const unrelated = {
        id: "pending-insects",
        status: "pending" as const,
        operations: [
          markdownSuggestionOperation(
            before,
            proposedMarkdown ?? before.replace(pendingText, proposedText),
          )!,
        ],
      };
      const acceptedSpans = suggestionPresentations(accepted, before);
      expect(acceptedSpans).toHaveLength(acceptedSpanCount);
      const pendingWidgets = suggestionPresentations(unrelated, before).map(
        (span) => span.afterText,
      );
      const groupRequest = deliveryOrder.startsWith("group");
      const requested = groupRequest
        ? markdownSuggestionOperations(before, after).map(
            (operation, index) => ({
              ...accepted,
              id: `${accepted.id}:${index}`,
              operations: [operation],
            }),
          )
        : [accepted];
      const requestedSpans = requested.flatMap((member) =>
        suggestionPresentations(member, before),
      );
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      const queryClient = new QueryClient();
      const coldReload = deliveryOrder === "cold-parent-before";
      const priorSuffix = deliveryOrder === "append-first" ? " Previous." : "";
      const canonicalAfter = `${after}${priorSuffix}`;
      const seed = createMarkdownEditor(coldReload ? after : before);
      const ydoc = prosemirrorToYDoc(seed.state.doc, "default");
      seed.destroy();
      const peerDoc = new Y.Doc();
      Y.applyUpdate(peerDoc, Y.encodeStateAsUpdate(ydoc));
      const peer = new Editor({
        extensions: createVisualEditorExtensions({ ydoc: peerDoc }),
        content: { type: "doc", content: [{ type: "paragraph" }] },
      });
      const onRendered = vi.fn();
      let mounted: Editor | undefined;
      let transitions: SuggestionPresentationTransitions = new Map();
      if (coldReload)
        transitions = hydrateSuggestionPresentationTransitions(
          transitions,
          [unrelated],
          [{ ...accepted, status: "accepted" }],
          before,
        );
      let observedTransition = deliveryOrder.includes("before-response")
        ? (createObservedSuggestionPresentationTransition(requested) ??
          undefined)
        : undefined;
      let expectedVisible = after;
      const renderEditor = (
        readback: boolean,
        settled = coldReload,
        current = readback ? canonicalAfter : before,
      ) =>
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProviderWithoutChildren,
            { delayDuration: 0 },
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(VisualEditor, {
                content: current,
                contentRevision:
                  current === before
                    ? "body:1:before"
                    : current === after
                      ? "body:2:accepted"
                      : "body:3:peer",
                collabContentRevision:
                  current === before
                    ? "body:1:before"
                    : current === after
                      ? "body:2:accepted"
                      : "body:3:peer",
                onChange: () => {},
                ydoc,
                collabSynced: true,
                editable: false,
                suggestions: replaceAcceptedSuggestionPresentations(
                  suggestionPresentations(
                    unrelated,
                    current,
                    transitions.get(
                      suggestionPresentationTransitionKey(unrelated),
                    ),
                    observedTransition,
                  ),
                  settled
                    ? null
                    : requestedSpans.map((span) => ({
                        ...span,
                        presentation: "settling" as const,
                        settlementReadbackContent: readback
                          ? canonicalAfter
                          : null,
                      })),
                ),
                acceptedDecisionReadback:
                  readback && !settled && !groupRequest
                    ? { id: accepted.id, content: canonicalAfter }
                    : null,
                onAcceptedDecisionRendered: onRendered,
                proposalDecisionReadback:
                  readback && !settled && groupRequest
                    ? {
                        generation: 1,
                        content: canonicalAfter,
                        beforeContent: before,
                      }
                    : null,
                onProposalDecisionRendered: onRendered,
              }),
            ),
          ),
        );
      const assertPresentation = () => {
        const body = container.querySelector<HTMLElement>(".ProseMirror")!;
        expect(
          [
            ...body.querySelectorAll(
              '[data-suggestion-id="pending-insects"][data-suggestion-widget="true"]',
            ),
          ].map((node) => node.textContent),
        ).toEqual(pendingWidgets);
        expect(
          body.querySelectorAll('[data-suggestion-id^="accepted-lanterns"]'),
        ).toHaveLength(0);
        const rendered = body.cloneNode(true) as HTMLElement;
        rendered
          .querySelectorAll(
            '.suggestion-settling-original, [data-suggestion-id="pending-insects"][data-suggestion-widget="true"]',
          )
          .forEach((node) => node.remove());
        expect(rendered.textContent).toBe(expectedVisible);
      };
      try {
        await act(async () => root.render(renderEditor(false)));
        assertPresentation();
        mounted = (
          container.querySelector(".ProseMirror") as HTMLElement & {
            editor: Editor;
          }
        ).editor;
        mounted.on("transaction", assertPresentation);
        if (coldReload) {
          expect(transitions.size).toBe(1);
          expect(docToNfm(mounted.getJSON() as any)).toBe(after);
          await act(async () => root.render(renderEditor(true)));
          assertPresentation();
          expect(onRendered).not.toHaveBeenCalled();
          return;
        }
        if (priorSuffix) {
          transitions = retainCommittedSuggestionPresentationTransitions(
            transitions,
            [unrelated],
            [
              {
                ...accepted,
                id: "accepted-tail",
                status: "accepted",
                operations: [
                  markdownSuggestionOperation(
                    before,
                    `${before}${priorSuffix}`,
                  )!,
                ],
              },
            ],
          );
          await act(async () => root.render(renderEditor(false)));
          peer.view.dispatch(
            peer.state.tr.insertText(
              priorSuffix,
              peer.state.doc.content.size - 1,
            ),
          );
          expectedVisible = canonicalAfter;
          await act(async () =>
            Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(peerDoc)),
          );
          assertPresentation();
        }
        if (!deliveryOrder.includes("before-response"))
          transitions = retainCommittedSuggestionPresentationTransitions(
            transitions,
            [unrelated],
            [{ ...accepted, status: "accepted" }],
          );
        expect(transitions.size).toBe(
          deliveryOrder.includes("before-response") ? 0 : 1,
        );
        await act(async () => root.render(renderEditor(false)));
        assertPresentation();
        // Deliver both accepted spans in one peer transaction, preserving Yjs identity.
        let transaction = peer.state.tr;
        for (const operation of markdownSuggestionOperations(
          before,
          after,
        ).reverse()) {
          transaction = transaction.insertText(
            operation.after.changedText,
            operation.anchor.from + 1,
            operation.anchor.to + 1,
          );
        }
        peer.view.dispatch(transaction);
        const deliverCollaboration = () =>
          Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(peerDoc));
        if (deliveryOrder === "readback-first") {
          await act(async () => root.render(renderEditor(true)));
          assertPresentation();
          expect(docToNfm(mounted.getJSON() as any)).toBe(before);
          expect(onRendered).not.toHaveBeenCalled();
          await act(async () => deliverCollaboration());
        } else {
          await act(async () => deliverCollaboration());
          assertPresentation();
          expect(onRendered).not.toHaveBeenCalled();
          if (deliveryOrder.endsWith("failure")) {
            mounted.off("transaction", assertPresentation);
            observedTransition = undefined;
            await act(async () => root.render(renderEditor(false, true)));
            expect(transitions.size).toBe(0);
            expect(
              [
                ...container.querySelectorAll(
                  '[data-suggestion-id="pending-insects"][data-suggestion-widget="true"]',
                ),
              ].map((node) => node.textContent),
            ).toEqual(
              suggestionPresentations(unrelated, after).map(
                (span) => span.afterText,
              ),
            );
            expect(docToNfm(mounted.getJSON() as any)).toBe(after);
            return;
          }
          if (deliveryOrder.includes("before-response")) {
            transitions = retainCommittedSuggestionPresentationTransitions(
              transitions,
              [unrelated],
              requested.map((member) => ({ ...member, status: "accepted" })),
            );
            observedTransition = undefined;
          }
          await act(async () => root.render(renderEditor(true)));
        }
        assertPresentation();
        expect(docToNfm(mounted.getJSON() as any)).toBe(canonicalAfter);
        expect(docToNfm(peer.getJSON() as any)).toBe(canonicalAfter);
        expect(onRendered).toHaveBeenCalledWith(groupRequest ? 1 : accepted.id);
        await act(async () => root.render(renderEditor(true, true)));
        assertPresentation();
        expect(
          container.querySelectorAll(".suggestion-settling-text"),
        ).toHaveLength(0);
        expectedVisible = `${canonicalAfter} Peer.`;
        peer.view.dispatch(
          peer.state.tr.insertText(" Peer.", peer.state.doc.content.size - 1),
        );
        await act(async () => deliverCollaboration());
        assertPresentation();
        await act(async () =>
          root.render(renderEditor(true, true, expectedVisible)),
        );
        assertPresentation();
        mounted.off("transaction", assertPresentation);
        peer.view.dispatch(
          peer.state.tr.insertText(
            overlappingText,
            after.indexOf(pendingText) + 1,
            after.indexOf(pendingText) + pendingText.length + 1,
          ),
        );
        await act(async () => deliverCollaboration());
        expect(docToNfm(mounted.getJSON() as any)).toBe(
          `${after.replace(pendingText, overlappingText)}${priorSuffix} Peer.`,
        );
        expect(
          [
            ...container.querySelectorAll(
              '[data-suggestion-id="pending-insects"][data-suggestion-widget="true"]',
            ),
          ].map((node) => node.textContent),
        ).toEqual(
          proposedMarkdown
            ? suggestionPresentations(unrelated, before)
                .filter(
                  (span) =>
                    span.beforePresentation!.to <= before.indexOf(pendingText),
                )
                .map((span) => span.afterText)
            : [],
        );
      } finally {
        mounted?.off("transaction", assertPresentation);
        await act(async () => root.unmount());
        peer.destroy();
        peerDoc.destroy();
        ydoc.destroy();
        queryClient.clear();
        container.remove();
      }
    },
  );
  it.each([
    { name: "overlapping edit", mounted: "Old wasps soft." },
    {
      name: "ambiguous moved target",
      mounted: "New insects bold. New insects bold.",
    },
  ])("drops a pending canonical span after an unsafe $name", ({ mounted }) => {
    const before = "Old insects soft.";
    const [presentation] = suggestionPresentations(
      {
        id: "unsafe-pending",
        status: "pending",
        operations: [
          markdownSuggestionOperation(before, "Old crickets soft.")!,
        ],
      },
      before,
    );
    expect(presentation).toBeDefined();
    const editor = createSuggestionEditor(before);
    try {
      setSuggestionHighlights(editor.view, {
        specs: [suggestionHighlightSpec(editor.state.doc, presentation!)!],
      });
      expect(
        editor.view.dom.querySelector('[data-suggestion-id="unsafe-pending"]'),
      ).not.toBeNull();
      editor.commands.setContent(nfmToDoc(mounted));
      expect(
        suggestionHighlightSpec(editor.state.doc, presentation!),
      ).toBeNull();
      setSuggestionHighlights(editor.view, { specs: [] });
      expect(
        editor.view.dom.querySelector('[data-suggestion-id="unsafe-pending"]'),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it("preserves pending formatting and draft isolation across canonical revision skew", () => {
    const before = "Old lanterns. Nearby **insects** glow.";
    const after = before.replace("insects", "crickets");
    const [presentation] = suggestionPresentations(
      {
        id: "marked-pending",
        status: "pending",
        operations: [markdownSuggestionOperation(before, after)!],
      },
      before,
    );
    const editor = createSuggestionEditor(before.replace("Old", "Bright"));
    const draftEditor = createSuggestionEditor(after);
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, presentation!);
      expect(spec).not.toBeNull();
      setSuggestionHighlights(editor.view, { specs: [spec!] });
      expect(
        editor.view.dom.querySelector(".suggestion-insert strong")?.textContent,
      ).toBe(presentation!.afterText);
      const [draftAnchor] = draftSuggestionAnchors(
        [markdownSuggestionOperation(before, after)!],
        after,
      );
      const draftSpec = suggestionHighlightSpec(draftEditor.state.doc, {
        ...presentation!,
        anchor: draftAnchor!,
        presentation: "draft",
      });
      expect(draftSpec).toMatchObject({ kind: "mark", editableText: true });
      expect(docToNfm(editor.getJSON() as any)).toBe(
        before.replace("Old", "Bright"),
      );
      expect(docToNfm(draftEditor.getJSON() as any)).toBe(after);
    } finally {
      editor.destroy();
      draftEditor.destroy();
    }
  });
  it.each([
    {
      label: "a code line's break gets a highlight, with no uneditable marker",
      before: "```js\none\ntwo\n```",
      after: "```js\none\n\ntwo\n```",
      expected: { kind: "mark", editableText: true, lineBreak: true },
    },
    {
      label: "typed text on a new code line is highlighted as text",
      before: "```js\none\ntwo\n```",
      after: "```js\none\nadded\ntwo\n```",
      expected: { kind: "mark", editableText: true, lineBreak: false },
    },
    {
      label: "a paragraph split keeps its marker",
      before: "Onetwo",
      after: "One\ntwo",
      expected: { kind: "insert" },
    },
  ])("draws a draft: $label", ({ before, after, expected }) => {
    const operation = markdownSuggestionOperation(before, after);
    if (!operation) throw new Error("expected a suggestion operation");
    const presentation = suggestionPresentations(
      { id: "new-line", status: "pending", operations: [operation] },
      before,
    ).find(Boolean);
    const anchor = draftSuggestionAnchors([operation], after).find(Boolean);
    if (!presentation || !anchor) throw new Error("expected a drawn draft");
    const editor = createSuggestionEditor(after);
    try {
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          ...presentation,
          anchor,
          presentation: "draft",
        }),
      ).toMatchObject(expected);
    } finally {
      editor.destroy();
    }
  });
  it("keeps a committed group's combined text visible until canonical readback", () => {
    const before = "Before and After";
    const readback = " AddedBefore and Extra After";
    const members = [
      {
        id: "first",
        status: "accepted" as const,
        operations: [
          markdownSuggestionOperation(before, " AddedBefore and After")!,
        ],
      },
      {
        id: "second",
        status: "accepted" as const,
        operations: [
          markdownSuggestionOperation(before, "Before and Extra After")!,
        ],
      },
    ];
    const unrelated = {
      id: "unrelated",
      status: "pending" as const,
      operations: [markdownSuggestionOperation(before, `${before}!`)!],
    };
    const ordinary = [...members, unrelated].flatMap((member) =>
      suggestionPresentations({ ...member, status: "pending" }, before),
    );
    const presentations = replaceAcceptedProposalPresentations(
      ordinary,
      members as never,
      before,
      readback,
    );
    const editor = createSuggestionEditor(before);
    try {
      const apply = (visible = presentations) => {
        const specs = visible.map((presentation) =>
          suggestionHighlightSpec(editor.state.doc, presentation),
        );
        setSuggestionHighlights(editor.view, {
          specs: specs.filter((spec) => spec !== null),
        });
        return specs;
      };
      expect(apply().every((spec) => spec !== null)).toBe(true);

      expect(editor.view.dom.textContent).toBe(`${readback}!`);
      expect(
        editor.view.dom.querySelectorAll(".suggestion-settling-text"),
      ).toHaveLength(2);
      expect(
        editor.view.dom.querySelectorAll(
          '[data-suggestion-id="first"], [data-suggestion-id="second"]',
        ),
      ).toHaveLength(0);
      expect(
        editor.view.dom.querySelectorAll('[data-suggestion-id="unrelated"]'),
      ).toHaveLength(1);
      expect(docToNfm(editor.getJSON() as any)).toBe(before);

      loadAcceptedContent(editor, readback);
      apply(
        presentations.filter((presentation) => presentation.id !== "unrelated"),
      );
      expect(
        editor.view.dom.querySelectorAll(".suggestion-settling-text"),
      ).toHaveLength(0);
      expect(editor.view.dom.textContent).toBe(readback);
      expect(docToNfm(editor.getJSON() as any)).toBe(readback);
    } finally {
      editor.destroy();
    }
  });
  it("reports an outdated accept readback without re-checking on every parent render", async () => {
    // DocumentEditor builds the readback inline, and each report renders it
    // again even when the divergence it keeps is unchanged.
    const before = "Before";
    const readback = " AddedBefore";
    const suggestion: VisualEditorSuggestion = {
      id: "accept-outdated",
      kind: "insert_text",
      beforeText: "",
      afterText: " Added",
      beforePresentation: { source: before, from: 0, to: 0 },
      afterPresentation: { source: readback, from: 0, to: 6 },
      anchor: { from: 0, prefix: "", suffix: before },
      presentation: "settling",
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const queryClient = new QueryClient();
    const reported: string[] = [];
    let divergence: string | null = null;
    function Parent() {
      const [actual, setActual] = useState<string | null>(null);
      const [, setRenders] = useState(0);
      divergence = actual;
      const onOutdated = useCallback((id: string, content: string) => {
        reported.push(id);
        setActual((previous) => (previous === content ? previous : content));
        setRenders((count) => count + 1);
      }, []);
      return createElement(VisualEditor, {
        content: `${before} peer`,
        onChange: () => {},
        suggestions: suggestionList,
        acceptedDecisionReadback: { id: suggestion.id, content: readback },
        onAcceptedDecisionReadbackOutdated: onOutdated,
      });
    }
    const suggestionList = [suggestion];
    try {
      await act(async () =>
        root.render(
          createElement(
            MemoryRouter,
            null,
            createElement(
              TooltipProviderWithoutChildren,
              { delayDuration: 0 },
              createElement(
                QueryClientProvider,
                { client: queryClient },
                createElement(Parent),
              ),
            ),
          ),
        ),
      );
      expect(divergence).toBe(`${before} peer`);
      expect(reported).toEqual([suggestion.id]);
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      container.remove();
    }
  });
  it("keeps an accepted insertion visible while the mounted editor is still behind", () => {
    const before = "Before";
    const after = " AddedBefore";
    const suggestion: VisualEditorSuggestion = {
      id: "accept-settlement",
      kind: "insert_text",
      beforeText: "",
      afterText: " Added",
      beforePresentation: { source: before, from: 0, to: 0 },
      afterPresentation: { source: after, from: 0, to: 6 },
      anchor: { from: 0, prefix: "", suffix: before },
      presentation: "settling",
    };
    const editor = createSuggestionEditor(before);
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, suggestion);
      expect(spec).toMatchObject({ kind: "insert", settling: true });
      setSuggestionHighlights(editor.view, { specs: [spec!] });
      expect(editor.view.dom.textContent).toBe(after);
      expect(
        editor.view.dom
          .querySelector(".suggestion-settling-text")
          ?.getAttribute("role"),
      ).toBeNull();
      expect(docToNfm(editor.getJSON() as any)).toBe(before);
      expect(acceptedSuggestionRendered(before, after, suggestion)).toBe(false);
      expect(acceptedSuggestionRendered(after, before, suggestion)).toBe(false);
      expect(acceptedSuggestionRendered(after, after, suggestion)).toBe(true);
      expect(
        acceptedSuggestionRendered(
          `Intro ${after}`,
          `Intro ${after}`,
          suggestion,
        ),
      ).toBe(true);
      expect(
        acceptedSuggestionRendered(before, `Other ${after}`, suggestion),
      ).toBe(false);
      expect(
        acceptedSuggestionRendered(`${after} peer`, after, suggestion),
      ).toBe(false);
      expect(
        acceptedSuggestionReadbackOutdated(`${after} peer`, after, suggestion),
      ).toBe(true);
      expect(
        acceptedSuggestionReadbackOutdated(before, after, suggestion),
      ).toBe(false);
      expect(canProjectAcceptedSuggestion(suggestion)).toBe(true);
      expect(
        canProjectAcceptedSuggestion({
          ...suggestion,
          kind: "add_text_block",
          afterText: "\nAdded block",
        }),
      ).toBe(false);
      expect(
        canProjectAcceptedSuggestion({
          ...suggestion,
          kind: "delete_text",
          beforeText: "Before\n",
        }),
      ).toBe(false);
      loadAcceptedContent(editor, after);
      expect(
        editor.view.dom.querySelector(".suggestion-settling-text"),
      ).toBeNull();
      expect(editor.view.dom.textContent).toBe(after);
    } finally {
      editor.destroy();
    }
  });
  it.each([
    { kind: "delete_text" as const, beforeText: "Old", afterText: "" },
    { kind: "replace_text" as const, beforeText: "Old", afterText: "New" },
  ])(
    "projects an inline $kind without changing the Yjs document",
    ({ kind, beforeText, afterText }) => {
      const before = "Old tail";
      const after = `${afterText} tail`;
      const suggestion: VisualEditorSuggestion = {
        id: kind,
        kind,
        beforeText,
        afterText,
        beforePresentation: { source: before, from: 0, to: 3 },
        afterPresentation: { source: after, from: 0, to: afterText.length },
        anchor: { from: 0, prefix: "", suffix: " tail" },
        presentation: "settling",
      };
      const editor = createSuggestionEditor(before);
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, suggestion);
        expect(spec).toMatchObject({ settling: true });
        setSuggestionHighlights(editor.view, { specs: [spec!] });
        expect(
          editor.view.dom.querySelector(".suggestion-settling-original")
            ?.textContent,
        ).toBe("Old");
        expect(
          editor.view.dom.querySelector(".suggestion-settling-text")
            ?.textContent ?? "",
        ).toBe(afterText);
        expect(docToNfm(editor.getJSON() as any)).toBe(before);
        expect(acceptedSuggestionRendered(before, after, suggestion)).toBe(
          false,
        );
        expect(acceptedSuggestionRendered(after, after, suggestion)).toBe(true);
      } finally {
        editor.destroy();
      }
    },
  );
  it.each([
    "**Echo**",
    "*Echo*",
    "~~Echo~~",
    "`Echo`",
    '<span underline="true">Echo</span>',
    "[Echo](https://example.test)",
  ])(
    "anchors a saved and draft formatting change %s to only its text",
    (formatted) => {
      const before = "Echo sample.\nOther paragraph.";
      const after = formatted + before.slice(4);
      for (const presentation of ["draft", "canonical"] as const) {
        const editor = createSuggestionEditor(
          presentation === "draft" ? after : before,
        );
        try {
          const spec = suggestionHighlightSpec(editor.state.doc, {
            id: "format",
            kind: "set_inline_mark",
            beforeText: "Echo",
            afterText: formatted,
            anchor: { from: 0, prefix: "", suffix: before.slice(4) },
            presentation,
          });
          expect(spec).toMatchObject({ kind: "mark", from: 1, to: 5 });
          setSuggestionHighlights(editor.view, { specs: [spec!] });
          expect(
            editor.view.dom.querySelector('[data-suggestion-id="format"]')
              ?.textContent,
          ).toBe("Echo");
          expect(docToNfm(editor.state.doc.toJSON())).toBe(
            presentation === "draft" ? after : before,
          );
        } finally {
          editor.destroy();
        }
      }
    },
  );
  it("keeps an accepted link's settled label free of the review URL suffix", () => {
    const before = "Echo sample.";
    const after = "[Echo](https://example.test) sample.";
    const editor = createSuggestionEditor(before);
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "settling-link",
        kind: "set_inline_mark",
        beforeText: "Echo",
        afterText: "[Echo](https://example.test)",
        beforePresentation: { source: before, from: 0, to: 4 },
        afterPresentation: { source: after, from: 0, to: 28 },
        anchor: { from: 0, prefix: "", suffix: " sample." },
        presentation: "settling",
      });
      expect(spec).toMatchObject({ settling: true });
      setSuggestionHighlights(editor.view, { specs: [spec!] });
      expect(
        editor.view.dom.querySelector(".suggestion-settling-text")?.textContent,
      ).toBe("Echo");
    } finally {
      editor.destroy();
    }
  });
  it.each([
    ["keeps", "[Echo](https://example.test)", "Echo now"],
    ["adds", "[Echo](https://new.test)", "Echo (https://new.test) now"],
  ])(
    "spells out a link's destination only when a rewrite %s it",
    (_label, link, inserted) => {
      const before = "Say [Echo](https://example.test) here.";
      const beforeText = "Say [Echo](https://example.test) here";
      const afterText = `${link} now`;
      const after = `${afterText}.`;
      const editor = createSuggestionEditor(before);
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: "rewrite",
          kind: "replace_text",
          beforeText,
          afterText,
          beforePresentation: {
            source: before,
            from: 0,
            to: beforeText.length,
          },
          afterPresentation: { source: after, from: 0, to: afterText.length },
          anchor: { from: 0, prefix: "", suffix: "." },
          presentation: "canonical",
        });
        if (!spec) throw new Error("The rewrite has no highlight");
        setSuggestionHighlights(editor.view, { specs: [spec] });
        expect(
          editor.view.dom.querySelector(".suggestion-proposed-text")
            ?.textContent,
        ).toBe(inserted);
      } finally {
        editor.destroy();
      }
    },
  );
  it("leaves stale split context unavailable rather than preferring a partially matching target", () => {
    const editor = createSuggestionEditor("BBBB target x\nC target y");
    try {
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "stale",
          kind: "delete_text",
          beforeText: "target",
          afterText: "",
          anchor: { from: 5, prefix: "BBBB ", suffix: " y" },
          presentation: "canonical",
        }),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it.each(["draft", "canonical"] as const)(
    "uses current-source coordinates for a repeated mixed %s hard-break range",
    (presentation) => {
      const content = "x<br>".repeat(20);
      const editor = createSuggestionEditor(content);
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: "periodic",
          kind: presentation === "draft" ? "insert_text" : "delete_text",
          beforeText: presentation === "draft" ? "" : "x<br>",
          afterText: presentation === "draft" ? "x<br>" : "",
          anchor: {
            from: 25,
            prefix: content.slice(0, 25),
            suffix: content.slice(30, 62),
          },
          presentation,
        });
        expect(spec).toMatchObject({ from: 11, to: 13 });
      } finally {
        editor.destroy();
      }
    },
  );
  it("maps composed draft offsets from the current source rather than its baseline", () => {
    const content = "Earlier addition. " + "x<br>".repeat(20);
    const from = "Earlier addition. ".length + 25;
    const editor = createSuggestionEditor(content);
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "composed",
        kind: "insert_text",
        beforeText: "",
        afterText: "x<br>",
        anchor: {
          from,
          prefix: content.slice(Math.max(0, from - 32), from),
          suffix: content.slice(from + 5, from + 37),
        },
        presentation: "draft",
      });
      expect(spec).toMatchObject({ from: 29, to: 31 });
      const stale = suggestionHighlightSpec(editor.state.doc, {
        id: "ambiguous",
        kind: "insert_text",
        beforeText: "",
        afterText: "x<br>",
        anchor: { from: 25, prefix: "", suffix: "" },
        presentation: "draft",
      });
      expect(stale).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it("does not use raw offsets when formatting changes the current source mapping", () => {
    const editor = createSuggestionEditor("**prefix** " + "x<br>".repeat(20));
    try {
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "ambiguous-format",
          kind: "insert_text",
          beforeText: "",
          afterText: "x<br>",
          anchor: { from: 35, prefix: "", suffix: "" },
          presentation: "draft",
        }),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it.each(["<br>", "\n"])(
    "gives a draft %j addition a visible anchored marker without changing content",
    (breakText) => {
      const content = `Ec${breakText}ho`;
      const editor = createSuggestionEditor(content);
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: "break",
          kind: "insert_text",
          beforeText: "",
          afterText: breakText,
          anchor: { from: 2, prefix: "Ec", suffix: "ho" },
          presentation: "draft",
        });
        expect(spec).toMatchObject({ kind: "insert", from: 3 });
        setSuggestionHighlights(editor.view, { specs: [spec!] });
        expect(
          editor.view.dom.querySelector('[data-suggestion-id="break"]')
            ?.textContent,
        ).toBe("↵");
        expect(docToNfm(editor.state.doc.toJSON())).toBe(content);
      } finally {
        editor.destroy();
      }
    },
  );
  it.each(["draft", "canonical"] as const)(
    "renders a %s hard-break deletion without losing the structural anchor",
    (presentation) => {
      const content = presentation === "draft" ? "Echo" : "Ec<br>ho";
      const editor = createSuggestionEditor(content);
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: "break",
          kind: "delete_text",
          beforeText: "<br>",
          afterText: "",
          anchor: { from: 2, prefix: "Ec", suffix: "ho" },
          presentation,
        });
        expect(spec).toMatchObject({ from: 3 });
        setSuggestionHighlights(editor.view, { specs: [spec!] });
        expect(
          editor.view.dom.querySelector(".suggestion-delete-widget")
            ?.textContent,
        ).toBe("↵");
        expect(docToNfm(editor.state.doc.toJSON())).toBe(content);
      } finally {
        editor.destroy();
      }
    },
  );
  it("anchors mixed text and hard breaks to the intended repeated occurrence", () => {
    const editor = createSuggestionEditor("Ec<br>ho and Ec<br>ho");
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "mixed",
        kind: "insert_text",
        beforeText: "",
        afterText: "Ec<br>ho",
        anchor: { from: 13, prefix: "Ec<br>ho and ", suffix: "" },
        presentation: "draft",
      });
      expect(spec).toMatchObject({ from: 11, to: 16, kind: "mark" });
      const missing = suggestionHighlightSpec(editor.state.doc, {
        id: "missing",
        kind: "insert_text",
        beforeText: "",
        afterText: "<br>",
        anchor: { from: 2, prefix: "Wrong", suffix: "context" },
        presentation: "draft",
      });
      expect(missing).toBeNull();
    } finally {
      editor.destroy();
    }
  });
  it("anchors a generated hard break beside an independent paragraph merge", () => {
    const base =
      "Alpha \nbeta gamma.\nRepeat repeat repeat.\nBold italic underline strike code link.";
    const draft =
      "Alpha beta gamma.\nRepeat <br>repeat repeat.\nBold italic underline strike code link.";
    const operations = markdownSuggestionOperations(base, draft);
    expect(operations).toHaveLength(2);
    expect(operations[1]!.after.changedText).toBe("<br>");
    for (const presentation of ["draft", "canonical"] as const) {
      const source = presentation === "draft" ? draft : base;
      const editor = createSuggestionEditor(source);
      try {
        const anchors =
          presentation === "draft"
            ? draftSuggestionAnchors(operations, draft)
            : operations.map((operation) => operation.anchor);
        const specs = operations.map((operation, index) =>
          suggestionHighlightSpec(editor.state.doc, {
            id: `structural-${index}`,
            kind: operation.kind,
            beforeText: operation.before.changedText,
            afterText: operation.after.changedText,
            anchor: anchors[index]!,
            presentation,
          }),
        );
        expect(specs.every(Boolean)).toBe(true);
        setSuggestionHighlights(editor.view, {
          specs: specs.filter((spec) => spec !== null),
        });
        expect(
          editor.view.dom.querySelector('[data-suggestion-id="structural-1"]')
            ?.textContent,
        ).toBe("↵");
        expect(docToNfm(editor.state.doc.toJSON())).toBe(source);
      } finally {
        editor.destroy();
      }
    }
  });
  it("keeps a deletion visible after an earlier draft insertion changes its context", () => {
    const base =
      "Alpha Beta Gamma.\nThe team will publish on Friday.\nThird paragraph stays unchanged.";
    const inserted = base.replace("Gamma.", "Gamma. Added words.");
    const draft = inserted.replace("Alpha", "");
    const editor = createSuggestionEditor(inserted);
    try {
      editor.commands.setTextSelection({ from: 1, to: 6 });
      editor.commands.deleteSelection();
      const operations = markdownSuggestionOperations(base, draft);
      const anchors = draftSuggestionAnchors(operations, draft);
      const specs = operations.map((operation, index) =>
        suggestionHighlightSpec(editor.state.doc, {
          id: `draft-${operation.ordinal}`,
          kind: operation.kind,
          beforeText: operation.before.changedText,
          afterText: operation.after.changedText,
          anchor: anchors[index]!,
          presentation: "draft",
        }),
      );
      expect(specs.every(Boolean)).toBe(true);
      setSuggestionHighlights(editor.view, {
        specs: specs.filter((spec) => spec !== null),
      });
      expect(
        editor.view.dom.querySelector(".suggestion-delete-widget")?.textContent,
      ).toBe("Alpha");
      expect(
        editor.view.dom.querySelector(".suggestion-change")?.textContent,
      ).toBe(" Added words.");
      expect(editor.state.doc.firstChild?.textContent).toBe(
        " Beta Gamma. Added words.",
      );
      expect(editor.state.selection.from).toBe(1);
    } finally {
      editor.destroy();
    }
  });
  it("shows both sides of a draft replacement without changing draft text", () => {
    const editor = createSuggestionEditor("The team will publish on Monday.");
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "replacement",
        kind: "replace_text",
        beforeText: "Fri",
        afterText: "Mon",
        anchor: {
          from: 25,
          prefix: "The team will publish on ",
          suffix: "day.",
        },
        presentation: "draft",
      });
      expect(spec).not.toBeNull();
      setSuggestionHighlights(editor.view, { specs: [spec!] });
      expect(
        editor.view.dom.querySelector(".suggestion-delete-widget")?.textContent,
      ).toBe("Fri");
      expect(
        editor.view.dom.querySelector(".suggestion-change")?.textContent,
      ).toBe("Mon");
      expect(
        editor.view.dom
          .querySelector(".suggestion-change")
          ?.hasAttribute("tabindex"),
      ).toBe(false);
      expect(
        editor.view.dom
          .querySelector(".suggestion-change")
          ?.hasAttribute("role"),
      ).toBe(false);
      expect(editor.state.doc.textContent).toBe(
        "The team will publish on Monday.",
      );
    } finally {
      editor.destroy();
    }
  });

  it("keeps an existing multi-hunk draft precise after an earlier draft insertion", () => {
    const before =
      "Old red lanterns shine through the western pines. Nearby insects glow softly.";
    const after =
      "Bright red lanterns shine through the eastern pines. Nearby insects glow softly.";
    const prefix = "Earlier draft. ";
    const currentMarkdown = `${prefix}${after}`;
    const operation = markdownSuggestionOperation(before, after)!;
    const mappedFrom = currentMarkdown.indexOf(operation.after.changedText);
    const visualSuggestions = preciseDraftSuggestionPresentations(
      {
        id: "editing",
        operations: [operation],
        anchor: {
          from: mappedFrom,
          to: mappedFrom + operation.after.changedText.length,
          prefix: currentMarkdown.slice(
            Math.max(0, mappedFrom - 32),
            mappedFrom,
          ),
          suffix: currentMarkdown.slice(
            mappedFrom + operation.after.changedText.length,
            mappedFrom + operation.after.changedText.length + 32,
          ),
        },
      } as never,
      currentMarkdown,
    );
    const unrelated = suggestionPresentations(
      {
        id: "unrelated",
        status: "pending",
        operations: [
          markdownSuggestionOperation(
            currentMarkdown,
            currentMarkdown.replace("lanterns", "beacon"),
          )!,
        ],
      },
      currentMarkdown,
    );
    const editor = createSuggestionEditor(currentMarkdown);

    try {
      expect(
        visualSuggestions?.map((suggestion) => suggestion.afterText),
      ).toEqual(["Bright", "eastern"]);
      const specs = [...visualSuggestions!, ...unrelated].map((suggestion) =>
        suggestionHighlightSpec(editor.state.doc, suggestion),
      );
      expect(specs.every((spec) => spec !== null)).toBe(true);
      setSuggestionHighlights(editor.view, {
        specs: specs.filter((spec) => spec !== null),
      });

      expect(
        Array.from(
          editor.view.dom.querySelectorAll(
            '[data-suggestion-id="editing"].suggestion-change',
          ),
        ).map((node) => node.textContent),
      ).toEqual(["Bright", "eastern"]);
      expect(
        editor.view.dom.querySelector(
          '[data-suggestion-id="unrelated"][data-suggestion-widget="true"]',
        )?.textContent,
      ).toBe("beacon");
      expect(
        Array.from(
          editor.view.dom.querySelectorAll(
            '[data-suggestion-id="editing"].suggestion-delete-widget',
          ),
        ).map((node) => node.textContent),
      ).toEqual(["Old", "western"]);
      expect(docToNfm(editor.getJSON() as any)).toBe(currentMarkdown);
    } finally {
      editor.destroy();
    }
  });

  it.each([
    {
      before: "The old word and old ending.",
      after: "The new word and new ending.",
      changed: ["new", "new"],
      rendered: ["new", "new"],
    },
    {
      before: "The Echo word and Old ending.",
      after: "The **Echo** word and Bright ending.",
      changed: ["**Echo**", "Bright"],
      rendered: ["Echo", "Bright"],
    },
  ])(
    "renders precise draft spans in the full session draft: $after",
    ({ before, after, changed, rendered }) => {
      const earlier = markdownSuggestionOperation(
        before,
        before.replace("The ", "TheX "),
      )!;
      const operation = markdownSuggestionOperation(before, after)!;
      const currentMarkdown = after.replace("The ", "TheX ");
      const anchors = draftSuggestionAnchors(
        [earlier, operation],
        currentMarkdown,
      );
      const presentations = preciseDraftSuggestionPresentations(
        {
          id: "editing",
          operations: [operation],
          anchor: anchors[1]!,
        },
        currentMarkdown,
      );
      const earlierPresentation = {
        id: "earlier",
        kind: earlier.kind,
        beforeText: earlier.before.changedText,
        afterText: earlier.after.changedText,
        anchor: anchors[0]!,
        presentation: "draft" as const,
      };
      const editor = createSuggestionEditor(currentMarkdown);
      try {
        expect(
          presentations?.map((presentation) => presentation.afterText),
        ).toEqual(changed);
        const specs = [...presentations!, earlierPresentation].map(
          (presentation) =>
            suggestionHighlightSpec(editor.state.doc, presentation),
        );
        expect(specs.every((spec) => spec !== null)).toBe(true);
        setSuggestionHighlights(editor.view, {
          specs: specs.filter((spec) => spec !== null),
        });
        expect(
          Array.from(
            editor.view.dom.querySelectorAll(
              '[data-suggestion-id="editing"].suggestion-change',
            ),
          ).map((node) => node.textContent),
        ).toEqual(rendered);
        expect(
          editor.view.dom.querySelector(
            '[data-suggestion-id="earlier"].suggestion-change',
          )?.textContent,
        ).toBe("X");
        expect(docToNfm(editor.getJSON() as any)).toBe(currentMarkdown);
        if (after.includes("**Echo**"))
          expect(editor.view.dom.querySelector("strong")?.textContent).toBe(
            "Echo",
          );
      } finally {
        editor.destroy();
      }
    },
  );

  it.each(["draft", "canonical"] as const)(
    "anchors mixed replacement and insertion operations beside existing marks in %s presentation",
    (presentation) => {
      const canonical = [
        "**Bold** sample.",
        "*Italic* sample.",
        "~~Strike~~ sample.",
        "`Code` sample.",
        '<span underline="true">Underline</span> sample.',
        "[Link](https://example.test) sample.",
      ].join("\n");
      const draft = canonical
        .replace("**Bold**", "*Changed*")
        .replace("*Italic* sample.", "*Italic* sample. Extra.");
      const session = createSuggestionDraftSession({
        id: "mixed-marks",
        baseContent: canonical,
        baseRevision: "revision-one",
        startedAt: "now",
      });
      recordSuggestionReplacementIntent(session, {
        beforeText: "Bold",
        startOffset: canonical.indexOf("Bold"),
      });
      const operations = suggestionDraftOperations(session, draft);
      expect(operations.map((operation) => operation.kind)).toEqual([
        "replace_text",
        "insert_text",
      ]);

      const editor = createSuggestionEditor(
        presentation === "draft" ? draft : canonical,
      );
      const anchors =
        presentation === "draft"
          ? draftSuggestionAnchors(operations, draft)
          : operations.map((operation) => operation.anchor);
      try {
        const specs = operations.map((operation, index) =>
          suggestionHighlightSpec(editor.state.doc, {
            id: `mixed-${index}`,
            kind: operation.kind,
            beforeText: operation.before.changedText,
            afterText: operation.after.changedText,
            anchor: anchors[index]!,
            presentation,
          }),
        );
        expect(specs.every(Boolean)).toBe(true);
        if (presentation === "canonical") {
          const italicParagraphEnd =
            editor.state.doc.child(0).nodeSize +
            1 +
            editor.state.doc.child(1).content.size;
          expect(specs[1]).toMatchObject({
            kind: "insert",
            from: italicParagraphEnd,
          });
        }
      } finally {
        editor.destroy();
      }
    },
  );

  it("preserves zero-width source boundaries around paragraphs and hard breaks", () => {
    const specAt = (source: string, from: number) => {
      const editor = createSuggestionEditor(source);
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: `boundary-${from}`,
        kind: "insert_text",
        beforeText: "",
        afterText: "added",
        anchor: {
          from,
          prefix: source.slice(Math.max(0, from - 32), from),
          suffix: source.slice(from, from + 32),
        },
        presentation: "canonical",
      });
      return { editor, spec };
    };

    const paragraphSource = "First paragraph.\nSecond paragraph.";
    const beforeParagraph = specAt(
      paragraphSource,
      paragraphSource.indexOf("\n"),
    );
    const afterParagraph = specAt(
      paragraphSource,
      paragraphSource.indexOf("\n") + 1,
    );
    const hardBreakSource = "Ec<br>ho";
    const beforeHardBreak = specAt(
      hardBreakSource,
      hardBreakSource.indexOf("<br>"),
    );
    const afterHardBreak = specAt(
      hardBreakSource,
      hardBreakSource.indexOf("<br>") + "<br>".length,
    );
    try {
      expect(beforeParagraph.spec).toMatchObject({
        kind: "insert",
        from: 1 + beforeParagraph.editor.state.doc.child(0).content.size,
      });
      expect(afterParagraph.spec).toMatchObject({
        kind: "insert",
        from: afterParagraph.editor.state.doc.child(0).nodeSize + 1,
      });
      let hardBreakPosition = -1;
      beforeHardBreak.editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "hardBreak") hardBreakPosition = pos;
      });
      expect(hardBreakPosition).toBeGreaterThan(0);
      expect(beforeHardBreak.spec).toMatchObject({
        kind: "insert",
        from: hardBreakPosition,
      });
      expect(afterHardBreak.spec).toMatchObject({
        kind: "insert",
        from: hardBreakPosition + 1,
      });
    } finally {
      beforeParagraph.editor.destroy();
      afterParagraph.editor.destroy();
      beforeHardBreak.editor.destroy();
      afterHardBreak.editor.destroy();
    }
  });

  it.each([
    {
      name: "marked paragraphs",
      canonical: "**Bold** one.\n*Italic* two.",
    },
    {
      name: "marked hard break",
      canonical: "**Bold** one.<br>*Italic* two.",
    },
  ])(
    "anchors an actual selected replacement across $name in draft and canonical presentation",
    ({ canonical }) => {
      const sourceEditor = createMarkdownEditor(canonical);
      const session = createSuggestionDraftSession({
        id: "cross-structure",
        baseContent: canonical,
        baseRevision: "revision-one",
        startedAt: "now",
      });
      try {
        const from = 1;
        const to = sourceEditor.state.doc.content.size - 1;
        sourceEditor.commands.setTextSelection({ from, to });
        const transaction = sourceEditor.state.tr.insertText("Changed");
        const intent = suggestionReplacementIntentForTransaction(
          transaction,
          sourceEditor.state.selection,
        );
        expect(intent).not.toBeNull();
        expect(
          canonical.slice(
            intent!.startOffset,
            intent!.startOffset + intent!.beforeText.length,
          ),
        ).toBe(intent!.beforeText);
        recordSuggestionReplacementIntent(
          session,
          intent!,
          intent!.beforeMarkdown,
        );
        sourceEditor.view.dispatch(transaction);
        const draft = docToNfm(sourceEditor.state.doc.toJSON());
        const operations = suggestionDraftOperations(session, draft);
        expect(operations).toHaveLength(1);
        expect(operations[0]!.kind).toBe("replace_text");

        for (const presentation of ["draft", "canonical"] as const) {
          const editor = createSuggestionEditor(
            presentation === "draft" ? draft : canonical,
          );
          try {
            const anchor =
              presentation === "draft"
                ? draftSuggestionAnchors(operations, draft)[0]!
                : operations[0]!.anchor;
            expect(
              suggestionHighlightSpec(editor.state.doc, {
                id: `cross-structure-${presentation}`,
                kind: operations[0]!.kind,
                beforeText: operations[0]!.before.changedText,
                afterText: operations[0]!.after.changedText,
                anchor,
                presentation,
              }),
            ).not.toBeNull();
          } finally {
            editor.destroy();
          }
        }
      } finally {
        sourceEditor.destroy();
      }
    },
  );

  it("keeps an exact native replacement across a marked hard break and renders both sides bold", () => {
    const canonical = "**Prefix Upper**<br>**Lower suffix.**";
    const sourceEditor = createMarkdownEditor(canonical);
    const session = createSuggestionDraftSession({
      id: "marked-hardbreak-exact",
      baseContent: canonical,
      baseRevision: "revision-one",
      startedAt: "now",
    });
    try {
      sourceEditor.commands.setTextSelection({ from: 8, to: 19 });
      const transaction = sourceEditor.state.tr.insertText("Across");
      const intent = suggestionReplacementIntentForTransaction(
        transaction,
        sourceEditor.state.selection,
      );
      expect(intent).toMatchObject({
        beforeText: "Upper**<br>**Lower",
        afterText: "Across",
        startOffset: 9,
      });
      recordSuggestionReplacementIntent(
        session,
        intent!,
        intent!.beforeMarkdown,
      );
      sourceEditor.view.dispatch(transaction);
      const draft = docToNfm(sourceEditor.state.doc.toJSON());
      expect(draft).toBe("**Prefix Across suffix.**");
      const [operation] = suggestionDraftOperations(session, draft);
      expect(operation).toMatchObject({
        kind: "replace_text",
        before: { changedText: "Upper**<br>**Lower" },
        after: { changedText: "Across" },
        anchor: { from: 9, to: 27 },
      });

      for (const presentation of ["draft", "canonical"] as const) {
        const editor = createSuggestionEditor(
          presentation === "draft" ? draft : canonical,
        );
        try {
          const anchor =
            presentation === "draft"
              ? draftSuggestionAnchors([operation!], draft)[0]!
              : operation!.anchor;
          const spec = suggestionHighlightSpec(editor.state.doc, {
            id: `marked-hardbreak-${presentation}`,
            kind: operation!.kind,
            beforeText: operation!.before.changedText,
            afterText: operation!.after.changedText,
            beforePresentation: {
              source: operation!.before.markdown,
              from: operation!.anchor.from,
              to: operation!.anchor.to,
            },
            afterPresentation: {
              source: operation!.after.markdown,
              from: operation!.anchor.from,
              to: operation!.anchor.from + operation!.after.changedText.length,
            },
            anchor,
            presentation,
          });
          expect(spec).toMatchObject(
            presentation === "draft"
              ? { from: 8, to: 14, kind: "mark" }
              : { from: 8, to: 19, kind: "replace" },
          );
          setSuggestionHighlights(editor.view, { specs: [spec!] });
          if (presentation === "draft") {
            expect(
              editor.view.dom.querySelector(".suggestion-delete-widget")
                ?.innerHTML,
            ).toBe("<strong>Upper</strong><br><strong>Lower</strong>");
            expect(
              editor.view.dom.querySelectorAll(
                ".suggestion-delete-widget strong",
              ),
            ).toHaveLength(2);
          } else {
            expect(
              editor.view.dom.querySelector(".suggestion-insert")?.textContent,
            ).toBe("Across");
            expect(
              editor.view.dom.querySelector(".suggestion-insert strong")
                ?.textContent,
            ).toBe("Across");
          }
          expect(editor.view.dom.textContent).not.toContain("**");
        } finally {
          editor.destroy();
        }
      }
    } finally {
      sourceEditor.destroy();
    }
  });

  it("keeps a registered native Tab indent visible on a marked replacement", () => {
    const canonical = [
      "***Changed*** sample.",
      "*Italic* sample.",
      '<span underline="true">Underline</span> sample.',
      "~~Strike~~ sample.",
      "`Code` sample.",
      "[Link](https://example.test) sample.",
      "**Prefix Across suffix.**",
    ].join("\n");
    const editor = createSuggestionEditor(canonical);
    const session = createSuggestionDraftSession({
      id: "native-indent-marked-replacement",
      baseContent: canonical,
      baseRevision: "one",
      startedAt: "now",
    });
    const find = (text: string) => {
      let found = -1;
      editor.state.doc.descendants((node, pos) => {
        if (found < 0 && node.isText && node.text?.includes(text))
          found = pos + node.text.indexOf(text);
      });
      return found;
    };
    try {
      const changed = find("Changed");
      editor.commands.setTextSelection({
        from: changed,
        to: changed + "Changed".length,
      });
      const transaction = editor.state.tr.insertText("Bright");
      const intent = suggestionReplacementIntentForTransaction(
        transaction,
        editor.state.selection,
      )!;
      recordSuggestionReplacementIntent(session, intent, intent.beforeMarkdown);
      editor.view.dispatch(transaction);
      const bright = find("Bright");
      editor.commands.setTextSelection({
        from: bright,
        to: bright + "Bright".length,
      });
      expect(editor.commands.toggleItalic()).toBe(true);
      expect(editor.commands.keyboardShortcut("Tab")).toBe(true);

      const draft = docToNfm(editor.getJSON() as any);
      const [operation] = suggestionDraftOperations(session, draft);
      expect(draft.startsWith("\t**Bright** sample.")).toBe(true);
      expect(operation).toMatchObject({
        before: { changedText: "***Changed***" },
        after: { changedText: "\t**Bright**" },
        anchor: { from: 0, to: 13 },
      });
      const context = {
        source: operation!.after.markdown,
        from: operation!.anchor.from,
        to: operation!.anchor.from + operation!.after.changedText.length,
      };
      expect(operation!.after.markdown.slice(context.from, context.to)).toBe(
        operation!.after.changedText,
      );
      expect(
        suggestionTextPresentationForSource(
          operation!.after.changedText,
          context,
        ),
      ).toMatchObject([
        { type: "indent", value: "⇥" },
        { type: "strong", children: [{ type: "text", value: "Bright" }] },
      ]);
      expect(
        suggestionFormattingSourceRange(
          context.source,
          context.from,
          context.to,
        ),
      ).toMatchObject({ from: 0, to: 6 });
      const anchor = draftSuggestionAnchors([operation!], draft)[0]!;
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "native-indent-marked-replacement",
          kind: operation!.kind,
          beforeText: operation!.before.changedText,
          afterText: operation!.after.changedText,
          beforePresentation: {
            source: operation!.before.markdown,
            from: operation!.anchor.from,
            to: operation!.anchor.to,
          },
          afterPresentation: context,
          anchor,
          presentation: "draft",
        }),
      ).not.toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it.each([
    ["Plain sample.", "Tab", "\tPlain sample.", "after", "paragraph"],
    ["\tPlain sample.", "Shift-Tab", "Plain sample.", "before", "paragraph"],
    ["# Plain heading", "Tab", "\t# Plain heading", "after", "heading"],
    ["\t# Plain heading", "Shift-Tab", "# Plain heading", "before", "heading"],
  ] as const)(
    "renders a registered native %s structural indent change for a %s",
    (canonical, shortcut, draft, comparisonSide, _blockType) => {
      const editor = createSuggestionEditor(canonical);
      try {
        editor.commands.setTextSelection(1);
        expect(editor.commands.keyboardShortcut(shortcut)).toBe(true);
        expect(docToNfm(editor.getJSON() as any)).toBe(draft);
        const [operation] = markdownSuggestionOperations(canonical, draft);
        const comparison = operation![comparisonSide];
        const to =
          comparisonSide === "before"
            ? operation!.anchor.to
            : operation!.anchor.from + comparison.changedText.length;
        expect(
          suggestionFormattingSourceSlice(
            comparison.markdown,
            operation!.anchor.from,
            to,
          ),
        ).toEqual([{ type: "indent", text: "⇥" }]);
        const draftAnchor = draftSuggestionAnchors([operation!], draft)[0]!;
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: `native-${shortcut}-${comparisonSide}`,
          kind: operation!.kind,
          beforeText: operation!.before.changedText,
          afterText: operation!.after.changedText,
          beforePresentation: {
            source: operation!.before.markdown,
            from: operation!.anchor.from,
            to: operation!.anchor.to,
          },
          afterPresentation: {
            source: operation!.after.markdown,
            from: draftAnchor.from,
            to: draftAnchor.from + operation!.after.changedText.length,
          },
          anchor: draftAnchor,
          presentation: "draft",
        });
        expect(spec).toMatchObject({
          kind: shortcut === "Tab" ? "insert" : "delete",
        });
        setSuggestionHighlights(editor.view, { specs: [spec!] });
        expect(
          editor.view.dom.querySelector(
            `[data-suggestion-id="native-${shortcut}-${comparisonSide}"]`,
          )?.textContent,
        ).toBe("⇥");
      } finally {
        editor.destroy();
      }
    },
  );

  it("uses the registered Tab indent for a marked heading replacement", () => {
    const canonical = "# ***Changed*** heading";
    const editor = createSuggestionEditor(canonical);
    const session = createSuggestionDraftSession({
      id: "native-heading-indent",
      baseContent: canonical,
      baseRevision: "one",
      startedAt: "now",
    });
    try {
      editor.commands.setTextSelection({ from: 1, to: 8 });
      const transaction = editor.state.tr.insertText("Bright");
      const intent = suggestionReplacementIntentForTransaction(
        transaction,
        editor.state.selection,
      )!;
      recordSuggestionReplacementIntent(session, intent, intent.beforeMarkdown);
      editor.view.dispatch(transaction);
      editor.commands.setTextSelection({ from: 1, to: 7 });
      expect(editor.commands.toggleItalic()).toBe(true);
      expect(editor.commands.keyboardShortcut("Tab")).toBe(true);
      const draft = docToNfm(editor.getJSON() as any);
      expect(draft).toBe("\t# **Bright** heading");
      const operations = suggestionDraftOperations(session, draft);
      expect(operations).toHaveLength(2);
      const presentations = operations.map((operation) =>
        suggestionTextPresentationForSource(operation.after.changedText, {
          source: operation.after.markdown,
          from: operation.anchor.from,
          to: operation.anchor.from + operation.after.changedText.length,
        }),
      );
      expect(presentations).toContainEqual([{ type: "indent", value: "⇥" }]);
      expect(presentations).toContainEqual([
        { type: "strong", children: [{ type: "text", value: "Bright" }] },
      ]);
      for (const presentation of presentations) {
        expect(presentation).not.toBeNull();
      }
    } finally {
      editor.destroy();
    }
  });

  it("fails closed when a suggestion presentation context is stale", () => {
    const editor = createSuggestionEditor("**Echo**");
    try {
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "stale-presentation",
          kind: "replace_text",
          beforeText: "Echo",
          afterText: "Other",
          beforePresentation: {
            source: "**Different**",
            from: 2,
            to: 6,
          },
          anchor: { from: 2, prefix: "**", suffix: "**" },
          presentation: "canonical",
        }),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it.each([
    {
      name: "replacement inside bold text",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["B", "uil"],
        canonical: ["B", "ol"],
      },
      canonical: "**Bold** sample.",
      draft: "**Build** sample.",
      beforeText: "ol",
      afterText: "uil",
      canonicalFrom: 3,
      draftFrom: 3,
      kind: "replace_text",
    },
    {
      name: "deletion inside bold text",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["B", ""],
        canonical: ["B", "ol"],
      },
      canonical: "**Bold** sample.",
      draft: "**Bd** sample.",
      beforeText: "ol",
      afterText: "",
      canonicalFrom: 3,
      draftFrom: 3,
      kind: "delete_text",
    },
    {
      name: "insertion inside bold text",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["Bo", "!"],
        canonical: ["Bo", ""],
      },
      canonical: "**Bold** sample.",
      draft: "**Bo!ld** sample.",
      beforeText: "",
      afterText: "!",
      canonicalFrom: 4,
      draftFrom: 4,
      kind: "insert_text",
    },
    {
      name: "replacement in the second repeated marked word",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["Echo and E", "OH"],
        canonical: ["Echo and E", "ch"],
      },
      canonical: "**Echo** and **Echo**",
      draft: "**Echo** and **EOHo**",
      beforeText: "ch",
      afterText: "OH",
      canonicalFrom: 16,
      draftFrom: 16,
      kind: "replace_text",
    },
    {
      name: "replacement of escaped marked text",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["A", "x"],
        canonical: ["A", "*"],
      },
      canonical: "**A\\*B**",
      draft: "**AxB**",
      beforeText: "\\*",
      afterText: "x",
      canonicalFrom: 3,
      draftFrom: 3,
      kind: "replace_text",
    },
    {
      name: "replacement of inline-code punctuation",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["a", "x"],
        canonical: ["a", "`"],
      },
      canonical: "``a`b``",
      draft: "`axb`",
      beforeText: "`",
      afterText: "x",
      canonicalFrom: 3,
      draftFrom: 2,
      kind: "replace_text",
    },
    {
      name: "replacement in link text that also occurs in its href",
      // Rendered text before the anchor and the text it covers, per side.
      expected: {
        draft: ["s", "OM"],
        canonical: ["s", "am"],
      },
      canonical: "[same](https://same.test) sample.",
      draft: "[sOMe](https://same.test) sample.",
      beforeText: "am",
      afterText: "OM",
      canonicalFrom: 2,
      draftFrom: 2,
      kind: "replace_text",
    },
  ])(
    "anchors a source-exact $name in draft and canonical presentation",
    ({
      canonical,
      draft,
      beforeText,
      afterText,
      canonicalFrom,
      draftFrom,
      kind,
      expected,
    }) => {
      for (const presentation of ["draft", "canonical"] as const) {
        const source = presentation === "draft" ? draft : canonical;
        const from = presentation === "draft" ? draftFrom : canonicalFrom;
        const quote = presentation === "draft" ? afterText : beforeText;
        const editor = createSuggestionEditor(source);
        try {
          const spec = suggestionHighlightSpec(editor.state.doc, {
            id: `inside-mark-${presentation}`,
            kind: kind as VisualEditorSuggestion["kind"],
            beforeText,
            afterText,
            anchor: {
              from,
              prefix: source.slice(Math.max(0, from - 32), from),
              suffix: source.slice(
                from + quote.length,
                from + quote.length + 32,
              ),
            },
            presentation,
          });
          // Resolving to some range is not enough: it has to be the intended
          // occurrence, not an earlier or look-alike one.
          expect(spec).not.toBeNull();
          const doc = editor.state.doc;
          expect([
            doc.textBetween(0, spec!.from, "\n"),
            doc.textBetween(spec!.from, spec!.to, "\n"),
          ]).toEqual(expected[presentation]);
        } finally {
          editor.destroy();
        }
      }
    },
  );

  it.each(["draft", "canonical"] as const)(
    "makes a %s paragraph-break deletion visible",
    (presentation) => {
      const editor = createSuggestionEditor(
        presentation === "draft" ? "First.Second." : "First.\nSecond.",
      );
      try {
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: "paragraph-break",
          kind: "delete_text",
          beforeText: "\n",
          afterText: "",
          anchor: { from: 6, prefix: "First.", suffix: "Second." },
          presentation,
        });
        expect(spec).not.toBeNull();
        setSuggestionHighlights(editor.view, { specs: [spec!] });
        expect(
          editor.view.dom.querySelector(".suggestion-delete-widget")
            ?.textContent,
        ).toBe("↵");
        expect(editor.state.doc.childCount).toBe(
          presentation === "draft" ? 1 : 2,
        );
      } finally {
        editor.destroy();
      }
    },
  );
  it("shows the deleted document at the remaining empty paragraph", () => {
    const editor = createSuggestionEditor("");
    try {
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "all",
        kind: "delete_text",
        beforeText: "Whole document",
        afterText: "",
        beforePresentation: {
          source: "Whole document",
          from: 0,
          to: "Whole document".length,
        },
        afterPresentation: { source: "", from: 0, to: 0 },
        anchor: { from: 0, prefix: "", suffix: "" },
        presentation: "draft",
      });
      expect(spec).not.toBeNull();
      setSuggestionHighlights(editor.view, { specs: [spec!] });
      expect(
        editor.view.dom.querySelector(".suggestion-delete-widget")?.textContent,
      ).toBe("Whole document");
      expect(editor.state.doc.textContent).toBe("");
    } finally {
      editor.destroy();
    }
  });

  it.each([
    {
      name: "middle paragraph",
      canonical: "First paragraph.\nMiddle paragraph.\nLast paragraph.",
      childIndex: 1,
    },
    {
      name: "final paragraph",
      canonical: "First paragraph.\nFinal paragraph.",
      childIndex: 1,
    },
    {
      name: "middle paragraph with repeated context",
      canonical: "Repeat.\nRepeat.\nRepeat.",
      childIndex: 1,
    },
  ])(
    "maps a mounted deletion of all text in the $name to its empty textblock",
    ({ canonical, childIndex }) => {
      const editor = createSuggestionEditor(canonical);
      try {
        let childPos = 0;
        for (let index = 0; index < childIndex; index += 1)
          childPos += editor.state.doc.child(index).nodeSize;
        const paragraph = editor.state.doc.child(childIndex);
        editor.view.dispatch(
          editor.state.tr.delete(
            childPos + 1,
            childPos + 1 + paragraph.content.size,
          ),
        );
        const draft = docToNfm(editor.state.doc.toJSON());
        const [operation] = markdownSuggestionOperations(canonical, draft);
        const expectedFrom =
          canonical.split("\n").slice(0, childIndex).join("\n").length +
          (childIndex > 0 ? 1 : 0);
        expect(operation).toMatchObject({
          kind: "delete_text",
          before: { changedText: paragraph.textContent },
          after: { changedText: "<empty-block/>" },
          anchor: {
            from: expectedFrom,
            to: expectedFrom + paragraph.content.size,
          },
        });
        const [anchor] = draftSuggestionAnchors([operation!], draft);
        const spec = suggestionHighlightSpec(editor.state.doc, {
          id: `clear-${childIndex}`,
          kind: operation!.kind,
          beforeText: operation!.before.changedText,
          afterText: operation!.after.changedText,
          beforePresentation: {
            source: operation!.before.markdown,
            from: operation!.anchor.from,
            to: operation!.anchor.to,
          },
          afterPresentation: {
            source: operation!.after.markdown,
            from: anchor!.from,
            to: anchor!.to,
          },
          anchor: anchor!,
          presentation: "draft",
        });
        expect(spec).toMatchObject({
          kind: "delete",
          from: childPos + 1,
          to: childPos + 1,
          deletedText: paragraph.textContent,
        });
      } finally {
        editor.destroy();
      }
    },
  );

  it("keeps a mounted paragraph-boundary deletion distinct from clearing a textblock", () => {
    const canonical = "First paragraph.\nSecond paragraph.";
    const editor = createSuggestionEditor(canonical);
    try {
      const boundary = editor.state.doc.child(0).nodeSize - 1;
      editor.view.dispatch(editor.state.tr.delete(boundary, boundary + 2));
      expect(editor.state.doc.childCount).toBe(1);
      const draft = docToNfm(editor.state.doc.toJSON());
      const [operation] = markdownSuggestionOperations(canonical, draft);
      expect(operation).toMatchObject({
        kind: "delete_text",
        before: { changedText: "\n" },
        after: { changedText: "" },
      });
      const [anchor] = draftSuggestionAnchors([operation!], draft);
      const spec = suggestionHighlightSpec(editor.state.doc, {
        id: "delete-boundary",
        kind: operation!.kind,
        beforeText: operation!.before.changedText,
        afterText: operation!.after.changedText,
        beforePresentation: {
          source: operation!.before.markdown,
          from: operation!.anchor.from,
          to: operation!.anchor.to,
        },
        afterPresentation: {
          source: operation!.after.markdown,
          from: anchor!.from,
          to: anchor!.to,
        },
        anchor: anchor!,
        presentation: "draft",
      });
      expect(spec).toMatchObject({ kind: "delete" });
      expect(spec?.from).toBe(spec?.to);
      expect(spec?.deletedText).toBe("\n");
    } finally {
      editor.destroy();
    }
  });

  it("fails closed when the deletion does not identify one empty textblock", () => {
    const editor = createSuggestionEditor("");
    try {
      editor.view.dispatch(
        editor.state.tr.insert(
          editor.state.doc.content.size,
          editor.schema.nodes.paragraph.create(),
        ),
      );
      expect(editor.state.doc.childCount).toBe(2);
      expect(
        suggestionHighlightSpec(editor.state.doc, {
          id: "ambiguous-clear",
          kind: "delete_text",
          beforeText: "Whole document",
          afterText: "",
          beforePresentation: {
            source: "Whole document",
            from: 0,
            to: "Whole document".length,
          },
          afterPresentation: { source: "", from: 0, to: 0 },
          anchor: { from: 0, prefix: "", suffix: "" },
          presentation: "draft",
        }),
      ).toBeNull();
    } finally {
      editor.destroy();
    }
  });
});

function waitForDeferredCallback() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("placeholder ancestry", () => {
  it("clamps stale collaborative positions to the live document", () => {
    const editor = new Editor({
      extensions: [StarterKit],
      content: "<p>Short paragraph</p>",
    });
    try {
      expect(() => hasAncestorType(editor, 180, "blockquote")).not.toThrow();
      expect(hasAncestorType(editor, 180, "blockquote")).toBe(false);
      expect(() => hasAncestorType(editor, -180, "blockquote")).not.toThrow();
    } finally {
      editor.destroy();
    }
  });
});

describe("local edit persistence", () => {
  const openPage = (...content: JSONContent[]) =>
    new Editor({
      extensions: createVisualEditorExtensions(),
      content: { type: "doc", content },
    });
  const paragraph = (text: string): JSONContent => ({
    type: "paragraph",
    content: [{ type: "text", text }],
  });

  it("saves a local change wherever focus is", () => {
    const editor = openPage(paragraph("Alpha sample."));
    try {
      expect(editor.isFocused).toBe(false);
      expect(isLocalEditorEdit(editor.state.tr.insertText("x", 1))).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("does not save selection, focus or the editor's own fix-ups", () => {
    const editor = openPage(paragraph("Alpha sample."));
    try {
      const { tr } = editor.state;
      expect(
        isLocalEditorEdit(
          tr.setSelection(TextSelection.create(editor.state.doc, 3)),
        ),
      ).toBe(false);
      expect(
        isLocalEditorEdit(
          editor.state.tr.setMeta("focus", { event: new FocusEvent("focus") }),
        ),
      ).toBe(false);
      expect(
        isLocalEditorEdit(
          editor.state.tr
            .insertText("x", 1)
            .setMeta(EDITOR_NON_EDIT_META, true),
        ),
      ).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it("does not save a click whose appended trailing paragraph changes the page", () => {
    const editor = openPage(paragraph("Alpha sample."), {
      type: "horizontalRule",
    });
    const updates: Array<{ root: boolean; saved: boolean }> = [];
    editor.on("update", ({ transaction }) => {
      updates.push({
        root: transaction.docChanged,
        saved: isLocalEditorEdit(transaction),
      });
    });
    try {
      const before = editor.state.doc.childCount;
      editor.view.dispatch(
        editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 3)),
      );
      expect(editor.state.doc.childCount).toBe(before + 1);
      expect(updates).toEqual([{ root: false, saved: false }]);
    } finally {
      editor.destroy();
    }
  });

  it("does not save the header repair it makes to a table it has just opened", async () => {
    const cell = (type: string, text: string): JSONContent => ({
      type,
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    });
    const editor = openPage(
      {
        type: "table",
        attrs: { headerRow: false, headerColumn: false },
        content: [
          {
            type: "tableRow",
            content: [cell("tableHeader", "A"), cell("tableHeader", "B")],
          },
          {
            type: "tableRow",
            content: [cell("tableCell", "1"), cell("tableCell", "2")],
          },
        ],
      },
      { type: "paragraph" },
    );
    const updates: Array<{ changed: boolean; saved: boolean }> = [];
    editor.on("update", ({ transaction }) => {
      updates.push({
        changed: transaction.docChanged,
        saved: isLocalEditorEdit(transaction),
      });
    });
    try {
      await Promise.resolve();
      expect(editor.state.doc.firstChild?.attrs.headerRow).toBe(true);
      expect(updates).toEqual([{ changed: true, saved: false }]);
    } finally {
      editor.destroy();
    }
  });

  it("lets an empty page save only with direct evidence of a user edit", () => {
    expect(
      hasDirectUserEditEvidence({
        editorFocused: false,
        explicitUserEdit: false,
        recentUserEditIntent: true,
        transactionUiEvent: undefined,
      }),
    ).toBe(false);
    expect(
      hasDirectUserEditEvidence({
        editorFocused: false,
        explicitUserEdit: true,
        recentUserEditIntent: false,
        transactionUiEvent: undefined,
      }),
    ).toBe(true);
    expect(
      hasDirectUserEditEvidence({
        editorFocused: false,
        explicitUserEdit: false,
        recentUserEditIntent: false,
        transactionUiEvent: "input",
      }),
    ).toBe(true);
    expect(
      hasDirectUserEditEvidence({
        editorFocused: true,
        explicitUserEdit: false,
        recentUserEditIntent: true,
        transactionUiEvent: undefined,
      }),
    ).toBe(true);
  });

  it("flushes local user intent through the permission-checked save callback", () => {
    expect(
      shouldFlushVisualEditorDraft({
        hasUserEditIntent: true,
      }),
    ).toBe(true);
    expect(
      shouldFlushVisualEditorDraft({
        hasUserEditIntent: false,
      }),
    ).toBe(false);
  });
});

describe("slash image picker lifecycle", () => {
  const request = {
    pickerId: "image-picker-test",
    position: 0,
    attrs: { src: null, alt: "", uploadId: "image-picker-test" },
  };

  it("recreates a pending image after collaboration removes its placeholder", () => {
    const editor = createFullEditor();
    try {
      expect(
        ensurePendingImageUpload(editor.view, request, "image-upload-test"),
      ).toBe(true);
      const image = editor
        .getJSON()
        .content?.find((node) => node.type === "image");
      expect(image?.attrs).toMatchObject({
        src: null,
        uploadId: "image-upload-test",
      });
    } finally {
      editor.destroy();
    }
  });

  it("commits the rendered image even if the pending node is reconciled away", () => {
    const editor = createFullEditor();
    try {
      expect(
        commitPendingImageUpload(editor.view, request, "image-upload-test", {
          src: "https://cdn.example.com/diagram.png",
          uploadId: null,
        }),
      ).toBe(true);
      const image = editor
        .getJSON()
        .content?.find((node) => node.type === "image");
      expect(image?.attrs).toMatchObject({
        src: "https://cdn.example.com/diagram.png",
        uploadId: null,
      });
    } finally {
      editor.destroy();
    }
  });

  it("keeps the existing pending node identifiable until render validation completes", () => {
    const editor = createFullEditor();
    try {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "image", attrs: request.attrs }],
      });
      expect(
        ensurePendingImageUpload(editor.view, request, "image-upload-test"),
      ).toBe(true);
      expect(
        commitPendingImageUpload(editor.view, request, "image-upload-test", {
          src: "https://cdn.example.com/diagram.svg",
          uploadId: "image-upload-test",
        }),
      ).toBe(true);
      expect(editor.getJSON().content?.[0]?.attrs).toMatchObject({
        src: "https://cdn.example.com/diagram.svg",
        uploadId: "image-upload-test",
      });

      expect(
        commitPendingImageUpload(editor.view, request, "image-upload-test", {
          src: "https://cdn.example.com/diagram.svg",
          uploadId: null,
        }),
      ).toBe(true);
      expect(editor.getJSON().content?.[0]?.attrs).toMatchObject({
        src: "https://cdn.example.com/diagram.svg",
        uploadId: null,
      });
    } finally {
      editor.destroy();
    }
  });

  it("restores a usable empty image when the native picker is cancelled", () => {
    const editor = createFullEditor();
    try {
      expect(restorePendingImagePicker(editor.view, request)).toBe(true);
      const image = editor
        .getJSON()
        .content?.find((node) => node.type === "image");
      expect(image?.attrs).toMatchObject({ src: null, uploadId: null });
      expect(editor.state.selection).toBeInstanceOf(NodeSelection);
    } finally {
      editor.destroy();
    }
  });

  it("removes a staged source when the committed image cannot render", () => {
    const editor = createFullEditor();
    try {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "image", attrs: request.attrs }],
      });
      expect(
        ensurePendingImageUpload(editor.view, request, "image-upload-test"),
      ).toBe(true);
      expect(
        commitPendingImageUpload(editor.view, request, "image-upload-test", {
          src: "https://cdn.example.com/broken.svg",
          uploadId: "image-upload-test",
        }),
      ).toBe(true);
      expect(
        restorePendingImagePicker(editor.view, request, "image-upload-test"),
      ).toBe(true);
      const image = editor
        .getJSON()
        .content?.find((node) => node.type === "image");
      expect(image?.attrs).toMatchObject({ src: null, uploadId: null });
      expect(
        editor.getJSON().content?.filter((node) => node.type === "image"),
      ).toHaveLength(1);
    } finally {
      editor.destroy();
    }
  });
});

describe("image upload previews", () => {
  const file = new File(["image-bytes"], "diagram.png", { type: "image/png" });
  const uploadedSrc = "https://cdn.example.com/diagram.png";
  const messages = {
    added: "Image added",
    addedMany: "Images added",
    broken: "Image broken",
    someFailed: (failed: number, total: number) =>
      `${failed} of ${total} failed.`,
  };

  function images(editor: Editor) {
    return editor.getJSON().content.filter((node) => node.type === "image");
  }

  async function withMountedEditor(
    test: (editor: Editor) => Promise<void>,
    content: JSONContent = { type: "doc", content: [{ type: "paragraph" }] },
    extensionOptions?: Parameters<typeof createVisualEditorExtensions>[0],
  ) {
    const restoreImages = pretendImagesDraw();
    let nextUrl = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      () => `blob:preview-${++nextUrl}`,
    );
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const mounted = await mountVisualEditor(content, extensionOptions);
    try {
      await test(mounted.editor);
    } finally {
      await mounted.dispose();
      restoreImages();
      vi.restoreAllMocks();
    }
  }

  it("shows the picked file until the uploaded copy has drawn, then saves", async () => {
    await withMountedEditor(async (editor) => {
      const upload = deferred<string>();
      const persist = vi.fn(() => true);
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => upload.promise,
          { persist },
        );
      });

      const dom = editor.view.dom;
      expect(
        dom.querySelector("img[data-upload-preview]")?.getAttribute("src"),
      ).toBe("blob:preview-1");
      expect(dom.querySelector('.media-block [role="status"]')).not.toBeNull();
      // The preview never reaches the page, which waits to save the block.
      expect(JSON.stringify(editor.getJSON())).not.toContain("blob:");
      expect(serializeEditorDraftForPersistence(editor)).toBeNull();

      await act(async () => {
        upload.resolve(uploadedSrc);
        await done;
      });

      expect(images(editor)).toHaveLength(1);
      expect(images(editor)[0]?.attrs).toMatchObject({
        src: uploadedSrc,
        uploadId: null,
      });
      expect(persist).toHaveBeenCalledOnce();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
      expect(dom.querySelector("img[data-upload-preview]")).toBeNull();
      const saved = serializeEditorDraftForPersistence(editor);
      expect(saved).toContain(uploadedSrc);
      expect(saved).not.toContain("blob:");
    });
  });

  it("keeps a failed upload's pick in its block, and Retry finishes it", async () => {
    await withMountedEditor(async (editor) => {
      const attempts: Array<ReturnType<typeof deferred<string>>> = [];
      const upload = vi.fn(() => {
        const attempt = deferred<string>();
        attempts.push(attempt);
        return attempt.promise;
      });
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file], 0, upload);
      });
      await act(async () => {
        attempts[0]?.reject(new Error("Network down"));
        await done;
      });

      expect(images(editor)[0]?.attrs?.src).toBeNull();
      expect(images(editor)[0]?.attrs?.uploadId).toMatch(/^image-failed-/);
      // A failed block doesn't hold the page's save, and saves no preview.
      const saved = serializeEditorDraftForPersistence(editor);
      expect(saved).not.toBeNull();
      expect(saved).not.toContain("blob:");
      const dom = editor.view.dom;
      expect(dom.querySelector("img[data-upload-preview]")).not.toBeNull();
      // Retry, then Remove.
      expect(
        dom.querySelectorAll(".media-block__upload-failure button"),
      ).toHaveLength(2);
      const retry = dom.querySelector<HTMLButtonElement>(
        ".media-block__upload-failure button",
      );

      await act(async () => retry?.click());
      expect(upload).toHaveBeenCalledTimes(2);
      expect(images(editor)[0]?.attrs?.uploadId).toMatch(/^image-upload-/);
      expect(dom.querySelector('.media-block [role="status"]')).not.toBeNull();

      await act(async () => attempts[1]?.resolve(uploadedSrc));
      await vi.waitFor(() =>
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: uploadedSrc,
          uploadId: null,
        }),
      );
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
    });
  });

  it("keeps a finished image when undo follows its upload", async () => {
    await withMountedEditor(async (editor) => {
      const upload = deferred<string>();
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => upload.promise,
        );
      });
      // A later edit of the user's, which undo takes back on its own.
      await act(async () => {
        const { state } = editor.view;
        expect(state.doc.lastChild?.type.name).toBe("paragraph");
        editor.view.dispatch(
          closeHistory(state.tr.insertText("Note", state.doc.content.size - 1)),
        );
      });
      await act(async () => {
        upload.resolve(uploadedSrc);
        await done;
      });

      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      expect(editor.getText()).not.toContain("Note");
      expect(images(editor)[0]?.attrs).toMatchObject({
        src: uploadedSrc,
        uploadId: null,
      });
    });
  });

  it("keeps a failed upload's pick and Retry when undo follows the failure", async () => {
    await withMountedEditor(async (editor) => {
      const upload = deferred<string>();
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => upload.promise,
        );
      });
      // A later edit of the user's, which undo takes back on its own.
      await act(async () => {
        const { state } = editor.view;
        expect(state.doc.lastChild?.type.name).toBe("paragraph");
        editor.view.dispatch(
          closeHistory(state.tr.insertText("Note", state.doc.content.size - 1)),
        );
      });
      await act(async () => {
        upload.reject(new Error("Network down"));
        await done;
      });

      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      expect(editor.getText()).not.toContain("Note");
      expect(images(editor)[0]?.attrs?.uploadId).toMatch(/^image-failed-/);
      const dom = editor.view.dom;
      expect(dom.querySelector("img[data-upload-preview]")).not.toBeNull();
      expect(
        dom.querySelectorAll(".media-block__upload-failure button"),
      ).toHaveLength(2);
    });
  });

  it("keeps a Retry going when undo follows it", async () => {
    await withMountedEditor(async (editor) => {
      const attempts: Array<ReturnType<typeof deferred<string>>> = [];
      const upload = vi.fn(() => {
        const attempt = deferred<string>();
        attempts.push(attempt);
        return attempt.promise;
      });
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file], 0, upload);
      });
      await act(async () => {
        attempts[0]?.reject(new Error("Network down"));
        await done;
      });
      // A later edit of the user's, which undo takes back on its own.
      await act(async () => {
        const { state } = editor.view;
        expect(state.doc.lastChild?.type.name).toBe("paragraph");
        editor.view.dispatch(
          closeHistory(state.tr.insertText("Note", state.doc.content.size - 1)),
        );
      });
      const retry = editor.view.dom.querySelector<HTMLButtonElement>(
        ".media-block__upload-failure button",
      );
      await act(async () => retry?.click());
      expect(upload).toHaveBeenCalledTimes(2);

      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      expect(editor.getText()).not.toContain("Note");
      expect(images(editor)[0]?.attrs?.uploadId).toMatch(/^image-upload-/);

      await act(async () => attempts[1]?.resolve(uploadedSrc));
      await vi.waitFor(() =>
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: uploadedSrc,
          uploadId: null,
        }),
      );
    });
  });

  // An empty image block, as the slash menu adds one, and an editor that
  // records what it would hand the native file picker.
  const emptyImageBlock: JSONContent = {
    type: "doc",
    content: [
      { type: "image", attrs: { src: null, alt: "", uploadId: null } },
      { type: "paragraph" },
    ],
  };

  function recordPicks(picks: PendingImagePicker[]) {
    return {
      onImageFilePickerRequest: (request: PendingImagePicker) => {
        picks.push(request);
      },
      usesPrivateImageUploads: () => true,
    };
  }

  // Opens the empty block's file picker the way the user does.
  async function openEmptyBlockPicker(editor: Editor) {
    const dom = editor.view.dom;
    await act(async () =>
      dom
        .querySelector<HTMLButtonElement>(".media-empty-block__trigger")
        ?.click(),
    );
    await act(async () =>
      dom
        .querySelector<HTMLButtonElement>(".media-source-panel__body button")
        ?.click(),
    );
  }

  it("keeps a pick going when undo follows it", async () => {
    const picks: PendingImagePicker[] = [];
    await withMountedEditor(
      async (editor) => {
        // An earlier edit of the user's, which undo takes back on its own.
        await act(async () => {
          const { state } = editor.view;
          editor.view.dispatch(
            closeHistory(
              state.tr.insertText("Note", state.doc.content.size - 1),
            ),
          );
        });
        await openEmptyBlockPicker(editor);
        const request = picks.shift();
        if (!request) throw new Error("The block didn't open the file picker.");
        expect(request.pickerId).toMatch(/^image-picker-/);
        expect(images(editor)[0]?.attrs?.uploadId).toBe(request.pickerId);

        await act(async () => {
          expect(editor.commands.undo()).toBe(true);
        });
        expect(editor.getText()).not.toContain("Note");
        expect(images(editor)[0]?.attrs?.uploadId).toBe(request.pickerId);

        // The file the user picks then uploads into the block.
        holdImageUploadPreview("image-upload-test", file, {});
        expect(
          ensurePendingImageUpload(editor.view, request, "image-upload-test"),
        ).toBe(true);
        let outcome: Awaited<ReturnType<typeof runImageUpload>> | undefined;
        await act(async () => {
          outcome = await runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            upload: () => Promise.resolve(uploadedSrc),
            persist: () => true,
            messages,
          });
        });
        expect(outcome?.status).not.toBe("failed");
        expect(images(editor)).toHaveLength(1);
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: uploadedSrc,
          uploadId: null,
        });
      },
      emptyImageBlock,
      recordPicks(picks),
    );
  });

  it("doesn't bring a cancelled pick back on undo", async () => {
    const picks: PendingImagePicker[] = [];
    await withMountedEditor(
      async (editor) => {
        await act(async () => {
          const { state } = editor.view;
          editor.view.dispatch(
            closeHistory(
              state.tr.insertText("Note", state.doc.content.size - 1),
            ),
          );
        });
        await openEmptyBlockPicker(editor);
        const request = picks.shift();
        if (!request) throw new Error("The block didn't open the file picker.");
        expect(request.pickerId).toMatch(/^image-picker-/);
        await act(async () => {
          expect(restorePendingImagePicker(editor.view, request)).toBe(true);
        });
        expect(images(editor)[0]?.attrs?.uploadId).toBeNull();

        await act(async () => {
          expect(editor.commands.undo()).toBe(true);
        });
        expect(editor.getText()).not.toContain("Note");
        // A pick's id holds the page's saves, with nothing left to finish it.
        expect(images(editor)[0]?.attrs?.uploadId).toBeNull();
        expect(serializeEditorDraftForPersistence(editor)).not.toBeNull();
      },
      emptyImageBlock,
      recordPicks(picks),
    );
  });

  // A later delete, which undo takes back on its own.
  function deleteFirstBlockAsUser(editor: Editor) {
    const { state } = editor.view;
    const image = state.doc.firstChild;
    expect(image?.type.name).toBe("image");
    editor.view.dispatch(
      closeHistory(state.tr.delete(0, image?.nodeSize ?? 0)),
    );
  }

  it("brings a deleted failed block back as the page holds it on undo", async () => {
    await withMountedEditor(async (editor) => {
      const upload = deferred<string>();
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => upload.promise,
        );
      });
      await act(async () => {
        upload.reject(new Error("Network down"));
        await done;
      });
      await act(async () => deleteFirstBlockAsUser(editor));
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");

      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      await vi.waitFor(() =>
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: null,
          uploadId: null,
        }),
      );
      expect(editor.view.dom.querySelector("img[data-upload-preview]")).toBe(
        null,
      );
    });
  });

  it("doesn't let a block deleted mid-upload come back holding the page's saves", async () => {
    await withMountedEditor(async (editor) => {
      const upload = deferred<string>();
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => upload.promise,
        );
      });
      await act(async () => deleteFirstBlockAsUser(editor));
      await act(async () => {
        upload.resolve(uploadedSrc);
        await done;
      });
      expect(images(editor)).toHaveLength(0);

      // Undo brings back the block as it was deleted, mid-upload.
      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      await vi.waitFor(() =>
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: null,
          uploadId: null,
        }),
      );
      expect(serializeEditorDraftForPersistence(editor)).not.toBeNull();
      // Dropping the id left undo history alone, so undo goes on past it.
      await act(async () => {
        expect(editor.commands.undo()).toBe(true);
      });
      expect(images(editor)).toHaveLength(0);
    });
  });

  it("keeps a deleted block deleted when its upload answers after a newer drop", async () => {
    await withMountedEditor(async (editor) => {
      const first = deferred<string>();
      const second = deferred<string>();
      let firstDone!: Promise<void>;
      await act(async () => {
        firstDone = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => first.promise,
        );
      });
      await act(async () => {
        const { state } = editor.view;
        const image = state.doc.firstChild;
        expect(image?.type.name).toBe("image");
        editor.view.dispatch(state.tr.delete(0, image?.nodeSize ?? 0));
      });
      let secondDone!: Promise<void>;
      await act(async () => {
        secondDone = uploadAndInsertImageFiles(
          editor.view,
          [file],
          0,
          () => second.promise,
        );
      });

      await act(async () => {
        first.resolve("https://cdn.example.com/stale.png");
        await firstDone;
      });
      expect(images(editor)).toHaveLength(1);
      expect(images(editor)[0]?.attrs?.src).toBeNull();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");

      await act(async () => {
        second.resolve(uploadedSrc);
        await secondDone;
      });
      expect(images(editor)).toHaveLength(1);
      expect(images(editor)[0]?.attrs).toMatchObject({
        src: uploadedSrc,
        uploadId: null,
      });
    });
  });

  it("keeps a queued block deleted when it is removed behind an earlier upload", async () => {
    await withMountedEditor(async (editor) => {
      const first = deferred<string>();
      const upload = vi.fn(() => first.promise);
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file, file], 0, upload);
      });
      expect(images(editor)).toHaveLength(2);
      expect(upload).toHaveBeenCalledTimes(1);

      await act(async () => {
        const { state } = editor.view;
        const from = state.doc.child(0).nodeSize;
        const queued = state.doc.child(1);
        expect(queued.type.name).toBe("image");
        editor.view.dispatch(state.tr.delete(from, from + queued.nodeSize));
      });
      expect(images(editor)).toHaveLength(1);

      await act(async () => {
        first.resolve(uploadedSrc);
        await done;
      });
      expect(upload).toHaveBeenCalledTimes(1);
      expect(images(editor)).toHaveLength(1);
      expect(images(editor)[0]?.attrs).toMatchObject({
        src: uploadedSrc,
        uploadId: null,
      });
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-2");
    });
  });

  it("saves a dropped batch once its last upload settles", async () => {
    await withMountedEditor(async (editor) => {
      const first = deferred<string>();
      const second = deferred<string>();
      const upload = vi
        .fn<(file: File) => Promise<string>>()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const persist = vi.fn(() => true);
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file, file], 0, upload, {
          persist,
        });
      });

      await act(async () => {
        first.resolve(uploadedSrc);
        await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
      });
      expect(images(editor)[0]?.attrs?.src).toBe(uploadedSrc);
      expect(persist).not.toHaveBeenCalled();

      await act(async () => {
        second.resolve("https://cdn.example.com/second.png");
        await done;
      });
      expect(persist).toHaveBeenCalledTimes(1);
      expect(images(editor).map((image) => image.attrs?.uploadId)).toEqual([
        null,
        null,
      ]);
    });
  });

  it("saves an image retried while its batch runs, even when the rest fail", async () => {
    await withMountedEditor(async (editor) => {
      const second = deferred<string>();
      const upload = vi
        .fn<(file: File) => Promise<string>>()
        .mockRejectedValueOnce(new Error("Network down"))
        .mockReturnValueOnce(second.promise)
        .mockResolvedValueOnce(uploadedSrc);
      const persist = vi.fn(() => true);
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file, file], 0, upload, {
          persist,
        });
      });
      await act(async () => {
        await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
      });
      const failedId = images(editor)[0]?.attrs?.uploadId;
      expect(String(failedId)).toMatch(/^image-failed-/);

      await act(async () => {
        retryImageUpload(failedId);
        await vi.waitFor(() =>
          expect(images(editor)[0]?.attrs).toMatchObject({
            src: uploadedSrc,
            uploadId: null,
          }),
        );
      });
      // The Retry waits for the batch's save before it lets go of its pick.
      expect(persist).not.toHaveBeenCalled();
      expect(URL.revokeObjectURL).not.toHaveBeenCalledWith("blob:preview-1");

      await act(async () => {
        second.reject(new Error("Network down"));
        await done;
      });
      expect(persist).toHaveBeenCalledTimes(1);
      await vi.waitFor(() =>
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1"),
      );
    });
  });

  it("settles a Retry waiting on its batch's save when that save throws", async () => {
    await withMountedEditor(async (editor) => {
      const second = deferred<string>();
      const upload = vi
        .fn<(file: File) => Promise<string>>()
        .mockRejectedValueOnce(new Error("Network down"))
        .mockReturnValueOnce(second.promise)
        .mockResolvedValueOnce(uploadedSrc);
      const persist = vi.fn(() => Promise.reject(new Error("Offline")));
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file, file], 0, upload, {
          persist,
        });
      });
      await act(async () => {
        await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
      });
      const failedId = images(editor)[0]?.attrs?.uploadId;
      await act(async () => {
        retryImageUpload(failedId);
        await vi.waitFor(() =>
          expect(images(editor)[0]?.attrs?.uploadId).toBeNull(),
        );
      });

      await act(async () => {
        second.resolve(uploadedSrc);
        await expect(done).resolves.toBeUndefined();
      });
      expect(persist).toHaveBeenCalledTimes(1);
      // The Retry waiting on that save settles too, letting go of its pick.
      await vi.waitFor(() =>
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1"),
      );
    });
  });

  it("uploads none of a batch's waiting files once the editor is blocked", async () => {
    await withMountedEditor(async (editor) => {
      const first = deferred<string>();
      const upload = vi.fn(() => first.promise);
      let suggesting = false;
      let done!: Promise<void>;
      await act(async () => {
        done = uploadAndInsertImageFiles(editor.view, [file, file], 0, upload, {
          isBlocked: () => suggesting,
        });
      });

      suggesting = true;
      await act(async () => {
        first.resolve(uploadedSrc);
        await done;
      });
      expect(upload).toHaveBeenCalledTimes(1);
      expect(images(editor).map((image) => image.attrs?.uploadId)).toEqual([
        null,
        null,
      ]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-2");
    });
  });

  it("keeps the page's image when a replacement fails to upload", async () => {
    const oldSrc = "https://cdn.example.com/old.png";
    const request = {
      pickerId: "image-picker-test",
      position: 0,
      attrs: { src: oldSrc, alt: "", uploadId: "image-picker-test" },
    };
    await withMountedEditor(
      async (editor) => {
        const owner = {};
        holdImageUploadPreview("image-upload-test", file, owner);
        let outcome: Awaited<ReturnType<typeof runImageUpload>> | undefined;
        await act(async () => {
          expect(
            ensurePendingImageUpload(editor.view, request, "image-upload-test"),
          ).toBe(true);
          outcome = await runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            upload: () => Promise.reject(new Error("Network down")),
            persist: () => true,
            messages,
          });
        });

        expect(outcome?.status).toBe("failed");
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: oldSrc,
          uploadId: "image-failed-test",
        });
        expect(serializeEditorDraftForPersistence(editor)).toContain(oldSrc);
        releaseImageUploadPreviewsFor(owner);
      },
      { type: "doc", content: [{ type: "image", attrs: request.attrs }] },
    );
  });

  it("puts back the page image's alt and Assets ID when a replacement fails to draw", async () => {
    const oldSrc = "https://cdn.example.com/old.png";
    const request = {
      pickerId: "image-picker-test",
      position: 0,
      attrs: {
        src: oldSrc,
        alt: "Old diagram",
        assetId: "asset-old",
        uploadId: "image-picker-test",
      },
    };
    await withMountedEditor(
      async (editor) => {
        Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
          configurable: true,
          get: () => 0,
        });
        const owner = {};
        holdImageUploadPreview("image-upload-test", file, owner);
        let outcome: Awaited<ReturnType<typeof runImageUpload>> | undefined;
        await act(async () => {
          expect(
            ensurePendingImageUpload(editor.view, request, "image-upload-test"),
          ).toBe(true);
          outcome = await runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            attrs: { alt: "New diagram", assetId: "asset-new" },
            upload: () => Promise.resolve(uploadedSrc),
            persist: () => true,
            messages,
          });
        });

        expect(outcome?.status).toBe("failed");
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: oldSrc,
          alt: "Old diagram",
          assetId: "asset-old",
          uploadId: "image-failed-test",
        });
        releaseImageUploadPreviewsFor(owner);
      },
      { type: "doc", content: [{ type: "image", attrs: request.attrs }] },
    );
  });

  it("keeps a picked image's Assets ID on its uploaded copy", async () => {
    const request = {
      pickerId: "image-picker-test",
      position: 0,
      attrs: { src: null, alt: "", uploadId: "image-picker-test" },
    };
    await withMountedEditor(
      async (editor) => {
        holdImageUploadPreview("image-upload-test", file, {});
        await act(async () => {
          expect(
            ensurePendingImageUpload(editor.view, request, "image-upload-test"),
          ).toBe(true);
          await runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            attrs: { assetId: "asset-1" },
            upload: () => Promise.resolve(uploadedSrc),
            persist: () => true,
            messages,
          });
        });

        expect(images(editor)[0]?.attrs).toMatchObject({
          src: uploadedSrc,
          assetId: "asset-1",
          uploadId: null,
        });
      },
      { type: "doc", content: [{ type: "image", attrs: request.attrs }] },
    );
  });

  it("hands a picked image back to its fallback when no storage takes the copy", async () => {
    const request = {
      pickerId: "image-picker-test",
      position: 0,
      attrs: { src: null, alt: "", uploadId: "image-picker-test" },
    };
    await withMountedEditor(
      async (editor) => {
        holdImageUploadPreview("image-upload-test", file, {});
        const onStorageUnavailable = vi.fn();
        let outcome: Awaited<ReturnType<typeof runImageUpload>> | undefined;
        await act(async () => {
          expect(
            ensurePendingImageUpload(editor.view, request, "image-upload-test"),
          ).toBe(true);
          outcome = await runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            attrs: { assetId: "asset-1" },
            upload: () =>
              Promise.reject(new ImageStorageUnavailableError("No storage")),
            persist: () => true,
            messages,
            onStorageUnavailable,
          });
        });

        expect(outcome?.status).toBe("stopped");
        expect(onStorageUnavailable).toHaveBeenCalledOnce();
        expect(images(editor)[0]?.attrs?.uploadId).toBeNull();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
      },
      { type: "doc", content: [{ type: "image", attrs: request.attrs }] },
    );
  });

  it("puts the block back as it was when the editor starts suggesting mid-upload", async () => {
    const oldSrc = "https://cdn.example.com/old.png";
    const request = {
      pickerId: "image-picker-test",
      position: 0,
      attrs: { src: oldSrc, alt: "", uploadId: "image-picker-test" },
    };
    await withMountedEditor(
      async (editor) => {
        holdImageUploadPreview("image-upload-test", file, {});
        const pending = deferred<string>();
        let suggesting = false;
        let done!: Promise<Awaited<ReturnType<typeof runImageUpload>>>;
        await act(async () => {
          expect(
            ensurePendingImageUpload(editor.view, request, "image-upload-test"),
          ).toBe(true);
          done = runImageUpload({
            view: editor.view,
            file,
            uploadId: "image-upload-test",
            request,
            upload: () => pending.promise,
            persist: () => true,
            isBlocked: () => suggesting,
            messages,
          });
        });

        suggesting = true;
        let outcome: Awaited<typeof done> | undefined;
        await act(async () => {
          pending.resolve(uploadedSrc);
          outcome = await done;
        });

        expect(outcome?.status).toBe("stopped");
        expect(images(editor)[0]?.attrs).toMatchObject({
          src: oldSrc,
          uploadId: null,
        });
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
      },
      { type: "doc", content: [{ type: "image", attrs: request.attrs }] },
    );
  });
});

describe("media draft persistence", () => {
  it("denies stale media side effects in Suggesting and retains ordinary callbacks", () => {
    const sideEffect = vi.fn();

    expect(runIfMediaCreationAllowed(true, sideEffect)).toBe(false);
    expect(sideEffect).not.toHaveBeenCalled();
    expect(runIfMediaCreationAllowed(false, sideEffect)).toBe(true);
    expect(sideEffect).toHaveBeenCalledTimes(1);
  });

  it("detects a media source enrichment but not unrelated media movement", () => {
    const editor = createFullEditor();
    const transactions: Transaction[] = [];
    editor.on("transaction", ({ transaction }) =>
      transactions.push(transaction),
    );

    try {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "video", attrs: { src: null } }],
      });
      editor.commands.setNodeSelection(0);
      transactions.length = 0;

      editor.commands.updateAttributes("video", {
        src: "https://cdn.example.com/flower.mp4",
      });
      expect(transactions.some(didCommitMediaSource)).toBe(true);

      transactions.length = 0;
      const paragraph = editor.schema.nodes.paragraph.create(
        null,
        editor.schema.text("Before media"),
      );
      editor.view.dispatch(editor.state.tr.insert(0, paragraph));
      expect(transactions.some(didCommitMediaSource)).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  it.each([
    ["image", "https://cdn.example.com/birds.png"],
    ["video", "https://cdn.example.com/flower.mp4"],
  ] as const)(
    "suppresses the slash %s placeholder commit until its source is set",
    (type, src) => {
      const editor = createFullEditor();
      const persisted: string[] = [];
      const querySelectorAll = (element: Element, selector: string) =>
        Element.prototype.querySelectorAll.call(element, selector);
      const querySelectorAllSpy = vi
        .spyOn(Element.prototype, "querySelectorAll")
        .mockImplementation(function (this: Element, selector: string) {
          try {
            return querySelectorAll(this, selector);
          } catch {
            const matches = selector.split(",").flatMap((part) => {
              try {
                return Array.from(querySelectorAll(this, part));
              } catch {
                return [];
              }
            });
            return matches as unknown as NodeListOf<Element>;
          }
        });
      const persistDraft = () => {
        const draft = serializeEditorDraftForPersistence(editor);
        if (draft !== null) persisted.push(draft);
      };

      try {
        document.body.appendChild(editor.view.dom);
        editor.commands.insertContent("/");
        editor.commands.setTextSelection(2);
        editor.commands.deleteRange({ from: 1, to: 2 });
        insertMediaPlaceholder(editor, type);

        if (type === "video") {
          const video = editor
            .getJSON()
            .content?.find((node) => node.type === "video");
          expect(video?.attrs?.sourcePanelOpen).toBe(true);
        }
        if (type === "image") {
          const image = editor
            .getJSON()
            .content?.find((node) => node.type === "image");
          expect(image?.attrs?.uploadId).toMatch(/^image-picker-/);
        }

        persistDraft();
        expect(persisted).toEqual([]);

        editor.commands.updateAttributes(type, { src, uploadId: null });
        persistDraft();

        expect(persisted).toHaveLength(1);
        expect(persisted[0]).toContain(src);
      } finally {
        querySelectorAllSpy.mockRestore();
        editor.view.dom.remove();
        editor.destroy();
      }
    },
  );

  it("holds a selected empty media placeholder until it has a source", () => {
    const editor = createFullEditor();

    try {
      editor.commands.setContent({
        type: "doc",
        content: [{ type: "image", attrs: { src: null, alt: "" } }],
      });
      editor.commands.setNodeSelection(0);

      expect(shouldSkipMediaDraftPersistence(editor)).toBe(true);
      expect(serializeEditorDraftForPersistence(editor)).toBeNull();

      editor.commands.updateAttributes("image", {
        src: "https://cdn.example.com/diagram.png",
      });
      expect(shouldSkipMediaDraftPersistence(editor)).toBe(false);
      expect(serializeEditorDraftForPersistence(editor)).toBe(
        "![](https://cdn.example.com/diagram.png)",
      );
    } finally {
      editor.destroy();
    }
  });

  it("holds pending drop and paste uploads even when selection moved", () => {
    const editor = createFullEditor();

    try {
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "video",
            attrs: { src: null, uploadId: "video-upload-test" },
          },
          { type: "paragraph", content: [{ type: "text", text: "After" }] },
        ],
      });
      editor.commands.setTextSelection(editor.state.doc.content.size - 1);

      expect(shouldSkipMediaDraftPersistence(editor)).toBe(true);

      editor.commands.setNodeSelection(0);
      editor.commands.updateAttributes("video", {
        src: "https://cdn.example.com/demo.mp4",
        uploadId: null,
      });
      expect(shouldSkipMediaDraftPersistence(editor)).toBe(false);
    } finally {
      editor.destroy();
    }
  });
});

function triggerTextInput(editor: Editor, text: string) {
  const { from, to } = editor.state.selection;
  let handled = false;

  editor.view.someProp("handleTextInput", (handler: any) => {
    if (handled) return true;
    handled = handler(editor.view, from, to, text) === true;
    return handled;
  });

  if (!handled) {
    insertPlainText(editor, text);
  }

  return handled;
}

function triggerKeyDown(editor: Editor, key: string) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  });
  let handled = false;

  editor.view.someProp("handleKeyDown", (handler: any) => {
    if (handled) return true;
    handled = handler(editor.view, event) === true;
    return handled;
  });

  return handled;
}

function insertPlainText(editor: Editor, text: string) {
  const { from, to } = editor.state.selection;
  editor.view.dispatch(editor.state.tr.insertText(text, from, to));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("VisualEditor markdown round-tripping", () => {
  it("renders recent edits as presence markers instead of range boxes", () => {
    const marker = getRecentEditPresenceMarkerRect(
      new DOMRect(120, 240, 680, 22),
    );

    expect(marker.left).toBe(120);
    expect(marker.top).toBe(240);
    expect(marker.width).toBe(2);
    expect(marker.height).toBe(22);
  });

  it("keeps recent edit markers visible for collapsed caret coordinates", () => {
    const marker = getRecentEditPresenceMarkerRect(new DOMRect(120, 240, 0, 0));

    expect(marker.width).toBe(2);
    expect(marker.height).toBe(18);
  });

  it("preserves intentional empty paragraphs through the real TipTap serializer", () => {
    const editor = createMarkdownEditor("A\n<empty-block/>\n<empty-block/>\nB");

    try {
      const markdown = (editor.storage as any).markdown.getMarkdown();
      const stored = serializeEditorToNfm(markdown);
      expect(stored).toBe("A\n<empty-block/>\n<empty-block/>\nB");
    } finally {
      editor.destroy();
    }
  });

  it("does not parse Notion-pulled indented bullets as a code block", () => {
    const editor = createMarkdownEditor(
      [
        "michael onboarding",
        "\t- notion doc",
        "\t- access: amplitude, fullstory, sigma, jira",
      ].join("\n"),
    );

    try {
      const json = editor.getJSON();
      expect(JSON.stringify(json)).not.toContain('"codeBlock"');
      expect(JSON.stringify(json)).toContain('"bulletList"');
    } finally {
      editor.destroy();
    }
  });

  it("renders a header row as column headers", () => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: {
        type: "doc",
        content: [
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "A" }],
                      },
                    ],
                  },
                  {
                    type: "tableHeader",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "B" }],
                      },
                    ],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "1" }],
                      },
                    ],
                  },
                  {
                    type: "tableCell",
                    content: [
                      {
                        type: "paragraph",
                        content: [{ type: "text", text: "2" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    try {
      const headers = editor.view.dom.querySelectorAll("th");
      expect(
        Array.from(headers, (cell) => [
          cell.textContent,
          cell.getAttribute("scope"),
        ]),
      ).toEqual([
        ["A", "col"],
        ["B", "col"],
      ]);
      expect(editor.view.dom.querySelectorAll("td")).toHaveLength(2);
    } finally {
      editor.destroy();
    }
  });

  it("round-trips a newly inserted empty table through canonical NFM", () => {
    const editor = createFullEditor();

    try {
      expect(
        editor.commands.insertTable({
          rows: 3,
          cols: 3,
          withHeaderRow: false,
        }),
      ).toBe(true);
      const markdown = docToNfm(editor.getJSON() as any);

      expect(markdown).toContain("<table>");
      expect(markdown.match(/<tr>/g)).toHaveLength(3);
      expect(markdown.match(/<td><\/td>/g)).toHaveLength(9);

      const restored = nfmToDoc(markdown);
      const table = restored.content.find((node) => node.type === "table");
      expect(table).toBeDefined();
      expect(table?.content).toHaveLength(3);
      expect(table?.content?.flatMap((row) => row.content ?? [])).toHaveLength(
        9,
      );
    } finally {
      editor.destroy();
    }
  });

  it("normalizes table header cells to the first row and first column only", async () => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: {
        type: "doc",
        content: [
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [{ type: "paragraph" }],
                  },
                  {
                    type: "tableHeader",
                    content: [{ type: "paragraph" }],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [{ type: "paragraph" }],
                  },
                  {
                    type: "tableHeader",
                    content: [{ type: "paragraph" }],
                  },
                ],
              },
              {
                type: "tableRow",
                content: [
                  {
                    type: "tableHeader",
                    content: [{ type: "paragraph" }],
                  },
                  {
                    type: "tableCell",
                    content: [{ type: "paragraph" }],
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    try {
      await new Promise((resolve) => setTimeout(resolve, 0));

      const table = editor.getJSON().content?.[0] as any;
      const rows = table?.content ?? [];
      expect(rows[0].content?.map((cell: any) => cell.type)).toEqual([
        "tableHeader",
        "tableHeader",
      ]);
      expect(rows[1].content?.map((cell: any) => cell.type)).toEqual([
        "tableHeader",
        "tableCell",
      ]);
      expect(rows[2].content?.map((cell: any) => cell.type)).toEqual([
        "tableHeader",
        "tableCell",
      ]);
      expect(
        editor.view.dom.querySelectorAll(".content-table-header-cell"),
      ).toHaveLength(4);
      expect(
        Array.from(editor.view.dom.querySelectorAll("th"), (cell) =>
          cell.getAttribute("scope"),
        ),
      ).toEqual(["col", "col", "row", "row"]);
    } finally {
      editor.destroy();
    }
  });

  it("renders Notion-pulled plain indents as visual indentation, not blockquotes", () => {
    const editor = createMarkdownEditor(
      ["Deck", "\tpublish vs Fusion discussion topic"].join("\n"),
    );

    try {
      const json = editor.getJSON();
      expect(JSON.stringify(json)).not.toContain('"blockquote"');
      expect(JSON.stringify(json)).toContain(
        `${VISUAL_INDENT}publish vs Fusion discussion topic`,
      );
    } finally {
      editor.destroy();
    }
  });

  it("preserves toggles, bullets, dividers, and following paragraphs", () => {
    const editor = createMarkdownEditor(
      [
        "NOW",
        "",
        "→ brent/josh needs",
        "",
        "→ → work for Milos and Nicholas - make clip",
        "",
        "<details>",
        "<summary>→ → team mtg guidance on hackathon</summary>",
        "</details>",
        "",
        "Let people test creating apps, creating agents, editing apps",
        "",
        "- Make sure works",
        "- Give some docs and guidance",
        '- Get some people testing tmrw (post in general "for brave souls")',
        "- Make sure the agent is good at telling you what makes sense and doesn't",
        "",
        "---",
        "",
        "make sure everyone has access to dispatch",
      ].join("\n"),
    );

    try {
      const json = editor.getJSON();
      const markdown = (editor.storage as any).markdown.getMarkdown();
      const stored = serializeEditorToNfm(markdown);

      expect(JSON.stringify(json)).toContain('"notionToggle"');
      expect(JSON.stringify(json)).toContain('"bulletList"');
      expect(JSON.stringify(json)).toContain('"horizontalRule"');
      expect(stored).toContain("<details>");
      expect(stored).toContain(
        "<summary>→ → team mtg guidance on hackathon</summary>",
      );
      expect(stored).toContain("</details>");
      expect(stored).toContain("- Make sure works");
      expect(stored).toContain("---\n\nmake sure everyone has access");
    } finally {
      editor.destroy();
    }
  });

  it("renders indented Notion toggle blocks as toggles instead of code", () => {
    const editor = createMarkdownEditor(
      [
        "Skill functionality",
        "\t<details>",
        "\t<summary>agents doing</summary>",
        "\t</details>",
        "Framework share skills across apps",
      ].join("\n"),
    );

    try {
      const json = editor.getJSON();
      const serializedJson = JSON.stringify(json);
      const markdown = (editor.storage as any).markdown.getMarkdown();
      const stored = serializeEditorToNfm(markdown);

      expect(serializedJson).toContain('"notionToggle"');
      expect(serializedJson).not.toContain('"codeBlock"');
      expect(json.content?.[1]?.attrs?.summary).toBe("agents doing");
      expect(json.content?.[1]?.attrs?.indent).toBe(1);
      expect(stored).toContain("\t<details>");
      expect(stored).toContain("\t<summary>agents doing</summary>");
      expect(stored).not.toContain("```");
    } finally {
      editor.destroy();
    }
  });

  it("serializes resized images with a persisted width attribute", () => {
    const editor = createFullEditor();

    try {
      editor
        .chain()
        .setContent({
          type: "doc",
          content: [
            {
              type: "image",
              attrs: {
                src: "https://example.com/diagram.png",
                alt: "Architecture diagram",
                width: 420,
              },
            },
          ],
        })
        .run();

      const markdown = (editor.storage as any).markdown.getMarkdown();
      expect(markdown).toContain(
        '<img src="https://example.com/diagram.png" alt="Architecture diagram" width="420" />',
      );
    } finally {
      editor.destroy();
    }
  });

  it("serializes resized videos with a persisted width attribute", () => {
    const editor = createFullEditor();

    try {
      editor
        .chain()
        .setContent({
          type: "doc",
          content: [
            {
              type: "video",
              attrs: {
                src: "https://example.com/demo.mp4",
                width: 640,
              },
            },
          ],
        })
        .run();

      const markdown = (editor.storage as any).markdown.getMarkdown();
      expect(markdown).toContain(
        '<video src="https://example.com/demo.mp4" controls width="640"></video>',
      );
    } finally {
      editor.destroy();
    }
  });

  it("serializes resized audio with a persisted width attribute", () => {
    const editor = createFullEditor();

    try {
      editor
        .chain()
        .setContent({
          type: "doc",
          content: [
            {
              type: "audio",
              attrs: {
                src: "https://example.com/demo.mp3",
                width: 420,
              },
            },
          ],
        })
        .run();

      const markdown = (editor.storage as any).markdown.getMarkdown();
      expect(markdown).toContain(
        '<audio src="https://example.com/demo.mp3" controls width="420"></audio>',
      );
    } finally {
      editor.destroy();
    }
  });

  it("optimistically inserts a pending image block before upload resolves", async () => {
    // The image must draw before the block takes it, which needs its node view.
    const restoreImages = pretendImagesDraw();
    const mounted = await mountVisualEditor({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
    const editor = mounted.editor;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fetchCtx: { resolve: any } = { resolve: null };
    // The mounted editor's own requests, such as its storage check, get an
    // empty answer; only the upload waits.
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        String(input).endsWith("/_agent-native/file-upload")
          ? new Promise((resolve) => {
              fetchCtx.resolve = resolve;
            })
          : Promise.resolve({ ok: true, status: 200, json: async () => ({}) }),
      ),
    );

    try {
      const file = new File(["image-bytes"], "diagram.png", {
        type: "image/png",
      });
      let uploadPromise!: Promise<void>;
      await act(async () => {
        uploadPromise = uploadAndInsertImageFiles(editor.view, [file], 0);
      });

      let json = editor.getJSON();
      let imageNode = json.content?.find((node) => node.type === "image");
      expect(imageNode?.attrs?.src).toBeNull();
      expect(imageNode?.attrs?.uploadId).toMatch(/^image-upload-/);

      await act(async () => {
        fetchCtx.resolve?.({
          ok: true,
          status: 201,
          json: async () => ({ url: "https://cdn.example.com/diagram.png" }),
        });
        await uploadPromise;
      });

      json = editor.getJSON();
      imageNode = json.content?.find((node) => node.type === "image");
      expect(imageNode?.attrs?.src).toBe("https://cdn.example.com/diagram.png");
      expect(imageNode?.attrs?.uploadId).toBeNull();
    } finally {
      await mounted.dispose();
      restoreImages();
    }
  });

  it("optimistically inserts a pending video block before upload resolves", async () => {
    const editor = createFullEditor();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fetchCtx: { resolve: any } = { resolve: null };
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((resolve) => {
            fetchCtx.resolve = resolve;
          }),
      ),
    );

    try {
      document.body.append(editor.view.dom);
      const file = new File(["video-bytes"], "demo.mp4", {
        type: "video/mp4",
      });
      const uploadPromise = uploadAndInsertVideoFiles(editor.view, [file], 1);

      let json = editor.getJSON();
      let videoNode = json.content?.find((node) => node.type === "video");
      expect(videoNode?.attrs?.src).toBeNull();
      expect(videoNode?.attrs?.uploadId).toMatch(/^video-upload-/);

      fetchCtx.resolve?.({
        ok: true,
        status: 201,
        json: async () => ({ url: "https://cdn.example.com/demo.mp4" }),
      });
      await uploadPromise;

      json = editor.getJSON();
      videoNode = json.content?.find((node) => node.type === "video");
      expect(videoNode?.attrs?.src).toBe("https://cdn.example.com/demo.mp4");
      expect(videoNode?.attrs?.uploadId).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("optimistically inserts a pending audio block before upload resolves", async () => {
    const editor = createFullEditor();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fetchCtx: { resolve: any } = { resolve: null };
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((resolve) => {
            fetchCtx.resolve = resolve;
          }),
      ),
    );

    try {
      document.body.append(editor.view.dom);
      const file = new File(["audio-bytes"], "demo.mp3", {
        type: "audio/mpeg",
      });
      const uploadPromise = uploadAndInsertAudioFiles(editor.view, [file], 1);

      let json = editor.getJSON();
      let audioNode = json.content?.find((node) => node.type === "audio");
      expect(audioNode?.attrs?.src).toBeNull();
      expect(audioNode?.attrs?.uploadId).toMatch(/^audio-upload-/);

      fetchCtx.resolve?.({
        ok: true,
        status: 201,
        json: async () => ({ url: "https://cdn.example.com/demo.mp3" }),
      });
      await uploadPromise;

      json = editor.getJSON();
      audioNode = json.content?.find((node) => node.type === "audio");
      expect(audioNode?.attrs?.src).toBe("https://cdn.example.com/demo.mp3");
      expect(audioNode?.attrs?.uploadId).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it("creates a collaborative empty doc without recursive block filling", () => {
    const ydoc = new Y.Doc();
    const awareness = new Awareness(ydoc);
    const schema = getSchema(
      createVisualEditorExtensions({
        ydoc,
        localAwareness: awareness,
        user: { name: "Test User", color: "#60a5fa" },
      }),
    );

    try {
      const blockTypes = Object.values(schema.nodes)
        .filter((nodeType) => nodeType.spec.group === "block")
        .map((nodeType) => nodeType.name);

      expect(blockTypes[0]).toBe("paragraph");
      expect(schema.topNodeType.createAndFill()?.type.name).toBe("doc");
    } finally {
      awareness.destroy();
      ydoc.destroy();
    }
  });

  it("seeds saved SQL content over a semantically empty collab fragment", () => {
    expect(
      shouldSeedCollaborativeContent({
        content: "Saved body",
        currentMarkdown: "<empty-block/>",
        fragmentLength: 1,
      }),
    ).toBe(true);
    expect(
      shouldSeedCollaborativeContent({
        content: "Saved body",
        currentMarkdown: "Live body",
        fragmentLength: 1,
      }),
    ).toBe(false);
    expect(
      shouldSeedCollaborativeContent({
        content: "",
        currentMarkdown: "",
        fragmentLength: 1,
      }),
    ).toBe(false);
  });

  it.each([
    "",
    " \n\t ",
    "<empty-block/>",
    "<empty-block/>\n<empty-block/>",
    " \n<empty-block/>\n\t\n<empty-block/> ",
  ])("does not seed semantically empty SQL content: %s", (content) => {
    expect(
      shouldSeedCollaborativeContent({
        content,
        currentMarkdown: "",
        fragmentLength: 0,
      }),
    ).toBe(false);
  });

  it("hydrates a zero-child collaborative Toggle without an invalid TextSelection warning", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    let root = createRoot(container);
    const ydoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const content = [
      "<details open>",
      "<summary>Parent</summary>",
      "</details>",
      "",
      "After",
    ].join("\n");
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const renderEditor = () =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              content,
              contentUpdatedAt: "2026-08-14T12:00:00.000Z",
              onChange: () => {},
              ydoc,
              collabSynced: true,
              editable: true,
            }),
          ),
        ),
      );

    try {
      act(() => root.render(renderEditor()));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      act(() => root.unmount());
      root = createRoot(container);

      act(() => root.render(renderEditor()));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(
        warning.mock.calls.some((args) =>
          args.some((arg) =>
            String(arg).includes(
              "TextSelection endpoint not pointing into a node with inline content",
            ),
          ),
        ),
      ).toBe(false);
      expect(
        container.querySelector<HTMLInputElement>(".content-toggle__summary")
          ?.value,
      ).toBe("Parent");
    } finally {
      await act(async () => root.unmount());
      warning.mockRestore();
      queryClient.clear();
      ydoc.destroy();
      container.remove();
    }
  });

  // The server half of adopting a newer saved body, for one editor: it takes
  // the editor's proposal as the live doc and returns it.
  const fakeSnapshotAdoptionServer = () =>
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const proposal =
        String(input).includes("adopt-document-snapshot") &&
        typeof init?.body === "string"
          ? /"adoptionUpdateBase64":"([^"]+)"/.exec(init.body)?.[1]
          : undefined;
      return new Response(
        JSON.stringify(
          proposal ? { status: "adopted", stateBase64: proposal } : {},
        ),
        { headers: { "content-type": "application/json" } },
      );
    });

  it("5.2: suppresses late 503 toast after unmount, clears on terminal 403, and clears on revision supersession", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const onChange = vi.fn();
    let toastSeq = 0;
    const errorSpy = vi
      .spyOn(toast, "error")
      .mockImplementation(() => `backup-toast-${++toastSeq}`);
    const dismissSpy = vi
      .spyOn(toast, "dismiss")
      .mockImplementation((id) => id ?? "");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const seedEditor = createMarkdownEditor("Live unsaved text");
    const seeded = prosemirrorToYDoc(seedEditor.state.doc, "default");
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(seeded));
    seeded.destroy();
    seedEditor.destroy();

    type PendingRes = { resolve: (res: Response) => void };
    const pendingAdopts: PendingRes[] = [];
    let nextResponses: Array<() => Response> = [];
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        if (!String(input).includes("adopt-document-snapshot")) {
          return new Response(JSON.stringify({}), {
            headers: { "content-type": "application/json" },
          });
        }
        const canned = nextResponses.shift();
        if (canned) return canned();
        return await new Promise<Response>((resolve) => {
          pendingAdopts.push({ resolve });
        });
      });

    const renderDoc = (
      docId: string,
      rev: string,
      body: string,
      updatedAt: string,
    ) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              key: docId,
              documentId: docId,
              content: body,
              contentUpdatedAt: updatedAt,
              contentRevision: rev,
              onChange,
              ydoc,
              collabSynced: true,
              editable: true,
            }),
          ),
        ),
      );

    try {
      // Case 1: 503 followed by terminal 403 clears the toast
      nextResponses = [
        () =>
          new Response(
            JSON.stringify({
              error: "backup failed",
              errorCode: "history_backup_failed",
            }),
            { status: 503, headers: { "content-type": "application/json" } },
          ),
        () =>
          new Response(
            JSON.stringify({ error: "Forbidden", errorCode: "forbidden" }),
            { status: 403, headers: { "content-type": "application/json" } },
          ),
      ];
      await act(async () => {
        root.render(
          renderDoc(
            "doc-52-a",
            "body:2:rev2",
            "Server v2",
            "2026-12-25T20:00:00.000Z",
          ),
        );
      });
      await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledTimes(1), {
        timeout: 4_000,
      });
      await vi.waitFor(
        () => expect(dismissSpy).toHaveBeenCalledWith("backup-toast-1"),
        { timeout: 5_000 },
      );

      // Case 2: Revision supersession during backoff clears old toast
      errorSpy.mockClear();
      dismissSpy.mockClear();
      nextResponses = [
        () =>
          new Response(
            JSON.stringify({
              error: "backup failed",
              errorCode: "history_backup_failed",
            }),
            { status: 503, headers: { "content-type": "application/json" } },
          ),
      ];
      await act(async () => {
        root.render(
          renderDoc(
            "doc-52-b",
            "body:3:rev3",
            "Server v3",
            "2026-12-25T20:01:00.000Z",
          ),
        );
      });
      await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledTimes(1), {
        timeout: 4_000,
      });
      await act(async () => {
        root.render(
          renderDoc(
            "doc-52-b",
            "body:4:rev4",
            "Server v4",
            "2026-12-25T20:02:00.000Z",
          ),
        );
      });
      expect(dismissSpy).toHaveBeenCalledWith("backup-toast-2");

      // Case 3: Late 503 resolving AFTER unmount must NOT create a new toast
      errorSpy.mockClear();
      dismissSpy.mockClear();
      pendingAdopts.length = 0;
      nextResponses = [];
      await act(async () => {
        root.render(
          renderDoc(
            "doc-52-c",
            "body:5:rev5",
            "Server v5",
            "2026-12-25T20:03:00.000Z",
          ),
        );
      });
      await vi.waitFor(
        () => expect(pendingAdopts.length).toBeGreaterThanOrEqual(1),
        {
          timeout: 4_000,
        },
      );
      await act(async () => {
        root.unmount();
      });
      await act(async () => {
        pendingAdopts.shift()?.resolve(
          new Response(
            JSON.stringify({
              error: "backup failed late",
              errorCode: "history_backup_failed",
            }),
            { status: 503, headers: { "content-type": "application/json" } },
          ),
        );
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(errorSpy).toHaveBeenCalledTimes(0);
    } finally {
      fetchSpy.mockRestore();
      errorSpy.mockRestore();
      dismissSpy.mockRestore();
      warnSpy.mockRestore();
      queryClient.clear();
      ydoc.destroy();
      container.remove();
    }
  });

  it.each([
    ["once it is sent", [true], false],
    ["once a later try sends it", [false, true], false],
    ["although it can't be sent anymore", [false], true],
  ])(
    "asks to take a saved body in after this tab's typing, %s",
    async (_, flushes, refused) => {
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      const ydoc = new Y.Doc();
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const seedEditor = createMarkdownEditor("Typed here");
      const seeded = prosemirrorToYDoc(seedEditor.state.doc, "default");
      Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(seeded));
      seeded.destroy();
      seedEditor.destroy();
      const vector = Buffer.from(Y.encodeStateVector(ydoc)).toString("base64");
      const steps: string[] = [];
      const answers = [...flushes];
      const flushCollabUpdates = vi.fn(async () => {
        const sent = answers.shift() ?? true;
        steps.push(sent ? "sent" : "not sent");
        return sent;
      });
      const requests: Array<Record<string, unknown>> = [];
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async (input, init) => {
          if (
            String(input).includes("adopt-document-snapshot") &&
            typeof init?.body === "string"
          ) {
            steps.push("asked");
            const request = JSON.parse(init.body);
            requests.push(request);
            return new Response(
              JSON.stringify({
                status: "adopted",
                stateBase64: request.adoptionUpdateBase64,
              }),
              { headers: { "content-type": "application/json" } },
            );
          }
          return new Response("{}", {
            headers: { "content-type": "application/json" },
          });
        });
      try {
        await act(async () => {
          root.render(
            createElement(
              MemoryRouter,
              null,
              createElement(
                TooltipProviderWithoutChildren,
                { delayDuration: 0 },
                createElement(
                  QueryClientProvider,
                  { client: queryClient },
                  createElement(VisualEditor, {
                    documentId: "typing-first",
                    content: "Saved elsewhere",
                    contentUpdatedAt: "2026-12-25T20:00:00.000Z",
                    contentRevision: "body:2:rev2",
                    onChange: vi.fn(),
                    ydoc,
                    collabSynced: true,
                    editable: true,
                    flushCollabUpdates,
                    collabUpdatesRefused: refused,
                  }),
                ),
              ),
            ),
          );
        });
        await vi.waitFor(() => expect(requests).toHaveLength(1), {
          timeout: 6_000,
        });
        expect(steps).toEqual([
          ...flushes.map((sent) => (sent ? "sent" : "not sent")),
          "asked",
        ]);
        expect(requests[0]).toMatchObject({
          revision: "body:2:rev2",
          mergeOnServer: "first",
        });
        expect(requests[0]?.editorStateVectorBase64).toBe(
          refused ? undefined : vector,
        );
      } finally {
        await act(async () => root.unmount());
        fetchSpy.mockRestore();
        queryClient.clear();
        ydoc.destroy();
        container.remove();
      }
    },
  );

  it("shows history_backup_failed toast once across retries, dismisses on success, and stays silent for other 503s", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const onChange = vi.fn();
    const errorSpy = vi.spyOn(toast, "error").mockReturnValue("backup-toast-1");
    const dismissSpy = vi
      .spyOn(toast, "dismiss")
      .mockImplementation((id) => id ?? "");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const seedEditor = createMarkdownEditor("Live unsaved text");
    const seeded = prosemirrorToYDoc(seedEditor.state.doc, "default");
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(seeded));
    seeded.destroy();
    seedEditor.destroy();

    let adoptAttempts = 0;
    let mode: "backup-fail" | "generic-503" = "backup-fail";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        if (!String(input).includes("adopt-document-snapshot")) {
          return new Response(JSON.stringify({}), {
            headers: { "content-type": "application/json" },
          });
        }
        adoptAttempts += 1;
        if (mode === "backup-fail" && adoptAttempts <= 2) {
          return new Response(
            JSON.stringify({
              error:
                "We couldn't back up your latest text, so the newer version isn't shown yet. Your text is still here. We'll keep trying.",
              errorCode: "history_backup_failed",
            }),
            { status: 503, headers: { "content-type": "application/json" } },
          );
        }
        if (mode === "generic-503") {
          return new Response(
            JSON.stringify({
              error: "Temporary upstream 503",
              errorCode: "service_unavailable",
            }),
            { status: 503, headers: { "content-type": "application/json" } },
          );
        }
        const proposal =
          typeof init?.body === "string"
            ? /"adoptionUpdateBase64":"([^"]+)"/.exec(init.body)?.[1]
            : undefined;
        return new Response(
          JSON.stringify(
            proposal ? { status: "adopted", stateBase64: proposal } : {},
          ),
          { headers: { "content-type": "application/json" } },
        );
      });

    const renderWith = (rev: string, body: string, updatedAt: string) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              key: "doc-r1",
              documentId: "doc-r1",
              content: body,
              contentUpdatedAt: updatedAt,
              contentRevision: rev,
              onChange,
              ydoc,
              collabSynced: true,
              editable: true,
            }),
          ),
        ),
      );

    try {
      await act(async () => {
        root.render(
          renderWith(
            "body:1:r1",
            "Live unsaved text",
            "2026-12-25T10:00:00.000Z",
          ),
        );
      });
      // Trigger snapshot adoption for a newer saved body -> attempts 1 & 2 fail with history_backup_failed, attempt 3 succeeds!
      await act(async () => {
        root.render(
          renderWith(
            "body:2:r2",
            "Restored older text",
            "2026-12-25T10:01:00.000Z",
          ),
        );
      });
      await vi.waitFor(
        () => {
          expect(adoptAttempts).toBeGreaterThanOrEqual(2);
          expect(errorSpy).toHaveBeenCalledTimes(1);
        },
        { timeout: 10_000 },
      );
      expect(errorSpy).toHaveBeenCalledWith(
        "We couldn't back up your latest text, so the newer version isn't shown yet. Your text is still here. We'll keep trying.",
        { duration: Infinity },
      );
      // Wait for retry #3 to succeed and dismiss the toast.
      await vi.waitFor(
        () => {
          expect(adoptAttempts).toBeGreaterThanOrEqual(3);
          expect(dismissSpy).toHaveBeenCalledWith("backup-toast-1");
        },
        { timeout: 10_000 },
      );

      // Part 2: generic 503 (without history_backup_failed) must NOT show the toast, and live stays unchanged.
      errorSpy.mockClear();
      mode = "generic-503";
      const attemptsBefore = adoptAttempts;
      await act(async () => {
        root.render(
          renderWith(
            "body:3:r3",
            "Another newer text",
            "2026-12-25T10:02:00.000Z",
          ),
        );
      });
      await vi.waitFor(
        () => {
          expect(adoptAttempts).toBeGreaterThan(attemptsBefore);
        },
        { timeout: 10_000 },
      );
      expect(errorSpy).toHaveBeenCalledTimes(0);
    } finally {
      await act(async () => {
        root.unmount();
      });
      fetchSpy.mockRestore();
      errorSpy.mockRestore();
      dismissSpy.mockRestore();
      warnSpy.mockRestore();
      queryClient.clear();
      ydoc.destroy();
      container.remove();
    }
  });

  it("keeps exact A restored after a recent A-to-B edit with a trailing empty block", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const nextDocumentYdoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const onChange = vi.fn();
    const draftBWithTrailingEmpty = "Draft B body\n<empty-block/>";
    let controller: VisualEditorHistoryController | null = null;

    const seedYdoc = (target: Y.Doc, content: string) => {
      const seedEditor = createMarkdownEditor(content);
      const seeded = prosemirrorToYDoc(seedEditor.state.doc, "default");
      Y.applyUpdate(target, Y.encodeStateAsUpdate(seeded));
      seeded.destroy();
      seedEditor.destroy();
    };
    seedYdoc(ydoc, "Draft A body");
    seedYdoc(nextDocumentYdoc, "Older Page B body");

    const renderEditor = (
      documentId: string,
      content: string,
      contentUpdatedAt: string,
      contentRevision: string,
      activeYdoc = ydoc,
    ) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              key: documentId,
              documentId,
              content,
              contentUpdatedAt,
              contentRevision,
              onChange,
              ydoc: activeYdoc,
              collabSynced: true,
              editable: true,
              onHistoryControllerChange: (next) => {
                controller = next;
              },
            }),
          ),
        ),
      );

    mockSelectionSync("page-a");
    const adoptionServer = fakeSnapshotAdoptionServer();
    try {
      act(() => {
        root.render(
          renderEditor(
            "page-a",
            "Draft A body",
            "2026-09-08T14:00:00.000Z",
            "revision-a",
          ),
        );
      });
      await vi.waitFor(() => {
        expect(controller).not.toBeNull();
        expect(container.querySelector(".content-editor")?.textContent).toBe(
          "Draft A body",
        );
      });
      onChange.mockClear();

      const editorElement =
        container.querySelector<HTMLElement>(".content-editor");
      const mountedEditor = (editorElement as HTMLElement & { editor?: Editor })
        .editor;
      expect(mountedEditor).toBeDefined();
      editorElement!.focus();
      editorElement!.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          data: "Draft B body",
          inputType: "insertText",
        }),
      );
      act(() => {
        const to = mountedEditor!.state.doc.content.size - 1;
        mountedEditor!.view.dispatch(
          mountedEditor!.state.tr.insertText("Draft B body", 1, to),
        );
        const paragraph = mountedEditor!.schema.nodes.paragraph.create();
        mountedEditor!.view.dispatch(
          mountedEditor!.state.tr.insert(
            mountedEditor!.state.doc.content.size,
            paragraph,
          ),
        );
      });
      await vi.waitFor(() => {
        expect(onChange).toHaveBeenLastCalledWith(draftBWithTrailingEmpty);
      });
      act(() => {
        root.render(
          renderEditor(
            "page-a",
            draftBWithTrailingEmpty,
            "2026-09-08T14:00:01.000Z",
            "revision-b",
          ),
        );
      });
      onChange.mockClear();

      let applied = false;
      act(() => {
        applied = controller!.replaceWithAuthoritativeContent({
          content: "Draft A body",
          contentUpdatedAt: "2026-09-08T14:00:02.000Z",
          contentRevision: "revision-restored-a",
        });
        root.render(
          renderEditor(
            "page-a",
            "Draft A body",
            "2026-09-08T14:00:02.000Z",
            "revision-restored-a",
          ),
        );
      });

      expect(applied).toBe(true);
      expect(container.querySelector(".content-editor")?.textContent).toBe(
        "Draft A body",
      );
      expect(docToNfm(mountedEditor!.getJSON() as any)).toBe("Draft A body");

      act(() => {
        root.render(
          renderEditor(
            "page-a",
            draftBWithTrailingEmpty,
            "2026-09-08T14:00:01.000Z",
            "revision-b",
          ),
        );
      });
      await act(() => waitForDeferredCallback());
      expect(container.querySelector(".content-editor")?.textContent).toBe(
        "Draft A body",
      );
      expect(onChange).not.toHaveBeenCalled();

      editorElement!.blur();
      act(() => {
        root.render(
          renderEditor(
            "page-a",
            "Newer C body",
            "2026-09-08T14:00:03.000Z",
            "revision-c",
          ),
        );
      });
      await vi.waitFor(() => {
        expect(container.querySelector(".content-editor")?.textContent).toBe(
          "Newer C body",
        );
      });

      act(() => {
        root.render(
          renderEditor(
            "page-a",
            draftBWithTrailingEmpty,
            "2026-09-08T14:00:01.000Z",
            "revision-b",
          ),
        );
      });
      await act(() => waitForDeferredCallback());
      expect(container.querySelector(".content-editor")?.textContent).toBe(
        "Newer C body",
      );
      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        controller!.undo();
      });
      expect(container.querySelector(".content-editor")?.textContent).toBe(
        "Newer C body",
      );
      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        root.render(
          renderEditor(
            "page-b",
            "Older Page B body",
            "2026-09-08T13:00:00.000Z",
            "revision-page-b",
            nextDocumentYdoc,
          ),
        );
      });
      await vi.waitFor(() => {
        expect(container.querySelector(".content-editor")?.textContent).toBe(
          "Older Page B body",
        );
      });
    } finally {
      adoptionServer.mockRestore();
      await act(async () => root.unmount());
      queryClient.clear();
      ydoc.destroy();
      nextDocumentYdoc.destroy();
      container.remove();
    }
  });

  it("keeps adjacent NFM blocks separate in collaborative external reconciles", () => {
    const editor = createFullEditor();
    const incoming = [
      "→ → slack questions",
      '\tmuch simpler "what"',
      "\twhat is it and how different from other app builders",
      "\twhen to engage prospects",
    ].join("\n");

    try {
      const parsed = parseNfmForCollabReconcile(editor, incoming);

      expect(parsed).not.toBeNull();
      expect(parsed?.childCount).toBe(4);
      expect(
        Array.from(
          { length: parsed?.childCount ?? 0 },
          (_, index) => parsed?.child(index).textContent,
        ),
      ).toEqual([
        "→ → slack questions",
        'much simpler "what"',
        "what is it and how different from other app builders",
        "when to engage prospects",
      ]);
    } finally {
      editor.destroy();
    }
  });

  it("uses the NFM parser when a newer SQL snapshot reconciles into a live Y.Doc", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    let root = createRoot(container);
    const ydoc = new Y.Doc();
    const incoming = [
      "→ → slack questions",
      '\tmuch simpler "what"',
      "\twhat is it and how different from other app builders",
      "\twhen to engage prospects",
    ].join("\n");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const emitted: string[] = [];
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const renderEditor = (content: string, contentUpdatedAt: string) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          TooltipProviderWithoutChildren,
          { delayDuration: 0 },
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(VisualEditor, {
              content,
              contentUpdatedAt,
              onChange: (markdown) => emitted.push(markdown),
              ydoc,
              collabSynced: true,
              editable: true,
            }),
          ),
        ),
      );

    const editorParagraphs = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(".content-editor > p"),
        (node) => node.textContent,
      );
    const waitForParagraphs = (expected: string[]) =>
      vi.waitFor(
        () => {
          expect(editorParagraphs()).toEqual(expected);
        },
        { timeout: 5000, interval: 20 },
      );

    try {
      act(() => {
        root.render(renderEditor(incoming, "2026-07-09T19:59:59.000Z"));
      });
      await act(() =>
        waitForParagraphs([
          "→ → slack questions",
          'much simpler "what"',
          "what is it and how different from other app builders",
          "when to engage prospects",
        ]),
      );
      act(() => root.unmount());
      root = createRoot(container);

      act(() => {
        root.render(
          renderEditor("Initial local block", "2026-07-09T20:00:00.000Z"),
        );
      });
      await act(() => waitForParagraphs(["Initial local block"]));

      act(() => {
        root.render(renderEditor(incoming, "2026-07-09T20:00:01.000Z"));
      });
      await act(() =>
        waitForParagraphs([
          "→ → slack questions",
          'much simpler "what"',
          "what is it and how different from other app builders",
          "when to engage prospects",
        ]),
      );
      expect(emitted).not.toContain("<empty-block/>");
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      ydoc.destroy();
      container.remove();
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }
  });

  it("renders fifth- and sixth-level headings in the collaborative editor", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    try {
      act(() => {
        root.render(
          createElement(
            MemoryRouter,
            null,
            createElement(
              TooltipProvider,
              null,
              createElement(
                QueryClientProvider,
                { client: queryClient },
                createElement(VisualEditor, {
                  content: "##### Verification note\n###### Final edge",
                  contentUpdatedAt: "2026-07-14T00:00:00.000Z",
                  onChange: () => {},
                  ydoc,
                  collabSynced: true,
                  editable: true,
                }),
              ),
            ),
          ),
        );
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(container.querySelector("h5")?.textContent).toBe(
        "Verification note",
      );
      expect(container.querySelector("h6")?.textContent).toBe("Final edge");
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      ydoc.destroy();
      container.remove();
    }
  });

  it("mounts a fenced code block in the collaborative editor", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    try {
      act(() => {
        root.render(
          createElement(
            MemoryRouter,
            null,
            createElement(
              TooltipProvider,
              null,
              createElement(
                QueryClientProvider,
                { client: queryClient },
                createElement(VisualEditor, {
                  content: "```ts\nconst answer = 42\n```",
                  contentUpdatedAt: "2026-07-24T00:00:00.000Z",
                  onChange: () => {},
                  ydoc,
                  collabSynced: true,
                  editable: true,
                }),
              ),
            ),
          ),
        );
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(
        container.querySelector("pre.content-code-block code")?.textContent,
      ).toBe("const answer = 42");
    } finally {
      await act(async () => root.unmount());
      queryClient.clear();
      ydoc.destroy();
      container.remove();
    }
  });

  it("does not clear awareness owned by the shared collab connection on unmount", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const ydoc = new Y.Doc();
    const awareness = new Awareness(ydoc);
    const queryClient = new QueryClient();
    const actEnvironment = globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    const user = {
      name: "Awareness Owner",
      email: "awareness-owner@example.com",
      color: "#60a5fa",
    };

    try {
      act(() => {
        root.render(
          createElement(
            MemoryRouter,
            null,
            createElement(
              TooltipProvider,
              null,
              createElement(
                QueryClientProvider,
                { client: queryClient },
                createElement(VisualEditor, {
                  content: "Shared awareness body",
                  contentUpdatedAt: "2026-07-09T20:00:00.000Z",
                  onChange: () => {},
                  ydoc,
                  collabSynced: true,
                  awareness,
                  user,
                  editable: true,
                }),
              ),
            ),
          ),
        );
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(awareness.getLocalState()?.user).toMatchObject({
        email: user.email,
      });

      act(() => root.unmount());

      expect(awareness.getLocalState()?.user).toMatchObject({
        email: user.email,
      });
    } finally {
      queryClient.clear();
      awareness.destroy();
      ydoc.destroy();
      container.remove();
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }
  });

  it("does not apply stale SQL snapshots over live collaborative edits", () => {
    expect(
      shouldApplyExternalContentSync({
        docChanged: false,
        content: "Older collaborator snapshot",
        lastEmittedMarkdown: "Merged live content",
        currentMarkdown: "Merged live content",
        nextMarkdown: "Older collaborator snapshot",
        contentUpdatedAt: "2026-05-29T10:00:00.000Z",
        lastAppliedUpdatedAt: "2026-05-29T10:01:00.000Z",
        isLeadClient: true,
        editorFocused: false,
        lastTypedAt: 0,
        now: 10_000,
      }),
    ).toBe(false);
  });

  it("rejects a ghost empty transition over a rich saved body", () => {
    expect(
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: "<empty-block/>",
        userInitiated: false,
      }),
    ).toBe(false);
  });

  it("allows a deliberate user clear over a rich saved body", () => {
    expect(
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: "<empty-block/>",
        userInitiated: true,
      }),
    ).toBe(true);
  });

  it("rejects an empty preview remount emission when the render snapshot is also empty", () => {
    expect(
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: "<empty-block/>",
        userInitiated: false,
      }),
    ).toBe(false);
  });

  it("allows an intentional clear even when an empty remount snapshot is visible", () => {
    expect(
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: "<empty-block/>",
        userInitiated: true,
      }),
    ).toBe(true);
  });

  it("keeps a retained rich preview controller clean across an empty remount, then permits a deliberate clear", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const controller = createPreviewDocumentSaveController({
      documentId: "builder-preview-remount",
      initial: {
        title: "Quiet Comet",
        content: "Persisted rich Builder body",
      },
      save,
      debounceMs: 0,
    });

    const ghostEmpty = "<empty-block/>";
    if (
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: ghostEmpty,
        userInitiated: false,
      })
    ) {
      controller.changeContent(ghostEmpty);
    }
    await controller.flush();

    expect(controller.pending.content).toBe("Persisted rich Builder body");
    expect(save).not.toHaveBeenCalled();

    if (
      shouldPersistEffectivelyEmptyEditorUpdate({
        nextContent: ghostEmpty,
        userInitiated: true,
      })
    ) {
      controller.changeContent(ghostEmpty);
    }
    await controller.flush();

    expect(save).toHaveBeenCalledExactlyOnceWith(
      "builder-preview-remount",
      {
        title: "Quiet Comet",
        content: ghostEmpty,
      },
      {
        title: "Quiet Comet",
        content: "Persisted rich Builder body",
      },
    );
  });

  it("applies newer external sync through the lead client", () => {
    expect(
      shouldApplyExternalContentSync({
        docChanged: false,
        content: "Pulled from Notion",
        lastEmittedMarkdown: "Local editor state",
        currentMarkdown: "Local editor state",
        nextMarkdown: "Pulled from Notion",
        contentUpdatedAt: "2026-05-29T10:02:00.000Z",
        lastAppliedUpdatedAt: "2026-05-29T10:01:00.000Z",
        isLeadClient: true,
        editorFocused: false,
        lastTypedAt: 0,
        now: 10_000,
      }),
    ).toBe(true);
  });

  it("still applies external content before collaborative edits begin", () => {
    expect(
      shouldApplyExternalContentSync({
        docChanged: false,
        content: "Pulled from Notion",
        lastEmittedMarkdown: "",
        currentMarkdown: "Saved body",
        nextMarkdown: "Pulled from Notion",
        contentUpdatedAt: "2026-05-29T10:00:00.000Z",
        lastAppliedUpdatedAt: null,
        isLeadClient: true,
        editorFocused: false,
        lastTypedAt: 0,
        now: 10_000,
      }),
    ).toBe(true);
  });

  it("labels empty quote blocks with the quote placeholder", () => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: {
        type: "doc",
        content: [
          {
            type: "blockquote",
            content: [{ type: "paragraph" }],
          },
        ],
      },
    });

    try {
      editor.commands.setTextSelection(2);
      expect(
        editor.view.dom
          .querySelector("blockquote p")
          ?.getAttribute("data-placeholder"),
      ).toBe("Empty quote");
    } finally {
      editor.destroy();
    }
  });

  it("only shows the Notion empty-line placeholder while the editor is focused", () => {
    const editor = createFullEditor();
    let editorFocused = false;
    Object.defineProperty(editor, "isFocused", {
      configurable: true,
      get: () => editorFocused,
    });

    try {
      editor.commands.setTextSelection(1);
      expect(
        editor.view.dom.querySelector("p")?.getAttribute("data-placeholder"),
      ).toBe("");

      editorFocused = true;
      editor.commands.setTextSelection(1);

      expect(
        editor.view.dom.querySelector("p")?.getAttribute("data-placeholder"),
      ).toBe("Press ‘/’ for commands");

      editorFocused = false;
      editor.commands.setTextSelection(1);
      expect(
        editor.view.dom.querySelector("p")?.getAttribute("data-placeholder"),
      ).toBe("");
    } finally {
      editor.destroy();
    }
  });

  it("keeps the empty-line placeholder on only the focused block", () => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: {
        type: "doc",
        content: [
          { type: "paragraph" },
          { type: "paragraph" },
          { type: "paragraph" },
        ],
      },
    });

    const placeholderParagraphs = () =>
      Array.from(editor.view.dom.querySelectorAll("p"))
        .map((paragraph, index) => ({ paragraph, index }))
        .filter(
          ({ paragraph }) =>
            paragraph.getAttribute("data-placeholder") ===
            "Press ‘/’ for commands",
        )
        .map(({ index }) => index);

    try {
      editor.commands.setTextSelection(1);
      expect(placeholderParagraphs()).toEqual([]);

      editor.view.dom.dispatchEvent(new FocusEvent("focus"));
      expect(placeholderParagraphs()).toEqual([0]);

      editor.commands.setTextSelection(3);
      expect(placeholderParagraphs()).toEqual([1]);

      editor.commands.setTextSelection(5);
      expect(placeholderParagraphs()).toEqual([2]);

      editor.commands.setTextSelection(3);
      expect(placeholderParagraphs()).toEqual([1]);

      editor.commands.setTextSelection(1);
      expect(placeholderParagraphs()).toEqual([0]);

      editor.view.dom.dispatchEvent(new FocusEvent("blur"));
      expect(placeholderParagraphs()).toEqual([]);

      editor.view.dom.dispatchEvent(new FocusEvent("focus"));
      expect(placeholderParagraphs()).toEqual([0]);
    } finally {
      editor.destroy();
    }
  });

  it.each([4, 5, 6] as const)("round-trips heading %s blocks", (level) => {
    const editor = new Editor({
      extensions: createVisualEditorExtensions(),
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level },
            content: [{ type: "text", text: "A precise subheading" }],
          },
        ],
      },
    });

    try {
      const json = editor.getJSON();
      expect(json.content?.[0]).toMatchObject({
        type: "heading",
        attrs: { level },
        content: [{ type: "text", text: "A precise subheading" }],
      });
      const marker = "#".repeat(level);
      expect(docToNfm(json as any)).toBe(`${marker} A precise subheading`);
      expect(
        serializeEditorToNfm((editor.storage as any).markdown.getMarkdown()),
      ).toBe(`${marker} A precise subheading`);
      expect(editor.view.dom.querySelector(`h${level}`)?.textContent).toBe(
        "A precise subheading",
      );
    } finally {
      editor.destroy();
    }
  });

  it.each(['"', "|"])(
    "turns %s plus space into a block quote shortcut",
    (marker) => {
      const editor = createFullEditor();

      try {
        expect(triggerTextInput(editor, marker)).toBe(false);
        expect(triggerTextInput(editor, " ")).toBe(true);
        expect(editor.getJSON().content?.[0]).toMatchObject({
          type: "blockquote",
          content: [{ type: "paragraph" }],
        });
      } finally {
        editor.destroy();
      }
    },
  );

  it("moves focus to the title from an empty first body line", async () => {
    let joinedText: string | null = null;
    const editor = new Editor({
      extensions: createVisualEditorExtensions({
        onJoinTitle: (text) => {
          joinedText = text;
        },
      }),
      content: {
        type: "doc",
        content: [
          { type: "paragraph" },
          {
            type: "paragraph",
            content: [{ type: "text", text: "But lately" }],
          },
        ],
      },
    });

    try {
      editor.commands.setTextSelection(1);

      expect(triggerKeyDown(editor, "Backspace")).toBe(true);
      await waitForDeferredCallback();
      expect(joinedText).toBe("");
      expect(editor.getJSON()).toMatchObject({
        type: "doc",
        content: [
          { type: "paragraph" },
          {
            type: "paragraph",
            content: [{ type: "text", text: "But lately" }],
          },
        ],
      });
    } finally {
      editor.destroy();
    }
  });

  it("moves focus to the title when deleting the only empty body line", async () => {
    let joinedText: string | null = null;
    const editor = new Editor({
      extensions: createVisualEditorExtensions({
        onJoinTitle: (text) => {
          joinedText = text;
        },
      }),
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });

    try {
      editor.commands.setTextSelection(1);

      expect(triggerKeyDown(editor, "Delete")).toBe(true);
      await waitForDeferredCallback();
      expect(joinedText).toBe("");
      expect(editor.getJSON()).toMatchObject({
        type: "doc",
        content: [{ type: "paragraph" }],
      });
    } finally {
      editor.destroy();
    }
  });

  it("removes a non-empty first body line and passes its text to the title", async () => {
    let joinedText: string | null = null;
    const editor = new Editor({
      extensions: createVisualEditorExtensions({
        onJoinTitle: (text) => {
          joinedText = text;
        },
      }),
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Move me up" }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Keep me here" }],
          },
        ],
      },
    });

    try {
      editor.commands.setTextSelection(1);

      expect(triggerKeyDown(editor, "Backspace")).toBe(true);
      await waitForDeferredCallback();
      expect(joinedText).toBe("Move me up");
      expect(editor.getJSON()).toMatchObject({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Keep me here" }],
          },
        ],
      });
    } finally {
      editor.destroy();
    }
  });

  it("reserves the empty-toggle placeholder for zero-child toggles", async () => {
    const { editor, dispose } = await mountVisualEditor({
      type: "doc",
      content: [
        {
          type: "notionToggle",
          attrs: { summary: "Toggle", open: true },
          content: [{ type: "paragraph" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Outside" }],
        },
      ],
    });

    try {
      await act(async () => {
        editor.commands.setTextSelection(editor.state.doc.content.size - 1);
      });

      expect(
        editor.view.dom.querySelector(EMPTY_TOGGLE_BODY_SELECTOR),
      ).toBeNull();
      const body = editor.view.dom.querySelector(".content-toggle__content p");
      expect(body).not.toBeNull();
      expect(body?.getAttribute("data-placeholder")).toBeNull();
    } finally {
      await dispose();
    }
  });

  it("uses the normal empty-block placeholder when the toggle body is focused", async () => {
    const { editor, dispose } = await mountVisualEditor({
      type: "doc",
      content: [
        {
          type: "notionToggle",
          attrs: { summary: "Toggle", open: true },
          content: [{ type: "paragraph" }],
        },
      ],
    });
    Object.defineProperty(editor, "isFocused", {
      configurable: true,
      value: true,
    });

    try {
      await act(async () => {
        editor.commands.setTextSelection(2);
      });

      expect(
        editor.view.dom
          .querySelector(".content-toggle__content p")
          ?.getAttribute("data-placeholder"),
      ).toBe("Press ‘/’ for commands");
    } finally {
      await dispose();
    }
  });

  it("removes the toggle body placeholder after typing into the body", async () => {
    const { editor, dispose } = await mountVisualEditor({
      type: "doc",
      content: [
        {
          type: "notionToggle",
          attrs: { summary: "Toggle", open: true },
          content: [{ type: "paragraph" }],
        },
      ],
    });

    try {
      await act(async () => {
        editor.commands.setTextSelection(2);
        insertPlainText(editor, "Body text");
      });

      expect(
        editor.view.dom.querySelector(EMPTY_TOGGLE_BODY_SELECTOR),
      ).toBeNull();
      expect(
        editor.view.dom.querySelector(".content-toggle__content p")
          ?.textContent,
      ).toBe("Body text");
    } finally {
      await dispose();
    }
  });

  it("replaces the empty toggle placeholder after dropped content fills the body", async () => {
    const { editor, dispose } = await mountVisualEditor({
      type: "doc",
      content: [
        {
          type: "notionToggle",
          attrs: { summary: "Toggle", open: true },
          content: [],
        },
      ],
    });

    try {
      expect(editor.view.dom.querySelector(".content-toggle__content p")).toBe(
        null,
      );
      expect(
        editor.view.dom.querySelector(EMPTY_TOGGLE_BODY_SELECTOR)?.textContent,
      ).toBe(EMPTY_TOGGLE_BODY_PLACEHOLDER);

      await act(async () => {
        editor.commands.insertContentAt(1, {
          type: "paragraph",
          content: [{ type: "text", text: "Dropped block" }],
        });
      });

      expect(
        editor.view.dom.querySelector(EMPTY_TOGGLE_BODY_SELECTOR),
      ).toBeNull();
      expect(
        editor.view.dom.querySelector(".content-toggle__content p")
          ?.textContent,
      ).toBe("Dropped block");
    } finally {
      await dispose();
    }
  });

  it("turns > space into an empty open toggle without storing placeholder text", () => {
    const editor = createFullEditor();

    try {
      insertPlainText(editor, ">");
      expect(triggerTextInput(editor, " ")).toBe(true);

      const json = editor.getJSON();
      expect(json.content?.[0]?.type).toBe("notionToggle");
      expect(json.content?.[0]?.attrs?.summary).toBe("");
      expect(json.content?.[0]?.attrs?.open).toBe(true);

      const markdown = (editor.storage as any).markdown.getMarkdown();
      expect(markdown).toContain("<summary></summary>");
      expect(markdown).not.toContain("<summary>Toggle</summary>");
    } finally {
      editor.destroy();
    }
  });

  it("handles batched > space text input as an empty open toggle", () => {
    const editor = createFullEditor();

    try {
      expect(triggerTextInput(editor, "> ")).toBe(true);

      const json = editor.getJSON();
      expect(json.content?.[0]?.type).toBe("notionToggle");
      expect(json.content?.[0]?.attrs?.summary).toBe("");
      expect(json.content?.[0]?.attrs?.open).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("turns pipe space into a blockquote shortcut", () => {
    const editor = createFullEditor();

    try {
      insertPlainText(editor, "|");
      expect(triggerTextInput(editor, " ")).toBe(true);

      const json = editor.getJSON();
      expect(json.content?.[0]?.type).toBe("blockquote");
    } finally {
      editor.destroy();
    }
  });
});
