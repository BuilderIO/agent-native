import {
  isBuilderMdxSourcePath,
  isContentSourcePath,
  parseContentSourceFile,
  updateContentSourceFile,
} from "@shared/content-source";
import { useEffect, useSyncExternalStore } from "react";

import {
  getDesktopContentFiles,
  type DesktopContentFilesChange,
  type DesktopContentFilesFolder,
} from "./desktop-content-files";

const FOLDER_POLL_MS = 5_000;
const RELOAD_DELAY_MS = 120;

export interface WorkingCopyPage {
  path: string;
  title: string;
  icon: string | null;
  source: string;
  revision: string | null;
}

export type WorkingCopyFiles =
  | { status: "loading" }
  | { status: "ready"; pages: WorkingCopyPage[] }
  | { status: "error"; error: string };

export interface WorkingCopiesSnapshot {
  loaded: boolean;
  folders: DesktopContentFilesFolder[];
  selectedId: string | null;
  files: Readonly<Partial<Record<string, WorkingCopyFiles>>>;
}

export type WorkingCopyTreeNode =
  | {
      kind: "folder";
      path: string;
      name: string;
      children: WorkingCopyTreeNode[];
    }
  | { kind: "page"; page: WorkingCopyPage };

export type WorkingCopyWriteResult =
  | { ok: true; source: string; revision: string | null }
  | { ok: false; conflict: boolean; error: string };

const EMPTY: WorkingCopiesSnapshot = {
  loaded: false,
  folders: [],
  selectedId: null,
  files: {},
};

let snapshot = EMPTY;
const listeners = new Set<() => void>();
const reloadTimers = new Map<string, ReturnType<typeof setTimeout>>();
const subscribedFolderIds = new Set<string>();
let stopWatching: (() => void) | null = null;

function publish(next: Partial<WorkingCopiesSnapshot>) {
  snapshot = { ...snapshot, ...next };
  for (const listener of listeners) listener();
}

function isTemporary(folder: DesktopContentFilesFolder) {
  return folder.kind === "temporary" && Boolean(folder.id);
}

function dropWorkingCopy(folderId: string) {
  const { [folderId]: _dropped, ...files } = snapshot.files;
  const timer = reloadTimers.get(folderId);
  if (timer) clearTimeout(timer);
  reloadTimers.delete(folderId);
  subscribedFolderIds.delete(folderId);
  publish({
    folders: snapshot.folders.filter((folder) => folder.id !== folderId),
    files,
    selectedId: snapshot.selectedId === folderId ? null : snapshot.selectedId,
  });
}

async function refreshFolders() {
  const desktop = getDesktopContentFiles();
  if (!desktop) {
    publish({ loaded: true });
    return;
  }
  const result = await desktop.getFolder();
  if (!result.ok) {
    if (result.canceled) return;
    for (const folder of snapshot.folders) {
      if (folder.id && isTemporary(folder)) dropWorkingCopy(folder.id);
    }
    publish({ loaded: true, folders: [] });
    return;
  }
  const folders = result.folders ?? [result.folder];
  const present = new Set(folders.map((folder) => folder.id));
  for (const folder of snapshot.folders) {
    if (folder.id && isTemporary(folder) && !present.has(folder.id)) {
      dropWorkingCopy(folder.id);
    }
  }
  publish({
    loaded: true,
    folders,
    selectedId:
      snapshot.selectedId && present.has(snapshot.selectedId)
        ? snapshot.selectedId
        : null,
  });
}

function workingCopyPages(
  sources: Record<string, string>,
  revisions: Record<string, string> | undefined,
): WorkingCopyPage[] {
  return Object.entries(sources)
    .filter(
      ([path]) => isContentSourcePath(path) && !isBuilderMdxSourcePath(path),
    )
    .map(([path, source]) => {
      const parsed = parseContentSourceFile(path, source);
      return {
        path,
        title: parsed.title,
        icon: parsed.icon ?? null,
        source,
        revision: revisions?.[path] ?? null,
      };
    })
    .sort((left, right) => left.path.localeCompare(right.path));
}

async function loadWorkingCopyFiles(folderId: string) {
  const desktop = getDesktopContentFiles();
  if (!desktop) return;
  if (!subscribedFolderIds.has(folderId)) {
    subscribedFolderIds.add(folderId);
    void desktop.subscribeChanges?.({ folderId });
  }
  const read = await desktop.readFiles({ folderId });
  if (read.ok) {
    if (!snapshot.folders.some((folder) => folder.id === folderId)) return;
    publish({
      files: {
        ...snapshot.files,
        [folderId]: {
          status: "ready",
          pages: workingCopyPages(read.sources ?? {}, read.revisions),
        },
      },
    });
    return;
  }
  const folder = await desktop.getFolder({ folderId });
  if (!folder.ok) {
    dropWorkingCopy(folderId);
    return;
  }
  publish({
    files: {
      ...snapshot.files,
      [folderId]: { status: "error", error: read.error },
    },
  });
}

function scheduleReload(folderId: string) {
  const current = reloadTimers.get(folderId);
  if (current) clearTimeout(current);
  reloadTimers.set(
    folderId,
    setTimeout(() => {
      reloadTimers.delete(folderId);
      void loadWorkingCopyFiles(folderId);
    }, RELOAD_DELAY_MS),
  );
}

function handleChange(change: DesktopContentFilesChange) {
  const known = snapshot.folders.find(
    (folder) => folder.id === change.folderId,
  );
  if (known && isTemporary(known) && change.missing) {
    dropWorkingCopy(change.folderId);
    return;
  }
  void refreshFolders();
  if (snapshot.files[change.folderId]) scheduleReload(change.folderId);
}

