// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { WRITE_FAILURE_EVENT } from "@agent-native/core/client/write-failure";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Editor } from "@tiptap/core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { messagesByLocale } from "@/i18n-data";
import type {
  DesktopContentFilesFolder,
  DesktopContentFilesResult,
} from "@/lib/desktop-content-files";

const captured = vi.hoisted(() => ({ editors: [] as Editor[] }));
const { toastMock } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@tiptap/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      if (!captured.editors.includes(editor)) {
        captured.editors.push(editor);
      }
      return editor;
    },
  };
});
vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => ({
    isSuccess: true,
    isError: false,
    isFetching: false,
    data: { configured: true },
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-content-spaces", () => ({
  useContentSpaces: () => ({ data: { spaces: [] } }),
}));

type Store = typeof import("@/lib/working-copies");
type PageModule = typeof import("./WorkingCopyPage");

const COPY_ID = "working-copy-1";
const COPY: DesktopContentFilesFolder = {
  id: COPY_ID,
  name: "Fix Content sync",
  kind: "temporary",
  repository: { localId: "repo-1", branch: "codex/content-local-sync" },
};
const PATH = "drafts/roundtrip.md";
const ORIGINAL = "---\ntitle: Roundtrip\n---\nOriginal text";

function stubDesktop(disk: Record<string, string>) {
  const revisionOf = (content: string) =>
    String(content.length % 10).repeat(64);
  const state: {
    conflict: boolean;
    pendingRead: Promise<DesktopContentFilesResult> | null;
  } = { conflict: false, pendingRead: null };
  const writeFile = vi.fn(
    async (request: {
      path: string;
      content: string;
    }): Promise<DesktopContentFilesResult> => {
      if (state.conflict) {
        return { ok: false, code: "conflict", error: "changed on disk" };
      }
      disk[request.path] = request.content;
      return {
        ok: true,
        folder: COPY,
        revisions: { [request.path]: revisionOf(request.content) },
      };
    },
  );
  (
    window as { agentNativeDesktop?: { contentFiles: unknown } }
  ).agentNativeDesktop = {
    contentFiles: {
      getFolder: vi.fn(async () => ({
        ok: true,
        folder: COPY,
        folders: [COPY],
      })),
      readFiles: vi.fn(async () =>
        state.pendingRead
          ? state.pendingRead
          : {
              ok: true,
              folder: COPY,
              sources: { ...disk },
              revisions: Object.fromEntries(
                Object.entries(disk).map(([path, content]) => [
                  path,
                  revisionOf(content),
                ]),
              ),
            },
      ),
      writeFile,
      subscribeChanges: vi.fn(async () => ({ ok: true, folder: COPY })),
      onChange: vi.fn(() => () => {}),
    },
  };
  onTestFinished(() => {
    delete (window as { agentNativeDesktop?: unknown }).agentNativeDesktop;
  });
  return { writeFile, state };
}

async function renderPage() {
  vi.resetModules();
  const store: Store = await import("@/lib/working-copies");
  const { WorkingCopyPage }: PageModule = await import("./WorkingCopyPage");
  store.openWorkingCopyPage(COPY_ID, PATH);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    container.remove();
  });
  await act(async () => {
    root.render(
      <AgentNativeI18nProvider
        initialLocale="en-US"
        persistPreference={false}
        catalog={{
          sourceLocale: "en-US",
          messages: messagesByLocale["en-US"],
        }}
      >
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/working-copy"]}>
              <WorkingCopyPage />
            </MemoryRouter>
          </TooltipProvider>
        </QueryClientProvider>
      </AgentNativeI18nProvider>,
    );
  });
  await act(() =>
    vi.waitFor(() =>
      expect(container.querySelector(".ProseMirror")).not.toBeNull(),
    ),
  );
  const editor = present(
    captured.editors.find(
      (candidate) =>
        candidate.view.dom === container.querySelector(".ProseMirror"),
    ),
  );
  return { container, editor };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error("Expected a value");
  }
  return value;
}

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  captured.editors.length = 0;
  toastMock.mockClear();
  fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function requestedUrls() {
  return fetchMock.mock.calls.map(([url]) =>
    typeof url === "string" ? url : url instanceof URL ? url.href : url.url,
  );
}

