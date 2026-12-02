// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DesktopContentFilesApi,
  DesktopContentFilesChange,
  DesktopContentFilesFolder,
} from "./desktop-content-files";
import * as workingCopies from "./working-copies";

const MAIN_ID = "main-folder";
const COPY_ID = "working-copy-1";
const OTHER_REPO_COPY_ID = "working-copy-2";
const MAIN: DesktopContentFilesFolder = {
  id: MAIN_ID,
  name: "agent-native",
  kind: "persistent",
  repository: { localId: "repo-1", branch: "main" },
  contentSource: { sourceId: "source-main", databaseId: "files-1" },
};
const COPY: DesktopContentFilesFolder = {
  id: COPY_ID,
  name: "Fix Content sync",
  kind: "temporary",
  repository: { localId: "repo-1", branch: "codex/content-local-sync" },
  createdAt: "2026-12-02T10:00:00.000Z",
};
const OTHER_REPO_COPY: DesktopContentFilesFolder = {
  id: OTHER_REPO_COPY_ID,
  name: "Other repository",
  kind: "temporary",
  repository: { localId: "repo-2", commit: "65dfa6219f" },
};

function desktopStub(folders: DesktopContentFilesFolder[]) {
  const listeners = new Set<(change: DesktopContentFilesChange) => void>();
  const current = [...folders];
  const api = {
    getFolder: vi.fn(async (request?: { folderId?: string }) => {
      if (request?.folderId) {
        const folder = current.find((item) => item.id === request.folderId);
        return folder
          ? { ok: true as const, folder }
          : { ok: false as const, error: "No local folder is linked." };
      }
      return { ok: true as const, folder: MAIN, folders: [...current] };
    }),
    readFiles: vi.fn(async (request?: { folderId?: string }) =>
      request?.folderId === COPY.id
        ? {
            ok: true as const,
            folder: COPY,
            sources: {
              "drafts/roundtrip.md": "---\ntitle: Roundtrip\n---\nCopy body\n",
              "only-in-copy.md": "# Only in copy\n",
            },
            revisions: {
              "drafts/roundtrip.md": "a".repeat(64),
              "only-in-copy.md": "b".repeat(64),
            },
          }
        : { ok: false as const, error: "Not this folder." },
    ),
    writeFile: vi.fn(),
    subscribeChanges: vi.fn(async () => ({ ok: true as const, folder: COPY })),
    onChange: vi.fn((listener: (change: DesktopContentFilesChange) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
  };
  return {
    api: api as unknown as DesktopContentFilesApi & typeof api,
    remove(folderId: string) {
      const index = current.findIndex((folder) => folder.id === folderId);
      if (index !== -1) current.splice(index, 1);
      for (const listener of listeners) {
        listener({
          folderId,
          revision: "r",
          changedAt: new Date().toISOString(),
          missing: true,
          reason: "missing",
        });
      }
    },
  };
}

function loadStore(api: DesktopContentFilesApi) {
  (
    window as { agentNativeDesktop?: { contentFiles: DesktopContentFilesApi } }
  ).agentNativeDesktop = { contentFiles: api };
  return workingCopies;
}

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  delete (window as { agentNativeDesktop?: unknown }).agentNativeDesktop;
});

