// @vitest-environment happy-dom

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/tooltip";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useLocation,
} from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AppSidebar,
  AppSidebarHeader,
  RouterSidebarLink,
} from "./AppSidebar.js";

function CurrentPath() {
  const { pathname } = useLocation();
  return <span data-testid="current-path">{pathname}</span>;
}

vi.mock("../feedback/FeedbackButton.js", () => ({
  FeedbackButton: () => null,
}));

describe("AppSidebar (router links)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it.each([
    ["/clips", "Clips", "/library"],
    ["", "Clips", "/library"],
    ["/content", "Content", "/home"],
  ])("routes the standalone %s header within its app", (base, name, path) => {
    act(() =>
      root.render(
        <MemoryRouter
          basename={base || "/"}
          initialEntries={[base + "/spaces"]}
        >
          <AppSidebarHeader
            brandName={name}
            brandHref={path}
            showBadge={false}
          />
          <CurrentPath />
        </MemoryRouter>,
      ),
    );
    const brand = container.querySelector<HTMLAnchorElement>("a");
    expect(brand?.getAttribute("href")).toBe(base + path);
    if (!brand) throw new Error("Missing brand link");
    act(() => brand.click());
    expect(
      container.querySelector('[data-testid="current-path"]')?.textContent,
    ).toBe(path);
  });

  it("opens a tooltip for every icon on the collapsed rail", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <AppSidebar
            collapsed
            showBadge={false}
            brandName="Slides"
            items={[{ label: "Decks", to: "/home" }]}
            secondaryItems={[{ label: "Settings", to: "/settings" }]}
          />
        </MemoryRouter>,
      );
    });

    const rail = Array.from(
      container.querySelectorAll<HTMLElement>("aside a, aside button"),
    );
    expect(rail.map((element) => element.getAttribute("aria-label"))).toEqual([
      "Slides",
      "Decks",
      "Settings",
      "Expand sidebar",
    ]);

    for (const element of rail) {
      act(() => element.focus());
      const labels = Array.from(
        document.querySelectorAll('[role="tooltip"]'),
      ).map((node) => node.textContent);
      expect(labels).toContain(element.getAttribute("aria-label"));
      act(() => element.blur());
    }
  });

  it("keeps rail and settings-gear tooltip links mounted across rerenders", () => {
    const renderLinks = (revision: number) => (
      <MemoryRouter>
        <TooltipProvider>
          <CurrentPath />
          <Tooltip>
            <TooltipTrigger asChild>
              <RouterSidebarLink
                to="/inbox"
                aria-label="Inbox"
                data-testid="rail-link"
                data-revision={revision}
              >
                Inbox
              </RouterSidebarLink>
            </TooltipTrigger>
            <TooltipContent>Inbox</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <RouterSidebarLink
                to="/settings"
                aria-label="Settings"
                data-testid="settings-gear-link"
                data-revision={revision}
              >
                Settings
              </RouterSidebarLink>
            </TooltipTrigger>
            <TooltipContent>Settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </MemoryRouter>
    );

    act(() => root.render(renderLinks(1)));
    const railLink = container.querySelector('[data-testid="rail-link"]');
    const settingsGearLink = container.querySelector(
      '[data-testid="settings-gear-link"]',
    );

    expect(railLink).not.toBeNull();
    expect(settingsGearLink).not.toBeNull();

    act(() => root.render(renderLinks(2)));

    expect(container.querySelector('[data-testid="rail-link"]')).toBe(railLink);
    expect(container.querySelector('[data-testid="settings-gear-link"]')).toBe(
      settingsGearLink,
    );
    expect(railLink?.getAttribute("data-revision")).toBe("2");
    expect(settingsGearLink?.getAttribute("data-revision")).toBe("2");

    act(() => (settingsGearLink as HTMLAnchorElement).click());
    expect(
      container.querySelector('[data-testid="current-path"]')?.textContent,
    ).toBe("/settings");
  });

  describe("in an app mounted at /team-pulse", () => {
    function renderMounted(brandHref: string, extraRoutes: string[] = []) {
      const page = (
        <AppSidebar
          showBadge={false}
          brandName="Team Pulse"
          brandHref={brandHref}
        />
      );
      const router = createMemoryRouter(
        [
          { index: true, element: page },
          ...["standup", "home", ...extraRoutes].map((path) => ({
            path,
            element: page,
          })),
          { path: "*", element: page },
        ],
        { basename: "/team-pulse", initialEntries: ["/team-pulse/standup"] },
      );
      act(() => root.render(<RouterProvider router={router} />));
      const brand = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Team Pulse"]',
      );
      if (!brand) throw new Error("Missing brand link");
      const href = brand.getAttribute("href");
      act(() => brand.click());
      return { href, url: router.state.location.pathname };
    }

    it.each([
      ["/", "/team-pulse"],
      ["/standup", "/team-pulse/standup"],
      ["/team-pulse", "/team-pulse"],
      ["/team-pulse/", "/team-pulse"],
      ["/team-pulse/standup", "/team-pulse/standup"],
      ["/team-pulse/home?tab=today", "/team-pulse/home?tab=today"],
    ])("brand link %s points into the mount once", (brandHref, expected) => {
      const { href, url } = renderMounted(brandHref);
      expect(href).toBe(expected);
      expect(url).toBe(expected.split("?")[0]);
    });

    it.each([[":memberId"], [":view/:threadId"]])(
      "strips the mount when only a dynamic %s route matches it",
      (dynamicRoute) => {
        const brandHref =
          dynamicRoute === ":memberId" ? "/team-pulse" : "/team-pulse/home";
        const { href, url } = renderMounted(brandHref, [dynamicRoute]);
        expect(href).toBe(brandHref);
        expect(url).toBe(brandHref);
      },
    );

    it("keeps a real route that repeats the mount name", () => {
      const { href, url } = renderMounted("/team-pulse", ["team-pulse"]);
      expect(href).toBe("/team-pulse/team-pulse");
      expect(url).toBe("/team-pulse/team-pulse");
    });

    it("strips an already-mounted brandHref in a non-data MemoryRouter", () => {
      act(() => {
        root.render(
          <MemoryRouter
            basename="/team-pulse"
            initialEntries={["/team-pulse/standup"]}
          >
            <CurrentPath />
            <AppSidebar
              showBadge={false}
              brandName="Team Pulse"
              brandHref="/team-pulse/standup"
            />
          </MemoryRouter>,
        );
      });
      const brand = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Team Pulse"]',
      );
      expect(brand?.getAttribute("href")).toBe("/team-pulse/standup");
      act(() => brand?.click());
      expect(
        container.querySelector('[data-testid="current-path"]')?.textContent,
      ).toBe("/standup");
    });

    it("strips a double-prefixed brandHref in standalone AppSidebarHeader", () => {
      const page = (
        <AppSidebarHeader
          showBadge={false}
          brandName="Team Pulse"
          brandHref="/team-pulse/standup"
        />
      );
      const router = createMemoryRouter(
        [
          { path: "standup", element: page },
          { path: "*", element: page },
        ],
        { basename: "/team-pulse", initialEntries: ["/team-pulse/standup"] },
      );
      act(() => root.render(<RouterProvider router={router} />));
      const brand = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Team Pulse"]',
      );
      expect(brand?.getAttribute("href")).toBe("/team-pulse/standup");
      act(() => brand?.click());
      expect(router.state.location.pathname).toBe("/team-pulse/standup");
    });

    it("strips /team-pulse to mount root even when no explicit index route exists", () => {
      const page = (
        <AppSidebar
          showBadge={false}
          brandName="Team Pulse"
          brandHref="/team-pulse"
        />
      );
      const router = createMemoryRouter(
        [
          { path: "standup", element: page },
          { path: "*", element: page },
        ],
        { basename: "/team-pulse", initialEntries: ["/team-pulse/standup"] },
      );
      act(() => root.render(<RouterProvider router={router} />));
      const brand = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Team Pulse"]',
      );
      expect(brand?.getAttribute("href")).toBe("/team-pulse");
      act(() => brand?.click());
      expect(router.state.location.pathname).toBe("/team-pulse");
    });

    it.each([
      ["/team-pulse/team-pulse/standup", "/team-pulse/standup"],
      ["/team-pulse/team-pulse", "/team-pulse"],
    ])(
      "strips repeated mount prefixes (%s -> %s) before validating matched routes",
      (brandHref, expected) => {
        const page = (
          <AppSidebar
            showBadge={false}
            brandName="Team Pulse"
            brandHref={brandHref}
          />
        );
        const router = createMemoryRouter(
          [
            { path: "standup", element: page },
            { path: "*", element: page },
          ],
          { basename: "/team-pulse", initialEntries: ["/team-pulse/standup"] },
        );
        act(() => root.render(<RouterProvider router={router} />));
        const brand = container.querySelector<HTMLAnchorElement>(
          'a[aria-label="Team Pulse"]',
        );
        expect(brand?.getAttribute("href")).toBe(expected);
        act(() => brand?.click());
        expect(router.state.location.pathname).toBe(expected);
      },
    );
  });
});
