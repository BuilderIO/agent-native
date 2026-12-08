import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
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
  IconAngle,
  IconArrowsMinimize,
  IconFlipHorizontal,
  IconFlipVertical,
  IconLayoutAlignBottom,
  IconLayoutAlignCenter,
  IconLayoutAlignLeft,
  IconLayoutAlignMiddle,
  IconLayoutAlignRight,
  IconLayoutAlignTop,
  IconLayoutDistributeHorizontal,
  IconLayoutGridAdd,
  IconRotateClockwise,
  IconScanPosition,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
  isParentGrid,
} from "./element-classification";
import {
  commitStylePatch,
  FieldTrailer,
  ScrubStyleInput,
} from "./field-primitives";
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
            <IconLayoutDistributeHorizontal />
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
  const [autoLayoutOpen, setAutoLayoutOpen] = useState(facts.hasAutoLayout);
  const autoLayoutRef = useRef<HTMLDivElement>(null);
  const focusAutoLayoutRef = useRef(false);
  useEffect(() => {
    if (!facts.hasAutoLayout) return;
    setAutoLayoutOpen(true);
    if (!focusAutoLayoutRef.current) return;
    focusAutoLayoutRef.current = false;
    autoLayoutRef.current
      ?.querySelector<HTMLElement>(
        "button:not(:disabled), input:not(:disabled)",
      )
      ?.focus({ preventScroll: true });
  }, [facts.hasAutoLayout]);
  const availability = layoutAvailability(facts, {
    canAddAutoLayout: onAddAutoLayout !== undefined,
    autoLayoutOpen,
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

  return (
    <>
      <PanelSection
        title={t("editPanel.sections.layout")}
        actions={
          <>
            {flexChild || gridChild ? (
              <LayoutAdvancedPopover
                element={element}
                onStyleChange={onStyleChange}
                flexChild={flexChild}
                gridChild={gridChild}
              />
            ) : null}
            {availability.header.tidyUp ? (
              <SectionIconButton
                label={t("designEditor.keyboardShortcuts.commands.tidy")}
                onClick={onTidyUp}
              >
                <IconLayoutGridAdd />
              </SectionIconButton>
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
                icon: <IconLayoutAlignLeft />,
                onSelect: () => alignHorizontal("left"),
              },
              {
                value: "center",
                label: t("editPanel.positionAligns.centerHorizontal"),
                shortcut: shortcut("alt+h"),
                disabled: alignmentDisabled,
                icon: <IconLayoutAlignCenter />,
                onSelect: () => alignHorizontal("center"),
              },
              {
                value: "right",
                label: t("editPanel.positionAligns.right"),
                shortcut: shortcut("alt+d"),
                disabled: alignmentDisabled,
                icon: <IconLayoutAlignRight />,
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
                icon: <IconLayoutAlignTop />,
                onSelect: () => alignVertical("top"),
              },
              {
                value: "middle",
                label: t("editPanel.positionAligns.centerVertical"),
                shortcut: shortcut("alt+v"),
                disabled: alignmentDisabled,
                icon: <IconLayoutAlignMiddle />,
                onSelect: () => alignVertical("middle"),
              },
              {
                value: "bottom",
                label: t("editPanel.positionAligns.bottom"),
                shortcut: shortcut("alt+s"),
                disabled: alignmentDisabled,
                icon: <IconLayoutAlignBottom />,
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
              icon={IconAngle}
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

        {availability.rows.size ? (
          <LayoutSizeRows
            element={element}
            onStyleChange={onStyleChange}
            onStylesChange={onStylesChange}
            onApplyLayoutFlow={onApplyLayoutFlow}
            breakpointOverrideContext={breakpointOverrideContext}
          />
        ) : null}

        {availability.rows.constraints ? (
          <ConstraintsWidget
            value={constraintsValue}
            onChange={handleConstraintsChange}
          />
        ) : null}

        {availability.rows.addAutoLayout ? (
          <Button
            type="button"
            variant="surface"
            color="gray"
            highContrast
            className="w-full min-w-0"
            onClick={() => {
              focusAutoLayoutRef.current = true;
              onAddAutoLayout?.();
            }}
          >
            {t("canvasMenu.addAutoLayout")}
          </Button>
        ) : null}
      </PanelSection>
      {availability.rows.autoLayoutSection ? (
        <div ref={autoLayoutRef} className="contents">
          <LayoutContextProperties
            element={element}
            onStyleChange={onStyleChange}
            onStylesChange={onStylesChange}
            onDisableAutoLayout={onDisableAutoLayout}
            onApplyLayoutFlow={onApplyLayoutFlow}
            onAutoLayoutRemoved={() => setAutoLayoutOpen(false)}
          />
        </div>
      ) : null}
    </>
  );
}
