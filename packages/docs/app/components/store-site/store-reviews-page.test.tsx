// @vitest-environment jsdom
import { ok } from "node:assert/strict";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { reviews, reviewFor } from "./guides";
import { reviewsDirectory } from "./reviews-directory";
import { storeApps } from "./store-content";
import { StoreReview } from "./store-review";
import { StoreReviewsPage } from "./store-reviews-page";

beforeEach(() => {
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function wrap(ui: ReactNode) {
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{ui}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

it("lists every published review, each card leading to its review", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const heading = container.querySelector("h1");
  ok(heading);
  expect(heading.textContent.trim()).toBe(reviewsDirectory.title);
  const hrefs = [
    ...new Set(
      [...container.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    ),
  ].filter((href) => href?.startsWith("/apps/reviews/"));
  expect([...hrefs].sort()).toEqual(
    reviews.map((review) => review.path).sort(),
  );
  for (const img of container.querySelectorAll("img")) {
    expect(img.getAttribute("src")).toBeTruthy();
  }
});

it("shows a picture on every card, with the app icon only as its badge", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const icons = [...container.querySelectorAll('[src*="/icons/"]')];
  expect(icons.length).toBeGreaterThan(0);
  for (const icon of icons) {
    expect(icon.getAttribute("width")).toBe("36");
    // A second positioned box around the badge squeezes the icon.
    expect(icon.parentElement?.parentElement?.className).toContain("relative");
  }
  expect(container.querySelector('[poster*="/icons/"]')).toBeNull();
});

it.each(["figcraft", "zen"])(
  "heads the %s review with its app name and the word review",
  (id) => {
    const review = reviewFor(id);
    ok(review);
    const { container } = wrap(<StoreReview {...reviewReport(review)} />);
    const heading = container.querySelector("h1");
    ok(heading);
    const shownName =
      storeApps.find((entry) => entry.id === review.id)?.name ?? review.name;
    expect(heading.textContent.trim()).toBe(shownName + " review");
    expect(heading.textContent).not.toContain(review.choice);
    expect(container.textContent).toContain(review.choice);
  },
);

it("heads every published review with its app name and the word review", () => {
  for (const review of reviews) {
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreReview {...reviewReport(review)} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const shownName =
      storeApps.find((entry) => entry.id === review.id)?.name ?? review.name;
    const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";
    expect(heading.replace(/<[^>]+>/g, "").trim()).toBe(shownName + " review");
    expect(html.slice(html.indexOf("</h1>"))).toContain(review.choice);
  }
});
