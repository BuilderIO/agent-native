import { useT } from "@agent-native/core/client/i18n";
import { DevDatabaseLink } from "@agent-native/toolkit/app/db-admin";
import {
  AgentNativeIcon,
  EnvironmentBadge,
} from "@agent-native/toolkit/app/shared";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
import {
  Sidebar as ShellSidebar,
  SidebarAccount,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@agent-native/toolkit/ui/base-ui/sidebar";
import { HomeIcon, LayoutIcon } from "@radix-ui/react-icons";
import type { CSSProperties } from "react";
import { Link, useLocation } from "react-router";

import { useAnStudioEnabled } from "../../lib/an-studio";
import {
  DesignAccountMenu,
  DesignBuilderCreditNotice,
} from "./DesignAccountMenu";
import { DesignFeedbackButton } from "./DesignFeedbackButton";
import { DesignSidebarSearch } from "./DesignSidebarSearch";
import { DesignWorkspaceSection } from "./DesignWorkspaceSection";
import { GettingStarted } from "./GettingStarted";
import { InviteMembersCard } from "./InviteMembersCard";

export function Sidebar() {
  const location = useLocation();
  const t = useT();
  const anStudioEnabled = useAnStudioEnabled();

  return (
    <ShellSidebar aria-label={t("navigation.brand")} leadingColumn="media">
      <SidebarHeader>
        <SidebarBrand logo={<AgentNativeIcon />} render={<Link to="/home" />}>
          {t("navigation.brand")}
        </SidebarBrand>
        <EnvironmentBadge placement="inline" appId="design" />
      </SidebarHeader>
      <SidebarAccount>
        <NavigationMenu
          orientation="vertical"
          aria-label={t("agentChat.accountMenu.label")}
        >
          <NavigationMenuList>
            <DesignAccountMenu />
          </NavigationMenuList>
        </NavigationMenu>
        <DesignSidebarSearch />
      </SidebarAccount>
      <SidebarContent>
        <NavigationMenu
          orientation="vertical"
          aria-label={t("navigation.brand")}
          style={
            {
              "--navigation-menu-active-color": "var(--fg-default)",
            } as CSSProperties
          }
        >
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink
                leading={<HomeIcon />}
                active={
                  location.pathname === "/home" ||
                  location.pathname.startsWith("/design/") ||
                  location.pathname.startsWith("/d/")
                }
                render={<Link to="/home" />}
              >
                {t("navigation.home")}
              </NavigationMenuLink>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink
                leading={<LayoutIcon />}
                active={location.pathname.startsWith("/templates")}
                render={<Link to="/templates" />}
              >
                {t("navigation.templates")}
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
          <DesignWorkspaceSection />
        </NavigationMenu>
        <Stack gap={2} className="mt-auto">
          <InviteMembersCard />
          {anStudioEnabled && <GettingStarted />}
          <DesignBuilderCreditNotice showAtLimitOnly />
        </Stack>
      </SidebarContent>
      <SidebarFooter>
        <Stack gap={2} className="flex-1">
          <Inline wrap gap={0}>
            <DesignFeedbackButton variant="text" side="top" align="start" />
          </Inline>
          <DevDatabaseLink />
        </Stack>
      </SidebarFooter>
    </ShellSidebar>
  );
}
