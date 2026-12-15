import { trackEvent } from "@agent-native/core/client/analytics";
import {
  injectedAgentNativeAppId,
  injectedAgentNativeConfig,
} from "@agent-native/core/client/app-config";
import { useT } from "@agent-native/core/client/i18n";
import {
  isSessionNavigationPending,
  navigateForSession,
  useSession,
} from "@agent-native/core/client/use-session";
import type {
  AgentNativeDeploymentEnvironment,
  AgentNativeConfig,
} from "@agent-native/core/config";
import { getAppStatus } from "@agent-native/core/shared/app-status";
import {
  BETA_FORCE_QUERY_PARAM,
  BETA_FORCE_SESSION_STORAGE_KEY,
  BETA_OPT_OUT_QUERY_PARAM,
  BETA_OPT_OUT_STORAGE_KEY,
  BETA_REDIRECT_DURATION_MS,
  BETA_REDIRECT_STORAGE_KEY,
  buildAutomaticBetaRedirectUrl,
  buildEnvironmentOptOutUrl,
  buildEnvironmentUrl,
  resolveEnvironmentTargets,
  type EnvironmentBadgeTargets,
} from "@agent-native/core/shared/environment-lanes";
import { useAppSidebar } from "@agent-native/toolkit/app-shell";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  Menu,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Button } from "@agent-native/toolkit/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/popover";
import { cn } from "@agent-native/toolkit/utils";
import { useEffect, useMemo, useRef, useState } from "react";

import { FeedbackButton } from "../feedback/FeedbackButton.js";
import { isBuilderIoEmployee } from "./is-builder-io-employee.js";

export { isBuilderIoEmployee };

export {
  BETA_FORCE_QUERY_PARAM,
  BETA_FORCE_SESSION_STORAGE_KEY,
  BETA_OPT_OUT_DURATION_MS,
  BETA_OPT_OUT_QUERY_PARAM,
  BETA_OPT_OUT_STORAGE_KEY,
  BETA_REDIRECT_DURATION_MS,
  BETA_REDIRECT_STORAGE_KEY,
  buildAutomaticBetaRedirectUrl,
  buildEnvironmentOptOutUrl,
  buildEnvironmentUrl,
  resolveEnvironmentTargets,
  type EnvironmentBadgeTargets,
} from "@agent-native/core/shared/environment-lanes";

export function isAgentNativeDesktopUserAgent(
  userAgent: string | undefined,
): boolean {
  return /AgentNativeDesktop/i.test(userAgent ?? "");
}

const SHARED_WORKSPACE_HOSTS = new Set([
  "apps.agent-native.com",
  "labs.agent-native.com",
]);

export function resolveEnvironmentChannel(
  config: AgentNativeConfig,
  hostname: string | undefined,
): Extract<
  AgentNativeDeploymentEnvironment,
  "local" | "beta" | "production"
> | null {
  const configured = config.deployment?.environment;
  if (
    configured === "local" ||
    configured === "beta" ||
    configured === "production"
  ) {
    return configured;
  }

  if (!hostname) return null;
  const host = hostname.trim().toLowerCase();
  if (SHARED_WORKSPACE_HOSTS.has(host)) return "production";
  if (!resolveEnvironmentTargets(host)) return null;
  return host.startsWith("beta.") ? "beta" : "production";
}

export function isBetaOptOutActive(
  value: string | number | null | undefined,
  now = Date.now(),
): boolean {
  const expiry = typeof value === "number" ? value : Number(value);
  return Number.isFinite(expiry) && expiry > now;
}

function readBetaOptOutUntil(now = Date.now()): number | null {
  if (typeof window === "undefined") return null;

  try {
    const value = window.localStorage.getItem(BETA_OPT_OUT_STORAGE_KEY);
    if (isBetaOptOutActive(value, now)) return Number(value);
    if (value !== null) {
      window.localStorage.removeItem(BETA_OPT_OUT_STORAGE_KEY);
    }
  } catch {
    // coercion-ok: browser storage access is optional; the current URL remains authoritative.
    // Private browsing can deny storage access. The switcher still works;
    // the current navigation remains the explicit source of truth.
  }
  return null;
}

function rememberBetaRedirectPreference(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      BETA_REDIRECT_STORAGE_KEY,
      String(Date.now() + BETA_REDIRECT_DURATION_MS),
    );
  } catch {
    // coercion-ok: the marker is only a performance hint; session auth remains authoritative.
  }
}

function rememberForcedProductionSession(sourceHref: string): boolean {
  let forcedByQuery = false;
  try {
    forcedByQuery =
      new URL(sourceHref).searchParams.get(BETA_FORCE_QUERY_PARAM) === "true";
  } catch {
    // coercion-ok: the browser supplied an invalid location.
  }

  if (typeof window === "undefined") return forcedByQuery;

  try {
    if (forcedByQuery) {
      window.sessionStorage.setItem(BETA_FORCE_SESSION_STORAGE_KEY, "1");
    }
    return (
      forcedByQuery ||
      window.sessionStorage.getItem(BETA_FORCE_SESSION_STORAGE_KEY) === "1"
    );
  } catch {
    // coercion-ok: session storage is optional; the current URL remains authoritative.
    return forcedByQuery;
  }
}

