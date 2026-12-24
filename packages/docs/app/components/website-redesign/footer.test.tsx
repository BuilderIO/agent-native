// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { Footer } from "./footer";

vi.mock("@agent-native/toolkit/app/feedback", () => ({
  FeedbackButton: () => null,
}));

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
});

function renderFooter(locale: "en-US" | "es-ES", path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialPreference={locale}
        persistPreference={false}
      >
        <Footer />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

function hrefOf(name: string): string | null {
  return screen.getByRole("link", { name }).getAttribute("href");
}

// oracle-change(packages/docs/app/components/website-redesign/footer.test.tsx): the footer no longer lists each framework template; it links the Store, Mods, framework docs, resources, community and company pages instead.
describe("Footer", () => {
  it("leads with apps and mods, then the framework", () => {
    const { container } = renderFooter("en-US");

    const headings = Array.from(container.querySelectorAll("footer nav")).map(
      (nav) => nav.getAttribute("aria-label"),
    );
    expect(headings).toEqual([
      "Apps",
      "Framework",
      "Resources",
      "Community",
      "Company",
    ]);
    expect(hrefOf("Browse all apps")).toBe("/apps/");
    expect(hrefOf("Mods")).toBe("/apps/mods/");
    expect(hrefOf("Open-source alternatives")).toBe("/apps/alternatives/");
    expect(hrefOf("Reviews")).toBe("/apps/reviews/");
    // oracle-change: The page's title is in sentence case now, and this link uses it.
    expect(hrefOf("Open source app benchmarks")).toBe("/oss-benchmarks/");
    // oracle-change: The benchmark index replaces the former comparison report.
    expect(
      screen.queryByRole("link", { name: "Comparison report" }),
    ).toBeNull();
    for (const product of ["Figma", "Photoshop", "Excel"]) {
      expect(hrefOf(product + " alternatives")).toBe(
        "/apps/alternatives/" + product.toLowerCase() + "/",
      );
    }
    expect(hrefOf("Overview")).toBe("/framework/");
  });

  it("links About and the key docs", () => {
    renderFooter("en-US");

    expect(hrefOf("About Agent-Native")).toBe("/about/");
    expect(hrefOf("What is Agent-Native?")).toBe("/docs/what-is-agent-native/");
    expect(hrefOf("Key Concepts")).toBe("/docs/key-concepts/");
    expect(hrefOf("Articles")).toBe("/articles/");
  });

  it("no longer lists individual framework templates", () => {
    renderFooter("en-US");

    expect(screen.queryByRole("link", { name: "Slides" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Dispatch" })).toBeNull();
  });

  it("keeps the links in the reader's locale", () => {
    const { container } = renderFooter("es-ES");

    const hrefs = Array.from(
      container.querySelectorAll<HTMLAnchorElement>("footer a[href^='/']"),
    ).map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/es-es/apps/",
        "/es-es/apps/mods/",
        "/es-es/apps/alternatives/excel/",
        "/es-es/articles/",
        "/es-es/use-cases/",
        "/es-es/about/",
        "/es-es/docs/key-concepts/",
      ]),
    );
  });
});
