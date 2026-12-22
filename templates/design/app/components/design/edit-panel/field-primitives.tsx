import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorGrid } from "@agent-native/toolkit/ui/base-ui/inspector";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { Link2Icon, LinkBreak2Icon } from "@radix-ui/react-icons";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import {
  BreakpointOverrideIndicator,
  ScrubInput,
  type ScrubInputChangeMeta,
} from "../inspector";
import type { ElementInfo } from "../types";
import { roundToOneDecimal } from "./position-helpers";
import { isMixedValue } from "./selection-helpers";
import {
  resolveBreakpointOverride,
  type BreakpointOverrideFieldContext,
  type StyleChangeMeta,
  type StyleChangeHandler,
  type StylesChangeHandler,
} from "./style-change-types";
import { parseNumericValue, sidesAreLinked } from "./style-options";

export function resolveSpacingSideValue(value: number): string {
  return `${roundToOneDecimal(value)}px`;
}

export function DesignSpacingControl({
  label,
  values,
  onChange,
}: {
  label: string;
  values: { top: string; right: string; bottom: string; left: string };
  onChange: (side: string, value: string) => void;
}) {
  const t = useT();
  const [linked, setLinked] = useState(() => sidesAreLinked(values));
  const numeric = {
    top: parseNumericValue(values.top || "0"),
    right: parseNumericValue(values.right || "0"),
    bottom: parseNumericValue(values.bottom || "0"),
    left: parseNumericValue(values.left || "0"),
  };
  const linkedValue = roundToOneDecimal(
    (numeric.top + numeric.right + numeric.bottom + numeric.left) / 4,
  );
  const setSide = (
    side: "Top" | "Right" | "Bottom" | "Left",
    value: number,
  ) => {
    onChange(side, resolveSpacingSideValue(value));
  };
  const setAll = (value: number) => {
    (["Top", "Right", "Bottom", "Left"] as const).forEach((side) =>
      setSide(side, value),
    );
  };
  const linkedLabel = linked
    ? t("editPanel.labels.unlinkSides")
    : t("editPanel.labels.linkSides");

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <Text as="label" color="gray">
          {label}
        </Text>
        <Tooltip>
          <TooltipTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                onClick={() => setLinked((current) => !current)}
                aria-label={linkedLabel}
              />
            }
          >
            {linked ? (
              <Link2Icon aria-hidden />
            ) : (
              <LinkBreak2Icon aria-hidden />
            )}
          </TooltipTrigger>
          <TooltipPopup>{linkedLabel}</TooltipPopup>
        </Tooltip>
      </div>
      {linked ? (
        <ScrubInput
          label={t("editPanel.labels.allSides")}
          value={linkedValue}
          onChange={setAll}
          unit="px"
          min={0}
          precision={1}
        />
      ) : (
        <InspectorGrid className="items-center">
          <div className="min-w-0">
            <ScrubInput
              label={t("editPanel.sidePlaceholders.top")}
              value={numeric.top}
              onChange={(value) => setSide("Top", value)}
              unit="px"
              min={0}
              precision={1}
            />
          </div>
          <div className="min-w-0 col-span-2">
            <ScrubInput
              label={t("editPanel.sidePlaceholders.right")}
              value={numeric.right}
              onChange={(value) => setSide("Right", value)}
              unit="px"
              min={0}
              precision={1}
            />
          </div>
          <div className="min-w-0">
            <ScrubInput
              label={t("editPanel.sidePlaceholders.bottom")}
              value={numeric.bottom}
              onChange={(value) => setSide("Bottom", value)}
              unit="px"
              min={0}
              precision={1}
            />
          </div>
          <div className="min-w-0 col-span-2">
            <ScrubInput
              label={t("editPanel.sidePlaceholders.left")}
              value={numeric.left}
              onChange={(value) => setSide("Left", value)}
              unit="px"
              min={0}
              precision={1}
            />
          </div>
        </InspectorGrid>
      )}
    </div>
  );
}

export function FieldTrailer({
  element,
  overrideProperty,
  breakpointOverrideContext,
  className,
}: {
  element: ElementInfo;
  overrideProperty?: string | undefined;
  breakpointOverrideContext?: BreakpointOverrideFieldContext | undefined;
  className?: string | undefined;
}) {
  const overrideState = overrideProperty
    ? resolveBreakpointOverride(
        breakpointOverrideContext,
        element.classes.join(" "),
        overrideProperty,
      )
    : undefined;

  if (!overrideState?.overriddenAtActive) return null;

  return (
    <span
      className={cn(
        "group/trailer inline-flex items-center gap-0.5",
        className,
      )}
    >
      {overrideProperty ? (
        <BreakpointOverrideIndicator
          overridden
          maxWidthPx={overrideState.activeUpperBoundPx}
          onReset={
            breakpointOverrideContext &&
            overrideState.activeUpperBoundPx != null
              ? () =>
                  breakpointOverrideContext.onReset(
                    overrideProperty,
                    overrideState.activeUpperBoundPx!,
                  )
              : undefined
          }
        />
      ) : null}
    </span>
  );
}

export function ScrubStyleInput({
  label,
  value,
  placeholder,
  onChange,
  unit = "px",
  min,
  max,
  step = 1,
  ariaLabel,
  tooltipLabel,
  hideIcon = true,
  icon,
  disabled = false,
  precision = 1,
}: {
  label: string;
  value: string;
  placeholder?: number;
  onChange: (value: number, meta?: ScrubInputChangeMeta) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  labelClassName?: string;
  inputClassName?: string;
  hideIcon?: boolean;
  ariaLabel?: string;
  tooltipLabel?: string;
  icon?: (props: { className?: string }) => ReactNode;
  disabled?: boolean;
}) {
  const mixed = isMixedValue(value);
  return (
    <ScrubInput
      label={label}
      ariaLabel={ariaLabel}
      tooltipLabel={tooltipLabel}
      icon={hideIcon ? null : icon}
      value={mixed ? 0 : value ? parseNumericValue(value) : (placeholder ?? 0)}
      onChange={onChange}
      mixed={mixed}
      unit={unit}
      min={min}
      max={max}
      step={step}
      precision={precision}
      disabled={disabled}
    />
  );
}

export function commitStylePatch(
  styles: Record<string, string>,
  onStyleChange: StyleChangeHandler,
  onStylesChange?: StylesChangeHandler,
  meta?: StyleChangeMeta,
) {
  if (onStylesChange) {
    onStylesChange(styles, meta);
    return;
  }
  Object.entries(styles).forEach(([property, value]) => {
    onStyleChange(property, value, meta);
  });
}
