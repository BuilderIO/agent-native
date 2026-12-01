import {
  coreTemplates,
  getTemplate,
} from "@agent-native/core/cli/templates-meta";
import { isTruthyRuntimeValue } from "@agent-native/core/shared/runtime-config";
import {
  type DispatchPage,
  findDispatchApp,
  resolveWorkspaceLink,
  type WorkspaceLinkApp,
  type WorkspaceLinkContext,
} from "@agent-native/core/shared/workspace-links";
import { useEffect, useMemo, useState } from "react";

export interface OrgSwitcherAppLink {
  id: string;
  name: string;
  href: string;
  description?: string;
  icon?: string;
  isDispatch: boolean;
  status?: "ready" | "pending";
  /** Registry facts every href is resolved from. */
  workspaceApp?: WorkspaceLinkApp;
}

export interface VisibleOrgAppLinks {
  links: OrgSwitcherAppLink[];
  overflowCount: number;
}

type RuntimeEnv = Record<string, string | boolean | undefined>;

const DISPATCH_ID = "dispatch";
export const ORG_SWITCHER_MAX_APP_LINKS = 9;

// Every deploy preset mounts Dispatch at /dispatch; used only until the
// registry, which always lists Dispatch, has loaded.
const DEFAULT_DISPATCH_APP: WorkspaceLinkApp = {
  id: DISPATCH_ID,
  path: "/dispatch",
  isDispatch: true,
};

function runtimeEnv(): RuntimeEnv {
  return (
    (
      import.meta as unknown as {
        env?: RuntimeEnv;
      }
    ).env ?? {}
  );
}

function envString(env: RuntimeEnv, key: string): string | undefined {
  const value = env[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function envFlag(env: RuntimeEnv, key: string): boolean {
  return isTruthyRuntimeValue(env[key]);
}

function projectedWorkspaceRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    (
      window as Window & {
        __AGENT_NATIVE_CONFIG__?: { workspaceRuntime?: unknown };
      }
    ).__AGENT_NATIVE_CONFIG__?.workspaceRuntime === true
  );
}

function titleCase(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function workspaceLinkContext(
  apps: readonly WorkspaceLinkApp[],
  env: RuntimeEnv,
): WorkspaceLinkContext {
  const gatewayUrl = envString(env, "VITE_WORKSPACE_GATEWAY_URL");
  let fallbackOrigin = "same-origin";
  if (gatewayUrl) {
    try {
      fallbackOrigin = new URL(gatewayUrl).origin;
    } catch {
      // coercion-ok: a malformed gateway URL leaves same-origin links, which
      // is what the page would resolve relative hrefs against anyway.
    }
  }
  return {
    apps: findDispatchApp(apps) ? apps : [...apps, DEFAULT_DISPATCH_APP],
    fallbackOrigin,
  };
}

function appEntryToLink(
  entry: unknown,
  env: RuntimeEnv,
): OrgSwitcherAppLink | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!id) return null;

  const isDispatch =
    typeof record.isDispatch === "boolean"
      ? record.isDispatch
      : id === DISPATCH_ID;
  const parsed: WorkspaceLinkApp = {
    id,
    path:
      typeof record.path === "string" && record.path.trim()
        ? record.path.trim()
        : `/${id}`,
    url:
      typeof record.url === "string" && record.url.trim()
        ? record.url.trim()
        : null,
    ...(typeof record.homePath === "string"
      ? { homePath: record.homePath }
      : {}),
    isDispatch,
  };
  const context = workspaceLinkContext([parsed], env);
  const base = resolveWorkspaceLink(context, { kind: "app-base", appId: id });
  // Keep the address the env resolved, so later Dispatch-page lookups that
  // run without this env still land on the same origin.
  const workspaceApp: WorkspaceLinkApp =
    base.ok && !parsed.url && /^https?:/i.test(base.url)
      ? { ...parsed, url: base.url }
      : parsed;
  const status = record.status === "pending" ? "pending" : "ready";
  const builderUrl =
    typeof record.builderUrl === "string" && record.builderUrl.trim()
      ? record.builderUrl.trim()
      : null;
  const resolved =
    status === "pending" && builderUrl
      ? ({ ok: true, url: builderUrl } as const)
      : resolveWorkspaceLink(
          workspaceLinkContext([workspaceApp], env),
          isDispatch
            ? { kind: "dispatch-page", page: "overview" }
            : { kind: "app-home", appId: id },
        );
  if (!resolved.ok) return null;
  const icon =
    typeof record.icon === "string" && record.icon.trim()
      ? record.icon.trim()
      : getTemplate(id)?.icon;

  return {
    id,
    name:
      typeof record.name === "string" && record.name.trim()
        ? record.name.trim()
        : titleCase(id),
    href: resolved.url,
    description:
      typeof record.description === "string" && record.description.trim()
        ? record.description.trim()
        : undefined,
    ...(icon ? { icon } : {}),
    isDispatch,
    status,
    workspaceApp,
  };
}

