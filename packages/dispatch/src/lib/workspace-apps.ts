import { CHAT_FIRST_DEFAULT_APP_IDS } from "@agent-native/core/client/chat-first-state";
import {
  getClientSurface,
  isInBuilderFrame,
} from "@agent-native/core/client/host";
import {
  normalizeWorkspaceAppHomePath,
  resolveEnvironmentTargets,
  withBuilderUtmTrackingParams,
} from "@agent-native/core/shared";

import { workspaceAppRoute } from "../shared/workspace-app-route";
import {
  CANONICAL_WORKSPACE_SSO_APP_ORIGINS,
  isWorkspaceSsoAppUrl,
} from "../shared/workspace-sso";

export { workspaceAppRoute } from "../shared/workspace-app-route";

export interface WorkspaceAppSummary {
  id: string;
  icon?: string;
  name: string;
  description?: string;
  whenToUse?: string[];
  defaultDescriptionKey?: string;
  path: string;
  homePath?: string;
  url?: string | null;
  isDispatch?: boolean;
  audience?: "internal" | "public";
  visibility?: "private" | "org";
  publicPaths?: string[];
  protectedPaths?: string[];
  status?: "ready" | "pending";
  statusLabel?: string;
  builderUrl?: string | null;
  branchName?: string | null;
  createdAt?: string | null;
  createdBy?: string | null;
  owner?: string | null;
  teams?: string[];
  agentCardUrl?: string | null;
  agentCardReachable?: boolean;
  a2aEndpointUrl?: string | null;
  agentName?: string | null;
  agentSkillsCount?: number | null;
  archived?: boolean;
  workspaceSso?: boolean;
  source?: WorkspaceAppSource;
  hiddenFromLaunchers?: boolean;
}

export type WorkspaceAppSource = "workspace" | "builtin" | "connected";

/** Maps list-connected-agents' `source` onto the sidebar grouping. */
export function workspaceAppSourceFromConnected(
  source: string | undefined,
): WorkspaceAppSource {
  if (source === "builtin") return "builtin";
  if (source === "custom") return "connected";
  return "workspace";
}

interface WorkspaceAppHrefSource {
  id?: string;
  path?: string | null;
  url?: string | null;
  workspaceSso?: boolean;
}

function stripHostPageUrl<T extends WorkspaceAppHrefSource>(app: T): T {
  if (!app.id || !app.url?.trim() || !app.path?.trim()) return app;
  const origin =
    typeof window === "undefined" ? undefined : window.location.origin;
  if (!isWorkspaceAppHostPageUrl({ id: app.id, url: app.url }, origin)) {
    return app;
  }
  return { ...app, url: null };
}

export function isDispatchWorkspaceAppId(appId: string): boolean {
  return appId.trim().toLowerCase() === "dispatch";
}

function clientRuntimeEnvironment(): "production" | "development" {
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
  const env = { ...processEnv, ...importMetaEnv };
  if (
    env.PROD === true ||
    env.MODE === "production" ||
    env.NODE_ENV === "production"
  ) {
    return "production";
  }
  if (
    env.DEV === true ||
    env.MODE === "development" ||
    env.MODE === "test" ||
    env.NODE_ENV === "development" ||
    env.NODE_ENV === "test"
  ) {
    return "development";
  }
  return "production";
}

function clientEnvironmentLane(): "production" | "beta" {
  if (typeof window === "undefined") return "production";
  const hostname = window.location.hostname
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
  const targets = resolveEnvironmentTargets(hostname);
  return targets?.betaHost === hostname ? "beta" : "production";
}

export function isWorkspaceSsoApp(
  app: WorkspaceAppHrefSource & { id: string },
): boolean {
  const rawUrl = app.url?.trim();
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (app.workspaceSso === true) return true;
    return isWorkspaceSsoAppUrl(
      { id: app.id, url: rawUrl },
      {
        nodeEnv: clientRuntimeEnvironment(),
        environmentLane: clientEnvironmentLane(),
      },
    );
    // coercion-ok: malformed app metadata is not eligible for workspace SSO.
  } catch {
    return false;
  }
}

function isCanonicalWorkspaceSsoOrigin(rawUrl: string): boolean {
  try {
    const origin = new URL(rawUrl).origin;
    return Object.values(CANONICAL_WORKSPACE_SSO_APP_ORIGINS).some(
      (canonicalOrigin) => canonicalOrigin === origin,
    );
  } catch {
    // coercion-ok: malformed app metadata is not a canonical first-party app.
    return false;
  }
}

