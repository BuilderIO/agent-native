import { callAction } from "@agent-native/core/client/hooks";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDesktopContentFiles } from "./desktop-content-files";
import {
  liveLocalFolderSourceId,
  rememberLiveLocalFolderSource,
  syncLiveLocalFolder,
} from "./local-folder-live-sync";

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: vi.fn(),
}));
vi.mock("./desktop-content-files", () => ({
  getDesktopContentFiles: vi.fn(),
}));

function localStorageStub() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("live local-folder source recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", { localStorage: localStorageStub() });
  });

  it("persists the Content source association with the Desktop grant", async () => {
    const associateSource = vi.fn().mockResolvedValue({
      ok: true,
      folder: { id: "folder-1", name: "Vault" },
    });
    vi.mocked(getDesktopContentFiles).mockReturnValue({
      associateSource,
    } as never);

    await rememberLiveLocalFolderSource(
      { id: "folder-1", name: "Vault", kind: "persistent" },
      "source-1",
      "database-1",
    );

    expect(associateSource).toHaveBeenCalledWith({
      folderId: "folder-1",
      sourceId: "source-1",
      databaseId: "database-1",
    });
  });

  it("recovers a source association from Desktop after renderer storage is lost", async () => {
    const folder = {
      id: "folder-1",
      name: "Vault",
      kind: "persistent" as const,
      contentSource: { sourceId: "source-1", databaseId: "database-1" },
    };
    const associateSource = vi.fn().mockResolvedValue({ ok: true, folder });
    const readFiles = vi.fn().mockResolvedValue({
      ok: true,
      folder,
      sources: { "note.md": "# Restored" },
      revisions: { "note.md": "sha256:restored" },
      identities: { "note.md": "file-1" },
    });
    vi.mocked(getDesktopContentFiles).mockReturnValue({
      associateSource,
      readFiles,
    } as never);
    vi.mocked(callAction).mockResolvedValue({ updated: ["note.md"] } as never);

    const result = await syncLiveLocalFolder(folder);

    expect(result.synced).toBe(true);
    expect(associateSource).toHaveBeenCalledWith({
      folderId: "folder-1",
      sourceId: "source-1",
      databaseId: "database-1",
    });
    expect(readFiles).toHaveBeenCalledWith({ folderId: "folder-1" });
    expect(callAction).toHaveBeenCalledWith("sync-local-folder-source", {
      sourceId: "source-1",
      files: { "note.md": "# Restored" },
      fileIdentities: { "note.md": "file-1" },
      observedRevisions: { "note.md": "sha256:restored" },
      dryRun: false,
    });
  });

  it("never connects or syncs a temporary working copy, and forgets an earlier release's source for it", async () => {
    const readFiles = vi.fn();
    const associateSource = vi.fn().mockResolvedValue({
      ok: true,
      folder: { id: "working-copy-1", name: "Fix Content sync" },
    });
    vi.mocked(getDesktopContentFiles).mockReturnValue({
      associateSource,
      readFiles,
    } as never);
    const workingCopy = {
      id: "working-copy-1",
      name: "Fix Content sync",
      kind: "temporary" as const,
      repository: { localId: "repo-1", branch: "codex/content-local-sync" },
      contentSource: { sourceId: "legacy-source", databaseId: "database-1" },
    };
    await rememberLiveLocalFolderSource(workingCopy, "legacy-source");

    const result = await syncLiveLocalFolder(workingCopy);

    expect(result).toEqual({ synced: false, reason: "temporary" });
    expect(callAction).not.toHaveBeenCalled();
    expect(readFiles).not.toHaveBeenCalled();
    expect(liveLocalFolderSourceId("working-copy-1")).toBeUndefined();
  });
});
