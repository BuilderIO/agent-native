import { useCallback, useContext, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import {
  UNSAFE_DataRouterContext,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";

import {
  isPublishableMailSearchQuery,
  mailSearchBlankHref,
  mailSearchExitHref,
  mailSearchHref,
  readMailSearchPath,
} from "../components/mail/mail-workspace-route";

type SearchScope = {
  key: string;
  pathname: string;
  account: string;
  kind: "search" | "none" | "invalid";
  workspaceSearchOpen: boolean;
};

const SEARCH_DRAFT_PREFIX = "mail-2.search-draft:";

type SearchDraftRead =
  | { status: "stored"; query: string }
  | { status: "absent" }
  | { status: "unavailable" };

function readSearchDraft(scopeKey: string): SearchDraftRead {
  if (typeof window === "undefined") return { status: "absent" };
  try {
    const query = window.sessionStorage.getItem(
      `${SEARCH_DRAFT_PREFIX}${scopeKey}`,
    );
    return query === null ? { status: "absent" } : { status: "stored", query };
  } catch (error) {
    console.warn("Could not read the mail search draft", error);
    return { status: "unavailable" };
  }
}

function writeSearchDraft(scopeKey: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    if (value)
      window.sessionStorage.setItem(`${SEARCH_DRAFT_PREFIX}${scopeKey}`, value);
    else window.sessionStorage.removeItem(`${SEARCH_DRAFT_PREFIX}${scopeKey}`);
  } catch (error) {
    console.warn("Could not persist the mail search draft", error);
  }
}

function adoptsAccount(
  previous: SearchScope | null,
  pathname: string,
  accountHint: string,
): boolean {
  return (
    previous !== null &&
    previous.pathname === pathname &&
    previous.account === "" &&
    accountHint !== ""
  );
}

/**
 * Wires the canonical `/search/<encoded query>` path to workspace search state.
 *
 * The effective query is derived synchronously from the location, so the first
 * render after a route transition (direct load, reload, back/forward, or an
 * account-only change) already carries the committed query or the cleared
 * workspace state. That keeps a stale draft from starting a provider/list
 * request before React effects run. `restore` runs after the render commits and
 * is expected to write the draft field and the existing provider request.
 *
 * A stable committed route leaves typing alone: when the scope key does not
 * change, the effective query is the draft query and the existing debounced
 * provider preview continues to work. Only a submit publishes the path.
 */
export function useMailSearchPathState(input: {
  restore: (query: string) => void;
  draftQuery?: string;
}) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const navigate = useNavigate();
  const restoreRef = useRef(input.restore);
  restoreRef.current = input.restore;
  const draftQuery = input.draftQuery ?? "";
  const searchPath = readMailSearchPath(location.pathname);
  const committedQuery = searchPath.kind === "search" ? searchPath.query : "";
  const workspaceSearchOpen =
    new URLSearchParams(location.search).get("search") === "1";
  const accountHint = new URLSearchParams(location.search).get("account") ?? "";
  const scopeKey = `${location.pathname}\u0000${accountHint}`;
  const lastScope = useRef<SearchScope | null>(null);
  const previousScope = lastScope.current;
  // The remembered mailbox is written into the URL once its connection check
  // returns, which can land after the user has started typing. Moving from "no
  // account yet" to the resolved one is not a mailbox switch and must keep the
  // draft.
  const pendingScope =
    previousScope?.key !== scopeKey &&
    !adoptsAccount(previousScope, location.pathname, accountHint);
  const restoring = pendingScope;
  const effectiveQueryText = pendingScope ? committedQuery : draftQuery;

  useLayoutEffect(() => {
    const previous = lastScope.current;
    const keyChanged = previous?.key !== scopeKey;
    const searchFlagChanged =
      previous !== null && previous.workspaceSearchOpen !== workspaceSearchOpen;
    if (!keyChanged && !searchFlagChanged) return;
    lastScope.current = {
      key: scopeKey,
      pathname: location.pathname,
      account: accountHint,
      kind: searchPath.kind,
      workspaceSearchOpen,
    };
    if (!keyChanged) {
      if (
        previous.workspaceSearchOpen &&
        !workspaceSearchOpen &&
        searchPath.kind !== "search"
      ) {
        // Browser Back leaves the open search field: clear the live query for
        // the list it returns to, but keep the stored draft so Forward can
        // restore it. An explicit push or replace close discards the draft.
        if (navigationType !== "POP") writeSearchDraft(scopeKey, "");
        restoreRef.current("");
        return;
      }
      if (
        !previous.workspaceSearchOpen &&
        workspaceSearchOpen &&
        searchPath.kind !== "search" &&
        navigationType === "POP"
      ) {
        const storedDraft = readSearchDraft(scopeKey);
        if (storedDraft.status === "stored")
          restoreRef.current(storedDraft.query);
      }
      return;
    }
    if (adoptsAccount(previous, location.pathname, accountHint)) return;
    if (searchPath.kind === "search") {
      restoreRef.current(committedQuery);
      return;
    }
    const accountChanged =
      previous !== null && previous.account !== accountHint;
    if (previous?.kind === "search" || accountChanged) {
      restoreRef.current("");
      return;
    }
    if (workspaceSearchOpen) {
      const storedDraft = readSearchDraft(scopeKey);
      if (storedDraft.status === "stored")
        restoreRef.current(storedDraft.query);
    }
  }, [
    scopeKey,
    location.pathname,
    accountHint,
    searchPath.kind,
    committedQuery,
    workspaceSearchOpen,
    navigationType,
  ]);

  useLayoutEffect(() => {
    if (pendingScope || searchPath.kind === "search" || !workspaceSearchOpen)
      return;
    writeSearchDraft(scopeKey, draftQuery);
  }, [
    pendingScope,
    scopeKey,
    workspaceSearchOpen,
    searchPath.kind,
    draftQuery,
  ]);

  const clearToBlankSearch = useCallback(
    (clearListFilters = false) => {
      if (searchPath.kind !== "search") return;
      const params = new URLSearchParams(location.search);
      if (clearListFilters) params.delete("filters");
      const href = mailSearchBlankHref(params.toString());
      if (`${location.pathname}${location.search}` === href) {
        restoreRef.current("");
        return;
      }
      void navigate(href, {
        replace: true,
        state: location.state,
      });
    },
    [
      navigate,
      location.pathname,
      location.search,
      location.state,
      searchPath.kind,
    ],
  );

  const publishSearch = useCallback(
    (
      query: string,
      threadId?: string,
      clearListFilters = false,
      scope: "current" | "mailbox" = "current",
    ): "published" | "unchanged" | "rejected" => {
      const trimmed = query.replace(/[\t\n\r\v\f]+/g, " ").trim();
      if (!trimmed) {
        clearToBlankSearch(clearListFilters);
        return "published";
      }
      // An invalid submitted query stays in the current field/form and on the
      // current URL so the existing provider error/retry surface can show it;
      // a valid correction publishes the canonical path.
      if (!isPublishableMailSearchQuery(trimmed)) return "rejected";
      writeSearchDraft(scopeKey, trimmed);
      const params = new URLSearchParams(location.search);
      if (clearListFilters) params.delete("filters");
      if (scope === "mailbox") params.delete("folder");
      const resubmitted =
        searchPath.kind === "search" &&
        searchPath.threadId === undefined &&
        threadId === undefined &&
        trimmed === committedQuery;
      const href = mailSearchHref({
        query: trimmed,
        search: params.toString(),
        threadId,
        selectedId: resubmitted
          ? (params.get("selected") ?? undefined)
          : undefined,
      });
      const current = `${location.pathname}${location.search}`;
      if (resubmitted) {
        if ((clearListFilters || scope === "mailbox") && current !== href) {
          void navigate(href, {
            replace: true,
            state: location.state,
          });
        }
        restoreRef.current(trimmed);
        return "unchanged";
      }
      if (current === href) {
        restoreRef.current(trimmed);
        return "unchanged";
      }
      // A submit is a new destination, so it pushes history: back returns to
      // the previous search or workspace, which restores from its own URL.
      // The first submit from the open search field upgrades that field's own
      // entry (`?search=1`), so back lands on the list the search began from.
      const upgradesOpenField =
        searchPath.kind !== "search" &&
        new URLSearchParams(location.search).get("search") === "1";
      flushSync(() => {
        void navigate(href, {
          replace: upgradesOpenField,
          state: {
            ...location.state,
            mailBackStack: true,
            mailSearchFocusRequest: crypto.randomUUID(),
          },
        });
      });
      return "published";
    },
    [
      navigate,
      location.pathname,
      location.search,
      location.state,
      searchPath,
      committedQuery,
      clearToBlankSearch,
      scopeKey,
    ],
  );

  const exitSearch = useCallback(
    (dismissResult = false) => {
      const current = router?.state.location ?? location;
      const path = readMailSearchPath(current.pathname);
      if (path.kind !== "search") return;
      const resultId = dismissResult ? path.threadId : undefined;
      const href = resultId
        ? mailSearchHref({
            query: path.query,
            search: current.search,
            accountEmail: path.accountEmail,
            selectedId: resultId,
          })
        : mailSearchExitHref(current.search);
      void navigate(href, {
        replace: Boolean(resultId) || path.query.length === 0,
        state: current.state,
      });
    },
    [navigate, location, router],
  );

  return {
    searchPath,
    committedQuery,
    effectiveQueryText,
    restoring,
    publishSearch,
    exitSearch,
    clearToBlankSearch,
  };
}
