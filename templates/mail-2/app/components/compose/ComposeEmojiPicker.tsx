import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  composeEmojiName,
  searchComposeEmojiInLocale,
  type ComposeEmoji,
} from "./emoji-catalog";

export interface ComposeEmojiPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (emoji: ComposeEmoji) => void;
  /** Seed the search box (for example with a partially typed `:query`). */
  initialQuery?: string;
  className?: string;
  /**
   * The control that opened the picker. Focus returns here when the dialog is
   * cancelled with Escape or the close button, since the picker is opened by
   * external state rather than a Radix `DialogTrigger`.
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * A small modal emoji picker for the composer. It renders our own catalog as a
 * labelled grid ordered by category, with a search box that filters by name,
 * shortcode and keywords in the current locale. Selecting an emoji hands it
 * back to the caller, which decides where to insert it.
 *
 * The grid is a single-select listbox: options are a roving tab stop and the
 * arrow keys, Home/End and Enter/Space move and activate the highlighted
 * option, so the option roles match a real keyboard interaction model.
 */
export function ComposeEmojiPicker({
  open,
  onOpenChange,
  onSelect,
  initialQuery = "",
  className,
  returnFocusRef,
}: ComposeEmojiPickerProps) {
  const t = useT();
  const { locale } = useLocale();
  const listboxId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closingRef = useRef(false);

  useEffect(() => {
    if (open) {
      closingRef.current = false;
      setQuery(initialQuery);
      setActiveIndex(0);
    }
  }, [open, initialQuery]);

  const emojis = useMemo(
    () => searchComposeEmojiInLocale(query, locale),
    [locale, query],
  );

  useEffect(() => {
    optionRefs.current.length = emojis.length;
    setActiveIndex((current) => {
      if (emojis.length === 0) return 0;
      return Math.min(current, emojis.length - 1);
    });
  }, [emojis]);

  useEffect(() => {
    if (!open || emojis.length === 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, emojis.length, open]);

  const emojiLabel = t("org.emoji");
  const searchLabel = t("mail.emoji.search");
  const closeLabel = t("mail.emoji.close");
  const noResultsLabel = t(
    // i18n-key-ignore
    "mail.emoji.noResults",
    { defaultValue: "No matching emoji" },
  );

  const focusOption = (index: number) => {
    setActiveIndex(index);
    optionRefs.current[index]?.focus();
  };

  const commitEmoji = (emoji: ComposeEmoji) => {
    if (!open || closingRef.current) return;
    closingRef.current = true;
    onSelect(emoji);
    onOpenChange(false);
  };

  const selectActive = (event: React.KeyboardEvent) => {
    const emoji = emojis[activeIndex];
    if (!emoji) return;
    event.preventDefault();
    commitEmoji(emoji);
  };

  const handleSearchKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.nativeEvent.isComposing) return;
    const key = event.key;
    const ctrlOnly = event.ctrlKey && !event.metaKey && !event.altKey;
    const lower = key.toLowerCase();
    if (key === "Escape" && query.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      setActiveIndex(0);
      return;
    }
    if (key === "Enter" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      selectActive(event);
      return;
    }
    if (key === "ArrowDown" || (ctrlOnly && (lower === "n" || lower === "j"))) {
      if (emojis.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) => Math.min(emojis.length - 1, current + 1));
      return;
    }
    if (key === "ArrowUp" || (ctrlOnly && (lower === "p" || lower === "k"))) {
      if (emojis.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
    }
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;
    const key = event.key;
    const ctrlOnly = event.ctrlKey && !event.metaKey && !event.altKey;
    const lower = key.toLowerCase();
    if (key === "Enter" || key === " ") {
      selectActive(event);
      return;
    }
    let next: number;
    if (
      key === "ArrowRight" ||
      key === "ArrowDown" ||
      (ctrlOnly && (lower === "n" || lower === "j"))
    ) {
      next = Math.min(emojis.length - 1, activeIndex + 1);
    } else if (
      key === "ArrowLeft" ||
      key === "ArrowUp" ||
      (ctrlOnly && (lower === "p" || lower === "k"))
    ) {
      next = Math.max(0, activeIndex - 1);
    } else if (key === "Home") {
      next = 0;
    } else if (key === "End") {
      next = emojis.length - 1;
    } else {
      return;
    }
    if (next < 0) return;
    event.preventDefault();
    focusOption(next);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        closeLabel={closeLabel}
        onEscapeKeyDown={(event) => {
          if (query.length > 0) {
            event.preventDefault();
            setQuery("");
            setActiveIndex(0);
          }
        }}
        onCloseAutoFocus={(event) => {
          const opener = returnFocusRef?.current;
          if (!opener) return;
          event.preventDefault();
          opener.focus();
        }}
        className={className ?? "h-[fit-content] max-w-md p-0"}
      >
        <DialogTitle className="sr-only">{emojiLabel}</DialogTitle>
        <div className="flex min-h-0 flex-col gap-2 p-3">
          <input
            aria-activedescendant={
              emojis.length > 0 ? `${listboxId}-${activeIndex}` : undefined
            }
            aria-controls={listboxId}
            aria-label={searchLabel}
            className="h-9 w-full rounded-md border border-border bg-transparent ps-3 pe-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={searchLabel}
            type="search"
            value={query}
          />
          {emojis.length > 0 ? (
            <div
              aria-label={emojiLabel}
              className="grid max-h-72 min-h-0 flex-1 grid-cols-8 gap-1 overflow-y-auto pr-1"
              id={listboxId}
              onKeyDown={handleListKeyDown}
              role="listbox"
            >
              {emojis.map((emoji, index) => {
                const active = index === activeIndex;
                return (
                  <button
                    key={emoji.id}
                    ref={(node) => {
                      optionRefs.current[index] = node;
                    }}
                    aria-label={composeEmojiName(emoji, locale)}
                    aria-selected={active}
                    className="flex size-8 items-center justify-center rounded text-lg hover:bg-muted aria-selected:bg-accent aria-selected:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    data-active={active ? "true" : undefined}
                    id={`${listboxId}-${index}`}
                    onClick={() => commitEmoji(emoji)}
                    role="option"
                    tabIndex={active ? 0 : -1}
                    title={`:${emoji.id}:`}
                    type="button"
                  >
                    {emoji.value}
                    <span className="sr-only">{` :${emoji.id}:`}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p
              className="py-4 text-center text-xs text-muted-foreground"
              role="status"
            >
              {noResultsLabel}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
