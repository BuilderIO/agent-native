// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { StoreSeedProvider } from "../../store-seed";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { AppDetail } from "./store-app-detail";
import { StoreApps } from "./store-apps-catalog";
import { apps } from "./store-content";
import { StoreHome } from "./store-home";

afterEach(cleanup);

if (!Object.hasOwn(Element.prototype, "scrollIntoView")) {
  Element.prototype.scrollIntoView = () => {};
}

function renderStore(entry: string, node: React.ReactNode) {
  return render(
    <StoreSeedProvider value={42}>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <SnackbarProvider>
          <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
        </SnackbarProvider>
      </AgentNativeI18nProvider>
    </StoreSeedProvider>,
  );
}

describe("Store rendering performance", () => {
  it("defers below-the-fold shelves on Discover while keeping Featured and the first shelf eager", () => {
    const { container } = renderStore("/apps/", <StoreApps />);
    const shelves = Array.from(
      container.querySelectorAll<HTMLElement>("section[aria-labelledby]"),
    );
    expect(shelves.length).toBeGreaterThan(3);
    expect(shelves[0]?.classList.contains("store-defer-shelf")).toBe(false);
    expect(shelves[1]?.classList.contains("store-defer-shelf")).toBe(false);
    expect(
      shelves
        .slice(2)
        .some((shelf) => shelf.classList.contains("store-defer-shelf")),
    ).toBe(true);
  });

  it("does not defer the active category or search results", () => {
    const categoryView = renderStore("/apps/?category=creative", <StoreApps />);
    expect(
      categoryView.container.querySelector(".store-defer-shelf"),
    ).toBeNull();
    cleanup();

    const searchView = renderStore("/apps/?q=figcraft", <StoreApps />);
    expect(searchView.container.querySelector(".store-defer-shelf")).toBeNull();
    expect(
      searchView.container.querySelector('a[href="/apps/store/figcraft/"]'),
    ).toBeTruthy();
  });

  it("supports ?tab=apps sorting by stars and name", () => {
    const byName = renderStore("/apps/?tab=apps&sort=name", <StoreApps />);
    const nameLinks = Array.from(
      byName.container.querySelectorAll<HTMLAnchorElement>(
        "[data-app-rows] a[data-store-row]",
      ),
    );
    expect(nameLinks.length).toBeGreaterThan(10);
    cleanup();

    const byStars = renderStore("/apps/?tab=apps&sort=stars", <StoreApps />);
    const starLinks = Array.from(
      byStars.container.querySelectorAll<HTMLAnchorElement>(
        "[data-app-rows] a[data-store-row]",
      ),
    );
    expect(starLinks.length).toBe(nameLinks.length);
  });

  it("renders related guide links on Store app detail pages", () => {
    const figcraft = apps.find((app) => app.id === "figcraft");
    assert.isDefined(figcraft);
    renderStore("/apps/store/figcraft/", <AppDetail app={figcraft} />);
    const figmaGuide = screen
      .getAllByRole("link")
      .find((link) =>
        link.getAttribute("href")?.includes("/apps/alternatives/figma"),
      );
    expect(figmaGuide).toBeDefined();
  });
});

it("offers two rows of community mods with direct links on the homepage", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <StoreSeedProvider value={42}>
          <SnackbarProvider>
            <StoreHome />
          </SnackbarProvider>
        </StoreSeedProvider>
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const rail = container.querySelector(
    '[aria-labelledby="home-mods"] ul.grid-rows-2',
  );
  const links = Array.from(rail?.querySelectorAll("li > a") ?? [], (link) =>
    link.getAttribute("href"),
  );
  expect(new Set(links).size).toBe(12);
  for (const link of links) expect(link).toMatch(/^\/apps\/mods\/[^/]+\/$/);
  expect(container.querySelector("#home-agent")).toBeNull();
});
