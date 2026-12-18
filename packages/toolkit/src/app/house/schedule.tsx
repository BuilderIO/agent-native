import type { ReactElement, ReactNode } from "react";

import {
  Tooltip,
  TooltipTrigger,
  TooltipPopup,
} from "../../ui/base-ui/tooltip";

export interface ScheduleEventContentProps {
  title: ReactNode;
  time: ReactNode;
  /** Localized start for narrow lanes. The host retains its complete accessible label. */
  startTime?: ReactNode;
  inline?: boolean;
  classNames?: { root: string; title: string; time: string };
}

/** The host owns event activation, placement, selection and drag handles. */
export function ScheduleEventContent({
  title,
  time,
  startTime,
  inline = false,
  classNames,
}: ScheduleEventContentProps) {
  return (
    <span
      className={classNames?.root}
      data-house-schedule={inline ? "inline" : "stacked"}
    >
      {title != null && (
        <span className={classNames?.title} data-schedule-title="">
          {title}
        </span>
      )}
      <span className={classNames?.time} data-schedule-time="">
        {startTime == null ? (
          time
        ) : (
          <>
            <span data-schedule-range="">{time}</span>
            <span data-schedule-start="" aria-hidden="true">
              {startTime}
            </span>
          </>
        )}
      </span>
    </span>
  );
}

/** Measure on intent, never during grid layout. Reuse the host's button, so
 * dragging and roving keyboard focus keep the same target. */
export function ScheduleEventHint({
  children,
  label,
}: {
  children: ReactElement;
  label: string;
}) {
  return (
    <Tooltip
      onOpenChange={(open, details) => {
        if (!open) return;
        const trigger = details.trigger;
        const name = trigger?.querySelector<HTMLElement>(
          "[data-schedule-title]",
        );
        const time = trigger?.querySelector<HTMLElement>(
          "[data-schedule-time]",
        );
        const shortened = (el: HTMLElement | null | undefined) =>
          el &&
          (!el.offsetWidth ||
            el.scrollWidth > el.clientWidth ||
            el.scrollHeight > el.clientHeight);
        if (
          trigger?.getAttribute("aria-expanded") === "true" ||
          !(
            shortened(name) ||
            shortened(time) ||
            time?.querySelector<HTMLElement>("[data-schedule-start]")
              ?.offsetWidth
          )
        )
          details.cancel();
      }}
    >
      <TooltipTrigger delay={450} render={children} />
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}
