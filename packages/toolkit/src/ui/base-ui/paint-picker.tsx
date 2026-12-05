import * as React from "react";

import { cn } from "../../utils.js";
import { IconButton } from "./button.js";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "./menu.js";
import {
  PaintIconBlend,
  PaintIconClose,
  PaintIconContrastHalf,
} from "./paint-picker-icons.js";
import { PopoverPopup } from "./popover.js";
import { SegmentedTabsList, SegmentedTabsTab, Tabs } from "./tabs.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./tooltip.js";

/** The panes of a paint picker. Each has a fixed height, so switching never moves the picker. */
export type PaintPickerPane =
  | "solid"
  | "contrast"
  | "gradient"
  | "image"
  | "shader"
  | "tokens";

/** Pane heights in pixels, header included, on the editor's 8px grid. */
export const PAINT_PICKER_HEIGHT: Readonly<Record<PaintPickerPane, number>> = {
  solid: 504,
  contrast: 528,
  gradient: 232,
  image: 304,
  shader: 456,
  tokens: 504,
};

/** The header's height, which a picker without tabs gives back. */
export const PAINT_PICKER_HEADER_HEIGHT = 40;

/** The English names of the paint types, for the host's paint type row. */
export const PAINT_TYPE_LABELS = {
  solid: "Solid",
  gradient: "Gradient",
  image: "Image",
  shader: "Shader",
} as const;

const english = {
  custom: "Custom",
  tokens: "Tokens",
  close: "Close",
  dialog: "Color picker",
};
export type PaintPickerLabels = typeof english;

export interface PaintTypeEntry {
  id: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onSelect: () => void;
}

export interface PaintBlendMenu {
  label: string;
  /** The blend mode in effect. Anything not listed reads as the first. */
  value: string;
  /** Blend modes in groups, a separator between groups. */
  groups: ReadonlyArray<ReadonlyArray<{ value: string; label: string }>>;
  onChange: (mode: string) => void;
}

export interface PaintContrastToggle {
  label: string;
  pressed: boolean;
  onToggle: () => void;
}

export type PaintPickerTab = "custom" | "tokens";

export interface PaintPickerPopupProps extends Omit<
  React.ComponentProps<typeof PopoverPopup>,
  "children"
> {
  /** The pane on show: it sets the picker's height. */
  pane: PaintPickerPane;
  /** Shows the `Custom | Tokens` header. Without `onTabChange` the picker has no header. */
  tab?: PaintPickerTab;
  onTabChange?: (tab: PaintPickerTab) => void;
  onClose?: () => void;
  /** The paint types, left to right. The row is left out for one type with nothing at its right. */
  paintTypes?: readonly PaintTypeEntry[];
  /** A blend menu at the right end of the paint row. */
  blend?: PaintBlendMenu;
  /** A contrast toggle at the right end of the paint row, after blend. */
  contrast?: PaintContrastToggle;
  disabled?: boolean;
  /** Escape pressed while a tooltip of the picker held the focus. */
  onTooltipEscape?: () => void;
  labels?: Partial<PaintPickerLabels>;
  children?: React.ReactNode;
}

function escapeKeyClose(onEscape: (() => void) | undefined) {
  return (open: boolean, details: { reason: string }) => {
    if (!open && details.reason === "escape-key") onEscape?.();
  };
}

function PaintTip({
  label,
  onEscape,
  children,
}: {
  label: React.ReactNode;
  onEscape: (() => void) | undefined;
  children: React.ReactElement;
}) {
  return (
    <Tooltip onOpenChange={escapeKeyClose(onEscape)}>
      <TooltipTrigger render={children} />
      <TooltipPopup side="bottom">{label}</TooltipPopup>
    </Tooltip>
  );
}

