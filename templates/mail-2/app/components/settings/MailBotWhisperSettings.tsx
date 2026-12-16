import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { IconPlus, IconX } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";

import {
  DEFAULT_WHISPER_BOTS,
  whisperBotSchema,
  type WhisperBot,
} from "../../../shared/bot-whisper";
import { MAIL_BOT_WHISPER } from "../../../shared/feature-flags";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";

export function MailBotWhisperSettings() {
  const t = useT();
  const flag = useFeatureFlagState(MAIL_BOT_WHISPER.key);
  const client = useQueryClient();
  const modsOn = useModsOn();
  const [pending, setPending] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const labelId = useId();
  const enabled = optimistic ?? flag.enabled;
  const bots = useActionQuery<{ bots: WhisperBot[] }>(
    "list-whisper-bots",
    undefined,
    { enabled: flag.enabled },
  );
  const candidate = whisperBotSchema.safeParse({
    name,
    handle: handle.replace(/^@/, ""),
  });

  async function toggle(next: boolean) {
    setError(false);
    setPending(true);
    setOptimistic(next);
    try {
      await callAction("set-bot-whisper-mod", { enabled: next });
      await client.invalidateQueries(
        { queryKey: ["action", "get-feature-flags"] },
        { throwOnError: true },
      );
    } catch {
      setError(true);
    } finally {
      setPending(false);
      setOptimistic(null);
    }
  }

  async function updateBot(
    input:
      | { operation: "save"; bot: WhisperBot }
      | { operation: "remove"; handle: string },
  ) {
    setError(false);
    setPending(true);
    try {
      await callAction("manage-whisper-bot", input);
      await bots.refetch({ throwOnError: true });
      if (input.operation === "save") {
        setName("");
        setHandle("");
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2">
        <label id={labelId} className="text-sm font-medium">
          {t("mail.botWhisper.title")}
        </label>
        <Switch
          aria-labelledby={labelId}
          checked={enabled}
          disabled={!modsOn || flag.status !== "ready" || pending}
          onCheckedChange={(value) => void toggle(value)}
        />
      </div>
      {enabled ? (
        <>
          <ul className="divide-y divide-border/50">
            {(bots.data?.bots ?? DEFAULT_WHISPER_BOTS).map((bot) => (
              <li
                key={bot.handle}
                className="flex min-h-8 items-center gap-2 text-xs"
              >
                <span>{bot.name}</span>
                <span className="text-muted-foreground">@{bot.handle}</span>
                {DEFAULT_WHISPER_BOTS.some(
                  ({ handle }) => handle === bot.handle,
                ) ? null : (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="ms-auto size-7"
                    aria-label={`${t("mail.botWhisper.removeBot")} @${bot.handle}`}
                    disabled={pending}
                    onClick={() =>
                      void updateBot({
                        operation: "remove",
                        handle: bot.handle,
                      })
                    }
                  >
                    <IconX aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (candidate.success && !pending)
                void updateBot({ operation: "save", bot: candidate.data });
            }}
          >
            <Input
              aria-label={t("mail.botWhisper.botName")}
              placeholder={t("mail.botWhisper.botName")}
              className="h-8 min-w-20 flex-1"
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              aria-label={t("mail.botWhisper.handle")}
              placeholder={t("mail.botWhisper.handle")}
              className="h-8 min-w-20 flex-1"
              maxLength={33}
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
            />
            <Button
              type="submit"
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={t("mail.botWhisper.addBot")}
              disabled={!candidate.success || pending}
            >
              <IconPlus aria-hidden="true" />
            </Button>
          </form>
        </>
      ) : null}
      {error || bots.isError || flag.status === "unavailable" ? (
        <p className="text-xs text-destructive" role="alert">
          {t("mail.botWhisper.error")}
        </p>
      ) : null}
    </div>
  );
}