describe("WorkingCopyPage with the real editor", () => {
  it("writes the original text back when an edit is undone after it saved", async () => {
    const disk: Record<string, string> = { [PATH]: ORIGINAL };
    const desktop = stubDesktop(disk);
    const { editor } = await renderPage();
    expect(editor.getText()).toBe("Original text");

    act(() => {
      editor.view.dispatch(
        editor.state.tr.insertText(
          " changed",
          editor.state.doc.content.size - 1,
        ),
      );
    });
    await act(() =>
      vi.waitFor(() => expect(desktop.writeFile).toHaveBeenCalledTimes(1)),
    );
    expect(disk[PATH]).toContain("Original text changed");

    act(() => {
      editor.commands.undo();
    });
    expect(editor.getText()).toBe("Original text");
    await act(() =>
      vi.waitFor(() => expect(desktop.writeFile).toHaveBeenCalledTimes(2)),
    );

    expect(disk[PATH]).toMatch(/---\nOriginal text\n?$/);
  });

  it("refuses a pasted image with a notice and uploads nothing", async () => {
    stubDesktop({ [PATH]: ORIGINAL });
    const { editor } = await renderPage();
    const file = new File(["image"], "photo.png", { type: "image/png" });
    const event = new Event("paste", { cancelable: true });
    Object.defineProperty(event, "clipboardData", {
      value: { files: [file], getData: () => "" },
    });
    const handlePaste = (
      editor.options.editorProps as unknown as {
        handlePaste: (view: typeof editor.view, event: Event) => boolean;
      }
    ).handlePaste;

    await act(async () => {
      expect(handlePaste(editor.view, event)).toBe(true);
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(event.defaultPrevented).toBe(true);
    expect(toastMock).toHaveBeenCalledWith(
      "Images and media can't be added to a working copy page.",
      { id: "media-uploads-blocked" },
    );
    expect(editor.getJSON().content.some((node) => node.type === "image")).toBe(
      false,
    );
    expect(
      requestedUrls().some((url) => url.includes("/_agent-native/file-upload")),
    ).toBe(false);
  });

  it("shows local media as a notice, loads only self-contained sources, and keeps the stored paths", async () => {
    const disk: Record<string, string> = {
      [PATH]:
        "---\ntitle: Roundtrip\n---\n![Diagram](./images/diagram.png)\n\n![Remote](https://cdn.example.com/remote.png)\n\n![Private](/api/private-media/media-1)\n",
    };
    const desktop = stubDesktop(disk);
    const { container, editor } = await renderPage();
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size, [
        {
          type: "video",
          attrs: { src: "clips/demo.mp4", poster: "clips/poster.png" },
        },
        { type: "audio", attrs: { src: "../audio/theme.mp3" } },
        {
          type: "video",
          attrs: {
            src: "https://cdn.example.com/remote.mp4",
            poster: "posters/local.png",
          },
        },
      ]);
    });

    await act(() =>
      vi.waitFor(() =>
        expect(
          container.querySelectorAll("[data-working-copy-media-hidden]"),
        ).toHaveLength(4),
      ),
    );
    expect(container.textContent).toContain(
      "Local media isn't shown in a working copy.",
    );
    const loaded = [
      ...container.querySelectorAll("img, video, audio, source"),
    ].flatMap((element) =>
      ["src", "poster"].flatMap((name) => element.getAttribute(name) ?? []),
    );
    expect(loaded).toEqual(
      expect.arrayContaining([
        "https://cdn.example.com/remote.png",
        "https://cdn.example.com/remote.mp4",
      ]),
    );
    for (const value of loaded) {
      expect(value).toMatch(/^(?:https?:\/\/|data:|blob:)/);
    }
    for (const url of requestedUrls()) {
      for (const path of [
        "images/diagram",
        "private-media",
        "clips/",
        "audio/theme",
        "posters/local",
      ]) {
        expect(url).not.toContain(path);
      }
    }
    await act(() =>
      vi.waitFor(() => expect(desktop.writeFile).toHaveBeenCalled()),
    );
    expect(disk[PATH]).toContain("./images/diagram.png");
    expect(disk[PATH]).toContain("/api/private-media/media-1");
    expect(disk[PATH]).toContain("clips/demo.mp4");
  });

  it("saves a linked image's address without reporting a failed write", async () => {
    const disk: Record<string, string> = { [PATH]: ORIGINAL };
    const desktop = stubDesktop(disk);
    const failures: Event[] = [];
    const onFailure = (event: Event) => failures.push(event);
    window.addEventListener(WRITE_FAILURE_EVENT, onFailure);
    onTestFinished(() =>
      window.removeEventListener(WRITE_FAILURE_EVENT, onFailure),
    );
    const { editor } = await renderPage();

    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size, {
        type: "image",
        attrs: { src: "https://cdn.example.com/linked.png" },
      });
    });
    await act(() =>
      vi.waitFor(() => expect(desktop.writeFile).toHaveBeenCalled()),
    );

    expect(disk[PATH]).toContain("https://cdn.example.com/linked.png");
    expect(failures).toEqual([]);
  });

  it("refuses the Assets picker with the media notice", async () => {
    stubDesktop({ [PATH]: ORIGINAL });
    const { container, editor } = await renderPage();
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size, {
        type: "image",
        attrs: { src: "" },
      });
    });
    const trigger = () =>
      [
        ...container.querySelectorAll<HTMLButtonElement>(
          ".media-empty-block__trigger",
        ),
      ].find((candidate) => candidate.textContent === "Add an image");
    await act(() => vi.waitFor(() => expect(trigger()).toBeDefined()));
    await act(async () => trigger()?.click());
    const panelButton = (label: string) =>
      [
        ...container.querySelectorAll<HTMLButtonElement>(
          ".media-source-panel button",
        ),
      ].find((candidate) => candidate.textContent === label);
    await act(() =>
      vi.waitFor(() => expect(panelButton("Assets")).toBeDefined()),
    );
    await act(async () => panelButton("Assets")?.click());
    await act(async () => panelButton("Choose from Assets")?.click());

    expect(toastMock).toHaveBeenCalledWith(
      "Images and media can't be added to a working copy page.",
      { id: "media-uploads-blocked" },
    );
    expect(document.querySelector("iframe")).toBeNull();
    expect(requestedUrls().some((url) => url.includes("assets"))).toBe(false);
  });

  it("keeps the draft in the editor while Use disk version reads, and after a read that fails", async () => {
    const desktop = stubDesktop({ [PATH]: ORIGINAL });
    const { container, editor } = await renderPage();
    desktop.state.conflict = true;
    act(() => {
      editor.view.dispatch(
        editor.state.tr.insertText(
          " my draft",
          editor.state.doc.content.size - 1,
        ),
      );
    });
    const banner = await act(() =>
      vi.waitFor(() =>
        present(container.querySelector("[data-local-source-conflict]")),
      ),
    );
    const read = deferred<DesktopContentFilesResult>();
    desktop.state.pendingRead = read.promise;
    const useDisk = present(
      [...banner.querySelectorAll("button")].find(
        (button) => button.textContent === "Use disk version",
      ),
    );
    await act(async () => useDisk.click());
    const blocked = () =>
      container.querySelector(".ProseMirror")?.closest("[inert]") ?? null;

    expect(editor.getText()).toBe("Original text my draft");
    expect(blocked()).not.toBeNull();

    await act(async () =>
      read.resolve({ ok: false, error: "Desktop is busy." }),
    );
    desktop.state.pendingRead = null;
    await act(() => vi.waitFor(() => expect(blocked()).toBeNull()));
    expect(editor.getText()).toBe("Original text my draft");
    expect(
      container.querySelector("[data-local-source-conflict]"),
    ).not.toBeNull();
  });

  it("previews a relative Content reference from the copy's own files without asking the server", async () => {
    stubDesktop({
      [PATH]:
        '---\ntitle: Roundtrip\n---\nBefore\n\n<ContentReference sourcePath="../shared/snippet.md" />\n\nAfter\n',
      "shared/snippet.md":
        "---\ntitle: Snippet\n---\nSnippet text from the copy\n",
    });
    const { container } = await renderPage();

    await act(() =>
      vi.waitFor(() =>
        expect(
          container.querySelector(
            '[data-content-reference="shared/snippet.md"]',
          )?.textContent,
        ).toContain("Snippet text from the copy"),
      ),
    );
    const preview = container.querySelector(
      '[data-content-reference="shared/snippet.md"]',
    );
    expect(preview?.textContent).toContain("Snippet");
    expect(
      requestedUrls().some((url) => url.includes("resolve-content-links")),
    ).toBe(false);
  });
});
