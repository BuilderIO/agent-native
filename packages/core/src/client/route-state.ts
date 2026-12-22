import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Context,
} from "react";
import * as ReactRouter from "react-router";
import {
  UNSAFE_DataRouterStateContext,
  resolvePath,
  useLocation,
  useNavigate,
  type Location,
  type NavigateOptions,
} from "react-router";

import { isWorkspaceAppPath } from "./api-path.js";
import {
  compareAndSetClientAppState,
  deleteClientAppState,
  readClientAppState,
  registerBeforeAgentTurnFlush,
  setClientAppState,
} from "./application-state.js";
import {
  getBrowserTabId,
  isBrowserTabIdForCurrentDocument,
} from "./browser-tab-id.js";
import { useBrowserTabUse } from "./browser-tab-use.js";
import {
  navigateWithAgentChatViewTransition,
  type AgentChatViewTransitionOptions,
} from "./chat-view-transition.js";
import { postScreenSettled } from "./screen-settled.js";
import {
  currentSessionScope,
  subscribeSessionScope,
} from "./session-identity.js";
import { useSyncStreamConnected } from "./sync-stream-state.js";
import { useChangeVersions } from "./use-change-version.js";
import { postAgentNativeWorkspaceAppRoute } from "./workspace-app-navigation.js";

const SAFE_BROWSER_TAB_ID_RE = /^[A-Za-z0-9_-]{1,96}$/;

export interface SemanticNavigationCommandEnvelope<NavigateCommand> {
  key: string;
  command: NavigateCommand;
}

export interface UseSemanticNavigationStateOptions<
  NavigationState,
  NavigateCommand = NavigationState,
> {
  state: NavigationState | null | undefined;
  navigationKeys?: readonly string[];
  commandKeys?: readonly string[];
  browserTabId?: string;
  commandQueryKey?: QueryKey;
  requestSource?: string;
  commandRefetchInterval?: number | false;
  beforeCommandRead?: (signal: AbortSignal) => Promise<void>;
  enabled?: boolean;
  keepalive?: boolean;
  writeDebounceMs?: number;
  getCommandDedupKey?: (command: NavigateCommand) => string;
  onCommand: (command: NavigateCommand, key: string) => void | Promise<void>;
  onError?: (error: unknown) => void;
}

export interface UseSemanticNavigationStateResult<
  NavigationState,
  NavigateCommand = NavigationState,
> {
  navigationState: NavigationState | null;
  command:
    | SemanticNavigationCommandEnvelope<NavigateCommand>
    | null
    | undefined;
  commandQueryKey: QueryKey;
  clearCommand: () => Promise<void>;
}

export interface AgentRouteLocation {
  pathname: string;
  search: string;
  hash: string;
  searchParams: URLSearchParams;
  location: Location;
}

export interface WorkspaceAppRouteTarget {
  type: "workspace-app";
  path: string;
}

export type AgentRouteTarget = string | WorkspaceAppRouteTarget;

export interface UseAgentRouteStateOptions<
  NavigationState,
  NavigateCommand = NavigationState,
> {
  getNavigationState: (
    location: AgentRouteLocation,
  ) => NavigationState | null | undefined;
  getCommandPath: (
    command: NavigateCommand,
  ) => AgentRouteTarget | null | undefined;
  navigationKey?: string;
  commandKey?: string;
  browserTabId?: string;
  requestSource?: string;
  writeGlobalNavigation?: boolean;
  readGlobalCommandFallback?: boolean;
  commandQueryKey?: QueryKey;
  refetchInterval?: number | false;
  beforeCommandRead?: (signal: AbortSignal) => Promise<void>;
  enabled?: boolean;
  keepalive?: boolean;
  writeDebounceMs?: number;
  getCommandDedupKey?: (command: NavigateCommand) => string;
  navigateOptions?:
    | NavigateOptions
    | ((command: NavigateCommand) => NavigateOptions | undefined);
  agentChatViewTransition?:
    | boolean
    | AgentChatViewTransitionOptions
    | ((
        command: NavigateCommand,
        path: string,
      ) => boolean | AgentChatViewTransitionOptions | undefined);
  onNavigate?: (command: NavigateCommand, path: string) => void;
  onError?: (error: unknown) => void;
}

export interface UseAgentRouteStateResult<
  NavigationState,
  NavigateCommand = NavigationState,
> extends UseSemanticNavigationStateResult<NavigationState, NavigateCommand> {}

