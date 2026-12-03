// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DesktopContentFilesApi,
  DesktopContentFilesChange,
  DesktopContentFilesFolder,
  DesktopContentFilesResult,
} from "./desktop-content-files";

type Store = typeof import("./working-copies");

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
const COPY_SOURCES = {
  "drafts/roundtrip.md": "---\ntitle: Roundtrip\n---\nCopy body\n",
  "only-in-copy.md": "# Only in copy\n",
};
const DENIED = {
  ok: false as const,
  code: "denied" as const,
  error: "Content local files are only available to the Content desktop app.",
};
const NOT_FOUND = {
  ok: false as const,
  code: "not-found" as const,
  error: "No local folder is linked.",
};

function readResult(sources: Record<string, string>) {
  return {
    ok: true as const,
    folder: COPY,
    sources,
    revisions: Object.fromEntries(
      Object.keys(sources).map((path, index) => [
        path,
        String(index).repeat(64),
      ]),
    ),
  };
}

function desktopStub(folders: DesktopContentFilesFolder[]) {
  const listeners = new Set<(change: DesktopContentFilesChange) => void>();
  const current = [...folders];
  const state = { denied: false };
  const api = {
    getFolder: vi.fn(
      async (request?: {
        folderId?: string;
      }): Promise<DesktopContentFilesResult> => {
        if (state.denied) return DENIED;
        if (request?.folderId) {
          const folder = current.find((item) => item.id === request.folderId);
          return folder ? { ok: true, folder } : NOT_FOUND;
        }
        return { ok: true, folder: MAIN, folders: [...current] };
      },
    ),
    readFiles: vi.fn(
      async (request?: {
        folderId?: string;
      }): Promise<DesktopContentFilesResult> => {
        if (state.denied) return DENIED;
        return current.some((folder) => folder.id === request?.folderId)
          ? readResult(COPY_SOURCES)
          : { ok: false, error: "Choose a local folder before syncing." };
      },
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
    state,
    forget(folderId: string) {
      const index = current.findIndex((folder) => folder.id === folderId);
      if (index !== -1) current.splice(index, 1);
    },
    emit(change: Partial<DesktopContentFilesChange> & { folderId: string }) {
      for (const listener of listeners) {
        listener({
          revision: "r",
          changedAt: new Date().toISOString(),
          ...change,
        });
      }
    },
  };
}

async function loadStore(api: DesktopContentFilesApi): Promise<Store> {
  (
    window as { agentNativeDesktop?: { contentFiles: DesktopContentFilesApi } }
  ).agentNativeDesktop = { contentFiles: api };
  vi.resetModules();
  return import("./working-copies");
}

async function mountProbe(store: Store, folderId: string) {
  const seen: {
    state?: ReturnType<Store["useWorkingCopies"]>;
    files?: ReturnType<Store["useWorkingCopyFiles"]>;
  } = {};
  function Probe() {
    seen.state = store.useWorkingCopies();
    seen.files = store.useWorkingCopyFiles(folderId);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe />));
  return {
    seen,
    unmount: () => act(() => root.unmount()),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  delete (window as { agentNativeDesktop?: unknown }).agentNativeDesktop;
});

