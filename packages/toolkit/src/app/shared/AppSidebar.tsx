import {
  AppSidebar as ToolkitAppSidebar,
  AppSidebarHeader as ToolkitAppSidebarHeader,
  AppSidebarFooter as ToolkitAppSidebarFooter,
  useAppSidebar,
  useOptionalAppSidebar,
  type AppSidebarLinkComponent,
  type AppSidebarLinkProps,
  type AppSidebarProps as ToolkitAppSidebarProps,
  type AppSidebarHeaderProps as ToolkitAppSidebarHeaderProps,
  type AppSidebarFooterProps as ToolkitAppSidebarFooterProps,
} from "@agent-native/toolkit/app-shell";
import { forwardRef, useContext } from "react";
import {
  matchRoutes,
  UNSAFE_DataRouterContext,
  useHref,
  useInRouterContext,
  useLinkClickHandler,
  type RouteObject,
} from "react-router";

import { FeedbackButton } from "../feedback/FeedbackButton.js";
import { AgentNativeIcon } from "./AgentNativeIcon.js";
import { EnvironmentBadge } from "./EnvironmentBadge.js";

function matchedPattern(routes: RouteObject[], path: string): string[] | null {
  const matches = matchRoutes(routes, path.split(/[?#]/, 1)[0] || "/");
  if (!matches) return null;
  return matches
    .flatMap((match) => match.route.path?.split("/") ?? [])
    .filter(Boolean);
}

// Router links add the basename themselves, so a mounted app passing
// `appPath("/home")` would land on `/<app>/<app>/home`. Keep the path as given
// only when a static route segment names the mount (Tasks at /tasks has a
// `/tasks` route); a dynamic `:id` or splat route also matches the mount name,
// so it does not count. In non-data routers (BrowserRouter/MemoryRouter) where
// the route table is unavailable, strip an already-applied mount prefix directly.
function useRouterRelativeDestination(destination: string): string {
  const base = useHref("/").replace(/\/+$/, "");
  const routes = useContext(UNSAFE_DataRouterContext)?.router.routes;
  if (!base) return destination;
  let current = destination;
  for (let depth = 0; depth < 4; depth += 1) {
    const pathname = current.split(/[?#]/, 1)[0] ?? current;
    if (pathname !== base && !pathname.startsWith(`${base}/`)) {
      return current;
    }
    if (routes) {
      const head = matchedPattern(routes, current)?.[0];
      if (head && !head.startsWith(":") && head !== "*") return current;
    }
    const rest = current.slice(base.length);
    const stripped = rest.startsWith("/") ? rest : `/${rest}`;
    if (routes) {
      const strippedPath = stripped.split(/[?#]/, 1)[0] || "/";
      const strippedPattern = matchedPattern(routes, stripped);
      if (
        strippedPath !== "/" &&
        (!strippedPattern || strippedPattern[0] === "*")
      ) {
        return current;
      }
    }
    current = stripped;
  }
  return current;
}

export const RouterSidebarLink = forwardRef<
  HTMLAnchorElement,
  AppSidebarLinkProps
>(({ to, href, children, onClick, target, ...props }, ref) => {
  const destination = useRouterRelativeDestination(to ?? href ?? "/");
  const resolvedHref = useHref(destination);
  const handleRouterClick = useLinkClickHandler(destination, { target });

  return (
    <a
      ref={ref}
      href={resolvedHref}
      target={target}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) handleRouterClick(event);
      }}
    >
      {children}
    </a>
  );
});
RouterSidebarLink.displayName = "RouterSidebarLink";

export interface AppSidebarHeaderProps extends ToolkitAppSidebarHeaderProps {
  appId?: string;
  badgeText?: string;
  showBadge?: boolean;
}

export const AppSidebarHeader = forwardRef<
  HTMLDivElement,
  AppSidebarHeaderProps
>(
  (
    {
      brandIcon,
      badge,
      appId,
      badgeText,
      showBadge = true,
      brandLink,
      brandHref = "/",
      collapsed: propCollapsed,
      linkComponent,
      ...props
    },
    ref,
  ) => {
    const context = useAppSidebar();
    const sidebarProvider = useOptionalAppSidebar();
    const inRouter = useInRouterContext();
    const collapsed = propCollapsed ?? context.collapsed;
    const resolvedLinkComponent =
      linkComponent ??
      (sidebarProvider ? undefined : inRouter ? RouterSidebarLink : undefined);
    const resolvedBrandIcon = brandIcon ?? (
      <AgentNativeIcon
        aria-hidden="true"
        className="h-3.5 w-6 shrink-0 text-foreground"
      />
    );

    const resolvedBadge =
      badge ??
      (showBadge ? (
        <EnvironmentBadge
          placement="inline"
          appId={appId}
          badgeText={badgeText}
          collapsed={collapsed}
        />
      ) : undefined);

    return (
      <ToolkitAppSidebarHeader
        ref={ref}
        brandIcon={resolvedBrandIcon}
        badge={resolvedBadge}
        collapsed={collapsed}
        brandLink={brandLink}
        brandHref={brandHref}
        linkComponent={resolvedLinkComponent}
        {...props}
      />
    );
  },
);
AppSidebarHeader.displayName = "AppSidebarHeader";

export interface AppSidebarFooterProps extends ToolkitAppSidebarFooterProps {}

export const AppSidebarFooter = forwardRef<
  HTMLDivElement,
  AppSidebarFooterProps
>(({ feedback, collapsed: propCollapsed, ...props }, ref) => {
  const context = useAppSidebar();
  const collapsed = propCollapsed ?? context.collapsed;
  const resolvedFeedback =
    feedback !== undefined ? (
      feedback
    ) : (
      <FeedbackButton variant={collapsed ? "icon" : "sidebar"} side="right" />
    );

  return (
    <ToolkitAppSidebarFooter
      ref={ref}
      collapsed={collapsed}
      feedback={resolvedFeedback}
      {...props}
    />
  );
});
AppSidebarFooter.displayName = "AppSidebarFooter";

export interface AppSidebarProps extends ToolkitAppSidebarProps {
  appId?: string;
  badgeText?: string;
  showBadge?: boolean;
}

export const AppSidebar = forwardRef<HTMLElement, AppSidebarProps>(
  (
    {
      brandIcon,
      badge,
      appId,
      badgeText,
      showBadge = true,
      linkComponent,
      ...props
    },
    ref,
  ) => {
    const resolvedBrandIcon = brandIcon ?? (
      <AgentNativeIcon
        aria-hidden="true"
        className="h-3.5 w-6 shrink-0 text-foreground"
      />
    );

    const resolvedBadge =
      badge ??
      (showBadge ? (
        <EnvironmentBadge
          placement="inline"
          appId={appId}
          badgeText={badgeText}
        />
      ) : undefined);

    const resolvedLinkComponent: AppSidebarLinkComponent =
      linkComponent ?? RouterSidebarLink;

    const resolvedFeedback =
      props.feedback !== undefined ? (
        props.feedback
      ) : (
        <FeedbackButton variant={props.collapsed ? "icon" : "sidebar"} />
      );

    return (
      <ToolkitAppSidebar
        ref={ref}
        brandIcon={resolvedBrandIcon}
        badge={resolvedBadge}
        linkComponent={resolvedLinkComponent}
        {...props}
        feedback={resolvedFeedback}
      />
    );
  },
);
AppSidebar.displayName = "AppSidebar";

export {
  AppSidebarNavItem,
  AppSidebarNavGroup,
  AppSidebarSection,
  AppSidebarFeedbackButton,
  useAppSidebar,
  type AppSidebarNavItemProps,
  type AppSidebarNavGroupProps,
  type AppSidebarSectionProps,
  type AppSidebarFeedbackButtonProps,
  type AppSidebarItemDefinition,
  type AppSidebarContextValue,
  type AppSidebarLinkComponent,
  type AppSidebarLinkProps,
} from "@agent-native/toolkit/app-shell";