function BlendMenuButton({
  blend,
  disabled,
  onEscape,
}: {
  blend: PaintBlendMenu;
  disabled: boolean;
  onEscape: (() => void) | undefined;
}) {
  const modes = blend.groups.flat();
  const current = modes.some((mode) => mode.value === blend.value)
    ? blend.value
    : (modes[0]?.value ?? "");
  const pressed = current !== modes[0]?.value;
  const name = modes.find((mode) => mode.value === current)?.label ?? current;
  return (
    <Menu>
      <Tooltip onOpenChange={escapeKeyClose(onEscape)}>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <IconButton
                  type="button"
                  variant={pressed ? "soft" : "ghost"}
                  {...(!pressed && { color: "gray" as const })}
                  aria-label={blend.label}
                  aria-pressed={pressed}
                  disabled={disabled}
                />
              }
            />
          }
        >
          <PaintIconBlend />
        </TooltipTrigger>
        <TooltipPopup side="bottom">
          {pressed ? `${blend.label}: ${name}` : blend.label}
        </TooltipPopup>
      </Tooltip>
      <MenuPopup align="end">
        <MenuRadioGroup value={current} onValueChange={blend.onChange}>
          {blend.groups.map((group, index) => (
            <React.Fragment key={group[0]?.value}>
              {index > 0 ? <MenuSeparator /> : null}
              {group.map((mode) => (
                <MenuRadioItem
                  key={mode.value}
                  value={mode.value}
                  indicator="check"
                >
                  {mode.label}
                </MenuRadioItem>
              ))}
            </React.Fragment>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

/**
 * The popup of a paint picker: an optional `Custom | Tokens` header with a
 * close button, a row of paint types (solid, gradient, image, shader) with
 * blend and contrast at its right end, and the pane on show. Every pane has
 * its own fixed height (see PAINT_PICKER_HEIGHT) and scrolls inside it. It
 * opens beside its trigger or `anchor` and keeps that edge near the bottom of
 * the screen, shifting up rather than flipping. Compose it in a Popover with
 * a ColorPicker, GradientPane, ImagePanel or ShaderCatalog as the pane.
 *
 * @import import { PaintPickerPopup } from "@agent-native/toolkit/ui/base-ui/paint-picker";
 */
const PaintPickerPopup = React.forwardRef<
  HTMLDivElement,
  PaintPickerPopupProps
>(
  (
    {
      pane,
      tab = "custom",
      onTabChange,
      onClose,
      paintTypes = [],
      blend,
      contrast,
      disabled = false,
      onTooltipEscape,
      labels,
      className,
      style,
      children,
      ...rest
    },
    ref,
  ) => {
    const copy = { ...english, ...labels };
    const header = onTabChange !== undefined;
    const height =
      PAINT_PICKER_HEIGHT[pane] - (header ? 0 : PAINT_PICKER_HEADER_HEIGHT);
    const showRow = paintTypes.length > 1 || blend || contrast;
    return (
      <PopoverPopup
        ref={ref}
        align="start"
        sideOffset={8}
        collisionPadding={8}
        collisionAvoidance={{ side: "none", align: "shift" }}
        aria-label={copy.dialog}
        {...rest}
        className={cn("paint-picker", className)}
        style={{ height, ...(typeof style === "object" ? style : {}) }}
      >
        <div className="paint-picker-content">
          {header && (
            <div className="paint-picker-header">
              <Tabs
                value={tab}
                onValueChange={(next) => onTabChange(next as PaintPickerTab)}
              >
                <SegmentedTabsList>
                  <SegmentedTabsTab value="custom">
                    {copy.custom}
                  </SegmentedTabsTab>
                  <SegmentedTabsTab value="tokens">
                    {copy.tokens}
                  </SegmentedTabsTab>
                </SegmentedTabsList>
              </Tabs>
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={copy.close}
                onClick={onClose}
              >
                <PaintIconClose />
              </IconButton>
            </div>
          )}
          {showRow && tab === "custom" && (
            <div className="paint-picker-types">
              {paintTypes.map((entry) => (
                <PaintTip
                  key={entry.id}
                  label={entry.label}
                  onEscape={onTooltipEscape}
                >
                  <IconButton
                    type="button"
                    variant={entry.active ? "soft" : "ghost"}
                    color="gray"
                    aria-label={entry.label}
                    aria-pressed={entry.active}
                    disabled={disabled}
                    onClick={entry.onSelect}
                  >
                    {entry.icon}
                  </IconButton>
                </PaintTip>
              ))}
              <div className="paint-picker-actions">
                {blend && (
                  <BlendMenuButton
                    blend={blend}
                    disabled={disabled}
                    onEscape={onTooltipEscape}
                  />
                )}
                {contrast && (
                  <PaintTip label={contrast.label} onEscape={onTooltipEscape}>
                    <IconButton
                      type="button"
                      variant={contrast.pressed ? "soft" : "ghost"}
                      {...(!contrast.pressed && { color: "gray" as const })}
                      aria-label={contrast.label}
                      aria-pressed={contrast.pressed}
                      disabled={disabled}
                      onClick={contrast.onToggle}
                    >
                      <PaintIconContrastHalf />
                    </IconButton>
                  </PaintTip>
                )}
              </div>
            </div>
          )}
          <div className="paint-picker-pane">{children}</div>
        </div>
      </PopoverPopup>
    );
  },
);
PaintPickerPopup.displayName = "PaintPickerPopup";

export interface PaintPickerImagePaneProps extends Omit<
  React.ComponentPropsWithRef<"div">,
  "children"
> {
  /** The drop zone: an ImagePanel. It takes the room the footer leaves. */
  children: React.ReactNode;
  /** The row under the drop zone: the fit select and a remove button. */
  footer?: React.ReactNode;
}

/**
 * The image pane of a paint picker: an ImagePanel over a footer row, in the
 * pane's padding.
 *
 * @import import { PaintPickerImagePane } from "@agent-native/toolkit/ui/base-ui/paint-picker";
 */
function PaintPickerImagePane({
  children,
  footer,
  className,
  ...rest
}: PaintPickerImagePaneProps) {
  return (
    <div {...rest} className={cn("paint-picker-image", className)}>
      <div className="paint-picker-image-drop">{children}</div>
      {footer && <div className="paint-picker-image-footer">{footer}</div>}
    </div>
  );
}

export { PaintPickerPopup, PaintPickerImagePane };
