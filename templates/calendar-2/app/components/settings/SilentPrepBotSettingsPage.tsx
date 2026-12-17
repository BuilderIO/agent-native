import { useT } from "@agent-native/core/client/i18n";
import {
  SILENT_PREP_BUILT_IN_BOTS,
  type SilentPrepBot,
} from "@shared/silent-prep-bot";
import { useState, type FormEvent } from "react";

import { Button, Switch, Input } from "@/components/house/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionMutation, useActionQuery } from "@/lib/calendar-action-hooks";
import {
  SILENT_PREP_BOT_RESOURCE,
  type SilentPrepRoster,
  useSilentPrepFlag,
} from "@/lib/calendar-silent-prep";

export function SilentPrepBotSettingsPage() {
  const t = useT();
  const flag = useSilentPrepFlag();
  const roster = useActionQuery<SilentPrepRoster>(
    "get-silent-prep-bots",
    {},
    {
      enabled: flag.enabled,
      foregroundRefetch: true,
      resources: [SILENT_PREP_BOT_RESOURCE],
    },
  );
  const setEnabled = useActionMutation<
    { enabled: boolean },
    { enabled: boolean }
  >("set-silent-prep-bot-mod", {
    errorNotification: "caller",
    onSuccess: () => flag.refetch().then(() => undefined),
  });
  const addBot = useActionMutation<SilentPrepRoster, SilentPrepBot>(
    "add-silent-prep-bot",
    {
      errorNotification: "caller",
      resources: [SILENT_PREP_BOT_RESOURCE],
    },
  );
  const [newBot, setNewBot] = useState<SilentPrepBot | null>(null);
  const bots = flag.enabled ? roster.data?.bots : SILENT_PREP_BUILT_IN_BOTS;

  function submitBot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newBot) return;
    addBot.mutate(
      { name: newBot.name.trim(), handle: newBot.handle.trim() },
      { onSuccess: () => setNewBot(null) },
    );
  }

  return (
    <div
      className="calendar-settings-page"
      data-settings-page="silent-prep-bot"
    >
      <section
        aria-label={t("calendarStudio.settings.labs.silentPrepBot")}
        className="calendar-settings-section"
      >
        <div className="flex items-center justify-between gap-3">
          <label
            className="text-sm font-medium"
            htmlFor="calendar-silent-prep-bot-enabled"
            title={t("calendarStudio.settings.labs.silentPrepBotDescription")}
          >
            {t("calendarStudio.settings.labs.silentPrepBot")}
          </label>
          <Switch
            id="calendar-silent-prep-bot-enabled"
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
              {t("calendarSilentPrep.loadSettingFailed")}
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
            {t("calendarSilentPrep.saveSettingFailed")}
          </p>
        ) : null}
      </section>
      <section
        aria-labelledby="calendar-silent-prep-bots-title"
        className="calendar-settings-section"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            className="calendar-settings-heading"
            id="calendar-silent-prep-bots-title"
          >
            {t("calendarSilentPrep.bots")}
          </h2>
          {flag.enabled && !newBot ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!roster.data || roster.isError}
              onClick={() => {
                addBot.reset();
                setNewBot({ name: "", handle: "" });
              }}
            >
              {t("calendarSilentPrep.addBot")}
            </Button>
          ) : null}
        </div>
        {flag.enabled && roster.isError ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-destructive" role="alert">
              {t("calendarSilentPrep.loadBotsFailed")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => void roster.refetch()}
            >
              {t("calendarStudio.retry")}
            </Button>
          </div>
        ) : flag.enabled && roster.isPending ? (
          <Skeleton className="h-14 w-full" />
        ) : (
          <ul className="divide-y divide-border">
            {bots?.map((bot) => (
              <li
                className="flex items-baseline gap-2 py-2 text-sm"
                key={bot.handle}
              >
                <span className="font-medium">{bot.name}</span>
                <span className="text-xs text-muted-foreground">
                  {bot.handle}
                </span>
              </li>
            ))}
          </ul>
        )}
        {flag.enabled && newBot ? (
          <form className="grid gap-3" onSubmit={submitBot}>
            <label className="grid gap-1 text-xs">
              {t("calendarSilentPrep.botName")}
              <Input
                value={newBot.name}
                onChange={(event) =>
                  setNewBot({ ...newBot, name: event.target.value })
                }
                maxLength={60}
                required
              />
            </label>
            <label className="grid gap-1 text-xs">
              {t("calendarSilentPrep.botHandle")}
              <Input
                value={newBot.handle}
                onChange={(event) =>
                  setNewBot({ ...newBot, handle: event.target.value })
                }
                maxLength={33}
                pattern="@?[A-Za-z0-9][A-Za-z0-9_\-]{0,31}"
                required
              />
            </label>
            {addBot.isError ? (
              <p className="text-xs text-destructive" role="alert">
                {t("calendarSilentPrep.addBotFailed")}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={addBot.isPending}
                onClick={() => setNewBot(null)}
              >
                {t("calendarStudio.cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  addBot.isPending ||
                  !newBot.name.trim() ||
                  !newBot.handle.trim()
                }
              >
                {t("calendarSilentPrep.addBot")}
              </Button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
