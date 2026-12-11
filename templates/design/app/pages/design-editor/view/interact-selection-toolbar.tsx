import { useT } from "@agent-native/core/client/i18n";
import { PromptBar } from "@agent-native/toolkit/app/chat/composer/index";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { MixerVerticalIcon, Pencil1Icon } from "@radix-ui/react-icons";
import type { ReactElement, ReactNode } from "react";

import type { InteractBatch } from "../domains/use-interact-batch";
import type { InteractPick } from "../domains/use-interact-capture";

const TOOLBAR_WIDTH_PX = 568;
const TOOLBAR_HEIGHT_PX = 92;
const TOOLBAR_GAP_PX = 8;
const PICK_TAG_CLEARANCE_PX = 32;
export function interactSelectionToolbarPosition(
  anchor: InteractPick["anchor"],
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const width = Math.min(TOOLBAR_WIDTH_PX, viewport.width - 16);
  const left = Math.min(
    Math.max(8, anchor.left),
    Math.max(8, viewport.width - width - 8),
  );
  const below = anchor.top + anchor.height + TOOLBAR_GAP_PX;
  if (below + TOOLBAR_HEIGHT_PX + 88 <= viewport.height) {
    return { left, top: below };
  }
  return {
    left,
    top: Math.max(
      8,
      anchor.top - PICK_TAG_CLEARANCE_PX - TOOLBAR_GAP_PX - TOOLBAR_HEIGHT_PX,
    ),
  };
}

function ToolButton({
  label,
  onClick,
  children,
  ...rest
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  [key: `data-${string}`]: unknown;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <IconButton
            type="button"
            size="sm"
            variant="ghost"
            color="gray"
            aria-label={label}
            onClick={onClick}
            {...rest}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup side="top">{label}</TooltipPopup>
    </Tooltip>
  );
}

export function InteractSelectionToolbar({
  pick,
  batch,
  source,
  onEditInDesign,
  onClose,
}: {
  pick: InteractPick;
  batch: InteractBatch;
  source: string | null;
  onEditInDesign: () => void;
  onClose: () => void;
}): ReactElement | null {
  const t = useT();
  const mark = batch.markStyle;
  if (!mark) return null;
  const isText = mark.text !== null;
  const position = interactSelectionToolbarPosition(pick.anchor, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const placeholder = t("designEditor.interactBatch.notePlaceholder");

  return (
    <div
      role="toolbar"
      aria-label={t("designEditor.interactBatch.toolbar")}
      data-interact-selection-toolbar=""
      data-interact-selection-kind={isText ? "text" : "box"}
      className="agentkit-tokens pointer-events-auto fixed z-[66] flex flex-col overflow-hidden rounded-popup border border-line bg-surface-raised text-fg shadow-elevation-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 motion-safe:ease-out"
      style={{
        left: position.left,
        top: position.top,
        width: `min(${TOOLBAR_WIDTH_PX}px, calc(100vw - 16px))`,
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="flex h-10 min-w-0 items-center gap-1 px-1.5">
        {isText ? (
          <ToolButton
            label={t("designEditor.interactBatch.editText")}
            onClick={batch.editText}
            data-interact-toolbar-edit-text=""
          >
            <Pencil1Icon />
          </ToolButton>
        ) : null}
        <div className="ms-auto flex shrink-0 items-center gap-1">
          {source ? (
            <Badge
              color="gray"
              data-interact-toolbar-source=""
              className="max-w-32 font-mono"
              title={t("designEditor.interactBatch.source", { source })}
            >
              <span className="truncate">{source}</span>
            </Badge>
          ) : null}
          <ToolButton
            label={t("designEditor.interactBatch.editInDesign")}
            onClick={onEditInDesign}
            data-interact-toolbar-edit-in-design=""
          >
            <MixerVerticalIcon />
          </ToolButton>
        </div>
      </div>
      <div
        data-interact-toolbar-note=""
        className="border-t border-line [&_[contenteditable]]:line-clamp-2"
      >
        <PromptBar
          key={batch.activePin?.id ?? pick.activeLayerId}
          mode="inline"
          draftScope={`design-interact-note:${pick.fileId}:${pick.activeLayerId}`}
          attachmentsEnabled={false}
          showModelSelector={false}
          plusMenuMode="hidden"
          clearOnSubmitImmediately
          placeholder={placeholder}
          ariaLabel={placeholder}
          onEscape={onClose}
          onSubmit={(text) => batch.setNote(text)}
          toolbarSlot={<Kbd>{t("designEditor.interactBatch.escHint")}</Kbd>}
          {...(batch.activePin?.note
            ? {
                initialText: batch.activePin.note,
                initialTextKey: batch.activePin.id,
              }
            : {})}
        />
      </div>
    </div>
  );
}