function sortAppLinks(apps: OrgSwitcherAppLink[]): OrgSwitcherAppLink[] {
  return [...apps].sort((a, b) => {
    if (a.isDispatch && !b.isDispatch) return -1;
    if (!a.isDispatch && b.isDispatch) return 1;
    if (a.status === "pending" && b.status !== "pending") return 1;
    if (a.status !== "pending" && b.status === "pending") return -1;
    return a.name.localeCompare(b.name);
  });
}

function dedupeAppLinks(apps: OrgSwitcherAppLink[]): OrgSwitcherAppLink[] {
  const seen = new Set<string>();
  const deduped: OrgSwitcherAppLink[] = [];
  for (const app of apps) {
    if (seen.has(app.id)) continue;
    seen.add(app.id);
    deduped.push(app);
  }
  return deduped;
}

export function parseWorkspaceAppLinks(
  payload: unknown,
  env: RuntimeEnv = runtimeEnv(),
): OrgSwitcherAppLink[] | null {
  const rawApps = Array.isArray((payload as { apps?: unknown[] })?.apps)
    ? (payload as { apps: unknown[] }).apps
    : Array.isArray(payload)
      ? payload
      : null;
  if (!rawApps) return null;

  const apps = rawApps
    .map((entry) => appEntryToLink(entry, env))
    .filter((app): app is OrgSwitcherAppLink => Boolean(app));

  return apps.length ? sortAppLinks(dedupeAppLinks(apps)) : null;
}

export function parseWorkspaceAppLinksJson(
  raw: string | undefined,
  env: RuntimeEnv = runtimeEnv(),
): OrgSwitcherAppLink[] | null {
  if (!raw) return null;
  try {
    return parseWorkspaceAppLinks(JSON.parse(raw), env);
  } catch {
    return null;
  }
}

export function defaultOrgAppLinks(): OrgSwitcherAppLink[] {
  return sortAppLinks(
    coreTemplates()
      .filter((template) => !template.hidden && template.prodUrl)
      .flatMap((template) => {
        const isDispatch = template.name === DISPATCH_ID;
        // Catalog prodUrls are landing pages already, hence homePath "/".
        const workspaceApp: WorkspaceLinkApp = {
          id: template.name,
          url: template.prodUrl!,
          homePath: "/",
          isDispatch,
        };
        const resolved = resolveWorkspaceLink(
          { apps: [workspaceApp] },
          isDispatch
            ? { kind: "dispatch-page", page: "overview" }
            : { kind: "app-home", appId: template.name },
        );
        if (!resolved.ok) return [];
        return [
          {
            id: template.name,
            name: template.label,
            href: resolved.url,
            description: template.hint,
            icon: template.icon,
            isDispatch,
            status: "ready" as const,
            workspaceApp,
          },
        ];
      }),
  );
}

export function isWorkspaceAppEnvironment(
  env: RuntimeEnv = runtimeEnv(),
): boolean {
  return (
    envFlag(env, "VITE_AGENT_NATIVE_WORKSPACE") ||
    projectedWorkspaceRuntime() ||
    Boolean(envString(env, "VITE_WORKSPACE_GATEWAY_URL")) ||
    Boolean(envString(env, "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON"))
  );
}

function dispatchPageHref(
  apps: OrgSwitcherAppLink[],
  page: DispatchPage,
  env: RuntimeEnv,
): string {
  const registry = apps.flatMap((app) =>
    app.workspaceApp ? [app.workspaceApp] : [],
  );
  const resolved = resolveWorkspaceLink(workspaceLinkContext(registry, env), {
    kind: "dispatch-page",
    page,
  });
  if (resolved.ok) return resolved.url;
  const fallback = resolveWorkspaceLink(workspaceLinkContext([], env), {
    kind: "dispatch-page",
    page,
  });
  if (!fallback.ok) {
    throw new Error(`Cannot resolve the Dispatch ${page} page`);
  }
  return fallback.url;
}

