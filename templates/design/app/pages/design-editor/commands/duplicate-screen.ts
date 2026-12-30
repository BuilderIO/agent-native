import { useActionMutation } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  numericDesignDataWriteError,
  type CanvasFrameGeometry,
  type CanvasFrameGeometryById,
} from "@shared/canvas-frames";
import {
  DUPLICATE_SCREEN_GAP,
  duplicateGeometriesOverlap,
  getDuplicateScreenGeometry,
  getFirstFreeDuplicateGeometry,
} from "@shared/duplicate-screen-geometry";
import { annotateScreenHtmlForPersist } from "@shared/screen-annotation";
import {
  screenFrameTypeForCopy,
  STORED_SCREEN_FRAME_TYPES,
} from "@shared/screen-frame-type";
import type { QueryClient } from "@tanstack/react-query";
import type { RefObject } from "react";

import {
  getCanonicalScreenStack,
  getInitialFrameGeometry,
} from "@/components/design/multi-screen/frame-geometry";
import { requestPreviewParses } from "@/components/design/multi-screen/preview-parse-warmer";
import type {
  DuplicateMode,
  FrameGeometry,
} from "@/components/design/multi-screen/types";
import {
  nextDuplicatedFilename,
  normalizedDesignFileType,
  reassignDuplicatedNodeIds,
} from "@/pages/design-editor/canvas-primitive-insert";
import {
  captureDesignFileIds,
  contentIdentifiesCopy,
  createMayHaveSaved,
  createdFileIdFromResult,
  findPersistedFile,
  isPersistedFilePresent,
  reconcileCreatedFile,
  savedFilenameFromResult,
} from "@/pages/design-editor/commands/file-creation-recovery";
import type { DesignDataOperation } from "@/pages/design-editor/data-operations";
import { applyDesignDataOperations } from "@/pages/design-editor/data-operations";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  getCanvasFrameGeometry,
  getDesignDataRecord,
} from "@/pages/design-editor/design-data-geometry-utils";
import {
  applyDuplicateStackHistoryChange,
  type DuplicateStackHistoryChange,
  type FileCreationHistoryEntry,
} from "@/pages/design-editor/history";
import type { DesignFile } from "@/pages/design-editor/types";

import { designMetadataQueryKey } from "../design-query-key";

const WIDGET_DUPLICATE_SCREEN_METADATA_KEYS = [
  "width",
  "height",
  "heightPinned",
  "heightMode",
  "breakpointHeights",
  "frameType",
] as const;

interface DuplicateBatchState {
  sourceIds: Set<string>;
  completedSourceIds: Set<string>;
  succeededSourceIds: Set<string>;
  copyIds: Set<string>;
  pendingFilenames: Set<string>;
  failedFilenames: string[];
  toastId?: string;
}

const duplicateBatchStatesByPendingMap = new WeakMap<
  Map<string, FrameGeometry>,
  Map<string, DuplicateBatchState>
>();

function duplicateBatchState(
  pendingGeometries: Map<string, FrameGeometry>,
  historyBatchId: string | undefined,
  sourceIds: readonly string[],
): DuplicateBatchState | undefined {
  if (!historyBatchId) return undefined;
  let batches = duplicateBatchStatesByPendingMap.get(pendingGeometries);
  if (!batches) {
    batches = new Map();
    duplicateBatchStatesByPendingMap.set(pendingGeometries, batches);
  }
  let state = batches.get(historyBatchId);
  if (!state) {
    state = {
      sourceIds: new Set(),
      completedSourceIds: new Set(),
      succeededSourceIds: new Set(),
      copyIds: new Set(),
      pendingFilenames: new Set(),
      failedFilenames: [],
    };
    batches.set(historyBatchId, state);
  }
  sourceIds.forEach((sourceId) => state!.sourceIds.add(sourceId));
  return state;
}

function settleDuplicateBatchSource(
  pendingGeometries: Map<string, FrameGeometry>,
  historyBatchId: string | undefined,
  state: DuplicateBatchState | undefined,
  sourceId: string,
  copyId?: string,
) {
  if (!historyBatchId || !state) return;
  state.completedSourceIds.add(sourceId);
  if (copyId) state.copyIds.add(copyId);
  if ([...state.sourceIds].every((id) => state!.completedSourceIds.has(id))) {
    duplicateBatchStatesByPendingMap
      .get(pendingGeometries)
      ?.delete(historyBatchId);
  }
}

export interface DuplicateScreenRecoveryEntry {
  sourceScreenId: string;
  fileId?: string;
  knownFileIds?: string[];
  content?: string;
  fileType?: DesignFile["fileType"];
  geometry?: FrameGeometry;
  screenMetadata?: Record<string, unknown>;
  localhostScreen?: Record<string, unknown>;
}

function isCompleteFrameGeometry(
  geometry: CanvasFrameGeometry | undefined,
): geometry is FrameGeometry {
  return (
    geometry !== undefined &&
    [geometry.x, geometry.y, geometry.width, geometry.height].every(
      (value) => typeof value === "number" && Number.isFinite(value),
    )
  );
}

