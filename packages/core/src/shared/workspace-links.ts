import { normalizeWorkspaceAppHomePath } from "./workspace-app-audience.js";

/**
 * Builds every cross-app workspace link from registry facts.
 *
 * Registry contract: `url` is the app's address (absolute, its own mount,
 * never a Dispatch page) or absent, and `path` is its mount on the workspace
 * origin. Routes such as Dispatch's `/apps/<id>` are derived here, never
 * stored. Callers pass every input explicitly; nothing here reads the
 * environment, so a missing input is a typed failure, never a guessed URL.
 */

export const DISPATCH_PAGES = [
  "overview",
  "apps",
  "vault",
  "workspace",
  "settings/integrations",
  "settings/api-keys",
] as const;

export type DispatchPage = (typeof DISPATCH_PAGES)[number];

export const WORKSPACE_APP_CHILD_PATH_PARAM = "__workspace_app_path";

export interface WorkspaceLinkApp {
  id: string;
  path?: string | null;
  url?: string | null;
  homePath?: string | null;
  isDispatch?: boolean;
}

export interface WorkspaceLinkContext {
  apps: readonly WorkspaceLinkApp[];
  /**
   * Where apps without a `url` are mounted: an absolute origin, or
   * `"same-origin"` for root-relative links. Absent means such apps fail
   * with `no-address`.
   */
  fallbackOrigin?: string | null;
}

export type WorkspaceLink =
  | { kind: "app-base"; appId: string }
  | { kind: "app-home"; appId: string }
  | { kind: "app-mcp"; appId: string }
  | { kind: "app-path"; appId: string; path: string }
  | { kind: "dispatch-page"; page: DispatchPage }
  | { kind: "dispatch-app-page"; appId: string; childPath?: string };

export type WorkspaceLinkFailureReason =
  | "unknown-app"
  | "no-dispatch"
  | "no-address"
  | "invalid-address"
  | "invalid-child-path";

export type WorkspaceLinkResult =
  | { ok: true; url: string }
  | { ok: false; reason: WorkspaceLinkFailureReason; appId?: string };

interface Address {
  origin: string;
  pathname: string;
}

function fail(
  reason: WorkspaceLinkFailureReason,
  appId?: string,
): WorkspaceLinkResult {
  return appId ? { ok: false, reason, appId } : { ok: false, reason };
}

function trimSlashes(pathname: string): string {
  return pathname.replace(/\/+$/, "");
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    // coercion-ok: callers turn null into the typed invalid-address failure.
    return null;
  }
}

