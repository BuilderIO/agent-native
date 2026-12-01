import {
  actionErrorMessage,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import type {
  CodeLayerProjection,
  CodeLayerTreeNode,
} from "@shared/code-layer";
import {
  INTERACT_CANCEL,
  INTERACT_MARK,
  INTERACT_MARK_RECT,
  INTERACT_PICK,
  INTERACT_READY,
  INTERACT_SELECT,
  parseInteractPickChain,
  parseInteractRect,
  type InteractCaptureMode,
  type InteractPickStep,
  type InteractRect,
} from "@shared/interact-capture";
import { itemAt } from "@shared/item-at";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { InteractCaptureTarget } from "@/components/design/editor/DesignBottomToolbar";
import {
  isDesignHotkeyBlockedByOpenLayer,
  isDesignHotkeyEditableTarget,
} from "@/hooks/useDesignHotkeys";
import { resolveCodeLayerTargetFromBridge } from "@/pages/design-editor/code-layer-state";

import {
  interactCaptureSupport,
  interactFrameForMessageSource,
  interactMarkupFrameForScreen,
  interactMarkupFrames,
  postToInteractFrame,
  requestInteractCapture,
  screenIdForInteractFrame,
  type InteractCaptureSupport,
} from "../interact-capture-frames";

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
  anchor: InteractRect;
}

