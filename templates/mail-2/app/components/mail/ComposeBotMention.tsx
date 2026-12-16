import {
  matchBots,
  typedBotMention,
} from "@agent-native/toolkit/app/house/bot-mentions";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useId, useState } from "react";

import type { WhisperBot } from "../../../shared/bot-whisper";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { ComposeBotWhisperCard } from "./ComposeBotWhisperCard";
import {
  type ComposeBotEditor,
  useComposeBotWhisper,
} from "./use-compose-bot-whisper";

type Typing = { query: string; from: number; to: number };

export default function ComposeBotMention({
  editor,
  accountEmail,
  replyThreadId,
  subject,
}: {
  editor: ComposeBotEditor;
  accountEmail: string;
  replyThreadId: string | null;
  subject: string;
}) {
  const t = useT();
  const bots = useActionQuery<{ bots: WhisperBot[] }>("list-whisper-bots");
  const [typing, setTyping] = useState<Typing | null>(null);
  const [active, setActive] = useState(0);
  const whisper = useComposeBotWhisper({
    editor,
    accountEmail,
    replyThreadId,
    subject,
  });
  const matches = typing
    ? matchBots(bots.data?.bots ?? [], typing.query).slice(0, 6)
    : [];
  const open = matches.length > 0;
  const listboxId = useId();
  const activeIndex = Math.min(active, matches.length - 1);
  const activeOptionId = open ? `${listboxId}-${activeIndex}` : null;

  useEffect(() => {
    const readMention = () => {
      const { selection } = editor.state;
      const { $from } = selection;
      const query =
        selection.empty && editor.isFocused
          ? typedBotMention(
              $from.parent.textBetween(0, $from.parentOffset, "\n", "\n"),
            )
          : null;
      setTyping(
        query === null
          ? null
          : { query, from: $from.pos - query.length - 1, to: $from.pos },
      );
      setActive(0);
    };
    const closePicker = () => setTyping(null);
    editor.on("transaction", readMention);
    editor.on("focus", readMention);
    editor.on("blur", closePicker);
    readMention();
    return () => {
      editor.off("transaction", readMention);
      editor.off("focus", readMention);
      editor.off("blur", closePicker);
    };
  }, [editor]);

  useEffect(() => {
    if (!activeOptionId || editor.isDestroyed) return;
    const element = editor.view.dom;
    element.setAttribute("aria-autocomplete", "list");
    element.setAttribute("aria-controls", listboxId);
    element.setAttribute("aria-activedescendant", activeOptionId);
    document
      .getElementById(activeOptionId)
      ?.scrollIntoView({ block: "nearest" });
    return () => {
      element.removeAttribute("aria-autocomplete");
      element.removeAttribute("aria-controls");
      element.removeAttribute("aria-activedescendant");
    };
  }, [editor, listboxId, activeOptionId]);

  function choose(bot: WhisperBot | undefined) {
    if (!typing || !bot) return;
    editor.chain().deleteRange({ from: typing.from, to: typing.to }).run();
    whisper.begin(bot, typing.from);
    setTyping(null);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        !(event.target instanceof Node) ||
        !editor.view.dom.contains(event.target)
      )
        return;
      if (event.key === "Escape") setTyping(null);
      else if (event.key === "ArrowDown" || event.key === "ArrowUp")
        setActive(
          (index) =>
            (index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) %
            matches.length,
        );
      else if (event.key === "Enter") choose(matches[activeIndex]);
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  const anchor = {
    current: {
      getBoundingClientRect: () => {
        const caret = editor.view.coordsAtPos(typing?.from ?? 0);
        return new DOMRect(caret.left, caret.top, 0, caret.bottom - caret.top);
      },
    },
  };

  return (
    <>
      <Popover
        modal={false}
        open={open}
        onOpenChange={(next) => {
          if (!next) setTyping(null);
        }}
      >
        <PopoverAnchor virtualRef={anchor} />
        <PopoverContent
          align="start"
          id={listboxId}
          role="listbox"
          aria-label={t("mail.botWhisper.bots")}
          className="max-h-[var(--radix-popover-content-available-height)] w-56 overflow-y-auto p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          {matches.map((bot, index) => (
            <button
              key={bot.handle}
              type="button"
              role="option"
              id={`${listboxId}-${index}`}
              aria-selected={index === activeIndex}
              tabIndex={-1}
              className="flex h-8 w-full items-center gap-2 rounded px-2 text-start text-sm aria-selected:bg-accent"
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(bot)}
            >
              <BotAvatar name={bot.name} />
              <span className="min-w-0 truncate">{bot.name}</span>
              <span className="ms-auto min-w-0 truncate text-xs text-muted-foreground">
                @{bot.handle}
              </span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
      {whisper.asking ? (
        <ComposeBotWhisperCard
          anchor={whisper.anchor}
          botName={whisper.asking.name}
          prompt={whisper.prompt}
          running={whisper.running}
          failed={whisper.failed}
          reply={whisper.reply}
          setPrompt={whisper.setPrompt}
          ask={whisper.ask}
          insert={whisper.insert}
          close={whisper.close}
        />
      ) : null}
    </>
  );
}

function BotAvatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
