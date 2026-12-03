// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { messagesByLocale } from "@/i18n-data";
import type {
  DesktopContentFilesChange,
  DesktopContentFilesFolder,
  DesktopContentFilesResult,
} from "@/lib/desktop-content-files";

const { toastMock, editorChanges, clipboardWrites } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
  editorChanges: [] as Array<(markdown: string) => void>,
  clipboardWrites: [] as string[],
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: vi.fn(async (text: string) => {
    clipboardWrites.push(text);
    return true;
  }),
}));
vi.mock("@/components/editor/VisualEditor", () => ({
  VisualEditor: ({
    content,
    onChange,
    editable,
  }: {
    content: string;
    onChange: (markdown: string) => void;
    editable?: boolean;
  }) => {
    editorChanges.push(onChange);
    return (
      <div data-editor-body data-editable={String(editable !== false)}>
        {content}
      </div>
    );
  },
}));
vi.mock("@/blocks/contentBlockRegistry", () => ({
  contentBlockRegistry: {},
  workingCopyBlockRegistry: {},
  createContentBlockRenderContext: () => ({}),
}));
vi.mock("@agent-native/toolkit/app/blocks", () => ({
  BlockRegistryProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/use-content-spaces", () => ({
  useContentSpaces: () => ({
    data: { spaces: [{ id: "space-1", filesDatabaseId: "files-1" }] },
  }),
}));

type Store = typeof import("@/lib/working-copies");
type PageModule = typeof import("./WorkingCopyPage");

const MAIN: DesktopContentFilesFolder = {
  id: "main-folder",
  name: "agent-native",
  kind: "persistent",
  repository: { localId: "repo-1", branch: "main" },
  contentSource: { sourceId: "source-main", databaseId: "files-1" },
};
const COPY_ID = "working-copy-1";
const COPY: DesktopContentFilesFolder = {
  id: COPY_ID,
  name: "Fix Content sync",
  kind: "temporary",
  repository: { localId: "repo-1", branch: "codex/content-local-sync" },
};
const PATH = "drafts/roundtrip.md";
const SOURCE = "---\ntitle: Roundtrip\n---\nCopy body\n";

function stubDesktop() {
  const folders = [MAIN, COPY];
  const disk: Record<string, string> = { [PATH]: SOURCE };
  const listeners = new Set<(change: DesktopContentFilesChange) => void>();
  const revisionOf = (content: string) =>
    String(content.length % 10).repeat(64);
  const writeFile = vi.fn(
    async (request: {
      path: string;
      content: string;
    }): Promise<DesktopContentFilesResult> => {
      disk[request.path] = request.content;
      return {
        ok: true,
        folder: COPY,
        revisions: { [request.path]: revisionOf(request.content) },
      };
    },
  );
  const readFiles = vi.fn(
    async (): Promise<DesktopContentFilesResult> => ({
      ok: true,
      folder: COPY,
      sources: { ...disk },
      revisions: Object.fromEntries(
        Object.entries(disk).map(([path, content]) => [
          path,
          revisionOf(content),
        ]),
      ),
    }),
  );
  (
    window as { agentNativeDesktop?: { contentFiles: unknown } }
  ).agentNativeDesktop = {
    contentFiles: {
      getFolder: vi.fn(async (request?: { folderId?: string }) => {
        if (!request?.folderId) {
          return { ok: true, folder: MAIN, folders: [...folders] };
        }
        const folder = folders.find((item) => item.id === request.folderId);
        return folder
          ? { ok: true, folder }
          : {
              ok: false,
              code: "not-found",
              error: "No local folder is linked.",
            };
      }),
      readFiles,
      writeFile,
      subscribeChanges: vi.fn(async () => ({ ok: true, folder: COPY })),
      onChange: vi.fn(
        (listener: (change: DesktopContentFilesChange) => void) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      ),
    },
  };
  onTestFinished(() => {
    delete (window as { agentNativeDesktop?: unknown }).agentNativeDesktop;
  });
  return {
    disk,
    writeFile,
    readFiles,
    remove() {
      folders.splice(folders.indexOf(COPY), 1);
      for (const listener of listeners) {
        listener({
          folderId: COPY_ID,
          revision: "r",
          changedAt: new Date().toISOString(),
          missing: true,
          reason: "missing",
        });
      }
    },
  };
}

