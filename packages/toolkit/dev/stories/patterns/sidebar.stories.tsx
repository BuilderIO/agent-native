import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  IconArchive,
  IconChevronDown,
  IconCircleCheck,
  IconHome,
  IconLayoutGrid,
  IconMessageCircle,
  IconSettings,
  IconSparkles,
  IconStar,
  IconTemplate,
  IconUsers,
} from "@tabler/icons-react";
import * as React from "react";

import { AgentNativeIcon } from "../../../src/app/shared/AgentNativeIcon.js";
import {
  AppShell,
  AppShellCanvas,
  SidebarToggle,
} from "../../../src/ui/base-ui/app-shell.js";
import { Avatar, AvatarFallback } from "../../../src/ui/base-ui/avatar.js";
import { Badge } from "../../../src/ui/base-ui/badge.js";
import { Button } from "../../../src/ui/base-ui/button.js";
import { Card } from "../../../src/ui/base-ui/card.js";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../../src/ui/base-ui/collapsible.js";
import { useIconOnly } from "../../../src/ui/base-ui/icon-only.js";
import {
  Menu,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../../src/ui/base-ui/menu.js";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuText,
} from "../../../src/ui/base-ui/navigation-menu.js";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderTitle,
} from "../../../src/ui/base-ui/page-header.js";
import { Separator } from "../../../src/ui/base-ui/separator.js";
import {
  SidebarSearch,
  type SidebarSearchResult,
} from "../../../src/ui/base-ui/sidebar-search.js";
import {
  Sidebar,
  SidebarAccount,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "../../../src/ui/base-ui/sidebar.js";
import { Toolbar, ToolbarButton } from "../../../src/ui/base-ui/toolbar.js";
import guide from "./sidebar.docs.md?raw";

const meta = {
  title: "Patterns/Sidebar",
  component: Sidebar,
  parameters: {
    docs: { description: { component: guide } },
    layout: "fullscreen",
  },
} satisfies Meta;

export default meta;

function Account() {
  const iconOnly = useIconOnly();
  return (
    <Menu>
      <MenuTrigger
        render={
          <NavigationMenuLink
            render={<button type="button" />}
            leading={
              <Avatar color="gray">
                <AvatarFallback>AL</AvatarFallback>
              </Avatar>
            }
            trailing={<IconChevronDown aria-hidden />}
          />
        }
      >
        Ada Lovelace
      </MenuTrigger>
      <MenuPopup
        side={iconOnly ? "right" : "bottom"}
        align="start"
        aria-label="Account"
      >
        <MenuGroupLabel>Signed in as</MenuGroupLabel>
        <MenuGroupLabel>ada@example.com</MenuGroupLabel>
        <MenuSeparator />
        <MenuItem>Settings</MenuItem>
        <MenuItem>Log out</MenuItem>
      </MenuPopup>
    </Menu>
  );
}

const RECENT_FILES: SidebarSearchResult[] = [
  { id: "launch", title: "Launch page", subtitle: "Edited 1h ago" },
  { id: "pricing", title: "Pricing", subtitle: "Edited 3h ago" },
  { id: "onboarding", title: "Onboarding flow", subtitle: "Edited yesterday" },
];

function FileSearch() {
  const [query, setQuery] = React.useState("");
  const text = query.trim().toLowerCase();
  const results = RECENT_FILES.filter((file) =>
    file.title.toLowerCase().includes(text),
  );
  return (
    <SidebarSearch
      aria-label="Search"
      shortcut="⌘F"
      heading={text ? undefined : "Recents"}
      results={results}
      empty="No files match"
      query={query}
      onQueryChange={setQuery}
      onSelect={() => {}}
    />
  );
}

function GettingStarted() {
  const iconOnly = useIconOnly();
  if (iconOnly) return null;
  return (
    <NavigationMenu orientation="vertical" aria-label="Getting started">
      <NavigationMenuList>
        <NavigationMenuItem>
          <Collapsible defaultOpen>
            <CollapsibleTrigger
              render={<NavigationMenuLink render={<button type="button" />} />}
            >
              Getting started
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconCircleCheck />}
                    render={<button type="button" />}
                  >
                    Create your first design
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconSparkles />}
                    render={<button type="button" />}
                  >
                    Use your real data
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </CollapsiblePanel>
          </Collapsible>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}

