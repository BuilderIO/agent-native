// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { AllSelection, TextSelection } from "@tiptap/pm/state";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

const captured = vi.hoisted(() => ({ editor: null as Editor | null }));
vi.mock("@tiptap/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      captured.editor = editor;
      return editor;
    },
  };
});
vi.mock("@tiptap/react/menus", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tiptap/react/menus")>()),
  BubbleMenu: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

import {
  restoreCapturedEditorSelection,
  shouldResumeSelectedSuggestionFromPageActions,
  suggestionModeCapability,
} from "./DocumentEditor";
import {
  VisualEditor,
  type VisualEditorInitialSelection,
  type VisualEditorSelectionController,
  type VisualEditorSelectionSnapshot,
} from "./VisualEditor";

describe("suggestion mode capability", () => {
  it("blocks entry during a field query gap but keeps an active draft isolated", () => {
    expect(
      suggestionModeCapability({
        permission: true,
        bodyReady: true,
        primaryFieldAvailable: false,
      }),
    ).toEqual({ canStart: false, canContinue: true });
    expect(
      suggestionModeCapability({
        permission: true,
        bodyReady: false,
        primaryFieldAvailable: true,
      }),
    ).toEqual({ canStart: false, canContinue: true });
    expect(
      suggestionModeCapability({
        permission: false,
        bodyReady: true,
        primaryFieldAvailable: true,
      }),
    ).toEqual({ canStart: false, canContinue: false });
  });
});

describe("DocumentEditor selection handoff", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    captured.editor = null;
  });

  async function settle() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
  }

  async function render(
    mode: "canonical" | "creation-handoff" | "suggesting",
    onSelectionControllerChange: (
      controller: VisualEditorSelectionController | null,
    ) => void,
    initialSelection: VisualEditorSelectionSnapshot | null = null,
    documentId = "document-a",
    onInitialSelectionApplied?: (
      selection: VisualEditorInitialSelection,
    ) => void,
    onSuggestEdit?: (selection: VisualEditorSelectionSnapshot | null) => void,
  ) {
    await act(async () => {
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
                key: mode,
                content: "Alpha beta gamma.\nSecond paragraph.",
                contentUpdatedAt: "2026-09-21T00:00:00.000Z",
                documentId,
                onChange: vi.fn(),
                editable: true,
                suggesting: mode === "suggesting",
                initialSelection,
                onInitialSelectionApplied,
                onSelectionControllerChange,
                onSuggestEdit,
              }),
            ),
          ),
        ),
      );
    });
    await settle();
  }

  it("restores the exact backward range after the suggesting editor remounts", async () => {
    let controller: VisualEditorSelectionController | null = null;
    const onSelectionControllerChange = (
      next: VisualEditorSelectionController | null,
    ) => {
      controller = next;
    };
    await render("canonical", onSelectionControllerChange);
    const canonical = captured.editor!;
    act(() => {
      canonical.view.dispatch(
        canonical.state.tr.setSelection(
          TextSelection.create(canonical.state.doc, 11, 7),
        ),
      );
      canonical.view.focus();
    });
    const snapshot = controller!.captureSelection();
    expect(snapshot).not.toBeNull();

    const toolbar = document.createElement("div");
    toolbar.setAttribute("data-editor-selection-continuation", "");
    const toolbarButton = document.createElement("button");
    toolbar.append(toolbarButton);
    document.body.append(toolbar);
    toolbarButton.focus();
    expect(controller!.captureSelection()).toBeNull();
    expect(controller!.captureSelection({ includeRemembered: true })).toEqual(
      snapshot,
    );

    const menuItem = document.createElement("button");
    document.body.append(menuItem);
    menuItem.focus();
    expect(controller!.captureSelection()).toBeNull();
    expect(
      controller!.captureSelection({ includeRemembered: true }),
    ).toBeNull();
    expect(controller!.preserveSelection(snapshot!)).toBe(true);
    expect(canonical.view.dom.getAttribute("contenteditable")).toBe("false");
    expect(document.activeElement).toBe(menuItem);
    controller!.releaseSelectionPreservation();
    expect(canonical.view.dom.getAttribute("contenteditable")).toBe("true");
    toolbar.remove();
    menuItem.remove();

    act(() => {
      canonical.view.dispatch(
        canonical.state.tr.setSelection(
          TextSelection.create(canonical.state.doc, 1, 18),
        ),
      );
    });
    expect(controller!.restoreSelection(snapshot!)).toBe(true);
    expect(canonical.state.selection.anchor).toBe(11);
    expect(canonical.state.selection.head).toBe(7);

    await render("suggesting", onSelectionControllerChange, snapshot);
    const suggesting = captured.editor!;

    expect(suggesting).not.toBe(canonical);
    expect(suggesting.state.selection.anchor).toBe(11);
    expect(suggesting.state.selection.head).toBe(7);
    expect(suggesting.state.selection.from).toBe(7);
    expect(suggesting.state.selection.to).toBe(11);
    expect(suggesting.isFocused).toBe(true);
  });

  it("consumes a creation selection after applying it before restoring a later suggestion range", async () => {
    let controller: VisualEditorSelectionController | null = null;
    const onSelectionControllerChange = (
      next: VisualEditorSelectionController | null,
    ) => {
      controller = next;
    };
    await render("canonical", onSelectionControllerChange);
    const original = captured.editor!;
    act(() => {
      original.view.dispatch(
        original.state.tr.setSelection(
          TextSelection.create(original.state.doc, 11, 7),
        ),
      );
      original.view.focus();
    });
    const creationSelection = controller!.captureSelection()!;
    let pendingCreationSelection: VisualEditorSelectionSnapshot | null =
      creationSelection;
    const onInitialSelectionApplied = vi.fn(
      (selection: VisualEditorInitialSelection) => {
        if (pendingCreationSelection === selection) {
          pendingCreationSelection = null;
        }
      },
    );

    await render(
      "creation-handoff",
      onSelectionControllerChange,
      creationSelection,
      "document-a",
      onInitialSelectionApplied,
    );
    const handedOff = captured.editor!;
    expect(onInitialSelectionApplied).toHaveBeenCalledWith(creationSelection);
    expect(pendingCreationSelection).toBeNull();
    expect(handedOff.state.selection.anchor).toBe(11);
    expect(handedOff.state.selection.head).toBe(7);

    act(() => {
      handedOff.view.dispatch(
        handedOff.state.tr.setSelection(
          TextSelection.create(handedOff.state.doc, 18, 4),
        ),
      );
    });
    const suggestionSelection = controller!.captureSelection()!;
    await render(
      "suggesting",
      onSelectionControllerChange,
      suggestionSelection,
    );
    const suggesting = captured.editor!;

    expect(suggesting.state.selection.anchor).toBe(18);
    expect(suggesting.state.selection.head).toBe(4);
    expect(suggesting.state.selection.anchor).not.toBe(
      creationSelection.anchor,
    );
  });

  it("starts a canonical draft instead of reopening a selected suggestion when page actions captured a range", () => {
    const capturedSelection: VisualEditorSelectionSnapshot = {
      anchor: 11,
      head: 7,
      docJson: '{"type":"doc"}',
    };

    expect(
      shouldResumeSelectedSuggestionFromPageActions(capturedSelection),
    ).toBe(false);
    expect(shouldResumeSelectedSuggestionFromPageActions(null)).toBe(true);
  });

  it("never reopens a selected suggestion from the selection toolbar", () => {
    expect(shouldResumeSelectedSuggestionFromPageActions(null, true)).toBe(
      false,
    );
  });

  it("starts Suggesting mode on the range selected when Suggest edit is pressed", async () => {
    const onSuggestEdit =
      vi.fn<(selection: VisualEditorSelectionSnapshot | null) => void>();
    const suggestEditButton = () =>
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="editor.suggestEdit"]',
      );
    await render(
      "canonical",
      vi.fn(),
      null,
      "document-a",
      undefined,
      onSuggestEdit,
    );
    const canonical = captured.editor;
    if (!canonical) throw new Error("The editor didn't mount.");
    act(() => {
      canonical.view.dispatch(
        canonical.state.tr.setSelection(
          TextSelection.create(canonical.state.doc, 11, 7),
        ),
      );
      canonical.view.focus();
    });

    const button = suggestEditButton();
    if (!button) throw new Error("Suggest edit isn't in the toolbar.");
    act(() => {
      button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    expect(onSuggestEdit).toHaveBeenCalledOnce();
    const snapshot = onSuggestEdit.mock.calls[0]?.[0] ?? null;
    expect(snapshot).toMatchObject({ anchor: 11, head: 7 });

    await render(
      "suggesting",
      vi.fn(),
      snapshot,
      "document-a",
      undefined,
      onSuggestEdit,
    );
    expect(captured.editor?.state.selection.from).toBe(7);
    expect(captured.editor?.state.selection.to).toBe(11);
    expect(suggestEditButton()).toBeNull();
  });

  it("passes a select-all on as the page's text when Suggest edit is pressed", async () => {
    const onSuggestEdit =
      vi.fn<(selection: VisualEditorSelectionSnapshot | null) => void>();
    await render(
      "canonical",
      vi.fn(),
      null,
      "document-a",
      undefined,
      onSuggestEdit,
    );
    const canonical = captured.editor;
    if (!canonical) throw new Error("The editor didn't mount.");
    act(() => {
      canonical.view.focus();
      canonical.view.dispatch(
        canonical.state.tr.setSelection(new AllSelection(canonical.state.doc)),
      );
    });
    expect(canonical.state.selection).toBeInstanceOf(AllSelection);

    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editor.suggestEdit"]',
    );
    if (!button) throw new Error("Suggest edit isn't in the toolbar.");
    act(() => {
      button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    const snapshot = onSuggestEdit.mock.calls[0]?.[0] ?? null;
    if (!snapshot) throw new Error("Suggest edit passed on no selection.");

    await render(
      "suggesting",
      vi.fn(),
      snapshot,
      "document-a",
      undefined,
      onSuggestEdit,
    );
    const suggesting = captured.editor;
    if (!suggesting) throw new Error("The suggesting editor didn't mount.");
    const { doc, selection } = suggesting.state;
    expect(selection).toBeInstanceOf(TextSelection);
    expect(selection.empty).toBe(false);
    expect(doc.textBetween(0, selection.from)).toBe("");
    expect(doc.textBetween(selection.to, doc.content.size)).toBe("");
  });

  it("clears a remembered selection when the reused editor changes documents", async () => {
    let controller: VisualEditorSelectionController | null = null;
    const onSelectionControllerChange = (
      next: VisualEditorSelectionController | null,
    ) => {
      controller = next;
    };
    await render("canonical", onSelectionControllerChange);
    const editor = captured.editor!;
    act(() => {
      editor.commands.setTextSelection({ from: 7, to: 11 });
      editor.view.focus();
    });

    const toolbar = document.createElement("div");
    toolbar.setAttribute("data-editor-selection-continuation", "");
    const toolbarButton = document.createElement("button");
    toolbar.append(toolbarButton);
    document.body.append(toolbar);
    toolbarButton.focus();
    expect(
      controller!.captureSelection({ includeRemembered: true }),
    ).not.toBeNull();

    await render("canonical", onSelectionControllerChange, null, "document-b");

    expect(
      controller!.captureSelection({ includeRemembered: true }),
    ).toBeNull();
    toolbar.remove();
  });

  it("puts focus back in the editor at the selection it kept, unless the editor is read-only", async () => {
    const controllers: (VisualEditorSelectionController | null)[] = [];
    await render("canonical", (next) => {
      controllers.push(next);
    });
    const controller = controllers.pop();
    const editor = captured.editor;
    if (!controller || !editor) throw new Error("The editor didn't mount");
    act(() => {
      editor.commands.setTextSelection({ from: 7, to: 11 });
    });
    const elsewhere = document.createElement("button");
    document.body.append(elsewhere);
    elsewhere.focus();

    expect(controller.focus()).toBe(true);
    expect(editor.isFocused).toBe(true);
    expect(editor.state.selection.from).toBe(7);
    expect(editor.state.selection.to).toBe(11);

    elsewhere.focus();
    act(() => {
      editor.setEditable(false);
    });
    expect(controller.focus()).toBe(false);
    expect(document.activeElement).toBe(elsewhere);
    act(() => {
      editor.setEditable(true);
    });
    elsewhere.remove();
  });

  it("puts focus back at the words the caret was between after the page's text changed", async () => {
    const controllers: (VisualEditorSelectionController | null)[] = [];
    await render("canonical", (next) => {
      controllers.push(next);
    });
    const controller = controllers.pop();
    const editor = captured.editor;
    if (!controller || !editor) throw new Error("The editor didn't mount");
    const elsewhere = document.createElement("button");
    document.body.append(elsewhere);
    elsewhere.focus();
    expect(controller.captureTextSelection()).toBeNull();

    act(() => {
      editor.commands.setTextSelection(14);
      editor.view.focus();
    });
    const kept = controller.captureTextSelection();
    expect(kept).not.toBeNull();
    elsewhere.focus();
    act(() => {
      editor.commands.setContent({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "Alpha and then beta gamma." }],
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Second paragraph." }],
          },
        ],
      });
    });
    expect(editor.state.selection.from).not.toBe(23);

    expect(controller.focus(kept)).toBe(true);
    expect(editor.isFocused).toBe(true);
    expect(editor.state.selection.from).toBe(23);
    expect(editor.state.selection.empty).toBe(true);
    expect(editor.state.doc.textBetween(21, 23)).toBe("ga");
    elsewhere.remove();
  });

  it("releases preservation and restores the captured range after startup fails", () => {
    const snapshot: VisualEditorSelectionSnapshot = {
      anchor: 11,
      head: 7,
      docJson: '{"type":"doc"}',
    };
    const releaseSelectionPreservation = vi.fn();
    const restoreSelection = vi.fn(() => true);
    const controller: VisualEditorSelectionController = {
      captureSelection: vi.fn(),
      preserveSelection: vi.fn(),
      releaseSelectionPreservation,
      restoreSelection,
      captureTextSelection: vi.fn(),
      focus: vi.fn(),
    };

    expect(restoreCapturedEditorSelection(controller, snapshot)).toBe(true);
    expect(releaseSelectionPreservation).toHaveBeenCalledTimes(1);
    expect(restoreSelection).toHaveBeenCalledWith(snapshot);
  });
});
