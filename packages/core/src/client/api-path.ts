import { normalizeApiBaseUrl } from "../shared/api-base-url.js";
import { resolveAppHomePath } from "../shared/app-home-path.js";
import {
  FRAMEWORK_INTERNAL_ROUTE_PREFIX,
  matchesPathPrefix,
  normalizeFrameworkRoutePrefix,
  SERVER_ROUTE_PREFIXES,
  toPublicFrameworkPath,
} from "../shared/framework-route-prefix.js";
import {
  resolveExternalEmbedTargetBasePath,
  resolveWorkspaceAppMountPath,
} from "../shared/mcp-app-widget-embed.js";
import { isTruthyRuntimeValue } from "../shared/runtime-config.js";
import { injectedAgentNativeConfig } from "./app-config.js";
import { initializeAgentNativeClient } from "./client-bootstrap.js";

export function frameworkRoutePrefix(): string {
  const configured = injectedAgentNativeConfig().runtime?.frameworkRoutePrefix;
  if (configured !== undefined) {
    return normalizeFrameworkRoutePrefix(configured);
  }
  const projected =
    typeof window === "undefined"
      ? undefined
      : (
          window as Window & {
            __AGENT_NATIVE_CONFIG__?: { frameworkRoutePrefix?: unknown };
          }
        ).__AGENT_NATIVE_CONFIG__?.frameworkRoutePrefix;
  return normalizeFrameworkRoutePrefix(
    projected,
    "window.__AGENT_NATIVE_CONFIG__.frameworkRoutePrefix",
  );
}

/**
 * Where the browser reaches the app's server, or `undefined` when the server
 * shares the page's origin and base path. Set at build time through
 * `runtime.apiBaseUrl` or by a static host through
 * `window.__AGENT_NATIVE_CONFIG__.apiBaseUrl`.
 */
export function apiBaseUrl(): string | undefined {
  const configured = injectedAgentNativeConfig().runtime?.apiBaseUrl;
  if (configured !== undefined) return normalizeApiBaseUrl(configured);
  const projected =
    typeof window === "undefined"
      ? undefined
      : (
          window as Window & {
            __AGENT_NATIVE_CONFIG__?: { apiBaseUrl?: unknown };
          }
        ).__AGENT_NATIVE_CONFIG__?.apiBaseUrl;
  return normalizeApiBaseUrl(
    projected,
    "window.__AGENT_NATIVE_CONFIG__.apiBaseUrl",
  );
}

/** True when `url` addresses the configured app server. */
export function isApiBaseUrl(url: URL): boolean {
  const base = apiBaseUrl();
  if (!base) return false;
  const baseUrl = new URL(base);
  if (url.origin !== baseUrl.origin) return false;
  const basePath = baseUrl.pathname.replace(/\/+$/, "");
  return !basePath || matchesPathPrefix(url.pathname, basePath);
}

/**
 * A route the app's server answers (`/mcp/...`, `/_agent-native/...`,
 * `/api/...`), as the browser should request it: on the configured server
 * when `runtime.apiBaseUrl` is set, otherwise under the app's base path.
 * Prefer `agentNativePath` and `appApiPath` for their namespaces.
 */
export function appServerPath(routerPath: string): string {
  const base = apiBaseUrl();
  if (!base) return appPath(routerPath);
  // appPath would install the client runtime; this branch skips it, and the
  // credential interceptor must be in place before the first server request.
  initializeAgentNativeClient();
  return `${base}${routerPath}`;
}

export function isFrameworkRoutePath(pathname: string): boolean {
  return (
    matchesPathPrefix(pathname, FRAMEWORK_INTERNAL_ROUTE_PREFIX) ||
    matchesPathPrefix(pathname, frameworkRoutePrefix())
  );
}

/**
 * True when the server answers `pathname` itself (the framework namespace,
 * `/api`, `/mcp`, `/.well-known`, `/assets`) rather than the app's router.
 * `pathname` is router-relative: strip the app base path first.
 */
export function isServerRoutePath(pathname: string): boolean {
  return (
    isFrameworkRoutePath(pathname) ||
    SERVER_ROUTE_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
  );
}

function normalizeBasePath(value: string | undefined): string {
  if (!value || value === "/") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed === "/") return "";
  return `/${trimmed.replace(/^\/+/, "").replace(/\/+$/, "")}`;
}

export class WorkspaceAppMountResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceAppMountResolutionError";
  }
}

