import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { IconX } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  forgetLocation,
  formatChosenLocation,
  isWebAddress,
  knownLocations,
  type RecentLocation,
  recentLocations,
  rememberLocation,
  useOptionalQueryClient,
  useRecentsAccount,
} from "@/components/event-recents";
import {
  EventSuggestMenu,
  HighlightedText,
  type SuggestMenuRow,
  useSuggestMenu,
} from "@/components/EventSuggestMenu";
import { Input } from "@/components/house/forms";
import { callInteractiveAction as callAction } from "@/lib/calendar-action-hooks";

import { PLACE_SUGGESTION_QUERY_MAX_LENGTH } from "../../shared/place-suggestion-query.js";
import type { CalendarEvent } from "../../shared/types.js";
import { mergeLocationCandidates } from "./event-location-candidates";

const SEARCH_DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 5;
const MENU_WIDTH = 268;

interface SearchState {
  query: string;
  locations: RecentLocation[];
}

function matches(location: RecentLocation, query: string) {
  const needle = query.toLowerCase();
  return (
    location.name.toLowerCase().includes(needle) ||
    (location.formattedAddress?.toLowerCase().includes(needle) ?? false)
  );
}

export function EventLocationInput({
  value,
  onValueChange,
  readOnly,
  placeholder,
  ariaLabel,
  mapHref = null,
}: {
  value: string;
  onValueChange: (value: string) => void;
  readOnly?: boolean;
  placeholder: string;
  ariaLabel: string;
  mapHref?: string | null;
}) {
  const t = useT();
  const queryClient = useOptionalQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const selectOnEditRef = useRef(false);
  const recentsAccount = useRecentsAccount();
  const [recents, setRecents] = useState<RecentLocation[]>([]);
  const [known, setKnown] = useState<RecentLocation[]>([]);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [placeSearch, setPlaceSearch] = useState<SearchState | null>(null);
  const suggestionsErrorDismissedRef = useRef(false);

  const query = value.trim();
  const linked = Boolean(mapHref) && query.length > 0 && (readOnly || !editing);

  useEffect(() => {
    if (!editing || linked) return;
    const input = inputRef.current;
    if (!input || document.activeElement === input) return;
    input.focus();
    if (selectOnEditRef.current) input.select();
    else input.setSelectionRange(input.value.length, input.value.length);
    selectOnEditRef.current = false;
  }, [editing, linked]);

  useEffect(() => {
    if (
      readOnly ||
      !menuOpen ||
      !query ||
      query.length > PLACE_SUGGESTION_QUERY_MAX_LENGTH
    ) {
      setSearch(null);
      setPlaceSearch(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      callAction<{ suggestions: RecentLocation[] }>(
        "search-place-suggestions",
        { query },
        { method: "GET", signal: controller.signal },
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          setPlaceSearch({
            query,
            locations: (response.suggestions ?? []).map((entry) => ({
              name: entry.name,
              ...(entry.formattedAddress
                ? { formattedAddress: entry.formattedAddress }
                : {}),
            })),
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.warn("Place suggestions failed.", error);
          setPlaceSearch({ query, locations: [] });
          if (!suggestionsErrorDismissedRef.current) {
            sonnerToast.error(
              t("calendarStudio.locationSuggestionsFailedTitle"),
              {
                id: "location-suggestions-error",
                description: t(
                  "calendarStudio.locationSuggestionsFailedDescription",
                ),
                onDismiss: () => {
                  suggestionsErrorDismissedRef.current = true;
                },
                action: {
                  label: t("calendarStudio.locationSuggestionsFailedAction"),
                  onClick: () => window.location.reload(),
                },
              },
            );
          }
        });
      callAction<{ events: CalendarEvent[] }>(
        "search-events",
        { query, limit: 20 },
        { method: "GET", signal: controller.signal },
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          const seen = new Set<string>();
          const locations: RecentLocation[] = [];
          for (const event of response.events) {
            const name = event.location?.trim();
            if (!name || isWebAddress(name) || seen.has(name)) continue;
            if (!matches({ name }, query)) continue;
            seen.add(name);
            locations.push({ name });
          }
          setSearch({ query, locations });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.warn("Location search failed.", error);
          setSearch({ query, locations: [] });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [menuOpen, query, readOnly, t]);

  const suggestions = useMemo<RecentLocation[]>(() => {
    return mergeLocationCandidates({
      query,
      places: placeSearch?.query === query ? placeSearch.locations : [],
      recents: recents.filter((entry) => matches(entry, query)),
      known: known.filter((entry) => matches(entry, query)),
      eventLocations: search?.query === query ? search.locations : [],
      max: MAX_SUGGESTIONS,
    });
  }, [query, recents, known, search, placeSearch]);

  const open = menuOpen && !readOnly && suggestions.length > 0;

  const choose = (location: RecentLocation) => {
    onValueChange(formatChosenLocation(location));
    rememberLocation(recentsAccount, location);
    setRecents(recentLocations(recentsAccount));
    setMenuOpen(false);
    inputRef.current?.blur();
  };

  const isRecent = (location: RecentLocation) =>
    recents.some(
      (entry) =>
        entry.name === location.name &&
        entry.formattedAddress === location.formattedAddress,
    );

  const rows = useMemo<SuggestMenuRow[]>(
    () =>
      suggestions.map((location, index) => {
        const typedRow = Boolean(query) && index === 0;
        const removable = !typedRow && isRecent(location);
        return {
          key: `${index}:${location.name}:${location.formattedAddress ?? ""}`,
          selectable: true,
          render: () => (
            <div className="calendar-suggest-menu-body">
              <span className="calendar-suggest-menu-text">
                <span className="calendar-suggest-menu-title">
                  <HighlightedText
                    text={location.name}
                    query={typedRow ? location.name : query}
                  />
                </span>
                {location.formattedAddress ? (
                  <span className="calendar-suggest-menu-detail">
                    {location.formattedAddress}
                  </span>
                ) : null}
              </span>
              {removable ? (
                <button
                  type="button"
                  className="calendar-suggest-menu-remove"
                  aria-label={t("calendarStudio.removeRecentSuggestion")}
                  onClick={(event) => {
                    event.stopPropagation();
                    forgetLocation(recentsAccount, location);
                    setRecents(recentLocations(recentsAccount));
                    inputRef.current?.focus();
                  }}
                >
                  <IconX size={12} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [suggestions, recents, query, recentsAccount, t],
  );

  const menu = useSuggestMenu({
    rows,
    open,
    autoHighlight: value.trim().length > 0,
    onSelect: (index) => {
      const location = suggestions[index];
      if (location) choose(location);
    },
    onClose: () => setMenuOpen(false),
  });

  return (
    <>
      {linked && mapHref ? (
        <div
          className="calendar-event-editor-location-display"
          role="textbox"
          aria-label={ariaLabel}
          aria-readonly={readOnly ? true : undefined}
          tabIndex={readOnly ? undefined : 0}
          onFocus={(focus) => {
            selectOnEditRef.current =
              focus.currentTarget.dataset.selectOnEdit === "true";
            if (!readOnly) setEditing(true);
          }}
        >
          <a
            className="calendar-event-editor-location-link"
            href={mapHref}
            target="_blank"
            rel="noreferrer"
            tabIndex={-1}
            onMouseDown={(down) => down.preventDefault()}
            onClick={(click) => click.stopPropagation()}
          >
            {value}
          </a>
        </div>
      ) : (
        <Input
          ref={inputRef}
          value={value}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={open}
          autoComplete="off"
          placeholder={placeholder}
          readOnly={readOnly}
          onFocus={() => {
            setEditing(true);
            setRecents(recentLocations(recentsAccount));
            setKnown(knownLocations(queryClient));
            if (!readOnly) setMenuOpen(true);
          }}
          onBlur={() => {
            setEditing(false);
            setMenuOpen(false);
          }}
          onChange={(change) => {
            onValueChange(change.target.value);
            setMenuOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (open && event.key === "Escape") {
              menu.handleKeyDown(event);
              return;
            }
            if (event.key === "Escape") {
              event.currentTarget.blur();
              return;
            }
            if (open && menu.handleKeyDown(event)) return;
            if (event.key === "Enter") {
              if (value.trim())
                rememberLocation(recentsAccount, { name: value.trim() });
              setMenuOpen(false);
              return;
            }
            if (
              !readOnly &&
              !open &&
              value &&
              ((event.key === "ArrowUp" &&
                event.currentTarget.selectionStart === 0) ||
                (event.key === "ArrowDown" &&
                  event.currentTarget.selectionStart === value.length))
            ) {
              event.preventDefault();
              setMenuOpen(true);
            }
          }}
        />
      )}
      <EventSuggestMenu
        open={open}
        anchorRef={inputRef}
        rows={rows}
        controller={menu}
        onSelect={(index) => {
          const location = suggestions[index];
          if (location) choose(location);
        }}
        width={MENU_WIDTH}
        label={t("calendarStudio.suggestedLocations")}
      />
    </>
  );
}