function normalizeBrowserTabId(browserTabId?: string): string | undefined {
  if (typeof browserTabId !== "string") return undefined;
  const trimmed = browserTabId.trim();
  return SAFE_BROWSER_TAB_ID_RE.test(trimmed) ? trimmed : undefined;
}

function defaultBrowserTabId(): string | undefined {
  return typeof window === "undefined"
    ? undefined
    : normalizeBrowserTabId(getBrowserTabId());
}

function appStateKeyForBrowserTab(key: string, browserTabId?: string): string {
  return browserTabId ? `${key}:${browserTabId}` : key;
}

function routeLocationFromReactRouter(location: Location): AgentRouteLocation {
  return {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    searchParams: new URLSearchParams(location.search),
    location,
  };
}

function uniqueKeys(keys: readonly string[]): string[] {
  return Array.from(new Set(keys));
}

function defaultCommandDedupKey(command: unknown): string {
  if (command && typeof command === "object" && "_writeId" in command) {
    const writeId = (command as { _writeId?: unknown })._writeId;
    if (typeof writeId === "string" && writeId) return writeId;
  }
  return JSON.stringify(command);
}

function currentRouterPath(location: Location): string {
  return `${location.pathname}${location.search}${location.hash}`;
}

function shallowEqualNavigationState(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (
    !left ||
    !right ||
    typeof left !== "object" ||
    typeof right !== "object"
  ) {
    return false;
  }

  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;

  for (const key of leftKeys) {
    if (
      !Object.prototype.hasOwnProperty.call(right, key) ||
      !Object.is(
        (left as Record<string, unknown>)[key],
        (right as Record<string, unknown>)[key],
      )
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Dedup token for the navigation write. Unserializable state falls back to the
 * state's own identity, never a fresh symbol: the caller's `navigationKeys` is
 * usually a new array each render, so a symbol recomputed here would never
 * match the last one and every re-render would issue another failing write.
 * Identity still lets a genuinely different state reach the write path.
 */
function navigationWriteDedupToken(
  keys: readonly string[],
  state: unknown,
): unknown {
  try {
    const serialized = JSON.stringify({ keys, state });
    if (typeof serialized === "string") return serialized;
  } catch {
    // coercion-ok: deferred, not dropped — the write below still rejects with
    // this error and reports it through `onError`.
  }
  return state;
}

function resolveAgentChatViewTransitionOption<NavigateCommand>(
  option: UseAgentRouteStateOptions<
    unknown,
    NavigateCommand
  >["agentChatViewTransition"],
  command: NavigateCommand,
  path: string,
): false | AgentChatViewTransitionOptions {
  const resolved =
    typeof option === "function" ? option(command, path) : option;
  if (!resolved) return false;
  if (resolved === true) return {};
  return resolved;
}

export function useSemanticNavigationState<
  NavigationState,
  NavigateCommand = NavigationState,
>(
  options: UseSemanticNavigationStateOptions<NavigationState, NavigateCommand>,
): UseSemanticNavigationStateResult<NavigationState, NavigateCommand> {
  const {
    commandRefetchInterval = 15_000,
    enabled = true,
    keepalive = true,
    writeDebounceMs = 0,
  } = options;

  const sessionScope = useSyncExternalStore(
    subscribeSessionScope,
    currentSessionScope,
    currentSessionScope,
  );
  const browserTabId = useMemo(
    () =>
      normalizeBrowserTabId(options.browserTabId) ??
      (options.browserTabId === undefined ? defaultBrowserTabId() : undefined),
    [options.browserTabId],
  );
  const requestSource = options.requestSource ?? browserTabId;

  const queryClient = useQueryClient();
  const navigationKeys = useMemo(
    () =>
      uniqueKeys(
        options.navigationKeys ?? [
          appStateKeyForBrowserTab("navigation", browserTabId),
        ],
      ),
    [browserTabId, options.navigationKeys],
  );
  const commandKeys = useMemo(
    () =>
      uniqueKeys(
        options.commandKeys ?? [
          appStateKeyForBrowserTab("navigate", browserTabId),
        ],
      ),
    [browserTabId, options.commandKeys],
  );
  const commandQueryKey = useMemo<QueryKey>(
    () =>
      options.commandQueryKey ?? ["navigate-command", browserTabId ?? "global"],
    [browserTabId, options.commandQueryKey],
  );
  const navigationState = options.state ?? null;
  const navigationWriteDedup = useMemo(
    () => navigationWriteDedupToken(navigationKeys, navigationState),
    [navigationKeys, navigationState],
  );

  const getCommandDedupKeyRef = useRef(options.getCommandDedupKey);
  const onCommandRef = useRef(options.onCommand);
  const onErrorRef = useRef(options.onError);
  const beforeCommandReadRef = useRef(options.beforeCommandRead);
  beforeCommandReadRef.current = options.beforeCommandRead;
  getCommandDedupKeyRef.current = options.getCommandDedupKey;
  onCommandRef.current = options.onCommand;
  onErrorRef.current = options.onError;

  // `null` is safe as "never written": a null state serializes to a string, so
  // the token itself is never null.
  const lastNavigationWriteRef = useRef<{
    scope: object;
    token: unknown;
  } | null>(null);
  const navigationWriteRef = useRef({ navigationKeys, navigationState });
  navigationWriteRef.current = { navigationKeys, navigationState };

  useEffect(() => {
    if (!enabled) return;
    if (
      lastNavigationWriteRef.current?.scope === sessionScope &&
      lastNavigationWriteRef.current.token === navigationWriteDedup
    )
      return;
    lastNavigationWriteRef.current = {
      scope: sessionScope,
      token: navigationWriteDedup,
    };

    const { navigationKeys, navigationState } = navigationWriteRef.current;
    let active = true;
    const write = () =>
      Promise.all(
        navigationKeys.map((key) =>
          setClientAppState(key, navigationState, {
            keepalive,
            ...(requestSource ? { requestSource } : {}),
          }),
        ),
      ).then(() => {});
    const reportError = (error: unknown) => {
      if (active && currentSessionScope() === sessionScope)
        onErrorRef.current?.(error);
    };

    let pending = true;
    let inFlight: Promise<void> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      if (!active || currentSessionScope() !== sessionScope) return;
      if (inFlight) return inFlight;
      if (!pending) return;
      pending = false;
      clearTimeout(timer);
      inFlight = write()
        .catch((error: unknown) => {
          if (active && currentSessionScope() === sessionScope) pending = true;
          throw error;
        })
        .finally(() => {
          inFlight = undefined;
        });
      return inFlight;
    };
    const unregister = registerBeforeAgentTurnFlush(flush);
    if (writeDebounceMs > 0)
      timer = setTimeout(() => {
        flush()?.catch(reportError);
      }, writeDebounceMs);
    else flush()?.catch(reportError);
    return () => {
      active = false;
      if (pending || inFlight) lastNavigationWriteRef.current = null;
      pending = false;
      clearTimeout(timer);
      unregister();
    };
  }, [
    enabled,
    keepalive,
    navigationWriteDedup,
    requestSource,
    writeDebounceMs,
    sessionScope,
  ]);

  const streamConnected = useSyncStreamConnected();
  const commandVersion = useChangeVersions(
    useMemo(() => commandKeys.map((key) => `app-state:${key}`), [commandKeys]),
  );
  const commandQuery =
    useQuery<SemanticNavigationCommandEnvelope<NavigateCommand> | null>({
      queryKey: commandQueryKey,
      enabled,
      retry: false,
      refetchInterval: streamConnected ? false : commandRefetchInterval,
      queryFn: async ({ signal }) => {
        for (const key of commandKeys) {
          await beforeCommandReadRef.current?.(signal);
          if (signal.aborted)
            throw new DOMException("Navigation read aborted.", "AbortError");
          const command = await readClientAppState<NavigateCommand>(key);
          if (command !== null && command !== undefined) {
            return { key, command };
          }
        }
        return null;
      },
    });

  useEffect(() => {
    if (!enabled || commandVersion === 0) return;
    // Invalidating joins a first read still in flight, which may predate the
    // write; cancel it so the refetch reads after the event.
    void queryClient
      .cancelQueries({ queryKey: commandQueryKey })
      .then(() => queryClient.invalidateQueries({ queryKey: commandQueryKey }));
  }, [enabled, queryClient, commandQueryKey, commandVersion]);

  useEffect(() => {
    if (!enabled) return;
    const refreshCommand = () => {
      void queryClient.invalidateQueries({ queryKey: commandQueryKey });
    };
    window.addEventListener("agentNative:refresh-data", refreshCommand);
    return () =>
      window.removeEventListener("agentNative:refresh-data", refreshCommand);
  }, [enabled, queryClient, commandQueryKey]);

  const clearCommand = useCallback(async () => {
    await Promise.all(
      commandKeys.map((key) =>
        deleteClientAppState(key, { requestSource }).catch((error) => {
          onErrorRef.current?.(error);
        }),
      ),
    );
    queryClient.setQueryData(commandQueryKey, null);
  }, [commandKeys, commandQueryKey, queryClient, requestSource]);

  const lastProcessedDedupKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const envelope = commandQuery.data;
    if (!enabled || !envelope) return;

    const dedupKey =
      getCommandDedupKeyRef.current?.(envelope.command) ??
      defaultCommandDedupKey(envelope.command);
    const consume = () => {
      const writeOptions = requestSource ? { requestSource } : {};
      queryClient.setQueryData(commandQueryKey, null);
      if (
        envelope.command === null ||
        typeof envelope.command !== "object" ||
        Array.isArray(envelope.command)
      ) {
        void deleteClientAppState(envelope.key, writeOptions).catch((error) =>
          onErrorRef.current?.(error),
        );
        return;
      }
      void compareAndSetClientAppState(
        envelope.key,
        envelope.command as Record<string, unknown>,
        null,
        writeOptions,
      ).then(
        (changed) => {
          if (!changed)
            void queryClient.invalidateQueries({ queryKey: commandQueryKey });
        },
        (error) => onErrorRef.current?.(error),
      );
    };

    if (lastProcessedDedupKeyRef.current === dedupKey) {
      consume();
      return;
    }
    lastProcessedDedupKeyRef.current = dedupKey;
    consume();

    Promise.resolve(onCommandRef.current(envelope.command, envelope.key)).catch(
      (error) => onErrorRef.current?.(error),
    );
  }, [commandQuery.data, commandQueryKey, enabled, queryClient, requestSource]);

  return {
    navigationState,
    command: commandQuery.data,
    commandQueryKey,
    clearCommand,
  };
}

