import { useHousePart } from "@agent-native/toolkit/app/house";
import { useState, type KeyboardEvent, type Ref } from "react";

import { INBOX_SEARCH_QUERY_MAX_LENGTH } from "../../../shared/inbox-threads";
import { Textarea } from "../ui/textarea";
import { clampSearchQuery } from "./clamp-search-query";
import { getSearchFieldKeyAction } from "./search-keyboard";
import type { MailSearchSuggestion } from "./search-suggestions";

import "./search-field.css";

const searchOperatorPrefix =
  /^\s*-?(?:is|in|label|l|has|category|from|to|cc|bcc|replyto|subject|filename|list|before|after|older_than|newer_than|older|newer|deliveredto|rfc822msgid|size|larger|smaller):(?:"[^"”]*(?:"|”)?|'[^'’]*(?:'|’)?|\S+)/i;

function limitSearchQuery(value: string) {
  return clampSearchQuery(value, INBOX_SEARCH_QUERY_MAX_LENGTH);
}

export function splitSearchQuery(value: string) {
  const segments: { text: string; isOperator: boolean }[] = [];
  let offset = 0;

  while (offset < value.length) {
    const start = offset;
    if (/\s/u.test(value[offset] ?? "")) {
      while (offset < value.length && /\s/u.test(value[offset] ?? "")) {
        offset += 1;
      }
      segments.push({ text: value.slice(start, offset), isOperator: false });
      continue;
    }

    let quoteClose: string | null = null;
    while (offset < value.length) {
      const character = value[offset] ?? "";
      if (quoteClose) {
        const closesQuote =
          (character === quoteClose ||
            (quoteClose === '"' && character === "”") ||
            (quoteClose === "'" && character === "’")) &&
          (quoteClose !== "'" ||
            offset + 1 === value.length ||
            /\s/u.test(value[offset + 1] ?? ""));
        if (closesQuote) quoteClose = null;
        offset += 1;
        continue;
      }

      if (character === '"') quoteClose = '"';
      else if (character === "“") quoteClose = "”";
      else if (
        character === "'" &&
        (offset === start || value[offset - 1] === ":")
      ) {
        quoteClose = "'";
      } else if (
        character === "‘" &&
        (offset === start || value[offset - 1] === ":")
      ) {
        quoteClose = "’";
      } else if (/\s/u.test(character)) {
        break;
      }

      offset += 1;
    }

    const text = value.slice(start, offset);
    segments.push({
      text,
      isOperator: searchOperatorPrefix.exec(text)?.[0] === text,
    });
  }

  const mergedSegments: typeof segments = [];
  for (const segment of segments) {
    const previous = mergedSegments[mergedSegments.length - 1];
    if (!segment.isOperator && previous && !previous.isOperator) {
      previous.text += segment.text;
    } else {
      mergedSegments.push(segment);
    }
  }

  if (mergedSegments[mergedSegments.length - 1]?.isOperator) {
    mergedSegments.push({ text: "", isOperator: false });
  }

  return mergedSegments;
}

interface SearchFieldProps {
  id: string;
  labelId: string;
  label: string;
  value: string;
  displayValue?: string;
  placeholder?: string;
  suggestionsId: string;
  suggestions: readonly MailSearchSuggestion[];
  suggestionsOpen: boolean;
  selectedSuggestionIndex: number | null;
  tokenUnderlay?: boolean;
  showLabel?: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
  onChange: (value: string) => void;
  onEscape: () => void;
  onSubmit: () => void;
  onMoveToFirstResult?: () => void;
  onOpenAssistant?: () => void;
  onAcceptSuggestion: (suggestion: MailSearchSuggestion) => void;
  onSelectedSuggestionChange: (index: number | null) => void;
  onBlur?: () => void;
}

export function SearchField({
  id,
  labelId,
  label,
  value,
  displayValue = value,
  placeholder,
  suggestionsId,
  suggestions,
  suggestionsOpen,
  selectedSuggestionIndex,
  tokenUnderlay = false,
  showLabel = false,
  inputRef,
  onChange,
  onEscape,
  onSubmit,
  onMoveToFirstResult,
  onOpenAssistant,
  onAcceptSuggestion,
  onSelectedSuggestionChange,
  onBlur,
}: SearchFieldProps) {
  const inputPart = useHousePart("control.input");
  const [committedTokenSelected, setCommittedTokenSelected] = useState(false);
  const visibleSuggestions = suggestionsOpen ? suggestions : [];
  const selectedSuggestion =
    selectedSuggestionIndex === null
      ? null
      : visibleSuggestions[selectedSuggestionIndex];
  const committedSegments = !tokenUnderlay
    ? splitSearchQuery(displayValue)
    : [];
  const committedTokenUnderlay =
    !tokenUnderlay && committedSegments.some((segment) => segment.isOperator);
  const showTokenUnderlay = tokenUnderlay || committedTokenUnderlay;
  const showEmptyLabel = showLabel && displayValue.length === 0;
  const updateQuerySelection = (input: HTMLTextAreaElement) => {
    if (
      !committedTokenUnderlay ||
      input.selectionStart === input.selectionEnd
    ) {
      setCommittedTokenSelected(false);
      return;
    }
    let offset = 0;
    let overlapsOperator = false;
    for (const segment of committedSegments) {
      const end = offset + segment.text.length;
      if (
        segment.isOperator &&
        input.selectionStart < end &&
        input.selectionEnd > offset
      ) {
        overlapsOperator = true;
        break;
      }
      offset = end;
    }
    setCommittedTokenSelected(overlapsOperator);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
      return;
    const caretAtEnd =
      event.currentTarget.selectionStart === event.currentTarget.selectionEnd &&
      event.currentTarget.selectionEnd === event.currentTarget.value.length;
    const action = getSearchFieldKeyAction(
      event.key,
      selectedSuggestionIndex,
      visibleSuggestions.length,
      {
        caretAtEnd,
        shiftKey: event.shiftKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        platform: navigator.platform,
        assistantAvailable: Boolean(onOpenAssistant),
      },
    );
    if (!action) return;

    if (action.type === "escape") {
      event.preventDefault();
      event.stopPropagation();
      if (visibleSuggestions.length > 0 && onBlur) {
        onSelectedSuggestionChange(null);
        onBlur();
      } else {
        onEscape();
      }
    } else if (action.type === "highlight") {
      event.preventDefault();
      event.stopPropagation();
      onSelectedSuggestionChange(action.index);
    } else if (action.type === "consume") {
      event.preventDefault();
      event.stopPropagation();
    } else if (action.type === "focus-results") {
      event.preventDefault();
      event.stopPropagation();
      onMoveToFirstResult?.();
    } else if (action.type === "accept") {
      event.preventDefault();
      const suggestion = visibleSuggestions[action.index];
      if (suggestion) onAcceptSuggestion(suggestion);
      else onSubmit();
    } else if (action.type === "submit-suggestion") {
      event.preventDefault();
      const suggestion = visibleSuggestions[action.index];
      if (suggestion) {
        onAcceptSuggestion(suggestion);
        onMoveToFirstResult?.();
      } else {
        onSubmit();
        onMoveToFirstResult?.();
      }
    } else if (action.type === "open-assistant") {
      event.preventDefault();
      onOpenAssistant?.();
    } else if (action.type === "submit") {
      event.preventDefault();
      const selectionEnd = event.currentTarget.value.length;
      event.currentTarget.setSelectionRange(selectionEnd, selectionEnd);
      setCommittedTokenSelected(false);
      onSubmit();
      onMoveToFirstResult?.();
    } else {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <>
      <label
        id={labelId}
        htmlFor={id}
        className={showEmptyLabel ? "mail-search-empty-label" : "sr-only"}
      >
        {label}
      </label>
      <div
        className={`mail-search-token${tokenUnderlay ? " mail-search-token--focused" : committedTokenUnderlay ? ` mail-search-token--committed${committedTokenSelected ? " mail-search-token--committed-selected" : ""}` : ""}`}
      >
        {showTokenUnderlay ? (
          committedTokenUnderlay ? (
            committedSegments.map((segment, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={
                  segment.isOperator
                    ? "mail-search-token-value mail-search-token-value--committed"
                    : "mail-search-token-remainder mail-search-token-remainder--committed"
                }
              >
                {segment.text}
              </span>
            ))
          ) : (
            <span aria-hidden="true" className="mail-search-token-value">
              {displayValue}
            </span>
          )
        ) : null}
        <Textarea
          ref={inputRef}
          {...inputPart}
          id={id}
          rows={1}
          wrap="off"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="search"
          aria-labelledby={labelId}
          aria-autocomplete={visibleSuggestions.length > 0 ? "list" : undefined}
          aria-controls={
            visibleSuggestions.length > 0 ? suggestionsId : undefined
          }
          aria-expanded={visibleSuggestions.length > 0}
          aria-activedescendant={
            selectedSuggestion
              ? `${suggestionsId}-option-${selectedSuggestionIndex}`
              : undefined
          }
          value={displayValue}
          placeholder={showEmptyLabel ? undefined : placeholder}
          maxLength={INBOX_SEARCH_QUERY_MAX_LENGTH}
          onChange={(event) => {
            setCommittedTokenSelected(false);
            onChange(
              limitSearchQuery(
                event.target.value
                  .replace(/[\n\r]+/g, " ")
                  .replace(/[\u2018\u2019\u201A]/g, "'")
                  .replace(/[\u201C\u201D\u201E]/g, '"'),
              ),
            );
          }}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text/plain");
            if (!text) return;
            const input = event.currentTarget;
            const before = input.value.slice(0, input.selectionStart);
            if (/subject:\s*"?$/i.test(before)) return;
            event.preventDefault();
            onChange(
              limitSearchQuery(
                (before + text + input.value.slice(input.selectionEnd))
                  .replace(/[\u2018\u2019\u201A]/g, "'")
                  .replace(/[\u201C\u201D\u201E]/g, '"'),
              ),
            );
          }}
          onKeyDown={handleKeyDown}
          onSelect={(event) => updateQuerySelection(event.currentTarget)}
          onMouseUp={(event) => updateQuerySelection(event.currentTarget)}
          onKeyUp={(event) => updateQuerySelection(event.currentTarget)}
          onBlur={() => {
            setCommittedTokenSelected(false);
            onBlur?.();
          }}
          className={`mail-search-query-input min-h-0 min-w-0 resize-none rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 ${
            showTokenUnderlay
              ? `mail-search-token-input${committedTokenUnderlay ? " mail-search-token-input--committed" : ""}`
              : showEmptyLabel
                ? "mail-search-empty-input"
                : "h-full min-w-0 flex-1"
          }`}
        />
      </div>
    </>
  );
}
