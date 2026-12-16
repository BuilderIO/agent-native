import { useEffect, useMemo, useRef, useState } from "react";

import type {
  InboxMessageAttachment,
  InboxThreadMessage,
} from "../../../../shared/thread-detail";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../ui/command";
import { Dialog, DialogContent, DialogTitle } from "../../ui/dialog";
import { messageOpenCandidates } from "./message-open-links";
import {
  activateAttachment,
  openSuggestions,
  type OpenAttachment,
} from "./open-link-chooser";

const DEFAULT_LABELS = {
  title: "Open Link",
  search: "Search",
  empty: "No links or attachments",
  noMatches: "No matching links or attachments",
};

type ChooserLabels = {
  title?: string;
  search?: string;
  empty?: string;
  noMatches?: string;
};

/**
 * Picks a web link or attachment carried by the focused message. The dialog
 * owns the selection flow: Enter activates, Escape closes, and closing returns
 * keyboard focus to the connected control that opened it (or the message's
 * header fallback supplied by the caller).
 */
export function MessageOpenChooser({
  message,
  open,
  onOpenChange,
  canOpenAttachment,
  onAttachment,
  labels,
  getReturnFocus,
}: {
  message: InboxThreadMessage | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canOpenAttachment: boolean;
  onAttachment: (
    messageId: string,
    attachment: InboxMessageAttachment,
    preview: boolean,
  ) => void;
  labels?: ChooserLabels;
  getReturnFocus?: () => HTMLElement | null;
}) {
  const [query, setQuery] = useState("");
  const held = useRef({ mod: false, shift: false });
  useEffect(() => {
    if (!open) {
      setQuery("");
      held.current = { mod: false, shift: false };
    }
  }, [open]);
  const closeChooser = () => {
    setQuery("");
    held.current = { mod: false, shift: false };
    onOpenChange(false);
  };
  const recordHeld = (event: {
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
  }) => {
    held.current = {
      mod: event.metaKey || event.ctrlKey,
      shift: event.shiftKey,
    };
  };
  const handleCommandKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    recordHeld(event);
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && query.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      setQuery("");
      return;
    }
    if (event.ctrlKey && !event.metaKey && !event.altKey) {
      const lower = event.key.toLowerCase();
      if (lower === "n" || lower === "j" || lower === "p" || lower === "k") {
        event.preventDefault();
        event.currentTarget.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: lower === "n" || lower === "j" ? "ArrowDown" : "ArrowUp",
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    }
  };
  const text = { ...DEFAULT_LABELS, ...labels };
  const { suggestions, attachments } = useMemo(() => {
    const attachments = new Map<OpenAttachment, InboxMessageAttachment>();
    const files = canOpenAttachment
      ? (message?.attachments ?? [])
          .filter((file) => !file.inline && file.partId)
          .map((file) => {
            const entry = {
              name: file.name,
              previewable:
                /^(?:application\/pdf|image\/(?:png|jpeg|gif|webp))$/i.test(
                  file.type,
                ),
            };
            attachments.set(entry, file);
            return entry;
          })
      : [];
    const candidates = message
      ? messageOpenCandidates(message)
      : { actions: [], links: [] };
    return {
      attachments,
      suggestions: openSuggestions(candidates.actions, candidates.links, files),
    };
  }, [message, canOpenAttachment]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          held.current = { mod: false, shift: false };
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="p-0"
        aria-describedby={undefined}
        onEscapeKeyDown={(event) => {
          if (query.length > 0) {
            event.preventDefault();
            setQuery("");
          }
        }}
        onCloseAutoFocus={(event) => {
          const target = getReturnFocus?.() ?? null;
          if (target && target.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <DialogTitle className="sr-only">{text.title}</DialogTitle>
        <Command
          loop
          shouldFilter
          onKeyDown={handleCommandKeyDown}
          onKeyUp={recordHeld}
        >
          <CommandInput
            autoFocus
            placeholder={text.search}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>
              {query.trim().length > 0 ? text.noMatches : text.empty}
            </CommandEmpty>
            {suggestions.map((suggestion, index) => (
              <CommandItem
                key={`${suggestion.kind}-${index}`}
                value={`${suggestion.title} ${"description" in suggestion ? (suggestion.description ?? "") : ""} ${suggestion.kind === "attachment" ? suggestion.attachment.name : suggestion.url} #${index}`}
                onPointerDown={recordHeld}
                onSelect={() => {
                  const { mod, shift } = held.current;
                  held.current = { mod: false, shift: false };
                  if (suggestion.kind === "attachment") {
                    const attachment = attachments.get(suggestion.attachment);
                    if (attachment && message)
                      activateAttachment(
                        suggestion.attachment,
                        { modKey: mod, shiftKey: shift },
                        {
                          preview: () =>
                            onAttachment(message.id, attachment, true),
                          download: () =>
                            onAttachment(message.id, attachment, false),
                        },
                      );
                    closeChooser();
                    return;
                  }
                  window.open(suggestion.url, "_blank", "noopener,noreferrer");
                  // A modified activation opens in the background and keeps the chooser open.
                  if (!mod) closeChooser();
                }}
              >
                <span>{suggestion.title}</span>
                {"description" in suggestion && suggestion.description ? (
                  <span className="ml-auto truncate text-muted-foreground">
                    {suggestion.description}
                  </span>
                ) : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