interface RouterNavigationValue {
  navigation?: { state: string };
  revalidation?: string;
}

function readDataRouterNavigationContext(): Context<
  RouterNavigationValue | null | undefined
> {
  const fallback = () =>
    createContext<RouterNavigationValue | null | undefined>(undefined);
  try {
    const exported = (
      ReactRouter as {
        UNSAFE_DataRouterNavigationContext?: Context<
          RouterNavigationValue | null | undefined
        >;
      }
    ).UNSAFE_DataRouterNavigationContext;
    return exported ?? fallback();
  } catch {
    return fallback();
  }
}

const DataRouterNavigationContext = readDataRouterNavigationContext();

export function useAgentRouteState<
  NavigationState,
  NavigateCommand = NavigationState,
>(
  options: UseAgentRouteStateOptions<NavigationState, NavigateCommand>,
): UseAgentRouteStateResult<NavigationState, NavigateCommand> {
  const { navigationKey = "navigation", commandKey = "navigate" } = options;

  const location = useLocation();
  const routerState = useContext(UNSAFE_DataRouterStateContext);
  const routerNavigation = useContext(DataRouterNavigationContext);
  const navigate = useNavigate();
  const defaultTabId = defaultBrowserTabId();
  const explicitTabId = normalizeBrowserTabId(options.browserTabId);
  // Templates expose TAB_ID as a module-level constant. If it matches the
  // current document's generated IDs, keep following the active mount.
  const browserTabId =
    explicitTabId === undefined ||
    isBrowserTabIdForCurrentDocument(explicitTabId)
      ? defaultTabId
      : explicitTabId;
  const requestSourceFollowsDefault =
    options.requestSource === undefined ||
    isBrowserTabIdForCurrentDocument(options.requestSource);
  const requestSource = requestSourceFollowsDefault
    ? browserTabId
    : options.requestSource;
  const [pendingAck, setPendingAck] = useState<{
    writeId: string;
    url: string;
    tabId: string;
  }>();
  const ackedWriteId = useRef<string>(undefined);
  useEffect(() => {
    if (
      options.enabled === false ||
      !pendingAck ||
      pendingAck.tabId !== browserTabId ||
      pendingAck.writeId === ackedWriteId.current
    )
      return;
    if (currentRouterPath(location) !== pendingAck.url) return;
    const navigation = routerNavigation?.navigation ?? routerState?.navigation;
    const revalidation =
      routerNavigation?.revalidation ?? routerState?.revalidation;
    if (
      (navigation && navigation.state !== "idle") ||
      (revalidation && revalidation !== "idle")
    )
      return;
    ackedWriteId.current = pendingAck.writeId;
    postScreenSettled(pendingAck);
  }, [
    browserTabId,
    location,
    options.enabled,
    pendingAck,
    routerNavigation,
    routerState,
  ]);
  const writeGlobalNavigation = options.writeGlobalNavigation ?? false;
  const readGlobalCommandFallback = options.readGlobalCommandFallback ?? false;

  useEffect(() => {
    if (options.enabled === false) return;
    postAgentNativeWorkspaceAppRoute(
      `${location.pathname}${location.search}${location.hash}`,
    );
  }, [location.hash, location.pathname, location.search, options.enabled]);

  useBrowserTabUse(
    `${location.pathname}${location.search}`,
    options.enabled !== false,
  );

  const navigationKeys = useMemo(() => {
    const scopedKey = appStateKeyForBrowserTab(navigationKey, browserTabId);
    const keys = [scopedKey];
    if (browserTabId && writeGlobalNavigation) keys.push(navigationKey);
    return uniqueKeys(keys);
  }, [browserTabId, navigationKey, writeGlobalNavigation]);
  const commandKeys = useMemo(() => {
    const scopedKey = appStateKeyForBrowserTab(commandKey, browserTabId);
    const keys = [scopedKey];
    if (
      (!browserTabId || readGlobalCommandFallback) &&
      commandKey !== scopedKey
    )
      keys.push(commandKey);
    return uniqueKeys(keys);
  }, [browserTabId, commandKey, readGlobalCommandFallback]);
  const commandQueryKey = useMemo<QueryKey>(
    () =>
      options.commandQueryKey ?? [
        "navigate-command",
        browserTabId ?? "global",
        commandKey,
      ],
    [browserTabId, commandKey, options.commandQueryKey],
  );

  const routeLocation = useMemo(
    () => routeLocationFromReactRouter(location),
    [location],
  );
  const derivedNavigationState =
    options.getNavigationState(routeLocation) ?? null;
  const navigationStateRef = useRef<NavigationState | null>(
    derivedNavigationState,
  );
  if (
    !shallowEqualNavigationState(
      navigationStateRef.current,
      derivedNavigationState,
    )
  ) {
    navigationStateRef.current = derivedNavigationState;
  }
  const navigationState = navigationStateRef.current;

  return useSemanticNavigationState<NavigationState, NavigateCommand>({
    state: navigationState,
    navigationKeys,
    commandKeys,
    commandQueryKey,
    browserTabId,
    requestSource,
    commandRefetchInterval: options.refetchInterval,
    beforeCommandRead: options.beforeCommandRead,
    enabled: options.enabled,
    keepalive: options.keepalive,
    writeDebounceMs: options.writeDebounceMs ?? 200,
    getCommandDedupKey: options.getCommandDedupKey,
    onError: options.onError,
    onCommand: (command, key) => {
      setPendingAck(undefined);
      const target = options.getCommandPath(command);
      if (!target) return;
      const workspaceAppTarget = typeof target !== "string";
      const path = typeof target !== "string" ? target.path : target;
      if (!path) return;
      if (
        typeof target !== "string" &&
        (target.type !== "workspace-app" || !isWorkspaceAppPath(path))
      ) {
        throw new Error(
          `Workspace app route target must match a mounted sibling app: ${path}`,
        );
      }
      options.onNavigate?.(command, path);
      const writeId = (command as { _writeId?: unknown } | null)?._writeId;
      if (
        !workspaceAppTarget &&
        browserTabId &&
        key === appStateKeyForBrowserTab(commandKey, browserTabId) &&
        typeof writeId === "string"
      ) {
        const targetUrl = resolvePath(path, location.pathname);
        setPendingAck({
          writeId,
          tabId: browserTabId,
          url: targetUrl.pathname + targetUrl.search + targetUrl.hash,
        });
      }
      if (!workspaceAppTarget && path === currentRouterPath(location)) return;

      const navigateOptions = options.navigateOptions;
      const resolvedOptions =
        typeof navigateOptions === "function"
          ? navigateOptions(command)
          : navigateOptions;
      if (workspaceAppTarget) {
        if (resolvedOptions?.replace) {
          window.location.replace(path);
        } else {
          window.location.assign(path);
        }
        return;
      }
      const transitionOptions = resolveAgentChatViewTransitionOption(
        options.agentChatViewTransition,
        command,
        path,
      );
      const runNavigate = () => navigate(path, resolvedOptions);
      if (transitionOptions) {
        navigateWithAgentChatViewTransition(navigate, path, resolvedOptions);
        return;
      }
      void runNavigate();
    },
  });
}