function widgetDuplicateScreenMetadata(
  metadata: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  const result: Record<string, unknown> = {};
  for (const key of WIDGET_DUPLICATE_SCREEN_METADATA_KEYS) {
    const value = metadata[key];
    if (key === "width" || key === "height") {
      if (typeof value === "number" && Number.isFinite(value)) {
        result[key] = value;
      }
    } else if (key === "heightPinned") {
      if (typeof value === "boolean") result[key] = value;
    } else if (key === "heightMode") {
      if (value === "auto" || value === "fixed" || value === "hug") {
        result[key] = value;
      }
    } else if (key === "frameType") {
      if (STORED_SCREEN_FRAME_TYPES.some((type) => type === value)) {
        result[key] = value;
      }
    } else if (
      key === "breakpointHeights" &&
      value !== undefined &&
      numericDesignDataWriteError(
        ["screenMetadata", "duplicate", "breakpointHeights"],
        value,
      ) === null
    ) {
      result[key] = value;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function rebaseDispatchedCanvasGeometry(
  dispatched: CanvasFrameGeometry,
  geometryAtStart: CanvasFrameGeometry | undefined,
  latest: CanvasFrameGeometry | undefined,
): CanvasFrameGeometry {
  if (!isCompleteFrameGeometry(latest)) {
    return { ...dispatched, ...latest };
  }
  if (!isCompleteFrameGeometry(geometryAtStart)) return latest;

  return {
    ...latest,
    x: latest.x === geometryAtStart.x ? (dispatched.x ?? latest.x) : latest.x,
    y: latest.y === geometryAtStart.y ? (dispatched.y ?? latest.y) : latest.y,
    width:
      latest.width === geometryAtStart.width
        ? (dispatched.width ?? latest.width)
        : latest.width,
    height:
      latest.height === geometryAtStart.height
        ? (dispatched.height ?? latest.height)
        : latest.height,
    rotation:
      latest.rotation === geometryAtStart.rotation
        ? (dispatched.rotation ?? latest.rotation)
        : latest.rotation,
  };
}

function reserveDuplicateGeometry(
  filename: string,
  candidate: FrameGeometry,
  occupiedGeometries: readonly FrameGeometry[],
  pendingGeometries: ReadonlyMap<string, FrameGeometry>, // i18n-ignore: type syntax is not rendered copy
  preserveRequestedPosition: boolean,
  sameBatchFilenames?: ReadonlySet<string>,
  gap = DUPLICATE_SCREEN_GAP,
): FrameGeometry {
  const existingReservation = pendingGeometries.get(filename);
  const otherPending = [...pendingGeometries.entries()]
    .filter(
      ([pendingFilename]) =>
        pendingFilename !== filename &&
        !(
          preserveRequestedPosition && sameBatchFilenames?.has(pendingFilename)
        ),
    )
    .map(([, geometry]) => geometry);
  const existingReservationIsFree =
    existingReservation !== undefined &&
    !occupiedGeometries.some((geometry) =>
      duplicateGeometriesOverlap(existingReservation, geometry, gap),
    ) &&
    !otherPending.some((geometry) =>
      duplicateGeometriesOverlap(existingReservation, geometry, gap),
    );
  const reserved = existingReservationIsFree
    ? { ...existingReservation }
    : preserveRequestedPosition &&
        !otherPending.some((geometry) =>
          duplicateGeometriesOverlap(candidate, geometry, gap),
        )
      ? { ...candidate }
      : getFirstFreeDuplicateGeometry(
          candidate,
          [...occupiedGeometries, ...otherPending],
          gap,
        );
  if (existingReservation) {
    reserved.z = existingReservation.z;
  } else if (reserved.x === candidate.x && reserved.y === candidate.y) {
    const overlappingZ = occupiedGeometries
      .filter((geometry) => duplicateGeometriesOverlap(candidate, geometry, 0))
      .map((geometry) => geometry.z ?? 0);
    if (overlappingZ.length > 0) {
      reserved.z = Math.max(reserved.z ?? 0, ...overlappingZ) + 1;
    }
  }
  const pendingZ = otherPending.map((geometry) => geometry.z ?? 0);
  if (!existingReservation && pendingZ.length > 0) {
    reserved.z = Math.max(reserved.z ?? 0, ...pendingZ) + 1;
  }
  return reserved;
}

function duplicateStackGeometry(args: {
  mode?: DuplicateMode;
  screenId: string;
  screens: OverviewScreen[];
  geometryById: CanvasFrameGeometryById;
  sourceIds: readonly string[];
}) {
  const screens = args.screens.some((screen) => screen.id === args.screenId)
    ? args.screens
    : [...args.screens, { id: args.screenId } as OverviewScreen];
  const orderedIds = getCanonicalScreenStack(screens, args.geometryById);
  const sourceIds = new Set(args.sourceIds);
  sourceIds.add(args.screenId);
  const before: Record<string, number | null> = {};
  const after: Record<string, number> = {};
  const copyZBySourceId = new Map<string, number>();
  if (args.mode === "alt-drag") {
    let topZ = orderedIds.reduce(
      (highest, id, index) =>
        Math.max(highest, args.geometryById[id]?.z ?? index),
      -1,
    );
    for (const id of orderedIds) {
      if (sourceIds.has(id)) copyZBySourceId.set(id, ++topZ);
    }
    return { before, after, copyZBySourceId };
  }
  let z = 0;
  for (const id of orderedIds) {
    const current = args.geometryById[id];
    const nextZ = z++;
    if (current && current.z !== nextZ) {
      before[id] = current.z ?? null;
      after[id] = nextZ;
    }
    if (sourceIds.has(id)) copyZBySourceId.set(id, z++);
  }
  return { before, after, copyZBySourceId };
}

function duplicateStackChangeBetween(
  before: CanvasFrameGeometryById,
  after: CanvasFrameGeometryById,
): DuplicateStackHistoryChange | undefined {
  const change: DuplicateStackHistoryChange = { before: {}, after: {} };
  for (const frameId of new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ])) {
    const previous = before[frameId];
    const next = after[frameId];
    if (!previous || !next || previous.z === next.z) continue;
    change.before[frameId] = previous.z ?? null;
    change.after[frameId] = next.z ?? 0;
  }
  return Object.keys(change.after).length > 0 ? change : undefined;
}

function duplicateStackDataOperations(
  before: CanvasFrameGeometryById,
  after: CanvasFrameGeometryById,
): DesignDataOperation[] {
  const operations: DesignDataOperation[] = [];
  for (const frameId of new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ])) {
    const previousZ = before[frameId]?.z;
    const nextZ = after[frameId]?.z;
    if (previousZ === nextZ) continue;
    const path = ["canvasFrames", frameId, "z"] as [string, ...string[]];
    if (nextZ === undefined) operations.push({ op: "delete", path });
    else operations.push({ op: "set", path, value: nextZ });
  }
  return operations;
}

