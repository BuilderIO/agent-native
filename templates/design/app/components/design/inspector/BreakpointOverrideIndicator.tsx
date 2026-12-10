import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { memo } from "react";

import { cn } from "@/lib/utils";

export interface BreakpointOverrideIndicatorProps {
  overridden: boolean;
  maxWidthPx?: number | null;
  onReset?: () => void;
  className?: string;
}

interface BreakpointOverrideIndicatorContentProps {
  maxWidthPx?: number | null | undefined;
  onReset?: (() => void) | undefined;
  className?: string | undefined;
}

function BreakpointOverrideIndicatorContent({
  maxWidthPx,
  onReset,
  className,
}: BreakpointOverrideIndicatorContentProps) {
  const t = useT();
  const hasValidWidth =
    typeof maxWidthPx === "number" &&
    Number.isFinite(maxWidthPx) &&
    maxWidthPx > 0;
  const tooltip = hasValidWidth
    ? t("editPanel.breakpointOverride.overriddenAtTooltip", {
        width: String(Math.round(maxWidthPx)),
      })
    : t("editPanel.breakpointOverride.overriddenTooltip");
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="inline-block size-1.5 shrink-0 rounded-pill bg-fill-brand"
              role="img"
              aria-label={tooltip}
            />
          }
        />
        <TooltipPopup>{tooltip}</TooltipPopup>
      </Tooltip>
      {onReset ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                color="gray"
                size="sm"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onReset();
                }}
                aria-label={t("editPanel.breakpointOverride.reset")}
              />
            }
          >
            {t("editPanel.breakpointOverride.resetShort")}
          </TooltipTrigger>
          <TooltipPopup>
            {t("editPanel.breakpointOverride.resetTooltip")}
          </TooltipPopup>
        </Tooltip>
      ) : null}
    </span>
  );
}

export const BreakpointOverrideIndicator = memo(
  function BreakpointOverrideIndicator({
    overridden,
    maxWidthPx,
    onReset,
    className,
  }: BreakpointOverrideIndicatorProps) {
    if (!overridden) return null;
    return (
      <BreakpointOverrideIndicatorContent
        maxWidthPx={maxWidthPx}
        onReset={onReset}
        className={className}
      />
    );
  },
);
