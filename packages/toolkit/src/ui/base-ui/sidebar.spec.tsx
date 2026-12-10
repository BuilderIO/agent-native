// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { AppShell } from "./app-shell.js";
import { Avatar, AvatarFallback } from "./avatar.js";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./menu.js";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "./navigation-menu.js";
import {
  Sidebar,
  SidebarAccount,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "./sidebar.js";

function composition() {
  return (
    <AppShell>
      <Sidebar aria-label="App name" leadingColumn="media">
        <SidebarHeader>
          <SidebarBrand href="#home" logo={<svg />}>
            App name
          </SidebarBrand>
        </SidebarHeader>
        <SidebarAccount>
          <NavigationMenu orientation="vertical" aria-label="Account">
            <NavigationMenuList>
              <NavigationMenuItem>
                <Menu>
                  <MenuTrigger
                    render={
                      <NavigationMenuLink
                        render={<button type="button" />}
                        leading={
                          <Avatar>
                            <AvatarFallback>AL</AvatarFallback>
                          </Avatar>
                        }
                      />
                    }
                  >
                    Ada Lovelace
                  </MenuTrigger>
                  <MenuPopup aria-label="Account menu">
                    <MenuItem>Log out</MenuItem>
                  </MenuPopup>
                </Menu>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </SidebarAccount>
        <SidebarContent>
          <NavigationMenu orientation="vertical" aria-label="Places">
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuLink href="#home" active>
                  Home
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </SidebarContent>
        <SidebarFooter>footer</SidebarFooter>
      </Sidebar>
    </AppShell>
  );
}

it("composes the brand, account, places and footer under one named sidebar", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  const view = render(composition());
  const sidebar = view.container.querySelector(".sidebar");
  expect(sidebar?.getAttribute("data-leading-column")).toBe("media");
  expect(sidebar?.getAttribute("aria-label")).toBe("App name");
  expect(screen.getByRole("link", { name: "App name" })).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Account" })).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Home" }).hasAttribute("data-active"),
  ).toBe(true);
  const order = [
    ".sidebar-header",
    ".sidebar-account",
    ".sidebar-content",
    ".sidebar-footer",
  ].map((selector) => sidebar?.querySelector(selector) ?? null);
  expect(order).not.toContain(null);
  const follows = (before: Element | null | undefined, after: Element | null) =>
    Boolean(
      before &&
      after &&
      before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  expect(
    order.slice(1).map((region, index) => follows(order[index], region)),
  ).toEqual([true, true, true]);
  view.unmount();
  vi.unstubAllGlobals();
});

it("opens the account menu from the hugging account link", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  const view = render(composition());
  const trigger = screen.getByRole("button", { name: "Ada Lovelace" });
  expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
  await act(async () => trigger.click());
  expect(
    await screen.findByRole("menu", { name: "Account menu" }),
  ).toBeTruthy();
  expect(screen.getByRole("menuitem", { name: "Log out" })).toBeTruthy();
  view.unmount();
  vi.unstubAllGlobals();
});
