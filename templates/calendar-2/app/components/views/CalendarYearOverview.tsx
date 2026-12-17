import { useT } from "@agent-native/core/client/i18n";
import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import { MiniMonth } from "@/components/CalendarMiniMonth";
import { Button } from "@/components/ui/button";
import { formatGregorianDate } from "@/lib/calendar-gregorian-locale";

export function CalendarYearOverview({
  year,
  todayDateKey,
  weekStartsOn,
  onChangeYear,
  onSelectDate,
}: {
  year: number;
  todayDateKey: string;
  weekStartsOn: CalendarWeekStartsOn;
  onChangeYear: (year: number) => void;
  onSelectDate: (date: Date) => void;
}) {
  const t = useT();
  return (
    <section
      aria-label={t("calendarStudio.yearView")}
      className="flex min-h-0 flex-1 flex-col overflow-auto"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2 sm:px-6">
        <h2 className="text-lg font-semibold tabular-nums">
          {formatGregorianDate(new Date(year, 0, 1, 12), { year: "numeric" })}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("calendarStudio.previousYear")}
            disabled={year <= 1000}
            onClick={() => onChangeYear(year - 1)}
          >
            <IconChevronLeft size={18} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("calendarStudio.nextYear")}
            disabled={year >= 9999}
            onClick={() => onChangeYear(year + 1)}
          >
            <IconChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-start gap-5 px-4 py-4 sm:px-6">
        {Array.from({ length: 12 }, (_, month) => {
          const date = new Date(year, month, 1, 12);
          return (
            <MiniMonth
              key={month}
              label={formatGregorianDate(date, {
                month: "long",
                year: "numeric",
              })}
              date={date}
              todayDateKey={todayDateKey}
              selectedDate={null}
              mode="month"
              weekStartsOn={weekStartsOn}
              onSelectDate={onSelectDate}
            />
          );
        })}
      </div>
    </section>
  );
}