function Invite() {
  const iconOnly = useIconOnly();
  if (iconOnly) return null;
  return (
    <Card>
      <Button size="md" variant="outline" color="gray">
        Invite members
      </Button>
    </Card>
  );
}

function WorkspacePlan() {
  return useIconOnly() ? (
    <NavigationMenuLink href="#plan" leading={<IconUsers />}>
      Acme · Pro plan
    </NavigationMenuLink>
  ) : (
    <NavigationMenuText
      leading={<IconUsers />}
      trailing={
        <Badge
          aria-label="Workspace plan: Pro. Manage plan"
          render={<a href="#plan" />}
        >
          Pro
        </Badge>
      }
    >
      Acme
    </NavigationMenuText>
  );
}

function Frame({ collapsed }: { collapsed?: boolean }) {
  return (
    <div style={{ height: 680 }}>
      <AppShell defaultSidebarCollapsed={collapsed}>
        <Sidebar aria-label="App name" leadingColumn="media">
          <SidebarHeader>
            <SidebarBrand href="#home" logo={<AgentNativeIcon />}>
              App name
            </SidebarBrand>
          </SidebarHeader>
          <SidebarAccount>
            <NavigationMenu orientation="vertical" aria-label="Account">
              <NavigationMenuList>
                <NavigationMenuItem>
                  <Account />
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
            <FileSearch />
          </SidebarAccount>
          <SidebarContent>
            <NavigationMenu orientation="vertical" aria-label="App name">
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconHome />}
                    active
                    href="#home"
                  >
                    Home
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconTemplate />}
                    href="#templates"
                  >
                    Templates
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
              <Separator />
              <NavigationMenuList>
                <NavigationMenuItem>
                  <WorkspacePlan />
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconLayoutGrid />}
                    href="#files"
                  >
                    Files
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink leading={<IconArchive />} href="#archive">
                    Archive
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconSettings />}
                    href="#settings"
                  >
                    Settings
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
            <div style={{ marginTop: "auto" }}>
              <Invite />
              <GettingStarted />
            </div>
          </SidebarContent>
          <SidebarFooter>
            <NavigationMenu orientation="vertical" aria-label="Help">
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuLink
                    leading={<IconMessageCircle />}
                    render={<button type="button" />}
                  >
                    Send feedback
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
            <SidebarToggle aria-label="Sidebar" size="md" />
          </SidebarFooter>
        </Sidebar>
        <AppShellCanvas>
          <PageHeader>
            <SidebarToggle aria-label="Menu" mobileOnly />
            <PageHeaderTitle>Home</PageHeaderTitle>
            <PageHeaderActions>
              <Toolbar aria-label="Page actions">
                <ToolbarButton aria-label="Star">
                  <IconStar />
                </ToolbarButton>
              </Toolbar>
            </PageHeaderActions>
          </PageHeader>
          <div className="grid max-w-xl gap-3 p-5">
            <h2 className="type-label">Recent designs</h2>
            {RECENT_FILES.map((file) => (
              <Card key={file.id}>
                <div className="flex items-center justify-between gap-3">
                  <span className="type-label">{file.title}</span>
                  <span className="text-xs text-fg-muted">{file.subtitle}</span>
                </div>
              </Card>
            ))}
          </div>
        </AppShellCanvas>
      </AppShell>
    </div>
  );
}

/**
 * The house sidebar, composed from parts: NavigationMenu for places,
 * Collapsible for nested places, Separator, Badge, SidebarSearch for finding
 * files, Button for actions and toggles, Menu for the account.
 */
export const Expanded: StoryObj = { render: () => <Frame /> };

/** As an icon rail: each control shows its icon and names itself in a tooltip. */
export const Collapsed: StoryObj = { render: () => <Frame collapsed /> };
