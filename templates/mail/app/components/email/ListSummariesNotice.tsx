import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { IconSparkles } from "@tabler/icons-react";

import { SummaryModelPrompt } from "@/components/email/ThreadSummaryCard";
import { Button } from "@/components/ui/button";
import { useSettings, useUpdateSettings } from "@/hooks/use-emails";

export function ListSummariesNotice() {
  const t = useT();
  const { data: settings, refetch } = useSettings();
  const updateSettings = useUpdateSettings();
  const answer = (listSummaries: "on" | "off") =>
    updateSettings.mutate(
      { listSummaries },
      {
        onError: (error) =>
          reportWriteFailure(error, {
            label: t("settings.listSummariesSaveFailed"),
          }),
      },
    );

  if (settings?.listSummaries === "unasked") {
    return (
      <div
        role="status"
        className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/30 bg-muted/40 px-4 py-1.5 text-xs text-muted-foreground"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <IconSparkles aria-hidden className="size-3.5 shrink-0" />
          <span>{t("mail.listSummaries.ask")}</span>
        </span>
        <span className="flex items-center gap-1">
          <Button type="button" size="xs" onClick={() => answer("on")}>
            {t("mail.listSummaries.turnOn")}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => answer("off")}
          >
            {t("mail.listSummaries.notNow")}
          </Button>
        </span>
      </div>
    );
  }
  if (
    settings?.listSummaries === "on" &&
    settings.listSummariesBlocked === "no_ai_model"
  ) {
    return (
      <div
        role="status"
        className="shrink-0 border-b border-border/30 bg-muted/40 px-4 py-2"
      >
        <SummaryModelPrompt
          trackingSource="mail_list_summaries"
          onConnected={() => void refetch()}
        />
      </div>
    );
  }
  return null;
}
