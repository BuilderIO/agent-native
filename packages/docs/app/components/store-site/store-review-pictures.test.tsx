// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviewOriginal, reviews, reviewSections } from "./guides";
import { reviewMedia } from "./guides/study-pictures";
import type { AppGuide } from "./guides/types";
import { storeApps } from "./store-content";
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

it("shows the PhotoCraft paint demo in the brush strokes story", () => {
  const review = reviews.find((item) => item.id === "photocraft");
  assert(review);
  const page = show(review);
  expect(
    page.querySelector('#brush-strokes img[src*="photocraft-paint-strokes"]'),
  ).not.toBeNull();
});

it.each(reviews)(
  "keeps $name workflow pictures in their stories and distinct from the gallery",
  (review) => {
    const page = show(review);
    const gallery = find(page, "#interface");
    expect(page.querySelector('img[src*="photocraft-brush"]')).toBeNull();
    for (const example of page.querySelectorAll("[data-mod-example]")) {
      const poster = find(example, "img").getAttribute("src");
      expect(find(example, "a").getAttribute("href")).toContain(
        example.getAttribute("data-mod-example"),
      );
      expect(example.querySelector("video")).not.toBeNull();
      expect(
        [...page.querySelectorAll("#mods img")].map((img) =>
          img.getAttribute("src"),
        ),
      ).not.toContain(poster);
    }
    const rendered = [
      ...gallery.querySelectorAll("button[aria-label], img[alt]"),
    ].map((el) => el.getAttribute("aria-label") ?? el.getAttribute("alt"));
    const pictures = reviewMedia(review);
    const slides = [...pictures.app, ...pictures.original];
    const path = (src: string) => src.split("?")[0];
    const sources = slides.map((slide) => path(slide.src));
    for (const slide of slides) expect(rendered).toContain(slide.alt);
    const media = [...page.querySelectorAll("img[alt]")].map((el) =>
      el.getAttribute("alt"),
    );
    for (const study of reviewSections(review)) {
      const images =
        study.kind === "story"
          ? study.blocks.flatMap((block) =>
              "images" in block ? block.images : [],
            )
          : study.images;
      for (const image of images) {
        expect(media).toContain(image.alt);
        expect(sources).not.toContain(path(image.src));
      }
    }
    for (const shot of [
      pictures.clip?.poster ?? pictures.windows[0]?.src,
      pictures.windows[1]?.src,
    ]) {
      expect(sources).not.toContain(shot && path(shot));
    }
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
    const tabs = [...header.querySelectorAll("button[aria-pressed]")];
    const { windows } = reviewMedia(review);
    expect(tabs.map((tab) => tab.textContent)).toEqual(
      windows[0] && windows[1]
        ? [
            storeApps.find((app) => app.id === review.id)?.name ?? review.name,
            reviewOriginal(review).name,
          ]
        : [],
    );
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

it("pairs FigCraft with Figma and keeps four distinct gallery previews", () => {
  const review = reviewFor("figcraft");
  assert(review);
  const page = show(review);
  const header = find(page, "header");
  expect(header.querySelectorAll("button[aria-pressed]")).toHaveLength(2);
  expect(header.querySelector('[aria-hidden="false"] img')).toBeTruthy();
  const previews = find(page, "#interface").querySelectorAll(
    "button[aria-pressed]",
  );
  expect(previews.length).toBe(4);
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
