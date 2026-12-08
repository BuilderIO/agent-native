import { useT } from "@agent-native/core/client/i18n";
import { PromptBar } from "@agent-native/toolkit/app/chat/composer/index";
import { FONT_FAMILY_OPTIONS } from "@agent-native/toolkit/design-tweaks";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  DotsHorizontalIcon,
  MixerVerticalIcon,
  Pencil1Icon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
} from "@radix-ui/react-icons";
import type { InteractPinStyleProperty } from "@shared/interact-pins";
import type { ReactElement, ReactNode } from "react";

import { FONT_WEIGHT_OPTIONS } from "@/components/design/edit-panel/typography-helpers";
import { DesignColorPicker } from "@/components/design/inspector/DesignColorPicker";
import { ScrubInput } from "@/components/design/inspector/ScrubInput";
import { TokenScrubInput } from "@/components/design/inspector/TokenScrubInput";

import type { InteractBatch } from "../domains/use-interact-batch";
import type { InteractPick } from "../domains/use-interact-capture";

const TOOLBAR_WIDTH_PX = 568;
const TOOLBAR_HEIGHT_PX = 92;
const TOOLBAR_GAP_PX = 8;
const PICK_TAG_CLEARANCE_PX = 32;
const ALIGN_OPTIONS = [
  {
    value: "left",
    key: "alignLeft",
    icon: <TextAlignLeftIcon aria-hidden="true" />,
  },
  {
    value: "center",
    key: "alignCenter",
    icon: <TextAlignCenterIcon aria-hidden="true" />,
  },
  {
    value: "right",
    key: "alignRight",
    icon: <TextAlignRightIcon aria-hidden="true" />,
  },
] as const;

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

