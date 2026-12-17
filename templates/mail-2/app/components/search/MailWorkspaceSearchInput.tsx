import {
  compareAndSetClientAppState,
  readClientAppState,
} from "@agent-native/core/client/application-state";
import { useHousePart, useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { IconSparkles } from "@tabler/icons-react";
import {
  startTransition,
  useCallback,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";

import { INBOX_SEARCH_QUERY_MAX_LENGTH } from "../../../shared/inbox-threads";
import { mailSearchHistoryKey } from "../../../shared/mail-search-history";
import { usePhoneViewport } from "../mail/PhoneConversationBars";
import {
  FLOATING_MAIL_SHELL_QUERY,
  useMediaQuery,
} from "../mail/use-mail-viewport";
import { Textarea } from "../ui/textarea";
import { clampSearchQuery } from "./clamp-search-query";
import { getSearchFieldKeyAction } from "./search-keyboard";
import {
  buildMailSearchSuggestions,
  quoteBangTerms,
  type SearchContact,
  type MailSearchSuggestion,
} from "./search-suggestions";
import {
  endsWithSubjectOperator,
  hasSearchLineBreak,
  normalizeSearchQuotes,
  normalizeTypedSearchText,
} from "./search-text-utils";
import { SearchSuggestions } from "./SearchSuggestions";

import "./search-field.css";

function showEditedQuery(
  input: HTMLTextAreaElement,
  query: string,
  caret: number,
) {
  if (input.value === query) return;
  input.value = query;
  const at = Math.min(caret, query.length);
  input.setSelectionRange(at, at);
}

const APP_STATE_SCOPE_CHANGED =
  "Application state scope changed before reading";
const MAX_HISTORY_READ_ATTEMPTS = 3;

async function readSearchHistorySettled<T>(
  key: string,
  isCancelled: () => boolean,
): Promise<T | null> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await readClientAppState<T>(key);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== APP_STATE_SCOPE_CHANGED ||
        attempt >= MAX_HISTORY_READ_ATTEMPTS ||
        isCancelled()
      )
        throw error;
    }
  }
}

export function useMailSearchHistory(account: string | null) {
  type StoredHistory = {
    queries: string[];
    contacts?: Record<string, SearchContact>;
  };
  const key = account ? mailSearchHistoryKey(account) : null;
  const [state, setState] = useState<{
    key: string | null;
    queries: string[];
    contacts: Record<string, SearchContact>;
  }>({ key: null, queries: [], contacts: {} });
  const [historyError, setHistoryError] = useState(false);
  const activeKey = useRef(key);
  const revision = useRef(0);
  activeKey.current = key;
  const parse = (value: unknown): StoredHistory | null => {
    if (value === null) return null;
    if (
      typeof value !== "object" ||
      Object.keys(value).some(
        (name) => name !== "queries" && name !== "contacts",
      ) ||
      !Array.isArray((value as { queries?: unknown }).queries) ||
      !(value as { queries: unknown[] }).queries.every(
        (item) => typeof item === "string",
      ) ||
      ("contacts" in value &&
        (typeof value.contacts !== "object" ||
          value.contacts === null ||
          Array.isArray(value.contacts) ||
          Object.values(value.contacts).some(
            (contact) =>
              typeof contact !== "object" ||
              contact === null ||
              typeof contact.name !== "string" ||
              typeof contact.email !== "string" ||
              Object.keys(contact).some(
                (name) => name !== "name" && name !== "email",
              ),
          )))
    )
      throw new Error("Invalid search history");
    return value as StoredHistory;
  };
  useEffect(() => {
    let active = true;
    const readRevision = revision.current;
    setHistoryError(false);
    setState({ key, queries: [], contacts: {} });
    if (key)
      void readSearchHistorySettled(key, () => !active)
        .then((value) => {
          const history = parse(value);
          if (active && revision.current === readRevision)
            setState({
              key,
              queries: history?.queries ?? [],
              contacts: history?.contacts ?? {},
            });
        })
        .catch((error) => {
          if (active) setHistoryError(true);
          console.error("Failed to read search history", error);
        });
    return () => {
      active = false;
    };
  }, [key]);
  const record = useCallback(
    async (query: string, contact?: SearchContact) => {
      const value = query.trim();
      if (!key || !value) return;
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          const previous = parse(await readClientAppState(key));
          if (activeKey.current !== key) return;
          const queries = [
            value,
            ...(previous?.queries ?? []).filter((entry) => entry !== value),
          ].slice(0, 15);
          const contacts = { ...previous?.contacts };
          if (contact) contacts[value] = contact;
          const retainedContacts: Record<string, SearchContact> = {};
          for (const entry of queries) {
            const historyContact = contacts[entry];
            if (historyContact) retainedContacts[entry] = historyContact;
          }
          const next: StoredHistory = {
            queries,
            ...(Object.keys(retainedContacts).length
              ? { contacts: retainedContacts }
              : {}),
          };
          if (await compareAndSetClientAppState(key, previous, next)) {
            if (activeKey.current === key) {
              revision.current += 1;
              setState({
                key,
                queries: next.queries,
                contacts: next.contacts ?? {},
              });
              setHistoryError(false);
            }
            return;
          }
        }
        throw new Error("Search history changed while saving");
      } catch (error) {
        if (activeKey.current === key) setHistoryError(true);
        throw error;
      }
    },
    [key],
  );
  return {
    queries: state.key === key ? state.queries : [],
    contacts: state.key === key ? state.contacts : {},
    error: historyError,
    record,
  };
}

