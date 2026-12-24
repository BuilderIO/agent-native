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
import { reviewCardPictures } from "./review-card-pictures";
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

it("shows each app icon at its own size, never stretched over the picture area", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const icons = [...container.querySelectorAll('[src*="/icons/"]')];
  const badges = icons.filter((icon) => icon.getAttribute("width") === "36");
  const plain = icons.filter((icon) => icon.getAttribute("width") === "96");
  expect(badges.length).toBeGreaterThan(0);
  expect(badges.length + plain.length).toBe(icons.length);
  for (const icon of badges) {
    // A second positioned box around the badge squeezes the icon.
    const badge = icon.closest(".absolute");
    ok(badge);
    expect(badge.parentElement?.closest(".absolute")).toBeNull();
  }
  for (const icon of plain) {
    expect(icon.closest(".absolute")).toBeNull();
    expect(icon.parentElement?.className).toContain("aspect-[16/10]");
  }
  // Every card has a clip, a picture or the plain icon.
  for (const heading of container.querySelectorAll("h3")) {
    ok(
      heading
        .closest(".group")
        ?.querySelector('video, img:not([width="36"]), [width="96"]'),
    );
  }
});

it("fills the cards of reviews without a picture, each with its note", () => {
  const { container } = wrap(<StoreReviewsPage />);
  for (const [id, picture] of Object.entries(reviewCardPictures)) {
    const review = reviewFor(id);
    ok(review && picture);
    expect(review.window ?? review.pairs).toBeUndefined();
    expect(review.slides).toEqual([]);
    const image = container.querySelector(`img[src="${picture.src}"]`);
    ok(image);
    const card = image.closest(".group");
    ok(card);
    expect(card.querySelector("h3")?.textContent.trim()).toBe(review.name);
    if (picture.note) expect(card.textContent).toContain(picture.note.text);
    if (picture.note?.href) {
      const credit = card.querySelector(`a[href="${picture.note.href}"]`);
      ok(credit);
      expect(credit.parentElement?.closest("a")).toBeNull();
    }
  }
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
