import {
  getAgentChatSubmitTarget,
  requestAgentChatThreadOpen,
  useAgentChatRunningThreads,
} from "@agent-native/core/client/agent-chat";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { PromptBar } from "@agent-native/toolkit/app/chat/composer/index";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Cross2Icon } from "@radix-ui/react-icons";
import type { CodeLayerTreeNode } from "@shared/code-layer";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import {
  LayerGlyph,
  type LayersPanelNode,
} from "@/components/design/LayersPanel";
import { useAgentPromptFailures } from "@/hooks/use-agent-prompt-failures";
import {
  isDesignHotkeyBlockedByOpenLayer,
  isDesignHotkeyEditableTarget,
} from "@/hooks/useDesignHotkeys";
import { CANVAS_TOOL_ARMED_EVENT } from "@/pages/design-editor/canvas-tool-armed-event";
import type { SelectedLayerTarget } from "@/pages/design-editor/code-layer-state";
import { layerTypeForCodeLayer } from "@/pages/design-editor/code-layer-state";
import type {
  AskAgentImageRequest,
  AskAgentSubmission,
  AskAgentSubmitLayer,
} from "@/pages/design-editor/commands/ask-agent-submit";

import {
  DEFAULT_IMAGE_SETTINGS,
  ImageModeControls,
  type ImageSettings,
} from "./ImageModeControls";

const MAX_LAYER_CHIPS = 2;

export interface AskAgentLayer extends AskAgentSubmitLayer {
  glyph: Pick<LayersPanelNode, "type" | "layout" | "tagName" | "detail">;
}

export interface AskAgentToolbarControl {
  onAskAgent: (() => void) | undefined;
  askAgentActive: boolean;
  onImage: (() => void) | undefined;
  imageActive: boolean;
}

export interface AskAgentBuildFrame {
  id: string;
  name: string;
  route: string;
  places: number;
  capturedAt?: string;
  stale: boolean;
}

export interface AskAgentBuildProps {
  buildFrames?: readonly AskAgentBuildFrame[];
  onBuild?: (
    message: string,
    frames: readonly AskAgentBuildFrame[],
  ) => AskAgentSubmission | null;
  onRefreshFrame?: (frameId: string) => void;
}

export type AskAgentBarMode = "ask" | "image";

export const ASK_AGENT_OPEN_EVENT = "design:ask-agent-open";
export function requestAskAgentBar(mode: AskAgentBarMode, text?: string) {
  window.dispatchEvent(
    new CustomEvent<{ mode: AskAgentBarMode; text?: string | undefined }>(
      ASK_AGENT_OPEN_EVENT,
      { detail: { mode, text } },
    ),
  );
}

type AskAgentSubmitHandler = (
  prompt: string,
  layers: readonly AskAgentLayer[],
  image?: AskAgentImageRequest,
) => AskAgentSubmission | null;

function findTreeNode(
  tree: readonly CodeLayerTreeNode[],
  id: string,
): CodeLayerTreeNode | null {
  const stack = [...tree];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.id === id) return node;
    stack.push(...node.children);
  }
  return null;
}

export function askAgentLayersFromTargets(
  targets: readonly SelectedLayerTarget[],
): AskAgentLayer[] {
  return targets.map((target) => {
    const treeNode = findTreeNode(target.tree, target.node.id);
    return {
      layerId: target.layerId,
      fileId: target.fileId,
      name: treeNode?.name || target.node.layerName,
      glyph: treeNode
        ? treeNodeGlyph(treeNode)
        : {
            type: "element",
            tagName: target.node.tag,
          },
    };
  });
}

function treeNodeGlyph(node: CodeLayerTreeNode): AskAgentLayer["glyph"] {
  const type = layerTypeForCodeLayer(node);
  return {
    tagName: node.tag,
    ...(type ? { type } : {}),
    ...(node.layout ? { layout: node.layout } : {}),
    ...(node.detail ? { detail: node.detail } : {}),
  };
}

export function isAskAgentHotkey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing) return false;
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
    return false;
  }
  if (
    isDesignHotkeyEditableTarget(event.target) ||
    isDesignHotkeyEditableTarget(document.activeElement)
  ) {
    return false;
  }
  return !isDesignHotkeyBlockedByOpenLayer(event.target);
}

function focusBarEditor(bar: HTMLElement | null) {
  bar?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
}