function isDeclaredRootPath(value: unknown): boolean {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    normalizeBasePath(value) === ""
  );
}

function configuredBasePath(): string {
  const env = clientEnv();
  const value = env?.VITE_APP_BASE_PATH ?? env?.APP_BASE_PATH ?? env?.BASE_URL;
  return typeof value === "string" ? normalizeBasePath(value) : "";
}

function clientEnv(): Record<string, string | boolean | undefined> | undefined {
  const importMetaEnv = (
    import.meta as unknown as {
      env?: Record<string, string | boolean | undefined>;
    }
  ).env;
  const processEnv = (
    globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | boolean | undefined> };
    }
  ).process?.env;

  if (importMetaEnv && processEnv) return { ...processEnv, ...importMetaEnv };
  return importMetaEnv ?? processEnv;
}

function frameworkMarkerIndex(pathname: string): number {
  for (const marker of [
    frameworkRoutePrefix(),
    FRAMEWORK_INTERNAL_ROUTE_PREFIX,
  ]) {
    for (
      let index = pathname.indexOf(marker);
      index > 0;
      index = pathname.indexOf(marker, index + 1)
    ) {
      const end = index + marker.length;
      if (end === pathname.length || pathname[end] === "/") return index;
    }
  }
  return -1;
}

function pathDerivedBasePath(): string {
  if (
    typeof window === "undefined" ||
    typeof window.location?.pathname !== "string"
  ) {
    return "";
  }
  const pathname = window.location.pathname;
  const markerIndex = frameworkMarkerIndex(pathname);
  if (markerIndex <= 0) return "";
  return normalizeBasePath(pathname.slice(0, markerIndex));
}

