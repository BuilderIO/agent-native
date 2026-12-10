import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorGrid } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuShortcut,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  AlignBottomIcon,
  AlignCenterHorizontallyIcon,
  AlignCenterVerticallyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignTopIcon,
  AngleIcon,
  SpaceEvenlyHorizontallyIcon,
  SquareIcon,
} from "@radix-ui/react-icons";
import {
  IconArrowAutofitHeight,
  IconArrowAutofitWidth,
  IconArrowsMinimize,
  IconFlipHorizontal,
  IconFlipVertical,
  IconLayoutGridAdd,
  IconRotateClockwise,
  IconScanPosition,
} from "@tabler/icons-react";
import { useCallback, type ReactNode } from "react";

import { formatShortcutLabel } from "@/components/design/keyboard-shortcuts";
import { useApplePlatform } from "@/hooks/use-shortcut-label";

import {
  ConstraintsWidget,
  type AlignmentMatrixValue,
  type ConstraintsValue,
  type ScrubInputChangeMeta,
} from "../inspector";
import type { ElementInfo } from "../types";
import {
  commitElementSizingForAxes,
  isParentFlex,
  isTextElement,
  isParentGrid,
} from "./element-classification";
import {
  commitStylePatch,
  FieldTrailer,
  ScrubStyleInput,
} from "./field-primitives";
import { FrameSizeMenu } from "./frame-size-menu";
import { SectionIconButton, SectionIconToggle } from "./inspector-controls";
import { authoredStyleValue } from "./interaction-state-helpers";
import {
  LayoutAdvancedPopover,
  LayoutContextProperties,
  LayoutSizeRows,
} from "./layout-properties";
import {
  layoutAvailability,
  layoutSelectionFacts,
} from "./layout-section-availability";
import { lineGeometryForElement } from "./line-geometry";
import { useLiveDragPosition } from "./live-drag-position";
import { PanelSection } from "./panel-primitives";
import {
  constraintsStylePatch,
  deriveConstraintsValue,
  measuredPositionValue,
  positionFieldMode,
  positionPatchForAxis,
} from "./position-patches";
import { isMixedValue, MIXED_VALUE } from "./selection-helpers";
import type {
  ApplyLayoutFlowHandler,
  BreakpointOverrideFieldContext,
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";
import {
  mergeRotationValue,
  normalizeRotationDegrees,
  parseRotationValue,
  flipScale,
} from "./transform-helpers";

type AlignEdge = "left" | "center-h" | "right" | "top" | "center-v" | "bottom";

interface ActionSegmentItem {
  value: string;
  label: string;
  shortcut?: string | undefined;
  disabled?: boolean | undefined;
  icon: ReactNode;
  onSelect: () => void;
}

function DistributeMenu({
  disabled,
  disabledReason,
  shortcuts,
  onDistribute,
}: {
  disabled: boolean;
  disabledReason?: string | undefined;
  shortcuts: { horizontal?: string; vertical?: string };
  onDistribute: (axis: "horizontal" | "vertical") => void;
}) {
  const t = useT();
  const label = t("editPanel.labels.distribute");
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex shrink-0" />}>
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={label}
                disabled={disabled}
              />
            }
          >
            <SpaceEvenlyHorizontallyIcon />
          </MenuTrigger>
          <MenuPopup size="sm" side="bottom" align="end" sideOffset={4}>
            <MenuItem
              onClick={() => onDistribute("horizontal")}
              trailing={
                shortcuts.horizontal ? (
                  <MenuShortcut>{shortcuts.horizontal}</MenuShortcut>
                ) : undefined
              }
            >
              {t(
                "designEditor.keyboardShortcuts.commands.distributeHorizontal",
              )}
            </MenuItem>
            <MenuItem
              onClick={() => onDistribute("vertical")}
              trailing={
                shortcuts.vertical ? (
                  <MenuShortcut>{shortcuts.vertical}</MenuShortcut>
                ) : undefined
              }
            >
              {t("designEditor.keyboardShortcuts.commands.distributeVertical")}
            </MenuItem>
          </MenuPopup>
        </Menu>
      </TooltipTrigger>
      <TooltipPopup>
        {disabled && disabledReason ? disabledReason : label}
      </TooltipPopup>
    </Tooltip>
  );
}