describe("working copies", () => {
  it("shows only the selected copy of the main folder's repository", async () => {
    const store = loadStore(desktopStub([]).api);
    const folders = [MAIN, COPY, OTHER_REPO_COPY];
    const isMain = (folder: DesktopContentFilesFolder) =>
      folder.contentSource?.databaseId === "files-1";

    expect(store.workingCopyRepresentation(folders, COPY_ID, isMain)).toEqual({
      main: MAIN,
      workingCopies: [COPY],
      selected: COPY,
    });
    expect(
      store.workingCopyRepresentation(folders, OTHER_REPO_COPY_ID, isMain)
        .selected,
    ).toBeUndefined();
    expect(
      store.workingCopyRepresentation(folders, null, isMain).selected,
    ).toBeUndefined();
    expect(
      store.workingCopyRepresentation(folders, COPY_ID, () => false),
    ).toEqual({ main: undefined, workingCopies: [], selected: undefined });
  });

  it("builds a copy's tree with folders first and opens its first root page", async () => {
    const store = loadStore(desktopStub([]).api);
    const page = (path: string, title: string) => ({
      path,
      title,
      icon: null,
      source: "",
      revision: null,
    });
    const tree = store.workingCopyTree([
      page("zeta.md", "Zeta"),
      page("drafts/roundtrip.md", "Roundtrip"),
      page("alpha.md", "Alpha"),
    ]);

    expect(
      tree.map((node) => (node.kind === "folder" ? node.path : node.page.path)),
    ).toEqual(["drafts", "alpha.md", "zeta.md"]);
    expect(store.firstWorkingCopyPagePath(tree)).toBe("alpha.md");
    expect(
      store.firstWorkingCopyPagePath(
        store.workingCopyTree([page("drafts/roundtrip.md", "Roundtrip")]),
      ),
    ).toBe("drafts/roundtrip.md");
  });

  it("drops a vanished copy's pages and returns the switcher to the main folder", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = loadStore(desktop.api);
    let state: ReturnType<typeof store.useWorkingCopies> | undefined;
    let files: ReturnType<typeof store.useWorkingCopyFiles>;
    function Probe() {
      state = store.useWorkingCopies();
      files = store.useWorkingCopyFiles(COPY.id);
      return null;
    }
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(<Probe />));
    await act(() => vi.waitFor(() => expect(state?.folders).toHaveLength(2)));
    act(() => store.selectWorkingCopy(COPY_ID));
    await act(() => vi.waitFor(() => expect(files?.status).toBe("ready")));

    expect(state?.selectedId).toBe(COPY.id);
    expect(
      files?.status === "ready" && files.pages.map((page) => page.title),
    ).toEqual(["Roundtrip", "Only In Copy"]);
    expect(desktop.api.readFiles).toHaveBeenCalledWith({ folderId: COPY.id });
    expect(desktop.api.readFiles).not.toHaveBeenCalledWith({
      folderId: MAIN.id,
    });

    act(() => desktop.remove(COPY_ID));
    await act(() => vi.waitFor(() => expect(state?.selectedId).toBeNull()));

    expect(state?.selectedId).toBeNull();
    expect(state?.files[COPY_ID]).toBeUndefined();
    expect(state?.folders.map((folder) => folder.id)).toEqual([MAIN.id]);
    act(() => root.unmount());
  });

  it("writes an edit to the file with the revision it read, keeping its frontmatter", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = loadStore(desktop.api);
    desktop.api.writeFile
      .mockResolvedValueOnce({
        ok: true,
        folder: COPY,
        revisions: { "drafts/roundtrip.md": "c".repeat(64) },
      })
      .mockResolvedValueOnce({
        ok: false,
        code: "conflict",
        error: "changed on disk",
      });
    const base = {
      folderId: COPY_ID,
      path: "drafts/roundtrip.md",
      baseSource: "---\ntitle: Roundtrip\n---\nCopy body\n",
      baseRevision: "a".repeat(64),
    };

    await expect(
      store.writeWorkingCopyPage({ ...base, markdown: "Edited body\n" }),
    ).resolves.toEqual({
      ok: true,
      source: "---\ntitle: Roundtrip\n---\nEdited body\n",
      revision: "c".repeat(64),
    });
    expect(desktop.api.writeFile).toHaveBeenCalledWith({
      folderId: COPY.id,
      path: "drafts/roundtrip.md",
      content: "---\ntitle: Roundtrip\n---\nEdited body\n",
      expectedRevision: "a".repeat(64),
    });

    await expect(
      store.writeWorkingCopyPage({ ...base, markdown: "Another edit\n" }),
    ).resolves.toEqual({
      ok: false,
      conflict: true,
      error: "changed on disk",
    });
  });
});
