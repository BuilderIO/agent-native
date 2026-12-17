import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { IconX } from "@tabler/icons-react";
import { Suspense } from "react";

import type { CalendarAgentPanelProps } from "@/components/CalendarAgentPanel";
import { CalendarAgentDismissSurface } from "@/components/calendars/CalendarAgentDismissSurface";
import { preloadableLazy } from "@/components/calendars/preloadable-lazy";

const { Component: CalendarAgentPanel, preload: preloadCalendarAgentPanel } =
  preloadableLazy(() =>
    import("@/components/CalendarAgentPanel").then(
      (module) => module.CalendarAgentPanel,
    ),
  );
export { preloadCalendarAgentPanel };

export function CalendarAgentPanelSkeleton({
  onClose,
}: Pick<CalendarAgentPanelProps, "onClose">) {
  const t = useT();
  return (
    <CalendarAgentDismissSurface
      onClose={onClose}
      ariaLabel={t("calendarStudio.preparingAgent")}
      className="calendar-agent-chat-skeleton"
    >
      {onClose ? (
        <button
          type="button"
          aria-label={t("calendarStudio.agentHideChat")}
          title={t("calendarStudio.agentHideChat")}
          onClick={onClose}
          className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <IconX size={16} aria-hidden="true" />
        </button>
      ) : null}
      <div
        role="status"
        aria-live="polite"
        aria-label={t("calendarStudio.preparingAgent")}
        className="sr-only"
      />
      <div className="calendar-agent-skeleton-thread">
        <Skeleton
          className="calendar-agent-skeleton-bubble"
          aria-hidden="true"
        />
        <Skeleton
          className="calendar-agent-skeleton-bubble is-short"
          aria-hidden="true"
        />
      </div>
      <Skeleton
        className="calendar-agent-skeleton-composer"
        aria-hidden="true"
      />
    </CalendarAgentDismissSurface>
  );
}

export function LazyCalendarAgentPanel(props: CalendarAgentPanelProps) {
  return (
    <Suspense fallback={<CalendarAgentPanelSkeleton onClose={props.onClose} />}>
      <CalendarAgentPanel {...props} />
    </Suspense>
  );
}