export interface InteractCaptureControls {
  selectActive: boolean;
  toggleSelect: () => void;
  stopSelect: () => void;
  capture: (target: InteractCaptureTarget) => void;
  capturing: boolean;
  pick: InteractPick | null;
  selectPickStep: (layerId: string) => void;
  selectCaptureDisabledReason: string | null;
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

function supportMessage(
  support: InteractCaptureSupport,
  t: Translate,
): string | null {
  if (support === "running-app") {
    return t("designEditor.interactCapture.unsupportedRunningApp");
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

export function useInteractCapture({
  t,
  designId,
  interactActive,
  singleScreenView,
  activeScreen,
  canEditDesign,
  getFileModel,
  selectLayer,
  setActiveFileId,
}: {
  t: Translate;
  designId: string | undefined;
  interactActive: boolean;
  singleScreenView: boolean;
  activeScreen:
    | { id: string; sourceType?: string; content?: string }
    | null
    | undefined;
  canEditDesign: boolean;
  getFileModel: (fileId: string) => FileModel | null;
  selectLayer: (layerId: string) => void;
  setActiveFileId: (fileId: string) => void;
}): InteractCaptureControls {
  const [selectActive, setSelectActive] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [pick, setPick] = useState<InteractPick | null>(null);
  const purposeRef = useRef<"select" | "part">("select");
  const pickFrameRef = useRef<HTMLIFrameElement | null>(null);
  const pickChainRef = useRef<InteractPickStep[]>([]);
  const selectActiveRef = useRef(selectActive);
  selectActiveRef.current = selectActive;
  const latestRef = useRef({ getFileModel, selectLayer, setActiveFileId, t });
  latestRef.current = { getFileModel, selectLayer, setActiveFileId, t };
  const captureMutation = useActionMutation("capture-screen-to-canvas");
  const captureMutationRef = useRef(captureMutation.mutateAsync);
  captureMutationRef.current = captureMutation.mutateAsync;

  const support = interactCaptureSupport(activeScreen);
  const selectCaptureDisabledReason = supportMessage(support, t);

  const broadcastSelect = useCallback((active: boolean) => {
    interactMarkupFrames().forEach((frame) =>
      postToInteractFrame(frame, { type: INTERACT_SELECT, active }),
    );
  }, []);

  const stopSelect = useCallback(() => {
    purposeRef.current = "select";
    pickFrameRef.current = null;
    pickChainRef.current = [];
    setPick(null);
    if (!selectActiveRef.current) return;
    selectActiveRef.current = false;
    setSelectActive(false);
    broadcastSelect(false);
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
    toast.error(selectCaptureDisabledReason);
    return true;
  }, [selectCaptureDisabledReason]);

  const toggleSelect = useCallback(() => {
    if (selectActiveRef.current && purposeRef.current === "select") {
      stopSelect();
      return;
    }
    if (refuseUnsupported()) return;
    startSelect("select");
  }, [refuseUnsupported, startSelect, stopSelect]);

  const saveCapture = useCallback(
    async (
      frame: HTMLIFrameElement,
      sourceFileId: string,
      mode: InteractCaptureMode,
    ) => {
      const { t } = latestRef.current;
      if (!designId) return;
      setCapturing(true);
      try {
        const result = await requestInteractCapture(frame, mode);
        if (!result.ok) {
          toast.error(captureFailureMessage(result.reason, t));
          return;
        }
        if (mode === "part" && !result.part) {
          toast.error(t("designEditor.interactCapture.nothingPicked"));
          return;
        }
        const saved = await captureMutationRef.current({
          designId,
          sourceFileId,
          html: result.html,
          mode,
          viewport: {
            width: result.viewport.width,
            height: result.viewport.height,
            scrollX: Math.max(0, result.viewport.scrollX),
            scrollY: Math.max(0, result.viewport.scrollY),
          },
          ...(mode === "page"
            ? {
                size: {
                  width: result.viewport.width,
                  height: Math.max(
                    result.viewport.height,
                    result.documentHeight,
                  ),
                },
              }
            : {}),
          ...(result.part
            ? {
                nodeId: result.part.nodeId,
                size: {
                  width: Math.max(1, result.part.width),
                  height: Math.max(1, result.part.height),
                },
              }
            : {}),
        });
        toast.success(
          t("designEditor.interactCapture.captured", {
            name: saved.filename,
          }),
        );
      } catch (error) {
        toast.error(
          actionErrorMessage(error) ?? t("designEditor.interactCapture.failed"),
        );
      } finally {
        setCapturing(false);
      }
    },
    [designId],
  );

  const capture = useCallback(
    (target: InteractCaptureTarget) => {
      if (!canEditDesign) return;
      if (refuseUnsupported()) return;
      if (capturing) return;
      if (target === "pick") {
        toast.info(t("designEditor.interactCapture.pickPrompt"));
        startSelect("part");
        return;
      }
      const screenId = activeScreen?.id;
      const frame = screenId ? interactMarkupFrameForScreen(screenId) : null;
      if (!screenId || !frame) {
        toast.error(t("designEditor.interactCapture.notLoaded"));
        return;
      }
      void saveCapture(frame, screenId, target === "page" ? "page" : "visible");
    },
    [
      activeScreen?.id,
      canEditDesign,
      capturing,
      refuseUnsupported,
      saveCapture,
      startSelect,
      t,
    ],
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
        anchor: chainStep
          ? frameRectToWindow(frame, chainStep.rect)
          : current.anchor,
      };
    });
    latestRef.current.selectLayer(layerId);
  }, []);

  useEffect(() => {
    if (!interactActive) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data.type !== "string") return;
      if (
        data.type !== INTERACT_READY &&
        data.type !== INTERACT_PICK &&
        data.type !== INTERACT_MARK_RECT &&
        data.type !== INTERACT_CANCEL
      ) {
        return;
      }
      const frame = interactFrameForMessageSource(event.source);
      if (!frame) return;
      if (data.type === INTERACT_READY) {
        if (selectActiveRef.current) {
          postToInteractFrame(frame, { type: INTERACT_SELECT, active: true });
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
      if (!selectActiveRef.current) return;
      const chain = parseInteractPickChain(data.chain);
      if (!chain) return;
      const fileId = screenIdForInteractFrame(frame);
      if (purposeRef.current === "part") {
        purposeRef.current = "select";
        void saveCapture(frame, fileId, "part").finally(stopSelect);
        return;
      }
      const { getFileModel, selectLayer, setActiveFileId, t } =
        latestRef.current;
      const model = getFileModel(fileId);
      if (!model) {
        setActiveFileId(fileId);
        toast.error(t("designEditor.interactCapture.layersLoading"));
        return;
      }
      const steps = resolveInteractPickSteps(chain, model);
      if (!steps || steps.length === 0) {
        toast.error(t("designEditor.interactCapture.noLayer"));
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
        anchor: frameRectToWindow(frame, pickedStep.rect),
      });
      selectLayer(picked.layerId);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [interactActive, saveCapture, stopSelect]);

  useEffect(() => {
    if (!interactActive) stopSelect();
  }, [interactActive, stopSelect]);
  useEffect(() => {
    stopSelect();
  }, [activeScreen?.id, stopSelect]);

  useEffect(() => {
    if (!interactActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        isDesignHotkeyEditableTarget(event.target) ||
        isDesignHotkeyBlockedByOpenLayer(event.target)
      ) {
        return;
      }
      if (event.key === "Escape" && selectActiveRef.current) {
        event.preventDefault();
        stopSelect();
        return;
      }
      if (
        singleScreenView &&
        !event.shiftKey &&
        (event.key === "v" || event.key === "V")
      ) {
        event.preventDefault();
        toggleSelect();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [interactActive, singleScreenView, stopSelect, toggleSelect]);

  return {
    selectActive,
    toggleSelect,
    stopSelect,
    capture,
    capturing,
    pick,
    selectPickStep,
    selectCaptureDisabledReason,
  };
}