function ActionSegmentedControl({
  items,
  disabledReason,
  label,
}: {
  items: ActionSegmentItem[];
  disabledReason?: string | undefined;
  label?: string;
}) {
  const control = (
    <SegmentedControl
      value=""
      className="w-full"
      aria-label={label}
      onValueChange={(value) =>
        items.find((item) => item.value === value)?.onSelect()
      }
    >
      {items.map((item) => (
        <Tooltip key={item.value}>
          <TooltipTrigger
            render={
              <SegmentedControlItem
                value={item.value}
                disabled={item.disabled}
                aria-label={item.label}
              />
            }
          >
            {item.icon}
          </TooltipTrigger>
          <TooltipPopup>
            {item.shortcut ? `${item.label}  ${item.shortcut}` : item.label}
          </TooltipPopup>
        </Tooltip>
      ))}
    </SegmentedControl>
  );
  if (!disabledReason || !items.every((item) => item.disabled)) return control;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex" />}>
        {control}
      </TooltipTrigger>
      <TooltipPopup>{disabledReason}</TooltipPopup>
    </Tooltip>
  );
}

type TextResizeMode = "auto-width" | "auto-height" | "fixed";

const isAutoSize = (
  authored: string | undefined,
  computed: string | undefined,
) =>
  authored !== undefined
    ? !authored ||
      authored === "auto" ||
      authored === "max-content" ||
      authored === "fit-content"
    : !computed ||
      computed === "auto" ||
      computed === "max-content" ||
      computed === "fit-content";

function textResizeState(element: ElementInfo) {
  const styles = element.computedStyles;
  const hasInline = Boolean(element.inlineStyles);
  const widthAuto = isAutoSize(
    hasInline ? (authoredStyleValue(element, "width") ?? "") : undefined,
    styles.width,
  );
  const heightAuto = isAutoSize(
    hasInline ? (authoredStyleValue(element, "height") ?? "") : undefined,
    styles.height,
  );
  const whiteSpace = hasInline
    ? authoredStyleValue(element, "whiteSpace")
    : styles.whiteSpace;
  const mode: TextResizeMode =
    widthAuto && (whiteSpace === "pre-wrap" || whiteSpace === "nowrap")
      ? "auto-width"
      : !heightAuto && !widthAuto
        ? "fixed"
        : "auto-height";
  return { mode, widthAuto, heightAuto };
}

function TextResizeControls({
  element,
  onStyleChange,
  onStylesChange,
}: {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler | undefined;
}) {
  const t = useT();
  const styles = element.computedStyles;
  const { mode, widthAuto, heightAuto } = textResizeState(element);
  const px = (property: "width" | "height", isAuto: boolean) => {
    const authored = styles[property];
    if (authored && !isAuto) return authored;
    const size = element.boundingRect[property];
    return `${Math.max(1, Number.isFinite(size) ? Math.round(size) : 0)}px`;
  };
  const select = (next: TextResizeMode) =>
    commitStylePatch(
      {
        width: next === "auto-width" ? "max-content" : px("width", widthAuto),
        height: next === "fixed" ? px("height", heightAuto) : "auto",
        whiteSpace: next === "auto-width" ? "pre-wrap" : "normal",
      },
      onStyleChange,
      onStylesChange,
    );
  const items: { value: TextResizeMode; label: string; icon: ReactNode }[] = [
    {
      value: "auto-width",
      label: t("editPanel.textResize.autoWidth"),
      icon: <IconArrowAutofitWidth />,
    },
    {
      value: "auto-height",
      label: t("editPanel.textResize.autoHeight"),
      icon: <IconArrowAutofitHeight />,
    },
    {
      value: "fixed",
      label: t("editPanel.textResize.fixed"),
      icon: <SquareIcon />,
    },
  ];
  return (
    <SegmentedControl
      value={mode}
      className="w-full"
      aria-label={t("editPanel.textResize.label")}
      onValueChange={(next) => next && select(next as TextResizeMode)}
    >
      {items.map((item) => (
        <Tooltip key={item.value}>
          <TooltipTrigger
            render={
              <SegmentedControlItem
                value={item.value}
                aria-label={item.label}
              />
            }
          >
            {item.icon}
          </TooltipTrigger>
          <TooltipPopup>{item.label}</TooltipPopup>
        </Tooltip>
      ))}
    </SegmentedControl>
  );
}