function pathMatchesBasePath(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function routerContextBasePath(): string {
  if (typeof window === "undefined") return "";
  const basename = (
    window as Window & { __reactRouterContext?: { basename?: unknown } }
  ).__reactRouterContext?.basename;
  return typeof basename === "string" ? normalizeBasePath(basename) : "";
}

function workspaceAppConfiguredPath(): string {
  if (typeof window === "undefined") return "";
  const configuredPath = (
    window as Window & {
      __AGENT_NATIVE_CONFIG__?: { workspaceAppPath?: unknown };
    }
  ).__AGENT_NATIVE_CONFIG__?.workspaceAppPath;
  return typeof configuredPath === "string"
    ? normalizeBasePath(configuredPath)
    : "";
}

function hasExplicitWorkspaceRootPath(): boolean {
  if (typeof window === "undefined") return false;
  const config = window as Window & {
    __AGENT_NATIVE_CONFIG__?: {
      explicitRootPath?: unknown;
      workspaceAppPath?: unknown;
    };
  };
  const env = clientEnv();
  return (
    config.__AGENT_NATIVE_CONFIG__?.explicitRootPath === true ||
    isDeclaredRootPath(config.__AGENT_NATIVE_CONFIG__?.workspaceAppPath) ||
    isDeclaredRootPath(env?.VITE_APP_BASE_PATH ?? env?.APP_BASE_PATH)
  );
}

export function isWorkspaceRuntime(): boolean {
  const env = clientEnv();
  const projected =
    typeof window !== "undefined" &&
    (
      window as Window & {
        __AGENT_NATIVE_CONFIG__?: { workspaceRuntime?: unknown };
      }
    ).__AGENT_NATIVE_CONFIG__?.workspaceRuntime === true;
  return (
    projected ||
    isTruthyRuntimeValue(env?.VITE_AGENT_NATIVE_WORKSPACE) ||
    isTruthyRuntimeValue(env?.AGENT_NATIVE_WORKSPACE) ||
    typeof env?.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON === "string"
  );
}

function workspacePathBasePath(fallbackPath = ""): string {
  if (typeof window === "undefined" || !isWorkspaceRuntime()) {
    return fallbackPath;
  }
  const pathname = window.location?.pathname;
  if (typeof pathname !== "string") return "";
  const segment = pathname.split("/").find(Boolean);
  const mounts = workspaceAppMountPaths();
  const resolved = resolveWorkspaceAppMountPath(pathname, {
    routerBasePath: routerContextBasePath(),
    workspaceAppPath: workspaceAppConfiguredPath(),
    workspaceAppMountPaths: mounts ? [...mounts] : undefined,
    fallbackPath,
    explicitRootPath: hasExplicitWorkspaceRootPath(),
    frameworkRoutePrefix: frameworkRoutePrefix(),
  });
  if (resolved !== undefined) return resolved;
  if (!segment) {
    throw new WorkspaceAppMountResolutionError(
      "Cannot resolve workspace app mount path without explicit mount metadata.",
    );
  }
  throw new WorkspaceAppMountResolutionError(
    mounts
      ? "Cannot resolve workspace app mount path because the current URL matches no projected mount."
      : "Cannot resolve workspace app mount path without explicit mount metadata.",
  );
}

/**
 * Configure the router basename before hydration. If mount metadata is missing,
 * keep the basename supplied by the server instead of guessing from the URL.
 */
export function configureClientRouterBasename(): boolean {
  let basePath: string;
  try {
    basePath = appBasePath();
  } catch (error) {
    if (error instanceof WorkspaceAppMountResolutionError) {
      console.error(
        "Unable to resolve the workspace app mount; preserving the server router basename.",
        error,
      );
      return false;
    }
    throw error;
  }

  if (typeof window === "undefined") return true;
  if (!basePath && !hasExplicitWorkspaceRootPath()) return true;
  const pathname = window.location.pathname;
  const routerBasePath =
    basePath && pathMatchesBasePath(pathname, basePath) ? basePath : "";
  const context = (
    window as Window & { __reactRouterContext?: { basename?: string } }
  ).__reactRouterContext;
  if (context) context.basename = routerBasePath;
  return true;
}

export function resolveExternalEmbedTargetAppBasePath(
  target: string,
): string | undefined {
  const mounts = workspaceAppMountPaths();
  return resolveExternalEmbedTargetBasePath(target, {
    workspaceRuntime: isWorkspaceRuntime(),
    routerBasePath: routerContextBasePath(),
    workspaceAppPath: workspaceAppConfiguredPath(),
    workspaceAppMountPaths: mounts ? [...mounts] : undefined,
    explicitRootPath: hasExplicitWorkspaceRootPath(),
    frameworkRoutePrefix: frameworkRoutePrefix(),
  });
}

type ExternalEmbedPathState = {
  target: string;
  initialPathname: string;
  navigated: boolean;
};

type ExternalEmbedConfig = {
  target?: unknown;
  __agentNativePathState?: unknown;
};

function hasExternalEmbedConfig(): boolean {
  if (typeof window === "undefined") return false;
  const externalEmbed = (
    window as Window & {
      __AGENT_NATIVE_EXTERNAL_EMBED?: unknown;
    }
  ).__AGENT_NATIVE_EXTERNAL_EMBED;
  return Boolean(externalEmbed && typeof externalEmbed === "object");
}

function externalEmbedTargetBasePath(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const externalEmbed = (
    window as Window & {
      __AGENT_NATIVE_EXTERNAL_EMBED?: unknown;
    }
  ).__AGENT_NATIVE_EXTERNAL_EMBED;
  if (!externalEmbed || typeof externalEmbed !== "object") return undefined;
  const config = externalEmbed as ExternalEmbedConfig;
  const target = config.target;
  if (typeof target !== "string" || !target.startsWith("/")) {
    return undefined;
  }
  const basePath = resolveExternalEmbedTargetAppBasePath(target);
  const pathname = window.location.pathname;
  if (!pathname.startsWith("/")) {
    return basePath;
  }

  const storedPathState = config.__agentNativePathState;
  let pathState =
    storedPathState && typeof storedPathState === "object"
      ? (storedPathState as Partial<ExternalEmbedPathState>)
      : undefined;
  if (
    !pathState ||
    pathState.target !== target ||
    typeof pathState.initialPathname !== "string" ||
    typeof pathState.navigated !== "boolean"
  ) {
    const nextPathState: ExternalEmbedPathState = {
      target,
      initialPathname: pathname,
      navigated: false,
    };
    config.__agentNativePathState = nextPathState;
    pathState = nextPathState;
  } else if (pathState.initialPathname !== pathname) {
    pathState.navigated = true;
  }
  // Keep the target for handoff, then follow later route changes.
  if (!pathState.navigated || !pathname.startsWith("/")) return basePath;

  const mounts = workspaceAppMountPaths();
  const currentMount = resolveWorkspaceAppMountPath(pathname, {
    workspaceAppMountPaths: mounts ? [...mounts] : undefined,
    frameworkRoutePrefix: frameworkRoutePrefix(),
  });
  if (currentMount !== undefined && currentMount !== basePath) {
    return currentMount;
  }
  if (basePath && !pathMatchesBasePath(pathname, basePath)) return undefined;
  return basePath;
}

export function resolveAppBasePath(): string {
  const externalEmbed = externalEmbedTargetBasePath();
  if (externalEmbed !== undefined) return externalEmbed;
  const configured = configuredBasePath();
  const derived = pathDerivedBasePath();
  if (!configured) return derived || workspacePathBasePath();
  if (typeof window === "undefined") return configured;

  const pathname = window.location.pathname;
  if (pathMatchesBasePath(pathname, configured)) return configured;

  return derived || workspacePathBasePath(configured);
}

export function appBasePath(): string {
  initializeAgentNativeClient();
  return resolveAppBasePath();
}

/** Public home projection, or the same workspace-manifest default as SSR. */
export function appHomePath(): string {
  const projected =
    typeof window === "undefined"
      ? undefined
      : (
          window as Window & {
            __AGENT_NATIVE_CONFIG__?: { appHomePath?: unknown };
          }
        ).__AGENT_NATIVE_CONFIG__?.appHomePath;
  const env = clientEnv();
  const workspaceId =
    env?.VITE_AGENT_NATIVE_WORKSPACE_APP_ID ??
    env?.AGENT_NATIVE_WORKSPACE_APP_ID;
  const appsJson =
    env?.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON ??
    env?.AGENT_NATIVE_WORKSPACE_APPS_JSON;
  const homePath =
    typeof projected === "string" ? projected : serverConfiguredHomePath();
  return resolveAppHomePath(
    {
      ...(homePath === undefined ? {} : { homePath }),
      ...(typeof workspaceId === "string" ? { workspaceId } : {}),
    },
    typeof appsJson === "string" ? { appsJson } : undefined,
  );
}

/**
 * A route loader such as the templates' `_index` runs in the server process,
 * where there is no window projection. Without this, every SSR entry ignored
 * `defineAppConfig({ app: { homePath } })` and redirected to `/home`. Importing
 * the config store here would bundle it into the browser, so this reads the
 * store's process-global layers (app over legacy, as `getAppConfig` merges).
 */
function serverConfiguredHomePath(): string | undefined {
  if (typeof window !== "undefined") return undefined;
  const layers = (
    globalThis as typeof globalThis & {
      __agentNativeAppConfig?: {
        layers?: Partial<
          Record<string, { app?: { homePath?: unknown } } | undefined>
        >;
      };
    }
  ).__agentNativeAppConfig?.layers;
  for (const layer of [layers?.app, layers?.legacy]) {
    const homePath = layer?.app?.homePath;
    if (typeof homePath === "string") return homePath;
  }
  return undefined;
}

function workspaceAppMountPaths(): Set<string> | null {
  const projected =
    typeof window === "undefined"
      ? undefined
      : (
          window as Window & {
            __AGENT_NATIVE_CONFIG__?: { workspaceAppMountPaths?: unknown };
          }
        ).__AGENT_NATIVE_CONFIG__?.workspaceAppMountPaths;
  if (Array.isArray(projected)) {
    const paths = projected
      .filter((value): value is string => typeof value === "string")
      .map(normalizeBasePath)
      .filter(Boolean);
    if (paths.length) return new Set(paths);
  }

  const raw = clientEnv()?.VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON;
  if (typeof raw !== "string" || !raw.trim()) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    const entries = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && "apps" in parsed
        ? (parsed as { apps?: unknown }).apps
        : null;
    if (!Array.isArray(entries)) return null;

    const paths = entries
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const record = entry as Record<string, unknown>;
        const rawPath =
          typeof record.path === "string"
            ? record.path
            : typeof record.id === "string"
              ? `/${record.id}`
              : null;
        return rawPath?.startsWith("/") ? normalizeBasePath(rawPath) : null;
      })
      .filter((path): path is string => Boolean(path));

    return paths.length ? new Set(paths) : null;
  } catch {
    // coercion-ok: malformed manifests cannot authorize cross-app navigation
    return null;
  }
}