interface SentPrompt {
  submitMessageId: string;
  tabId: string;
  layerNames: string[];
  layerKey: string;
  started?: boolean;
}

interface RestoredPrompt {
  text: string;
  key: string;
  /** Build frames that were attached to the prompt. */
  frameIds?: string[];
}

const layerSetKey = (layers: readonly AskAgentLayer[]) =>
  layers.map((layer) => layer.layerId).join("\n");

export function askAgentDraftScope(
  mode: AskAgentBarMode,
  designId: string | undefined,
): string {
  return `design-${mode === "image" ? "create-image" : "ask-agent"}:${designId ?? ""}`;
}

export function AskAgentBar({
  mode = "ask",
  designId,
  layers,
  onSubmit,
  onClose,
  barRef,
  initialText,
  restoredPrompt = null,
  onSent,
  onTextChange,
  buildFrames = [],
  onBuild,
  onRefreshFrame,
}: AskAgentBuildProps & {
  mode?: AskAgentBarMode;
  initialText?: string | undefined;
  /** A prompt whose run failed, to put back in the bar. */
  restoredPrompt?: RestoredPrompt | null;
  onSent?: (
    submission: AskAgentSubmission,
    text: string,
    frameIds: string[],
  ) => void;
  onTextChange?: (text: string) => void;
  designId?: string;
  layers: readonly AskAgentLayer[];
  onSubmit: AskAgentSubmitHandler;
  onClose: () => void;
  barRef?: (element: HTMLDivElement | null) => void;
}) {
  const t = useT();
  const imageMode = mode === "image";
  const ownBarRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let frame = 0;
    const deadline = performance.now() + 1500;
    const claim = () => {
      const bar = ownBarRef.current;
      if (!bar || bar.contains(document.activeElement)) return;
      focusBarEditor(bar);
      if (!bar.contains(document.activeElement) && performance.now() < deadline)
        frame = requestAnimationFrame(claim);
    };
    claim();
    return () => cancelAnimationFrame(frame);
  }, []);
  const [imageSettings, setImageSettings] = useState<ImageSettings>(
    DEFAULT_IMAGE_SETTINGS,
  );
  const [sent, setSent] = useState<SentPrompt | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<RestoredPrompt | null>(
    initialText
      ? { text: initialText, key: "initial" }
      : restoredPrompt?.text
        ? restoredPrompt
        : null,
  );

  const { formatDate } = useFormatters();
  const [attachedIds, setAttachedIds] = useState<string[]>(
    restoredPrompt?.frameIds ?? [],
  );
  const hasFramesRef = useRef(false);
  const textRef = useRef("");
  const restore = useCallback((prompt: RestoredPrompt) => {
    // Never replace newer input. Newer text also keeps the old frames out,
    // since attaching them would turn it into a Build.
    if (textRef.current.trim()) return;
    if (prompt.text) setRestoredDraft(prompt);
    if (prompt.frameIds && !hasFramesRef.current)
      setAttachedIds(prompt.frameIds);
  }, []);
  useEffect(() => {
    if (restoredPrompt) restore(restoredPrompt);
  }, [restore, restoredPrompt]);
  const [staleAcceptedIds, setStaleAcceptedIds] = useState<string[]>([]);
  const attached = buildFrames.filter((frame) =>
    attachedIds.includes(frame.id),
  );
  hasFramesRef.current = attached.length > 0;
  const staleFrame = attached.find(
    (frame) => frame.stale && !staleAcceptedIds.includes(frame.id),
  );
  const overlapRoute = attached.find((frame, index) =>
    attached.some((other, i) => i < index && other.route === frame.route),
  )?.route;
  const buildLabel = (frame: AskAgentBuildFrame) =>
    t("designEditor.buildChip.label", {
      name: frame.name,
      detail: t("designEditor.buildChip.places", { count: frame.places }),
    });

  const summarizeNames = (names: readonly string[]) => {
    const shown = names.slice(0, MAX_LAYER_CHIPS).join(", ");
    const more = names.length - MAX_LAYER_CHIPS;
    return more > 0
      ? `${shown} ${t("designEditor.askAgentBar.moreLayers", { count: more })}`
      : shown;
  };

  const handleSubmit = (text: string) => {
    const building = !imageMode && attached.length > 0 && onBuild;
    if (building && staleFrame) return;
    const submission = building
      ? onBuild(text.trim() || attached.map(buildLabel).join("\n"), attached)
      : imageMode
        ? onSubmit(text, layers, imageSettings)
        : onSubmit(text, layers);
    if (!submission) return;
    const frameIds = building ? attached.map((frame) => frame.id) : [];
    textRef.current = "";
    hasFramesRef.current = false;
    if (building) setAttachedIds([]);
    onSent?.(submission, text, frameIds);
    const { submitMessageId, tabId } = submission;
    setSent({
      submitMessageId,
      tabId,
      layerNames: layers.map((layer) => layer.name),
      layerKey: layerSetKey(layers),
    });
    void submission.delivery.then(({ delivered }) => {
      if (delivered) return;
      toast.add({
        type: "error",
        title: t("designEditor.askAgentBar.sendFailed"),
      });
      setSent((current) =>
        current?.submitMessageId === submitMessageId ? null : current,
      );
      restore({
        text,
        key: submitMessageId,
        ...(building ? { frameIds } : {}),
      });
    });
  };

  const { runningThreadIds } = useAgentChatRunningThreads();
  const sentThreadId = sent
    ? (getAgentChatSubmitTarget(sent.submitMessageId)?.threadId ?? sent.tabId)
    : null;
  const sentRunning = sentThreadId ? runningThreadIds.has(sentThreadId) : false;
  useEffect(() => {
    if (sentRunning)
      setSent((current) =>
        current && !current.started ? { ...current, started: true } : current,
      );
    else setSent((current) => (current?.started ? null : current));
  }, [sentRunning]);

  const openChat = () => {
    if (!sentThreadId) return;
    requestAgentChatThreadOpen({ threadId: sentThreadId });
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  const chipLayers =
    sent && sent.layerKey === layerSetKey(layers) ? [] : layers;
  const extraChips = chipLayers.length - MAX_LAYER_CHIPS;
  const placeholder = imageMode
    ? t("designEditor.imageBar.placeholder")
    : attached.length > 0
      ? t("designEditor.buildChip.note")
      : buildFrames.length > 0
        ? t("designEditor.buildChip.placeholder")
        : chipLayers.length > 0
          ? t("designEditor.askAgentBar.placeholderSelection", {
              count: chipLayers.length,
            })
          : t("designEditor.askAgentBar.placeholder");

  const buildRow =
    !imageMode && buildFrames.length > 0 ? (
      <div data-ask-agent-build className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {buildFrames.map((frame) =>
            attachedIds.includes(frame.id) ? (
              <Badge
                key={frame.id}
                color="accent"
                data-ask-agent-build-chip="attached"
                className="min-w-0 max-w-64"
              >
                <span className="min-w-0 truncate">{buildLabel(frame)}</span>
                <IconButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  color="gray"
                  aria-label={t("designEditor.buildChip.remove")}
                  onClick={() =>
                    setAttachedIds((ids) => ids.filter((id) => id !== frame.id))
                  }
                >
                  <Cross2Icon />
                </IconButton>
              </Badge>
            ) : (
              <Button
                key={frame.id}
                type="button"
                size="sm"
                variant="outline"
                color="gray"
                data-ask-agent-build-chip="suggested"
                className="min-w-0 max-w-64 border-dashed"
                onClick={() => setAttachedIds((ids) => [...ids, frame.id])}
              >
                <span className="min-w-0 truncate">{buildLabel(frame)}</span>
              </Button>
            ),
          )}
        </div>
        {overlapRoute ? (
          <span className="type-caption text-fg-muted">
            {t("designEditor.buildChip.overlap", { route: overlapRoute })}
          </span>
        ) : null}
        {staleFrame ? (
          <div
            data-ask-agent-build-stale
            role="status"
            className="flex min-w-0 flex-wrap items-center gap-2 type-caption text-fg-muted"
          >
            <span className="min-w-0">
              {t("designEditor.buildChip.stale", {
                route: staleFrame.route,
                time: staleFrame.capturedAt
                  ? formatDate(staleFrame.capturedAt, { timeStyle: "short" })
                  : "",
              })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              color="gray"
              onClick={() =>
                setStaleAcceptedIds((ids) => [...ids, staleFrame.id])
              }
            >
              {t("designEditor.buildChip.buildOnLatest")}
            </Button>
            {onRefreshFrame ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                color="gray"
                onClick={() => {
                  onRefreshFrame(staleFrame.id);
                  setAttachedIds((ids) =>
                    ids.filter((id) => id !== staleFrame.id),
                  );
                }}
              >
                {t("designEditor.buildChip.refreshFirst")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    ) : null;

  const selectionHeader =
    chipLayers.length > 0 ? (
      <div
        data-ask-agent-layer-chips
        className="flex min-w-0 flex-wrap items-center gap-1"
      >
        {chipLayers.slice(0, MAX_LAYER_CHIPS).map((layer) => (
          <Badge
            key={layer.layerId}
            color="accent"
            data-ask-agent-layer-chip
            className="min-w-0 max-w-40"
          >
            <LayerGlyph node={layer.glyph} />
            <span className="min-w-0 truncate">{layer.name}</span>
          </Badge>
        ))}
        {extraChips > 0 ? (
          <Badge color="gray" data-ask-agent-layer-chip-more>
            {t("designEditor.askAgentBar.moreLayers", { count: extraChips })}
          </Badge>
        ) : null}
      </div>
    ) : sent ? (
      <div
        data-ask-agent-status
        role="status"
        className="flex min-w-0 items-center gap-2 type-caption text-fg-muted"
      >
        <span className="min-w-0 truncate">
          {sent.layerNames.length > 0
            ? t("designEditor.askAgentBar.onItWithLayers", {
                layers: summarizeNames(sent.layerNames),
              })
            : t("designEditor.askAgentBar.onIt")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={openChat}
          color="gray"
        >
          {t("designEditor.askAgentBar.openChat")}
        </Button>
      </div>
    ) : null;

  return (
    <div
      ref={(element) => {
        ownBarRef.current = element;
        barRef?.(element);
      }}
      data-design-ask-agent-bar
      {...(imageMode ? { "data-design-image-mode": "" } : {})}
      role="group"
      aria-label={
        imageMode
          ? t("designEditor.imageBar.tool")
          : t("designEditor.tools.askAgent")
      }
      onKeyDown={handleKeyDown}
      className="agentkit-tokens pointer-events-auto flex w-full max-w-md flex-col"
    >
      <PromptBar
        mode="inline"
        autoFocus
        requireAgentEngine
        draftScope={askAgentDraftScope(mode, designId)}
        attachmentsEnabled={false}
        showModelSelector={false}
        plusMenuMode="hidden"
        voiceEnabled
        {...(imageMode
          ? {
              toolbarSlot: (
                <ImageModeControls
                  settings={imageSettings}
                  onChange={setImageSettings}
                />
              ),
            }
          : {})}
        clearOnSubmitImmediately
        placeholder={placeholder}
        ariaLabel={placeholder}
        onEscape={onClose}
        onSubmit={handleSubmit}
        onTextChange={(text) => {
          textRef.current = text;
          onTextChange?.(text);
        }}
        headerSlot={
          buildRow && selectionHeader ? (
            <div className="flex min-w-0 flex-col gap-1">
              {buildRow}
              {selectionHeader}
            </div>
          ) : (
            (buildRow ?? selectionHeader)
          )
        }
        {...(restoredDraft
          ? {
              initialText: restoredDraft.text,
              initialTextKey: restoredDraft.key,
              initialTextOverridesSavedDraft: true,
            }
          : {})}
      />
    </div>
  );
}

export function AskAgentDock({
  available,
  designId,
  selectedLayers,
  onSubmit,
  onArmImage,
  children,
  ...build
}: AskAgentBuildProps & {
  available: boolean;
  onArmImage?: () => void;
  designId?: string;
  selectedLayers: readonly SelectedLayerTarget[];
  onSubmit: AskAgentSubmitHandler;
  children: (control: AskAgentToolbarControl) => ReactNode;
}) {
  const [openMode, setOpenMode] = useState<AskAgentBarMode | null>(null);
  const [openRequest, setOpenRequest] = useState<{
    id: number;
    text?: string | undefined;
  }>({ id: 0 });
  const open = openMode !== null;
  const barRef = useRef<HTMLDivElement | null>(null);
  const shown = available && open;
  const t = useT();
  const draftsRef = useRef<Record<AskAgentBarMode, string>>({
    ask: "",
    image: "",
  });
  const [restored, setRestored] = useState<
    (RestoredPrompt & { mode: AskAgentBarMode }) | null
  >(null);
  const watchPrompt = useAgentPromptFailures<
    AskAgentSubmission & {
      mode: AskAgentBarMode;
      text: string;
      frameIds: string[];
    }
  >(({ mode, text, frameIds, submitMessageId }, threadId) => {
    const toastId = `ask-agent-failed:${submitMessageId}`;
    toast.add({
      id: toastId,
      type: "error",
      title: t("designEditor.askAgentBar.runFailed"),
      timeout: 0,
      actionProps: {
        children: t("designEditor.askAgentBar.openChat"),
        onClick: () => {
          toast.close(toastId);
          requestAgentChatThreadOpen({ threadId });
        },
      },
    });
    // Never replace something the person has typed since.
    if ((text.trim() || frameIds.length > 0) && !draftsRef.current[mode].trim())
      setRestored({ mode, text, frameIds, key: submitMessageId });
  });
  const barKey = shown ? `${openMode}:${openRequest.id}` : null;
  const lastBarRef = useRef({ key: barKey, mode: openMode });
  useEffect(() => {
    const last = lastBarRef.current;
    lastBarRef.current = { key: barKey, mode: openMode };
    // A closed bar has saved its draft, so reopening must not restore over it.
    if (last.key && last.key !== barKey)
      setRestored((current) => (current?.mode === last.mode ? null : current));
  }, [barKey, openMode]);
  const layers = useMemo(
    () => (shown ? askAgentLayersFromTargets(selectedLayers) : []),
    [selectedLayers, shown],
  );
  const close = useCallback(() => setOpenMode(null), []);
  const toggleMode = useCallback(
    (mode: AskAgentBarMode) =>
      setOpenMode((current) => (current === mode ? null : mode)),
    [],
  );
  const toggle = useCallback(() => toggleMode("ask"), [toggleMode]);
  const toggleImage = useCallback(() => {
    if (openMode === "image") {
      setOpenMode(null);
      return;
    }
    onArmImage?.();
    setOpenMode("image");
  }, [openMode, onArmImage]);

  useEffect(() => {
    const onToolArmed = () =>
      setOpenMode((current) => (current === "image" ? null : current));
    window.addEventListener(CANVAS_TOOL_ARMED_EVENT, onToolArmed);
    return () =>
      window.removeEventListener(CANVAS_TOOL_ARMED_EVENT, onToolArmed);
  }, []);

  useEffect(() => {
    if (!available) return;
    const onOpenRequest = (event: Event) => {
      const { mode, text } = (
        event as CustomEvent<{ mode: AskAgentBarMode; text?: string }>
      ).detail;
      if (mode === "image") onArmImage?.();
      if (text)
        setRestored((current) => (current?.mode === mode ? null : current));
      setOpenRequest((current) => ({ id: current.id + 1, text }));
      setOpenMode(mode);
    };
    window.addEventListener(ASK_AGENT_OPEN_EVENT, onOpenRequest);
    return () =>
      window.removeEventListener(ASK_AGENT_OPEN_EVENT, onOpenRequest);
  }, [available, onArmImage]);

  useEffect(() => {
    if (!available) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isAskAgentHotkey(event)) return;
      event.preventDefault();
      if (open) focusBarEditor(barRef.current);
      else setOpenMode("ask");
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [available, open]);

  useEffect(() => {
    if (!shown) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (barRef.current?.contains(event.target as Node | null)) return;
      if (
        isDesignHotkeyEditableTarget(event.target) ||
        isDesignHotkeyBlockedByOpenLayer(event.target)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setOpenMode(null);
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [shown]);

  return (
    <div className="flex max-w-full flex-col items-center gap-2">
      {shown ? (
        <AskAgentBar
          key={barKey}
          mode={openMode}
          initialText={openRequest.text}
          restoredPrompt={restored?.mode === openMode ? restored : null}
          onSent={(submission, text, frameIds) =>
            watchPrompt({ ...submission, mode: openMode, text, frameIds })
          }
          onTextChange={(text) => {
            draftsRef.current[openMode] = text;
          }}
          designId={designId}
          barRef={(element) => {
            barRef.current = element;
          }}
          layers={layers}
          onSubmit={onSubmit}
          onClose={close}
          {...build}
        />
      ) : null}
      {children({
        onAskAgent: available ? toggle : undefined,
        askAgentActive: shown && openMode === "ask",
        onImage: available ? toggleImage : undefined,
        imageActive: shown && openMode === "image",
      })}
    </div>
  );
}
