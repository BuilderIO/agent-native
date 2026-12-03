// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

import { VisualEditor, type VisualEditorExternalContent } from "./VisualEditor";

describe("VisualEditor on a local file", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}")),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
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
  });

  function render(
    content: string,
    onChange: (markdown: string) => void,
    externalContent: VisualEditorExternalContent | null = null,
  ) {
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
              content,
              externalContent,
              onChange,
              localFileMode: true,
            }),
          ),
        ),
      ),
    );
  }

  const liveEditor = () =>
    (
      container.querySelector(".ProseMirror") as HTMLElement & {
        editor: Editor;
      }
    ).editor;

  async function typeAtEnd(text: string) {
    const editor = liveEditor();
    await act(async () => {
      editor.commands.setTextSelection(editor.state.doc.content.size - 1);
      editor.commands.insertContent(text);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it("saves an edit back to text it saved before, after the file went back to its old text on disk", async () => {
    const saved: string[] = [];
    // The page shows what it last saved, as the local-file page does.
    const onChange = vi.fn((markdown: string) => {
      saved.push(markdown);
      render(markdown, onChange);
    });
    await act(async () => render("Alpha", onChange));

    await typeAtEnd(" beta");
    expect(saved).toEqual(["Alpha beta"]);

    // Another program puts the old text back, and the page takes it in place.
    await act(async () =>
      render("Alpha", onChange, { key: "disk:1", merge: () => "Alpha" }),
    );
    expect(liveEditor().getText()).toBe("Alpha");

    await typeAtEnd(" beta");
    expect(saved).toEqual(["Alpha beta", "Alpha beta"]);
  });
});
