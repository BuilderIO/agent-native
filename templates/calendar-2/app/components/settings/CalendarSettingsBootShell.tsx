import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";

import { calendarSettingsPageTitleKey } from "./calendar-settings-paths";

const NAV_GROUPS = [3, 2, 6, 3, 4] as const;
const ITEM_WIDTHS = ["w-24", "w-20", "w-28", "w-16"] as const;
const CONTENT_ROWS = 3;

/**
 * The settings surface that paints before the studio chunk mounts.
 *
 * `CalendarInitialSkeleton` is deliberately text-free, so a cold load painted
 * no contentful pixel until the full app rendered. This shell carries the open
 * page's title (the same copy the mounted shell shows) so the first paint is
 * contentful and the settings chrome is present from the first frame.
 */
export function CalendarSettingsBootShell({ pathname }: { pathname: string }) {
  const t = useT();
  const title = t(calendarSettingsPageTitleKey(pathname), {
    defaultValue: t("calendarStudio.settingsPageTitle.settings", {
      defaultValue: "Settings",
    }),
  });
  return (
    <div
      className="calendar-settings-shell flex h-full max-h-dvh min-h-0 w-full min-w-0 overflow-hidden bg-background"
      data-settings-shell=""
      role="status"
      aria-busy="true"
      aria-label={t("calendarStudio.preparingSettings", {
        defaultValue: "Preparing settings",
      })}
    >
      <div
        aria-hidden="true"
        className="hidden w-[252px] shrink-0 flex-col gap-1 border-e border-sidebar-border bg-sidebar px-2.5 pt-3 min-[760px]:flex"
      >
        <Skeleton className="h-[30px] w-32" />
        <Skeleton className="mt-2 h-8 w-full" />
        {NAV_GROUPS.map((count, group) => (
          <div key={group} className="mt-4 flex flex-col gap-1">
            <Skeleton className="mx-2 mb-1 h-3 w-16" />
            {Array.from({ length: count }, (_, item) => (
              <div key={item} className="flex h-[30px] items-center gap-2 px-2">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton
                  className={`h-3 ${ITEM_WIDTHS[(group + item) % ITEM_WIDTHS.length]}`}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className="mx-auto w-full max-w-[824px] px-4 min-[760px]:px-8">
          <div className="flex h-[60px] items-center">
            <h1 className="truncate text-sm font-medium text-foreground">
              {title}
            </h1>
          </div>
          <div className="space-y-3">
            {Array.from({ length: CONTENT_ROWS }, (_, index) => (
              <div
                key={index}
                className="flex min-h-20 items-start justify-between gap-4 rounded-lg border border-border/60 bg-card px-5 py-4 sm:min-h-24 sm:px-6"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
                <Skeleton className="h-10 w-24 shrink-0 border border-border bg-muted-foreground/10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
