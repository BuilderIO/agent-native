import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBuilding,
  IconChevronLeft,
  IconHistory,
  IconSearch,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import type { RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  forgetParticipant,
  knownParticipants,
  type RecentParticipant,
  recentParticipants,
  rememberParticipant,
  seedRecentParticipant,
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
import {
  callInteractiveAction as callAction,
  useActionQuery,
} from "@/lib/calendar-action-hooks";
import {
  isReferenceTabletShell,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";
import { buildContactIndex } from "@/lib/contact-index";

const SEARCH_DEBOUNCE_MS = 150;
const MAX_SUGGESTIONS = 5;
const MENU_WIDTH = 300;
const CONTACTS_STALE_MS = 30 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const TOKEN_DELIMITER = /[\s,;<>()"]/;

export interface ParticipantSuggestion {
  email: string;
  displayName?: string;
  /**
 * A room or resource calendar reaching the picker through the "Rooms and
 * resources" view. The save path needs it: a resource receives no email, so
 * a confirmation never names one.
 */
  resource?: boolean;
}

interface ContactGroupSuggestion {
  connectionId: string;
  resourceName: string;
  displayName: string;
  memberCount: number;
  expandable: boolean;
}

type MenuItem =
  | { kind: "person"; person: ParticipantSuggestion }
  | { kind: "group"; group: ContactGroupSuggestion }
  | { kind: "recents-heading" }
  | { kind: "divider" }
  | { kind: "rooms-link" }
  | { kind: "back" }
  | { kind: "note" }
  | { kind: "group-loading" }
  | { kind: "group-failed" }
  | { kind: "group-empty" }
  | { kind: "group-too-large" }
  | { kind: "no-contacts" }
  | { kind: "search-failed" };

interface SearchState {
  query: string;
  results: ParticipantSuggestion[];
  failed: boolean;
  /** The connection's granted scopes decide this; without contacts the picker still accepts typed
 addresses, and it says so rather than silently offering nothing. */
  contactsAvailable: boolean;
}

interface ContactList {
  initialRecentGuest?: { email: string; avatar: string };
  people: ParticipantSuggestion[];
  groups?: ContactGroupSuggestion[];
  contactsAvailable: boolean;
}

function ContactListLoader({
  account,
  onLoad,
}: {
  account: string | null;
  onLoad: (list: ContactList | null) => void;
}) {
  const { data } = useActionQuery<ContactList>(
    "list-people",
    {},
    {
      enabled: Boolean(account),
      queryKeyScope: [account],
      staleTime: CONTACTS_STALE_MS,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
    },
  );
  useEffect(() => onLoad(data ?? null), [data, onLoad]);
  return null;
}

function matches(suggestion: ParticipantSuggestion, query: string) {
  const needle = query.trim().toLowerCase();
  return (
    suggestion.email.toLowerCase().includes(needle) ||
    (suggestion.displayName?.toLowerCase().includes(needle) ?? false)
  );
}

function contactGroupKey(group: ContactGroupSuggestion) {
  return `${group.connectionId}:${group.resourceName}`;
}

function isReferencePickerViewport() {
  return isReferenceTabletShell();
}

export function EventParticipantInput({
  contactsNoticeEnabled = false,
  value,
  onValueChange,
  selectedEmails,
  onAdd,
  inputRef,
  placeholder,
  ariaLabel,
  rooms = [],
}: {
  contactsNoticeEnabled?: boolean;
  value: string;
  onValueChange: (value: string) => void;
  selectedEmails: string[];
  onAdd: (participant: ParticipantSuggestion) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  placeholder: string;
  ariaLabel: string;
  /** Room and resource calendars the account can already see. */
  rooms?: ParticipantSuggestion[];
}) {
  const t = useT();
  // The contacts-unavailable notice is off unless its feature flag is on. The flag is a PROP: reading
  // it with a hook here made every spec that renders this input without a QueryClient throw
  // (a04-commands.regression is the one that caught it), so the studio reads the flag where the
  // providers exist and passes the answer down.
  const queryClient = useOptionalQueryClient();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [pickerMode, setPickerMode] = useState(false);
  useEffect(() => {
    const update = () => setPickerMode(isReferencePickerViewport());
    update();
    if (typeof window.matchMedia !== "function") return;
    return subscribeCalendarViewport(update);
  }, []);
  const recentsAccount = useRecentsAccount();
  const [recents, setRecents] = useState<RecentParticipant[]>([]);
  const [known, setKnown] = useState<RecentParticipant[]>([]);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [view, setView] = useState<"people" | "rooms" | "group">("people");
  const [contactList, setContactList] = useState<ContactList | null>(null);
  const initialRecentGuest = contactList?.initialRecentGuest;
  useEffect(() => {
    if (!initialRecentGuest) return;
    seedRecentParticipant(recentsAccount, initialRecentGuest.email);
    setRecents(recentParticipants(recentsAccount));
  }, [initialRecentGuest, recentsAccount]);
  const [contactGroup, setContactGroup] =
    useState<ContactGroupSuggestion | null>(null);
  const [contactGroupLoad, setContactGroupLoad] = useState<{
    id: string;
    status: "loading" | "loaded" | "failed";
    people: ParticipantSuggestion[];
  } | null>(null);
  const contactGroupRequest = useRef<AbortController | null>(null);

  useEffect(() => () => contactGroupRequest.current?.abort(), []);

  const query = value.trim();
  const localContacts = contactList?.contactsAvailable === true;
  const contactIndex = useMemo(
    () => (localContacts ? buildContactIndex(contactList.people, known) : null),
    [localContacts, contactList, known],
  );

  useEffect(() => {
    if (localContacts || !query || EMAIL_PATTERN.test(query)) {
      setSearch(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      callAction<{
        results: ParticipantSuggestion[];
        contactsAvailable: boolean;
      }>(
        "search-contacts",
        { query },
        { method: "GET", signal: controller.signal },
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          setSearch({
            query,
            results: response.results,
            failed: false,
            contactsAvailable: response.contactsAvailable,
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          console.warn("Contact search failed.", error);
          setSearch({
            query,
            results: [],
            failed: true,
            contactsAvailable: true,
          });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, localContacts]);

  const selected = useMemo(
    () => new Set(selectedEmails.map((email) => email.toLowerCase())),
    [selectedEmails],
  );

  const suggestions = useMemo<ParticipantSuggestion[]>(() => {
    const unselected = (entry: ParticipantSuggestion) =>
      !selected.has(entry.email.toLowerCase());
    if (!query) {
      return recents.filter(unselected).slice(0, MAX_SUGGESTIONS);
    }
    // An address followed by a separator is already a complete value.
    if (
      TOKEN_DELIMITER.test(query) &&
      EMAIL_PATTERN.test(query.split(TOKEN_DELIMITER)[0] ?? "")
    ) {
      return [];
    }
    const merged = new Map<string, ParticipantSuggestion>();
    for (const entry of contactIndex?.search(query, MAX_SUGGESTIONS * 3) ??
      []) {
      merged.set(entry.email.toLowerCase(), entry);
    }
    for (const entry of [...known, ...recents].filter((item) =>
      matches(item, query),
    )) {
      merged.set(entry.email.toLowerCase(), entry);
    }
    if (!localContacts && search?.query === query) {
      for (const entry of search.results) {
        merged.set(entry.email.toLowerCase(), {
          ...merged.get(entry.email.toLowerCase()),
          ...entry,
        });
      }
    }
    const typedKey = query.toLowerCase();
    const typed: ParticipantSuggestion[] = [];
    if (EMAIL_PATTERN.test(query)) {
      typed.push(merged.get(typedKey) ?? { email: typedKey });
      merged.delete(typedKey);
    }
    return [...typed, ...merged.values()]
      .filter(unselected)
      .slice(0, MAX_SUGGESTIONS);
  }, [query, recents, known, search, selected, contactIndex, localContacts]);

  // An empty field still opens: recents and the rooms entry are the menu.
  const showRoomsEntry = !query && view === "people" && !pickerMode;
  const items = useMemo<MenuItem[]>(() => {
    if (view === "rooms") {
      const matchingRooms = rooms.filter(
        (room) =>
          !selected.has(room.email.toLowerCase()) &&
          (!query || matches(room, query)),
      );
      return [
        ...(pickerMode ? [] : ([{ kind: "back" }] as MenuItem[])),
        ...(matchingRooms.length
          ? matchingRooms.map(
              (room): MenuItem => ({ kind: "person", person: room }),
            )
          : [{ kind: "note" } as MenuItem]),
      ];
    }
    if (view === "group" && contactGroup) {
      const groupLoad =
        contactGroupLoad?.id === contactGroupKey(contactGroup)
          ? contactGroupLoad
          : null;
      if (!contactGroup.expandable)
        return [{ kind: "back" }, { kind: "group-too-large" }];
      if (!groupLoad || groupLoad.status === "loading")
        return [{ kind: "back" }, { kind: "group-loading" }];
      if (groupLoad.status === "failed")
        return [{ kind: "back" }, { kind: "group-failed" }];
      const members = groupLoad.people.filter(
        (person) =>
          !selected.has(person.email.toLowerCase()) &&
          (!query || matches(person, query)),
      );
      return [
        { kind: "back" },
        ...(members.length
          ? members.map((person): MenuItem => ({ kind: "person", person }))
          : [{ kind: "group-empty" } as MenuItem]),
      ];
    }
    const matchingGroups = query
      ? (contactList?.groups ?? []).filter((group) =>
          group.displayName.toLowerCase().includes(query.toLowerCase()),
        )
      : [];
    // No contacts scope on this account and nothing matched: say it plainly instead of showing an
    // empty menu. Typed addresses still work, which is the other half of the same decision.
    const contactsMissing =
      contactsNoticeEnabled &&
      !suggestions.length &&
      !matchingGroups.length &&
      Boolean(query) &&
      !EMAIL_PATTERN.test(query) &&
      search?.query === query &&
      search.contactsAvailable === false;
    const searchFailed =
      !suggestions.length &&
      !matchingGroups.length &&
      Boolean(query) &&
      !EMAIL_PATTERN.test(query) &&
      search?.query === query &&
      search.failed;
    return [
      ...(pickerMode && !query && suggestions.length
        ? [{ kind: "recents-heading" } as MenuItem]
        : []),
      ...suggestions.map((person): MenuItem => ({ kind: "person", person })),
      ...matchingGroups.map((group): MenuItem => ({ kind: "group", group })),
      ...(showRoomsEntry && suggestions.length
        ? [{ kind: "divider" } as MenuItem]
        : []),
      ...(showRoomsEntry ? [{ kind: "rooms-link" } as MenuItem] : []),
      ...(contactsMissing ? [{ kind: "no-contacts" } as MenuItem] : []),
      ...(searchFailed ? [{ kind: "search-failed" } as MenuItem] : []),
    ];
  }, [
    view,
    contactGroup,
    contactGroupLoad,
    contactList,
    rooms,
    selected,
    suggestions,
    showRoomsEntry,
    query,
    search,
    pickerMode,
    contactsNoticeEnabled,
  ]);
  const open = focused && !dismissed && items.length > 0;

  const discardOnBlur = useRef(false);

  const commitTyped = (text: string) => {
    const seen = new Set(selected);
    const emails: string[] = [];
    for (const token of text.split(TOKEN_DELIMITER)) {
      const email = token.toLowerCase();
      if (!EMAIL_PATTERN.test(token) || seen.has(email)) continue;
      seen.add(email);
      emails.push(email);
    }
    for (const email of emails) {
      rememberParticipant(recentsAccount, { email });
      onAdd({ email });
    }
    if (emails.length) setRecents(recentParticipants(recentsAccount));
    onValueChange("");
  };

  const choose = (suggestion: ParticipantSuggestion) => {
    rememberParticipant(recentsAccount, suggestion);
    onAdd(suggestion);
    onValueChange("");
    setDismissed(false);
    setView("people");
    setContactGroup(null);
    setRecents(recentParticipants(recentsAccount));
    if (pickerMode && inputRef?.current) {
      discardOnBlur.current = true;
      inputRef.current.blur();
      discardOnBlur.current = false;
    }
  };

  const selectGroup = (group: ContactGroupSuggestion) => {
    if (!group.expandable) return;
    contactGroupRequest.current?.abort();
    const controller = new AbortController();
    contactGroupRequest.current = controller;
    const id = contactGroupKey(group);
    setContactGroup(group);
    setContactGroupLoad({ id, status: "loading", people: [] });
    setView("group");
    onValueChange("");
    void callAction<ContactList>(
      "list-people",
      {
        connectionId: group.connectionId,
        groupResourceName: group.resourceName,
      },
      { method: "GET", signal: controller.signal },
    ).then(
      (result) => {
        if (controller.signal.aborted) return;
        setContactGroupLoad({ id, status: "loaded", people: result.people });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn("Contact group expansion failed.", error);
        setContactGroupLoad({ id, status: "failed", people: [] });
      },
    );
  };

  const backToPeople = () => {
    contactGroupRequest.current?.abort();
    setContactGroup(null);
    setView("people");
  };

  const removeRecent = (email: string) => {
    forgetParticipant(recentsAccount, email);
    setRecents(recentParticipants(recentsAccount));
    inputRef?.current?.focus();
  };

  const rows = useMemo<SuggestMenuRow[]>(
    () =>
      items.map((item, index): SuggestMenuRow => {
        if (item.kind === "recents-heading") {
          return {
            key: "recents-heading",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-section-title calendar-participant-picker-recents-title">
                {t("calendarStudio.recents")}
              </div>
            ),
          };
        }
        if (item.kind === "divider") {
          return {
            key: "divider",
            selectable: false,
            render: () => <div className="calendar-suggest-menu-divider" />,
          };
        }
        if (item.kind === "rooms-link") {
          return {
            key: "rooms-link",
            selectable: true,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <IconBuilding
                  className="calendar-suggest-menu-leading"
                  size={15}
                  aria-hidden="true"
                />
                <span className="calendar-suggest-menu-text">
                  <span className="calendar-suggest-menu-title">
                    {t("calendarStudio.viewRoomsAndResources")}
                  </span>
                </span>
                <IconArrowRight
                  className="calendar-suggest-menu-trailing"
                  size={15}
                  aria-hidden="true"
                />
              </div>
            ),
          };
        }
        if (item.kind === "back") {
          return {
            key: "back",
            selectable: true,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <IconChevronLeft
                  className="calendar-suggest-menu-leading"
                  size={15}
                  aria-hidden="true"
                />
                <span className="calendar-suggest-menu-text">
                  <span className="calendar-suggest-menu-title">
                    {t("calendarStudio.backToSuggestions")}
                  </span>
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "group") {
          return {
            key: `group:${contactGroupKey(item.group)}`,
            selectable: item.group.expandable,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <IconUsers
                  className="calendar-suggest-menu-leading"
                  size={15}
                  aria-hidden="true"
                />
                <span className="calendar-suggest-menu-text">
                  <span className="calendar-suggest-menu-title">
                    <HighlightedText
                      text={item.group.displayName}
                      query={query}
                    />
                  </span>
                  {!item.group.expandable ? (
                    <span className="calendar-suggest-menu-detail">
                      {t("calendarStudio.contactGroupTooLarge")}
                    </span>
                  ) : null}
                </span>
                {item.group.expandable ? (
                  <IconArrowRight
                    className="calendar-suggest-menu-trailing"
                    size={15}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            ),
          };
        }
        if (item.kind === "group-loading") {
          return {
            key: "group-loading",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body" role="status">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.contactGroupLoading")}
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "group-failed") {
          return {
            key: "group-failed",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body" role="alert">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.contactGroupLoadFailed")}
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "group-empty") {
          return {
            key: "group-empty",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.noResults")}
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "group-too-large") {
          return {
            key: "group-too-large",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.contactGroupTooLarge")}
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "no-contacts") {
          return {
            key: "no-contacts",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.contactsUnavailable")}
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "search-failed") {
          return {
            key: "search-failed",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body" role="alert">
                <span className="calendar-suggest-menu-detail">
                  {
                    // i18n-key-ignore
                    t(/* i18n-key-ignore */ "calendarStudio.contactsSearchFailed", {
                      defaultValue:
                        "Could not search contacts. Type a full email address to invite.",
                    })
                  }
                </span>
              </div>
            ),
          };
        }
        if (item.kind === "note") {
          return {
            key: "note",
            selectable: false,
            render: () => (
              <div className="calendar-suggest-menu-body">
                <span className="calendar-suggest-menu-detail">
                  {t("calendarStudio.noRoomsAndResources")}
                </span>
              </div>
            ),
          };
        }
        const suggestion = item.person;
        const avatar =
          initialRecentGuest?.email === suggestion.email
            ? initialRecentGuest.avatar
            : undefined;
        const isRecent = recents.some(
          (entry) =>
            entry.email.toLowerCase() === suggestion.email.toLowerCase(),
        );
        const title = suggestion.displayName || suggestion.email;
        const showEmail =
          Boolean(suggestion.displayName) &&
          suggestion.displayName?.toLowerCase() !==
            suggestion.email.toLowerCase();
        return {
          key: `${index}:${suggestion.email}`,
          selectable: true,
          render: () => (
            <div className="calendar-suggest-menu-body">
              {avatar ? (
                <img
                  className="calendar-suggest-menu-avatar"
                  src={avatar}
                  alt=""
                />
              ) : (
                <span
                  className="calendar-suggest-menu-avatar"
                  aria-hidden="true"
                >
                  {(Array.from(title)[0] ?? "").toUpperCase()}
                </span>
              )}
              <span className="calendar-suggest-menu-text">
                <span className="calendar-suggest-menu-title">
                  <HighlightedText text={title} query={query} />
                </span>
                {showEmail ? (
                  <span className="calendar-suggest-menu-detail">
                    <HighlightedText text={suggestion.email} query={query} />
                  </span>
                ) : null}
              </span>
              {isRecent ? (
                <button
                  type="button"
                  className="calendar-suggest-menu-remove"
                  aria-label={t("calendarStudio.removeRecentSuggestion")}
                  onClick={(event) => {
                    event.stopPropagation();
                    removeRecent(suggestion.email);
                  }}
                >
                  <IconHistory
                    className="calendar-suggest-menu-recent-icon"
                    size={14}
                    aria-hidden="true"
                  />
                  <IconX
                    className="calendar-suggest-menu-remove-icon"
                    size={12}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          ),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialRecentGuest, items, recents, query, t],
  );

  const selectItem = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (item.kind === "person") choose(item.person);
    else if (item.kind === "group") selectGroup(item.group);
    else if (item.kind === "rooms-link") setView("rooms");
    else if (item.kind === "back") backToPeople();
  };

  const menu = useSuggestMenu({
    rows,
    open,
    autoHighlight: query.length > 0,
    onSelect: selectItem,
    onClose: () => {
      setDismissed(true);
      backToPeople();
    },
  });

  const firstRoomRow = items.findIndex((item) => item.kind === "person");
  useEffect(() => {
    if (view === "rooms" && query.length > 0 && firstRoomRow >= 0) {
      menu.setHighlight(firstRoomRow);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, query, firstRoomRow, items]);

  return (
    <div
      ref={anchorRef}
      className={`calendar-event-editor-participant-input${pickerMode && focused ? " calendar-event-editor-participant-input--picker" : ""}`}
    >
      {queryClient ? (
        <ContactListLoader account={recentsAccount} onLoad={setContactList} />
      ) : null}
      {pickerMode ? (
        <div className="calendar-participant-picker-header">
          <button
            type="button"
            className="calendar-participant-picker-back"
            aria-label={t("calendarStudio.backToSuggestions")}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => inputRef?.current?.blur()}
          >
            <IconArrowLeft size={22} aria-hidden="true" />
          </button>
          <div
            role="tablist"
            aria-label={t("calendarStudio.participantsAndRooms")}
            className="calendar-participant-picker-tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view !== "rooms"}
              className="calendar-participant-picker-tab"
              data-selected={view !== "rooms"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => backToPeople()}
            >
              {t("calendarStudio.participants")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "rooms"}
              className="calendar-participant-picker-tab"
              data-selected={view === "rooms"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setView("rooms")}
            >
              {t("calendarStudio.rooms")}
            </button>
          </div>
        </div>
      ) : null}
      {pickerMode ? (
        <IconSearch
          className="calendar-participant-picker-search-icon"
          size={18}
          aria-hidden="true"
        />
      ) : null}
      <Input
        ref={inputRef}
        type="email"
        value={value}
        placeholder={
          pickerMode && (focused || selectedEmails.length > 0)
            ? t("calendarStudio.addParticipant")
            : placeholder
        }
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        autoComplete="off"
        spellCheck={false}
        autoCorrect="off"
        onFocus={() => {
          setPickerMode(isReferencePickerViewport());
          setRecents(recentParticipants(recentsAccount));
          setKnown(knownParticipants(queryClient, selected));
          setDismissed(false);
          backToPeople();
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          backToPeople();
          if (discardOnBlur.current) onValueChange("");
          else commitTyped(value);
          discardOnBlur.current = false;
        }}
        onChange={(change) => {
          const next = change.target.value;
          setDismissed(false);
          const tokens = next.split(TOKEN_DELIMITER).filter(Boolean);
          const complete = tokens.filter((token) => EMAIL_PATTERN.test(token));
          if (TOKEN_DELIMITER.test(next) && complete.length > 0) {
            const seen = new Set(selected);
            let addedAny = false;
            for (const token of complete) {
              const email = token.toLowerCase();
              if (seen.has(email)) continue;
              seen.add(email);
              rememberParticipant(recentsAccount, { email });
              onAdd({ email });
              addedAny = true;
            }
            if (addedAny) setRecents(recentParticipants(recentsAccount));
            onValueChange(
              tokens.filter((token) => !EMAIL_PATTERN.test(token)).join(" "),
            );
            return;
          }
          onValueChange(next);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (menu.handleKeyDown(event)) return;
          // With no menu left to close, Escape leaves the field so the next one closes the editor.
          if (event.key === "Escape") {
            discardOnBlur.current = true;
            event.currentTarget.blur();
            return;
          }
          if (event.key === "Enter") {
            event.preventDefault();
            commitTyped(value);
            discardOnBlur.current = true;
            event.currentTarget.blur();
          }
        }}
      />
      <EventSuggestMenu
        className="calendar-participant-suggest-menu"
        open={open}
        inline={pickerMode}
        anchorRef={anchorRef}
        rows={rows}
        controller={menu}
        onSelect={selectItem}
        width={MENU_WIDTH}
        maxHeight="50vh"
        label={t("calendarStudio.suggestedParticipants")}
      />
    </div>
  );
}
