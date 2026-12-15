// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Badge } from "./badge.js";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuText,
} from "./navigation-menu.js";

it("names a place without making it a link and keeps only its trailing control interactive", () => {
  render(
    <NavigationMenu>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuText
            leading={<svg />}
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
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>,
  );
  const row = screen.getByText("Acme").closest(".navigation-menu-text");
  expect(row).toBeTruthy();
  expect(row?.hasAttribute("tabindex")).toBe(false);
  expect(row?.querySelectorAll("a, button")).toHaveLength(1);
  expect(
    screen.getByRole("link", { name: "Workspace plan: Pro. Manage plan" }),
  ).toBeTruthy();
});
