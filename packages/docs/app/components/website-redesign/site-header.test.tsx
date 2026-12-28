// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../SearchModal", () => ({
  SearchModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="search-modal" /> : null,
}));
import { docsI18nCatalog } from "../../i18n";
import * as storeFlag from "../store-site/store-site-flag";
import { SnackbarProvider } from "./ds/snackbar";
import { SiteHeader } from "./site-header";

function LocationProbe() {
  const { pathname } = useLocation();
  return <output data-testid="location">{pathname}</output>;
}

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function renderHeader(starCount: number | null = 1234, path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <SnackbarProvider>
          <SiteHeader starCount={starCount} />
        </SnackbarProvider>
        <LocationProbe />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

describe("SiteHeader search", () => {
  it("keeps Download in the desktop and mobile header while cutover is enabled", () => {
    using rollback = vi.spyOn(storeFlag, "useStoreSite");
    rollback.mockReturnValue(false);
    renderHeader(1234, "/docs/?appsCutover=1");

    expect(
      screen.getByRole("link", { name: "Download" }).getAttribute("href"),
    ).toBe("/download/?appsCutover=1");

    const toggle = screen.getByRole("button", {
      name: "Toggle navigation menu",
    });
    fireEvent.click(toggle);
    const downloadLinks = screen.getAllByRole("link", { name: "Download" });
    expect(downloadLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/download/?appsCutover=1",
      "/download/?appsCutover=1",
    ]);
    const menuDownload = downloadLinks.at(1);
    if (!menuDownload) throw new Error("menu Download link missing");
    fireEvent.click(menuDownload);
    expect(screen.getByTestId("location").textContent).toBe("/download/");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("link", { name: "Download" })).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Docs" }));
    fireEvent.click(toggle);
    expect(screen.getByTestId("location").textContent).toBe("/docs/");
    expect(screen.queryByRole("link", { name: "Download" })).toBeNull();
  });

  it("keeps the mobile docs navigation in the sticky header stack", () => {
    const { container } = renderHeader(1234, "/docs/");

    const stickyHeader = container.querySelector(".sticky.top-0.z-50");
    expect(stickyHeader?.querySelector(".mobile-docs-nav")).toBeTruthy();
  });

  it("layers the open mobile header menu above the docs bar", () => {
    const { container } = renderHeader(1234, "/docs/");

    fireEvent.click(
      screen.getByRole("button", { name: "Toggle navigation menu" }),
    );

    const header = container.querySelector("header");
    const docsBar = container.querySelector<HTMLDivElement>(".mobile-docs-nav");
    const zIndexUtility = (element: HTMLElement | null) =>
      Number(element?.className.match(/(?:^|\s)z-(\d+)(?:\s|$)/)?.[1]);

    expect(zIndexUtility(header)).toBeGreaterThan(zIndexUtility(docsBar));
    expect(header?.querySelector(".absolute.top-full")).toBeTruthy();
  });

  it("tracks platform-neutral downloads and preserves the cutover query", () => {
    const sendEvent = vi.fn();
    vi.stubGlobal("AhrefsAnalytics", { sendEvent });
    renderHeader(4647, "/?appsCutover=1");
    const download = screen.getByRole("link", { name: "Download" });
    expect(download.getAttribute("href")).toBe("/download/?appsCutover=1");
    fireEvent.click(download);
    expect(screen.getByTestId("location").textContent).toBe("/download/");
    expect(sendEvent.mock.calls).toEqual([["nav_download_click", undefined]]);
  });

  it("renders the server-provided GitHub star count on the legacy site", () => {
    using rollback = vi.spyOn(storeFlag, "useStoreSite");
    rollback.mockReturnValue(false);
    renderHeader(4647);
    expect(
      screen.getAllByRole("link", { name: "GitHub — 4.6k stars" }),
    ).toHaveLength(1);
  });

  it("reserves the legacy GitHub button width without a server count", () => {
    using rollback = vi.spyOn(storeFlag, "useStoreSite");
    rollback.mockReturnValue(false);
    renderHeader(null);
    expect(screen.getByRole("link", { name: "GitHub" }).className).toContain(
      "min-w-[96px]",
    );
  });

  it("does not mount the search modal until it is asked for", () => {
    renderHeader();

    expect(screen.queryByTestId("search-modal")).toBeNull();
  });

  it("opens the modal from the search trigger", async () => {
    renderHeader();

    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(await screen.findByTestId("search-modal")).toBeTruthy();
  });

  it.each([
    ["cmd", { metaKey: true }],
    ["ctrl", { ctrlKey: true }],
  ])("opens the modal on %s+k", async (_name, init) => {
    renderHeader();

    fireEvent.keyDown(document, { key: "k", ...init });

    expect(await screen.findByTestId("search-modal")).toBeTruthy();
  });

  it("waits for intent before loading guide-heavy routes from the docs header", () => {
    renderHeader(1234, "/docs/");
    fireEvent.click(
      screen.getByRole("button", { name: "Toggle navigation menu" }),
    );
    for (const name of ["Agent-Native", "Apps", "Mods", "Benchmarks"]) {
      for (const link of screen.getAllByRole("link", { name })) {
        expect(link.getAttribute("data-an-prefetch")).toBe("intent");
      }
    }
  });

  it("closes the mobile menu after choosing a navigation link", () => {
    renderHeader();

    const toggle = screen.getByRole("button", {
      name: "Toggle navigation menu",
    });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    expect(screen.queryByRole("link", { name: /Mod CLI/ })).toBeNull();
    for (const [name, path] of [
      ["Apps", "/apps/"],
      // oracle-change: the Mods tab now has a dedicated URL.
      ["Mods", "/apps/mods/"],
      ["Download", "/download/"],
      ["Benchmarks", "/oss-benchmarks/"],
      ["Framework", "/framework/"],
      // oracle-change: Docs opens the docs start page.
      ["Docs", "/docs/"],
    ] as const) {
      expect(
        screen
          .getAllByRole("link", { name })
          .map((link) => link.getAttribute("href")),
      ).toEqual([path, path]);
    }
    expect(
      screen
        .getAllByRole("link", { name: /^(Benchmarks|Framework)$/ })
        .map((link) => link.textContent),
    ).toEqual(["Benchmarks", "Framework", "Benchmarks", "Framework"]);
    const docsLinks = screen.getAllByRole("link", { name: "Docs" });
    fireEvent.click(docsLinks[docsLinks.length - 1]);

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("location").textContent).toBe("/docs/");
  });
});
