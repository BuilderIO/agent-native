import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import {
  AppShell,
  AppShellCanvas,
} from "@agent-native/toolkit/ui/base-ui/app-shell";
import { Avatar } from "@agent-native/toolkit/ui/base-ui/avatar";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuText,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import {
  Sidebar as ShellSidebar,
  SidebarAccount,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@agent-native/toolkit/ui/base-ui/sidebar";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  IconArchive,
  IconHome,
  IconLayoutGrid,
  IconSearch,
  IconSettings,
  IconTemplate,
  IconUsers,
} from "@tabler/icons-react";
import type { CSSProperties, ReactNode } from "react";

import type designEnglish from "@/i18n/en-US";

import { HomeHeroFrame } from "../home/HomeHero";

const ACTIVE_COLOR = {
  "--navigation-menu-active-color": "var(--fg-default)",
} as CSSProperties;

export function DesignLoadingShell({
  messages,
  children,
}: {
  messages: typeof designEnglish;
  children: ReactNode;
}) {
  const { navigation, feedback } = messages;
  return (
    <AppShell className="agent-layout-shell h-dvh w-full">
      <ShellSidebar aria-hidden="true" leadingColumn="media">
        <SidebarHeader>
          <SidebarBrand logo={<AgentNativeIcon />} render={<span />}>
            {navigation.brand}
          </SidebarBrand>
        </SidebarHeader>
        <SidebarAccount>
          <NavigationMenu orientation="vertical">
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<span />}
                  leading={<Skeleton render={<Avatar />} />}
                >
                  <Skeleton className="w-26" />
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
          <Input
            size="lg"
            variant="soft"
            color="gray"
            className="sidebar-search"
            placeholder={navigation.search}
            readOnly
            tabIndex={-1}
          >
            <InputSlot side="left">
              <IconSearch aria-hidden />
            </InputSlot>
          </Input>
        </SidebarAccount>
        <SidebarContent>
          <NavigationMenu orientation="vertical" style={ACTIVE_COLOR}>
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<span />}
                  leading={<IconHome />}
                  active
                >
                  {navigation.home}
                </NavigationMenuLink>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<span />}
                  leading={<IconTemplate />}
                >
                  {navigation.templates}
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
            <Separator />
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuText leading={<IconUsers />}>
                  <Skeleton className="w-20" />
                </NavigationMenuText>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<span />}
                  leading={<IconLayoutGrid />}
                >
                  {navigation.files}
                </NavigationMenuLink>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuLink render={<span />} leading={<IconArchive />}>
                  {navigation.archive}
                </NavigationMenuLink>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuLink
                  render={<span />}
                  leading={<IconSettings />}
                >
                  {navigation.settings}
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </SidebarContent>
        <SidebarFooter>
          <Stack gap={2} className="flex-1">
            <Inline wrap gap={0}>
              <Button variant="ghost" color="gray" tabIndex={-1}>
                {navigation.whatsNew}
              </Button>
              <Button variant="ghost" color="gray" tabIndex={-1}>
                {feedback.label}
              </Button>
            </Inline>
          </Stack>
        </SidebarFooter>
      </ShellSidebar>
      <AppShellCanvas
        className="agent-layout-main-surface overflow-hidden"
        aria-busy="true"
      >
        <div className="agent-native-app-main min-h-0 flex-1 overflow-y-auto">
          <HomeHeroFrame>{children}</HomeHeroFrame>
        </div>
      </AppShellCanvas>
    </AppShell>
  );
}
