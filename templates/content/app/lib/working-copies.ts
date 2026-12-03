import { appPath } from "@agent-native/core/client/api-path";
import {
  isContentSourcePath,
  parseContentSourceFile,
  updateContentSourceFile,
} from "@shared/content-source";
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

import {
  getDesktopContentFiles,
  type DesktopContentFilesApi,
  type DesktopContentFilesChange,
  type DesktopContentFilesFolder,
  type DesktopContentFilesResult,
} from "./desktop-content-files";

export const WORKING_COPY_ROUTE = "/working-copy";
const WORKING_COPY_PATH = /(?:^|\/)working-copy\/?$/i;
const OPEN_REQUEST_HASH = "#working-copy=";
const OPEN_REQUEST_PATH_PARAM = "&path=";
const SELECTION_STORAGE_KEY = "content-working-copy-selection-v1";
const LEGACY_NOT_FOUND_ERROR = "No local folder is linked.";
const FOLDER_POLL_MS = 5_000;
const RELOAD_DELAY_MS = 120;
const RETRY_DELAY_MS = 2_000;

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
  activePath: string | null;
  mainFolderId: string | null;
  vanishedId: string | null;
  returnFolderId: string | null;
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

export type WorkingCopyPageRead =
  | { status: "ready"; page: WorkingCopyPage }
  | { status: "deleted" }
  | { status: "unavailable" };

export const WorkingCopyPagesContext = createContext<{
  folderId: string;
  pages: readonly WorkingCopyPage[];
} | null>(null);

type ReadOutcome = "ready" | "missing" | "error" | "transient" | "superseded";

type FolderPresence =
  | { status: "present"; folder: DesktopContentFilesFolder }
  | { status: "missing" }
  | { status: "unknown" };

const EMPTY: WorkingCopiesSnapshot = {
  loaded: false,
  folders: [],
  selectedId: null,
  activePath: null,
  mainFolderId: null,
  vanishedId: null,
  returnFolderId: null,
  files: {},
};

function storedSelection(): Pick<
  WorkingCopiesSnapshot,
  "selectedId" | "activePath" | "mainFolderId"
> {
  if (typeof window === "undefined") return EMPTY;
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(SELECTION_STORAGE_KEY) ?? "null",
    ) as {
      folderId?: unknown;
      path?: unknown;
      mainFolderId?: unknown;
    } | null;
    return {
      selectedId: typeof stored?.folderId === "string" ? stored.folderId : null,
      activePath: typeof stored?.path === "string" ? stored.path : null,
      mainFolderId:
        typeof stored?.mainFolderId === "string" ? stored.mainFolderId : null,
    };
  } catch {
    // coercion-ok: storage this window can't read holds no selection to restore.
    return EMPTY;
  }
}

let snapshot: WorkingCopiesSnapshot = { ...EMPTY, ...storedSelection() };
const listeners = new Set<() => void>();
const reloadTimers = new Map<string, ReturnType<typeof setTimeout>>();
const readGenerations = new Map<string, number>();
const latestReads = new Map<string, Promise<ReadOutcome>>();
const readsInFlight = new Map<string, number>();
const subscribedFolderIds = new Set<string>();
let folderListGeneration = 0;
let stopWatching: (() => void) | null = null;

function publish(next: Partial<WorkingCopiesSnapshot>) {
  snapshot = { ...snapshot, ...next };
  for (const listener of listeners) listener();
}

function rememberSelection() {
  try {
    if (snapshot.selectedId) {
      window.sessionStorage.setItem(
        SELECTION_STORAGE_KEY,
        JSON.stringify({
          folderId: snapshot.selectedId,
          path: snapshot.activePath,
          mainFolderId: snapshot.mainFolderId,
        }),
      );
    } else {
      window.sessionStorage.removeItem(SELECTION_STORAGE_KEY);
    }
  } catch {
    // coercion-ok: without storage a reload starts with no selected copy.
  }
}

function isTemporary(folder: DesktopContentFilesFolder) {
  return folder.kind === "temporary" && Boolean(folder.id);
}

function isKnownWorkingCopy(folderId: string) {
  return snapshot.folders.some(
    (folder) => folder.id === folderId && isTemporary(folder),
  );
}