export function dispatchOverviewHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "overview", env);
}

export function dispatchAppsHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "apps", env);
}

export function dispatchVaultHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "vault", env);
}

/** Dispatch's Resources page, where workspace resources are edited. */
export function dispatchResourcesHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "workspace", env);
}

export function dispatchIntegrationsHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "settings/integrations", env);
}

export function dispatchApiKeysHref(
  apps: OrgSwitcherAppLink[],
  env: RuntimeEnv = runtimeEnv(),
): string {
  return dispatchPageHref(apps, "settings/api-keys", env);
}

export function visibleOrgAppLinks(
  apps: OrgSwitcherAppLink[],
  max = ORG_SWITCHER_MAX_APP_LINKS,
): VisibleOrgAppLinks {
  const links = sortAppLinks(apps).slice(0, max);
  return {
    links,
    overflowCount: Math.max(0, apps.length - links.length),
  };
}

function initialWorkspaceLinks(env: RuntimeEnv): OrgSwitcherAppLink[] {
  return [
    {
      id: DISPATCH_ID,
      name: "Dispatch",
      href: dispatchPageHref([], "overview", env),
      description: "Workspace hub",
      icon: getTemplate(DISPATCH_ID)?.icon,
      isDispatch: true,
      status: "ready",
      workspaceApp: DEFAULT_DISPATCH_APP,
    },
  ];
}

export function workspaceAppFetchUrls(env: RuntimeEnv): string[] {
  const urls = [
    "/_agent-native/actions/list-workspace-apps?includeAgentCards=false",
  ];
  const gatewayUrl = envString(env, "VITE_WORKSPACE_GATEWAY_URL");
  if (gatewayUrl) {
    try {
      const gateway = new URL(gatewayUrl);
      const localGateway = [
        "localhost",
        "127.0.0.1",
        "0.0.0.0",
        "::1",
      ].includes(gateway.hostname.replace(/^\[|\]$/g, "").toLowerCase());
      if (localGateway) {
        urls.push(new URL("/_workspace/apps", gateway).toString());
      }
    } catch {
      // coercion-ok: malformed gateway URL leaves the authenticated action as
      // the only hosted source.
    }
  }
  return urls;
}

export interface UseOrgSwitcherAppLinksResult {
  apps: OrgSwitcherAppLink[];
  isWorkspace: boolean;
  isLoading: boolean;
  dispatchHref: string;
  dispatchAllAppsHref: string;
  dispatchVaultHref: string;
  dispatchResourcesHref: string;
}

export function useOrgSwitcherAppLinks(
  enabled: boolean,
): UseOrgSwitcherAppLinksResult {
  const env = useMemo(() => runtimeEnv(), []);
  const isWorkspace = useMemo(() => isWorkspaceAppEnvironment(env), [env]);
  const [apps, setApps] = useState<OrgSwitcherAppLink[]>(() =>
    isWorkspace ? initialWorkspaceLinks(env) : defaultOrgAppLinks(),
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !isWorkspace) return;
    let cancelled = false;

    async function refresh() {
      setIsLoading(true);
      try {
        for (const url of workspaceAppFetchUrls(env)) {
          try {
            const response = await fetch(url, {
              credentials: "include",
              headers: { accept: "application/json" },
            });
            if (!response.ok) continue;
            const parsed = await response.json().catch(() => null);
            const links = parseWorkspaceAppLinks(parsed, env);
            if (links?.length) {
              if (!cancelled) setApps(links);
              return;
            }
          } catch {
            // Try the next source; the static manifest remains available.
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void refresh();
    return () => {
      cancelled = true;
    };
  }, [enabled, env, isWorkspace]);

  return {
    apps,
    isWorkspace,
    isLoading,
    dispatchHref: dispatchOverviewHref(apps, env),
    dispatchAllAppsHref: dispatchAppsHref(apps, env),
    dispatchVaultHref: dispatchVaultHref(apps, env),
    dispatchResourcesHref: dispatchResourcesHref(apps, env),
  };
}