export function isWorkspaceAppPath(path: string): boolean {
  if (typeof window === "undefined" || !path.startsWith("/")) return false;
  if (!isWorkspaceRuntime()) return false;

  const targetPath = path.split(/[?#]/, 1)[0] || "/";
  const basePath = appBasePath();
  if (!basePath && !hasExplicitWorkspaceRootPath()) return false;
  if (
    basePath &&
    (targetPath === basePath || targetPath.startsWith(`${basePath}/`))
  ) {
    return false;
  }

  const mounts = workspaceAppMountPaths();
  if (!mounts) return false;
  return [...mounts].some(
    (mount) => targetPath === mount || targetPath.startsWith(`${mount}/`),
  );
}

export function appMountPath(appLocalRoute: string): string {
  const basePath = appBasePath();
  if (typeof window === "undefined") return basePath;

  const pathname = window.location.pathname;
  if (basePath && pathMatchesBasePath(pathname, basePath)) return basePath;

  const marker = normalizeBasePath(appLocalRoute);
  if (!marker) return basePath;
  const markerSegment = marker.slice(1);

  const mounts = workspaceAppMountPaths();
  const candidates: string[] = [];
  for (
    let index = pathname.indexOf(markerSegment);
    index >= 0;
    index = pathname.indexOf(markerSegment, index + 1)
  ) {
    const boundary = index + markerSegment.length;
    if (
      (index === 0 || pathname[index - 1] === "/") &&
      (boundary === pathname.length || pathname[boundary] === "/")
    ) {
      candidates.push(normalizeBasePath(pathname.slice(0, index)));
    }
  }

  if (mounts) {
    const knownCandidates = candidates.filter((candidate) =>
      mounts.has(candidate),
    );
    return knownCandidates.sort((a, b) => b.length - a.length)[0] ?? basePath;
  }
  if (isWorkspaceRuntime()) return basePath;
  return candidates[0] ?? basePath;
}

export function appMountedPath(path: string, appLocalRoute: string): string {
  if (!path.startsWith("/")) return path;
  const mountPath = appMountPath(appLocalRoute);
  if (!mountPath) return path;

  const mounted = `${mountPath}${normalizeBasePath(appLocalRoute)}`;
  if (path === mounted || path.startsWith(`${mounted}/`)) return path;
  return `${mountPath}${path}`;
}

export function appPath(path: string): string {
  if (!path.startsWith("/")) return path;
  const basePath = appBasePath();
  if (!basePath) return path;
  if (path === basePath || path.startsWith(`${basePath}/`)) return path;
  return `${basePath}${path}`;
}

export function appPathFromLocalRoute(path: string): string {
  if (!path.startsWith("/")) return path;
  const basePath = appBasePath();
  return basePath ? `${basePath}${path}` : path;
}

export function appApiPath(path: string): string {
  const normalized =
    path === "/api" || path.startsWith("/api/")
      ? path
      : `/api/${path.replace(/^\/+/, "")}`;
  return appServerPath(normalized);
}

export function agentNativePath(path: string): string {
  const queryOrFragment = path.search(/[?#]/);
  const pathname =
    queryOrFragment === -1 ? path : path.slice(0, queryOrFragment);
  if (!matchesPathPrefix(pathname, FRAMEWORK_INTERNAL_ROUTE_PREFIX))
    return path;
  // Shared workspaces have one session authority at the origin. Starting a
  // separate app function just to re-read that session adds a cold-start
  // waterfall before the app can render. Data/actions retain their app paths.
  // Explicit remote API bases keep their existing credential/mount routing.
  // An MCP host panel's token covers only this app's mount, so its session
  // read stays there; the origin authority would answer it unsigned.
  const env = clientEnv();
  if (
    pathname === "/_agent-native/auth/session" &&
    isWorkspaceRuntime() &&
    !hasExternalEmbedConfig() &&
    (env?.VITE_AGENT_NATIVE_WORKSPACE_AUTH_MODE ??
      env?.AGENT_NATIVE_WORKSPACE_AUTH_MODE) === "shared" &&
    !apiBaseUrl()
  ) {
    initializeAgentNativeClient();
    return toPublicFrameworkPath(path, {
      publicPrefix: frameworkRoutePrefix(),
    });
  }
  return appServerPath(
    toPublicFrameworkPath(path, { publicPrefix: frameworkRoutePrefix() }),
  );
}

export function agentChatStreamingUrl(): string | undefined {
  const value = clientEnv()?.VITE_AGENT_NATIVE_AGENT_CHAT_STREAM_URL;
  if (typeof value !== "string" || !value.trim()) return undefined;
  const candidate = value.trim();
  const base =
    typeof window === "undefined"
      ? "http://agent-native.invalid"
      : window.location.href;
  if (!URL.canParse(candidate, base)) {
    return undefined;
  }
  const url = new URL(candidate, base);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return undefined;
  }
  return candidate;
}
