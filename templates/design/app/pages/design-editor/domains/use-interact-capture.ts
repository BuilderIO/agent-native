import {
  actionErrorMessage,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { AppEventProperties } from "@shared/app-events";
import type {
  CodeLayerProjection,
  CodeLayerTreeNode,
} from "@shared/code-layer";
import {
  CAPTURE_MAX_DIMENSION_PX,
  INTERACT_ALT_STATE,
  INTERACT_CANCEL,
  INTERACT_LIVE_CONTEXTMENU,
  INTERACT_MARK,
  INTERACT_MARK_RECT,
  INTERACT_PICK,
  INTERACT_PING,
  INTERACT_READY,
  INTERACT_REVIEW_WATCH,
  INTERACT_SELECT,
  parseInteractPickChain,
  parseInteractRect,
  type InteractCaptureMode,
  type InteractPickStep,
  type InteractRect,
} from "@shared/interact-capture";
import { itemAt } from "@shared/item-at";
import { useCallback, useEffect, useRef, useState } from "react";

import type { InteractCaptureTarget } from "@/components/design/editor/DesignBottomToolbar";
import type { RefreshChoice } from "@/components/design/FrameChangeMenu";
import {
  isDesignHotkeyBlockedByOpenLayer,
  isDesignHotkeyEditableTarget,
} from "@/hooks/useDesignHotkeys";
import { sendToDesignAgentChat } from "@/lib/agent-chat";
import { trackDesignRelay } from "@/lib/design-relay-tracking";
import { resolveCodeLayerTargetFromBridge } from "@/pages/design-editor/code-layer-state";

import { useAnStudioEnabled } from "../../../lib/an-studio";
import type { RuntimeLayerSnapshot } from "../command-types";
import {
  interactCaptureSupport,
  interactFrameForMessage,
  interactFrameForScreen,
  interactFrames,
  isInteractFrame,
  isRunningAppFrame,
  postToInteractFrame,
  requestInteractCapture,
  screenIdForInteractFrame,
  type InteractCaptureSupport,
} from "../interact-capture-frames";
import {
  type BuildLanding,
  nextBuildLanding,
  readyTickKey,
} from "./build-landing";

type Translate = (key: string, values?: Record<string, unknown>) => string;

export interface InteractPickTagStep {
  layerId: string;
  label: string;
  chainIndex: number;
}

export interface InteractPick {
  fileId: string;
  steps: InteractPickTagStep[];
  activeLayerId: string;
  selector: string;
  tag: string;
  anchor: InteractRect;
  route: string | null;
}

export interface InteractCaptureControls {
  selectActive: boolean;
  toggleSelect: () => void;
  startSelecting: () => void;
  stopSelect: () => void;
  capture: (target: InteractCaptureTarget) => void;
  capturing: boolean;
  refreshFrameName: string | null;
  pick: InteractPick | null;
  selectPickStep: (layerId: string) => void;
  selectCaptureDisabledReason: string | null;
  commentActive: boolean;
  commentAvailable: boolean;
  toggleComment: () => void;
  stopComment: () => void;
  commentPinsShown: boolean;
  liveMenu: LiveMenu | null;
  closeLiveMenu: () => void;
  pickLiveMenu: (menu: LiveMenu) => void;
  copyLiveMenuToDesign: (menu: LiveMenu) => void;
}

interface FileModel {
  fileId: string;
  projection: CodeLayerProjection;
  tree: CodeLayerTreeNode[];
}

function treeNodeName(
  tree: readonly CodeLayerTreeNode[],
  id: string,
): string | null {
  const stack = [...tree];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.id === id) return node.name;
    stack.push(...node.children);
  }
  return null;
}

export function resolveInteractPickSteps(
  chain: readonly InteractPickStep[],
  model: FileModel,
): InteractPickTagStep[] | null {
  const steps: InteractPickTagStep[] = [];
  const seen = new Set<string>();
  chain.forEach((step, chainIndex) => {
    const resolution = resolveCodeLayerTargetFromBridge(
      model.projection,
      step.selector,
      step.sourceId ?? undefined,
    );
    if (resolution.status !== "resolved") return;
    const node = resolution.node;
    if (node.tag === "html" || node.tag === "body" || seen.has(node.id)) return;
    seen.add(node.id);
    steps.push({
      layerId: node.id,
      label: treeNodeName(model.tree, node.id) || node.layerName,
      chainIndex,
    });
  });
  if (steps[0]?.chainIndex !== 0) return null;
  return steps.reverse();
}

