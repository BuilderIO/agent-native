import { IconX } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ClipboardEvent,
  FocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react";

import { isValidRecipientAddress } from "../../../shared/mail-recipient";
import { matchesRecipientQuery } from "../../../shared/recipient-suggestions";
import { cn } from "../../lib/utils";
import { accountInitial } from "../mail/account-preferences";
import { MailAccountAvatar } from "../mail/MailAccountAvatar";
import { Input } from "../ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { endComposeTypeahead } from "./compose-typeahead";
import {
  extendChipSelection,
  selectSingleChip,
  toggleChipSelection,
  type ChipSelection,
} from "./recipient-chip-selection";

export { isValidRecipientAddress } from "../../../shared/mail-recipient";

export interface ComposeRecipientSuggestion {
  email: string;
  name?: string;
}

const MAX_VISIBLE_SUGGESTIONS = 5;

export type RecipientField = "to" | "cc" | "bcc";

export interface RecipientAutocompleteProps {
  label: string;
  recipients: readonly string[];
  suggestions: readonly ComposeRecipientSuggestion[];
  selfSuggestion?: ComposeRecipientSuggestion | undefined;
  showContactNames?: boolean;
  contactNames?: ReadonlyMap<string, string> | undefined;
  isAllowedRecipient: (email: string) => boolean;
  onRecipientsChange: (recipients: string[]) => void;
  removeRecipientLabel: (email: string) => string;
  onInvalidRecipient?: (value: string) => void;
  invalidRecipient?: boolean;
  onFocus?: () => void;
  onInputChange?: (value: string) => void;
  initialInput?: string;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  field?: RecipientField;
  onMoveRecipients?: (
    recipients: string[],
    targetField: RecipientField,
  ) => void;
  onDropRecipients?: (source: RecipientField, recipients: string[]) => void;
  onRecipientDragStart?: () => void;
  onUndoRecipients?: () => void;
  onRedoRecipients?: () => void;
}

export function splitPastedRecipients(value: string): string[] {
  if (!value.includes("<"))
    return value
      .trim()
      .split(/[,;\s]+/)
      .filter(Boolean);
  const parts: string[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '"') quoted = !quoted;
    if (
      !quoted &&
      (value[i] === "," || value[i] === ";" || value[i] === "\n")
    ) {
      const part = value.slice(start, i).trim();
      if (part) parts.push(part);
      start = i + 1;
    }
  }
  const part = value.slice(start).trim();
  if (part) parts.push(part);
  return parts;
}

function normalizeEmail(value: string): string | null {
  const address = value.match(/^[^<>]*<([^<>]+)>\s*$/)?.[1] ?? value;
  const candidate = address.trim();
  if (!isValidRecipientAddress(candidate)) {
    return null;
  }
  return candidate;
}

