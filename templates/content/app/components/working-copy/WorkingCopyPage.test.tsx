// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { messagesByLocale } from "@/i18n-data";
import type {
  DesktopContentFilesChange,
  DesktopContentFilesFolder,
} from "@/lib/desktop-content-files";

import { WorkingCopyPage } from "./WorkingCopyPage";

const { toastMock, editorChanges } = vi.hoisted(() => ({
  toastMock: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
  editorChanges: [] as Array<(markdown: string) => void>,
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/components/editor/VisualEditor", () => ({
  VisualEditor: ({
    content,
    onChange,
  }: {
    content: string;
    onChange: (markdown: string) => void;
  }) => {
    editorChanges.push(onChange);
    return <div data-editor-body>{content}</div>;
  },
}));
vi.mock("@/blocks/contentBlockRegistry", () => ({
  contentBlockRegistry: {},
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
const SOURCE = "---\ntitle: Roundtrip\n---\nCopy body\n";

function stubDesktop() {
  const folders = [MAIN, COPY];
  const listeners = new Set<(change: DesktopContentFilesChange) => void>();
  const writeFile = vi.fn(async () => ({
    ok: true as const,
    folder: COPY,
    revisions: { "drafts/roundtrip.md": "c".repeat(64) },
  }));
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
          : { ok: false, error: "No local folder is linked." };
      }),
      readFiles: vi.fn(async () => ({
        ok: true,
        folder: COPY,
        sources: { "drafts/roundtrip.md": SOURCE },
        revisions: { "drafts/roundtrip.md": "a".repeat(64) },
      })),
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
    writeFile,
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
  onChange(`${location.pathname}${location.search}`);
  return null;
}

async function renderPage(initialPath: string) {
  let current = initialPath;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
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
        <MemoryRouter initialEntries={[initialPath]}>
          <Location onChange={(path) => (current = path)} />
          <Routes>
            <Route path="/working-copy/:folderId" element={<RoutedPage />} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  });
  return { container, location: () => current };
}

function RoutedPage() {
  const { folderId = "" } = useParams();
  const [searchParams] = useSearchParams();
  return (
    <WorkingCopyPage folderId={folderId} path={searchParams.get("path")} />
  );
}

describe("WorkingCopyPage", () => {
  it("opens the copy's first page and saves edits to its file with the revision it read", async () => {
    const desktop = stubDesktop();
    const page = await renderPage(`/working-copy/${COPY_ID}`);

    await act(() =>
      vi.waitFor(() =>
        expect(page.container.querySelector("h1")?.textContent).toBe(
          "Roundtrip",
        ),
      ),
    );
    expect(page.location()).toBe(
      `/working-copy/${COPY.id}?path=drafts%2Froundtrip.md`,
    );
    expect(page.container.querySelector("h1")?.textContent).toBe("Roundtrip");
    expect(
      page.container.querySelector("[data-editor-body]")?.textContent,
    ).toBe("Copy body\n");

    vi.useFakeTimers();
    act(() => editorChanges[editorChanges.length - 1]?.("Edited body\n"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    vi.useRealTimers();

    expect(desktop.writeFile).toHaveBeenCalledWith({
      folderId: COPY.id,
      path: "drafts/roundtrip.md",
      content: "---\ntitle: Roundtrip\n---\nEdited body\n",
      expectedRevision: "a".repeat(64),
    });
  });

  it("reports a vanished working copy and returns to the main folder", async () => {
    const desktop = stubDesktop();
    const page = await renderPage(
      `/working-copy/${COPY.id}?path=drafts%2Froundtrip.md`,
    );
    await act(() =>
      vi.waitFor(() =>
        expect(page.container.querySelector("h1")?.textContent).toBe(
          "Roundtrip",
        ),
      ),
    );

    act(() => desktop.remove());
    await act(() => vi.waitFor(() => expect(toastMock).toHaveBeenCalled()));

    expect(toastMock).toHaveBeenCalledWith("Working copy no longer available", {
      id: `working-copy-unavailable:${COPY.id}`,
    });
    expect(page.location()).toBe("/home?spaceId=space-1");
    expect(page.container.querySelector("h1")).toBeNull();
  });
});
