// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { act, type ComponentProps, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

const captured = vi.hoisted(() => ({ editor: null as Editor | null }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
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
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));
vi.mock("sonner", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sonner")>();
  return {
    ...actual,
    toast: Object.assign(vi.fn(), actual.toast, {
      success: toasts.success,
      error: toasts.error,
    }),
  };
});

import { VisualEditor } from "./VisualEditor";

type VisualEditorProps = ComponentProps<typeof VisualEditor>;

const uploadedSrc = "https://cdn.example.com/pasted.png";

// happy-dom never draws an image, so the upload's wait for the uploaded copy
// to draw would time out.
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
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 640, 480),
  );
  return () => {
    for (const { key, descriptor } of originals) {
      if (descriptor) Object.defineProperty(proto, key, descriptor);
      else delete (proto as unknown as Record<string, unknown>)[key];
    }
  };
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
}

describe("saving an image pasted into the page", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let restoreImages: () => void;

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
      vi.fn(async (input: RequestInfo | URL) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        return url.includes("/api/private-media")
          ? json({ url: uploadedSrc })
          : json({});
      }),
    );
    let nextUrl = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      () => `blob:preview-${++nextUrl}`,
    );
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    restoreImages = pretendImagesDraw();
    toasts.success.mockClear();
    toasts.error.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    captured.editor = null;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
    restoreImages();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function settle(ms = 50) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  // Images go to the page's private storage, which needs no file storage set
  // up first, so a paste starts its upload at once.
  async function open(props: Partial<VisualEditorProps> = {}) {
    const onSaveContent = vi.fn((_markdown: string) => true);
    act(() =>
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
                content: "Intro paragraph.",
                contentUpdatedAt: "2026-12-11T00:00:00.000Z",
                contentRevision: "image-save-1",
                documentId: "page-1",
                privateImageUploads: true,
                onChange: vi.fn(),
                onSaveContent,
                editable: true,
                ...props,
              }),
            ),
          ),
        ),
      ),
    );
    await settle(300);
    const editor = captured.editor!;
    expect(editor).not.toBeNull();
    return { editor, onSaveContent };
  }

  // An image block whose upload picker is open: the block marks itself with
  // the pick's id outside undo history, as the image block does on Upload.
  function addBlockWaitingOnItsPicker(editor: Editor) {
    act(() => {
      const image = editor.schema.nodes.image!.create({
        src: null,
        alt: "",
        uploadId: "image-picker-open",
      });
      editor.view.dispatch(
        editor.state.tr
          .insert(editor.state.doc.content.size, image)
          .setMeta("addToHistory", false),
      );
    });
  }

  function pasteImage(editor: Editor) {
    const file = new File(["image-bytes"], "pasted.png", { type: "image/png" });
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: {
        files: [file],
        types: ["Files"],
        items: [{ kind: "file", type: file.type, getAsFile: () => file }],
        getData: () => "",
      },
    });
    act(() => {
      editor.commands.setTextSelection(1);
      editor.view.dom.dispatchEvent(event);
    });
  }

  async function untilAnnounced() {
    for (let waited = 0; waited < 3000; waited += 50) {
      if (toasts.success.mock.calls.length + toasts.error.mock.calls.length)
        return;
      await settle(50);
    }
    throw new Error("The pasted image's upload never reported back.");
  }

  function savedWithImage(onSaveContent: ReturnType<typeof vi.fn>) {
    return onSaveContent.mock.calls.some(([markdown]) =>
      String(markdown).includes(uploadedSrc),
    );
  }

  function uploadedImages(editor: Editor) {
    const found: Record<string, unknown>[] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === "image" && node.attrs.src === uploadedSrc)
        found.push(node.attrs);
    });
    return found;
  }

  it("saves the page with the uploaded image and says it was added", async () => {
    const { editor, onSaveContent } = await open();

    pasteImage(editor);
    await untilAnnounced();

    expect(uploadedImages(editor)).toEqual([
      expect.objectContaining({ uploadId: null }),
    ]);
    expect(savedWithImage(onSaveContent)).toBe(true);
    expect(toasts.success).toHaveBeenCalledWith("editor.media.imageAdded");
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it("reports a save the page skips as failed, not as added", async () => {
    const { editor, onSaveContent } = await open();
    // The page doesn't save while another block waits on its picker, so the
    // pasted image's save is skipped.
    addBlockWaitingOnItsPicker(editor);

    pasteImage(editor);
    await untilAnnounced();

    // The image stays in the page with its uploaded copy...
    expect(uploadedImages(editor)).toEqual([
      expect.objectContaining({ uploadId: null }),
    ]);
    // ...but nothing saved it, so the editor says so rather than "Image added".
    expect(savedWithImage(onSaveContent)).toBe(false);
    expect(toasts.success).not.toHaveBeenCalledWith("editor.media.imageAdded");
    expect(toasts.error).toHaveBeenCalledOnce();
  });
});