export interface DuplicateScreenArgs {
  canEditDesign: boolean;
  widgetEmbed: boolean;
  createFileAsync: ReturnType<
    typeof useActionMutation<undefined, undefined, "create-file">
  >["mutateAsync"];
  deleteFileAsync: ReturnType<
    typeof useActionMutation<undefined, undefined, "delete-file">
  >["mutateAsync"];
  designDataJsonRef: RefObject<Record<string, unknown>>;
  duplicateRecoveryRef: RefObject<Map<string, DuplicateScreenRecoveryEntry>>;
  displayedCanvasFrameGeometryById?: CanvasFrameGeometryById;
  files: DesignFile[];
  fileMetadata?: readonly Pick<DesignFile, "id" | "filename">[];
  sourceSignal?: AbortSignal;
  loadSource?: (id: string) => Promise<DesignFile | undefined>;
  getCurrentScreenContentForDuplicate?: (
    screenId: string,
  ) => string | undefined;
  focusCreatedScreen: (
    screenId: string,
    geometry: FrameGeometry,
    options?: {
      preserveCamera?: boolean;
      suppressLineupRecenter?: boolean;
    },
  ) => void;
  id: string | undefined;
  liveFrameGeometryRef: RefObject<CanvasFrameGeometryById>;
  optimisticallyInsertCreatedFile: (args: {
    fileId: string;
    filename: string;
    fileType: DesignFile["fileType"];
    content: string;
    result?: Record<string, unknown> | null;
  }) => void;
  overviewScreens: OverviewScreen[];
  pendingDuplicateGeometriesRef: RefObject<Map<string, FrameGeometry>>;
  pendingDuplicateFilenamesRef: RefObject<Set<string>>;
  duplicateInFlightRef: RefObject<Set<string>>;
  queryClient: QueryClient;
  recordFileCreationHistoryEntry: (entry: FileCreationHistoryEntry) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  updateDesignAsync: ReturnType<
    typeof useActionMutation<undefined, undefined, "update-design">
  >["mutateAsync"];
  writeFrameGeometrySnapshot: (
    geometryById: CanvasFrameGeometryById,
    options?: {
      replacePendingGeometrySave?: boolean;
      syncViewportFrameIds?: string[];
      pinHeightFrameIds?: string[];
    },
  ) => void;
}