export function isPathMountedWorkspaceApp(
  app: WorkspaceAppHrefSource,
): boolean {
  const rawUrl = app.url?.trim();
  if (rawUrl) {
    try {
      const pathname = new URL(rawUrl).pathname.replace(/\/+$/, "") || "/";
      return pathname !== "/" || !isCanonicalWorkspaceSsoOrigin(rawUrl);
      // coercion-ok: invalid absolute URLs use the mounted path fallback.
    } catch {
      // Fall through to the mounted path for relative manifest values.
    }
  }
  const path = app.path?.trim().replace(/\/+$/, "") || "/";
  return path !== "/";
}

export function isDefaultWorkspaceAppHiddenId(appId: string): boolean {
  const normalized = appId.trim().toLowerCase();
  return normalized === "chat" || isDispatchWorkspaceAppId(normalized);
}

export function isWorkspaceAppVisibleInDefaultLaunchers(
  app: Pick<WorkspaceAppSummary, "id" | "isDispatch" | "hiddenFromLaunchers">,
): boolean {
  return (
    !app.isDispatch &&
    !app.hiddenFromLaunchers &&
    !isDefaultWorkspaceAppHiddenId(app.id)
  );
}

const DEFAULT_WORKSPACE_APP_DESCRIPTIONS: Record<
  string,
  { text: string; key: string }
> = {
  calendar: {
    text: "Agent-Native Google Calendar — manage events, sync, and public booking",
    key: "dispatch.pages.chatFirstDefaultDescriptionCalendar",
  },
  clips: {
    text: "Screen recording, meeting notes, and voice dictation — all with AI",
    key: "dispatch.pages.chatFirstDefaultDescriptionClips",
  },
  content: {
    text: "Open-source Obsidian for MDX — edit local docs with agent assistance",
    key: "dispatch.pages.chatFirstDefaultDescriptionContent",
  },
  design: {
    text: "Agent-Native design tool — create and edit visual designs with agent assistance",
    key: "dispatch.pages.chatFirstDefaultDescriptionDesign",
  },
  mail: {
    text: "Agent-Native Superhuman — email client with keyboard shortcuts and AI triage",
    key: "dispatch.pages.chatFirstDefaultDescriptionMail",
  },
};

export function defaultWorkspaceAppUrl(rawUrl: string): string {
  if (typeof window === "undefined") return rawUrl;

  const hostname = window.location.hostname
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
  const requestTargets = resolveEnvironmentTargets(hostname);
  if (!requestTargets || requestTargets.betaHost !== hostname) return rawUrl;

  try {
    const url = new URL(rawUrl);
    const appTargets = resolveEnvironmentTargets(url.hostname);
    if (!appTargets) return rawUrl;
    url.protocol = "https:";
    url.hostname = appTargets.betaHost;
    url.port = "";
    return url.toString();
  } catch {
    // coercion-ok: malformed default metadata remains an absent navigation target.
    return rawUrl;
  }
}

function normalizeWorkspaceAppRoutePath(rawPath: string): URL | null {
  if (
    typeof rawPath !== "string" ||
    !rawPath.startsWith("/") ||
    rawPath.startsWith("//") ||
    /[\u0000-\u001f\u007f]/.test(rawPath)
  ) {
    return null;
  }

  try {
    return new URL(rawPath, "https://agent-native.invalid");
  } catch {
    // coercion-ok: malformed child routes are ignored by the host.
    return null;
  }
}

function normalizedWorkspaceAppMountPath(rawPath: string): string {
  const pathname = rawPath.split(/[?#]/, 1)[0] ?? rawPath;
  const normalized = `/${pathname.replace(/^[/\\]+/, "")}`;
  return normalized.replace(/\/+$/, "") || "/";
}

function workspaceAppMountPath(
  app: Pick<WorkspaceAppSummary, "path" | "url">,
): string {
  const rawUrl = app.url?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return normalizedWorkspaceAppMountPath(parsed.pathname);
      }
      // coercion-ok: invalid URL falls back to app path.
    } catch {
      // Fall through to the mounted path when optional URL metadata is invalid.
    }
  }
  return normalizedWorkspaceAppMountPath(app.path?.trim() || "/");
}

