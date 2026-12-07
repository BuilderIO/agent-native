import {
  requestAgentChatThreadOpen,
  requestAgentTaskOpen,
} from "@agent-native/core/client/agent-chat";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  useHeaderTitle,
  useHeaderActions,
} from "@agent-native/toolkit/app-shell";
import { AgentToggleButton } from "@agent-native/toolkit/app/chat";
import { RunsTray } from "@agent-native/toolkit/app/progress";
import { SidebarToggle } from "@agent-native/toolkit/ui/base-ui/app-shell";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderTitle,
} from "@agent-native/toolkit/ui/base-ui/page-header";
import { useCallback } from "react";
import { useLocation } from "react-router";

import { HomeImportButton } from "@/components/editor/HomeImportButton";
import { cn } from "@/lib/utils";

const pageTitleKeys: Record<string, string> = {
  "/": "navigation.home",
  "/home": "navigation.home",
  "/settings": "navigation.settings",
};

export function isDesignHomeRoute(pathname: string): boolean {
  return pathname === "/" || pathname === "/home";
}

const FLOATING_ROUTE_TITLE_KEYS: Record<string, string> = {
  "/": "navigation.home",
  "/home": "navigation.home",
  "/templates": "navigation.templates",
  "/files": "navigation.files",
  "/archive": "navigation.archive",
};

function floatingRouteTitleKey(pathname: string): string | undefined {
  return FLOATING_ROUTE_TITLE_KEYS[pathname.replace(/(.)\/$/, "$1")];
}

type HeaderAgentRun = {
  title?: string;
  metadata?: Record<string, unknown> | null;
};

function DesignTitle({ id }: { id: string }) {
  const { data } = useActionQuery<{ title?: string }>("get-design", {
    id,
    includeFileContent: false,
  });
  const title = data?.title ?? "Design";
  return <PageHeaderTitle>{title}</PageHeaderTitle>;
}

function StaticTitle({ pathname }: { pathname: string }) {
  const t = useT();
  const title = pageTitleKeys[pathname]
    ? t(pageTitleKeys[pathname])
    : t("navigation.brand");
  return <PageHeaderTitle>{title}</PageHeaderTitle>;
}

function ResolvedTitle() {
  const location = useLocation();
  const designMatch = location.pathname.match(/^\/design\/(.+)$/);
  if (designMatch) {
    return <DesignTitle id={designMatch[1]} />;
  }
  return <StaticTitle pathname={location.pathname} />;
}

export function Header() {
  const location = useLocation();
  const isHome = isDesignHomeRoute(location.pathname);
  const t = useT();
  const title = useHeaderTitle();
  const actions = useHeaderActions();
  const openRunThread = useCallback(
    (threadId: string, run?: HeaderAgentRun) => {
      const metadata = run?.metadata ?? {};
      const parentThreadId =
        typeof metadata.parentThreadId === "string"
          ? metadata.parentThreadId.trim()
          : "";
      const isAgentTeam =
        metadata.kind === "agent-team" || metadata.source === "agent-teams";
      if (isAgentTeam && parentThreadId && parentThreadId !== threadId) {
        requestAgentTaskOpen({
          threadId,
          parentThreadId,
          description:
            typeof metadata.description === "string"
              ? metadata.description
              : run?.title || "",
          name: typeof metadata.name === "string" ? metadata.name : "",
        });
        return;
      }
      requestAgentChatThreadOpen({ threadId });
    },
    [],
  );

  const floatingTitleKey = floatingRouteTitleKey(location.pathname);
  if (floatingTitleKey) {
    return (
      <header className="relative z-10 h-0 shrink-0">
        <h1 className="sr-only">{t(floatingTitleKey)}</h1>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-2 sm:p-4">
          {isHome ? (
            <div className="pointer-events-auto md:hidden">
              <SidebarToggle
                aria-label={t("navigation.openNavigation")}
                mobileOnly
              />
            </div>
          ) : null}
          <div className="pointer-events-auto ms-auto flex items-center gap-2">
            {actions}
            {isHome ? <HomeImportButton /> : null}
            <RunsTray pollMs={0} onOpenThread={openRunThread} />
          </div>
        </div>
      </header>
    );
  }

  return (
    <PageHeader className={cn(!isHome && "hidden md:flex")}>
      {isHome ? (
        <SidebarToggle aria-label={t("navigation.openNavigation")} mobileOnly />
      ) : null}
      {title ?? <ResolvedTitle />}
      <PageHeaderActions>
        {actions}
        {isHome ? <HomeImportButton /> : null}
        <RunsTray pollMs={0} onOpenThread={openRunThread} />
        <AgentToggleButton />
      </PageHeaderActions>
    </PageHeader>
  );
}

export function MobileHeaderActions() {
  const location = useLocation();
  const isHome = isDesignHomeRoute(location.pathname);
  const actions = useHeaderActions();
  if (isHome || !actions) return null;
  return (
    <PageHeader className="overflow-x-auto md:hidden">{actions}</PageHeader>
  );
}
