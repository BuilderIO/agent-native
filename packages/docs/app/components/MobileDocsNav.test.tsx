// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../i18n";
import MobileDocsNav from "./MobileDocsNav";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

function renderMobileNav(pathname: string) {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        <MobileDocsNav />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

function pagesButton() {
  return screen.getByRole("button", { name: "Pages" });
}

// oracle-change: Every section uses the same three links and one Pages menu.
describe("MobileDocsNav", () => {
  it.each([
    ["/docs/mods/", "Apps"],
    ["/docs/mod-cli-reference/", "Skills"],
    ["/docs/docker/", "Framework"],
  ])("shows the same controls at %s with %s selected", (pathname, title) => {
    renderMobileNav(pathname);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["Apps", "Skills", "Framework"],
    );
    expect(screen.getByRole("link", { current: true }).textContent).toBe(title);
    expect(screen.getAllByRole("button")).toEqual([pagesButton()]);

    fireEvent.click(pagesButton());
    const menu = screen.getByRole("navigation", { name: title });
    expect(
      within(menu).getByRole("link", { current: "page" }).getAttribute("href"),
    ).toBe(pathname);
  });

  it("offers only the three sections on the docs start page", () => {
    renderMobileNav("/docs/");
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens the current group and lets you open another", () => {
    renderMobileNav("/docs/docker/");
    fireEvent.click(pagesButton());
    const deployment = screen.getByRole("button", { name: "Deployment" });
    const hosting = screen.getByRole("button", { name: "Hosting Providers" });
    const databases = screen.getByRole("button", {
      name: "Database providers",
    });
    expect(deployment.getAttribute("aria-expanded")).toBe("true");
    expect(hosting.getAttribute("aria-expanded")).toBe("true");
    expect(databases.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(databases);
    expect(databases.getAttribute("aria-expanded")).toBe("true");
    expect(hosting.getAttribute("aria-expanded")).toBe("false");
    expect(hosting.getAttribute("data-active-descendant")).toBe("true");
  });

  it("closes after choosing a page, on Escape and on an outside press", () => {
    renderMobileNav("/docs/desktop/");
    const expanded = () => pagesButton().getAttribute("aria-expanded");

    fireEvent.click(pagesButton());
    fireEvent.click(screen.getByRole("link", { name: "Mods" }));
    expect(expanded()).toBe("false");

    fireEvent.click(pagesButton());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(expanded()).toBe("false");
    expect(document.activeElement).toBe(pagesButton());

    fireEvent.click(pagesButton());
    fireEvent.pointerDown(document.body);
    expect(expanded()).toBe("false");
  });

  it("closes the docs dropdown when the viewport switches to desktop", () => {
    let handleChange: ((event: MediaQueryListEvent) => void) | undefined;
    const query = {
      matches: false,
      addEventListener: (_type: string, listener: EventListener) => {
        handleChange = listener as (event: MediaQueryListEvent) => void;
      },
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList;
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => query),
    );

    renderMobileNav("/docs/desktop/");
    const trigger = pagesButton();
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    act(() => {
      handleChange?.({ matches: true } as MediaQueryListEvent);
    });

    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
