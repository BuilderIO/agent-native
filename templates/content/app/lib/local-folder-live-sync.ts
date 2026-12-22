import { callAction } from "@agent-native/core/client/hooks";

import type { DesktopContentFilesFolder } from "./desktop-content-files";
import { getDesktopContentFiles } from "./desktop-content-files";

const REGISTRY_KEY = "content-local-folder-live-sources-v1";

interface SyncedLocalFile {
  id: string;
  path: string;
}

export interface LiveLocalFolderSyncResult {
  filesDatabaseId: string;
  created: SyncedLocalFile[];
  updated: SyncedLocalFile[];
  removed: SyncedLocalFile[];
  retired?: SyncedLocalFile[];
}

interface LiveLocalFolderSource {
  folderId: string;
  sourceId: string;
  databaseId?: string;
  repositoryId?: string;
}

function readRegistry(): LiveLocalFolderSource[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(REGISTRY_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (entry): entry is LiveLocalFolderSource =>
        typeof entry?.folderId === "string" &&
        typeof entry?.sourceId === "string" &&
        (entry.databaseId === undefined ||
          typeof entry.databaseId === "string") &&
        (entry.repositoryId === undefined ||
          typeof entry.repositoryId === "string"),
    );
  } catch {
    // coercion-ok: corrupt device-local cache is treated as an absent optional registry
    return [];
  }
}

export async function rememberLiveLocalFolderSource(
  folder: DesktopContentFilesFolder,
  sourceId: string,
  databaseId?: string | null,
) {
  if (!folder.id || typeof window === "undefined") return;
  const next = [
    ...readRegistry().filter((entry) => entry.folderId !== folder.id),
    {
      folderId: folder.id,
      sourceId,
      ...(databaseId ? { databaseId } : {}),
      ...(folder.repository?.localId
        ? { repositoryId: folder.repository.localId }
        : {}),
    },
  ];
  window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(next));
  const persisted = await getDesktopContentFiles()?.associateSource?.({
    folderId: folder.id,
    sourceId,
    ...(databaseId ? { databaseId } : {}),
  });
  if (persisted && !persisted.ok) throw new Error(persisted.error);
}

export function forgetLiveLocalFolderSource(folderId: string) {
  if (typeof window === "undefined") return;
  const next = readRegistry().filter((entry) => entry.folderId !== folderId);
  window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(next));
}

export function liveLocalFolderSourceId(folderId: string) {
  return readRegistry().find((entry) => entry.folderId === folderId)?.sourceId;
}

export function liveLocalFolderDatabaseId(folder: DesktopContentFilesFolder) {
  return (
    folder.contentSource?.databaseId ??
    readRegistry().find((entry) => entry.folderId === folder.id)?.databaseId
  );
}

export async function syncLiveLocalFolder(folder: DesktopContentFilesFolder) {
  const folderId = folder.id;
  if (!folderId) return { synced: false as const, reason: "unregistered" };
  if (folder.kind === "temporary") {
    if (liveLocalFolderSourceId(folderId)) {
      forgetLiveLocalFolderSource(folderId);
    }
    return { synced: false as const, reason: "temporary" };
  }
  let sourceId = liveLocalFolderSourceId(folderId);
  if (!sourceId && folder.contentSource?.sourceId) {
    sourceId = folder.contentSource.sourceId;
    await rememberLiveLocalFolderSource(
      folder,
      sourceId,
      folder.contentSource.databaseId,
    );
  }
  if (!sourceId) return { synced: false as const, reason: "unregistered" };

  const desktop = getDesktopContentFiles();
  if (!desktop) return { synced: false as const, reason: "unavailable" };
  const read = await desktop.readFiles({ folderId });
  if (!read.ok) throw new Error(read.error);
  const result = await callAction(
    "sync-local-folder-source" as never,
    {
      sourceId,
      files: read.sources ?? {},
      fileIdentities: read.identities,
      observedRevisions: read.revisions,
      skippedPaths: read.skipped,
      dryRun: false,
    } as never,
  );
  return { synced: true as const, result };
}
