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

// oracle-change: Immich's card shows our own picture, so its credit moved to the list under the reviews too.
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
    ["Shotcut", "Footage by anotherview, CC BY 3.0", by + "3.0/"],
    ["Concat", "Footage by Intel IoT DevKit, CC BY 4.0", by + "4.0/"],
    // oracle-change: Audacity's card plays a clip of made-up tones, without the music.
    [
      "Audacity",
      "playing made-up tones",
      "https://github.com/audacity/audacity",
    ],
    ["QCAD Community", "QCAD project icons, CC BY 3.0", by + "3.0/"],
    ["FreeCAD", "Voron Design", "https://www.gnu.org/licenses/gpl-3.0.html"],
  ] as const) {
    expect(text(name)).toContain(credit);
    expect(links(name)).toContain(license);
  }
  expect(text("LibreCAD")).toContain("floorplan-suite contributors");
  // oracle-change: DBeaver's card plays a clip of a made-up table, without the airline data.
  expect(text("DBeaver")).toContain("made-up ferry table");
  // oracle-change: Graphviz Online's card plays a clip of its own sample diagram.
  expect(text("Graphviz Online")).toContain("Eclipse Public License");
  expect(text("Immich")).toContain(
    "Our own test server; some dates are made up.",
  );
  expect(text("Immich")).toContain("Carol M. Highsmith Archive");
  expect(text("Immich")).toContain("Pablo Garcia Saldaña");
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