function normalizeMountPath(value: string): string | null {
  const raw = value.trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  if (/[\u0000- \u007f\\?#]/.test(raw)) return null;
  return trimSlashes(raw.replace(/\/{2,}/g, "/"));
}

function appAddress(
  app: WorkspaceLinkApp,
  fallbackOrigin: string | null | undefined,
):
  | { ok: true; address: Address }
  | { ok: false; reason: WorkspaceLinkFailureReason } {
  const url = app.url?.trim();
  if (url) {
    const parsed = parseHttpUrl(url);
    if (!parsed) return { ok: false, reason: "invalid-address" };
    return {
      ok: true,
      address: {
        origin: parsed.origin,
        pathname: trimSlashes(parsed.pathname),
      },
    };
  }

  const fallback = fallbackOrigin?.trim();
  if (!fallback) return { ok: false, reason: "no-address" };
  const mount = normalizeMountPath(app.path ?? "");
  if (mount === null) return { ok: false, reason: "no-address" };
  if (fallback === "same-origin") {
    return { ok: true, address: { origin: "", pathname: mount } };
  }
  const origin = parseHttpUrl(fallback);
  if (!origin) return { ok: false, reason: "invalid-address" };
  return { ok: true, address: { origin: origin.origin, pathname: mount } };
}

function join(address: Address, suffix = "", search = ""): string {
  const tail = suffix.replace(/^\/+/, "");
  const pathname = tail ? `${address.pathname}/${tail}` : address.pathname;
  return `${address.origin}${pathname || (address.origin ? "" : "/")}${search}`;
}

function findApp(
  apps: readonly WorkspaceLinkApp[],
  appId: string,
): WorkspaceLinkApp | undefined {
  const target = appId.trim().toLowerCase();
  return apps.find((app) => app.id.trim().toLowerCase() === target);
}

/** Why a registry entry's `url` breaks the address contract, or null when it holds (absent is allowed). */
export function workspaceAppAddressProblem(
  app: Pick<WorkspaceLinkApp, "id" | "url">,
): string | null {
  const raw = app.url;
  if (raw === null || raw === undefined) return null;
  const url = parseHttpUrl(raw);
  if (!url) return "url is not an absolute http(s) address";
  if (url.search || url.hash || raw.includes("?") || raw.includes("#")) {
    return "url carries a query or fragment";
  }
  if (raw.endsWith("/")) return "url has a trailing slash";
  const route = `/apps/${encodeURIComponent(app.id.trim())}`.toLowerCase();
  if (url.pathname.toLowerCase().endsWith(route)) {
    return "url is a Dispatch app page, not the app's address";
  }
  return null;
}

/** Reads registry entries from a `{ apps }` payload or a bare array, skipping malformed rows. */
export function parseWorkspaceLinkApps(payload: unknown): WorkspaceLinkApp[] {
  const wrapped =
    payload && typeof payload === "object" && "apps" in payload
      ? payload.apps
      : undefined;
  const rows: unknown[] = Array.isArray(wrapped)
    ? wrapped
    : Array.isArray(payload)
      ? payload
      : [];
  return rows.flatMap((row): WorkspaceLinkApp[] => {
    if (!row || typeof row !== "object") return [];
    const record = row as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (!id) return [];
    return [
      {
        id,
        path: typeof record.path === "string" ? record.path : null,
        url: typeof record.url === "string" ? record.url : null,
        homePath: typeof record.homePath === "string" ? record.homePath : null,
        ...(typeof record.isDispatch === "boolean"
          ? { isDispatch: record.isDispatch }
          : {}),
      },
    ];
  });
}

export function findDispatchApp(
  apps: readonly WorkspaceLinkApp[],
): WorkspaceLinkApp | undefined {
  return (
    apps.find((app) => app.isDispatch === true) ??
    apps.find(
      (app) =>
        app.isDispatch === undefined &&
        app.id.trim().toLowerCase() === "dispatch",
    )
  );
}

function childRoute(
  address: Address,
  childPath: string,
): { ok: true; route: string } | { ok: false } {
  if (
    !childPath.startsWith("/") ||
    childPath.startsWith("//") ||
    /[\u0000-\u001f\u007f]/.test(childPath)
  ) {
    return { ok: false };
  }
  let parsed: URL;
  try {
    parsed = new URL(childPath, "https://agent-native.invalid");
  } catch {
    // coercion-ok: reported as the typed invalid-child-path failure.
    return { ok: false };
  }
  const mount = address.pathname;
  const pathname =
    mount &&
    (parsed.pathname === mount || parsed.pathname.startsWith(`${mount}/`))
      ? parsed.pathname.slice(mount.length) || "/"
      : parsed.pathname;
  return { ok: true, route: `${pathname}${parsed.search}${parsed.hash}` };
}

export function resolveWorkspaceLink(
  context: WorkspaceLinkContext,
  link: WorkspaceLink,
): WorkspaceLinkResult {
  if (link.kind === "dispatch-page") {
    const dispatch = findDispatchApp(context.apps);
    if (!dispatch) return fail("no-dispatch");
    const resolved = appAddress(dispatch, context.fallbackOrigin);
    if (!resolved.ok) return fail(resolved.reason, dispatch.id);
    return { ok: true, url: join(resolved.address, link.page) };
  }

  const app = findApp(context.apps, link.appId);
  if (!app) return fail("unknown-app", link.appId);
  const resolved = appAddress(app, context.fallbackOrigin);
  if (!resolved.ok) return fail(resolved.reason, app.id);
  const address = resolved.address;

  switch (link.kind) {
    case "app-base":
      return { ok: true, url: join(address) };
    case "app-home": {
      const homePath = normalizeWorkspaceAppHomePath(app.homePath);
      return { ok: true, url: join(address, homePath === "/" ? "" : homePath) };
    }
    case "app-mcp":
      return { ok: true, url: join(address, "mcp") };
    case "app-path": {
      const child = childRoute(address, link.path);
      if (!child.ok) return fail("invalid-child-path", app.id);
      return {
        ok: true,
        url: child.route === "/" ? join(address) : join(address, child.route),
      };
    }
    case "dispatch-app-page": {
      const dispatch = findDispatchApp(context.apps);
      if (!dispatch) return fail("no-dispatch");
      const dispatchAddress = appAddress(dispatch, context.fallbackOrigin);
      if (!dispatchAddress.ok) return fail(dispatchAddress.reason, dispatch.id);
      const route = `apps/${encodeURIComponent(app.id)}`;
      if (link.childPath === undefined) {
        return { ok: true, url: join(dispatchAddress.address, route) };
      }
      const child = childRoute(address, link.childPath);
      if (!child.ok) return fail("invalid-child-path", app.id);
      if (child.route === "/") {
        return { ok: true, url: join(dispatchAddress.address, route) };
      }
      const search = new URLSearchParams([
        [WORKSPACE_APP_CHILD_PATH_PARAM, child.route],
      ]);
      return {
        ok: true,
        url: join(dispatchAddress.address, route, `?${search}`),
      };
    }
  }
}