export type LiveMenu = {
  frame: HTMLIFrameElement;
  fileId: string;
  chain: InteractPickStep[];
  route: string | null;
  left: number;
  top: number;
};

export function frameRectToWindow(
  frame: HTMLIFrameElement,
  rect: InteractRect,
): InteractRect {
  const frameRect = frame.getBoundingClientRect();
  const scaleX =
    frame.clientWidth > 0 ? frameRect.width / frame.clientWidth : 1;
  const scaleY =
    frame.clientHeight > 0 ? frameRect.height / frame.clientHeight : 1;
  return {
    left: frameRect.left + rect.left * scaleX,
    top: frameRect.top + rect.top * scaleY,
    width: rect.width * scaleX,
    height: rect.height * scaleY,
  };
}

const RUNNING_APP_LAYERS_WAIT_MS = 3_000;
const REVIEW_CARD_SELECTOR = "[data-review-popover]";
const OPEN_MENU_LAYER_SELECTOR =
  '[role="menu"][data-open], [role="alertdialog"][data-open]';

function supportMessage(
  support: InteractCaptureSupport,
  t: Translate,
): string | null {
  if (support === "connecting") {
    return t("designEditor.interactCapture.notLoaded");
  }
  if (support === "url-page") {
    return t("designEditor.interactCapture.unsupportedUrlPage");
  }
  if (support === "no-screen") {
    return t("designEditor.interactCapture.noScreen");
  }
  return null;
}

function captureFailureMessage(reason: string, t: Translate): string {
  if (reason === "snapshot-too-large") {
    return t("designEditor.interactCapture.tooLarge");
  }
  if (reason === "nothing-picked") {
    return t("designEditor.interactCapture.nothingPicked");
  }
  return t("designEditor.interactCapture.unreadable");
}

function capDimension(value: number): number {
  return Math.min(CAPTURE_MAX_DIMENSION_PX, Math.max(1, value));
}