describe("working copies", () => {
  it("represents a space's main folder and its copies, or the open copy's repository on the working-copy route", async () => {
    const store = await loadStore(desktopStub([]).api);
    const folders = [MAIN, COPY, OTHER_REPO_COPY];
    const isMain = (folder: DesktopContentFilesFolder) =>
      folder.contentSource?.databaseId === "files-1";

    expect(store.workingCopyRepresentation(folders, null, isMain)).toEqual({
      main: MAIN,
      workingCopies: [COPY],
      selected: undefined,
    });
    expect(store.workingCopyRepresentation(folders, COPY_ID, isMain)).toEqual({
      main: MAIN,
      workingCopies: [COPY],
      selected: COPY,
    });
    expect(
      store.workingCopyRepresentation(folders, OTHER_REPO_COPY_ID, isMain),
    ).toEqual({
      main: undefined,
      workingCopies: [OTHER_REPO_COPY],
      selected: OTHER_REPO_COPY,
    });
    expect(store.workingCopyRepresentation(folders, null, () => false)).toEqual(
      { main: undefined, workingCopies: [], selected: undefined },
    );
  });

  it("builds a copy's tree with folders first and opens its first root page", async () => {
    const store = await loadStore(desktopStub([]).api);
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

  it("drops a vanished copy on a missing change and reports it once", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, null));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );

    expect(
      probe.seen.files?.status === "ready" &&
        probe.seen.files.pages.map((page) => page.title),
    ).toEqual(["Roundtrip", "Only In Copy"]);
    expect(desktop.api.readFiles).not.toHaveBeenCalledWith({
      folderId: MAIN_ID,
    });

    desktop.forget(COPY_ID);
    act(() => desktop.emit({ folderId: COPY_ID, missing: true }));

    expect(probe.seen.state).toMatchObject({
      selectedId: null,
      activePath: null,
      vanishedId: COPY_ID,
    });
    expect(probe.seen.state?.files[COPY_ID]).toBeUndefined();
    expect(probe.seen.state?.folders.map((folder) => folder.id)).toEqual([
      MAIN_ID,
    ]);
    act(() => store.acknowledgeVanishedWorkingCopy());
    expect(probe.seen.state?.vanishedId).toBeNull();
    probe.unmount();
  });

  it("drops a copy whose read fails once Desktop says the folder is gone", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, "only-in-copy.md"));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );

    desktop.forget(COPY_ID);
    act(() => store.reloadWorkingCopyFiles(COPY_ID));
    await act(() =>
      vi.waitFor(() => expect(probe.seen.state?.vanishedId).toBe(COPY_ID)),
    );

    expect(desktop.api.getFolder).toHaveBeenCalledWith({ folderId: COPY_ID });
    expect(probe.seen.state?.selectedId).toBeNull();
    expect(probe.seen.state?.files[COPY_ID]).toBeUndefined();
    probe.unmount();
  });

  it("drops a copy the folder poll no longer lists once Desktop confirms it's gone", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, null));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );

    desktop.forget(COPY_ID);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await act(() =>
      vi.waitFor(() => expect(probe.seen.state?.vanishedId).toBe(COPY_ID)),
    );

    expect(desktop.api.getFolder).toHaveBeenCalledWith({ folderId: COPY_ID });
    expect(probe.seen.state?.folders.map((folder) => folder.id)).toEqual([
      MAIN_ID,
    ]);
    probe.unmount();
  });

  it("keeps the copy and its pages while Desktop denies access, then reads again", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, "only-in-copy.md"));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );
    const readyFiles = probe.seen.files;

    desktop.state.denied = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    act(() => desktop.emit({ folderId: COPY_ID, reason: "changed" }));
    await act(() =>
      vi.waitFor(() => expect(desktop.api.readFiles).toHaveBeenCalledTimes(2)),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(probe.seen.state).toMatchObject({
      selectedId: COPY_ID,
      activePath: "only-in-copy.md",
      vanishedId: null,
    });
    expect(probe.seen.state?.folders.map((folder) => folder.id)).toEqual([
      MAIN_ID,
      COPY_ID,
    ]);
    expect(probe.seen.files).toBe(readyFiles);

    desktop.state.denied = false;
    await act(() =>
      vi.waitFor(() => expect(desktop.api.readFiles).toHaveBeenCalledTimes(3), {
        timeout: 3_000,
      }),
    );
    expect(probe.seen.files?.status).toBe("ready");
    probe.unmount();
  });

  it("keeps the copy when a bridge call rejects", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, null));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );

    desktop.api.readFiles.mockRejectedValueOnce(new Error("IPC closed"));
    desktop.api.getFolder.mockRejectedValue(new Error("IPC closed"));
    act(() => store.reloadWorkingCopyFiles(COPY_ID));
    window.dispatchEvent(new Event("focus"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(probe.seen.state?.selectedId).toBe(COPY_ID);
    expect(probe.seen.state?.vanishedId).toBeNull();
    expect(probe.seen.state?.folders.map((folder) => folder.id)).toContain(
      COPY_ID,
    );

    act(() => store.reloadWorkingCopyFiles(COPY_ID));
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );
    probe.unmount();
  });

  it("keeps the newest read when an older one answers last, and leaves loading after a slow read", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    const slow = deferred<DesktopContentFilesResult>();
    const fresh = deferred<DesktopContentFilesResult>();
    desktop.api.readFiles
      .mockReturnValueOnce(slow.promise)
      .mockReturnValueOnce(fresh.promise);
    act(() => store.openWorkingCopyPage(COPY_ID, null));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("loading")),
    );
    desktop.state.denied = true;
    window.dispatchEvent(new Event("focus"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    desktop.state.denied = false;

    act(() => store.reloadWorkingCopyFiles(COPY_ID));
    await act(async () =>
      fresh.resolve(readResult({ "fresh.md": "# Fresh\n" })),
    );
    await act(async () =>
      slow.resolve(readResult({ "stale.md": "# Stale\n" })),
    );

    expect(
      probe.seen.files?.status === "ready" &&
        probe.seen.files.pages.map((page) => page.path),
    ).toEqual(["fresh.md"]);
    probe.unmount();
  });

  it("remembers the open page for a reload and opens a copy Desktop names in the URL hash without keeping it there", async () => {
    const desktop = desktopStub([MAIN, COPY, OTHER_REPO_COPY]);
    let store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, "drafts/roundtrip.md"));

    store = await loadStore(desktop.api);
    const probe = await mountProbe(store, COPY_ID);
    expect(probe.seen.state).toMatchObject({
      selectedId: COPY_ID,
      activePath: "drafts/roundtrip.md",
    });
    probe.unmount();

    window.history.replaceState(
      null,
      "",
      `/working-copy#working-copy=${OTHER_REPO_COPY_ID}`,
    );
    store.takeWorkingCopyOpenRequest();

    expect(window.location.pathname).toBe("/working-copy");
    expect(window.location.hash).toBe("");
    expect(window.location.href).not.toContain(OTHER_REPO_COPY_ID);
    const reloaded = await loadStore(desktop.api);
    const after = await mountProbe(reloaded, OTHER_REPO_COPY_ID);
    expect(after.seen.state).toMatchObject({
      selectedId: OTHER_REPO_COPY_ID,
      activePath: null,
    });
    after.unmount();
  });

  it("writes an edit with the revision it read, and reports a rejected write as a failure instead of throwing", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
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
      })
      .mockRejectedValueOnce(new Error("IPC closed"));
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
      folderId: COPY_ID,
      path: "drafts/roundtrip.md",
      content: "---\ntitle: Roundtrip\n---\nEdited body\n",
      expectedRevision: "a".repeat(64),
    });
    await expect(
      store.writeWorkingCopyPage({ ...base, markdown: "Another edit\n" }),
    ).resolves.toEqual({ ok: false, conflict: true, error: "changed on disk" });
    await expect(
      store.writeWorkingCopyPage({ ...base, markdown: "Third edit\n" }),
    ).resolves.toEqual({ ok: false, conflict: false, error: "IPC closed" });
    await act(() =>
      vi.waitFor(() =>
        expect(desktop.api.readFiles).toHaveBeenCalledWith({
          folderId: COPY_ID,
        }),
      ),
    );
  });

  it("ignores a read that started before a write and answers after it", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    const store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, "drafts/roundtrip.md"));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.files?.status).toBe("ready")),
    );
    const edited = "---\ntitle: Roundtrip\n---\nEdited body\n";
    const stale = deferred<DesktopContentFilesResult>();
    const readsBefore = desktop.api.readFiles.mock.calls.length;
    desktop.api.readFiles
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(
        readResult({ ...COPY_SOURCES, "drafts/roundtrip.md": edited }),
      );
    desktop.api.writeFile.mockResolvedValueOnce({
      ok: true,
      folder: COPY,
      revisions: { "drafts/roundtrip.md": "c".repeat(64) },
    });
    act(() => desktop.emit({ folderId: COPY_ID, reason: "changed" }));
    await act(() =>
      vi.waitFor(() =>
        expect(desktop.api.readFiles).toHaveBeenCalledTimes(readsBefore + 1),
      ),
    );

    await act(async () => {
      await store.writeWorkingCopyPage({
        folderId: COPY_ID,
        path: "drafts/roundtrip.md",
        baseSource: COPY_SOURCES["drafts/roundtrip.md"],
        baseRevision: "0".repeat(64),
        markdown: "Edited body\n",
      });
    });
    await act(async () => stale.resolve(readResult(COPY_SOURCES)));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    const roundtrip =
      probe.seen.files?.status === "ready"
        ? probe.seen.files.pages.find(
            (page) => page.path === "drafts/roundtrip.md",
          )
        : undefined;
    expect(roundtrip?.source).toBe(edited);
    expect(desktop.api.readFiles).toHaveBeenCalledTimes(readsBefore + 2);
    probe.unmount();
  });

  it("remembers the copy's main folder for a reload and returns there when the copy is gone", async () => {
    const desktop = desktopStub([MAIN, COPY]);
    let store = await loadStore(desktop.api);
    act(() => store.openWorkingCopyPage(COPY_ID, "drafts/roundtrip.md"));
    const probe = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(probe.seen.state?.mainFolderId).toBe(MAIN_ID)),
    );
    expect(
      JSON.parse(
        window.sessionStorage.getItem("content-working-copy-selection-v1") ??
          "null",
      ),
    ).toEqual({
      folderId: COPY_ID,
      path: "drafts/roundtrip.md",
      mainFolderId: MAIN_ID,
    });
    probe.unmount();

    desktop.forget(COPY_ID);
    store = await loadStore(desktop.api);
    const after = await mountProbe(store, COPY_ID);
    await act(() =>
      vi.waitFor(() => expect(after.seen.state?.vanishedId).toBe(COPY_ID)),
    );

    expect(after.seen.state).toMatchObject({
      selectedId: null,
      mainFolderId: null,
      returnFolderId: MAIN_ID,
    });
    act(() => store.acknowledgeVanishedWorkingCopy());
    expect(after.seen.state).toMatchObject({
      vanishedId: null,
      returnFolderId: null,
    });
    after.unmount();
  });
});