export function workspaceAppRouteForChildPath(
  app: Pick<WorkspaceAppSummary, "id" | "path" | "url">,
  childPath: string,
): string | null {
  const parsed = normalizeWorkspaceAppRoutePath(childPath);
  if (!parsed) return null;

  const mountPath = workspaceAppMountPath(app);
  const relativePathname =
    mountPath !== "/" &&
    (parsed.pathname === mountPath ||
      parsed.pathname.startsWith(`${mountPath}/`))
      ? parsed.pathname.slice(mountPath.length) || "/"
      : parsed.pathname;
  const routePath = workspaceAppRoute(app.id);
  const childRoute = `${relativePathname}${parsed.search}${parsed.hash}`;
  if (childRoute === "/") return routePath;
  const search = new URLSearchParams([["__workspace_app_path", childRoute]]);
  return `${routePath}?${search}`;
}

export function workspaceAppInitialPathFromSplat(
  routeSplat: string | undefined,
  search: string,
  hash: string,
): string | undefined {
  const appPath = new URLSearchParams(search).get("__workspace_app_path");
  if (appPath !== null) {
    const parsed = normalizeWorkspaceAppRoutePath(appPath);
    if (!parsed) return undefined;
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return path === "/" ? undefined : path;
  }

  const pathname = routeSplat?.trim()
    ? `/${routeSplat.trim().replace(/^[/\\]+/, "")}`
    : "/";
  const parsed = normalizeWorkspaceAppRoutePath(`${pathname}${search}${hash}`);
  if (!parsed) return undefined;
  const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  return path === "/" ? undefined : path;
}

/**
 * The deep path an `/apps/<id>/<rest>` route carries, for hosts that render the
 * pane from a layout rather than from the route component itself.
 */
export function workspaceAppInitialPathFromPathname(
  pathname: string,
  search = "",
  hash = "",
): string | undefined {
  const match = pathname.match(/^\/apps\/[^/]+\/(.+)$/);
  return workspaceAppInitialPathFromSplat(match?.[1], search, hash);
}

export function workspaceAppIdFromRoute(pathname: string): string | null {
  const match = pathname.match(/^\/apps\/([^/]+)(?:\/|$)/);
  if (!match) return null;
  try {
    const appId = decodeURIComponent(match[1]).trim();
    return appId || null;
  } catch {
    // coercion-ok: malformed app routes are inactive, not app ids.
    return null;
  }
}

// A mounted app's registry `url` is the Dispatch page that hosts it
// (`<dispatch>/apps/<id>`). Read from that same Dispatch, it is the page doing
// the framing, so framing it again nests Dispatch inside itself.
export function isWorkspaceAppHostPageUrl(
  app: Pick<WorkspaceAppSummary, "id" | "url">,
  dispatchOrigin: string | undefined,
): boolean {
  const rawUrl = app.url?.trim();
  if (!rawUrl || !dispatchOrigin) return false;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    // coercion-ok: a URL that does not parse is not Dispatch's page for the app.
    return false;
  }
  if (url.origin !== dispatchOrigin) return false;
  const pathname = url.pathname.replace(/\/+$/, "").toLowerCase();
  return pathname.endsWith(workspaceAppRoute(app.id.trim()).toLowerCase());
}

export function workspaceAppHref(app: WorkspaceAppSummary): string | null {
  if (app.status === "pending") {
    return app.builderUrl
      ? withBuilderUtmTrackingParams(app.builderUrl, {
          campaign: "product",
          content: "dispatch_branch",
        })
      : null;
  }
  const normalized = stripHostPageUrl(app);
  const base = normalized.path || normalized.url || null;
  if (!base || normalized.isDispatch) return base;
  return workspaceAppDirectHref(normalized, workspaceAppTargetPath(normalized));
}

export function workspaceAppTargetPath(app: {
  id?: string;
  path?: string | null;
  homePath?: string | null;
  url?: string | null;
}): string {
  const normalized = stripHostPageUrl(app);
  if (typeof normalized.homePath === "string") {
    return normalizeWorkspaceAppHomePath(normalized.homePath);
  }

  const rawUrl = normalized.url?.trim();
  if (rawUrl) {
    try {
      const url = new URL(rawUrl);
      if (
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.pathname !== "/"
      ) {
        return "/";
      }
    } catch {
      // coercion-ok: invalid app URLs use the default app home path.
    }
  }

  return normalizeWorkspaceAppHomePath(undefined);
}

