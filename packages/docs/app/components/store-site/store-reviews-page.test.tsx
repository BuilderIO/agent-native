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
import { reviewCardCredits } from "./review-card-credits";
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

// oracle-change: The icon moved from the picture's corner to beside the name.
it("shows each card's app icon beside its name, with one button", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const icons = [...container.querySelectorAll('[src*="/icons/"]')];
  expect(icons.length).toBeGreaterThan(0);
  for (const icon of icons) {
    expect(icon.getAttribute("width")).toBe("52");
    expect(icon.closest(".absolute")).toBeNull();
  }
  const actions = [...container.querySelectorAll("[data-card-action]")];
  expect(actions.map((action) => action.textContent)).toEqual(
    reviews.map(() => "View"),
  );
});

// oracle-change: Immich's card plays a clip now, so it has no chosen picture. Its credit is in the list under the reviews.
it("shows each chosen picture on its own app's card, with its note", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const chosen = Object.entries(reviewCardPictures);
  expect(chosen.length).toBeGreaterThan(0);
  const cards = chosen.map(([, picture]) => {
    const card = container
      .querySelector('img[src="' + (picture?.src ?? "") + '"]')
      ?.closest(".group");
    return {
      name: card?.querySelector("h3")?.textContent.trim(),
      note: card?.textContent.includes(picture?.note?.text ?? ""),
      link: card?.querySelector('a[href^="https://"]')?.getAttribute("href"),
    };
  });
  expect(cards).toEqual(
    chosen.map(([id, picture]) => ({
      name: reviewFor(id)?.name,
      note: true,
      link: picture?.note?.href,
    })),
  );
  expect(container.querySelector("a a")).toBeNull();
  expect(container.textContent).not.toContain("Picture: Immich");
});

it("lists the credits its pictures need under the reviews, by app", () => {
  const { container } = wrap(<StoreReviewsPage />);
  const section = [...container.querySelectorAll("section")].find((entry) =>
    entry.querySelector("h2")?.textContent.startsWith("Credits and image"),
  );
  ok(section);
  const lines = new Map(
    [...section.querySelectorAll("li")].map((line) => [
      line.querySelector("span")?.textContent,
      line,
    ]),
  );
  const text = (name: string) => lines.get(name)?.textContent;
  const links = (name: string) =>
    [...(lines.get(name)?.querySelectorAll("a") ?? [])].map((a) => a.href);
  const by = "https://creativecommons.org/licenses/by/";
  for (const [name, credit, license] of [
    ["HyperFrames", "anotherview", by + "3.0/"],
    ["Kdenlive", "anotherview", by + "3.0/"],
    // oracle-change: The author and the license are two links.
    ["Shotcut", "anotherview, CC BY 3.0", by + "3.0/"],
    ["Concat", "Intel IoT DevKit, CC BY 4.0", by + "4.0/"],
    ["QCAD Community", "QCAD, CC BY 3.0", by + "3.0/"],
    ["FreeCAD", "Voron Design", "https://www.gnu.org/licenses/gpl-3.0.html"],
  ] as const) {
    expect(text(name)).toContain(credit);
    expect(links(name)).toContain(license);
  }
  expect(text("LibreCAD")).toContain("floorplan-suite contributors");
  // oracle-change: The card shows the ferry recording. The app gallery credits the query data.
  expect(
    lines.get("DBeaver")?.querySelector(".sr-only")?.textContent,
  ).toContain("Recording sped up.");
  // oracle-change: Cards whose picture needs no credit have no line.
  expect(lines.has("Audacity")).toBe(false);
  expect(lines.has("Graphviz Online")).toBe(false);
  expect(text("Immich")).toContain("Carol M. Highsmith Archive");
  expect(lines.has("MarkText")).toBe(false);
  expect([...lines.keys()]).toEqual(
    [...lines.keys()].sort((a, b) => (a ?? "").localeCompare(b ?? "", "en")),
  );
  // An entry whose picture has left its card is stale and shows nowhere.
  const missing = Object.values(reviewCardCredits)
    .flatMap((entry) => [
      entry?.note,
      ...(entry?.credits ?? []).map((credit) => credit.text),
    ])
    .filter((line) => line && !section.textContent.includes(line));
  expect(missing).toEqual([]);
});

// oracle-change: The subtitle is part of the review heading, including the alternative people search for.
it.each(["figcraft", "zen", "wordcraft", "onlyoffice"])(
  "heads the %s review with its app name and the word review",
  (id) => {
    const review = reviewFor(id);
    ok(review);
    const { container } = wrap(<StoreReview {...reviewReport(review)} />);
    const heading = container.querySelector("h1");
    ok(heading);
    const shownName =
      storeApps.find((entry) => entry.id === review.id)?.name ?? review.name;
    expect(heading.textContent.trim()).toBe(
      shownName + " review " + review.choice,
    );
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(heading.nextElementSibling?.textContent).not.toBe(review.choice);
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
    const document = new DOMParser().parseFromString(heading, "text/html");
    expect(document.body.textContent.trim()).toBe(
      shownName + " review " + review.choice,
    );
  }
});