function Location({ onChange }: { onChange: (path: string) => void }) {
  const location = useLocation();
  onChange(`${location.pathname}${location.search}${location.hash}`);
  return null;
}

async function renderPage(open: { folderId: string; path: string | null }) {
  vi.resetModules();
  const store: Store = await import("@/lib/working-copies");
  const { WorkingCopyPage }: PageModule = await import("./WorkingCopyPage");
  store.openWorkingCopyPage(open.folderId, open.path);
  let current = "/working-copy";
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    act(() => root.unmount());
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
        <MemoryRouter initialEntries={["/working-copy"]}>
          <Location onChange={(path) => (current = path)} />
          <Routes>
            <Route path="/working-copy" element={<WorkingCopyPage />} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  });
  return { container, store, location: () => current };
}

function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error("Expected a value");
  }
  return value;
}

function lastEditorChange() {
  return present(editorChanges[editorChanges.length - 1]);
}

function button(container: Element | null, label: string) {
  return present(
    [...present(container).querySelectorAll("button")].find(
      (candidate) => candidate.textContent === label,
    ),
  );
}

async function waitForTitle(container: HTMLElement, title: string) {
  await act(() =>
    vi.waitFor(() =>
      expect(container.querySelector("h1")?.textContent).toBe(title),
    ),
  );
}

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
  toastMock.mockClear();
  toastMock.error.mockClear();
  clipboardWrites.length = 0;
});

