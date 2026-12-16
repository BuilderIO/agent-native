import { useEffect, useMemo, useRef } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { rankSnippets, type SnippetLastUsed } from "./snippet-matching";
import type { MailSnippet } from "./SnippetLibrary";

export interface ComposeSnippetPickerLabels {
  title: string;
  search: string;
  empty: string;
  noMatches: string;
  close: string;
}

export interface ComposeSnippetPickerProps {
  open: boolean;
  snippets: readonly MailSnippet[];
  query: string;
  lastUsed?: SnippetLastUsed;
  labels: ComposeSnippetPickerLabels;
  onQueryChange: (query: string) => void;
  onOpenChange: (open: boolean) => void;
  onSelect: (snippet: MailSnippet) => void;
  className?: string;
}

export function ComposeSnippetPicker({
  open,
  snippets,
  query,
  lastUsed,
  labels,
  onQueryChange,
  onOpenChange,
  onSelect,
  className,
}: ComposeSnippetPickerProps) {
  const selectedRef = useRef(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  if (open && !wasOpenRef.current && typeof document !== "undefined") {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      selectedRef.current = false;
    } else if (!open && wasOpenRef.current) {
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target?.isConnected) {
        target.focus();
      }
    }
    wasOpenRef.current = open;
  }, [open]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredSnippets = useMemo(
    () => rankSnippets(snippets, normalizedQuery, lastUsed ?? {}),
    [normalizedQuery, snippets, lastUsed],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className={className ?? "max-w-lg overflow-hidden p-0"}
        closeLabel={labels.close}
        onCloseAutoFocus={(event) => {
          const target = previousFocusRef.current;
          previousFocusRef.current = null;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
        onEscapeKeyDown={(event) => {
          if (event.isComposing) {
            event.preventDefault();
            return;
          }
          if (query.length > 0) {
            event.preventDefault();
            onQueryChange("");
          }
        }}
      >
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <Command loop shouldFilter={false}>
          <CommandInput
            autoFocus
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onValueChange={onQueryChange}
          />
          <CommandList>
            {filteredSnippets.length === 0 ? (
              <CommandEmpty>
                {normalizedQuery ? labels.noMatches : labels.empty}
              </CommandEmpty>
            ) : (
              <CommandGroup>
                {filteredSnippets.map((snippet) => (
                  <CommandItem
                    key={snippet.id}
                    value={snippet.id}
                    onSelect={() => {
                      if (selectedRef.current) return;
                      selectedRef.current = true;
                      onSelect(snippet);
                      onOpenChange(false);
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {snippet.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {snippet.body}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
