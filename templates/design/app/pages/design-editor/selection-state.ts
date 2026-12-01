import type {
  CanvasFrameGeometry,
  CanvasFrameGeometryById,
} from "@shared/canvas-frames";
import type { CodeLayerNode, CodeLayerProjection } from "@shared/code-layer";
import type { DesignSourceType } from "@shared/source-mode";

import type { ScreenGeometrySelection } from "@/components/design/EditPanel";
import { getInitialFrameGeometry } from "@/components/design/multi-screen/frame-geometry";
import type {
  ElementInfo,
  ElementSelectionIntent,
} from "@/components/design/types";
import { prettyScreenName } from "@/lib/screen-names";
import { elementInfoFromCodeLayerNode } from "@/pages/design-editor/code-layer-state";

import {
  clampScreenFrameSize,
  readScreenSizeConstraints,
  type ScreenSizeConstraints,
} from "../../components/design/multi-screen/screen-sizing";
import type { GeometryHistorySelection } from "./history";
import type { DesignTool, EditorMode } from "./types";

const CONTENT_SIGNATURE_CACHE_MAX = 200;
const contentSignatureCache = new Map<string, string>();

export function clearScreenContentSignatureCache(): void {
  contentSignatureCache.clear();
}

export function getContentSignature(content: string): string {
  const cached = contentSignatureCache.get(content);
  if (cached !== undefined) return cached;
  let hash = 2166136261;
  for (let index = 0; index < content.length; index += 1) {
    hash ^= content.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const signature = `${content.length}:${hash.toString(36)}`;
  if (contentSignatureCache.size >= CONTENT_SIGNATURE_CACHE_MAX) {
    const oldestKey = contentSignatureCache.keys().next().value;
    if (oldestKey !== undefined) contentSignatureCache.delete(oldestKey);
  }
  contentSignatureCache.set(content, signature);
  return signature;
}

export function getOverviewScreenRuntimeReplacementKey({
  screenId,
  updatedAt,
  content,
}: {
  screenId: string;
  updatedAt?: string | null;
  content: string;
}) {
  return [screenId, updatedAt ?? "", getContentSignature(content)].join(":");
}

export function getOverviewScreenContentKey({
  screenId,
  screenIsActive,
  contentRenderRevision,
  updatedAt,
  content,
  useRuntimeReplacement,
}: {
  screenId: string;
  screenIsActive: boolean;
  contentRenderRevision: number;
  updatedAt?: string | null;
  content: string;
  useRuntimeReplacement: boolean;
}): string {
  if (useRuntimeReplacement) return `${screenId}:inline-overview`;
  return screenIsActive
    ? [screenId, contentRenderRevision].join(":")
    : [screenId, updatedAt ?? "", getContentSignature(content), 0].join(":");
}

export function shouldUseOverviewRuntimeReplacement({
  sourceType,
  externalSnapshotHtml,
}: {
  sourceType?: DesignSourceType | null;
  externalSnapshotHtml?: string | null;
}) {
  return sourceType === "inline" && !externalSnapshotHtml;
}

export function shouldIncludeScreenRenameContentOverride(args: {
  fileType: string;
  sourceType: DesignSourceType;
  persistedContent: string;
  freshContent: string;
}): boolean {
  return (
    args.fileType.toLowerCase() === "html" &&
    args.sourceType === "inline" &&
    args.freshContent !== args.persistedContent
  );
}

export function dedupeStringIds(ids: string[]): string[] {
  return Array.from(new Set(ids.filter(Boolean)));
}

export function sameStringIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function pendingEditTargetsSelectedElement(args: {
  editSourceId?: string | null;
  editSelector: string;
  selectedSourceId?: string | null;
  selectedSelector?: string | null;
}): boolean {
  if (args.editSourceId && args.selectedSourceId) {
    return args.selectedSourceId === args.editSourceId;
  }
  return Boolean(
    args.selectedSelector && args.selectedSelector === args.editSelector,
  );
}

export function isScreenRootElementInfo(info: ElementInfo | null | undefined) {
  const tagName = info?.tagName?.toUpperCase();
  return tagName === "BODY" || tagName === "HTML";
}

export function overviewSelectionTargetsElement(args: {
  selectedElement: ElementInfo | null | undefined;
  selectedLayerIds: readonly string[];
  fileIds: readonly string[];
}): boolean {
  const fileIds = new Set(args.fileIds);
  if (
    args.selectedLayerIds.some(
      (layerId) =>
        layerId && !layerId.startsWith("__") && !fileIds.has(layerId),
    )
  ) {
    return true;
  }
  return Boolean(
    args.selectedElement && !isScreenRootElementInfo(args.selectedElement),
  );
}

export function selectionIncludesLockedLayer(
  selectedLayerIds: readonly string[],
  lockedIds: ReadonlySet<string>,
): boolean {
  return selectedLayerIds.some((layerId) => lockedIds.has(layerId));
}

export function overviewNudgeTargetsElement(args: {
  targetScreenIds: readonly string[];
  explicitScreenIds: readonly string[];
  selectedElement: ElementInfo | null | undefined;
  selectedLayerIds: readonly string[];
  fileIds: readonly string[];
}): boolean {
  const explicitScreenIds = new Set(args.explicitScreenIds);
  if (
    args.targetScreenIds.length > 0 &&
    args.targetScreenIds.every((screenId) => explicitScreenIds.has(screenId))
  ) {
    return false;
  }
  return overviewSelectionTargetsElement(args);
}

export function getMarqueeScreenSelectionIds(args: {
  additive: boolean;
  baseSelectedScreenIds: readonly string[];
  hitScreenIds: readonly string[];
}): string[] {
  if (!args.additive) return [...new Set(args.hitScreenIds)];
  return [...new Set([...args.baseSelectedScreenIds, ...args.hitScreenIds])];
}

export function shouldMirrorSelectedElementToAgentChat(
  info: ElementInfo | null | undefined,
): info is ElementInfo {
  if (!info || isScreenRootElementInfo(info)) return false;
  const text = info.textContent?.replace(/\s+/g, " ").trim();
  if (!text) return true;
  const labelText = text.replace(/^[^A-Za-z0-9]+/, "").toLowerCase();
  return !labelText.startsWith("nothing here yet");
}

export function shouldIgnoreOverviewLayerCreationEcho(args: {
  pendingLayerId: string | null | undefined;
  pendingScreenId: string | null | undefined;
  screenId: string;
  info?: ElementInfo | null;
  resolvedLayerId?: string | null;
  event: "select" | "clear";
}) {
  if (!args.pendingLayerId) return false;
  if (args.pendingScreenId && args.pendingScreenId !== args.screenId) {
    return false;
  }
  if (args.event === "clear" || isScreenRootElementInfo(args.info)) {
    return true;
  }
  const echoedLayerId =
    args.info?.sourceId ?? args.info?.id ?? args.info?.pendingNodeId;
  return (
    args.resolvedLayerId === args.pendingLayerId ||
    (args.pendingScreenId === args.screenId &&
      echoedLayerId === args.pendingLayerId)
  );
}

export function getSelectedScreenIdsForEditorState(args: {
  activeFileId: string | null | undefined;
  overviewSelectedScreenIds: string[];
  viewMode: "single" | "overview";
}) {
  const { activeFileId, overviewSelectedScreenIds, viewMode } = args;
  if (viewMode === "overview") {
    return overviewSelectedScreenIds.length
      ? overviewSelectedScreenIds
      : activeFileId
        ? [activeFileId]
        : [];
  }
  return activeFileId ? [activeFileId] : [];
}

export function resolveAvailableActiveFileId(args: {
  activeFileId: string | null | undefined;
  availableFileIds: Iterable<string>;
  defaultFileId: string | null | undefined;
}): string | null {
  const availableFileIds = new Set(args.availableFileIds);
  if (args.activeFileId && availableFileIds.has(args.activeFileId)) {
    return args.activeFileId;
  }
  return args.defaultFileId && availableFileIds.has(args.defaultFileId)
    ? args.defaultFileId
    : null;
}

export interface OverviewScreenGeometrySource {
  id: string;
  width?: number;
  height?: number;
  heightMode?: ScreenGeometrySelection["heightMode"];
  sizeConstraints?: ScreenSizeConstraints;
}

type ResolvedScreenFrameGeometry = CanvasFrameGeometry &
  Required<Pick<CanvasFrameGeometry, "x" | "y" | "width" | "height">>;

export function resolveOverviewScreenFrameGeometry(args: {
  screen: OverviewScreenGeometrySource;
  screenIndex: number;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  naturalHeight?: number;
  sizeConstraints?: ScreenSizeConstraints;
}): ResolvedScreenFrameGeometry {
  const fallbackGeometry = getInitialFrameGeometry(args.screenIndex, {
    width: args.screen.width ?? 1280,
    height: args.screen.height ?? 2560,
  });
  const persistedGeometry = args.canvasFrameGeometryById[args.screen.id] ?? {};
  const geometry = {
    ...fallbackGeometry,
    ...persistedGeometry,
    x: persistedGeometry.x ?? fallbackGeometry.x,
    y: persistedGeometry.y ?? fallbackGeometry.y,
    width: persistedGeometry.width ?? fallbackGeometry.width,
    height: persistedGeometry.height ?? fallbackGeometry.height,
  };
  if (
    args.screen.heightMode === "hug" &&
    typeof args.naturalHeight === "number" &&
    Number.isFinite(args.naturalHeight) &&
    args.naturalHeight > 0
  ) {
    geometry.height = args.naturalHeight;
  }
  return args.sizeConstraints
    ? clampScreenFrameSize(geometry, args.sizeConstraints)
    : geometry;
}

export function getOverviewScreenExportGeometryById(args: {
  overviewScreens: OverviewScreenGeometrySource[];
  canvasFrameGeometryById: CanvasFrameGeometryById;
  naturalHeightsById?: Record<string, number>;
  screenRootComputedStylesById?: Record<string, Record<string, string>>;
}): CanvasFrameGeometryById {
  const geometryById: CanvasFrameGeometryById = {};
  args.overviewScreens.forEach((screen, screenIndex) => {
    geometryById[screen.id] = resolveOverviewScreenFrameGeometry({
      screen,
      screenIndex,
      canvasFrameGeometryById: args.canvasFrameGeometryById,
      naturalHeight: args.naturalHeightsById?.[screen.id],
      sizeConstraints: readScreenSizeConstraints(
        args.screenRootComputedStylesById?.[screen.id],
      ),
    });
  });
  return geometryById;
}

export function getSelectedScreenGeometryForInspector(args: {
  selectedInspectorElementCount: number;
  selectedScreenIds: string[];
  overviewScreens: Array<{
    id: string;
    filename: string;
    title?: string;
    width?: number;
    height?: number;
    heightMode?: ScreenGeometrySelection["heightMode"];
  }>;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  naturalHeightsById?: Record<string, number>;
  screenRootComputedStylesById?: Record<string, Record<string, string>>;
}): ScreenGeometrySelection | null {
  if (args.selectedInspectorElementCount > 0) return null;
  if (args.selectedScreenIds.length !== 1) return null;
  const screenId = args.selectedScreenIds[0];
  if (!screenId) return null;
  const screenIndex = args.overviewScreens.findIndex(
    (screen) => screen.id === screenId,
  );
  if (screenIndex < 0) return null;
  const screen = args.overviewScreens[screenIndex];
  if (!screen) return null;
  const geometry = resolveOverviewScreenFrameGeometry({
    screen,
    screenIndex,
    canvasFrameGeometryById: args.canvasFrameGeometryById,
    naturalHeight: args.naturalHeightsById?.[screenId],
    sizeConstraints: readScreenSizeConstraints(
      args.screenRootComputedStylesById?.[screenId],
    ),
  });
  return {
    id: screen.id,
    title: screen.title ?? prettyScreenName(screen.filename),
    x: geometry.x,
    y: geometry.y,
    width: geometry.width,
    height: geometry.height,
    rotation: geometry.rotation ?? 0,
    heightMode: screen.heightMode,
    sizeConstraints: readScreenSizeConstraints(
      args.screenRootComputedStylesById?.[screenId],
    ),
  };
}

function fileIdFromLayerSelectionId(
  layerId: string,
  fileIds: ReadonlySet<string>,
): string | null {
  const normalized = layerId.startsWith("code:")
    ? layerId.slice("code:".length)
    : layerId;
  return fileIds.has(normalized) ? normalized : null;
}

export function getOverviewScreenIdsFromLayerSelection(args: {
  fileIds: string[];
  layerIds: string[];
}) {
  const fileIds = new Set(args.fileIds);
  const seen = new Set<string>();
  const selectedScreenIds: string[] = [];
  args.layerIds.forEach((layerId) => {
    const fileId = fileIdFromLayerSelectionId(layerId, fileIds);
    if (!fileId || seen.has(fileId)) return;
    seen.add(fileId);
    selectedScreenIds.push(fileId);
  });
  return selectedScreenIds;
}

export function getOverviewEnterTarget(args: {
  activeFileId: string | null | undefined;
  overviewSelectedScreenIds: string[];
}) {
  const { activeFileId, overviewSelectedScreenIds } = args;
  if (overviewSelectedScreenIds.length === 0) {
    return activeFileId ?? null;
  }
  if (activeFileId && overviewSelectedScreenIds.includes(activeFileId)) {
    return activeFileId;
  }
  return (
    overviewSelectedScreenIds[overviewSelectedScreenIds.length - 1] ?? null
  );
}

export function getSidebarCodeLayerSelectionState(args: {
  activeFileId?: string | null;
  currentViewMode: "single" | "overview";
  ownerFileId?: string | null;
  overviewSelectedScreenIds: string[];
  screenFileIds?: string[];
}) {
  const {
    activeFileId,
    currentViewMode,
    ownerFileId,
    overviewSelectedScreenIds,
    screenFileIds,
  } = args;
  const ownerScreenId =
    ownerFileId && (!screenFileIds || screenFileIds.includes(ownerFileId))
      ? ownerFileId
      : null;
  return {
    viewMode:
      currentViewMode === "single" &&
      ownerScreenId !== null &&
      ownerScreenId === activeFileId
        ? ("single" as const)
        : ("overview" as const),
    overviewSelectedScreenIds: ownerScreenId
      ? [ownerScreenId]
      : ownerFileId
        ? []
        : overviewSelectedScreenIds,
  };
}

export function shouldLimitEditorChromeUntilContentReady(args: {
  fileCount: number;
  hasActiveCanvasContent: boolean;
  generating: boolean;
  pendingGenerationActive: boolean;
}) {
  const {
    fileCount,
    generating,
    hasActiveCanvasContent,
    pendingGenerationActive,
  } = args;
  return (
    (fileCount === 0 || !hasActiveCanvasContent) &&
    (generating || pendingGenerationActive)
  );
}

export function shouldDisableExportsUntilCanvasFramesExist(args: {
  canvasFrameCount: number;
  generating: boolean;
  pendingGenerationActive: boolean;
}) {
  return (
    args.canvasFrameCount === 0 &&
    (args.generating || args.pendingGenerationActive)
  );
}

export function shouldEscapeToOverview(args: {
  activeTool: DesignTool;
  mode: EditorMode;
  pinMode: boolean;
  selectedElement: ElementInfo | null;
  selectedLayerIds: readonly string[];
  viewMode: "single" | "overview";
}) {
  const {
    activeTool,
    mode,
    pinMode,
    selectedElement,
    selectedLayerIds,
    viewMode,
  } = args;
  return (
    viewMode === "single" &&
    !selectedElement &&
    selectedLayerIds.length === 0 &&
    !pinMode &&
    mode === "edit" &&
    activeTool === "move"
  );
}

export function isDocumentShellCodeLayerNode(node: {
  tag: string;
  layerNameSource: string;
}): boolean {
  return (
    (node.tag === "html" || node.tag === "body") &&
    node.layerNameSource === "tag"
  );
}

export function hasSelectableCodeLayerParent(args: {
  parentNode: { tag: string; layerNameSource: string } | null | undefined;
}): boolean {
  return (
    args.parentNode != null && !isDocumentShellCodeLayerNode(args.parentNode)
  );
}

export function shouldClearBridgeSelectionOnEmptyMarquee(args: {
  resolvedCount: number;
  additive: boolean | undefined;
}): boolean {
  return args.resolvedCount === 0 && !args.additive;
}

export function resolveMarqueeAdditive(
  intent: ElementSelectionIntent | undefined,
): boolean {
  if (intent?.range || intent?.shiftKey) return true;
  if (intent?.metaKey || intent?.ctrlKey) return false;
  return Boolean(intent?.additive);
}

export function shouldClearSelectionForReviewThreadTarget(args: {
  activeFileId?: string | null;
  targetId?: string | null;
  boardFileId?: string | null;
}): boolean {
  if (args.targetId === null) {
    return Boolean(args.boardFileId && args.activeFileId !== args.boardFileId);
  }
  return Boolean(args.targetId && args.targetId !== args.activeFileId);
}

export function computeOverviewScreenPickSelectionIds(args: {
  pickedId: string;
  shiftKeyHeld: boolean;
  currentSelectedLayerIds: string[];
}): string[] {
  return args.shiftKeyHeld ? args.currentSelectedLayerIds : [args.pickedId];
}

export function overviewScreenSelectionForPendingEcho(args: {
  screenIds: string[];
  pendingLayerId: string | null;
  screenFileIds: ReadonlySet<string>;
}): string[] {
  const pendingLayerIsChild = Boolean(
    args.pendingLayerId &&
    !args.pendingLayerId.startsWith("__") &&
    !args.screenFileIds.has(args.pendingLayerId),
  );
  return pendingLayerIsChild ? [] : args.screenIds;
}

export function updateExplicitOverviewScreenSelection(args: {
  previousSelectedScreenIds: readonly string[];
  selectedScreenIds: readonly string[];
  currentExplicitScreenIds: readonly string[];
  ownerDerivedScreenIds: ReadonlySet<string>;
  additive: boolean;
  marqueeSelectedScreenIds?: readonly string[];
}): string[] {
  const selectedScreenIds = [...new Set(args.selectedScreenIds)];
  const selected = new Set(selectedScreenIds);
  const explicit = args.currentExplicitScreenIds.filter(
    (screenId, index, ids) =>
      selected.has(screenId) && ids.indexOf(screenId) === index,
  );
  const previouslySelected = new Set(args.previousSelectedScreenIds);
  for (const screenId of selectedScreenIds) {
    if (
      (!args.additive || !args.ownerDerivedScreenIds.has(screenId)) &&
      (!args.additive || !previouslySelected.has(screenId)) &&
      !explicit.includes(screenId)
    ) {
      explicit.push(screenId);
    }
  }
  for (const screenId of args.marqueeSelectedScreenIds ?? []) {
    if (selected.has(screenId) && !explicit.includes(screenId)) {
      explicit.push(screenId);
    }
  }
  return explicit;
}

export function reconcileSelectedLayerIdsForOverviewScreens(args: {
  selectedLayerIds: readonly string[];
  screenFileIds: ReadonlySet<string>;
  selectedScreenIds: readonly string[];
}): string[] {
  const selectedScreens = new Set(args.selectedScreenIds);
  return args.selectedLayerIds.filter((id) => {
    const fileId = fileIdFromLayerSelectionId(id, args.screenFileIds);
    return fileId === null || selectedScreens.has(fileId);
  });
}

export function shouldResetBreakpointAfterOverviewSelectionClear(args: {
  selectedScreenIds: readonly string[];
  previousSelectedScreenIds: readonly string[];
  viewMode: "single" | "overview";
  activeBreakpointWidth: number | undefined;
  intent: ElementSelectionIntent | undefined;
}): boolean {
  return (
    args.selectedScreenIds.length === 0 &&
    args.previousSelectedScreenIds.length > 0 &&
    args.viewMode === "overview" &&
    args.activeBreakpointWidth !== undefined &&
    args.intent?.source === "marquee" &&
    args.intent.final === true &&
    args.intent.additive !== true &&
    args.intent.cancelled !== true &&
    args.intent.screenSelectionToggle === undefined
  );
}

export function applyExplicitOverviewScreenSelectionToggle(args: {
  currentExplicitScreenIds: readonly string[];
  screenId: string;
  selected: boolean;
}): string[] {
  const explicit = [...new Set(args.currentExplicitScreenIds)];
  if (!args.selected) {
    return explicit.filter((screenId) => screenId !== args.screenId);
  }
  return explicit.includes(args.screenId)
    ? explicit
    : [...explicit, args.screenId];
}

export function explicitOverviewScreenSelectionForHistory(args: {
  selection: GeometryHistorySelection;
  screenFileIds: ReadonlySet<string>;
}): string[] {
  const { selection, screenFileIds } = args;
  if (selection.explicitOverviewScreenIds !== undefined) {
    return selection.explicitOverviewScreenIds.filter((screenId) =>
      screenFileIds.has(screenId),
    );
  }
  const restoresChildLayerSelection = selection.selectedLayerIds.some(
    (layerId) =>
      layerId && !layerId.startsWith("__") && !screenFileIds.has(layerId),
  );
  return restoresChildLayerSelection
    ? []
    : selection.overviewSelectedScreenIds.filter((screenId) =>
        screenFileIds.has(screenId),
      );
}

export function buildActiveFileNodeIdSet(
  projection: CodeLayerProjection,
): Set<string> {
  const ids = new Set<string>();
  for (const n of projection.nodes) {
    ids.add(n.id);
    const attrId = n.dataAttributes["data-agent-native-node-id"];
    if (attrId) ids.add(attrId);
  }
  return ids;
}

export function isUserOriginatedSelectionIntent(
  intent: ElementSelectionIntent | undefined,
): boolean {
  return Boolean(intent);
}

export function selectionHistorySnapshotsEqual(
  a: GeometryHistorySelection,
  b: GeometryHistorySelection,
): boolean {
  return (
    a.activeFileId === b.activeFileId &&
    sameStringIds(a.overviewSelectedScreenIds, b.overviewSelectedScreenIds) &&
    sameStringIds(a.selectedLayerIds, b.selectedLayerIds) &&
    sameStringIds(
      a.explicitOverviewScreenIds ?? [],
      b.explicitOverviewScreenIds ?? [],
    )
  );
}

export function elementInfoForSelectionSnapshot(
  selection: GeometryHistorySelection,
  codeLayerOwnerByNodeId: ReadonlyMap<string, { node: CodeLayerNode }>,
): ElementInfo | null {
  if (selection.selectedLayerIds.length !== 1) return null;
  const owner = codeLayerOwnerByNodeId.get(selection.selectedLayerIds[0]!);
  return owner ? elementInfoFromCodeLayerNode(owner.node) : null;
}

export function resolveEffectiveSelectedLayerIds(
  filtered: string[],
  selectedElementLayerId: string | null,
): string[] {
  if (selectedElementLayerId && !filtered.includes(selectedElementLayerId)) {
    return filtered.length > 1
      ? [...filtered, selectedElementLayerId]
      : [selectedElementLayerId];
  }
  return filtered;
}