describe("WorkingCopyPage", () => {
  it("opens the copy's first page on the bare route and saves edits to its file with the revision it read", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: null });

    await waitForTitle(page.container, "Roundtrip");
    expect(page.location()).toBe("/working-copy");
    expect(
      page.container.querySelector("[data-editor-body]")?.textContent,
    ).toBe("Copy body\n");
    expect(
      page.container
        .querySelector("[data-working-copy-page]")
        ?.hasAttribute("data-an-block"),
    ).toBe(true);

    vi.useFakeTimers();
    act(() => lastEditorChange()("Edited body\n"));
    await act(() => vi.advanceTimersByTimeAsync(400));
    vi.useRealTimers();

    expect(desktop.writeFile).toHaveBeenCalledWith({
      folderId: COPY_ID,
      path: PATH,
      content: "---\ntitle: Roundtrip\n---\nEdited body\n",
      expectedRevision: String(SOURCE.length % 10).repeat(64),
    });
  });

  it("reports a vanished working copy and returns to the main folder", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });
    await waitForTitle(page.container, "Roundtrip");

    act(() => desktop.remove());
    await act(() => vi.waitFor(() => expect(toastMock).toHaveBeenCalled()));

    expect(toastMock).toHaveBeenCalledWith("Working copy no longer available", {
      id: `working-copy-unavailable:${COPY_ID}`,
    });
    expect(page.location()).toBe("/home?spaceId=space-1");
    expect(page.container.querySelector("h1")).toBeNull();
  });

  it("returns to the main folder it remembered when the copy is gone before the page loads", async () => {
    const desktop = stubDesktop();
    window.sessionStorage.setItem(
      "content-working-copy-selection-v1",
      JSON.stringify({
        folderId: COPY_ID,
        path: PATH,
        mainFolderId: MAIN.id,
      }),
    );
    desktop.remove();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });

    await act(() =>
      vi.waitFor(() =>
        expect(toastMock).toHaveBeenCalledWith(
          "Working copy no longer available",
          { id: `working-copy-unavailable:${COPY_ID}` },
        ),
      ),
    );
    await act(() =>
      vi.waitFor(() => expect(page.location()).toBe("/home?spaceId=space-1")),
    );
  });

  it("keeps the editor read-only while it reads the disk version", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });
    await waitForTitle(page.container, "Roundtrip");
    desktop.writeFile.mockResolvedValueOnce({
      ok: false,
      code: "conflict",
      error: "changed on disk",
    });
    vi.useFakeTimers();
    act(() => lastEditorChange()("My draft\n"));
    await act(() => vi.advanceTimersByTimeAsync(400));
    vi.useRealTimers();
    const banner = () =>
      page.container.querySelector("[data-local-source-conflict]");
    await act(() => vi.waitFor(() => expect(banner()).not.toBeNull()));
    const editable = () =>
      page.container
        .querySelector("[data-editor-body]")
        ?.getAttribute("data-editable");
    expect(editable()).toBe("true");

    let finishRead!: () => void;
    const readImpl = desktop.readFiles.getMockImplementation();
    desktop.readFiles.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        finishRead = resolve;
      });
      return present(readImpl)();
    });
    desktop.disk[PATH] = "---\ntitle: Roundtrip\n---\nNewest on disk\n";
    await act(async () => button(banner(), "Use disk version").click());
    await act(() => vi.waitFor(() => expect(finishRead).toBeDefined()));

    expect(editable()).toBe("false");
    await act(async () => finishRead());
    await act(() => vi.waitFor(() => expect(banner()).toBeNull()));
    expect(editable()).toBe("true");
    expect(
      page.container.querySelector("[data-editor-body]")?.textContent,
    ).toBe("Newest on disk\n");
  });

  it("keeps a draft whose save failed and saves it again, even after a rejected bridge call", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });
    await waitForTitle(page.container, "Roundtrip");
    desktop.writeFile
      .mockRejectedValueOnce(new Error("IPC closed"))
      .mockResolvedValueOnce({
        ok: false,
        code: "denied",
        error: "Content local files are only available to the Content app.",
      });

    vi.useFakeTimers();
    act(() => lastEditorChange()("Draft body\n"));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(toastMock.error).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(2_100));
    await act(() => vi.advanceTimersByTimeAsync(2_100));
    vi.useRealTimers();

    expect(desktop.writeFile).toHaveBeenCalledTimes(3);
    expect(toastMock.error).toHaveBeenCalledTimes(1);
    expect(desktop.disk[PATH]).toBe("---\ntitle: Roundtrip\n---\nDraft body\n");
  });

  it("reads the file again before taking the disk version after a conflict", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });
    await waitForTitle(page.container, "Roundtrip");
    desktop.disk[PATH] = "---\ntitle: Roundtrip\n---\nChanged on disk\n";
    desktop.writeFile.mockResolvedValueOnce({
      ok: false,
      code: "conflict",
      error: "changed on disk",
    });

    vi.useFakeTimers();
    act(() => lastEditorChange()("My draft\n"));
    await act(() => vi.advanceTimersByTimeAsync(400));
    vi.useRealTimers();
    const banner = () =>
      page.container.querySelector("[data-local-source-conflict]");
    await act(() => vi.waitFor(() => expect(banner()).not.toBeNull()));
    desktop.disk[PATH] = "---\ntitle: Roundtrip\n---\nNewest on disk\n";
    const readsBefore = desktop.readFiles.mock.calls.length;

    const useDisk = button(banner(), "Use disk version");
    await act(async () => useDisk.click());
    await act(() => vi.waitFor(() => expect(banner()).toBeNull()));

    expect(desktop.readFiles.mock.calls.length).toBeGreaterThan(readsBefore);
    expect(
      page.container.querySelector("[data-editor-body]")?.textContent,
    ).toBe("Newest on disk\n");
  });

  it("keeps a conflicted draft copyable when the file was deleted", async () => {
    const desktop = stubDesktop();
    const page = await renderPage({ folderId: COPY_ID, path: PATH });
    await waitForTitle(page.container, "Roundtrip");
    desktop.writeFile.mockResolvedValueOnce({
      ok: false,
      code: "conflict",
      error: "changed on disk",
    });

    vi.useFakeTimers();
    act(() => lastEditorChange()("My draft\n"));
    await act(() => vi.advanceTimersByTimeAsync(400));
    vi.useRealTimers();
    await act(() =>
      vi.waitFor(() =>
        expect(
          page.container.querySelector("[data-local-source-conflict]"),
        ).not.toBeNull(),
      ),
    );
    delete desktop.disk[PATH];

    const useDisk = button(
      page.container.querySelector("[data-local-source-conflict]"),
      "Use disk version",
    );
    await act(async () => useDisk.click());
    const missing = () =>
      page.container.querySelector("[data-local-source-missing]");
    await act(() => vi.waitFor(() => expect(missing()).not.toBeNull()));

    expect(page.container.querySelector("[data-editor-body]")).not.toBeNull();
    const copy = button(missing(), "Copy my unsaved text");
    await act(async () => copy.click());
    expect(clipboardWrites).toEqual(["My draft\n"]);
  });
});
