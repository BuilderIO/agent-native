import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowUp,
  IconAt,
  IconCornerUpLeft,
  IconLock,
  IconX,
} from "@tabler/icons-react";
import { useState } from "react";

import {
  parseBotWhisper,
  type BotWhisper,
  type WhisperBot,
} from "../../../shared/bot-whisper";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { runBotWhisper } from "./run-bot-whisper";

type WhisperList = { whispers: BotWhisper[] };

export default function MailBotWhisper({
  accountEmail,
  threadId,
  onInsert,
}: {
  accountEmail: string;
  threadId: string;
  onInsert: ((reply: string) => void) | undefined;
}) {
  const t = useT();
  const thread = { accountEmail, threadId };
  const list = useActionQuery<WhisperList>("list-bot-whispers", thread, {
    method: "POST",
  });
  const bots = useActionQuery<{ bots: WhisperBot[] }>("list-whisper-bots");
  const [text, setText] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const [newWhisper, setNewWhisper] = useState<BotWhisper | null>(null);
  const parsed = text === null ? null : parseBotWhisper(text);
  const choices = bots.data?.bots ?? [];
  const prefix = /^@([\w-]*)$/i.exec(text?.trim() ?? "")?.[1]?.toLowerCase();
  const suggestions =
    prefix === undefined
      ? []
      : choices.filter(({ handle }) => handle.startsWith(prefix)).slice(0, 6);
  const canSubmit =
    parsed && choices.some(({ handle }) => handle === parsed.handle);
  const whispers = list.data?.whispers ?? [];
  const visibleWhispers =
    newWhisper && !whispers.some(({ id }) => id === newWhisper.id)
      ? [...whispers, newWhisper]
      : whispers;

  async function run(id: string) {
    setRunning(id);
    try {
      await runBotWhisper(id);
    } catch {
      setError(true);
    } finally {
      const result = await list.refetch();
      if (
        !result.data?.whispers.some(
          (whisper) => whisper.id === id && whisper.reply !== null,
        )
      )
        setError(true);
      setRunning(null);
    }
  }

  async function submit() {
    if (!canSubmit || text === null || creating || running) return;
    setError(false);
    setCreating(true);
    try {
      const whisper = await callAction<BotWhisper>("create-bot-whisper", {
        ...thread,
        text,
      });
      setNewWhisper(whisper);
      setText(null);
      void run(whisper.id);
    } catch {
      setError(true);
    } finally {
      setCreating(false);
    }
  }

  async function dismiss(id: string) {
    setError(false);
    setDismissed((current) => [...current, id]);
    try {
      await callAction("dismiss-bot-whisper", { ...thread, id });
      setNewWhisper((saved) => (saved?.id === id ? null : saved));
      await list.refetch();
    } catch {
      setDismissed((current) => current.filter((item) => item !== id));
      setError(true);
    }
  }

  return (
    <section
      aria-label={t("mail.botWhisper.title")}
      className="space-y-2 py-2 text-xs"
    >
      {visibleWhispers
        .filter(({ id }) => !dismissed.includes(id))
        .map(({ id, bot, prompt, reply }) => (
          <article
            key={id}
            className="space-y-2 rounded-md border border-border/60 bg-muted/25 px-3 py-2.5"
          >
            <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium text-foreground">
                @{bot.name}{" "}
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {t("mail.botWhisper.bot")}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2 py-0.5 text-[11px] text-muted-foreground">
                <IconLock aria-hidden="true" size={12} />
                {t("mail.botWhisper.private")}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="ms-auto size-7 text-muted-foreground"
                aria-label={t("mail.botWhisper.dismiss")}
                onClick={() => void dismiss(id)}
              >
                <IconX aria-hidden="true" />
              </Button>
            </header>
            <p className="whitespace-pre-wrap break-words text-muted-foreground">
              {prompt}
            </p>
            {reply !== null ? (
              <>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  {reply}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1.5 px-2 text-xs"
                  disabled={!onInsert}
                  onClick={() => onInsert?.(reply)}
                >
                  <IconCornerUpLeft aria-hidden="true" size={14} />
                  {t("mail.botWhisper.insert")}
                </Button>
              </>
            ) : running === id ? (
              <p role="status" className="text-muted-foreground">
                {t("mail.botWhisper.thinking")}
              </p>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={running !== null}
                onClick={() => {
                  setError(false);
                  void run(id);
                }}
              >
                {t("mail.botWhisper.retry")}
              </Button>
            )}
          </article>
        ))}
      {text === null ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
          onClick={() => setText("@")}
        >
          <IconAt aria-hidden="true" size={14} />
          {t("mail.botWhisper.ask")}
        </Button>
      ) : (
        <form
          className="space-y-1"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex items-center gap-1 rounded-md border border-border/60 px-1">
            <Input
              autoFocus
              aria-label={t("mail.botWhisper.ask")}
              className="h-8 min-w-0 border-0 bg-transparent px-2 text-sm shadow-none"
              maxLength={4000}
              placeholder={t("mail.botWhisper.placeholder")}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.stopPropagation();
                setText(null);
              }}
            />
            <Button
              type="submit"
              size="icon"
              variant="ghost"
              className="size-7"
              disabled={!canSubmit || creating || running !== null}
              aria-label={t("mail.botWhisper.submit")}
            >
              <IconArrowUp aria-hidden="true" />
            </Button>
          </div>
          {suggestions.length > 0 ? (
            <ul className="w-fit min-w-36 rounded-md border border-border/60 bg-popover py-1">
              {suggestions.map((bot) => (
                <li key={bot.handle}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-full justify-start gap-2 text-xs"
                    onClick={(event) => {
                      event.currentTarget
                        .closest("form")
                        ?.querySelector("input")
                        ?.focus();
                      setText(`@${bot.handle} `);
                    }}
                  >
                    {bot.name}{" "}
                    <span className="text-muted-foreground">@{bot.handle}</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </form>
      )}
      {error || list.isError || bots.isError ? (
        <p role="alert" className="text-destructive">
          {t("mail.botWhisper.error")}
        </p>
      ) : null}
    </section>
  );
}