export function MailWorkspaceSearchInput({
  inputRef,
  resultFocusRequest = null,
  deliveredResultFocusRef,
  searchLabel,
  sampleMode,
  showSampleLabelSearchSuggestions,
  searchSuggestionSelected,
  searchSuggestionsOpen = false,
  searchHistory = [],
  searchHistoryContacts = {},
  searchHistoryError = false,
  searchContacts = [],
  recordSearch,
  openAskAi,
  onOpenContact,
  queryText: workspaceQueryText,
  setQueryText,
  setSearchSuggestionsOpen,
  setSearchSuggestionSelected,
  updateSearch,
  submitSearch,
  focusSearchResults,
  acceptSearchLabelSuggestion,
  onOpenAssistant,
  showSampleEmptySearchField,
  showSampleSearchTokenUnderlay,
  showCommittedSearchTokenUnderlay,
  searchPlaceholder,
  searchRejectedMessage,
  maxQueryLength = INBOX_SEARCH_QUERY_MAX_LENGTH,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  resultFocusRequest?: string | null;
  deliveredResultFocusRef?: MutableRefObject<string | null>;
  searchLabel: string;
  sampleMode: boolean;
  showSampleLabelSearchSuggestions: boolean;
  searchSuggestionSelected: boolean;
  searchSuggestionsOpen?: boolean;
  searchHistory?: readonly string[];
  searchHistoryContacts?: Readonly<Record<string, SearchContact>>;
  searchHistoryError?: boolean;
  searchContacts?: readonly SearchContact[];
  recordSearch?: (query: string, contact?: SearchContact) => Promise<void>;
  openAskAi?: {
    label: string;
    onOpen: () => void;
    aboutLabel?: (query: string) => string;
  };
  onOpenContact?: (contact: SearchContact) => void;
  queryText: string;
  setQueryText: Dispatch<SetStateAction<string>>;
  setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
  setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
  updateSearch: (open: boolean) => void;
  submitSearch: (
    query?: string,
  ) => "published" | "unchanged" | "rejected" | void | Promise<void>;
  focusSearchResults: (query?: string) => void;
  acceptSearchLabelSuggestion: () => string | undefined | void;
  onOpenAssistant?: ((query: string) => void) | undefined;
  showSampleEmptySearchField: boolean;
  showSampleSearchTokenUnderlay: boolean;
  showCommittedSearchTokenUnderlay?: boolean;
  searchPlaceholder: string;
  searchRejectedMessage?: string;
  maxQueryLength?: number;
}) {
  // Focus the actual attached field after layout, without taking focus away
  // from another control the user has already selected.
  const requestedResultFocus = useRef(resultFocusRequest);
  const inputPart = useHousePart("control.input");
  requestedResultFocus.current = resultFocusRequest;
  const ownDeliveredResultFocus = useRef<string | null>(null);
  const deliveredResultFocus =
    deliveredResultFocusRef ?? ownDeliveredResultFocus;
  const focusResultsRef = useRef(focusSearchResults);
  focusResultsRef.current = focusSearchResults;
  const suppressFocusOpenRef = useRef(false);
  const focusInput = useCallback((input: HTMLTextAreaElement) => {
    suppressFocusOpenRef.current = true;
    input.focus({ preventScroll: true });
  }, []);
  const deliverResultFocus = useCallback(() => {
    const request = requestedResultFocus.current;
    const input = inputRef.current;
    if (
      !request ||
      deliveredResultFocus.current === request ||
      !input?.isConnected
    )
      return;
    deliveredResultFocus.current = request;
    if (document.activeElement === document.body) focusInput(input);
    if (document.activeElement === input) focusResultsRef.current();
  }, [focusInput, inputRef]);
  const focusFrame = useRef<number | null>(null);
  const attachInput = useCallback(
    (input: HTMLTextAreaElement | null) => {
      if (focusFrame.current !== null)
        window.cancelAnimationFrame(focusFrame.current);
      inputRef.current = input;
      if (!input) return;
      if (document.activeElement === document.body) focusInput(input);
      focusFrame.current = window.requestAnimationFrame(() => {
        focusFrame.current = null;
        if (
          inputRef.current === input &&
          input.isConnected &&
          (!document.activeElement || document.activeElement === document.body)
        )
          focusInput(input);
        deliverResultFocus();
      });
    },
    [focusInput, inputRef, deliverResultFocus],
  );
  useEffect(() => {
    if (!resultFocusRequest) return;
    const frame = window.requestAnimationFrame(deliverResultFocus);
    return () => window.cancelAnimationFrame(frame);
  }, [resultFocusRequest, deliverResultFocus]);

  const [queryText, showDraftQuery] = useOptimistic(workspaceQueryText);
  const suggestionPointerActive = useRef(false);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const previewContext = JSON.stringify([
    queryText,
    searchHistory,
    searchHistoryContacts,
    searchSuggestionsOpen,
    showSampleLabelSearchSuggestions,
  ]);
  const [preview, setPreview] = useState<{
    query: string;
    index: number;
    context: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState(false);
  const pendingContactSearch = useRef<{
    query: string;
    contact: SearchContact;
  } | null>(null);
  const activePreview = preview?.context === previewContext ? preview : null;
  const previewQuery = activePreview?.query ?? null;
  const previewIndex = activePreview?.index ?? null;
  useEffect(() => {
    setPreview(null);
    setHistoryIndex(null);
  }, [previewContext]);
  const phoneViewport = usePhoneViewport();
  const touchViewport = useMediaQuery(FLOATING_MAIL_SHELL_QUERY);
  const houseSkin = useIsHouseSkin();
  const phoneEmptySearch =
    (phoneViewport || touchViewport) && !queryText.trim();
  const askAiSuggestion: MailSearchSuggestion | null =
    openAskAi &&
    searchSuggestionsOpen &&
    (phoneEmptySearch || houseSkin || searchHistory.length === 0)
      ? { id: "ask-ai", label: openAskAi.label, query: "" }
      : null;
  const historySuggestions =
    searchSuggestionsOpen && !queryText
      ? searchHistory.map((query, index) => {
          const contact = searchHistoryContacts[query];
          return {
            id: `history-${index}`,
            label: contact?.name ?? query,
            query,
            ...(contact ? { contact } : {}),
          };
        })
      : [];
  const operatorSuggestions: MailSearchSuggestion[] =
    searchSuggestionsOpen && !showSampleLabelSearchSuggestions
      ? phoneEmptySearch
        ? ["to:", "from:", "has:attachment", "is:unread"].map((query) => ({
            id: `operator-${query}`,
            label: query,
            query,
          }))
        : buildMailSearchSuggestions(queryText, [], searchContacts).filter(
            (suggestion) => suggestion.id !== "operator-is-shared",
          )
      : [];
  const suggestions: MailSearchSuggestion[] = phoneEmptySearch
    ? [
        ...operatorSuggestions,
        ...(askAiSuggestion ? [askAiSuggestion] : []),
        ...historySuggestions,
      ]
    : queryText.trim()
      ? operatorSuggestions
      : [...historySuggestions, ...(askAiSuggestion ? [askAiSuggestion] : [])];
  const hasSuggestion =
    showSampleLabelSearchSuggestions || suggestions.length > 0;
  const indexedList =
    !showSampleLabelSearchSuggestions && suggestions.length > 0;
  const highlightedIndex = indexedList
    ? historyIndex
    : searchSuggestionSelected
      ? 0
      : null;
  const [typingQuery, setTypingQuery] = useState(false);
  const editQuery = (query: string) => {
    setTypingQuery(true);
    pendingContactSearch.current = null;
    setSubmitError(false);
    setHistoryIndex(null);
    setPreview(null);
    startTransition(() => {
      showDraftQuery(query);
      setQueryText(query);
      setSearchSuggestionsOpen(true);
      setSearchSuggestionSelected(false);
      updateSearch(true);
    });
  };
  const submitAndFocusResults = (
    query = queryText,
    contact?: SearchContact,
  ) => {
    setTypingQuery(false);
    setQueryText(query);
    const result = submitSearch(query);
    if (result === "rejected") {
      setSubmitError(true);
      return;
    }
    setSubmitError(false);
    const pendingContact = pendingContactSearch.current;
    const contactToRecord =
      contact ??
      (pendingContact?.query === query.trim()
        ? pendingContact.contact
        : undefined);
    if (contactToRecord && recordSearch)
      void recordSearch(query.trim(), contactToRecord).catch((error) =>
        console.error("Failed to save search history", error),
      );
    pendingContactSearch.current = null;
    // A new route delivers its own focus request after it commits.
    if (result === undefined || result === "unchanged")
      focusSearchResults(query);
    if (phoneViewport && query.trim()) inputRef.current?.blur();
  };
  const acceptSuggestion = (index = 0, searchOnContact = false) => {
    if (suggestions[index]?.id === "ask-ai") {
      openAskAi?.onOpen();
      setSearchSuggestionsOpen(false);
      setHistoryIndex(null);
      setPreview(null);
      return;
    }
    if (suggestions[index]?.id.startsWith("history-")) {
      const selected = suggestions[index];
      if (!selected) return;
      pendingContactSearch.current = selected.contact
        ? { query: selected.query, contact: selected.contact }
        : null;
      setQueryText(selected.query);
      submitAndFocusResults(selected.query, selected.contact);
      setSearchSuggestionsOpen(false);
      setHistoryIndex(null);
      setPreview(null);
      return;
    }
    const suggestion = suggestions[index] ?? suggestions[0];
    if (!suggestion) {
      return acceptSearchLabelSuggestion();
    }
    const next = quoteBangTerms(
      suggestion.query.endsWith(":")
        ? suggestion.query
        : `${suggestion.query} `,
    );
    setQueryText(next);
    pendingContactSearch.current = suggestion.contact
      ? { query: next.trim(), contact: suggestion.contact }
      : null;
    setSearchSuggestionSelected(false);
    setHistoryIndex(null);
    setPreview(null);
    setSearchSuggestionsOpen(next.endsWith(":"));
    updateSearch(true);
    inputRef.current?.focus();
    if (suggestion.contact && searchOnContact) {
      submitAndFocusResults(next.trim(), suggestion.contact);
    }
  };
  return (
    <>
      <Textarea
        id="mail-workspace-search-input"
        {...inputPart}
        role="combobox"
        rows={1}
        wrap="off"
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        enterKeyHint="search"
        ref={attachInput}
        aria-label={searchLabel}
        aria-autocomplete={
          sampleMode || suggestions.length ? "list" : undefined
        }
        aria-controls={
          showSampleLabelSearchSuggestions
            ? "mail-search-suggestions"
            : suggestions.length
              ? "mail-search-operator-suggestions"
              : undefined
        }
        aria-expanded={hasSuggestion}
        aria-activedescendant={
          hasSuggestion && highlightedIndex !== null
            ? showSampleLabelSearchSuggestions
              ? "mail-search-label-suggestion"
              : `mail-search-operator-suggestions-option-${highlightedIndex}`
            : undefined
        }
        value={previewQuery ?? queryText}
        maxLength={maxQueryLength}
        onScroll={(event) => {
          const underlay =
            event.currentTarget.parentElement?.querySelector<HTMLElement>(
              ".mail-search-token-underlay",
            );
          if (underlay) underlay.scrollLeft = event.currentTarget.scrollLeft;
        }}
        onChange={(event) => {
          const input = event.target;
          const nextQuery = clampSearchQuery(
            normalizeTypedSearchText(input.value),
            maxQueryLength,
          );
          showEditedQuery(input, nextQuery, input.selectionStart);
          editQuery(nextQuery);
        }}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text/plain");
          if (!text) return;
          const input = event.currentTarget;
          const before = input.value.slice(0, input.selectionStart);
          if (endsWithSubjectOperator(before)) return;
          const pastedQuery =
            before + text + input.value.slice(input.selectionEnd);
          const nextQuery = clampSearchQuery(
            normalizeSearchQuotes(pastedQuery),
            maxQueryLength,
          );
          if (nextQuery === pastedQuery && !hasSearchLineBreak(text)) return;
          event.preventDefault();
          showEditedQuery(input, nextQuery, before.length + text.length);
          editQuery(nextQuery);
        }}
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229
          )
            return;
          const action = getSearchFieldKeyAction(
            event.key,
            highlightedIndex,
            showSampleLabelSearchSuggestions ? 1 : suggestions.length,
            {
              queryEmpty: event.currentTarget.value === "",
              caretAtEnd:
                event.currentTarget.selectionStart ===
                  event.currentTarget.value.length &&
                event.currentTarget.selectionEnd ===
                  event.currentTarget.value.length,
              shiftKey: event.shiftKey,
              ctrlKey: event.ctrlKey,
              altKey: event.altKey,
              metaKey: event.metaKey,
              platform: navigator.platform,
              assistantAvailable: Boolean(onOpenAssistant),
            },
          );
          if (action?.type === "escape") {
            event.preventDefault();
            event.stopPropagation();
            setSearchSuggestionsOpen(false);
            setSearchSuggestionSelected(false);
            setPreview(null);
            // History closes with search mode; operator completion only dismisses its list.
            if (!hasSuggestion || historySuggestions.length > 0) {
              setQueryText("");
              updateSearch(false);
            }
          } else if (action?.type === "open-assistant") {
            event.preventDefault();
            event.stopPropagation();
            const query = clampSearchQuery(
              event.currentTarget.value,
              maxQueryLength,
            ).trim();
            setSearchSuggestionsOpen(false);
            setSearchSuggestionSelected(false);
            setPreview(null);
            if (query) onOpenAssistant?.(query);
          } else if (
            (event.key === "Tab" || event.key === "ArrowRight") &&
            action
          ) {
            event.preventDefault();
            if (action.type === "accept") {
              acceptSuggestion(action.index);
            } else if (action.type === "submit") {
              submitAndFocusResults(event.currentTarget.value);
            }
          } else if (action?.type === "highlight") {
            event.preventDefault();
            event.stopPropagation();
            if (indexedList) setHistoryIndex(action.index);
            setSearchSuggestionSelected(action.index !== null);
            const highlighted =
              action.index !== null ? suggestions[action.index] : undefined;
            const historyContact = highlighted?.id.startsWith("history-")
              ? highlighted.contact
              : undefined;
            const preview =
              highlighted?.id.startsWith("history-") && !historyContact
                ? highlighted.query
                : null;
            setPreview(
              preview !== null && action.index !== null
                ? {
                    query: preview,
                    index: action.index,
                    context: previewContext,
                  }
                : null,
            );
            if (historyContact) onOpenContact?.(historyContact);
          } else if (action?.type === "focus-results") {
            event.preventDefault();
            event.stopPropagation();
            focusSearchResults();
          } else if (action?.type === "consume") {
            event.preventDefault();
            event.stopPropagation();
          } else if (event.key === "Enter") {
            if (hasSuggestion && highlightedIndex !== null) {
              event.preventDefault();
              event.stopPropagation();
              const accepted = acceptSuggestion(historyIndex ?? 0, true);
              if (!operatorSuggestions.length && accepted)
                focusSearchResults(accepted);
              return;
            }
            if (previewIndex !== null) {
              event.preventDefault();
              event.stopPropagation();
              acceptSuggestion(previewIndex, true);
              return;
            }
            event.preventDefault();
            submitAndFocusResults(
              clampSearchQuery(event.currentTarget.value, maxQueryLength),
            );
            setSearchSuggestionsOpen(false);
            setSearchSuggestionSelected(false);
            setPreview(null);
          }
        }}
        onBlur={() => {
          if (suggestionPointerActive.current) return;
          setSearchSuggestionsOpen(false);
          setSearchSuggestionSelected(false);
          setHistoryIndex(null);
          setPreview(null);
        }}
        onFocus={() => {
          if (suppressFocusOpenRef.current) {
            suppressFocusOpenRef.current = false;
            if (queryText.trim().length > 0) return;
          }
          setSearchSuggestionsOpen(true);
        }}
        placeholder={searchPlaceholder}
        className={`mail-search-query-input min-h-0 resize-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 ${
          showSampleSearchTokenUnderlay || showCommittedSearchTokenUnderlay
            ? `mail-search-token-input${showCommittedSearchTokenUnderlay ? " mail-search-token-input--committed" : ""}`
            : showSampleEmptySearchField
              ? "mail-search-empty-input"
              : "h-full min-w-0 flex-1"
        }`}
      />
      {submitError && searchRejectedMessage ? (
        <div role="alert" className="mail-search-suggestions">
          {searchRejectedMessage}
        </div>
      ) : null}
      {suggestions.length > 0 ? (
        <SearchSuggestions
          id="mail-search-operator-suggestions"
          labelledBy="mail-workspace-search-input"
          className={
            historySuggestions.length ? "mail-search-suggestions--history" : ""
          }
          suggestions={suggestions}
          query={historySuggestions.length ? "" : queryText}
          selectedIndex={highlightedIndex}
          onPointerInteractionChange={(active) => {
            suggestionPointerActive.current = active;
          }}
          onAccept={(suggestion) =>
            acceptSuggestion(suggestions.indexOf(suggestion), true)
          }
          onHighlight={(index) => {
            // Source pointer hover updates only the row selection; it does not
            // notify the parent, so it must not replace the draft/value.
            setHistoryIndex(index);
            setSearchSuggestionSelected(index !== null);
          }}
        />
      ) : null}
      {typingQuery &&
      searchSuggestionsOpen &&
      onOpenAssistant &&
      openAskAi?.aboutLabel &&
      queryText.trim() &&
      suggestions.length === 0 ? (
        <button
          type="button"
          className="mail-search-ask-about"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            setSearchSuggestionsOpen(false);
            onOpenAssistant(queryText.trim());
          }}
        >
          <span aria-hidden="true" className="mail-search-suggestion-icon">
            <IconSparkles />
          </span>
          <span>{openAskAi.aboutLabel(queryText.trim())}</span>
          <span className="mail-search-ask-about-desktop">
            <span>{openAskAi.label}</span> {queryText.trim()}
          </span>
        </button>
      ) : null}
      {searchSuggestionsOpen &&
      !queryText &&
      searchHistoryError &&
      suggestions.length === 0 ? (
        <div className="mail-search-suggestions" role="status">
          Search history unavailable
        </div>
      ) : null}
    </>
  );
}
