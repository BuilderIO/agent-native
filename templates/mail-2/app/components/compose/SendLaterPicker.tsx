import { IconClock } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";

export interface SendLaterSuggestion {
  id: string;
  label: string;
  date: string;
  scheduledAt: Date;
}

export interface SendLaterPickerLabels {
  title: string;
  queryHint: string;
  noSuggestions: string;
}

export interface SendLaterPickerProps {
  open: boolean;
  query: string;
  suggestions: readonly SendLaterSuggestion[];
  labels: SendLaterPickerLabels;
  onOpenChange: (open: boolean) => void;
  onQueryChange: (query: string) => void;
  onSelect: (suggestion: SendLaterSuggestion) => void;
}

export function SendLaterPicker({
  open,
  query,
  suggestions,
  labels,
  onOpenChange,
  onQueryChange,
  onSelect,
}: SendLaterPickerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

  useEffect(() => {
    setActiveIndex(0);
  }, [open, query, suggestions]);

  useEffect(() => {
    if (!open || !suggestions.length) return;
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex, suggestions.length]);

  function selectSuggestion(index: number) {
    if (selectedRef.current) return;
    const suggestion = suggestions[index];
    if (!suggestion) return;
    selectedRef.current = true;
    onSelect(suggestion);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="mail-compose-options-dialog mail-compose-options-dialog--send-later"
        hideClose
        motion="instant"
        onCloseAutoFocus={(event) => {
          const target = previousFocusRef.current;
          previousFocusRef.current = null;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
        onEscapeKeyDown={(event) => {
          if (query.length > 0) {
            event.preventDefault();
            onQueryChange("");
          }
        }}
        overlayClassName="mail-compose-options-overlay"
      >
        <div className="mail-compose-options-heading">
          <IconClock aria-hidden="true" className="size-4" />
          <DialogTitle className="mail-compose-options-title">
            {labels.title}
          </DialogTitle>
        </div>
        <div className="mail-compose-options-divider" />
        <div className="mail-compose-options-query">
          <Input
            aria-activedescendant={
              suggestions[activeIndex]
                ? `mail2-send-later-option-${activeIndex}`
                : undefined
            }
            aria-controls="mail2-send-later-options"
            aria-label={labels.title}
            autoFocus
            className="mail-compose-options-input"
            onChange={(event) => onQueryChange(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;

              const ctrlOnly =
                event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !event.shiftKey;
              const noModifiers =
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !event.shiftKey;
              const keyLower = event.key.toLowerCase();

              if (event.key === "Escape" && noModifiers && query.length > 0) {
                event.preventDefault();
                event.stopPropagation();
                onQueryChange("");
                return;
              }
              if (!suggestions.length) return;

              const isDown =
                event.key === "ArrowDown" ||
                (ctrlOnly && (keyLower === "n" || keyLower === "j"));
              const isUp =
                event.key === "ArrowUp" ||
                (ctrlOnly && (keyLower === "p" || keyLower === "k"));

              if (isDown) {
                event.preventDefault();
                setActiveIndex((index) =>
                  Math.min(index + 1, suggestions.length - 1),
                );
              } else if (isUp) {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (event.repeat) return;
                selectSuggestion(activeIndex);
              }
            }}
            placeholder={labels.queryHint}
            value={query}
          />
        </div>
        {suggestions.length ? (
          <ul
            id="mail2-send-later-options"
            className="mail-compose-options-list"
          >
            {suggestions.map((suggestion, index) => (
              <li key={`${suggestion.id}-${index}`}>
                <Button
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  id={`mail2-send-later-option-${index}`}
                  aria-pressed={index === activeIndex}
                  className="mail-compose-options-item"
                  data-highlighted={index === activeIndex ? "true" : undefined}
                  onClick={() => selectSuggestion(index)}
                  onFocus={() => setActiveIndex(index)}
                  type="button"
                  variant="ghost"
                >
                  <span>{suggestion.label}</span>
                  <span className="mail-compose-options-date">
                    {suggestion.date}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mail-compose-options-empty">{labels.noSuggestions}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
