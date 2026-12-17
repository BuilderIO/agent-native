import {
  IconMessageCircle,
  IconSearch,
  IconSparkles,
} from "@tabler/icons-react";
import { Fragment, useEffect, useRef } from "react";

import {
  splitSuggestionMatch,
  type MailSearchSuggestion,
} from "./search-suggestions";
function suggestionKind(id: string) {
  if (id === "ask-ai") return "ask-ai";
  return id.startsWith("history-") ? "history" : "operator";
}

interface SearchSuggestionsProps {
  id: string;
  labelledBy: string;
  suggestions: readonly MailSearchSuggestion[];
  selectedIndex: number | null;
  onAccept: (suggestion: MailSearchSuggestion) => void;
  onHighlight?: (index: number | null) => void;
  onPointerInteractionChange?: (active: boolean) => void;
  className?: string;
  query?: string;
}

function MatchedText({ text, query }: { text: string; query: string }) {
  return splitSuggestionMatch(text, query).map((part, index) => (
    <span
      className={part.match ? "mail-search-suggestion-match" : undefined}
      key={index}
    >
      {part.text}
    </span>
  ));
}

export function SearchSuggestions({
  id,
  labelledBy,
  suggestions,
  selectedIndex,
  onAccept,
  onHighlight,
  onPointerInteractionChange,
  className = "",
  query = "",
}: SearchSuggestionsProps) {
  const touchPointer = useRef<{
    id: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const interactionChange = useRef(onPointerInteractionChange);
  interactionChange.current = onPointerInteractionChange;
  const suggestionIds = JSON.stringify(suggestions.map(({ id }) => id));
  useEffect(() => {
    touchPointer.current = null;
    interactionChange.current?.(false);
    return () => {
      touchPointer.current = null;
      interactionChange.current?.(false);
    };
  }, [suggestionIds]);
  if (suggestions.length === 0) return null;

  // Contact rows are matched people; the rows after them complete the query,
  // so a separator marks where the two kinds of suggestion meet.
  const firstContactIndex = suggestions.findIndex((item) => item.contact);
  const firstCompletionIndex = suggestions.findIndex((item) => !item.contact);
  const dividerBeforeIndex =
    firstContactIndex !== -1 && firstCompletionIndex > firstContactIndex
      ? firstCompletionIndex
      : -1;

  return (
    <>
      <span aria-hidden="true" className="mail-search-focus-marker" />
      <div
        id={id}
        aria-labelledby={labelledBy}
        role="listbox"
        className={`mail-search-suggestions ${className}`}
      >
        {suggestions.map((suggestion, index) => (
          <Fragment key={suggestion.id}>
            {index === dividerBeforeIndex ? (
              <div
                aria-hidden="true"
                className="mail-search-suggestion-divider"
              />
            ) : null}
            <div
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={selectedIndex === index}
              className="mail-search-suggestion-row"
              data-suggestion-kind={suggestionKind(suggestion.id)}
              data-suggestion-id={suggestion.id}
              onPointerMove={(event) => {
                const pointer = touchPointer.current;
                if (pointer && pointer.id === event.pointerId) {
                  if (
                    Math.hypot(
                      event.clientX - pointer.x,
                      event.clientY - pointer.y,
                    ) > 8
                  )
                    pointer.moved = true;
                } else {
                  onHighlight?.(index);
                }
              }}
              onPointerLeave={() => onHighlight?.(null)}
              onPointerDown={(event) => {
                if (event.pointerType === "touch") {
                  touchPointer.current = {
                    id: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                    moved: false,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                  onPointerInteractionChange?.(true);
                  event.stopPropagation();
                  return;
                }
                if (event.button !== 0) return;
                onAccept(suggestion);
                event.preventDefault();
                event.stopPropagation();
              }}
              onPointerUp={(event) => {
                const pointer = touchPointer.current;
                touchPointer.current = null;
                onPointerInteractionChange?.(false);
                if (
                  pointer &&
                  pointer.id === event.pointerId &&
                  !pointer.moved &&
                  Math.hypot(
                    event.clientX - pointer.x,
                    event.clientY - pointer.y,
                  ) <= 8
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  onAccept(suggestion);
                }
              }}
              onLostPointerCapture={() => {
                touchPointer.current = null;
                onPointerInteractionChange?.(false);
              }}
              onPointerCancel={() => {
                touchPointer.current = null;
                onPointerInteractionChange?.(false);
              }}
            >
              {suggestionKind(suggestion.id) === "operator" ? null : (
                <span
                  aria-hidden="true"
                  className="mail-search-suggestion-icon"
                >
                  {suggestion.id === "ask-ai" ? (
                    <>
                      <IconMessageCircle className="mail-ask-ai-glyph" />
                      <IconSparkles className="mail-ask-ai-glyph-reference" />
                    </>
                  ) : (
                    <IconSearch />
                  )}
                </span>
              )}
              {suggestion.contact ? (
                <>
                  <span className="mail-search-suggestion-name">
                    <MatchedText
                      text={suggestion.contact.name || suggestion.contact.email}
                      query={query}
                    />
                  </span>
                  <span className="mail-search-suggestion-email">
                    <MatchedText
                      text={suggestion.contact.email}
                      query={query}
                    />
                  </span>
                </>
              ) : suggestionKind(suggestion.id) === "history" ? (
                <span className="mail-search-history-label">
                  <MatchedText text={suggestion.label} query={query} />
                </span>
              ) : (
                <MatchedText text={suggestion.label} query={query} />
              )}
            </div>
          </Fragment>
        ))}
      </div>
    </>
  );
}