function mainFolderIdFor(folderId: string) {
  const copy = snapshot.folders.find(
    (folder) => folder.id === folderId && isTemporary(folder),
  );
  const repositoryId = copy?.repository?.localId;
  if (!repositoryId) return null;
  return (
    snapshot.folders.find(
      (folder) =>
        folder.kind !== "temporary" &&
        Boolean(folder.id) &&
        folder.repository?.localId === repositoryId,
    )?.id ?? null
  );
}

function rememberMainFolder() {
  if (!snapshot.selectedId) return;
  const mainFolderId = mainFolderIdFor(snapshot.selectedId);
  if (!mainFolderId || mainFolderId === snapshot.mainFolderId) return;
  publish({ mainFolderId });
  rememberSelection();
}

function isFolderNotFound(result: DesktopContentFilesResult) {
  return (
    !result.ok &&
    (result.code === "not-found" ||
      (!result.code && result.error === LEGACY_NOT_FOUND_ERROR))
  );
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function clearReload(folderId: string) {
  const timer = reloadTimers.get(folderId);
  if (timer) clearTimeout(timer);
  reloadTimers.delete(folderId);
}

function dropWorkingCopy(folderId: string) {
  const { [folderId]: _dropped, ...files } = snapshot.files;
  clearReload(folderId);
  readGenerations.delete(folderId);
  latestReads.delete(folderId);
  readsInFlight.delete(folderId);
  subscribedFolderIds.delete(folderId);
  const selected = snapshot.selectedId === folderId;
  const returnFolderId = selected
    ? (mainFolderIdFor(folderId) ?? snapshot.mainFolderId)
    : null;
  publish({
    folders: snapshot.folders.filter((folder) => folder.id !== folderId),
    files,
    ...(selected
      ? {
          selectedId: null,
          activePath: null,
          mainFolderId: null,
          vanishedId: folderId,
          returnFolderId,
        }
      : {}),
  });
  if (selected) rememberSelection();
}

async function folderPresence(
  desktop: DesktopContentFilesApi,
  folderId: string,
): Promise<FolderPresence> {
  try {
    const result = await desktop.getFolder({ folderId });
    if (result.ok) {
      return result.folder.id === folderId
        ? { status: "present", folder: result.folder }
        : { status: "unknown" };
    }
    return isFolderNotFound(result)
      ? { status: "missing" }
      : { status: "unknown" };
  } catch {
    // coercion-ok: a rejected bridge call says nothing about the folder; the next poll asks again.
    return { status: "unknown" };
  }
}

async function confirmWorkingCopy(
  desktop: DesktopContentFilesApi,
  folderId: string,
) {
  const presence = await folderPresence(desktop, folderId);
  if (presence.status === "missing") {
    dropWorkingCopy(folderId);
    return;
  }
  if (
    presence.status === "present" &&
    isTemporary(presence.folder) &&
    !snapshot.folders.some((folder) => folder.id === folderId)
  ) {
    publish({ folders: [...snapshot.folders, presence.folder] });
  }
}

async function refreshFolders() {
  const desktop = getDesktopContentFiles();
  if (!desktop) {
    publish({ loaded: true });
    if (snapshot.selectedId) dropWorkingCopy(snapshot.selectedId);
    return;
  }
  const generation = ++folderListGeneration;
  let result: DesktopContentFilesResult;
  try {
    result = await desktop.getFolder();
  } catch {
    return;
  }
  if (generation !== folderListGeneration) return;
  const listed = result.ok
    ? (result.folders ?? [result.folder])
    : isFolderNotFound(result)
      ? []
      : null;
  if (!listed) return;
  const present = new Set(listed.map((folder) => folder.id));
  const unconfirmed = snapshot.folders.filter(
    (folder) => folder.id && isTemporary(folder) && !present.has(folder.id),
  );
  const unconfirmedIds = new Set(
    unconfirmed.flatMap((folder) => (folder.id ? [folder.id] : [])),
  );
  if (snapshot.selectedId && !present.has(snapshot.selectedId)) {
    unconfirmedIds.add(snapshot.selectedId);
  }
  publish({ loaded: true, folders: [...listed, ...unconfirmed] });
  rememberMainFolder();
  for (const folderId of unconfirmedIds) {
    void confirmWorkingCopy(desktop, folderId);
  }
}

function workingCopyPages(
  sources: Record<string, string>,
  revisions: Record<string, string> | undefined,
): WorkingCopyPage[] {
  return Object.entries(sources)
    .filter(([path]) => isContentSourcePath(path))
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

function subscribeToChanges(desktop: DesktopContentFilesApi, folderId: string) {
  if (subscribedFolderIds.has(folderId) || !desktop.subscribeChanges) return;
  subscribedFolderIds.add(folderId);
  desktop.subscribeChanges({ folderId }).then(
    (result) => {
      if (!result.ok) subscribedFolderIds.delete(folderId);
    },
    () => subscribedFolderIds.delete(folderId),
  );
}

function scheduleReload(folderId: string, delay = RELOAD_DELAY_MS) {
  clearReload(folderId);
  reloadTimers.set(
    folderId,
    setTimeout(() => {
      reloadTimers.delete(folderId);
      void loadWorkingCopyFiles(folderId);
    }, delay),
  );
}

async function readWorkingCopyFolder(folderId: string): Promise<ReadOutcome> {
  const desktop = getDesktopContentFiles();
  if (!desktop) return "transient";
  const generation = (readGenerations.get(folderId) ?? 0) + 1;
  readGenerations.set(folderId, generation);
  clearReload(folderId);
  subscribeToChanges(desktop, folderId);
  const current = () => readGenerations.get(folderId) === generation;
  let read: DesktopContentFilesResult;
  readsInFlight.set(folderId, generation);
  try {
    read = await desktop.readFiles({ folderId });
  } catch (error) {
    read = { ok: false, error: errorMessage(error) };
  } finally {
    if (readsInFlight.get(folderId) === generation) {
      readsInFlight.delete(folderId);
    }
  }
  if (!current()) return "superseded";
  if (read.ok) {
    publish({
      files: {
        ...snapshot.files,
        [folderId]: {
          status: "ready",
          pages: workingCopyPages(read.sources ?? {}, read.revisions),
        },
      },
    });
    return "ready";
  }
  const presence = await folderPresence(desktop, folderId);
  if (!current()) return "superseded";
  if (presence.status === "missing") {
    dropWorkingCopy(folderId);
    return "missing";
  }
  const hasPages = snapshot.files[folderId]?.status === "ready";
  if (presence.status === "present" && !hasPages) {
    publish({
      files: {
        ...snapshot.files,
        [folderId]: { status: "error", error: read.error },
      },
    });
    return "error";
  }
  scheduleReload(folderId, RETRY_DELAY_MS);
  return "transient";
}

function loadWorkingCopyFiles(folderId: string) {
  const read = readWorkingCopyFolder(folderId);
  latestReads.set(folderId, read);
  return read;
}

function handleChange(change: DesktopContentFilesChange) {
  if (
    change.missing &&
    (isKnownWorkingCopy(change.folderId) ||
      change.folderId === snapshot.selectedId)
  ) {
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
    if (
      !snapshot.loaded ||
      snapshot.selectedId ||
      snapshot.folders.some(isTemporary)
    ) {
      void refreshFolders();
    }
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

export function isWorkingCopyRoute(pathname: string) {
  return WORKING_COPY_PATH.test(pathname);
}

export function useWorkingCopyEditor() {
  return useContext(WorkingCopyPagesContext) !== null;
}

export function isSelfContainedMediaSrc(src: string) {
  return /^(?:https?:\/\/|data:|blob:)/i.test(src);
}

export function openWorkingCopyPage(folderId: string, path: string | null) {
  if (
    snapshot.selectedId === folderId &&
    snapshot.activePath === path &&
    snapshot.vanishedId === null
  ) {
    return;
  }
  publish({
    selectedId: folderId,
    activePath: path,
    mainFolderId:
      mainFolderIdFor(folderId) ??
      (snapshot.selectedId === folderId ? snapshot.mainFolderId : null),
    vanishedId: null,
    returnFolderId: null,
  });
  rememberSelection();
  if (snapshot.loaded && !isKnownWorkingCopy(folderId)) void refreshFolders();
}

export function selectWorkingCopy(folderId: string | null) {
  if (folderId) {
    openWorkingCopyPage(
      folderId,
      snapshot.selectedId === folderId ? snapshot.activePath : null,
    );
    return;
  }
  if (snapshot.selectedId === null) return;
  publish({ selectedId: null, activePath: null, mainFolderId: null });
  rememberSelection();
}

export function acknowledgeVanishedWorkingCopy() {
  if (snapshot.vanishedId !== null || snapshot.returnFolderId !== null) {
    publish({ vanishedId: null, returnFolderId: null });
  }
}

export function workingCopyOpenRequestUrl(
  folderId: string,
  path: string | null,
) {
  const request = `${OPEN_REQUEST_HASH}${encodeURIComponent(folderId)}${
    path ? `${OPEN_REQUEST_PATH_PARAM}${encodeURIComponent(path)}` : ""
  }`;
  return `${appPath(WORKING_COPY_ROUTE)}${request}`;
}

export function takeWorkingCopyOpenRequest() {
  if (typeof window === "undefined") return;
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(OPEN_REQUEST_HASH)) return;
  window.history.replaceState(window.history.state, "", pathname + search);
  const request = hash.slice(OPEN_REQUEST_HASH.length);
  const separator = request.indexOf(OPEN_REQUEST_PATH_PARAM);
  let folderId = "";
  let path: string | null = null;
  try {
    folderId = decodeURIComponent(
      separator === -1 ? request : request.slice(0, separator),
    );
    path =
      separator === -1
        ? null
        : decodeURIComponent(
            request.slice(separator + OPEN_REQUEST_PATH_PARAM.length),
          ) || null;
  } catch {
    // coercion-ok: a malformed request names no working copy to open.
    return;
  }
  if (folderId) openWorkingCopyPage(folderId, path);
}

export function installWorkingCopyOpenRequests() {
  if (typeof window === "undefined") return;
  takeWorkingCopyOpenRequest();
  window.addEventListener("popstate", takeWorkingCopyOpenRequest);
  window.addEventListener("hashchange", takeWorkingCopyOpenRequest);
}

export function reloadWorkingCopyFiles(folderId: string) {
  publish({ files: { ...snapshot.files, [folderId]: { status: "loading" } } });
  void loadWorkingCopyFiles(folderId);
}

export async function readWorkingCopyPage(
  folderId: string,
  path: string,
): Promise<WorkingCopyPageRead> {
  let read = loadWorkingCopyFiles(folderId);
  let outcome = await read;
  while (outcome === "superseded") {
    const latest = latestReads.get(folderId);
    if (!latest || latest === read) break;
    read = latest;
    outcome = await read;
  }
  const files = snapshot.files[folderId];
  if (outcome !== "ready" || files?.status !== "ready") {
    return { status: "unavailable" };
  }
  const page = files.pages.find((candidate) => candidate.path === path);
  return page ? { status: "ready", page } : { status: "deleted" };
}

export function workingCopyRepresentation(
  folders: readonly DesktopContentFilesFolder[],
  activeId: string | null,
  isMainFolder: (folder: DesktopContentFilesFolder) => boolean,
) {
  const active = activeId
    ? folders.find((folder) => isTemporary(folder) && folder.id === activeId)
    : undefined;
  const activeRepositoryId = active?.repository?.localId;
  const main = folders.find(
    (folder) =>
      folder.kind !== "temporary" &&
      (active
        ? Boolean(activeRepositoryId) &&
          folder.repository?.localId === activeRepositoryId
        : isMainFolder(folder)),
  );
  const repositoryId = active ? activeRepositoryId : main?.repository?.localId;
  const workingCopies = repositoryId
    ? folders.filter(
        (folder) =>
          isTemporary(folder) && folder.repository?.localId === repositoryId,
      )
    : active
      ? [active]
      : [];
  return { main, workingCopies, selected: active };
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
  let result: DesktopContentFilesResult;
  try {
    result = await desktop.writeFile({
      folderId: input.folderId,
      path: input.path,
      content,
      expectedRevision: input.baseRevision,
    });
  } catch (error) {
    result = { ok: false, error: errorMessage(error) };
  }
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
  if (readsInFlight.has(input.folderId))
    void loadWorkingCopyFiles(input.folderId);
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
