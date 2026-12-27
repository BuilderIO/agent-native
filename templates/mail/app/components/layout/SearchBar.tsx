import { trackEvent } from "@agent-native/core/client/analytics";
import { useT } from "@agent-native/core/client/i18n";
import type { ListInboxThreadsResult } from "@shared/inbox-threads";
import type { EmailMessage } from "@shared/types";
import { IconLoader2, IconPin, IconX } from "@tabler/icons-react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  type KeyboardEvent,
} from "react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useContacts,
  type Contact,
  type InfiniteEmails,
} from "@/hooks/use-emails";
import { INBOX_THREADS_QUERY_KEY } from "@/hooks/use-inbox-threads";
import { getActiveDescendantId } from "@/lib/combobox-aria";
import { mailThreadHref } from "@/lib/mail-routes";
import { ensureThread } from "@/lib/thread-cache";
import { groupIntoThreads, type ThreadSummary } from "@/lib/threads";
import { cn } from "@/lib/utils";

const LOCAL_MATCH_LIMIT = 8;
const MIN_REMOTE_QUERY_LENGTH = 3;

interface SearchBarProps {
  onClose: () => void;
  onSaveSearch?: (query: string, name: string) => void | Promise<void>;
  initialQuery?: string;
  autoFocus?: boolean;
  hasActiveSearch?: boolean;
}

