import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import type { CalendarSchedulingLink } from "@shared/calendar-scheduling";
import { IconChevronsLeft } from "@tabler/icons-react";
import { lazy, Suspense, useEffect } from "react";

import { Button } from "@/components/house/forms";
import {
  actionErrorMessage,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";

import type { CalendarSchedulingManagerProps } from "./CalendarSchedulingManager";
import { CalendarSchedulingManagerIntro } from "./CalendarSchedulingManagerIntro";

import "./CalendarSchedulingManager.css";

const CalendarSchedulingManager = lazy(() =>
  import("./CalendarSchedulingManager").then((module) => ({
    default: module.CalendarSchedulingManager,
  })),
);
export function CalendarSchedulingManagerContainer(
  props: Omit<CalendarSchedulingManagerProps, "links" | "loading" | "error">,
) {
  const session = useSession();
  const t = useT();
  const ownerEmail = session.session?.email ?? null;
  const authenticated =
    session.status === "authenticated" && ownerEmail !== null;
  const links = useActionQuery(
    "list-scheduling-links",
    {},
    { enabled: authenticated, queryKeyScope: [ownerEmail] },
  );
  return (
    <Suspense fallback={<CalendarSchedulingManagerSkeleton {...props} />}>
      <CalendarSchedulingManager
        {...props}
        links={
          authenticated
            ? ((links.data as CalendarSchedulingLink[] | undefined) ?? [])
            : []
        }
        loading={session.status === "loading" || links.isLoading}
        error={
          links.isError
            ? (actionErrorMessage(links.error) ??
              t("calendarStudio.scheduling.loadError"))
            : session.status === "unauthenticated"
              ? t("calendarStudio.scheduling.signIn")
              : null
        }
        onRetry={authenticated ? () => void links.refetch() : undefined}
      />
    </Suspense>
  );
}

function CalendarSchedulingManagerSkeleton({
  sidebarVisible,
  pinned,
  onClose,
  onCreate,
}: Pick<
  CalendarSchedulingManagerProps,
  "sidebarVisible" | "pinned" | "onClose" | "onCreate"
>) {
  const t = useT();
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229)
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, [role="dialog"], [role="alertdialog"], [role="menu"], [role="combobox"], [role="listbox"], [contenteditable="true"]',
        )
      )
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <aside
      className="calendar-scheduling-manager"
      data-sidebar-visible={sidebarVisible}
      data-pinned={pinned}
      aria-label={t("calendarStudio.scheduling.title")}
      aria-busy="true"
    >
      <header className="calendar-scheduling-manager-header">
        <Skeleton className="h-5 w-24" />
        <div className="calendar-scheduling-manager-controls">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("calendarStudio.close")}
            title={t("calendarStudio.close")}
            onClick={onClose}
          >
            <IconChevronsLeft size={18} />
          </Button>
        </div>
      </header>
      <CalendarSchedulingManagerIntro onCreate={onCreate} />
    </aside>
  );
}
