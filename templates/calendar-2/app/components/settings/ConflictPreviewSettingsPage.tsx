import { useT } from "@agent-native/core/client/i18n";

import { Button, Switch } from "@/components/house/forms";
import { useActionMutation } from "@/lib/calendar-action-hooks";
import { useConflictPreviewFlag } from "@/lib/calendar-conflict-preview-flag";

export function ConflictPreviewSettingsPage() {
  const t = useT();
  const flag = useConflictPreviewFlag();
  const setEnabled = useActionMutation<
    { enabled: boolean },
    { enabled: boolean }
  >("set-conflict-preview-mod", {
    errorNotification: "caller",
    onSuccess: () => flag.refetch().then(() => undefined),
  });

  return (
    <div
      className="calendar-settings-page"
      data-settings-page="conflict-preview"
    >
      <section
        aria-label={t("calendarConflictPreview.title")}
        className="calendar-settings-section"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <label
              className="text-sm font-medium"
              htmlFor="calendar-conflict-preview-enabled"
            >
              {t("calendarConflictPreview.title")}
            </label>
            <p className="text-xs text-muted-foreground">
              {t("calendarConflictPreview.settingsDescription")}
            </p>
          </div>
          <Switch
            id="calendar-conflict-preview-enabled"
            data-testid="calendar-conflict-preview-toggle"
            checked={
              setEnabled.isPending ? setEnabled.variables.enabled : flag.enabled
            }
            disabled={flag.pending || flag.failed || setEnabled.isPending}
            onCheckedChange={(enabled) => setEnabled.mutate({ enabled })}
            size="sm"
          />
        </div>
        {flag.failed ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-destructive" role="alert">
              {t("calendarConflictPreview.loadSettingFailed")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void flag.refetch()}
            >
              {t("calendarStudio.retry")}
            </Button>
          </div>
        ) : null}
        {setEnabled.isError ? (
          <p className="text-xs text-destructive" role="alert">
            {t("calendarConflictPreview.saveSettingFailed")}
          </p>
        ) : null}
      </section>
    </div>
  );
}