function firstFamily(value: string | undefined): string {
  const first = (value ?? "").split(",")[0]?.trim() ?? "";
  return first.replace(/^["']|["']$/g, "");
}

function pxNumber(value: string | undefined, fallback: number): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : fallback;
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

function ColorButton({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <DesignColorPicker
      value={value || "transparent"}
      onChange={onChange}
      paintType="solid"
      supportedPaintTypes={["solid"]}
      side="right"
      trigger={
        <IconButton
          type="button"
          size="sm"
          variant="ghost"
          color="gray"
          aria-label={label}
          data-interact-toolbar-color
        >
          <span
            aria-hidden="true"
            className="size-4 rounded-full border border-line"
            style={{ background: value }}
          />
        </IconButton>
      }
    />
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
  const styles = mark.styles;
  const set = (property: InteractPinStyleProperty) => (value: string) =>
    batch.setStyle(property, value);
  const isText = mark.text !== null;
  const position = interactSelectionToolbarPosition(pick.anchor, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const weight = styles.fontWeight || "400";
  const fontSize = pxNumber(styles.fontSize, 16);
  const align = ALIGN_OPTIONS.some(
    (option) => option.value === styles.textAlign,
  )
    ? (styles.textAlign as string)
    : "left";
  const fontFamily = firstFamily(styles.fontFamily);
  const fontOptions = FONT_FAMILY_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label ?? option.value,
  }));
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
          <>
            <ToolButton
              label={t("designEditor.interactBatch.editText")}
              onClick={batch.editText}
              data-interact-toolbar-edit-text=""
            >
              <Pencil1Icon />
            </ToolButton>
            <Separator orientation="vertical" className="h-5" />
            <div className="w-28 shrink-0">
              <FontPicker
                googleFonts
                aria-label={t("editPanel.labels.font")}
                value={fontFamily}
                options={
                  fontOptions.some((option) => option.value === fontFamily)
                    ? fontOptions
                    : [{ value: fontFamily, label: fontFamily }, ...fontOptions]
                }
                labels={{
                  popup: t("editPanel.labels.font"),
                  mixed: "",
                  search: t("root.commandSearch"),
                  addFont: t("editPanel.fontPicker.uploadFont"),
                  catalogUnavailable: t(
                    "editPanel.fontPicker.catalogUnavailable",
                  ),
                }}
                className="w-full"
                onValueChange={set("fontFamily")}
              />
            </div>
            <Select
              aria-label={t("editPanel.labels.weight")}
              value={weight}
              onValueChange={(next) => next && set("fontWeight")(next)}
            >
              <SelectTrigger
                className="w-24 shrink-0"
                data-interact-toolbar-weight=""
              >
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {FONT_WEIGHT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="flex w-full items-center justify-between gap-3">
                      <span>{t(`editPanel.fontWeights.${option.key}`)}</span>
                      <span className="tabular-nums text-fg-subtle">
                        {option.value}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <div className="w-20 shrink-0">
              <TokenScrubInput
                label={t("editPanel.labels.size")}
                ariaLabel={t("editPanel.labels.size")}
                value={fontSize}
                unit="px"
                min={1}
                step={1}
                precision={1}
                className="w-full"
                onChange={(value) => set("fontSize")(`${value}px`)}
                tokenBinding={{
                  accepts: ["font-size"],
                  authored: undefined,
                  onBind: (cssVar) => set("fontSize")(`var(${cssVar})`),
                  onDetach: (resolved) =>
                    set("fontSize")(resolved ?? `${fontSize}px`),
                }}
              />
            </div>
            <SegmentedControl
              aria-label={t("editPanel.labels.align")}
              value={align}
              onValueChange={(next) => {
                if (typeof next === "string" && next) set("textAlign")(next);
              }}
            >
              {ALIGN_OPTIONS.map((option) => (
                <SegmentedControlItem
                  key={option.value}
                  value={option.value}
                  aria-label={t(`designEditor.interactBatch.${option.key}`)}
                >
                  {option.icon}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <ColorButton
              label={t("editPanel.labels.color")}
              value={styles.color ?? ""}
              onChange={set("color")}
            />
            <Popover>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <PopoverTrigger
                      render={
                        <IconButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          color="gray"
                          aria-label={t("designEditor.interactBatch.spacing")}
                        />
                      }
                    />
                  }
                >
                  <DotsHorizontalIcon />
                </TooltipTrigger>
                <TooltipPopup side="top">
                  {t("designEditor.interactBatch.spacing")}
                </TooltipPopup>
              </Tooltip>
              <PopoverPopup side="top" className="flex w-56 flex-col gap-2">
                <ScrubInput
                  label={t("editPanel.labels.lineHeight")}
                  value={pxNumber(styles.lineHeight, fontSize * 1.2)}
                  unit="px"
                  min={0}
                  precision={1}
                  onChange={(value) => set("lineHeight")(`${value}px`)}
                />
                <ScrubInput
                  label={t("editPanel.labels.tracking")}
                  value={pxNumber(styles.letterSpacing, 0)}
                  unit="px"
                  precision={1}
                  onChange={(value) => set("letterSpacing")(`${value}px`)}
                />
              </PopoverPopup>
            </Popover>
          </>
        ) : (
          <>
            <ColorButton
              label={t("designEditor.interactBatch.fill")}
              value={styles.backgroundColor ?? ""}
              onChange={set("backgroundColor")}
            />
            <div className="w-24 shrink-0">
              <ScrubInput
                label={t("editPanel.labels.radius")}
                value={pxNumber(styles.borderRadius, 0)}
                unit="px"
                min={0}
                precision={1}
                onChange={(value) => set("borderRadius")(`${value}px`)}
              />
            </div>
            {mark.layout !== "block" ? (
              <div className="w-24 shrink-0">
                <ScrubInput
                  label={t("editPanel.labels.gap")}
                  value={pxNumber(styles.gap, 0)}
                  unit="px"
                  min={0}
                  precision={1}
                  onChange={(value) => set("gap")(`${value}px`)}
                />
              </div>
            ) : null}
          </>
        )}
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
