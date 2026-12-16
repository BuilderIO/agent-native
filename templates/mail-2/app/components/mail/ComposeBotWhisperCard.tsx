import { useT } from "@agent-native/core/client/i18n";
import { IconArrowUp, IconLock, IconX } from "@tabler/icons-react";
import type { ComponentProps } from "react";

import { Button } from "../ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";

export function ComposeBotWhisperCard({
  anchor,
  botName,
  prompt,
  running,
  failed,
  reply,
  setPrompt,
  ask,
  insert,
  close,
}: {
  anchor: NonNullable<ComponentProps<typeof PopoverAnchor>["virtualRef"]>;
  botName: string;
  prompt: string;
  running: boolean;
  failed: boolean;
  reply: string | null;
  setPrompt: (prompt: string) => void;
  ask: () => Promise<void>;
  insert: () => void;
  close: () => void;
}) {
  const t = useT();
  return (
    <Popover open modal={false}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        data-compose-bot=""
        align="start"
        side="bottom"
        sideOffset={6}
        collisionPadding={12}
        aria-label={t("mail.botWhisper.askNamed", {
          name: botName,
        })}
        className="w-[var(--radix-popover-trigger-width)] min-w-[min(20rem,calc(100vw-1.5rem))] max-w-[calc(100vw-1.5rem)] p-0 text-sm"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          } else if (
            event.key === "Enter" &&
            !event.nativeEvent.isComposing &&
            event.target instanceof HTMLTextAreaElement
          ) {
            event.preventDefault();
            void ask();
          }
        }}
      >
        <div className="flex items-start gap-2 py-1 pe-1 ps-3">
          <textarea
            autoFocus
            aria-label={t("mail.botWhisper.askNamed", {
              name: botName,
            })}
            placeholder={t("mail.botWhisper.askNamed", {
              name: botName,
            })}
            className="min-w-0 flex-1 resize-none bg-transparent py-1 text-sm leading-5 outline-none placeholder:text-muted-foreground"
            rows={2}
            maxLength={2000}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7"
            disabled={!prompt.trim() || running}
            aria-label={t("mail.botWhisper.submit")}
            onClick={() => void ask()}
          >
            <IconArrowUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 text-muted-foreground"
            aria-label={t("mail.botWhisper.dismiss")}
            onClick={close}
          >
            <IconX aria-hidden="true" />
          </Button>
        </div>
        {running ? (
          <p
            role="status"
            className="animate-pulse border-t border-border/60 px-3 py-2 text-muted-foreground"
          >
            {t("mail.botWhisper.writing", { name: botName })}
          </p>
        ) : null}
        {failed ? (
          <p
            role="alert"
            className="border-t border-border/60 px-3 py-2 text-destructive"
          >
            {t("mail.botWhisper.error")}
          </p>
        ) : null}
        {reply ? (
          <div className="border-t border-border/60 px-3 py-2">
            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words leading-relaxed">
              {reply}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <Button type="button" size="sm" className="h-7" onClick={insert}>
                {t("mail.botWhisper.insertText")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7"
                onClick={close}
              >
                {t("mail.botWhisper.discard")}
              </Button>
            </div>
          </div>
        ) : null}
        <p className="flex items-center gap-1 border-t border-border/60 px-3 py-1.5 text-xs text-muted-foreground">
          <IconLock className="shrink-0" aria-hidden="true" size={12} />
          <span>{t("mail.botWhisper.private")}</span>
        </p>
      </PopoverContent>
    </Popover>
  );
}