function sameAddress(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function RecipientAutocomplete({
  label,
  recipients,
  suggestions,
  selfSuggestion,
  showContactNames = false,
  contactNames,
  isAllowedRecipient,
  onRecipientsChange,
  removeRecipientLabel,
  onInvalidRecipient,
  invalidRecipient = false,
  onFocus,
  onInputChange,
  initialInput = "",
  onBlur,
  autoFocus = false,
  disabled = false,
  placeholder,
  className,
  inputClassName,
  field = "to",
  onMoveRecipients,
  onDropRecipients,
  onRecipientDragStart,
  onUndoRecipients,
  onRedoRecipients,
}: RecipientAutocompleteProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const selectOnNextQueryRef = useRef(false);
  const [query, setQuery] = useState(initialInput);
  const [activeIndex, setActiveIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [dismissedQuery, setDismissedQuery] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [recipientSelection, setRecipientSelection] = useState<{
    anchor: number;
    focus: number;
  } | null>(null);
  const [chipSelection, setChipSelection] = useState<ChipSelection | null>(
    null,
  );

  const keyboardIndices = recipientSelection
    ? Array.from(
        {
          length: Math.abs(
            recipientSelection.focus - recipientSelection.anchor,
          ),
        },
        (_, offset) =>
          recipientSelection.anchor > recipientSelection.focus
            ? recipientSelection.anchor - 1 - offset
            : recipientSelection.anchor + offset,
      )
    : [];
  const activeIndices: readonly number[] = chipSelection
    ? chipSelection.indices
    : keyboardIndices;
  const selectedRecipients = [...activeIndices]
    .sort((left, right) => left - right)
    .map((index) => recipients[index])
    .filter((recipient): recipient is string => recipient !== undefined);
  const recipientSignature = recipients
    .map((recipient) => recipient.toLowerCase())
    .join("\u0000");

  function clearSelection() {
    setRecipientSelection(null);
    setChipSelection(null);
  }

  function setKeyboardSelection(
    value: { anchor: number; focus: number } | null,
  ) {
    setChipSelection(null);
    setRecipientSelection(value);
  }

  function setPointerSelection(value: ChipSelection | null) {
    setRecipientSelection(null);
    setChipSelection(value);
  }

  function currentPointerAnchor(): number | null {
    if (chipSelection) return chipSelection.anchor;
    if (recipientSelection)
      return recipientSelection.anchor > recipientSelection.focus
        ? recipientSelection.focus
        : recipientSelection.focus - 1;
    return null;
  }

  function handleChipClick(
    event: ReactMouseEvent<HTMLSpanElement>,
    index: number,
  ) {
    if (disabled) return;
    inputRef.current?.focus();
    if (event.shiftKey) {
      setPointerSelection(
        extendChipSelection(
          chipSelection ?? {
            indices: activeIndices,
            anchor: currentPointerAnchor(),
          },
          index,
          recipients.length,
        ),
      );
      return;
    }
    if (event.metaKey || event.ctrlKey) {
      setPointerSelection(
        toggleChipSelection(
          chipSelection ?? {
            indices: activeIndices,
            anchor: currentPointerAnchor(),
          },
          index,
          recipients.length,
        ),
      );
      return;
    }
    if (activeIndices.includes(index)) return;
    setPointerSelection(selectSingleChip(index));
  }

  useEffect(() => {
    if (!selectOnNextQueryRef.current) return;
    selectOnNextQueryRef.current = false;
    inputRef.current?.select();
  }, [query]);

  useEffect(() => {
    setRecipientSelection(null);
    setChipSelection(null);
  }, [recipientSignature]);

  const lookupQuery = query.trim();
  const findMatches = useCallback(
    (lookupQuery: string) => {
      if (!lookupQuery) return [];
      const typedAddress = normalizeEmail(lookupQuery);
      return suggestions
        .filter((suggestion) => {
          const email = suggestion.email.trim();
          return (
            isAllowedRecipient(email) &&
            !recipients.some((recipient) => sameAddress(recipient, email)) &&
            (typedAddress
              ? sameAddress(typedAddress, email)
              : matchesRecipientQuery(suggestion, lookupQuery))
          );
        })
        .slice(0, MAX_VISIBLE_SUGGESTIONS);
    },
    [isAllowedRecipient, recipients, suggestions],
  );
  const matches = useMemo(
    () => findMatches(lookupQuery),
    [findMatches, lookupQuery],
  );

  const visibleMatches =
    selfSuggestion &&
    sameAddress(lookupQuery, selfSuggestion.email) &&
    isAllowedRecipient(selfSuggestion.email) &&
    !recipients.some((recipient) =>
      sameAddress(recipient, selfSuggestion.email),
    )
      ? [selfSuggestion]
      : matches;

  const open =
    focused &&
    visibleMatches.length > 0 &&
    dismissedQuery !== query &&
    query.trim().length > 0;
  const clampedActiveIndex =
    visibleMatches.length > 0
      ? Math.min(activeIndex, visibleMatches.length - 1)
      : 0;

  useEffect(() => {
    setActiveIndex((current) =>
      visibleMatches.length > 0
        ? Math.min(current, visibleMatches.length - 1)
        : 0,
    );
  }, [visibleMatches.length]);

  function commitMany(
    values: string[],
    replaceSelection = false,
    restoreFocus = true,
  ): boolean {
    const emails = values.map(normalizeEmail);
    if (emails.some((email) => email === null || !isAllowedRecipient(email))) {
      setInvalid(true);
      onInvalidRecipient?.(values.join(", ").trim());
      return false;
    }

    const nextRecipients =
      replaceSelection && activeIndices.length
        ? recipients.filter((_, index) => !activeIndices.includes(index))
        : [...recipients];
    for (const email of emails) {
      if (
        email &&
        !nextRecipients.some((recipient) => sameAddress(recipient, email))
      ) {
        nextRecipients.push(email);
      }
    }
    if (replaceSelection || nextRecipients.length !== recipients.length) {
      onRecipientsChange(nextRecipients);
    }
    setQuery("");
    onInputChange?.("");
    setActiveIndex(0);
    setInvalid(false);
    setDismissedQuery("");
    clearSelection();
    const input = inputRef.current;
    if (restoreFocus && input && input.ownerDocument.activeElement !== input)
      input.focus();
    return true;
  }

  function commit(value: string): boolean {
    return commitMany([value]);
  }

  useEffect(() => {
    if (!autoFocus || field !== "to") return;
    const typed = endComposeTypeahead("to");
    if (!typed) return;
    const lines = typed.split(/\n|(?<=@[^\n,;]*)[,;]/);
    const rest = lines.pop() ?? "";
    const entered = lines.map((line) => line.trim()).filter(Boolean);
    if (!entered.length) return updateQuery(`${initialInput}${rest}`);
    updateQuery(entered.join(", "));
    const resolved = entered.map((value) => {
      const matches = findMatches(value);
      const [match] = matches;
      return matches.length === 1 && match ? match.email : value;
    });
    if (commitMany(resolved)) updateQuery(rest.trimStart());
  }, []);

  function startChipEdit(index: number) {
    const email = recipients[index];
    if (disabled || email === undefined || query.trim()) return;
    clearSelection();
    onRecipientsChange(recipients.filter((_, position) => position !== index));
    setQuery(email);
    onInputChange?.(email);
    setActiveIndex(0);
    setInvalid(false);
    setDismissedQuery(email);
    selectOnNextQueryRef.current = true;
    inputRef.current?.focus();
  }

  function updateQuery(value: string) {
    setQuery(value);
    onInputChange?.(value);
    setActiveIndex(0);
    setInvalid(false);
    setDismissedQuery("");
    clearSelection();
  }

  function selectRecipientRange(direction: -1 | 1): boolean {
    const count = recipients.length;
    if (count === 0) return false;

    if (chipSelection && chipSelection.anchor !== null) {
      const edge = chipSelection.anchor;
      const next = edge + direction;
      if (next < 0 || next >= count) return true;
      setPointerSelection(
        chipSelection.indices.includes(next)
          ? {
              indices: chipSelection.indices.filter((index) => index !== edge),
              anchor: next,
            }
          : extendChipSelection(chipSelection, next, count),
      );
      return true;
    }

    const anchor = recipientSelection?.anchor ?? count;
    const currentFocus = recipientSelection?.focus ?? count;
    const nextFocus = Math.max(0, Math.min(count, currentFocus + direction));
    if (nextFocus === currentFocus) return recipientSelection !== null;

    if (nextFocus === anchor) {
      setKeyboardSelection(null);
    } else {
      setKeyboardSelection({ anchor, focus: nextFocus });
    }
    return true;
  }

  function handleCopy(event: ClipboardEvent<HTMLInputElement>) {
    if (query || selectedRecipients.length === 0) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", selectedRecipients.join(", "));
  }

  function handleCut(event: ClipboardEvent<HTMLInputElement>) {
    if (query || selectedRecipients.length === 0) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", selectedRecipients.join(", "));
    const selected = new Set(
      selectedRecipients.map((email) => email.toLowerCase()),
    );
    onRecipientsChange(
      recipients.filter((email) => !selected.has(email.toLowerCase())),
    );
    clearSelection();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    const modifierKey = event.metaKey || event.ctrlKey;
    if (event.key === "Enter" && !modifierKey) {
      event.preventDefault();
      event.stopPropagation();
      if (!lookupQuery) {
        const first = [...activeIndices].sort((a, b) => a - b)[0];
        if (first !== undefined) startChipEdit(first);
        return;
      }
      const selected = open ? visibleMatches[clampedActiveIndex] : undefined;
      commit(selected?.email ?? query);
      return;
    }
    const platformModifier = navigator.platform.includes("Mac")
      ? event.ctrlKey
      : event.altKey;
    const platformNavigationKey = platformModifier
      ? event.key === "j" || event.key === "n"
        ? "ArrowDown"
        : event.key === "k" || event.key === "p"
          ? "ArrowUp"
          : null
      : null;
    const input = event.currentTarget;
    const collapsedAtStart =
      input.selectionStart === 0 && input.selectionEnd === 0;
    const collapsedAtEnd =
      input.selectionStart === query.length &&
      input.selectionEnd === query.length;

    if (modifierKey && !query) {
      const key = event.key.toLowerCase();
      if (key === "a") {
        if (recipients.length > 0) {
          event.preventDefault();
          setKeyboardSelection({ anchor: 0, focus: recipients.length });
        }
        return;
      }
      if (key === "z") {
        const callback = event.shiftKey ? onRedoRecipients : onUndoRecipients;
        if (callback) {
          event.preventDefault();
          clearSelection();
          callback();
        }
        return;
      }
      if (key === "y" && onRedoRecipients) {
        event.preventDefault();
        clearSelection();
        onRedoRecipients();
        return;
      }
    }

    if (
      !query &&
      !modifierKey &&
      !event.altKey &&
      !event.shiftKey &&
      recipients.length &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const current = activeIndices.length
        ? direction < 0
          ? Math.min(...activeIndices)
          : Math.max(...activeIndices)
        : recipients.length;
      const next = Math.max(
        0,
        Math.min(recipients.length, current + direction),
      );
      if (next !== current) {
        event.preventDefault();
        setKeyboardSelection(
          next === recipients.length
            ? null
            : direction < 0
              ? { anchor: next + 1, focus: next }
              : { anchor: next, focus: next + 1 },
        );
      }
      return;
    }

    if (
      event.shiftKey &&
      !modifierKey &&
      !event.altKey &&
      event.key === "ArrowLeft" &&
      collapsedAtStart
    ) {
      if (selectRecipientRange(-1)) event.preventDefault();
      return;
    }
    if (
      event.shiftKey &&
      !modifierKey &&
      !event.altKey &&
      event.key === "ArrowRight" &&
      (recipientSelection !== null || collapsedAtEnd)
    ) {
      if (selectRecipientRange(1)) event.preventDefault();
      return;
    }

    if (
      event.altKey &&
      !modifierKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown") &&
      selectedRecipients.length > 0
    ) {
      event.preventDefault();
      const fields: RecipientField[] = ["to", "cc", "bcc"];
      const currentFieldIndex = fields.indexOf(field);
      const targetFieldIndex =
        currentFieldIndex + (event.key === "ArrowUp" ? -1 : 1);
      if (targetFieldIndex >= 0 && targetFieldIndex < fields.length) {
        const targetField = fields[targetFieldIndex];
        if (targetField === undefined) return;
        if (query && !commit(query)) return;
        clearSelection();
        onMoveRecipients?.([...selectedRecipients], targetField);
      }
      return;
    }

    if (
      ((event.key === "ArrowDown" || event.key === "ArrowUp") &&
        !event.altKey) ||
      platformNavigationKey !== null
    ) {
      event.preventDefault();
      if (open) {
        const direction =
          (platformNavigationKey ?? event.key) === "ArrowDown" ? 1 : -1;
        setActiveIndex(
          (index) =>
            (Math.min(index, visibleMatches.length - 1) +
              direction +
              visibleMatches.length) %
            visibleMatches.length,
        );
      }
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setDismissedQuery(query);
      return;
    }
    if (event.key === "Escape" && query.trim()) {
      event.preventDefault();
      event.stopPropagation();
      commit(query);
      return;
    }
    if (event.key === "Tab" && open) {
      event.preventDefault();
      event.stopPropagation();
      commit(visibleMatches[clampedActiveIndex]?.email ?? query);
      return;
    }
    if (
      (event.key === "," || event.key === ";") &&
      !event.shiftKey &&
      !event.metaKey &&
      query.includes("@")
    ) {
      event.preventDefault();
      const selected = open ? visibleMatches[clampedActiveIndex] : undefined;
      commit(selected?.email ?? query);
      return;
    }
    if (event.key === "Delete" && !query && selectedRecipients.length > 0) {
      event.preventDefault();
      onRecipientsChange(
        recipients.filter((_, index) => !activeIndices.includes(index)),
      );
      clearSelection();
      return;
    }
    if (event.key === "Backspace" && !query && recipients.length > 0) {
      event.preventDefault();
      const recipientIndex = chipSelection
        ? (chipSelection.indices[0] ?? recipients.length - 1)
        : recipientSelection === null
          ? recipients.length - 1
          : recipientSelection.anchor > recipientSelection.focus
            ? recipientSelection.anchor - 1
            : recipientSelection.anchor;
      onRecipientsChange(
        recipients.filter((_, index) => index !== recipientIndex),
      );
      clearSelection();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    if (query.trim()) return;
    const pasted = event.clipboardData
      .getData("text")
      .replace(/mailto:/gi, "")
      .normalize("NFKC");
    const values = splitPastedRecipients(pasted);
    if (!values.length) return;
    const firstValue = values[0];
    if (
      values.length === 1 &&
      firstValue !== undefined &&
      !normalizeEmail(firstValue)
    )
      return;
    event.preventDefault();
    const leftover: string[] = [];
    while (values.length) {
      const last = values[values.length - 1];
      if (last === undefined || normalizeEmail(last)) break;
      leftover.unshift(values.pop() as string);
    }
    if (!values.length) {
      updateQuery(leftover.join(" "));
      return;
    }
    if (!commitMany(values, activeIndices.length > 0)) {
      const rejected = [...values, ...leftover].join(", ");
      setQuery(rejected);
      onInputChange?.(rejected);
      return;
    }
    if (leftover.length) updateQuery(leftover.join(" "));
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setDismissedQuery(query);
      }}
    >
      <PopoverAnchor asChild>
        <div
          className={cn(
            "mail-compose-recipient-chips flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5",
            className,
          )}
          onClick={() => {
            if (!disabled) inputRef.current?.focus();
          }}
          onDragOver={(event) => {
            if (
              !disabled &&
              event.dataTransfer.types.includes("application/x-mail-recipients")
            )
              event.preventDefault();
          }}
          onDrop={(event) => {
            if (
              disabled ||
              !event.dataTransfer.types.includes(
                "application/x-mail-recipients",
              )
            )
              return;
            event.preventDefault();
            event.stopPropagation();
            try {
              const payload: unknown = JSON.parse(
                event.dataTransfer.getData("application/x-mail-recipients"),
              );
              if (
                !payload ||
                typeof payload !== "object" ||
                !("source" in payload) ||
                !("recipients" in payload)
              )
                return;
              const { source, recipients: values } = payload;
              if (
                (source === "to" || source === "cc" || source === "bcc") &&
                source !== field &&
                Array.isArray(values) &&
                values.every((value) => typeof value === "string")
              )
                onDropRecipients?.(source, values);
            } catch {
              return;
            }
          }}
        >
          {recipients.map((email, index) => {
            const selected = activeIndices.includes(index);
            const contact =
              selfSuggestion && sameAddress(selfSuggestion.email, email)
                ? selfSuggestion
                : showContactNames
                  ? suggestions.find((suggestion) =>
                      sameAddress(suggestion.email, email),
                    )
                  : undefined;
            const contactName =
              contact?.name?.trim() ||
              contactNames?.get(email.toLowerCase())?.trim();

            return (
              <span
                className={cn(
                  "group inline-flex min-w-0 max-w-full items-center gap-0.5 rounded-sm text-sm text-foreground",
                  selected && "bg-accent text-accent-foreground",
                )}
                data-selected={selected ? "true" : undefined}
                key={email.toLowerCase()}
                title={email}
                draggable={!disabled}
                onClick={(event) => handleChipClick(event, index)}
                onDoubleClick={() => startChipEdit(index)}
                onDragStart={(event) => {
                  const values =
                    selected && selectedRecipients.length
                      ? selectedRecipients
                      : [email];
                  onRecipientDragStart?.();
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData(
                    "application/x-mail-recipients",
                    JSON.stringify({ source: field, recipients: values }),
                  );
                }}
              >
                <span className="truncate">{contactName || email}</span>
                <button
                  aria-label={removeRecipientLabel(email)}
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm opacity-0 outline-none hover:bg-muted focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring group-hover:opacity-100"
                  disabled={disabled}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    clearSelection();
                    onRecipientsChange(
                      recipients.filter(
                        (recipient) => !sameAddress(recipient, email),
                      ),
                    );
                  }}
                >
                  <IconX aria-hidden="true" size={12} />
                </button>
              </span>
            );
          })}
          <span id={`${listId}-label`} hidden>
            {label}
          </span>
          <Input
            ref={inputRef}
            aria-activedescendant={
              open ? `${listId}-${clampedActiveIndex}` : undefined
            }
            aria-autocomplete="list"
            aria-controls={open ? listId : undefined}
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-invalid={invalid || invalidRecipient || undefined}
            aria-labelledby={`${listId}-label`}
            autoComplete="off"
            autoFocus={autoFocus}
            className={cn(
              "h-7 min-w-[2ch] flex-1 rounded-none border-0 bg-transparent px-0 py-0 shadow-none outline-none focus-visible:ring-0",
              inputClassName,
            )}
            data-composer-field={field}
            data-query-empty={query.length === 0 ? "true" : undefined}
            disabled={disabled}
            placeholder={placeholder}
            role="combobox"
            title={label}
            value={query}
            onBlur={(event) => {
              if (query.trim()) {
                const value = open
                  ? (visibleMatches[clampedActiveIndex]?.email ?? query)
                  : query;
                if (normalizeEmail(value)) commitMany([value], false, false);
              }
              setFocused(false);
              onBlur?.(event);
            }}
            onChange={(event) => {
              updateQuery(event.currentTarget.value);
            }}
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onKeyDown={handleKeyDown}
            onCopy={handleCopy}
            onCut={handleCut}
            onPaste={handlePaste}
          />
        </div>
      </PopoverAnchor>
      {visibleMatches.length > 0 ? (
        <PopoverContent
          align="start"
          aria-label={label}
          className="mail-recipient-suggestions w-[min(24rem,var(--radix-popover-trigger-width))] p-1"
          data-touch-contact-names={showContactNames ? "" : undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onPointerDownOutside={() => setDismissedQuery(query)}
          side="bottom"
          sideOffset={4}
        >
          <div
            aria-label={label}
            className="max-h-60 overflow-y-auto"
            id={listId}
            role="listbox"
          >
            {visibleMatches.map((suggestion, index) => (
              <div
                aria-selected={index === clampedActiveIndex}
                className="flex min-h-9 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[active=true]:bg-accent data-[active=true]:text-accent-foreground"
                data-active={index === clampedActiveIndex ? "true" : undefined}
                data-recipient-email={suggestion.email}
                data-self={suggestion === selfSuggestion ? "" : undefined}
                id={`${listId}-${index}`}
                key={suggestion.email.toLowerCase()}
                role="option"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => commit(suggestion.email)}
                onPointerMove={() => setActiveIndex(index)}
              >
                {suggestion === selfSuggestion ? (
                  <span
                    aria-hidden="true"
                    data-name-initial={
                      suggestion.name
                        ? accountInitial(suggestion.name)
                        : undefined
                    }
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
                  >
                    <MailAccountAvatar email={suggestion.email} />
                  </span>
                ) : null}
                {suggestion.name ? (
                  <>
                    <span className="min-w-0 flex-1 truncate">
                      {suggestion.name}
                    </span>
                    <span className="min-w-0 truncate text-muted-foreground">
                      {suggestion.email}
                    </span>
                  </>
                ) : (
                  <span className="min-w-0 flex-1 truncate">
                    {suggestion.email}
                  </span>
                )}
              </div>
            ))}
          </div>
        </PopoverContent>
      ) : null}
    </Popover>
  );
}