export function workspaceAppDirectLaunchHref(app: {
  path?: string | null;
  url?: string | null;
  homePath?: string | null;
}): string | null {
  if (app.path?.trim()) return null;
  return workspaceAppDirectHref(app, workspaceAppTargetPath(app));
}

export function workspaceAppEmbedTarget(
  app: Pick<WorkspaceAppSummary, "path" | "url">,
): { path?: string; url?: string } {
  const url = app.url?.trim();
  if (url) return { url };

  const path = app.path.trim();
  return path.startsWith("/") ? { path } : path ? { url: path } : {};
}

function collapseRepeatedLeadingMountSegment(
  pathname: string,
  mountSegment?: string | null,
): string {
  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];
  const secondSegment = segments[1];
  if (!firstSegment || !secondSegment) return pathname;
  const first = firstSegment.toLowerCase();
  const second = secondSegment.toLowerCase();
  if (first !== second) return pathname;
  if (mountSegment && first !== mountSegment.toLowerCase()) return pathname;
  let start = 0;
  while (start + 1 < segments.length) {
    const current = segments[start];
    const next = segments[start + 1];
    if (!current || !next || current.toLowerCase() !== next.toLowerCase()) {
      break;
    }
    start += 1;
  }
  return `/${segments.slice(start).join("/")}`;
}

export function workspaceAppDirectHref(
  app: WorkspaceAppHrefSource,
  targetPath: string,
): string | null {
  const normalized = stripHostPageUrl(app);
  const target = targetPath.trim();
  if (!target || !target.startsWith("/") || target.startsWith("//")) {
    return null;
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(target, "https://agent-native.invalid");
  } catch {
    // coercion-ok: invalid relative target input has no safe href.
    return null;
  }
  const targetPathname = targetUrl.pathname || "/";

  let absoluteBase: URL | null = null;
  const rawUrl = normalized.url?.trim();
  if (rawUrl) {
    try {
      const parsedBase = new URL(rawUrl);
      if (parsedBase.protocol === "http:" || parsedBase.protocol === "https:") {
        absoluteBase = parsedBase;
      }
      // coercion-ok: invalid app URLs use the mounted path fallback below.
    } catch {
      absoluteBase = null;
    }
  }

  const mountedPath = normalized.path?.trim();
  const normalizedMountedPath = mountedPath
    ? `/${mountedPath.replace(/^[/\\]+/, "").split(/[?#]/, 1)[0]}`.replace(
        /\/+$/,
        "",
      ) || "/"
    : null;
  const basePath = absoluteBase ? absoluteBase.pathname : normalizedMountedPath;
  if (!basePath) return null;

  const mountSegment =
    normalizedMountedPath && normalizedMountedPath !== "/"
      ? normalizedMountedPath.split("/").filter(Boolean)[0]
      : basePath.split("/").filter(Boolean)[0];
  const normalizedBasePath =
    collapseRepeatedLeadingMountSegment(
      basePath.replace(/\/+$/, "") || "/",
      mountSegment,
    ) || "/";
  const cleanedTargetPathname = collapseRepeatedLeadingMountSegment(
    targetPathname,
    mountSegment,
  );
  const lowerBasePath = normalizedBasePath.toLowerCase();
  const lowerTargetPath = cleanedTargetPathname.toLowerCase();
  const targetIsMountedPath =
    normalizedBasePath !== "/" &&
    (lowerTargetPath === lowerBasePath ||
      lowerTargetPath.startsWith(`${lowerBasePath}/`));
  const resolvedPath = targetIsMountedPath
    ? cleanedTargetPathname === "/"
      ? normalizedBasePath
      : `${normalizedBasePath}${cleanedTargetPathname.slice(normalizedBasePath.length)}`
    : normalizedBasePath === "/"
      ? cleanedTargetPathname
      : cleanedTargetPathname === "/"
        ? normalizedBasePath
        : `${normalizedBasePath}/${cleanedTargetPathname.replace(/^\/+/, "")}`;

  if (absoluteBase) {
    absoluteBase.pathname = resolvedPath;
    if (target.includes("?")) absoluteBase.search = targetUrl.search;
    if (target.includes("#")) absoluteBase.hash = targetUrl.hash;
    return absoluteBase.toString();
  }

  return `${resolvedPath}${targetUrl.search}${targetUrl.hash}`;
}