export async function runDuplicateScreen(
  {
    canEditDesign,
    widgetEmbed,
    createFileAsync,
    deleteFileAsync,
    designDataJsonRef,
    duplicateRecoveryRef,
    displayedCanvasFrameGeometryById,
    files,
    fileMetadata = files,
    sourceSignal,
    loadSource,
    getCurrentScreenContentForDuplicate,
    focusCreatedScreen,
    id,
    liveFrameGeometryRef,
    optimisticallyInsertCreatedFile,
    overviewScreens,
    pendingDuplicateGeometriesRef,
    pendingDuplicateFilenamesRef,
    duplicateInFlightRef,
    queryClient,
    recordFileCreationHistoryEntry,
    t,
    updateDesignAsync,
    writeFrameGeometrySnapshot,
  }: DuplicateScreenArgs,
  screenId: string,
  request?: {
    mode?: DuplicateMode;
    duplicateStackSourceIds?: string[];
    canvasPosition?: { x: number; y: number };
    canvasFrameGeometryById?: CanvasFrameGeometryById;
    preserveCamera?: boolean;
    historyBatchId?: string;
  },
) {
  if (!id || !canEditDesign) return undefined;
  const duplicateStackSourceIds = request?.duplicateStackSourceIds ?? [
    screenId,
  ];
  const duplicateBatch = duplicateBatchState(
    pendingDuplicateGeometriesRef.current,
    request?.historyBatchId,
    duplicateStackSourceIds,
  );
  const reportMissing = (filename: string, message: string) => {
    if (!duplicateBatch || duplicateBatch.sourceIds.size === 1) {
      toast.add({ type: "error", title: message });
      return;
    }
    const failed = duplicateBatch.failedFilenames;
    failed.push(filename);
    duplicateBatch.toastId = toast.add({
      id: duplicateBatch.toastId,
      type: "error",
      title: `${t("designEditor.toasts.screenDuplicateError")} (${failed.length}/${duplicateBatch.sourceIds.size})`,
      description: failed.join(", "),
    });
  };
  const settleSource = () =>
    settleDuplicateBatchSource(
      pendingDuplicateGeometriesRef.current,
      request?.historyBatchId,
      duplicateBatch,
      screenId,
    );
  const loaded = files.find((file) => file.id === screenId);
  const metadata = loaded ?? fileMetadata.find((file) => file.id === screenId);
  if (!metadata) {
    reportMissing(screenId, t("designEditor.sourceLoadFailed"));
    settleSource();
    return undefined;
  }
  const canvasFrameGeometryById = {
    ...displayedCanvasFrameGeometryById,
    ...request?.canvasFrameGeometryById,
  };
  const pendingFilenames = pendingDuplicateFilenamesRef.current;
  const recoveries = duplicateRecoveryRef.current;
  const persistedGeometry = getCanvasFrameGeometry(designDataJsonRef.current);
  for (const [pendingFilename] of pendingDuplicateGeometriesRef.current) {
    const file = fileMetadata.find(
      ({ filename }) => filename === pendingFilename,
    );
    if (!file) {
      if (
        !pendingFilenames.has(pendingFilename) &&
        !recoveries.has(pendingFilename) &&
        !duplicateInFlightRef.current.has(pendingFilename)
      ) {
        pendingDuplicateGeometriesRef.current.delete(pendingFilename);
      }
      continue;
    }
    if (
      [
        persistedGeometry[file.id],
        liveFrameGeometryRef.current[file.id],
        canvasFrameGeometryById[file.id],
      ].some(isCompleteFrameGeometry)
    ) {
      pendingDuplicateGeometriesRef.current.delete(pendingFilename);
    }
  }
  for (const pendingFilename of pendingFilenames) {
    if (
      fileMetadata.some((file) => file.filename === pendingFilename) &&
      !recoveries.has(pendingFilename)
    ) {
      pendingFilenames.delete(pendingFilename);
    }
  }
  const recoveryEntry = [...recoveries.entries()].find(
    ([, recovery]) => recovery.sourceScreenId === screenId,
  );
  const recoveryState = recoveryEntry?.[1];
  const knownFileIds = new Set(
    recoveryState?.knownFileIds ??
      captureDesignFileIds({ queryClient, designId: id, files }),
  );
  const filename =
    recoveryEntry?.[0] ??
    nextDuplicatedFilename(
      [
        ...fileMetadata,
        ...files,
        ...[...pendingFilenames].map((name) => ({ filename: name })),
      ],
      metadata.filename,
    );
  const recoveredFileId = recoveryEntry?.[1].fileId;
  if (duplicateInFlightRef.current.has(filename)) {
    settleSource();
    return undefined;
  }
  if (!recoveryEntry) pendingFilenames.add(filename);
  duplicateInFlightRef.current.add(filename);
  const sourceOverviewScreen = overviewScreens.find(
    (screen) => screen.id === screenId,
  );
  const fallbackGeometry = getInitialFrameGeometry(overviewScreens.length, {
    width: sourceOverviewScreen?.width ?? 1280,
    height: sourceOverviewScreen?.height ?? 2560,
  });
  const persistedGeometryAtStart = getCanvasFrameGeometry(
    designDataJsonRef.current,
  );
  const sourceGeometry =
    [
      canvasFrameGeometryById[screenId],
      liveFrameGeometryRef.current[screenId],
      persistedGeometryAtStart[screenId],
    ].find(isCompleteFrameGeometry) ?? fallbackGeometry;
  const currentFrameGeometry = { ...persistedGeometryAtStart };
  for (const [frameId, liveGeometry] of Object.entries(
    liveFrameGeometryRef.current,
  )) {
    currentFrameGeometry[frameId] = {
      ...persistedGeometryAtStart[frameId],
      ...liveGeometry,
    };
  }
  for (const [frameId, geometry] of Object.entries(currentFrameGeometry)) {
    const persistedZ = persistedGeometryAtStart[frameId]?.z;
    if (typeof persistedZ === "number") {
      currentFrameGeometry[frameId] = { ...geometry, z: persistedZ };
    }
  }
  const geometryAtStartBeforeCanvasSnapshot = { ...currentFrameGeometry };
  for (const [frameId, canvasGeometry] of Object.entries(
    canvasFrameGeometryById,
  )) {
    if (isCompleteFrameGeometry(canvasGeometry)) {
      currentFrameGeometry[frameId] = {
        ...currentFrameGeometry[frameId],
        ...canvasGeometry,
      };
    }
  }
  currentFrameGeometry[screenId] = {
    ...sourceGeometry,
    z: persistedGeometry[screenId]?.z ?? sourceGeometry.z,
  };
  const batchCopyIds = duplicateBatch?.copyIds ?? new Set<string>();
  const stackScreens = new Map(
    overviewScreens
      .filter((screen) => !batchCopyIds.has(screen.id))
      .map((screen) => [screen.id, screen]),
  );
  for (const frameId of Object.keys(currentFrameGeometry)) {
    if (!batchCopyIds.has(frameId) && !stackScreens.has(frameId)) {
      stackScreens.set(frameId, { id: frameId } as OverviewScreen);
    }
  }
  const stackGeometry = Object.fromEntries(
    Object.entries(currentFrameGeometry).filter(
      ([frameId]) => !batchCopyIds.has(frameId),
    ),
  );
  const duplicateStack = duplicateStackGeometry({
    mode: request?.mode,
    screenId,
    screens: [...stackScreens.values()],
    geometryById: stackGeometry,
    sourceIds: duplicateStackSourceIds,
  });
  const occupiedGeometries = Object.entries(currentFrameGeometry)
    .filter(([frameId]) => frameId !== screenId)
    .map(([, geometry]) => geometry)
    .filter(isCompleteFrameGeometry);
  const placementGap = DUPLICATE_SCREEN_GAP;
  const adjacentGeometry = getDuplicateScreenGeometry(
    sourceGeometry,
    occupiedGeometries,
    placementGap,
  );
  const explicitDropPosition =
    request?.mode === "alt-drag" ? request.canvasPosition : undefined;
  const requestedGeometry: FrameGeometry =
    recoveryState?.geometry ??
    (explicitDropPosition
      ? {
          ...sourceGeometry,
          x: explicitDropPosition.x,
          y: explicitDropPosition.y,
          z: adjacentGeometry.z,
        }
      : adjacentGeometry);
  const preserveExplicitDropPosition = explicitDropPosition !== undefined;
  const initiallyReservedGeometry =
    recoveryState?.geometry ??
    reserveDuplicateGeometry(
      filename,
      requestedGeometry,
      occupiedGeometries,
      pendingDuplicateGeometriesRef.current,
      preserveExplicitDropPosition,
      duplicateBatch?.pendingFilenames,
      placementGap,
    );
  const initialStackZ = duplicateStack.copyZBySourceId.get(screenId);
  let createdGeometry = {
    ...initiallyReservedGeometry,
    z:
      request?.mode === "alt-click" || request?.mode === "cmd-d"
        ? (initialStackZ ?? initiallyReservedGeometry.z ?? 0)
        : Math.max(
            initialStackZ ?? requestedGeometry.z ?? 0,
            initiallyReservedGeometry.z ?? 0,
          ),
  };
  pendingDuplicateGeometriesRef.current.set(filename, createdGeometry);
  duplicateBatch?.pendingFilenames.add(filename);
  const sourceMetadataById = getDesignDataRecord(
    designDataJsonRef.current,
    "screenMetadata",
  );
  const sourceMetadata = getDesignDataRecord(sourceMetadataById, screenId);
  const sourceType = sourceMetadata.sourceType;
  const carriesRuntimeMetadata =
    sourceType === "localhost" || sourceType === "fusion";
  const metadataToCopy = carriesRuntimeMetadata
    ? sourceMetadata
    : Object.fromEntries(
        [
          "sourceType",
          "width",
          "height",
          "heightPinned",
          "heightMode",
          "breakpointHeights",
          "frameType",
        ].flatMap((key) =>
          key in sourceMetadata ? [[key, sourceMetadata[key]]] : [],
        ),
      );
  const currentScreenMetadata =
    Object.keys(metadataToCopy).length > 0 ? { ...metadataToCopy } : undefined;
  const currentLocalhostScreen = carriesRuntimeMetadata
    ? getDesignDataRecord(
        getDesignDataRecord(designDataJsonRef.current, "localhostScreens"),
        screenId,
      )
    : {};
  const currentLocalhostMetadata =
    Object.keys(currentLocalhostScreen).length > 0
      ? { ...currentLocalhostScreen }
      : undefined;
  const copiedOrRecoveredScreenMetadata =
    recoveryState && "screenMetadata" in recoveryState
      ? recoveryState.screenMetadata
      : currentScreenMetadata;
  const screenMetadata = widgetEmbed
    ? widgetDuplicateScreenMetadata(copiedOrRecoveredScreenMetadata)
    : copiedOrRecoveredScreenMetadata;
  const copiedOrRecoveredLocalhostScreen =
    recoveryState && "localhostScreen" in recoveryState
      ? recoveryState.localhostScreen
      : currentLocalhostMetadata;
  const localhostScreen = widgetEmbed
    ? undefined
    : copiedOrRecoveredLocalhostScreen;
  let placedFileId: string | undefined;
  let createdFileId: string | undefined;
  let duplicateBatchCopyId: string | undefined;
  let appliedDuplicateStackChange: DuplicateStackHistoryChange | undefined;
  const canCleanupCreatedFile = recoveredFileId === undefined;
  // Reserve the entire selection synchronously. A slow source read must not
  // reinterpret a later move or a sibling copy as part of the initial canvas.
  // coercion-ok: a rejected read follows the named failure path below.
  const source =
    loaded ?? (await loadSource?.(screenId).catch(() => undefined));
  if (!source || sourceSignal?.aborted) {
    duplicateInFlightRef.current.delete(filename);
    if (!recoveryEntry) {
      pendingFilenames.delete(filename);
      pendingDuplicateGeometriesRef.current.delete(filename);
      duplicateBatch?.pendingFilenames.delete(filename);
    }
    settleSource();
    if (!sourceSignal?.aborted) {
      reportMissing(metadata.filename, t("designEditor.sourceLoadFailed"));
    }
    return undefined;
  }
  const content =
    recoveryState?.content ??
    reassignDuplicatedNodeIds(
      loaded
        ? (getCurrentScreenContentForDuplicate?.(screenId) ?? source.content)
        : source.content,
    );
  const fileType =
    recoveryState?.fileType ?? normalizedDesignFileType(source.fileType);
  const frameType = screenFrameTypeForCopy({
    designData: designDataJsonRef.current,
    fileId: screenId,
    content,
  });
  const createFile = () =>
    createFileAsync({
      designId: id,
      filename,
      content,
      fileType,
      ...(frameType ? { frameType } : {}),
      ...(!widgetEmbed ? { duplicateSourceFileId: screenId } : {}),
      ifNameTaken: "next-free",
    } as any);
  const callCreateFile = () => {
    try {
      return Promise.resolve(createFile());
    } catch (error) {
      return Promise.reject(error);
    }
  };
  // The copy's markup is known before the server answers, so its annotation and
  // parse run during the round trip instead of in the frame that inserts it.
  setTimeout(() => {
    requestPreviewParses([annotateScreenHtmlForPersist(content, fileType)]);
  }, 0);
  const createPromise = !recoveryEntry
    ? callCreateFile().catch(async (error: unknown) => {
        // The response was lost, not refused, so the copy may be saved. Look
        // for it once, when its node ids can tell it from another tab's copy
        // made at the same moment.
        if (!createMayHaveSaved(error) || !contentIdentifiesCopy(content)) {
          throw error;
        }
        const saved = await reconcileCreatedFile({
          queryClient,
          designId: id,
          filename,
          content,
          fileType,
          files,
          knownFileIds,
        }).catch(() => undefined);
        if (!saved) throw error;
        return { id: saved.id, filename: saved.filename };
      })
    : Promise.resolve().then(() => {
        if (!recoveredFileId) {
          return reconcileCreatedFile({
            queryClient,
            designId: id,
            filename,
            content,
            fileType,
            files,
            knownFileIds,
          }).then((reconciled) =>
            reconciled
              ? { id: reconciled.id, filename: reconciled.filename }
              : callCreateFile(),
          );
        }
        return findPersistedFile({
          queryClient,
          designId: id,
          fileId: recoveredFileId,
        }).then((persisted) => {
          // The saved file, with the name it was saved under.
          if (persisted) return persisted;
          if (persisted === null) {
            recoveries.set(filename, {
              sourceScreenId: screenId,
              ...recoveryState,
              fileId: undefined,
            });
            return callCreateFile();
          }
          throw new Error(
            `Unable to verify recovered file "${filename}" before retrying`,
          );
        });
      });
  const operation = createPromise
    .then(async (rawResult: any) => {
      let result = rawResult;
      let nextId = createdFileIdFromResult(result);
      if (!nextId) {
        recoveries.set(filename, {
          sourceScreenId: screenId,
          content,
          fileType,
          geometry: createdGeometry,
          screenMetadata,
          localhostScreen,
          knownFileIds: [...knownFileIds],
        });
        const reconciled = await reconcileCreatedFile({
          queryClient,
          designId: id,
          filename,
          content,
          fileType,
          files,
          knownFileIds,
        });
        if (reconciled) {
          result = reconciled;
          nextId = reconciled.id;
        }
      }
      if (!nextId) {
        throw new Error(
          `Failed to duplicate "${filename}": create-file returned no id and no persisted file could be reconciled`,
        );
      }
      if (canCleanupCreatedFile) createdFileId = nextId;
      duplicateBatchCopyId = nextId;
      duplicateBatch?.copyIds.add(nextId);
      const latestPersistedGeometry = getCanvasFrameGeometry(
        designDataJsonRef.current,
      );
      const latestGeometry: CanvasFrameGeometryById = {
        ...latestPersistedGeometry,
      };
      for (const [frameId, liveGeometry] of Object.entries(
        liveFrameGeometryRef.current,
      )) {
        latestGeometry[frameId] = {
          ...latestPersistedGeometry[frameId],
          ...liveGeometry,
        };
        const persistedZ = latestPersistedGeometry[frameId]?.z;
        if (typeof persistedZ === "number") {
          latestGeometry[frameId] = {
            ...latestGeometry[frameId],
            z: persistedZ,
          };
        }
      }
      for (const [frameId, canvasGeometry] of Object.entries(
        canvasFrameGeometryById,
      )) {
        if (isCompleteFrameGeometry(canvasGeometry)) {
          latestGeometry[frameId] = rebaseDispatchedCanvasGeometry(
            canvasGeometry,
            geometryAtStartBeforeCanvasSnapshot[frameId],
            latestGeometry[frameId],
          );
        }
      }
      const latestSourceGeometry =
        [latestGeometry[screenId], sourceGeometry].find(
          isCompleteFrameGeometry,
        ) ?? sourceGeometry;
      latestGeometry[screenId] = latestSourceGeometry;
      const completedBatchCopyIds =
        duplicateBatch?.copyIds ?? new Set<string>();
      const latestScreens = new Map(
        overviewScreens
          .filter((screen) => !completedBatchCopyIds.has(screen.id))
          .map((screen) => [screen.id, screen]),
      );
      for (const frameId of Object.keys(latestGeometry)) {
        if (
          !completedBatchCopyIds.has(frameId) &&
          !latestScreens.has(frameId)
        ) {
          latestScreens.set(frameId, { id: frameId } as OverviewScreen);
        }
      }
      const latestStackGeometry = Object.fromEntries(
        Object.entries(latestGeometry).filter(
          ([frameId]) => !completedBatchCopyIds.has(frameId),
        ),
      );
      const landingStack = duplicateStackGeometry({
        mode: request?.mode,
        screenId,
        screens: [...latestScreens.values()],
        geometryById: latestStackGeometry,
        sourceIds: duplicateStackSourceIds,
      });
      const latestOccupiedGeometries = Object.entries(latestGeometry)
        .filter(
          ([frameId]) =>
            frameId !== screenId && !completedBatchCopyIds.has(frameId),
        )
        .map(([, geometry]) => geometry)
        .filter(isCompleteFrameGeometry);
      const latestAdjacentGeometry = getDuplicateScreenGeometry(
        latestSourceGeometry,
        latestOccupiedGeometries,
        placementGap,
      );
      const latestRequestedGeometry: FrameGeometry =
        recoveryState?.geometry ??
        (explicitDropPosition
          ? {
              ...latestSourceGeometry,
              x: explicitDropPosition.x,
              y: explicitDropPosition.y,
              z: latestAdjacentGeometry.z,
            }
          : latestAdjacentGeometry);
      const reservedGeometry =
        recoveryState?.geometry ??
        reserveDuplicateGeometry(
          filename,
          latestRequestedGeometry,
          latestOccupiedGeometries,
          pendingDuplicateGeometriesRef.current,
          preserveExplicitDropPosition,
          duplicateBatch?.pendingFilenames,
          placementGap,
        );
      const landingStackZ = landingStack.copyZBySourceId.get(screenId);
      createdGeometry = {
        ...reservedGeometry,
        z:
          request?.mode === "alt-click" || request?.mode === "cmd-d"
            ? (landingStackZ ?? reservedGeometry.z ?? 0)
            : Math.max(
                landingStackZ ?? latestRequestedGeometry.z ?? 0,
                reservedGeometry.z ?? 0,
              ),
      };
      pendingDuplicateGeometriesRef.current.set(filename, createdGeometry);
      const appliedStack = applyDuplicateStackHistoryChange(
        latestGeometry,
        landingStack,
        "redo",
      );
      appliedDuplicateStackChange = duplicateStackChangeBetween(
        latestGeometry,
        appliedStack.geometryById,
      );
      const nextFrameGeometry = {
        ...appliedStack.geometryById,
        [nextId]: createdGeometry,
      };
      writeFrameGeometrySnapshot(nextFrameGeometry);
      const dataOperations: DesignDataOperation[] = [
        ...duplicateStackDataOperations(
          latestGeometry,
          appliedStack.geometryById,
        ),
        {
          op: "set",
          path: ["canvasFrames", nextId],
          value: createdGeometry,
        },
      ];
      if (screenMetadata) {
        for (const [field, value] of Object.entries(screenMetadata)) {
          if (field === "connectionId") continue;
          dataOperations.push({
            op: "set",
            path: ["screenMetadata", nextId, field],
            value,
          });
        }
      }
      if (localhostScreen) {
        for (const [field, value] of Object.entries(localhostScreen)) {
          if (field === "connectionId") continue;
          dataOperations.push({
            op: "set",
            path: ["localhostScreens", nextId, field],
            value,
          });
        }
      }
      const nextData = applyDesignDataOperations(
        designDataJsonRef.current,
        dataOperations,
      );
      designDataJsonRef.current = nextData;
      queryClient.setQueryData(
        designMetadataQueryKey(id),
        (old: Record<string, unknown> | undefined) => {
          if (!old || typeof old !== "object") return old;
          return { ...old, data: JSON.stringify(nextData) };
        },
      );
      await updateDesignAsync({
        id,
        dataOperations,
      } as any);
      placedFileId = nextId;
      // Another tab or the agent may have taken the name first, so the copy
      // can be saved under a free one near it. Pending bookkeeping stays keyed
      // by the name this duplicate asked for.
      const savedFilename = savedFilenameFromResult(result, filename);
      optimisticallyInsertCreatedFile({
        fileId: nextId,
        filename: savedFilename,
        fileType,
        content,
        result,
      });
      // The canvas selects the completed group. Switching the active editor
      // for every intermediate save loads each copy and moves the camera.
      if (
        request?.mode !== "cmd-d" ||
        !duplicateBatch?.succeededSourceIds.size
      ) {
        focusCreatedScreen(nextId, createdGeometry, {
          preserveCamera: Boolean(request?.preserveCamera),
          suppressLineupRecenter: Boolean(request?.preserveCamera),
        });
      }
      recordFileCreationHistoryEntry({
        filename: savedFilename,
        content,
        fileType,
        createdFileId: nextId,
        geometry: createdGeometry,
        preserveCamera: request?.preserveCamera,
        historyBatchId: request?.historyBatchId,
        ...(appliedDuplicateStackChange
          ? { duplicateStack: appliedDuplicateStackChange }
          : {}),
        screenMetadata,
        localhostScreen,
      });
      settleDuplicateBatchSource(
        pendingDuplicateGeometriesRef.current,
        request?.historyBatchId,
        duplicateBatch,
        screenId,
        nextId,
      );
      recoveries.delete(filename);
      pendingFilenames.delete(filename);
      duplicateBatch?.succeededSourceIds.add(screenId);
      if (
        !duplicateBatch ||
        duplicateBatch.succeededSourceIds.size === duplicateBatch.sourceIds.size
      ) {
        toast.add({
          type: "success",
          title: t("designEditor.toasts.screenDuplicated"),
        });
      }
      return nextId;
    })
    .catch(async (error: unknown) => {
      let errorMessage =
        error instanceof Error
          ? error.message
          : t("designEditor.toasts.screenDuplicateError");
      // A client-side error after placement cannot undo a committed copy.
      if (placedFileId) {
        recoveries.delete(filename);
        pendingFilenames.delete(filename);
        settleSource();
        await queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
        toast.add({ type: "error", title: errorMessage });
        return placedFileId;
      }
      let survivingFileId = createdFileId ?? recoveredFileId;
      if (createdFileId && canCleanupCreatedFile) {
        try {
          await deleteFileAsync({
            id: createdFileId,
            allowLockedLayers: true,
          } as any);
          survivingFileId = undefined;
          recoveries.delete(filename);
          pendingFilenames.delete(filename);
          pendingDuplicateGeometriesRef.current.delete(filename);
        } catch (cleanupError) {
          const cleanupMessage =
            cleanupError instanceof Error
              ? cleanupError.message
              : t("designEditor.toasts.screenDuplicateError");
          errorMessage = `${errorMessage}; cleanup failed: ${cleanupMessage}`;
          const present = await isPersistedFilePresent({
            queryClient,
            designId: id,
            fileId: createdFileId,
          });
          if (present !== false) {
            recoveries.set(filename, {
              sourceScreenId: screenId,
              fileId: createdFileId,
              knownFileIds: [...knownFileIds],
              content,
              fileType,
              geometry: createdGeometry,
              screenMetadata,
              localhostScreen,
            });
          } else {
            survivingFileId = undefined;
            recoveries.set(filename, {
              sourceScreenId: screenId,
              content,
              fileType,
              screenMetadata,
              localhostScreen,
              knownFileIds: [...knownFileIds],
            });
            pendingFilenames.delete(filename);
            pendingDuplicateGeometriesRef.current.delete(filename);
          }
        }
      } else if (recoveredFileId) {
        const present = await isPersistedFilePresent({
          queryClient,
          designId: id,
          fileId: recoveredFileId,
        });
        if (present === false) {
          survivingFileId = undefined;
          recoveries.set(filename, {
            sourceScreenId: screenId,
            content,
            fileType,
            screenMetadata,
            localhostScreen,
            knownFileIds: [...knownFileIds],
          });
          pendingFilenames.delete(filename);
          pendingDuplicateGeometriesRef.current.delete(filename);
        }
      }
      const duplicateFileId = createdFileId ?? recoveredFileId;
      if (
        survivingFileId === undefined &&
        (duplicateFileId || appliedDuplicateStackChange)
      ) {
        const persistedGeometry = getCanvasFrameGeometry(
          designDataJsonRef.current,
        );
        let nextGeometry: CanvasFrameGeometryById = {
          ...persistedGeometry,
        };
        for (const [frameId, liveGeometry] of Object.entries(
          liveFrameGeometryRef.current,
        )) {
          nextGeometry[frameId] = {
            ...persistedGeometry[frameId],
            ...liveGeometry,
          };
          const persistedZ = persistedGeometry[frameId]?.z;
          if (typeof persistedZ === "number") {
            nextGeometry[frameId] = { ...nextGeometry[frameId], z: persistedZ };
          }
        }
        if (duplicateFileId) delete nextGeometry[duplicateFileId];
        if (appliedDuplicateStackChange) {
          const freshStackEntries = Object.entries(
            appliedDuplicateStackChange.after,
          ).filter(
            ([frameId, afterZ]) =>
              (nextGeometry[frameId]?.z ?? null) === afterZ,
          );
          const rollbackStackChange: DuplicateStackHistoryChange = {
            before: Object.fromEntries(
              freshStackEntries.map(([frameId]) => [
                frameId,
                appliedDuplicateStackChange!.before[frameId] ?? null,
              ]),
            ),
            after: Object.fromEntries(freshStackEntries),
          };
          nextGeometry = applyDuplicateStackHistoryChange(
            nextGeometry,
            rollbackStackChange,
            "undo",
          ).geometryById;
        }
        writeFrameGeometrySnapshot(nextGeometry);
      } else if (!recoveries.has(filename)) {
        pendingFilenames.delete(filename);
        pendingDuplicateGeometriesRef.current.delete(filename);
      }
      if (duplicateBatchCopyId && duplicateBatchCopyId !== survivingFileId) {
        duplicateBatch?.copyIds.delete(duplicateBatchCopyId);
      }
      settleDuplicateBatchSource(
        pendingDuplicateGeometriesRef.current,
        request?.historyBatchId,
        duplicateBatch,
        screenId,
        survivingFileId,
      );
      await queryClient.invalidateQueries({
        queryKey: ["action", "get-design"],
      });
      if (!survivingFileId && (duplicateFileId || !createMayHaveSaved(error))) {
        reportMissing(filename, errorMessage);
      } else {
        toast.add({ type: "error", title: errorMessage });
      }
      return undefined;
    })
    .finally(() => {
      duplicateInFlightRef.current.delete(filename);
    });
  return operation;
}
