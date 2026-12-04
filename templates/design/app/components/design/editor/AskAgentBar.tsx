import {
  getAgentChatSubmitTarget,
  requestAgentChatThreadOpen,
} from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { PromptBar } from "@agent-native/toolkit/app/chat/composer/index";
import { RadiobuttonIcon } from "@radix-ui/react-icons";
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
import { toast } from "sonner";

import {
  LayerGlyph,
  type LayersPanelNode,
} from "@/components/design/LayersPanel";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  isDesignHotkeyBlockedByOpenLayer,
  isDesignHotkeyEditableTarget,
} from "@/hooks/useDesignHotkeys";
import type { SelectedLayerTarget } from "@/pages/design-editor/code-layer-state";
import { layerTypeForCodeLayer } from "@/pages/design-editor/code-layer-state";
import type {
  AskAgentSubmission,
  AskAgentSubmitLayer,
} from "@/pages/design-editor/commands/ask-agent-submit";

const MAX_LAYER_CHIPS = 2;

export interface AskAgentLayer extends AskAgentSubmitLayer {
  glyph: Pick<LayersPanelNode, "type" | "layout" | "tagName" | "detail">;
}

export interface AskAgentToolbarControl {
  onAskAgent: (() => void) | undefined;
  askAgentActive: boolean;
}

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
}

const layerSetKey = (layers: readonly AskAgentLayer[]) =>
  layers.map((layer) => layer.layerId).join("\n");

export function AskAgentBar({
  layers,
  onSubmit,
  onClose,
  barRef,
}: {
  layers: readonly AskAgentLayer[];
  onSubmit: (
    prompt: string,
    layers: readonly AskAgentLayer[],
  ) => AskAgentSubmission | null;
  onClose: () => void;
  barRef?: (element: HTMLDivElement | null) => void;
}) {
  const t = useT();
  const [sent, setSent] = useState<SentPrompt | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<{
    text: string;
    key: string;
  } | null>(null);

  const summarizeNames = (names: readonly string[]) => {
    const shown = names.slice(0, MAX_LAYER_CHIPS).join(", ");
    const more = names.length - MAX_LAYER_CHIPS;
    return more > 0
      ? `${shown} ${t("designEditor.askAgentBar.moreLayers", { count: more })}`
      : shown;
  };

  const handleSubmit = (text: string) => {
    const submission = onSubmit(text, layers);
    if (!submission) return;
    const { submitMessageId, tabId } = submission;
    setSent({
      submitMessageId,
      tabId,
      layerNames: layers.map((layer) => layer.name),
      layerKey: layerSetKey(layers),
    });
    void submission.delivery.then(({ delivered }) => {
      if (delivered) return;
      toast.error(t("designEditor.askAgentBar.sendFailed"));
      setSent((current) =>
        current?.submitMessageId === submitMessageId ? null : current,
      );
      setRestoredDraft({ text, key: submitMessageId });
    });
  };

  const openChat = () => {
    if (!sent) return;
    requestAgentChatThreadOpen({
      threadId:
        getAgentChatSubmitTarget(sent.submitMessageId)?.threadId ?? sent.tabId,
    });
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
  const placeholder =
    chipLayers.length > 0
      ? t("designEditor.askAgentBar.placeholderSelection", {
          count: chipLayers.length,
        })
      : t("designEditor.askAgentBar.placeholder");

  return (
    <div
      ref={barRef}
      data-design-ask-agent-bar
      role="group"
      aria-label={t("designEditor.tools.askAgent")}
      onKeyDown={handleKeyDown}
      className="pointer-events-auto flex w-[min(28rem,100%)] flex-col rounded-xl border border-border bg-[var(--design-editor-panel-bg)] text-foreground shadow-xl"
    >
      {chipLayers.length > 0 ? (
        <div
          data-ask-agent-layer-chips
          className="flex min-w-0 flex-wrap items-center gap-1 px-2 pt-2"
        >
          {chipLayers.slice(0, MAX_LAYER_CHIPS).map((layer) => (
            <span
              key={layer.layerId}
              data-ask-agent-layer-chip
              className="inline-flex h-5 min-w-0 max-w-[10rem] items-center gap-1 rounded-sm bg-[var(--design-editor-accent-color)]/10 px-1.5 text-xs font-medium text-[var(--design-editor-accent-color)] [--design-icon-size:0.75rem]"
            >
              <LayerGlyph node={layer.glyph} />
              <span className="min-w-0 truncate">{layer.name}</span>
            </span>
          ))}
          {extraChips > 0 ? (
            <span
              data-ask-agent-layer-chip-more
              className="inline-flex h-5 items-center rounded-sm bg-muted px-1.5 text-xs font-medium text-muted-foreground"
            >
              {t("designEditor.askAgentBar.moreLayers", { count: extraChips })}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-w-0 items-center gap-1 ps-3">
        <RadiobuttonIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-[var(--design-editor-accent-color)]"
        />
        <div className="min-w-0 flex-1">
          <PromptBar
            mode="inline"
            layoutVariant="compact"
            autoFocus
            requireAgentEngine
            attachmentsEnabled={false}
            showModelSelector={false}
            plusMenuMode="hidden"
            voiceEnabled={false}
            clearOnSubmitImmediately
            placeholder={placeholder}
            ariaLabel={placeholder}
            onEscape={onClose}
            onSubmit={handleSubmit}
            {...(restoredDraft
              ? {
                  initialText: restoredDraft.text,
                  initialTextKey: restoredDraft.key,
                  initialTextOverridesSavedDraft: true,
                }
              : {})}
            extraActionButton={
              <Kbd className="me-1 border border-border bg-transparent">
                {t("designEditor.askAgentBar.escKey")}
              </Kbd>
            }
          />
        </div>
      </div>
      {sent ? (
        <div
          data-ask-agent-status
          role="status"
          className="-mt-1 flex min-w-0 items-center gap-2 pb-2 ps-10 pe-3 text-xs text-muted-foreground"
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
            variant="link"
            size="xs"
            className="h-auto shrink-0 text-[var(--design-editor-accent-color)]"
            onClick={openChat}
          >
            {t("designEditor.askAgentBar.openChat")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function AskAgentDock({
  available,
  selectedLayers,
  onSubmit,
  children,
}: {
  available: boolean;
  selectedLayers: readonly SelectedLayerTarget[];
  onSubmit: (
    prompt: string,
    layers: readonly AskAgentLayer[],
  ) => AskAgentSubmission | null;
  children: (control: AskAgentToolbarControl) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const shown = available && open;
  const layers = useMemo(
    () => (shown ? askAgentLayersFromTargets(selectedLayers) : []),
    [selectedLayers, shown],
  );
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((current) => !current), []);

  useEffect(() => {
    if (!available) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isAskAgentHotkey(event)) return;
      event.preventDefault();
      if (open) focusBarEditor(barRef.current);
      else setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
      setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [shown]);

  return (
    <div className="flex max-w-full flex-col items-center gap-2">
      {shown ? (
        <AskAgentBar
          barRef={(element) => {
            barRef.current = element;
          }}
          layers={layers}
          onSubmit={onSubmit}
          onClose={close}
        />
      ) : null}
      {children({
        onAskAgent: available ? toggle : undefined,
        askAgentActive: shown,
      })}
    </div>
  );
}