export function SearchBar({
  onClose,
  onSaveSearch,
  initialQuery = "",
  autoFocus = true,
  hasActiveSearch = false,
}: SearchBarProps) {
  const t = useT();
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isFocused, setIsFocused] = useState(autoFocus);
  // Suggestions stay dismissed for text whose results already loaded (or
  // that arrived by link/saved search) until the user types or presses
  // ArrowDown again. Focus alone must not reopen them over the results.
  const [dismissed, setDismissed] = useState(
    () => initialQuery.trim().length > 0,
  );
  const [submittedQuery, setSubmittedQuery] = useState("");
  const selectionEngagedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const blurCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastSyncedQueryRef = useRef(initialQuery);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savePending, setSavePending] = useState(false);
  const [localCacheRevision, setLocalCacheRevision] = useState(0);

  const { data: contacts = [] } = useContacts();
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (!("query" in event)) return;
      const queryKey = event.query.queryKey;
      if (
        queryKey[0] === "emails" ||
        (queryKey[0] === INBOX_THREADS_QUERY_KEY[0] &&
          queryKey[1] === INBOX_THREADS_QUERY_KEY[1])
      ) {
        setLocalCacheRevision((revision) => revision + 1);
      }
    });
    setLocalCacheRevision((revision) => revision + 1);
    return unsubscribe;
  }, [queryClient]);

  useEffect(
    () => () => {
      if (blurCloseTimeoutRef.current !== null) {
        clearTimeout(blurCloseTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (initialQuery !== lastSyncedQueryRef.current) {
      lastSyncedQueryRef.current = initialQuery;
      setQuery(initialQuery);
      setDismissed(true);
      selectionEngagedRef.current = false;
    }
  }, [initialQuery]);

  const matchedContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return contacts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, contacts]);

  const localMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const cachedInbox = queryClient.getQueriesData<ListInboxThreadsResult>({
      queryKey: INBOX_THREADS_QUERY_KEY,
    });
    const cached = queryClient.getQueriesData<InfiniteEmails>({
      queryKey: ["emails"],
    });
    const seenThreadIds = new Set<string>();
    const messages: EmailMessage[] = [];
    const addMatchingEmail = (email: EmailMessage) => {
      const threadKey = `${email.accountEmail?.toLowerCase() ?? ""}:${email.threadId || email.id}`;
      if (seenThreadIds.has(threadKey)) return;
      const haystack =
        `${email.subject} ${email.from.name} ${email.from.email} ${email.snippet}`.toLowerCase();
      if (!haystack.includes(q)) return;
      seenThreadIds.add(threadKey);
      messages.push(email);
    };
    for (const [, data] of cachedInbox) {
      for (const email of data?.items ?? []) addMatchingEmail(email);
      for (const emails of Object.values(data?.tabPreviews ?? {})) {
        for (const email of emails) addMatchingEmail(email);
      }
    }
    for (const [, data] of cached) {
      for (const page of data?.pages ?? []) {
        for (const email of page.emails) addMatchingEmail(email);
      }
    }
    const messagesByAccount = new Map<string, EmailMessage[]>();
    for (const email of messages) {
      const accountEmail = email.accountEmail?.toLowerCase() ?? "";
      const accountMessages = messagesByAccount.get(accountEmail) ?? [];
      accountMessages.push(email);
      messagesByAccount.set(accountEmail, accountMessages);
    }
    return [...messagesByAccount.values()]
      .flatMap(groupIntoThreads)
      .sort(
        (a, b) =>
          new Date(b.latestMessage.date).getTime() -
          new Date(a.latestMessage.date).getTime(),
      )
      .slice(0, LOCAL_MATCH_LIMIT);
  }, [query, queryClient, localCacheRevision]);

  const remoteSearchPending =
    useIsFetching({ queryKey: ["emails", "all", query.trim()] }) > 0;

  const showLocalResults = isFocused && query.trim().length >= 2;
  const showDropdown =
    isFocused && !dismissed && (matchedContacts.length > 0 || showLocalResults);

  // Read the results query itself: right after submitting, nothing is being
  // fetched yet, so "not fetching" would close the panel before results load.
  const remoteSearchSettled = queryClient
    .getQueryCache()
    .findAll({ queryKey: ["emails", "all", query.trim()] })
    .some((result) => result.state.status !== "pending");

  // Close the panel once the results for the submitted text have loaded,
  // unless the user already moved onto a suggestion with the arrow keys.
  useEffect(() => {
    if (!submittedQuery || submittedQuery !== query.trim()) return;
    if (!remoteSearchSettled) return;
    if (selectionEngagedRef.current || selectedIndex >= 0) return;
    setDismissed(true);
  }, [submittedQuery, query, remoteSearchSettled, selectedIndex]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [matchedContacts.length, localMatches.length]);

  const executeSearch = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      if (trimmed && trimmed !== lastSyncedQueryRef.current) {
        trackEvent("mail_search_submitted", {
          app_name: "mail",
          template_name: "mail",
          query_length_bucket:
            trimmed.length <= 2
              ? "1_2"
              : trimmed.length <= 10
                ? "3_10"
                : "11_plus",
        });
        lastSyncedQueryRef.current = trimmed;
        setSubmittedQuery(trimmed);
        void navigate(`/all?q=${encodeURIComponent(trimmed)}`);
      }
    },
    [navigate],
  );

  const cancelScheduledSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = undefined;
  }, []);

  const selectContact = useCallback(
    (contact: Contact) => {
      cancelScheduledSearch();
      const q = contact.email;
      trackEvent("mail_search_result_selected", {
        app_name: "mail",
        template_name: "mail",
        result_type: "contact",
      });
      setQuery(q);
      setDismissed(true);
      lastSyncedQueryRef.current = q;
      void navigate(`/all?q=${encodeURIComponent(q)}`);
      inputRef.current?.blur();
    },
    [cancelScheduledSearch, navigate],
  );

  const selectThread = useCallback(
    (thread: ThreadSummary) => {
      cancelScheduledSearch();
      setDismissed(true);
      lastSyncedQueryRef.current = query.trim();
      const email = thread.latestMessage;
      const targetThreadId = email.threadId || email.id;
      trackEvent("mail_search_result_selected", {
        app_name: "mail",
        template_name: "mail",
        result_type: "thread",
      });
      void ensureThread(targetThreadId, email.accountEmail).catch(() => {});
      void navigate(
        mailThreadHref(
          "all",
          targetThreadId,
          new URLSearchParams(),
          email.accountEmail,
        ),
      );
      inputRef.current?.blur();
    },
    [cancelScheduledSearch, navigate, query],
  );

  useEffect(() => {
    cancelScheduledSearch();
    const q = query.trim();
    if (q.length >= MIN_REMOTE_QUERY_LENGTH) {
      debounceRef.current = setTimeout(() => {
        debounceRef.current = undefined;
        executeSearch(q);
      }, 400);
    }
    return () => {
      cancelScheduledSearch();
    };
  }, [query, cancelScheduledSearch, executeSearch]);

  const combinedMatchCount = matchedContacts.length + localMatches.length;

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (dismissed) {
        setDismissed(false);
        if (combinedMatchCount > 0) {
          selectionEngagedRef.current = true;
          setSelectedIndex(0);
        }
      } else if (showDropdown) {
        const next = Math.min(selectedIndex + 1, combinedMatchCount - 1);
        if (next >= 0) selectionEngagedRef.current = true;
        setSelectedIndex(next);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (showDropdown) {
        const next = Math.max(selectedIndex - 1, -1);
        if (next >= 0) selectionEngagedRef.current = true;
        setSelectedIndex(next);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < matchedContacts.length) {
        selectContact(matchedContacts[selectedIndex]);
      } else if (selectedIndex >= matchedContacts.length) {
        const thread = localMatches[selectedIndex - matchedContacts.length];
        if (thread) selectThread(thread);
      } else if (query.trim().length >= MIN_REMOTE_QUERY_LENGTH) {
        executeSearch(query);
        setDismissed(true);
        inputRef.current?.blur();
      } else if (localMatches[0]) {
        selectThread(localMatches[0]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (showDropdown) {
        setDismissed(true);
      } else {
        setQuery("");
        onClose();
      }
    }
  };

  useEffect(() => {
    if (selectedIndex < 0 || !listRef.current) return;
    const items = listRef.current.querySelectorAll("[data-search-item]");
    items[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const highlight = (text: string, q: string) => {
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span className="font-semibold text-foreground">
          {text.slice(idx, idx + q.length)}
        </span>
        {text.slice(idx + q.length)}
      </>
    );
  };

  const handleClear = useCallback(() => {
    setQuery("");
    lastSyncedQueryRef.current = "";
    onClose();
  }, [onClose]);

  const handleSaveSearch = useCallback(() => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery || !onSaveSearch) return;
    setSaveError("");
    setSaveName(trimmedQuery);
    setSaveDialogOpen(true);
  }, [onSaveSearch, query]);

  const submitSavedSearch = useCallback(async () => {
    const trimmedQuery = query.trim();
    const trimmedName = saveName.trim();
    if (!trimmedQuery || !trimmedName || !onSaveSearch || savePending) return;
    setSaveError("");
    setSavePending(true);
    try {
      await onSaveSearch(trimmedQuery, trimmedName);
      setSaveDialogOpen(false);
      setSaveName("");
    } catch (error) {
      setSaveError(
        error instanceof Error && error.message
          ? error.message
          : t("mail.search.saveAsTabFailed"),
      );
    } finally {
      setSavePending(false);
    }
  }, [onSaveSearch, query, saveName, savePending, t]);

  return (
    <div className="relative flex items-center gap-1.5">
      <Popover open={showDropdown}>
        <PopoverAnchor asChild>
          <div
            className={cn(
              "relative flex items-center rounded bg-accent/80 focus-within:ring-1 focus-within:ring-primary/40",
              hasActiveSearch ? "w-56 sm:w-64" : "w-40 sm:w-48",
            )}
          >
            <input
              ref={inputRef}
              id="mail-search"
              data-mail-search
              role="combobox"
              aria-label={t("mail.search.label")}
              aria-autocomplete="list"
              aria-controls={
                showDropdown ? "mail-search-suggestions" : undefined
              }
              aria-expanded={showDropdown}
              aria-activedescendant={getActiveDescendantId(
                "mail-search-suggestion-",
                showDropdown,
                selectedIndex,
                combinedMatchCount,
              )}
              autoFocus={autoFocus}
              value={query}
              onChange={(e) => {
                selectionEngagedRef.current = false;
                setDismissed(false);
                setQuery(e.target.value);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (blurCloseTimeoutRef.current !== null) {
                  clearTimeout(blurCloseTimeoutRef.current);
                  blurCloseTimeoutRef.current = null;
                }
                setIsFocused(true);
              }}
              onBlur={(e) => {
                if (
                  e.relatedTarget &&
                  (e.relatedTarget as HTMLElement).closest(
                    "[data-search-dropdown]",
                  )
                ) {
                  return;
                }
                setIsFocused(false);
                if (hasActiveSearch || query.trim()) return;
                blurCloseTimeoutRef.current = setTimeout(() => {
                  blurCloseTimeoutRef.current = null;
                  onClose();
                }, 100);
              }}
              placeholder={t("mail.search.placeholder")}
              className={cn(
                "h-8 sm:h-7 flex-1 min-w-0 bg-transparent border-none px-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/60 outline-none",
                hasActiveSearch && "font-medium",
              )}
            />
            {hasActiveSearch && onSaveSearch && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("mail.search.saveAsTab")}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleSaveSearch}
                    className="flex h-5 w-5 me-1 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent"
                  >
                    <IconPin className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("mail.search.saveAsTab")}</TooltipContent>
              </Tooltip>
            )}
            {(hasActiveSearch || query) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("mail.search.clear")}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleClear();
                    }}
                    onClick={(e) => {
                      if (e.detail === 0) handleClear();
                    }}
                    className="flex h-5 w-5 me-1 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent"
                  >
                    <IconX className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("mail.search.clear")}</TooltipContent>
              </Tooltip>
            )}
          </div>
        </PopoverAnchor>

        {/* Contact + instant local-match suggestions dropdown */}
        {showDropdown && (
          <PopoverContent
            align="end"
            data-search-dropdown
            id="mail-search-suggestions"
            role="listbox"
            ref={listRef}
            side="bottom"
            sideOffset={4}
            onOpenAutoFocus={(event) => event.preventDefault()}
            className="w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg p-0"
          >
            {matchedContacts.map((contact, i) => (
              <button
                key={contact.email}
                data-contact-item
                data-search-item
                id={`mail-search-suggestion-${i}`}
                role="option"
                aria-selected={i === selectedIndex}
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectContact(contact);
                }}
                onMouseEnter={() => setSelectedIndex(i)}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2 text-start text-[13px]",
                  i === selectedIndex && "bg-accent",
                )}
              >
                <span
                  data-an-mask
                  className="min-w-0 flex-1 truncate text-foreground/90"
                >
                  {highlight(contact.name || contact.email, query.trim())}
                </span>
                {contact.name && (
                  <span
                    data-an-mask
                    className="shrink-0 text-muted-foreground text-xs"
                  >
                    {highlight(contact.email, query.trim())}
                  </span>
                )}
              </button>
            ))}

            {showLocalResults && localMatches.length > 0 && (
              <div
                className={cn(
                  "border-border/60",
                  matchedContacts.length > 0 && "border-t",
                )}
              >
                <div className="px-3 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground/70">
                  {t("mail.search.localResults")}
                </div>
                {localMatches.map((thread, i) => {
                  const combinedIndex = matchedContacts.length + i;
                  const email = thread.latestMessage;
                  return (
                    <button
                      key={email.threadId || email.id}
                      data-search-item
                      id={`mail-search-suggestion-${combinedIndex}`}
                      role="option"
                      aria-selected={combinedIndex === selectedIndex}
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectThread(thread);
                      }}
                      onMouseEnter={() => setSelectedIndex(combinedIndex)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2 text-start text-[13px]",
                        combinedIndex === selectedIndex && "bg-accent",
                      )}
                    >
                      <span
                        data-an-mask
                        className="min-w-0 flex-1 truncate text-foreground/90"
                      >
                        {highlight(
                          email.subject || email.from.name,
                          query.trim(),
                        )}
                      </span>
                      <span
                        data-an-mask
                        className="shrink-0 truncate max-w-[35%] text-muted-foreground text-xs"
                      >
                        {email.from.name || email.from.email}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {showLocalResults && remoteSearchPending && (
              <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2 text-[12px] text-muted-foreground">
                <IconLoader2 className="h-3 w-3 animate-spin" />
                {t("mail.search.searchingGmail")}
              </div>
            )}
          </PopoverContent>
        )}
      </Popover>

      <Dialog
        open={saveDialogOpen}
        onOpenChange={(open) => {
          setSaveDialogOpen(open);
          if (!open) {
            setSaveName("");
            setSaveError("");
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("mail.search.saveAsTab")}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submitSavedSearch();
            }}
            className="space-y-3"
          >
            <label className="text-[12px] text-muted-foreground">
              {t("mail.search.saveAsTabPrompt")}
              <Input
                autoFocus
                value={saveName}
                onChange={(event) => setSaveName(event.target.value)}
                className="mt-1.5"
              />
            </label>
            {saveError && (
              <p role="alert" className="text-[12px] text-destructive">
                {saveError}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSaveDialogOpen(false)}
              >
                {t("mail.compose.cancel")}
              </Button>
              <Button type="submit" disabled={!saveName.trim() || savePending}>
                {t("mail.integrations.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
