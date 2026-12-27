// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviewOriginal, reviews, reviewSections } from "./guides";
import type { AppGuide } from "./guides/types";
import { StoreReview } from "./store-review";

afterEach(cleanup);

const show = (review: AppGuide) =>
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreReview {...reviewReport(review)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;

function find(root: ParentNode, selector: string) {
  const element = root.querySelector<HTMLElement>(selector);
  assert(element, selector);
  return element;
}

/** The workflow pictures labeled with a product’s name. */
const labeled = (review: AppGuide, name: string) =>
  reviewSections(review).flatMap((study) => {
    const images =
      study.kind === "story"
        ? study.blocks.flatMap((block) =>
            "images" in block ? block.images : [],
          )
        : study.images;
    return images.filter(({ label }) => label === name);
  });

it.each(reviews)(
  "keeps every picture for the apps shown in the $name review’s gallery",
  (review) => {
    const gallery = find(show(review), "#interface");
    const described = [
      ...gallery.querySelectorAll("button[aria-label], img[alt], video"),
    ].map(
      (item) => item.getAttribute("aria-label") ?? item.getAttribute("alt"),
    );
    const { name, slides } = reviewOriginal(review);
    const app = review.pairs ? [review.pairs.slides[0]] : review.slides;
    const checkPictures = (own: AppGuide["slides"], product: string) => {
      const workflow = labeled(review, product);
      for (const { alt } of own) expect(described).toContain(alt);
      // A picture that’s in both keeps the gallery’s own description.
      for (const { src, alt } of workflow)
        expect(described).toContain(
          own.find((slide) => slide.src === src)?.alt ?? alt,
        );
    };
    checkPictures(app, review.name);
    // oracle-change: Unmatched originals stay out of the gallery and header.
    if (!review.hideOriginalGallery)
      checkPictures(review.pairs ? [review.pairs.slides[1]] : slides, name);
    // No preview comes up twice.
    const previews = [
      ...gallery.querySelectorAll("button[aria-pressed] img"),
    ].map((image) => image.getAttribute("src"));
    expect(new Set(previews).size).toBe(previews.length);
  },
);

it.each(reviews)(
  "switches between $name and the original at the top",
  (review) => {
    const page = show(review);
    const header = find(page, "header");
    const names = [...find(page, "#interface").querySelectorAll("h3")].map(
      (heading) => heading.textContent,
    );
    const tabs = [...header.querySelectorAll("button[aria-pressed]")];
    const titles = tabs.map((tab) => tab.textContent);
    // With both in the gallery, the top of the page has both too. A lone
    // picture has no switch.
    expect(titles).toEqual(
      expect.arrayContaining(names.length > 1 ? names : []),
    );
    // oracle-change: With no original or matched pair, the header has no switch.
    const single = review.hideOriginalGallery && !review.pairs;
    expect(single && titles.length > 0).not.toBe(true);
    expect(titles).not.toHaveLength(1);
    const first = tabs.at(0);
    const second = tabs.at(1);
    if (!first || !second) return;
    const front = () =>
      find(header, '[aria-hidden="false"] img, a[href] > img').getAttribute(
        "src",
      );
    const opening = front();
    expect(find(second, "img").getAttribute("src")).toBeTruthy();
    fireEvent.click(second);
    expect(second.getAttribute("aria-pressed")).toBe("true");
    expect(front()).not.toBe(opening);
    fireEvent.click(first);
    expect(front()).toBe(opening);
  },
);

it("opens FigCraft alone and keeps its gallery previews", () => {
  const review = reviewFor("figcraft");
  assert(review);
  const page = show(review);
  // oracle-change: A hidden original must not leave a second header picture.
  const header = find(page, "header");
  expect(header.querySelectorAll("button[aria-pressed]")).toHaveLength(0);
  expect(header.querySelector('[aria-hidden="false"] img')).toBeTruthy();
  const previews = find(page, "#interface").querySelectorAll(
    "button[aria-pressed]",
  );
  expect(previews.length).toBeGreaterThan(6);
});

it("keeps both header tabs for PhotoCraft’s matched poster pictures", () => {
  const review = reviewFor("photocraft");
  assert(review);
  const header = find(show(review), "header");
  const tabs = [...header.querySelectorAll("button[aria-pressed]")];
  expect(tabs.map((tab) => tab.textContent)).toEqual([
    "PhotoCraft",
    "Photoshop",
  ]);
});

it("puts a workflow’s text before its pictures, in two columns", () => {
  const review = reviewFor("figcraft");
  assert(review);
  const story = find(show(review), "#developer-handoff > div");
  expect(story.className).toContain("lg:grid-cols-");
  const text = [...story.children].at(0);
  const pictures = [...story.children].at(1);
  assert(text && pictures);
  expect(story.children).toHaveLength(2);
  expect(text.querySelector("h3")).not.toBeNull();
  expect(text.querySelector("img")).toBeNull();
  expect(pictures.querySelector("img")).not.toBeNull();
});

it.each(reviews.filter((review) => review.hideOriginalGallery))(
  "omits the original from the $name gallery",
  (review) => {
    const gallery = find(show(review), "#interface");
    const headings = [...gallery.querySelectorAll("h3")];
    expect(headings.length).toBeLessThanOrEqual(1);
    expect(headings.map((heading) => heading.textContent)).not.toContain(
      reviewOriginal(review).name,
    );
  },
);
