import { useT } from "@agent-native/core/client/i18n";
import { IconCalendar } from "@tabler/icons-react";

import { Button } from "../ui/button";

import "./thread-header.css";

export function CalendarEmptyView({ onOpenMail }: { onOpenMail: () => void }) {
  const t = useT();
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[78px] shrink-0 items-center border-b border-border/70 px-6">
        <h1 className="text-[13px] font-medium text-foreground">
          {t("mail.navigation.calendar")}
        </h1>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <IconCalendar
          aria-hidden="true"
          className="size-5 text-muted-foreground"
        />
        <p className="text-[12px] text-muted-foreground">
          {t("mail.calendar.unavailable")}
        </p>
        <Button
          variant="ghost"
          type="button"
          onClick={onOpenMail}
          className="rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {t("mail.calendar.returnToMail")}
        </Button>
      </div>
    </section>
  );
}
