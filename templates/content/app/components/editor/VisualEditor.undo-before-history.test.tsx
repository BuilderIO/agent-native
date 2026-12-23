// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import {
  VisualEditor,
  type VisualEditorHistoryController,
} from "./VisualEditor";

const fixture = vi.hoisted(() => ({
  editor: null as Editor | null,
  history: null as VisualEditorHistoryController | null,
}));
vi.mock("@tiptap/react", async (original) => {
  const actual = await original<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      fixture.editor = editor;
      return editor;
    },
  };
});
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

let root: Root;
let container: HTMLDivElement;
let queryClient: QueryClient;
const onUndoBeforeHistory = vi.fn(() => false);
const onRedoBeforeHistory = vi.fn(() => false);

function editor(): Editor {
  if (!fixture.editor) throw new Error("The editor didn't mount");
  return fixture.editor;
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response("{}", { headers: { "content-type": "application/json" } }),
    ),
  );
  fixture.editor = null;
  fixture.history = null;
  onUndoBeforeHistory.mockReset();
  onUndoBeforeHistory.mockReturnValue(false);
  onRedoBeforeHistory.mockReset();
  onRedoBeforeHistory.mockReturnValue(false);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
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
              content: "Saved body",
              contentUpdatedAt: "2026-12-04T12:00:00Z",
              editable: true,
              onChange: vi.fn(),
              onUndoBeforeHistory,
              onRedoBeforeHistory,
              onHistoryControllerChange: (controller) => {
                fixture.history = controller;
              },
            }),
          ),
        ),
      ),
    ),
  );
  await act(async () => {
    await vi.waitFor(() => expect(fixture.editor).not.toBeNull());
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
  container.remove();
  vi.unstubAllGlobals();
});

function type(text: string) {
  act(() => {
    const target = editor();
    target.commands.setTextSelection(target.state.doc.content.size - 1);
    target.view.dispatch(target.state.tr.insertText(text));
  });
}

function browserHistory(inputType: "historyUndo" | "historyRedo") {
  const event = new InputEvent("beforeinput", {
    bubbles: true,
    cancelable: true,
    inputType,
  });
  act(() => {
    editor().view.dom.dispatchEvent(event);
  });
  return event;
}

function press(key: string, shiftKey = false) {
  const event = new KeyboardEvent("keydown", {
    key,
    ctrlKey: true,
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    editor().view.dom.dispatchEvent(event);
  });
  return event;
}

it("asks before the editor's history when the browser undoes, as Ctrl+Z outside the text does", () => {
  type(" typed");
  onUndoBeforeHistory.mockReturnValue(true);

  const event = browserHistory("historyUndo");

  expect(event.defaultPrevented).toBe(true);
  expect(onUndoBeforeHistory).toHaveBeenCalledOnce();
  expect(editor().getText()).toBe("Saved body typed");
});

it("undoes and redoes through the editor's history instead of the browser's", () => {
  type(" typed");

  const undo = browserHistory("historyUndo");
  expect(undo.defaultPrevented).toBe(true);
  expect(onUndoBeforeHistory).toHaveBeenCalledOnce();
  expect(editor().getText()).toBe("Saved body");

  const redo = browserHistory("historyRedo");
  expect(redo.defaultPrevented).toBe(true);
  expect(onUndoBeforeHistory).toHaveBeenCalledOnce();
  expect(editor().getText()).toBe("Saved body typed");
});

it("asks before the editor's history when redoing from the browser, Ctrl+Shift+Z, Ctrl+Y or the menu", () => {
  type(" typed");
  press("z");
  expect(editor().getText()).toBe("Saved body");
  onRedoBeforeHistory.mockReturnValue(true);

  expect(browserHistory("historyRedo").defaultPrevented).toBe(true);
  expect(press("z", true).defaultPrevented).toBe(true);
  expect(press("y").defaultPrevented).toBe(true);
  let redone = false;
  act(() => {
    redone = fixture.history?.redo() ?? false;
  });

  expect(redone).toBe(true);
  expect(onRedoBeforeHistory).toHaveBeenCalledTimes(4);
  expect(onUndoBeforeHistory).toHaveBeenCalledOnce();
  expect(editor().getText()).toBe("Saved body");
});

it("redoes through the editor's history on Ctrl+Y when nothing comes before it", () => {
  type(" typed");
  press("z");

  const redo = press("y");

  expect(redo.defaultPrevented).toBe(true);
  expect(onRedoBeforeHistory).toHaveBeenCalledOnce();
  expect(editor().getText()).toBe("Saved body typed");
});

it("leaves Ctrl+Y to the browser on Apple devices, where Cmd+Y redoes", () => {
  vi.stubGlobal("navigator", { platform: "MacIntel" });
  onRedoBeforeHistory.mockReturnValue(true);

  press("y");
  expect(onRedoBeforeHistory).not.toHaveBeenCalled();

  const redo = new KeyboardEvent("keydown", {
    key: "y",
    metaKey: true,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    editor().view.dom.dispatchEvent(redo);
  });

  expect(redo.defaultPrevented).toBe(true);
  expect(onRedoBeforeHistory).toHaveBeenCalledOnce();
});
