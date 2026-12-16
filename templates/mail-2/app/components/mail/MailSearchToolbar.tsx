import { useHousePart } from "@agent-native/toolkit/app/house";
import { IconPencil, IconSearch, IconX } from "@tabler/icons-react";
import {
  startTransition,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Dispatch, JSX, ReactElement, SetStateAction } from "react";
import { UNSAFE_DataRouterContext } from "react-router";

import { type InboxThreadsResult } from "../../../shared/inbox-threads";
import { ModStoreButton } from "../mods/ModStore";
import { splitSearchQuery } from "../search/SearchField";
import { Button } from "../ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { MailInboxSelectionHint } from "./MailInboxSelectionHint";
import { PhoneAskAiIconButton, PhoneAskAiPill } from "./PhoneHomeBar";
import type { SearchLabelSuggestion } from "./search-state";
const iconButtonClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

function HeaderTooltip({
  label,
  shortcut,
  children,
}: {
  label: string;
  shortcut: string;
  children: ReactElement;
}) {
  return (
    <TooltipProvider delayDuration={600}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="bottom">
          <span>{label}</span>
          <kbd className="ml-2">{shortcut}</kbd>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function MailSearchToolbar({
  t,
  openCompose,
  composeHintAccount,
  composeDisabled = false,
  searchOpen,
  editorVisible = true,
  toggleSearch,
  showSampleEmptySearchField,
  showSampleSearchTokenUnderlay,
  showCommittedSearchTokenUnderlay,
  queryText,
  searchInput,
  setQueryText,
  setSearchSuggestionsOpen,
  setSearchSuggestionSelected,
  showSampleLabelSearchSuggestions,
  searchSuggestionSelected,
  acceptSearchLabelSuggestion,
  searchLabelSuggestion,
  data,
  connectionError = false,
  clearSearch,
}: {
  t: (key: string, options?: Record<string, unknown>) => string;
  openCompose: (
    to?: string,
    keepThread?: boolean,
    autoFocusRecipient?: boolean,
  ) => void;
  composeDisabled?: boolean;
  composeHintAccount?: string;
  searchOpen: boolean;
  editorVisible?: boolean;
  searchLabel: string;
  toggleSearch: () => void;
  showSampleEmptySearchField: boolean;
  showSampleSearchTokenUnderlay: boolean;
  showCommittedSearchTokenUnderlay: boolean;
  queryText: string;
  searchInput: JSX.Element;
  setQueryText: Dispatch<SetStateAction<string>>;
  setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
  setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
  showSampleLabelSearchSuggestions: boolean;
  searchSuggestionSelected: boolean;
  acceptSearchLabelSuggestion: () => void;
  searchLabelSuggestion: SearchLabelSuggestion | null;
  data: InboxThreadsResult | undefined;
  connectionError?: boolean;
  clearSearch?: (() => void) | undefined;
}): import("react").ReactNode {
  const searchBarPart = useHousePart("search.bar");
  const hintId = useRef(0);
  const [composeHint, setComposeHint] = useState<{
    id: number;
    account: string;
  } | null>(null);
  const [optimisticSearchOpen, setOptimisticSearchOpen] = useState<
    boolean | null
  >(null);
  const composeAfterClose = useRef(false);
  const pendingSearchOpen = useRef<boolean | null>(null);
  const pendingSearchKey = useRef<string | undefined>(undefined);
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const isSearchOpen = optimisticSearchOpen ?? searchOpen;
  if (composeHint && composeHint.account !== composeHintAccount) {
    setComposeHint(null);
  }

  function handleSearchToggle() {
    composeAfterClose.current = false;
    setOptimisticSearchOpen(!isSearchOpen);
    if (pendingSearchOpen.current !== null) {
      const pending = router?.state.navigation.location;
      if (
        router &&
        isSearchOpen &&
        !searchOpen &&
        pendingSearchOpen.current &&
        pending &&
        pending.key === pendingSearchKey.current
      ) {
        const { pathname, search, hash, state } = router.state.location;
        pendingSearchOpen.current = null;
        pendingSearchKey.current = undefined;
        setOptimisticSearchOpen(null);
        setQueryText("");
        setSearchSuggestionsOpen(false);
        setSearchSuggestionSelected(false);
        void router.navigate(
          { pathname, search, hash },
          { replace: true, state },
        );
      }
      return;
    }
    pendingSearchOpen.current = !searchOpen;
    startTransition(() => {
      const previous = router?.state.navigation.location;
      toggleSearch();
      const pending = router?.state.navigation.location;
      if (
        !searchOpen &&
        pending &&
        pending !== previous &&
        pending.pathname === router.state.location.pathname &&
        new URLSearchParams(pending.search).get("search") === "1"
      ) {
        pendingSearchKey.current = pending.key;
      }
    });
  }

  useEffect(() => {
    if (composeDisabled) composeAfterClose.current = false;
    if (pendingSearchOpen.current !== searchOpen) return;
    if (isSearchOpen !== searchOpen) {
      pendingSearchOpen.current = isSearchOpen;
      startTransition(toggleSearch);
      return;
    }
    pendingSearchOpen.current = null;
    pendingSearchKey.current = undefined;
    setOptimisticSearchOpen(null);
    if (composeAfterClose.current) {
      composeAfterClose.current = false;
      openCompose();
    }
  }, [composeDisabled, isSearchOpen, openCompose, searchOpen, toggleSearch]);

  if (isSearchOpen && !editorVisible) return null;
  return (
    <div
      className="mail-inbox-toolbar flex shrink-0 items-center gap-2 pl-2"
      data-inbox-toolbar
    >
      {composeHint && composeHint.account === composeHintAccount && (
        <MailInboxSelectionHint
          t={t}
          request={{
            id: composeHint.id,
            kind: "action",
            shortcut: "C",
            text: t("mail.inbox.composeHint", { key: "__KEY__" }),
          }}
          onDismiss={(id) =>
            setComposeHint((current) => (current?.id === id ? null : current))
          }
        />
      )}
      {!isSearchOpen ? <PhoneAskAiPill /> : null}
      {!isSearchOpen ? <ModStoreButton className={iconButtonClass} /> : null}
      {!isSearchOpen ? (
        <HeaderTooltip label={t("mail.navigation.compose")} shortcut="C">
          <Button
            variant="ghost"
            type="button"
            aria-label={t("mail.navigation.compose")}
            disabled={composeDisabled}
            data-mail-compose
            onClick={(event) => {
              if (event.detail > 0 && composeHintAccount) {
                setComposeHint({
                  id: ++hintId.current,
                  account: composeHintAccount,
                });
              }
              if (pendingSearchOpen.current !== null) {
                composeAfterClose.current = true;
                return;
              }
              openCompose();
            }}
            className={`${iconButtonClass} mail-compose-open-button`}
          >
            <IconPencil aria-hidden="true" className="size-4" />
          </Button>
        </HeaderTooltip>
      ) : null}
      <HeaderTooltip
        label={t(
          isSearchOpen ? "mail.navigation.close" : "mail.navigation.search",
        )}
        shortcut={isSearchOpen ? "esc" : "/"}
      >
        <Button
          variant="ghost"
          type="button"
          aria-label={t(
            isSearchOpen ? "mail.navigation.close" : "mail.navigation.search",
          )}
          onClick={handleSearchToggle}
          className={`${iconButtonClass} mail-inbox-search-toggle`}
        >
          {isSearchOpen ? (
            <IconX aria-hidden="true" className="size-4" />
          ) : (
            <IconSearch aria-hidden="true" className="size-4" />
          )}
        </Button>
      </HeaderTooltip>
      {isSearchOpen ? (
        <div
          {...searchBarPart}
          className={`mail-inbox-search-control flex h-7 w-[170px] items-center gap-1.5 border-b border-border focus-within:border-primary${showSampleEmptySearchField ? " mail-inbox-search-control--empty" : ""}`}
        >
          <IconSearch
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <div
            className={`mail-search-token${showSampleSearchTokenUnderlay ? " mail-search-token--focused" : showCommittedSearchTokenUnderlay ? " mail-search-token--committed" : ""}`}
          >
            {showSampleSearchTokenUnderlay ||
            showCommittedSearchTokenUnderlay ? (
              <div aria-hidden="true" className="mail-search-token-underlay">
                {showCommittedSearchTokenUnderlay ? (
                  splitSearchQuery(queryText).map((segment, index) => (
                    <span
                      key={index}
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
                  <span className="mail-search-token-value">{queryText}</span>
                )}
              </div>
            ) : null}
            {searchInput}
          </div>
          {queryText ? (
            <Button
              variant="ghost"
              type="button"
              aria-label={t("mail.workspace.clearSearch")}
              onClick={() => {
                setQueryText("");
                setSearchSuggestionsOpen(false);
                setSearchSuggestionSelected(false);
                clearSearch?.();
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <IconX aria-hidden="true" className="size-3" />
            </Button>
          ) : null}
        </div>
      ) : null}
      {isSearchOpen ? <PhoneAskAiIconButton /> : null}
      {isSearchOpen ? (
        <Button
          variant="ghost"
          type="button"
          aria-label={t("mail.navigation.close")}
          onClick={handleSearchToggle}
          className={`${iconButtonClass} mail-search-mobile-close hidden max-md:inline-flex`}
        >
          <IconX aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      {isSearchOpen && showSampleLabelSearchSuggestions ? (
        <>
          <span aria-hidden="true" className="mail-search-focus-marker" />
          <div
            id="mail-search-suggestions"
            role="listbox"
            className="mail-search-suggestions"
          >
            <div
              id="mail-search-label-suggestion"
              role="option"
              aria-selected={searchSuggestionSelected}
              className="mail-search-suggestion-row"
              onPointerDown={(event) => event.preventDefault()}
              onClick={acceptSearchLabelSuggestion}
            >
              {searchLabelSuggestion?.text}
            </div>
          </div>
        </>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {connectionError
          ? t("mail.workspace.gmailConnectionCheckFailed")
          : data?.source === "sample"
            ? t("mail.workspace.sampleInbox")
            : data?.connection.status === "connected"
              ? t("mail.workspace.connectedTo", {
                  account: data.connection.accountEmail,
                })
              : data?.connection.status === "selection_required"
                ? t("mail.inbox.chooseGmailAccount")
                : data?.connection.status === "not_connected"
                  ? t("mail.workspace.gmailNotConnected")
                  : data?.connection.status === "needs_reauth"
                    ? t("mail.inbox.needsReconnect")
                    : t("mail.workspace.checkingGmailConnection")}
      </span>
    </div>
  );
}
