import { useEffect, useId, useMemo, useRef, useState } from "react";

import { registerKeyHandler } from "../../lib/key-dispatcher";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { rankSnippets, type SnippetLastUsed } from "./snippet-matching";
import type { MailSnippet } from "./SnippetLibrary";
import { useMailSnippets } from "./use-mail-snippets";

const NO_LAST_USED: SnippetLastUsed = {};

export interface InlineSnippetSuggestionsProps {
  /** Text typed after the `;` trigger. */
  query: string;
  lastUsed?: SnippetLastUsed;
  onPick: (snippet: MailSnippet) => void;
}

/**
 * The `;name` suggestion list under the compose body. Arrow keys move the
 * choice, Enter or Tab inserts it, and Escape closes the list. Keys are taken
 * in the capture phase so the body editor never sees the ones the list uses.
 */
export function InlineSnippetSuggestions({
  query,
  lastUsed = NO_LAST_USED,
  onPick,
}: InlineSnippetSuggestionsProps) {
  const snippets = useMailSnippets();
  const listId = useId();
  const matches = useMemo(
    () => rankSnippets(snippets, query, lastUsed),
    [snippets, query, lastUsed],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null);
  const optionRefs = useRef(new Map<string, HTMLDivElement>());
  const open = matches.length > 0 && dismissedQuery !== query;
  const active = Math.min(activeIndex, Math.max(matches.length - 1, 0));
  const activeSnippetId = matches[active]?.id;

  useEffect(() => {
    setActiveIndex(0);
    setDismissedQuery((current) => (current === query ? current : null));
  }, [query]);

  useEffect(() => {
    if (!open || !activeSnippetId) return;
    optionRefs.current
      .get(activeSnippetId)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeSnippetId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (
      event: KeyboardEvent,
      info: { overlayOpen: boolean },
    ) => {
      if (
        info.overlayOpen ||
        event.defaultPrevented ||
        event.isComposing ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const ctrlOnly = event.ctrlKey;
      const lower = event.key.toLowerCase();
      if (
        (!ctrlOnly && (event.key === "ArrowDown" || event.key === "ArrowUp")) ||
        (ctrlOnly &&
          (lower === "n" || lower === "j" || lower === "p" || lower === "k"))
      ) {
        const step =
          event.key === "ArrowDown" ||
          (ctrlOnly && (lower === "n" || lower === "j"))
            ? 1
            : -1;
        setActiveIndex((active + step + matches.length) % matches.length);
      } else if (!ctrlOnly && (event.key === "Enter" || event.key === "Tab")) {
        if (event.repeat) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const snippet = matches[active];
        if (!snippet) return;
        onPick(snippet);
      } else if (!ctrlOnly && event.key === "Escape") {
        setDismissedQuery(query);
      } else {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    return registerKeyHandler(onKeyDown, { editable: true, priority: 10 });
  }, [open, matches, active, query, onPick]);

  const anchor =
    typeof document === "undefined"
      ? null
      : ((document.activeElement instanceof Element
          ? document.activeElement.closest<HTMLElement>(
              '[data-composer-field="body"]',
            )
          : null) ??
        document.querySelector<HTMLElement>('[data-composer-field="body"]'));

  return (
    <Popover open={open}>
      {anchor ? <PopoverAnchor virtualRef={{ current: anchor }} /> : null}
      <PopoverContent
        align="start"
        className="w-[min(24rem,var(--radix-popover-trigger-width))] p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={() => setDismissedQuery(query)}
        side="bottom"
        sideOffset={4}
      >
        <div className="max-h-60 overflow-y-auto" id={listId} role="listbox">
          {matches.map((snippet, index) => (
            <div
              aria-selected={index === active}
              className="flex min-h-9 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[active=true]:bg-accent data-[active=true]:text-accent-foreground"
              data-active={index === active ? "true" : undefined}
              data-inline-snippet-option={snippet.id}
              id={`${listId}-${index}`}
              key={snippet.id}
              ref={(node) => {
                if (node) optionRefs.current.set(snippet.id, node);
                else optionRefs.current.delete(snippet.id);
              }}
              role="option"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => onPick(snippet)}
              onPointerMove={() => setActiveIndex(index)}
            >
              <span className="min-w-0 flex-1 truncate">{snippet.name}</span>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
