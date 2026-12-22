// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, onTestFinished, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loader } from "../../routes/apps.alternatives.$slug";
import { alternativesGuide, reviewFor } from "./guides";
import type { AppReviewText, ReviewQuote } from "./guides/types";
import { StoreAlternatives } from "./store-alternatives";
import { AppReview } from "./store-app-review";
import { development } from "./store-development";
import { GradeLink } from "./store-grade-preview";

const quote = (kind: ReviewQuote["kind"], text: string): ReviewQuote => ({
  kind,
  text,
  source: "Hacker News, 2026",
  url: "https://example.com/" + text.replaceAll(" ", "-"),
});
const text = (quotes: ReviewQuote[]): AppReviewText => ({
  intro: "It feels **familiar**.",
  good: ["**Good point.**"],
  bad: ["**Bad point.**"],
  quotes,
  questions: [{ q: "Is it free?", a: "Yes.", sources: [["Docs", "/d"]] }],
});
const review = (quotes: ReviewQuote[]) => (
  <AppReview
    text={text(quotes)}
    slides={[]}
    feedbackId="reports-app"
    actions={null}
  />
);

it("serves every grade panel, highlight and answer in the page", async () => {
  const photocraft = alternativesGuide("photoshop")?.apps.photocraft;
  if (!photocraft) throw new Error("Missing PhotoCraft");
  onTestFinished(() => {
    delete photocraft.review;
  });
  photocraft.review = text([quote("good", "a"), quote("bad", "b")]);
  const request = new Request(
    "https://www.agent-native.com/apps/alternatives/photoshop/",
  );
  const page = await loader({ params: { slug: "photoshop" }, request });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      persistPreference={false}
      initialPreference="en-US"
      initialLocale="en-US"
      initialMessages={null}
    >
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const section = root.querySelector("#option-photocraft");
  const panels = [...(section?.querySelectorAll("[popover]") ?? [])];
  const names = [...(section?.querySelectorAll("a[aria-controls]") ?? [])].map(
    (link) => link.querySelector(".sr-only")?.textContent.trim(),
  );
  // oracle-change: A section shows only the grades the app has. The table at the top lists what's missing.
  expect(names).toContain("PhotoCraft Features");
  expect(section?.textContent).not.toContain("Not yet graded");
  expect(root.querySelector("table")?.textContent).toContain("Not yet graded");
  expect(panels).toHaveLength(names.length);
  const commits = development("PhotoCraft")?.changes?.commits.at(-1);
  expect(
    panels[names.indexOf("PhotoCraft Development")]?.textContent,
  ).toContain(commits?.toLocaleString("en-US"));
  expect(
    [...(section?.querySelectorAll("a") ?? [])].find((link) =>
      link.textContent.startsWith("See our full PhotoCraft breakdown"),
    )?.pathname,
  ).toBe(reviewFor("photocraft")?.path);
  expect(section?.querySelector("details:not([open])")?.textContent).toMatch(
    /Source/,
  );
  const targets = [
    ...root.querySelectorAll('[id^="option-"] a[href^="#"]'),
  ].map((link) => link.getAttribute("href")?.slice(1) ?? "");
  expect(targets.filter((id) => !root.querySelector(`[id="${id}"]`))).toEqual(
    [],
  );
});

it("keeps closed highlights in the page and out of reach", () => {
  const html = renderToStaticMarkup(
    review([quote("bad", "a"), quote("good", "b"), quote("bad", "c")]),
  );
  expect(html).toContain("2 more user report highlights");
  expect(
    renderToStaticMarkup(review([quote("good", "a"), quote("bad", "b")])),
  ).toContain("1 more user report highlight<");
  expect(renderToStaticMarkup(review([]))).not.toContain("In their words");

  // Long text leaves room for one more quote, from the other side.
  const quotes = [quote("good", "a"), quote("good", "b"), quote("bad", "c")];
  const long = renderToStaticMarkup(
    <AppReview
      text={{ ...text(quotes), intro: "Long. ".repeat(300) }}
      slides={[]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  const [lead = "", rest = ""] = long.split("1 more user report highlight<");
  expect(lead).toContain("“a”");
  expect(lead).toContain("“c”");
  expect(rest).toContain("“b”");

  render(review([quote("bad", "a"), quote("good", "b"), quote("bad", "c")]));
  const button = screen.getByRole("button", { name: /2 more/ });
  const panel = document.getElementById("reports-app-more");
  if (!panel) throw new Error("Missing highlights");
  expect(panel.hidden).toBe(true);
  expect(panel.textContent).toContain("“b”");
  fireEvent.click(button);
  expect(panel.hidden).toBe(false);
  const headings = within(panel).getAllByRole("heading");
  const liked = headings.at(0)?.parentElement;
  const disliked = headings.at(1)?.parentElement;
  expect(liked?.textContent).toContain("“b”");
  expect(liked?.textContent).not.toContain("“c”");
  expect(disliked?.textContent).toContain("“c”");
});

it("opens a grade panel on the first tap and follows the link on the second", () => {
  const show = vi.fn();
  const hide = vi.fn();
  Object.assign(HTMLElement.prototype, {
    showPopover: show,
    hidePopover: hide,
  });
  render(
    <GradeLink name="App" label="Features" href="#matrix" go="See" panel="Why">
      C
    </GradeLink>,
  );
  const link = document.querySelector("a[aria-controls]");
  if (!link) throw new Error("Missing grade");
  const tap = () => {
    fireEvent.pointerDown(link, { pointerType: "touch" });
    return fireEvent.click(link);
  };
  expect(tap()).toBe(false);
  expect(show).toHaveBeenCalledOnce();
  expect(tap()).toBe(true);
  expect(hide).toHaveBeenCalledOnce();
  tap();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(link.getAttribute("aria-expanded")).toBe("false");
});