export function isPendingBuilderHref(app: WorkspaceAppSummary): boolean {
  return app.status === "pending" && !!app.builderUrl;
}

export function isInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    // coercion-ok: cross-origin access error on window.top proves this window is framed.
    return true;
  }
}

export function isEmbeddedInExternalHost(): boolean {
  if (typeof window === "undefined") return false;
  if (isInBuilderFrame() || getClientSurface() !== "web" || isInIframe()) {
    return true;
  }
  const search = window.location.search;
  return new URLSearchParams(search).get("electron") === "1";
}

export function shouldOpenWorkspaceAppInTopWindow(): boolean {
  return isEmbeddedInExternalHost();
}

export function navigateToWorkspaceApp(href: string): boolean {
  if (typeof window === "undefined") return false;

  try {
    const targetUrl = new URL(href, window.location.href);
    if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") {
      return false;
    }
    const useTopWindow =
      (isInBuilderFrame() || getClientSurface() !== "web") &&
      Boolean(window.top);
    const targetWindow = useTopWindow && window.top ? window.top : window;
    targetWindow.location.href = targetUrl.href;
    return true;
  } catch {
    // coercion-ok: a blocked top-window assignment is an expected fallback signal.
    return false;
  }
}

/**
 * Mounted workspace apps plus the chat-first default built-ins that are part
 * of this workspace. `enabledBuiltinAppIds` must come from the server
 * (list-connected-agents entries with source "builtin"), which already applies
 * the builder's `agent-native.builtinAgents` config. While it is unknown, no
 * default is added. `extraApps` fill missing rows and configured built-in URLs.
 */
export function mergeChatFirstWorkspaceApps(
  apps: readonly WorkspaceAppSummary[] | undefined,
  enabledBuiltinAppIds: readonly string[] | undefined,
  extraApps: readonly {
    id: string;
    name: string;
    description?: string | null;
    url?: string | null;
    source?: WorkspaceAppSource;
    hiddenFromLaunchers?: boolean;
  }[] = [],
): WorkspaceAppSummary[] {
  const enabledBuiltins = new Set(
    (enabledBuiltinAppIds ?? []).map((id) => id.trim().toLowerCase()),
  );
  const merged = new Map<string, WorkspaceAppSummary>();
  for (const id of CHAT_FIRST_DEFAULT_APP_IDS) {
    if (!enabledBuiltins.has(id)) continue;
    const fallback = DEFAULT_WORKSPACE_APP_DESCRIPTIONS[id];
    merged.set(id, {
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      description: fallback?.text,
      defaultDescriptionKey: fallback?.key,
      path: "/",
      url: defaultWorkspaceAppUrl(CANONICAL_WORKSPACE_SSO_APP_ORIGINS[id]),
      status: "ready",
      source: "builtin",
    });
  }
  for (const app of apps ?? []) {
    const id = app.id.trim().toLowerCase();
    const fallback = DEFAULT_WORKSPACE_APP_DESCRIPTIONS[id];
    merged.set(id, {
      ...app,
      id,
      source: app.source ?? "workspace",
      description: app.description ?? fallback?.text,
      defaultDescriptionKey:
        app.description === undefined ||
        app.description === null ||
        app.description === fallback?.text
          ? fallback?.key
          : undefined,
    });
  }

  for (const app of extraApps) {
    const id = app.id.trim().toLowerCase();
    if (!id) continue;
    const existing = merged.get(id);
    if (existing) {
      if (existing.source === "builtin" && app.source === "builtin") {
        merged.set(id, {
          ...existing,
          name: app.name.trim() || existing.name,
          description: app.description ?? existing.description,
          url: app.url?.trim() || existing.url,
          ...(app.hiddenFromLaunchers ? { hiddenFromLaunchers: true } : {}),
        });
      }
      continue;
    }
    merged.set(id, {
      id,
      name: app.name.trim() || id,
      description: app.description ?? undefined,
      path: "",
      url: app.url?.trim() || null,
      status: "ready",
      source: app.source ?? "connected",
      ...(app.hiddenFromLaunchers ? { hiddenFromLaunchers: true } : {}),
    });
  }

  return [...merged.values()];
}
