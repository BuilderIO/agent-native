import {
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  UNSAFE_DataRouterContext,
  useLocation,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router";

import {
  isPublishableMailSearchQuery,
  mailSearchExitHref,
  mailSearchHref,
  readMailSearchPath,
} from "./mail-workspace-route";

type BrowserRouteLocation = {
  pathname: string;
  search: string;
  hash: string;
};

export function resolveWorkspaceNavigationLocation(
  location: ReturnType<typeof useLocation>,
  browserLocation: BrowserRouteLocation | null,
) {
  if (
    !browserLocation ||
    (location.pathname === browserLocation.pathname &&
      location.search === browserLocation.search &&
      location.hash === browserLocation.hash)
  )
    return location;
  return { ...location, ...browserLocation };
}

export function useWorkspaceNavigation() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  const pendingPath = navigation.location
    ? readMailSearchPath(navigation.location.pathname)
    : null;
  const openingSearchResult =
    pendingPath?.kind === "search" && pendingPath.threadId !== undefined;
  const [browserLocation, setBrowserLocation] = useState<
    (BrowserRouteLocation & { routerKey: string }) | null
  >(null);
  const routeLocation = useMemo(
    () =>
      resolveWorkspaceNavigationLocation(
        location,
        browserLocation?.routerKey === location.key
          ? {
              pathname: browserLocation.pathname,
              search: browserLocation.search,
              hash: browserLocation.hash,
            }
          : null,
      ),
    [location, browserLocation],
  );
  const routeSearchParams = useMemo(
    () =>
      routeLocation === location
        ? searchParams
        : new URLSearchParams(routeLocation.search),
    [location, routeLocation, searchParams],
  );
  const [optimisticSearch, setOptimisticSearch] = useState<{
    fromKey: string;
    params: URLSearchParams;
  } | null>(null);
  const activeOptimisticSearch =
    optimisticSearch?.fromKey === location.key && routeLocation === location
      ? optimisticSearch
      : null;
  const effectiveSearchParams =
    activeOptimisticSearch?.params ?? routeSearchParams;
  useEffect(() => {
    if (optimisticSearch && !activeOptimisticSearch)
      setOptimisticSearch((current) =>
        current === optimisticSearch ? null : current,
      );
  }, [optimisticSearch, activeOptimisticSearch]);
  useLayoutEffect(() => {
    const onPopState = () => {
      setBrowserLocation({
        routerKey: location.key,
        pathname: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [location.key]);
  useEffect(() => {
    if (browserLocation && browserLocation.routerKey !== location.key)
      setBrowserLocation(null);
  }, [browserLocation, location.key]);
  // Two updates in one tick (a move, then the focus handler it triggers) must
  // build on each other; the router's functional form only sees the params of
  // the last render, so the second would drop the first's `thread`.
  const latestParams = useRef(routeSearchParams);
  const pendingPush = useRef<"search" | "compose" | null>(null);
  const pendingParams = useMemo(
    () =>
      navigation.location && new URLSearchParams(navigation.location.search),
    [navigation.location],
  );
  // Adopted at commit, before any child effect writes: a render React later
  // discards (a suspended transition) carries older params and must not rewind
  // the chain, or the next update drops what an earlier one just wrote.
  useLayoutEffect(() => {
    const opening = pendingPush.current;
    if (opening && pendingParams?.get(opening) === "1") return;
    const current = router?.state.location;
    if (
      current &&
      current.key !== location.key &&
      current.search !== routeLocation.search
    )
      return;
    latestParams.current = effectiveSearchParams;
    pendingPush.current = null;
  }, [pendingParams, effectiveSearchParams, router, routeLocation]);
  const canMoveBackStack = Boolean(routeLocation.state?.mailBackStack);
  const updateParams = useCallback(
    (
      updates: Record<string, string | null>,
      replace = true,
      searchQuery?: string,
      flushSync = false,
      extraState?: Record<string, unknown>,
    ) => {
      if (
        openingSearchResult &&
        replace &&
        searchQuery === undefined &&
        Object.hasOwn(updates, "selected") &&
        Object.keys(updates).length === 1
      )
        return;
      const applyUpdates = (previous: URLSearchParams) => {
        const next = new URLSearchParams(previous);
        if (Object.hasOwn(updates, "thread")) {
          next.delete("threadId");
          next.delete("preserveUnread");
        }
        // Entering search clears the contact pane unless the caller names the
        // selection, so a stale row's contact never fronts the results.
        if (
          updates.search === "1" &&
          !previous.has("search") &&
          !Object.hasOwn(updates, "selected")
        )
          next.delete("selected");
        for (const [key, value] of Object.entries(updates)) {
          if (value === null || value === "") next.delete(key);
          else next.set(key, value);
        }
        if (
          !Object.hasOwn(updates, "cv") &&
          (["account", "split", "folder"].some((key) =>
            Object.hasOwn(updates, key),
          ) ||
            updates.search === "1" ||
            updates.destination === "calendar")
        )
          next.delete("cv");
        next.delete("q");
        latestParams.current = next;
        return next;
      };
      const baseState =
        routeLocation.state && typeof routeLocation.state === "object"
          ? { ...(routeLocation.state as Record<string, unknown>) }
          : {};
      if (!extraState || !Object.hasOwn(extraState, "mailOverlayPushed")) {
        delete baseState.mailOverlayPushed;
      }
      const clearsThread = updates.thread === null || updates.thread === "";
      const opensThread =
        !replace &&
        typeof updates.thread === "string" &&
        updates.thread !== "" &&
        !latestParams.current.get("thread");
      // Opening a conversation is the reader's next action, not background
      // work: commit its route in this task instead of letting the inbox sync
      // hold the thread pane behind its queued writes.
      const flushRoute = flushSync || opensThread;
      const backStackBefore =
        replace && typeof baseState.mailBackStackBefore === "boolean"
          ? baseState.mailBackStackBefore
          : undefined;
      delete baseState.mailBackStackBefore;
      const keptBackStackBefore = opensThread
        ? canMoveBackStack
        : clearsThread
          ? undefined
          : backStackBefore;
      // A late default account can land between the user's first tap and
      // the route commit. Carry that push through so Back returns to the list.
      const opening = pendingPush.current;
      const continuesPush =
        opening &&
        pendingParams?.get(opening) === "1" &&
        searchQuery === undefined &&
        !Object.hasOwn(updates, opening);
      // History can already contain the pushed entry while React is still
      // rendering its loader. Replace it then, or Back opens Compose again.
      const replaceEntry =
        replace &&
        (!continuesPush || router?.state.navigation.state === "idle");
      const options = {
        replace: replaceEntry,
        state: {
          ...baseState,
          ...extraState,
          ...(keptBackStackBefore === undefined
            ? {}
            : { mailBackStackBefore: keptBackStackBefore }),
          mailBackStack:
            (clearsThread ? backStackBefore : undefined) ??
            (!replaceEntry || !!continuesPush || canMoveBackStack),
        },
      };
      if (searchQuery !== undefined) {
        const query = searchQuery.trim();
        if (!isPublishableMailSearchQuery(query)) return;
        void navigate(
          mailSearchHref({
            query,
            search: applyUpdates(latestParams.current).toString(),
          }),
          options,
        );
        return;
      }
      const path = readMailSearchPath(routeLocation.pathname);
      const closesSearch = updates.search === null || updates.search === "";
      const closesTail =
        path.kind === "search" &&
        path.threadId !== undefined &&
        (updates.thread === null || updates.thread === "");
      if (
        path.kind === "search" &&
        (opensThread || closesSearch || closesTail)
      ) {
        const viewed = latestParams.current.get("thread") ?? path.threadId;
        const listParams = new URLSearchParams(latestParams.current);
        const next = applyUpdates(latestParams.current);
        if (
          opensThread &&
          path.threadId === undefined &&
          typeof window !== "undefined"
        ) {
          const opened = next.get("thread");
          if (opened) {
            listParams.set("selected", opened);
            window.history.replaceState(
              window.history.state,
              "",
              `${window.location.pathname}${
                listParams.size ? `?${listParams}` : ""
              }`,
            );
          }
        }
        if (path.accountEmail && !Object.hasOwn(updates, "account"))
          next.set("account", path.accountEmail);
        // A search-only close keeps an open conversation. An explicit thread
        // clear also removes its path tail, so closing cannot reopen an old ID.
        if (
          closesSearch &&
          !Object.hasOwn(updates, "thread") &&
          !next.has("thread") &&
          !next.has("threadId") &&
          path.threadId
        )
          next.set("thread", path.threadId);
        const href = closesSearch
          ? mailSearchExitHref(next.toString())
          : opensThread
            ? mailSearchHref({
                query: path.query,
                search: next.toString(),
                threadId: next.get("thread") ?? undefined,
              })
            : mailSearchHref({
                query: path.query,
                search: next.toString(),
                selectedId:
                  next.get("selected") ??
                  (Object.hasOwn(updates, "selected") ? undefined : viewed),
              });
        void navigate(href, options);
        return;
      }
      const before = latestParams.current.toString();
      const next = applyUpdates(latestParams.current);
      // Restoring focus to a row re-asserts the params already in the URL; a
      // replace to the rendered location would cancel the navigation another
      // caller just started (the palette's Settings commands).
      if (replace && next.toString() === before) return;
      if (!continuesPush) {
        pendingPush.current =
          !replace && updates.search === "1"
            ? "search"
            : !replace && updates.compose === "1"
              ? "compose"
              : null;
      }
      if (
        flushRoute &&
        ((Object.keys(updates).length === 1 &&
          Object.hasOwn(updates, "selected")) ||
          (clearsThread &&
            (typeof updates.split === "string" ||
              updates.compose === null ||
              updates.compose === "1")))
      ) {
        // A transition here would wait behind the remaining inbox work.
        setOptimisticSearch({
          fromKey: router?.state.location.key ?? routeLocation.key,
          params: next,
        });
      } else if (Object.hasOwn(updates, "thread")) {
        const fromKey = router?.state.location.key ?? routeLocation.key;
        startTransition(() => setOptimisticSearch({ fromKey, params: next }));
      }
      setSearchParams(next, { ...options, flushSync: flushRoute });
    },
    [
      setSearchParams,
      routeLocation,
      canMoveBackStack,
      navigate,
      pendingParams,
      router,
      openingSearchResult,
    ],
  );

  return {
    searchParams: effectiveSearchParams,
    location: routeLocation,
    navigate,
    canMoveBackStack,
    updateParams,
    isNavigating: navigation.state !== "idle",
  };
}