export function useInteractCapture({
  t,
  designId,
  interactActive,
  singleScreenView,
  activeScreen,
  canEditDesign,
  canComment,
  commentsHidden,
  showComments,
  getFileModel,
  selectLayer,
  setActiveFileId,
  onRuntimeLayerSnapshot,
  showOnCanvas,
  refreshFrame = null,
  pendingRefreshId = null,
  pendingRefreshChoice = "keep",
  onPendingRefreshStarted,
}: {
  pendingRefreshId?: string | null;
  pendingRefreshChoice?: RefreshChoice;
  onPendingRefreshStarted?: () => void;
  refreshFrame?: {
    id: string;
    name: string;
    mode: "page" | "visible";
    route: string;
    buildRunning: boolean;
    buildBatchId?: string;
  } | null;
  t: Translate;
  designId: string | undefined;
  interactActive: boolean;
  singleScreenView: boolean;
  activeScreen:
    | { id: string; sourceType?: string; content?: string }
    | null
    | undefined;
  canEditDesign: boolean;
  canComment: boolean;
  commentsHidden: boolean;
  showComments: () => void;
  getFileModel: (fileId: string) => FileModel | null;
  selectLayer: (layerId: string) => void;
  setActiveFileId: (fileId: string) => void;
  onRuntimeLayerSnapshot: (
    fileId: string,
    snapshot: RuntimeLayerSnapshot,
  ) => void;
  showOnCanvas: (screenId: string) => void;
}): InteractCaptureControls {
  const [selectActive, setSelectActive] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [pick, setPick] = useState<InteractPick | null>(null);
  const purposeRef = useRef<"select" | "part">("select");
  const pickFrameRef = useRef<HTMLIFrameElement | null>(null);
  const pickChainRef = useRef<InteractPickStep[]>([]);
  const selectActiveRef = useRef(selectActive);
  selectActiveRef.current = selectActive;
  const [readyScreenIds, setReadyScreenIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [readyTicks, setReadyTicks] = useState<Record<string, number>>({});
  const latestRef = useRef({
    getFileModel,
    selectLayer,
    setActiveFileId,
    onRuntimeLayerSnapshot,
    showOnCanvas,
    t,
  });
  latestRef.current = {
    getFileModel,
    selectLayer,
    setActiveFileId,
    onRuntimeLayerSnapshot,
    showOnCanvas,
    t,
  };
  const anStudioEnabled = useAnStudioEnabled();
  const captureMutation = useActionMutation("capture-screen-to-canvas");
  const captureMutationRef = useRef(captureMutation.mutateAsync);
  captureMutationRef.current = captureMutation.mutateAsync;

  const support = interactCaptureSupport(
    activeScreen,
    Boolean(activeScreen && readyScreenIds.has(activeScreen.id)),
  );
  const selectCaptureDisabledReason = supportMessage(support, t);
  const [commentActive, setCommentActive] = useState(false);
  const commentActiveRef = useRef(commentActive);
  commentActiveRef.current = commentActive;
  const commentAvailable =
    interactActive && singleScreenView && canComment && support === "supported";
  const commentPinsShown = commentAvailable && !commentsHidden;
  const commentPinsShownRef = useRef(commentPinsShown);
  commentPinsShownRef.current = commentPinsShown;
  const activeScreenIdRef = useRef(activeScreen?.id);
  activeScreenIdRef.current = activeScreen?.id;

  const broadcastSelect = useCallback((active: boolean) => {
    interactFrames().forEach((frame) =>
      postToInteractFrame(frame, { type: INTERACT_SELECT, active }),
    );
  }, []);

  const stopSelect = useCallback(() => {
    purposeRef.current = "select";
    pickFrameRef.current = null;
    pickChainRef.current = [];
    setPick(null);
    broadcastSelect(false);
    if (!selectActiveRef.current) return;
    selectActiveRef.current = false;
    setSelectActive(false);
  }, [broadcastSelect]);

  const startSelect = useCallback(
    (purpose: "select" | "part") => {
      purposeRef.current = purpose;
      if (selectActiveRef.current) return;
      selectActiveRef.current = true;
      setSelectActive(true);
      broadcastSelect(true);
    },
    [broadcastSelect],
  );

  const refuseUnsupported = useCallback((): boolean => {
    if (!selectCaptureDisabledReason) return false;
    toast.add({ type: "error", title: selectCaptureDisabledReason });
    return true;
  }, [selectCaptureDisabledReason]);

  const stopComment = useCallback(() => {
    commentActiveRef.current = false;
    setCommentActive(false);
  }, []);

  const toggleSelect = useCallback(() => {
    if (selectActiveRef.current && purposeRef.current === "select") {
      stopSelect();
      return;
    }
    if (refuseUnsupported()) return;
    stopComment();
    startSelect("select");
  }, [refuseUnsupported, startSelect, stopComment, stopSelect]);

  const toggleComment = useCallback(() => {
    if (commentActiveRef.current) {
      stopComment();
      return;
    }
    if (!canComment || refuseUnsupported()) return;
    stopSelect();
    if (commentsHidden) showComments();
    commentActiveRef.current = true;
    setCommentActive(true);
  }, [
    canComment,
    commentsHidden,
    refuseUnsupported,
    showComments,
    stopComment,
    stopSelect,
  ]);

  const saveCapture = useCallback(
    async (
      frame: HTMLIFrameElement,
      sourceFileId: string,
      mode: InteractCaptureMode,
      refreshing?: {
        id: string;
        name: string;
        buildBatchId?: string;
        discardEdits?: boolean;
      },
    ) => {
      const { t } = latestRef.current;
      if (!designId) return;
      // An action toast never times out, so the action has to close it.
      const addShowOnCanvasToast = (screenId: string, title: string) => {
        const id = toast.add({
          type: "success",
          title,
          actionProps: {
            children: t("designEditor.interactCapture.showOnCanvas"),
            onClick: () => {
              latestRef.current.showOnCanvas(screenId);
              toast.close(id);
            },
          },
        });
      };
      setCapturing(true);
      const startedAt = performance.now();
      try {
        const runningApp = isRunningAppFrame(frame);
        const result = await requestInteractCapture(frame, mode, {
          inlineResources: runningApp,
          codeLocations: runningApp && anStudioEnabled,
        });
        if (!result.ok) {
          toast.add({
            type: "error",
            title: captureFailureMessage(result.reason, t),
          });
          return;
        }
        if (mode === "part" && !result.part) {
          toast.add({
            type: "error",
            title: t("designEditor.interactCapture.nothingPicked"),
          });
          return;
        }
        const pageHeight = Math.max(
          result.viewport.height,
          result.documentHeight,
        );
        const pageClipped =
          mode === "page" && pageHeight > CAPTURE_MAX_DIMENSION_PX;
        const saved = await captureMutationRef.current({
          designId,
          sourceFileId,
          html: result.html,
          mode,
          ...(result.app ? { app: result.app } : {}),
          ...(refreshing ? { refreshFrameId: refreshing.id } : {}),
          ...(refreshing?.discardEdits ? { discardEdits: true } : {}),
          ...(refreshing?.buildBatchId
            ? { buildBatchId: refreshing.buildBatchId }
            : {}),
          viewport: {
            width: capDimension(result.viewport.width),
            height: capDimension(result.viewport.height),
            scrollX: Math.max(0, result.viewport.scrollX),
            scrollY: Math.max(0, result.viewport.scrollY),
          },
          ...(mode === "page"
            ? {
                size: {
                  width: capDimension(result.viewport.width),
                  height: capDimension(pageHeight),
                },
              }
            : {}),
          ...(result.part
            ? {
                nodeId: result.part.nodeId,
                size: {
                  width: capDimension(result.part.width),
                  height: capDimension(result.part.height),
                },
              }
            : {}),
        });
        if (refreshing) {
          const unplaced = saved.build?.unplaced ?? [];
          if (unplaced.length > 0) {
            const edits = unplaced
              .map(
                (edit) =>
                  `${edit.nodeId} ${edit.property}: "${edit.before}" → "${edit.after}"`,
              )
              .join("\n");
            toast.add({
              color: "warning",
              title: t("designEditor.interactCapture.refreshUnplaced", {
                name: refreshing.name,
              }),
            });
            sendToDesignAgentChat({
              message: t("designEditor.interactCapture.refreshUnplacedPrompt", {
                name: refreshing.name,
                edits,
              }),
              submit: true,
            });
          }
          addShowOnCanvasToast(
            refreshing.id,
            saved.build
              ? t("designEditor.interactCapture.refreshedBuild", {
                  name: refreshing.name,
                  landed: saved.build.landed,
                  missed: saved.build.missed,
                })
              : t("designEditor.interactCapture.refreshed", {
                  name: refreshing.name,
                }),
          );
          return;
        }
        if (saved.appCapture) {
          const captured: AppEventProperties["app_frame_captured"] = {
            scope:
              mode === "page"
                ? "page"
                : mode === "visible"
                  ? "viewport"
                  : "pick",
            ms: Math.round(performance.now() - startedAt),
            firstCapture: saved.appCapture.firstCapture,
          };
          trackDesignRelay("app_frame_captured", captured);
        }
        addShowOnCanvasToast(
          saved.id,
          pageClipped
            ? t("designEditor.interactCapture.capturedPageTop", {
                name: saved.filename,
                max: CAPTURE_MAX_DIMENSION_PX.toLocaleString(),
                height: Math.round(pageHeight).toLocaleString(),
              })
            : t("designEditor.interactCapture.captured", {
                name: saved.filename,
              }),
        );
      } catch (error) {
        toast.add({
          type: "error",
          title:
            actionErrorMessage(error) ??
            t("designEditor.interactCapture.failed"),
        });
      } finally {
        setCapturing(false);
      }
    },
    [anStudioEnabled, designId],
  );

  const capture = useCallback(
    (target: InteractCaptureTarget, choice: RefreshChoice = "keep") => {
      if (!canEditDesign) return;
      if (refuseUnsupported()) return;
      if (capturing) return;
      if (target === "pick") {
        toast.add({
          color: "info",
          title: t("designEditor.interactCapture.pickPrompt"),
        });
        startSelect("part");
        return;
      }
      const screenId = activeScreen?.id;
      const frame = screenId ? interactFrameForScreen(screenId) : null;
      if (!screenId || !frame) {
        toast.add({
          type: "error",
          title: t("designEditor.interactCapture.notLoaded"),
        });
        return;
      }
      if (target === "refresh") {
        if (!refreshFrame) return;
        if (choice === "new") {
          void saveCapture(frame, screenId, refreshFrame.mode);
        } else if (choice === "replace") {
          void saveCapture(frame, screenId, refreshFrame.mode, {
            id: refreshFrame.id,
            name: refreshFrame.name,
            discardEdits: true,
          });
        } else {
          void saveCapture(frame, screenId, refreshFrame.mode, refreshFrame);
        }
        return;
      }
      void saveCapture(frame, screenId, target === "page" ? "page" : "visible");
    },
    [
      activeScreen?.id,
      canEditDesign,
      capturing,
      refreshFrame,
      refuseUnsupported,
      saveCapture,
      startSelect,
      t,
    ],
  );

  const readyForPendingRefresh =
    interactActive &&
    !capturing &&
    Boolean(pendingRefreshId) &&
    refreshFrame?.id === pendingRefreshId &&
    Boolean(activeScreen && readyScreenIds.has(activeScreen.id));
  useEffect(() => {
    if (!readyForPendingRefresh) return;
    onPendingRefreshStarted?.();
    capture("refresh", pendingRefreshChoice);
  }, [
    readyForPendingRefresh,
    capture,
    pendingRefreshChoice,
    onPendingRefreshStarted,
  ]);

  const resolvePick = useCallback(
    async (
      frame: HTMLIFrameElement,
      fileId: string,
      chain: InteractPickStep[],
    ): Promise<InteractPickTagStep[] | null> => {
      const latest = () => latestRef.current;
      if (!isRunningAppFrame(frame)) {
        const model = latest().getFileModel(fileId);
        if (!model) {
          latest().setActiveFileId(fileId);
          toast.add({
            type: "error",
            title: latest().t("designEditor.interactCapture.layersLoading"),
          });
          return null;
        }
        return resolveInteractPickSteps(chain, model) ?? [];
      }
      const page = await requestInteractCapture(frame, "page");
      if (!page.ok) {
        toast.add({
          type: "error",
          title: captureFailureMessage(page.reason, latest().t),
        });
        return null;
      }
      latest().onRuntimeLayerSnapshot(fileId, {
        html: page.html,
        nodeCount: page.html.split("data-agent-native-node-id=").length - 1,
        documentId: "interact",
      });
      const deadline = Date.now() + RUNNING_APP_LAYERS_WAIT_MS;
      for (;;) {
        const model = latest().getFileModel(fileId);
        const steps = model ? resolveInteractPickSteps(chain, model) : null;
        if (steps && steps.length > 0) return steps;
        if (Date.now() >= deadline) return steps ?? [];
        await new Promise((resolve) => window.setTimeout(resolve, 50));
      }
    },
    [],
  );

  const selectPickStep = useCallback((layerId: string) => {
    const frame = pickFrameRef.current;
    setPick((current) => {
      if (!current || !frame) return current;
      const step = current.steps.find((entry) => entry.layerId === layerId);
      if (!step) return current;
      postToInteractFrame(frame, {
        type: INTERACT_MARK,
        index: step.chainIndex,
      });
      const chainStep = itemAt(pickChainRef.current, step.chainIndex);
      return {
        ...current,
        activeLayerId: layerId,
        selector: chainStep?.selector ?? current.selector,
        tag: chainStep?.tag ?? current.tag,
        anchor: chainStep
          ? frameRectToWindow(frame, chainStep.rect)
          : current.anchor,
      };
    });
    latestRef.current.selectLayer(layerId);
  }, []);

  const showPick = useCallback(
    (
      frame: HTMLIFrameElement,
      fileId: string,
      chain: InteractPickStep[],
      viaAlt: boolean,
      route: string | null,
    ) => {
      void resolvePick(frame, fileId, chain).then((steps) => {
        if (steps === null || (!viaAlt && !selectActiveRef.current)) return;
        if (steps.length === 0) {
          toast.add({
            type: "error",
            title: latestRef.current.t("designEditor.interactCapture.noLayer"),
          });
          return;
        }
        const picked = itemAt(steps, -1);
        const pickedStep = itemAt(chain, 0);
        if (!picked || !pickedStep) return;
        pickFrameRef.current = frame;
        pickChainRef.current = chain;
        setPick({
          fileId,
          steps,
          activeLayerId: picked.layerId,
          selector:
            itemAt(chain, picked.chainIndex)?.selector ?? pickedStep.selector,
          tag: itemAt(chain, picked.chainIndex)?.tag ?? pickedStep.tag,
          anchor: frameRectToWindow(frame, pickedStep.rect),
          route,
        });
        latestRef.current.selectLayer(picked.layerId);
      });
    },
    [resolvePick],
  );

  const [liveMenu, setLiveMenu] = useState<LiveMenu | null>(null);
  const closeLiveMenu = useCallback(() => setLiveMenu(null), []);
  const copyLiveMenuToDesign = useCallback(
    (menu: LiveMenu) => {
      if (!canEditDesign || capturing) return;
      void saveCapture(menu.frame, menu.fileId, "page");
    },
    [canEditDesign, capturing, saveCapture],
  );
  const pickLiveMenu = useCallback(
    (menu: LiveMenu) => {
      setLiveMenu(null);
      showPick(menu.frame, menu.fileId, menu.chain, true, menu.route);
    },
    [showPick],
  );

  useEffect(() => {
    if (!anStudioEnabled) return;
    const forward = (down: boolean) => {
      for (const frame of interactFrames()) {
        postToInteractFrame(frame, { type: INTERACT_ALT_STATE, down });
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Alt") forward(event.type === "keydown");
    };
    const onBlur = () => forward(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, [anStudioEnabled]);

  useEffect(() => {
    if (!interactActive && !anStudioEnabled) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data.type !== "string") return;
      if (
        data.type !== INTERACT_READY &&
        data.type !== INTERACT_PICK &&
        data.type !== INTERACT_MARK_RECT &&
        data.type !== INTERACT_CANCEL &&
        data.type !== INTERACT_LIVE_CONTEXTMENU
      ) {
        return;
      }
      const frame = interactFrameForMessage(event);
      if (!frame) return;
      if (data.type === INTERACT_READY) {
        const readyId = screenIdForInteractFrame(frame);
        setReadyScreenIds((current) =>
          current.has(readyId) ? current : new Set(current).add(readyId),
        );
        if (typeof data.route === "string") {
          const key = readyTickKey(readyId, data.route);
          setReadyTicks((current) => ({
            ...current,
            [key]: (current[key] ?? 0) + 1,
          }));
        }
        if (anStudioEnabled) {
          postToInteractFrame(frame, { type: INTERACT_ALT_STATE, down: false });
        }
        if (selectActiveRef.current) {
          postToInteractFrame(frame, { type: INTERACT_SELECT, active: true });
        }
        if (
          commentPinsShownRef.current &&
          readyId === activeScreenIdRef.current
        ) {
          postToInteractFrame(frame, {
            type: INTERACT_REVIEW_WATCH,
            active: true,
          });
        }
        return;
      }
      if (data.type === INTERACT_CANCEL) {
        stopSelect();
        return;
      }
      if (data.type === INTERACT_MARK_RECT) {
        const rect = parseInteractRect(data.rect);
        if (!rect || frame !== pickFrameRef.current) return;
        setPick((current) =>
          current
            ? { ...current, anchor: frameRectToWindow(frame, rect) }
            : current,
        );
        return;
      }
      if (data.type === INTERACT_LIVE_CONTEXTMENU) {
        const chain = parseInteractPickChain(data.chain);
        const x = Number(data.x);
        const y = Number(data.y);
        if (!chain || !Number.isFinite(x) || !Number.isFinite(y)) return;
        const point = frameRectToWindow(frame, {
          left: x,
          top: y,
          width: 0,
          height: 0,
        });
        setLiveMenu({
          frame,
          fileId: screenIdForInteractFrame(frame),
          chain,
          route: typeof data.route === "string" ? data.route : null,
          left: point.left,
          top: point.top,
        });
        return;
      }
      const viaAlt = data.via === "alt";
      if (!viaAlt && !selectActiveRef.current) return;
      const chain = parseInteractPickChain(data.chain);
      if (!chain) return;
      const fileId = screenIdForInteractFrame(frame);
      if (!viaAlt && purposeRef.current === "part") {
        purposeRef.current = "select";
        void saveCapture(frame, fileId, "part").finally(stopSelect);
        return;
      }
      showPick(
        frame,
        fileId,
        chain,
        viaAlt,
        typeof data.route === "string" ? data.route : null,
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [anStudioEnabled, interactActive, saveCapture, showPick, stopSelect]);

  const readyKey = refreshFrame
    ? readyTickKey(refreshFrame.id, refreshFrame.route)
    : null;
  const readyTick = readyKey ? (readyTicks[readyKey] ?? 0) : 0;
  const landingRef = useRef<BuildLanding | null>(null);
  useEffect(() => {
    const next = nextBuildLanding(
      landingRef.current,
      {
        batchId: refreshFrame?.buildBatchId,
        running: refreshFrame?.buildRunning ?? false,
      },
      readyTick,
    );
    if (!next.refresh || !refreshFrame) {
      landingRef.current = next.seen;
      return;
    }
    const frame = interactFrameForScreen(refreshFrame.id);
    if (!frame || !canEditDesign) return;
    landingRef.current = next.seen;
    void saveCapture(frame, refreshFrame.id, refreshFrame.mode, refreshFrame);
  }, [canEditDesign, readyTick, refreshFrame, saveCapture]);

  useEffect(() => {
    if (!interactActive) {
      setReadyScreenIds((current) => (current.size ? new Set() : current));
      return;
    }
    const ping = (frame: HTMLIFrameElement) =>
      postToInteractFrame(frame, { type: INTERACT_PING });
    const onFrameLoad = (event: Event) => {
      const frame = event.target;
      if (!isInteractFrame(frame)) return;
      const loadedId = screenIdForInteractFrame(frame as HTMLIFrameElement);
      setReadyScreenIds((current) => {
        if (!current.has(loadedId)) return current;
        const next = new Set(current);
        next.delete(loadedId);
        return next;
      });
      ping(frame as HTMLIFrameElement);
    };
    document.addEventListener("load", onFrameLoad, true);
    interactFrames().forEach(ping);
    return () => document.removeEventListener("load", onFrameLoad, true);
  }, [interactActive, activeScreen?.id]);

  useEffect(() => {
    if (!interactActive) stopSelect();
  }, [interactActive, stopSelect]);
  useEffect(() => {
    stopSelect();
    stopComment();
  }, [activeScreen?.id, stopComment, stopSelect]);
  useEffect(() => {
    if (!commentAvailable) stopComment();
  }, [commentAvailable, stopComment]);

  const activeScreenId = activeScreen?.id;
  useEffect(() => {
    if (!commentPinsShown || !activeScreenId) return;
    const frame = interactFrameForScreen(activeScreenId);
    if (!frame) return;
    postToInteractFrame(frame, { type: INTERACT_REVIEW_WATCH, active: true });
    return () => {
      postToInteractFrame(frame, {
        type: INTERACT_REVIEW_WATCH,
        active: false,
      });
    };
  }, [activeScreenId, commentPinsShown]);

  useEffect(() => {
    if (!interactActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" && !selectActiveRef.current) {
        const reviewCardOpen = Boolean(
          document.querySelector(REVIEW_CARD_SELECTOR),
        );
        if (!commentActiveRef.current && !reviewCardOpen) return;
        if (!document.querySelector(OPEN_MENU_LAYER_SELECTOR)) {
          event.preventDefault();
        }
        if (!reviewCardOpen) stopComment();
        return;
      }
      if (
        isDesignHotkeyEditableTarget(event.target) ||
        isDesignHotkeyBlockedByOpenLayer(event.target)
      ) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        stopSelect();
        return;
      }
      if (!singleScreenView || event.shiftKey) return;
      if (event.key === "v" || event.key === "V") {
        event.preventDefault();
        toggleSelect();
        return;
      }
      if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        toggleComment();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [
    interactActive,
    singleScreenView,
    stopSelect,
    toggleComment,
    toggleSelect,
  ]);

  const startSelecting = useCallback(() => {
    if (selectActiveRef.current || refuseUnsupported()) return;
    stopComment();
    startSelect("select");
  }, [refuseUnsupported, startSelect, stopComment]);

  return {
    selectActive,
    toggleSelect,
    startSelecting,
    stopSelect,
    capture,
    capturing,
    refreshFrameName: refreshFrame?.name ?? null,
    pick,
    selectPickStep,
    selectCaptureDisabledReason,
    commentActive,
    commentAvailable,
    toggleComment,
    stopComment,
    commentPinsShown,
    liveMenu,
    closeLiveMenu,
    pickLiveMenu,
    copyLiveMenuToDesign,
  };
}
