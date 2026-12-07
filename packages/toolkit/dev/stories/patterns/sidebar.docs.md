Use `Sidebar` inside `AppShell` when several destinations should remain reachable across views. Compose `SidebarHeader` for the brand alone, `SidebarAccount` directly under it for the signed-in account, `SidebarContent` for navigation and `SidebarFooter` for persistent help links or rail actions. The header and footer stay separate from the scrolling list of destinations.

Build destination lists with `NavigationMenu` and `NavigationMenuLink`. Give links real destinations, supply the active state from the current route, and keep an accessible name when only the leading icon is visible. Use named menu triggers for actions on a destination, such as opening a folder menu.

Use `aria-labelledby` to name the sidebar from a visible heading, or supply `aria-label` directly. The mobile dialog uses the same name. [Drawer with a visible heading](?path=/story/patterns-app-shell--labelled-drawer)

Set `leadingColumn="media"` on `Sidebar` so the brand logo, the account Avatar and every link icon share one centre axis and all labels start at the same x. Put file search in `SidebarAccount`, under the account link, as `SidebarSearch`: a 32px field with the same extents, icon axis and corner as the places below, 4px under the account. Focusing it opens a popup of rows with a thumbnail, a title and a subtitle under a heading such as Recents; typing narrows the rows, the arrow keys move the active one and Enter opens it. The caller supplies the results, so a server can filter them. On the rail the field is its icon and opens the same popup. Group by proximity: the account sits 4px under the brand, groups of places are 12px apart, and links within a group touch. A place that is only named, such as the workspace, is a `NavigationMenuText`: a link's row that is not clickable or focusable, with its one control (a plan Badge rendered as a link) in `trailing`. The account link hugs its content and its Menu opens beneath it.

The shell owns collapse and drawer state. A `SidebarToggle` can sit in the footer on desktop and in the page header on mobile. Compare Expanded and Collapsed to check that the same destinations and commands remain identifiable in both presentations.

```tsx
import type { ReactNode } from "react";
import {
  Sidebar,
  SidebarHeader,
  SidebarAccount,
  SidebarContent,
  SidebarFooter,
} from "@agent-native/toolkit/ui/base-ui/sidebar";

export function WorkspaceSidebar({
  brand,
  children,
  accountMenu,
  help,
}: {
  brand: ReactNode;
  help: ReactNode;
  children: ReactNode;
  accountMenu: ReactNode;
}) {
  return (
    <Sidebar aria-label="Workspace" leadingColumn="media">
      <SidebarHeader>{brand}</SidebarHeader>
      <SidebarAccount>{accountMenu}</SidebarAccount>
      <SidebarContent>{children}</SidebarContent>
      <SidebarFooter>{help}</SidebarFooter>
    </Sidebar>
  );
}
```

See [Navigation Menu](?path=/docs/components-navigation-menu--docs) for rendering active destinations and nested lists.