function consumeBetaOptOutQueryParam(
  sourceHref: string,
  now = Date.now(),
): boolean {
  let target: URL;
  try {
    target = new URL(sourceHref);
  } catch {
    // coercion-ok: the browser supplied an invalid location.
    return false;
  }

  const rawExpiry = target.searchParams.get(BETA_OPT_OUT_QUERY_PARAM);
  if (rawExpiry === null) return false;

  const active = isBetaOptOutActive(rawExpiry, now);
  target.searchParams.delete(BETA_OPT_OUT_QUERY_PARAM);
  try {
    if (active) {
      window.localStorage.setItem(
        BETA_OPT_OUT_STORAGE_KEY,
        String(Number(rawExpiry)),
      );
      window.localStorage.removeItem(BETA_REDIRECT_STORAGE_KEY);
    }
    window.history.replaceState(null, "", target.toString());
  } catch {
    // coercion-ok: browser history/storage access is optional; the page must still load.
    // A browser that denies storage/history access must not block the page.
  }
  return active;
}

export type EnvironmentBadgePlacement = "fixed" | "inline";

function environmentBadgeFontClass(label: string, collapsed: boolean) {
  return collapsed && label.trim().toLowerCase() === "alpha"
    ? "text-[9px]"
    : undefined;
}

const environmentBadgePlacementClasses = {
  fixed:
    "fixed bottom-3 left-3 z-[100] h-6 min-w-0 rounded-xl px-2 text-[11px] font-semibold uppercase tracking-[0.5px] shadow-sm backdrop-blur-sm",
  inline:
    "relative z-0 inline-flex h-5 min-w-0 shrink-0 rounded-md px-1.5 text-[10px] font-semibold uppercase tracking-[0.5px] shadow-sm backdrop-blur-sm",
} satisfies Record<EnvironmentBadgePlacement, string>;

const environmentBadgeLayoutClasses = {
  fixed: "fixed bottom-3 left-3 z-[100]",
  inline: "shrink-0",
} satisfies Record<EnvironmentBadgePlacement, string>;

function EnvironmentBadgeContent({
  environment,
  placement,
  targets,
  badgeText,
  labeled,
  collapsed,
  className,
}: {
  environment: "beta" | "production";
  placement: EnvironmentBadgePlacement;
  targets: EnvironmentBadgeTargets;
  badgeText?: string;
  labeled: boolean;
  collapsed: boolean;
  className?: string;
}) {
  const t = useT();
  const [isHidden, setIsHidden] = useState(false);
  const { session } = useSession();
  const isBuilder = isBuilderIoEmployee(session?.email);

  if (typeof window === "undefined") return null;
  if (isHidden) return null;

  const currentHref = window.location.href;
  const betaHref = buildEnvironmentUrl(currentHref, targets.betaHost);
  const productionHref = buildEnvironmentOptOutUrl(
    currentHref,
    targets.productionHost,
  );
  const switchHref = environment === "beta" ? productionHref : betaHref;
  if (!switchHref) return null;

  const label = badgeText ?? "alpha";
  const title =
    environment === "beta"
      ? t("environmentBadge.betaTitle", {
          label: label.charAt(0).toUpperCase() + label.slice(1),
        })
      : t("environmentBadge.productionTitle");

  const badgeClasses = cn(
    environmentBadgePlacementClasses[placement],
    environmentBadgeFontClass(label, collapsed),
    environment === "beta"
      ? "border-primary/80"
      : "border-border/80 bg-background/95 text-foreground",
    className,
  );

  const menuBadgeClasses = cn(
    environmentBadgeLayoutClasses[placement],
    "font-semibold uppercase",
    environmentBadgeFontClass(label, collapsed),
    className,
  );

  if (!isBuilder) {
    if (!labeled) return null;
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button
            aria-label={t("environmentBadge.activeDevelopment")}
            className={badgeClasses}
            size="sm"
            variant={environment === "beta" ? "default" : "outline"}
          >
            {label}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[280px] p-4"
          side={placement === "inline" ? "bottom" : "top"}
          sideOffset={8}
        >
          <div className="text-sm font-semibold leading-5">
            {t("environmentBadge.activeDevelopment")}
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            {t("environmentBadge.feedbackPrompt")}
          </div>
          <FeedbackButton
            align="start"
            className="mt-4 w-full justify-center"
            side="bottom"
            variant="outlined"
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Menu>
      <MenuTrigger
        render={
          <Badge
            render={<button type="button" />}
            aria-label={t("environmentBadge.openSwitcher", { title })}
            className={menuBadgeClasses}
            variant={environment === "beta" ? "solid" : "outline"}
            size="xs"
            color="gray"
            highContrast
          />
        }
      >
        {label}
      </MenuTrigger>
      <MenuPopup
        side={placement === "inline" ? "bottom" : "top"}
        align="start"
        sideOffset={8}
        aria-label={title}
      >
        <MenuGroupLabel>{title}</MenuGroupLabel>
        <MenuLinkItem href={switchHref}>
          {environment === "beta"
            ? t("environmentBadge.switchToProduction")
            : t("environmentBadge.goToBeta")}
        </MenuLinkItem>
        <MenuItem onClick={() => setIsHidden(true)}>
          {t("environmentBadge.hideBadge")}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}

function LocalEnvironmentBadge({
  placement,
  badgeText = "alpha",
  collapsed,
  className,
}: {
  placement: EnvironmentBadgePlacement;
  badgeText?: string;
  collapsed: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <div
      aria-label={t("environmentBadge.localDevelopment")}
      className={cn(
        environmentBadgePlacementClasses[placement],
        environmentBadgeFontClass(badgeText, collapsed),
        "pointer-events-none inline-flex select-none items-center justify-center border border-border/80 bg-background/95 text-foreground",
        className,
      )}
      role="status"
    >
      {badgeText}
    </div>
  );
}

function ProductionEnvironmentBadge({
  placement,
  targets,
  badgeText,
  labeled,
  collapsed,
  className,
}: {
  placement: EnvironmentBadgePlacement;
  targets: EnvironmentBadgeTargets;
  badgeText?: string;
  labeled: boolean;
  collapsed: boolean;
  className?: string;
}) {
  const { session, status } = useSession();
  const isEligible =
    typeof window !== "undefined" &&
    window.parent === window &&
    status === "authenticated" &&
    isBuilderIoEmployee(session?.email);
  const didAutoRedirect = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (rememberForcedProductionSession(window.location.href)) return;
    if (!isEligible || didAutoRedirect.current) {
      return;
    }

    if (isAgentNativeDesktopUserAgent(window.navigator.userAgent)) return;

    if (readBetaOptOutUntil() !== null) return;
    if (consumeBetaOptOutQueryParam(window.location.href)) return;

    const betaHref = buildAutomaticBetaRedirectUrl(
      window.location.href,
      targets.betaHost,
    );
    if (!betaHref || typeof window.location.replace !== "function") return;
    if (isSessionNavigationPending()) return;

    rememberBetaRedirectPreference();
    didAutoRedirect.current = true;
    trackEvent("environment switched", {
      from_environment: "production",
      to_environment: "beta",
      trigger: "automatic_redirect",
    });
    navigateForSession(betaHref, "beta_lane");
  }, [isEligible, session?.email, status, targets.betaHost]);

  return (
    <EnvironmentBadgeContent
      environment="production"
      placement={placement}
      targets={targets}
      badgeText={badgeText}
      labeled={labeled}
      collapsed={collapsed}
      className={className}
    />
  );
}