function startWatching() {
  const desktop = getDesktopContentFiles();
  void refreshFolders();
  if (!desktop) return () => {};
  const removeChangeListener = desktop.onChange?.(handleChange);
  const poll = setInterval(() => {
    if (snapshot.folders.some(isTemporary)) void refreshFolders();
  }, FOLDER_POLL_MS);
  const onFocus = () => void refreshFolders();
  window.addEventListener("focus", onFocus);
  return () => {
    removeChangeListener?.();
    clearInterval(poll);
    window.removeEventListener("focus", onFocus);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    stopWatching = startWatching();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopWatching?.();
      stopWatching = null;
    }
  };
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return EMPTY;
}

export function useWorkingCopies() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useWorkingCopyFiles(folderId: string | null | undefined) {
  const state = useWorkingCopies();
  const known = Boolean(
    folderId && state.folders.some((folder) => folder.id === folderId),
  );
  useEffect(() => {
    if (!folderId || !known || snapshot.files[folderId]) return;
    publish({
      files: { ...snapshot.files, [folderId]: { status: "loading" } },
    });
    void loadWorkingCopyFiles(folderId);
  }, [folderId, known]);
  return folderId ? state.files[folderId] : undefined;
}

export function workingCopyPath(folderId: string, path?: string | null) {
  const base = `/working-copy/${encodeURIComponent(folderId)}`;
  return path ? `${base}?${new URLSearchParams({ path }).toString()}` : base;
}

export function selectWorkingCopy(folderId: string | null) {
  if (snapshot.selectedId !== folderId) publish({ selectedId: folderId });
}

export function reloadWorkingCopyFiles(folderId: string) {
  publish({ files: { ...snapshot.files, [folderId]: { status: "loading" } } });
  void loadWorkingCopyFiles(folderId);
}

export function workingCopyRepresentation(
  folders: readonly DesktopContentFilesFolder[],
  selectedId: string | null,
  isMainFolder: (folder: DesktopContentFilesFolder) => boolean,
) {
  const main = folders.find(
    (folder) => folder.kind !== "temporary" && isMainFolder(folder),
  );
  const repositoryId = main?.repository?.localId;
  const workingCopies = repositoryId
    ? folders.filter(
        (folder) =>
          isTemporary(folder) && folder.repository?.localId === repositoryId,
      )
    : [];
  return {
    main,
    workingCopies,
    selected: workingCopies.find((folder) => folder.id === selectedId),
  };
}

export function workingCopyTree(
  pages: readonly WorkingCopyPage[],
): WorkingCopyTreeNode[] {
  type Folder = Extract<WorkingCopyTreeNode, { kind: "folder" }>;
  const root: Folder = { kind: "folder", path: "", name: "", children: [] };
  const folders = new Map<string, Folder>([["", root]]);
  const folderAt = (path: string): Folder => {
    const existing = folders.get(path);
    if (existing) return existing;
    const separator = path.lastIndexOf("/");
    const folder: Folder = {
      kind: "folder",
      path,
      name: path.slice(separator + 1),
      children: [],
    };
    folders.set(path, folder);
    folderAt(separator === -1 ? "" : path.slice(0, separator)).children.push(
      folder,
    );
    return folder;
  };
  for (const page of pages) {
    const separator = page.path.lastIndexOf("/");
    folderAt(
      separator === -1 ? "" : page.path.slice(0, separator),
    ).children.push({ kind: "page", page });
  }
  const sortChildren = (folder: Folder) => {
    folder.children.sort((left, right) =>
      left.kind !== right.kind
        ? left.kind === "folder"
          ? -1
          : 1
        : (left.kind === "folder" ? left.name : left.page.title).localeCompare(
            right.kind === "folder" ? right.name : right.page.title,
          ),
    );
    for (const child of folder.children) {
      if (child.kind === "folder") sortChildren(child);
    }
  };
  sortChildren(root);
  return root.children;
}

export function firstWorkingCopyPagePath(
  nodes: readonly WorkingCopyTreeNode[],
): string | null {
  const rootPage = nodes.find((node) => node.kind === "page");
  if (rootPage?.kind === "page") return rootPage.page.path;
  for (const node of nodes) {
    if (node.kind !== "folder") continue;
    const nested = firstWorkingCopyPagePath(node.children);
    if (nested) return nested;
  }
  return null;
}

async function sha256Hex(content: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(content),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function writeWorkingCopyPage(input: {
  folderId: string;
  path: string;
  baseSource: string;
  baseRevision: string | null;
  markdown: string;
}): Promise<WorkingCopyWriteResult> {
  const desktop = getDesktopContentFiles();
  if (!desktop) {
    return { ok: false, conflict: false, error: "Desktop is unavailable." };
  }
  const { title } = parseContentSourceFile(input.path, input.baseSource);
  const content = updateContentSourceFile(input.path, input.baseSource, {
    title,
    content: input.markdown,
  });
  if (content === input.baseSource) {
    return { ok: true, source: content, revision: input.baseRevision };
  }
  const result = await desktop.writeFile({
    folderId: input.folderId,
    path: input.path,
    content,
    expectedRevision: input.baseRevision,
  });
  if (!result.ok) {
    if (result.code === "conflict") scheduleReload(input.folderId);
    else void refreshFolders();
    return {
      ok: false,
      conflict: result.code === "conflict",
      error: result.error,
    };
  }
  const revision = result.revisions?.[input.path] ?? (await sha256Hex(content));
  const files = snapshot.files[input.folderId];
  if (files?.status === "ready") {
    publish({
      files: {
        ...snapshot.files,
        [input.folderId]: {
          status: "ready",
          pages: files.pages.map((page) =>
            page.path === input.path
              ? { ...page, source: content, revision }
              : page,
          ),
        },
      },
    });
  }
  return { ok: true, source: content, revision };
}
