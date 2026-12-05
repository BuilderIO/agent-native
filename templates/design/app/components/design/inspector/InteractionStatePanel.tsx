import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { Fragment, useCallback, useRef } from "react";

import { cn } from "@/lib/utils";

import type { InteractionState } from "../../../../shared/interaction-states";

export type { InteractionState };

export type ActiveInteractionState = InteractionState | null;

const TRANSIENT_CLOSE_WINDOW_MS = 400;

export function isImmediateInteractionMenuClose(
  openedAt: number,
  now: number,
): boolean {
  return openedAt > 0 && now - openedAt < TRANSIENT_CLOSE_WINDOW_MS; // i18n-ignore -- numeric timing guard; no user-visible copy.
}

export interface InteractionStatePanelProps {
  activeState: ActiveInteractionState;
  onActiveStateChange: (state: ActiveInteractionState) => void;
  availableStates?: readonly InteractionState[] | undefined;
  statesWithOverrides?: ReadonlySet<InteractionState> | undefined;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function stateLabel(
  t: ReturnType<typeof useT>,
  state: ActiveInteractionState,
): string {
  switch (state) {
    case "hover":
      return t("editPanel.interactionStates.hover");
    case "focus":
      return t("editPanel.interactionStates.focus");
    case "focus-visible":
      return t("editPanel.interactionStates.focusVisible");
    case "active":
      return t("editPanel.interactionStates.active");
    case "disabled":
      return t("editPanel.interactionStates.disabled");
    default:
      return t("editPanel.interactionStates.default");
  }
}

const DEFAULT_AVAILABLE_STATES: readonly InteractionState[] = [
  "hover",
  "focus",
  "focus-visible",
  "active",
  "disabled",
];

export function InteractionStatePanel({
  activeState,
  onActiveStateChange,
  availableStates = DEFAULT_AVAILABLE_STATES,
  statesWithOverrides,
  open,
  onOpenChange,
}: InteractionStatePanelProps) {
  const t = useT();
  const isNonDefault = activeState !== null;
  const openedAtRef = useRef(0);
  const ignoreNextImplicitCloseRef = useRef(false);
  const handleOpenChange = useCallback(
    (nextOpen: boolean, details?: { reason?: string }) => {
      if (details?.reason === "escape-key") {
        ignoreNextImplicitCloseRef.current = false;
      }
      if (nextOpen) {
        openedAtRef.current = performance.now();
        ignoreNextImplicitCloseRef.current = true;
        onOpenChange?.(true);
        return;
      }
      const ignoreThisClose =
        ignoreNextImplicitCloseRef.current &&
        isImmediateInteractionMenuClose(openedAtRef.current, performance.now());
      ignoreNextImplicitCloseRef.current = false;
      if (ignoreThisClose) return;
      onOpenChange?.(false);
    },
    [onOpenChange],
  );
  const orderedAvailableStates = DEFAULT_AVAILABLE_STATES.filter((state) =>
    availableStates.includes(state),
  );
  const options: ActiveInteractionState[] = [null, ...orderedAvailableStates];

  const overrideDot = (hasOverride: boolean) =>
    hasOverride ? (
      <span
        className="size-1.5 shrink-0 rounded-full bg-fill-brand"
        aria-label={t("editPanel.interactionStates.hasOverrideIndicator")}
      />
    ) : null;

  return (
    <div className="ps-4 pe-2 py-2">
      <Select
        open={open}
        onOpenChange={handleOpenChange}
        value={activeState ?? "default"}
        items={options.map((state) => ({
          value: state ?? "default",
          label: stateLabel(t, state),
        }))}
        aria-label={t("editPanel.interactionStates.selectorLabel")}
        onValueChange={(next) => {
          if (next === null) return;
          onActiveStateChange(
            next === "default" ? null : (next as InteractionState),
          );
          onOpenChange?.(false);
        }}
      >
        <SelectTrigger
          aria-description={
            isNonDefault
              ? t("editPanel.interactionStates.editingStateTooltip", {
                  state: stateLabel(t, activeState),
                })
              : t("editPanel.interactionStates.selectorTooltip")
          }
          data-interaction-state={activeState ?? "default"}
        >
          <SelectValue />
        </SelectTrigger>
        <InspectorSelectPopup>
          {options.map((state) => {
            const hasOverride =
              state !== null && (statesWithOverrides?.has(state) ?? false);
            return (
              <SelectItem
                key={state ?? "default"}
                value={state ?? "default"}
                data-interaction-state-option={state ?? "default"}
                data-has-override={hasOverride || undefined}
              >
                {stateLabel(t, state)}
                {overrideDot(hasOverride)}
              </SelectItem>
            );
          })}
        </InspectorSelectPopup>
      </Select>
    </div>
  );
}

export function InteractionStateOverrideIndicator({
  hasOverride,
  onReset,
}: {
  hasOverride: boolean;
  onReset?: () => void;
}) {
  const t = useT();
  if (!hasOverride) return null;
  return (
    <Fragment>
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="ml-1 inline-block size-1.5 shrink-0 rounded-full bg-fill-brand"
              aria-hidden="true"
            />
          }
        />
        <TooltipPopup>
          {t("editPanel.interactionStates.hasOverrideIndicator")}
        </TooltipPopup>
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
                onClick={onReset}
                className="ml-0.5"
                aria-label={t("editPanel.interactionStates.resetOverride")}
              />
            }
          >
            {t("editPanel.interactionStates.reset")}
          </TooltipTrigger>
          <TooltipPopup>
            {t("editPanel.interactionStates.resetOverrideTooltip")}
          </TooltipPopup>
        </Tooltip>
      ) : null}
    </Fragment>
  );
}