export interface EnvironmentBadgeProps {
  placement?: EnvironmentBadgePlacement;
  showProduction?: boolean;
  appId?: string;
  badgeText?: string;
  collapsed?: boolean;
  className?: string;
}

export function EnvironmentBadge({
  placement = "fixed",
  showProduction = true,
  appId,
  badgeText,
  collapsed,
  className,
}: EnvironmentBadgeProps = {}) {
  const t = useT();
  const [hydrated, setHydrated] = useState(false);
  const sidebar = useAppSidebar();
  const config = useMemo(injectedAgentNativeConfig, []);
  const effectiveCollapsed = collapsed ?? sidebar.collapsed;
  const hostname =
    typeof window === "undefined" ? undefined : window.location.hostname;
  const environment = resolveEnvironmentChannel(config, hostname);
  const targets = resolveEnvironmentTargets(hostname);
  const status = getAppStatus(appId ?? injectedAgentNativeAppId());
  const customText =
    badgeText ?? config.deployment?.badgeText ?? config.badgeText;
  const resolvedBadgeText = customText ?? status;
  const labeled = customText !== undefined || status === "alpha";

  useEffect(() => {
    setHydrated(true);
  }, []);

  if (
    !hydrated ||
    typeof window === "undefined" ||
    window.parent !== window ||
    !environment
  ) {
    return null;
  }

  if (!labeled && (environment === "local" || !targets)) return null;

  if (environment === "local") {
    return (
      <LocalEnvironmentBadge
        placement={placement}
        badgeText={resolvedBadgeText}
        collapsed={effectiveCollapsed}
        className={className}
      />
    );
  }

  if (!targets) {
    return (
      <div
        aria-label={t("environmentBadge.development")}
        className={cn(
          environmentBadgePlacementClasses[placement],
          environmentBadgeFontClass(resolvedBadgeText, effectiveCollapsed),
          "inline-flex items-center justify-center border border-border/80 bg-background/95 text-foreground select-none",
          className,
        )}
        role="status"
      >
        {resolvedBadgeText}
      </div>
    );
  }

  if (environment === "beta") {
    return (
      <EnvironmentBadgeContent
        environment="beta"
        placement={placement}
        targets={targets}
        badgeText={resolvedBadgeText}
        labeled={labeled}
        collapsed={effectiveCollapsed}
        className={className}
      />
    );
  }

  if (!showProduction) return null;
  return (
    <ProductionEnvironmentBadge
      placement={placement}
      targets={targets}
      badgeText={resolvedBadgeText}
      labeled={labeled}
      collapsed={effectiveCollapsed}
      className={className}
    />
  );
}