export interface LayoutSectionProps {
  element: ElementInfo;
  selectionCount: number;
  selectedElements?: readonly ElementInfo[];
  sharedRotation?: number;
  onStyleChange: StyleChangeHandler;
  onStylesChange?: StylesChangeHandler | undefined;
  onApplyLayoutFlow?: ApplyLayoutFlowHandler | undefined;
  onAlignSelection?: (edge: AlignEdge) => void;
  alignSelectionDisabled?: boolean;
  alignSelectionDisabledReason?: string;
  onDistributeSelection?: (axis: "horizontal" | "vertical") => void;
  onTidyUp?: () => void;
  onToggleAbsolutePosition?: (absolute: boolean) => void;
  tidyUpAvailable?: boolean;
  onAddAutoLayout?: () => void;
  onDisableAutoLayout?: ((nodeId: string) => void) | undefined;
  breakpointOverrideContext?: BreakpointOverrideFieldContext;
}

export function LayoutSection({
  element,
  selectionCount,
  selectedElements,
  sharedRotation,
  onStyleChange,
  onStylesChange,
  onApplyLayoutFlow,
  onAlignSelection,
  alignSelectionDisabled = false,
  alignSelectionDisabledReason,
  onDistributeSelection,
  onTidyUp,
  onToggleAbsolutePosition,
  tidyUpAvailable = false,
  onAddAutoLayout,
  onDisableAutoLayout,
  breakpointOverrideContext,
}: LayoutSectionProps) {
  const t = useT();
  const applePlatform = useApplePlatform();
  const shortcut = (binding: string) =>
    formatShortcutLabel(binding, applePlatform);
  const styles = element.computedStyles;
  const alignmentDisabled = alignSelectionDisabled || !onAlignSelection;
  const distributeBlocked = alignmentDisabled || !onDistributeSelection;
  const facts = layoutSelectionFacts(element, selectionCount, selectedElements);
  const availability = layoutAvailability(facts, {
    canDistribute: !distributeBlocked,
    tidyUpApplies: tidyUpAvailable && onTidyUp !== undefined,
  });
  const positionMode = positionFieldMode(element);
  const commitPosition = (
    axis: "x" | "y",
    value: number,
    meta?: ScrubInputChangeMeta,
  ) => {
    const patch = positionPatchForAxis(element, positionMode, axis, value);
    if (Object.keys(patch).length === 0) return;
    commitStylePatch(patch, onStyleChange, onStylesChange, meta);
  };
  const alignHorizontal = (value: AlignmentMatrixValue["horizontal"]) =>
    onAlignSelection?.(
      value === "left" ? "left" : value === "right" ? "right" : "center-h",
    );
  const alignVertical = (value: AlignmentMatrixValue["vertical"]) =>
    onAlignSelection?.(
      value === "top" ? "top" : value === "bottom" ? "bottom" : "center-v",
    );
  const liveDragPosition = useLiveDragPosition(element.selector);
  const authoredLeft = authoredStyleValue(element, "left");
  const authoredTop = authoredStyleValue(element, "top");
  const authoredTransform = authoredStyleValue(element, "transform");
  const rotationTransform = isMixedValue(styles.transform)
    ? undefined
    : (authoredTransform ?? styles.transform);
  const displayedRotation = isMixedValue(styles.transform)
    ? sharedRotation
    : parseRotationValue(rotationTransform);
  const lineAngle = lineGeometryForElement(element)?.angle ?? 0;
  const constraintsValue = deriveConstraintsValue(element);
  const handleConstraintsChange = useCallback(
    (value: ConstraintsValue) =>
      commitStylePatch(
        constraintsStylePatch(element, value),
        onStyleChange,
        onStylesChange,
      ),
    [element, onStyleChange, onStylesChange],
  );
  const flexChild = isParentFlex(element);
  const gridChild = isParentGrid(element);
  const distributeReason =
    selectionCount < 3
      ? t("editPanel.labels.distributeNeedsThree")
      : alignSelectionDisabledReason;

  const layoutActions = (
    <>
      {element.primitiveKind === "frame" && onStylesChange ? (
        <FrameSizeMenu
          onPick={(preset) =>
            onStylesChange({
              width: `${preset.width}px`,
              height: `${preset.height}px`,
            })
          }
        />
      ) : null}
      {flexChild || gridChild ? (
        <LayoutAdvancedPopover
          element={element}
          onStyleChange={onStyleChange}
          flexChild={flexChild}
          gridChild={gridChild}
        />
      ) : null}
      {availability.header.resizeToFit ? (
        <SectionIconButton
          label={t("editPanel.labels.resizeToFit")}
          onClick={() =>
            commitElementSizingForAxes(
              element,
              { horizontal: "hug", vertical: "hug" },
              onStyleChange,
              onStylesChange,
              onApplyLayoutFlow,
            )
          }
        >
          <IconArrowsMinimize />
        </SectionIconButton>
      ) : null}
    </>
  );
  const sizeRows = (
    <>
      {isTextElement(element) ? (
        <TextResizeControls
          element={element}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
        />
      ) : null}
      <LayoutSizeRows
        element={element}
        disabledAxes={
          isTextElement(element)
            ? {
                horizontal: textResizeState(element).mode === "auto-width",
                vertical: textResizeState(element).mode !== "fixed",
              }
            : undefined
        }
        onStyleChange={onStyleChange}
        onStylesChange={onStylesChange}
        onApplyLayoutFlow={onApplyLayoutFlow}
        breakpointOverrideContext={breakpointOverrideContext}
      />
    </>
  );

  return (
    <>
      <PanelSection
        title={t("editPanel.sections.positionLayout")}
        actions={
          <>
            {availability.header.tidyUp ? (
              <SectionIconButton
                label={t("designEditor.keyboardShortcuts.commands.tidy")}
                onClick={onTidyUp}
              >
                <IconLayoutGridAdd />
              </SectionIconButton>
            ) : null}
            {availability.header.distribute !== "hidden" ? (
              <DistributeMenu
                disabled={availability.header.distribute === "disabled"}
                disabledReason={distributeReason}
                shortcuts={{
                  horizontal: shortcut("ctrl+alt+h"),
                  ...(applePlatform
                    ? { vertical: shortcut("ctrl+alt+v") }
                    : {}),
                }}
                onDistribute={(axis) => onDistributeSelection?.(axis)}
              />
            ) : null}
            {availability.header.absolutePosition &&
            onToggleAbsolutePosition ? (
              <SectionIconToggle
                label={t("editPanel.labels.absolutePosition")}
                active={facts.absoluteOverride}
                onClick={() =>
                  onToggleAbsolutePosition(!facts.absoluteOverride)
                }
              >
                <IconScanPosition />
              </SectionIconToggle>
            ) : null}
          </>
        }
      >
        <InspectorGrid className="design-property-inspector-triplet items-center">
          <ActionSegmentedControl
            disabledReason={alignSelectionDisabledReason}
            items={[
              {
                value: "left",
                label: t("editPanel.positionAligns.left"),
                shortcut: shortcut("alt+a"),
                disabled: alignmentDisabled,
                icon: <AlignLeftIcon />,
                onSelect: () => alignHorizontal("left"),
              },
              {
                value: "center",
                label: t("editPanel.positionAligns.centerHorizontal"),
                shortcut: shortcut("alt+h"),
                disabled: alignmentDisabled,
                icon: <AlignCenterHorizontallyIcon />,
                onSelect: () => alignHorizontal("center"),
              },
              {
                value: "right",
                label: t("editPanel.positionAligns.right"),
                shortcut: shortcut("alt+d"),
                disabled: alignmentDisabled,
                icon: <AlignRightIcon />,
                onSelect: () => alignHorizontal("right"),
              },
            ]}
          />
          <ActionSegmentedControl
            disabledReason={alignSelectionDisabledReason}
            items={[
              {
                value: "top",
                label: t("editPanel.positionAligns.top"),
                shortcut: shortcut("alt+w"),
                disabled: alignmentDisabled,
                icon: <AlignTopIcon />,
                onSelect: () => alignVertical("top"),
              },
              {
                value: "middle",
                label: t("editPanel.positionAligns.centerVertical"),
                shortcut: shortcut("alt+v"),
                disabled: alignmentDisabled,
                icon: <AlignCenterVerticallyIcon />,
                onSelect: () => alignVertical("middle"),
              },
              {
                value: "bottom",
                label: t("editPanel.positionAligns.bottom"),
                shortcut: shortcut("alt+s"),
                disabled: alignmentDisabled,
                icon: <AlignBottomIcon />,
                onSelect: () => alignVertical("bottom"),
              },
            ]}
          />
          <div className="group/field relative min-w-0">
            <ActionSegmentedControl
              items={[
                {
                  value: "rotate",
                  label: t("canvasMenu.rotateClockwise"),
                  disabled: displayedRotation === undefined,
                  icon: <IconRotateClockwise />,
                  onSelect: () => {
                    if (displayedRotation === undefined) return;
                    onStyleChange(
                      "transform",
                      mergeRotationValue(
                        rotationTransform,
                        normalizeRotationDegrees(displayedRotation + 90),
                      ),
                    );
                  },
                },
                {
                  value: "flipX",
                  label: t("editPanel.labels.flipHorizontal"),
                  icon: <IconFlipHorizontal />,
                  onSelect: () =>
                    onStyleChange("flipX", flipScale(styles.scale, "flipX")),
                },
                {
                  value: "flipY",
                  label: t("editPanel.labels.flipVertical"),
                  icon: <IconFlipVertical />,
                  onSelect: () =>
                    onStyleChange("flipY", flipScale(styles.scale, "flipY")),
                },
              ]}
            />
            <FieldTrailer
              element={element}
              overrideProperty="scale"
              breakpointOverrideContext={breakpointOverrideContext}
              className="absolute -top-2 right-0"
            />
          </div>
        </InspectorGrid>

        <InspectorGrid className="design-property-inspector-triplet items-center">
          <div className="group/field relative min-w-0">
            <ScrubStyleInput
              label="X"
              ariaLabel="X-position"
              tooltipLabel="X-position"
              precision={0}
              disabled={positionMode.kind === "read-only"}
              value={
                isMixedValue(authoredLeft) || isMixedValue(styles.left)
                  ? MIXED_VALUE
                  : measuredPositionValue(
                      element,
                      "x",
                      liveDragPosition ?? undefined,
                    )
              }
              onChange={(v, meta) => commitPosition("x", v, meta)}
            />
            <FieldTrailer
              element={element}
              overrideProperty="left"
              breakpointOverrideContext={breakpointOverrideContext}
              className="absolute -top-2 right-0"
            />
          </div>
          <div className="group/field relative min-w-0">
            <ScrubStyleInput
              label="Y"
              ariaLabel="Y-position"
              tooltipLabel="Y-position"
              precision={0}
              disabled={positionMode.kind === "read-only"}
              value={
                isMixedValue(authoredTop) || isMixedValue(styles.top)
                  ? MIXED_VALUE
                  : measuredPositionValue(
                      element,
                      "y",
                      liveDragPosition ?? undefined,
                    )
              }
              onChange={(v, meta) => commitPosition("y", v, meta)}
            />
            <FieldTrailer
              element={element}
              overrideProperty="top"
              breakpointOverrideContext={breakpointOverrideContext}
              className="absolute -top-2 right-0"
            />
          </div>
          <div className="group relative min-w-0">
            <ScrubStyleInput
              label="Rotation"
              ariaLabel={t("editPanel.labels.rotation")}
              tooltipLabel={t("editPanel.labels.rotation")}
              hideIcon={false}
              icon={AngleIcon}
              value={
                displayedRotation === undefined
                  ? MIXED_VALUE
                  : `${lineAngle ? normalizeRotationDegrees(lineAngle - displayedRotation) : -displayedRotation}deg`
              }
              unit="deg"
              onChange={(v, meta) => {
                const mixedRotation = isMixedValue(styles.transform);
                const hasPerTargetOperation =
                  typeof meta?.relativeDelta === "number" ||
                  meta?.relativeExpression !== undefined;
                const perTargetMeta =
                  mixedRotation && !hasPerTargetOperation
                    ? {
                        ...meta,
                        relativeExpression: {
                          expression: `Mixed*0+${v}`,
                          unit: "deg",
                        },
                      }
                    : meta;
                onStyleChange(
                  mixedRotation &&
                    (hasPerTargetOperation || perTargetMeta?.relativeExpression)
                    ? "rotation"
                    : "transform",
                  mergeRotationValue(rotationTransform, lineAngle - v),
                  perTargetMeta,
                );
              }}
            />
            <FieldTrailer
              element={element}
              overrideProperty="transform"
              breakpointOverrideContext={breakpointOverrideContext}
            />
          </div>
        </InspectorGrid>

        {availability.rows.constraints ? (
          <ConstraintsWidget
            value={constraintsValue}
            onChange={handleConstraintsChange}
          />
        ) : null}
      </PanelSection>
      {availability.rows.flow ? (
        <LayoutContextProperties
          element={element}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
          onDisableAutoLayout={onDisableAutoLayout}
          onAddAutoLayout={onAddAutoLayout}
          onApplyLayoutFlow={onApplyLayoutFlow}
          actions={layoutActions}
          sizeRows={sizeRows}
        />
      ) : (
        <PanelSection
          title={t("editPanel.sections.layout")}
          actions={layoutActions}
        >
          {sizeRows}
        </PanelSection>
      )}
    </>
  );
}
