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
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, onTestFinished, vi } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { alternativesGuide, reviewFor } from "./guides";
import { InlineText } from "./guides/studies";
import type { AppReviewText, ReviewQuote } from "./guides/types";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { AppReview } from "./store-app-review";
import { development } from "./store-development";
import { GradeLink } from "./store-grade-preview";
import { QuestionColumns } from "./store-question-columns";
import { StoreReview } from "./store-review";

afterEach(cleanup);

it("links to a rendered feature table with translated row labels on German reviews", async () => {
  const report = await loadLocalizedReview("de-de", "brave");
  assert(
    report &&
      "featureNames" in report &&
      report.featureNames?.[0] &&
      report.grid,
  );
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="de-DE"
      initialMessages={await loadDocsMessages("de-DE")}
    >
      <MemoryRouter initialEntries={["/de-de/apps/reviews/brave/"]}>
        <StoreReview {...report} grid={report.grid} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(root.querySelector('a[href="#matrix"]')).toBeTruthy();
  const comparison = root.querySelector(
    '#matrix a[href^="/de-de/apps/alternatives/"]',
  );
  expect(comparison?.textContent).toContain("Alternativen zu");
  expect(root.querySelector("#matrix #feature-table")?.textContent).toContain(
    report.featureNames[0],
  );
});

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

const servedPage = async (slug: string) => {
  const request = new Request(
    "https://www.agent-native.com/apps/alternatives/" + slug + "/",
  );
  const page = await loader({ params: { slug }, request });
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
  return root;
};

it("puts one sentence above the good points and Get after the review link", async () => {
  for (const { slug } of alternatives) {
    const words = alternativesGuide(slug);
    const root = await servedPage(slug);
    for (const section of root.querySelectorAll('[id^="option-"]')) {
      const id = section.id.replace("option-", "");
      const app = id === "original" ? words?.original : words?.apps[id];
      const intro = app?.intro.replaceAll("**", "");
      assert.isDefined(intro);
      expect(section.textContent).toContain(intro + "The good");
      const links = [...section.querySelectorAll("a")].map((a) =>
        a.textContent.trim(),
      );
      const review = links.findIndex((text) => text.startsWith("Read our "));
      const get = links.findIndex((text) => text.startsWith("Get "));
      // No Get button counts as last.
      expect(get < 0 ? links.length : get).toBeGreaterThan(review);
    }
  }
}, 60_000);

// oracle-change: Use the existing stills instead of the flashing album, unrelated search or setup video.
it.each([
  ["chatgpt", "open-webui", "open-webui-retry.webp"],
  ["google-calendar", "calendar", "calendar-conflict-preview-2.webp"],
  ["google-photos", "immich", "immich.webp"],
])(
  "opens %s’s %s option with the relevant still and no video",
  async (slug, id, still) => {
    const section = (await servedPage(slug)).querySelector("#option-" + id);
    assert(section);
    expect(section.querySelector("video")).toBeNull();
    expect(section.querySelector('img[src*="' + still + '"]')).not.toBeNull();
  },
);

it.each([
  ["manus", "openclaw"],
  ["loom", "clips"],
])(
  "opens %s’s %s gallery with its workflow and keeps the stills",
  async (slug, id) => {
    const app = alternativesGuide(slug)?.apps[id];
    const clip = app?.review?.clip;
    assert(clip);
    const root = await servedPage(slug);
    const gallery = root
      .querySelector("#option-" + id + " video")
      ?.closest("figure");
    expect(gallery?.querySelector("img")?.getAttribute("src")).toBe(
      clip.poster,
    );
    expect(gallery?.querySelectorAll("[aria-pressed]").length).toBeGreaterThan(
      1,
    );
  },
);

it("draws an app's icon the same way everywhere on a guide", async () => {
  const root = await servedPage("excel");
  const icons = [
    ...root.querySelectorAll<HTMLImageElement>('img[src$="/brands/excel.png"]'),
  ];
  expect(icons.length).toBeGreaterThan(5);
  expect(new Set(icons.map((icon) => icon.style.scale))).toEqual(
    new Set(["1.25"]),
  );
});

it.each([
  // oracle-change: Only Lightroom still opens with the archive clip.
  ["lightroom", "lightcraft", "https://www.loc.gov/item/2015630916/"],
])(
  "opens the gallery in the %s guide with the clip and its credit",
  async (slug, id, credit) => {
    const clip = alternativesGuide(slug)?.apps[id]?.review?.clip;
    if (!clip) throw new Error("Missing clip");
    const root = await servedPage(slug);
    const section = root.querySelector("#option-" + id);
    expect(section?.querySelectorAll("video")).toHaveLength(1);
    const video = section?.querySelector("video");
    if (!video) throw new Error("Missing clip");
    const figure = video.closest("figure");
    const thumbnails = [...(figure?.querySelectorAll("[aria-pressed]") ?? [])];
    expect(thumbnails.length).toBeGreaterThan(1);
    expect(thumbnails[0]?.getAttribute("aria-pressed")).toBe("true");
    expect(thumbnails[0]?.querySelector("img")?.getAttribute("src")).toBe(
      clip.poster,
    );
    expect(figure?.querySelector("img")?.getAttribute("src")).toBe(clip.poster);
    // The clip downloads only once it scrolls into view.
    expect(figure?.innerHTML).not.toContain(clip.src);
    const path = "/apps/alternatives/" + slug;
    const page = buildAlternativesPages(undefined).find((entry) =>
      entry.path.startsWith(path),
    );
    // oracle-change: The caption is gone, so only the credit is left to check.
    for (const text of [figure?.innerHTML, page?.markdown])
      expect(text).toContain(credit);
  },
);

// oracle-change: Hold the rapid blend-mode previews and keep the mountain still.
it("opens the PhotoCraft comparison with a still rather than the flashing preview", async () => {
  const root = await servedPage("photoshop");
  const section = root.querySelector("#option-photocraft");
  expect(
    section?.querySelector('img[src*="photocraft-blend-clip.webp"]'),
  ).toBeTruthy();
  expect(section?.querySelector("figure video")).toBeNull();
});

it("takes the clip off the page while a picture is open", () => {
  const clip = {
    src: "/clip.mp4",
    poster: "/clip.webp",
    width: 1280,
    height: 800,
    alt: "The clip",
    caption: "The clip’s caption",
  };
  const view = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <AppReview
        text={{ ...text([]), clip }}
        slides={[{ src: "/a.webp", alt: "Picture A", caption: "Caption A" }]}
        feedbackId="reports-app"
        actions={null}
      />
    </AgentNativeI18nProvider>,
  );
  const video = () => view.container.querySelector("video");
  expect(video()).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Picture A" }));
  expect(video()).toBeNull();
  expect(view.container.querySelector("figcaption")?.textContent).toBe(
    "Caption A",
  );
  fireEvent.click(screen.getByRole("button", { name: "The clip" }));
  expect(video()).not.toBeNull();
});

it("serves every grade panel, highlight and answer in the page", async () => {
  const photocraft = alternativesGuide("photoshop")?.apps.photocraft;
  if (!photocraft) throw new Error("Missing PhotoCraft");
  onTestFinished(() => {
    delete photocraft.review;
  });
  photocraft.review = text([quote("good", "a"), quote("bad", "b")]);
  const root = await servedPage("photoshop");
  const section = root.querySelector("#option-photocraft");
  const panels = [...(section?.querySelectorAll("[popover]") ?? [])];
  const names = [...(section?.querySelectorAll("a[aria-controls]") ?? [])].map(
    (link) => link.querySelector(".sr-only")?.textContent.trim(),
  );
  // oracle-change: A section shows only the grades the app has. The table at the top lists what's missing.
  expect(names).toContain("PhotoCraft Features");
  expect(section?.textContent).not.toContain("Not yet graded");
  // oracle-change: Empty grades use their own status in the table.
  expect(root.querySelector("table")?.textContent).not.toContain(
    "Not yet graded",
  );
  expect(panels).toHaveLength(names.length);
  // oracle-change: The panel says what the Development chart shows. The totals are under How we grade development.
  const counted = development("PhotoCraft");
  assert.isDefined(counted);
  expect(panels[names.indexOf("PhotoCraft Development")]?.textContent).toMatch(
    /^Changes landed in all \d+ weeks since it started/,
  );
  expect(
    [...(section?.querySelectorAll("a") ?? [])].find((link) =>
      // oracle-change: Every link to a review now reads “Read our … review”.
      link.textContent.startsWith("Read our PhotoCraft review"),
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

const barsOf = (root: Element | null | undefined) =>
  [...(root?.querySelectorAll('[role="img"]') ?? [])].flatMap((bar) => {
    const label = bar.getAttribute("aria-label") ?? "";
    return / positive, .* negative$/.test(label) ? [label] : [];
  });

it("shows each app’s feedback bar once, from its first report on", async () => {
  const root = await servedPage("premiere-pro");
  // FilmCraft has a count but too few reports for a grade.
  for (const id of ["kdenlive", "filmcraft", "original"]) {
    const section = root.querySelector("#option-" + id);
    expect(barsOf(section)).toHaveLength(1);
    const button = [...(section?.querySelectorAll("button") ?? [])].find((el) =>
      /^\d+ reports$/.test(el.textContent),
    );
    expect(button?.closest('[id^="reports-"]')?.id).toBe("reports-" + id);
    const panel = root.querySelector(
      `[id="${button?.getAttribute("aria-controls")}"]`,
    );
    expect(panel?.hasAttribute("hidden")).toBe(true);
    // Every source says how many of the reports it has, and they add up.
    const from = panel?.querySelector("p")?.textContent ?? "";
    expect(from).toMatch(/^From .+ \(\d+\)/);
    expect(
      [...from.matchAll(/\((\d+)\)/g)].reduce(
        (sum, [, n]) => sum + Number(n),
        0,
      ),
    ).toBe(parseInt(button?.textContent ?? "", 10));
    expect(barsOf(panel)).toEqual([]);
  }
  expect(barsOf(root)).toHaveLength(
    root.querySelectorAll('[id^="option-"]').length,
  );
});

it("starts with the good points when a review has no opening", () => {
  const html = renderToStaticMarkup(
    <AppReview
      text={{ ...text([]), intro: "" }}
      slides={[]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  expect(html).toContain("The good");
  expect(html).not.toMatch(/<p[^>]*><\/p>/);
});

it("keeps closed highlights in the page and out of reach", () => {
  const html = renderToStaticMarkup(
    review([quote("bad", "a"), quote("good", "b"), quote("bad", "c")]),
  );
  // oracle-change: Every app leads with a quote from each side, so one fewer is behind the button.
  expect(html).toContain("1 more user report highlight<");
  expect(
    renderToStaticMarkup(review([quote("good", "a"), quote("bad", "b")])),
  ).not.toContain("more user report");
  expect(renderToStaticMarkup(review([]))).not.toContain("User feedback");

  render(
    <AppReview
      text={text([
        quote("good", "a"),
        quote("good", "b"),
        quote("bad", "c"),
        quote("bad", "d"),
      ])}
      slides={[]}
      grades={<a href="#reports-app">User feedback</a>}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  const panel = document.getElementById("reports-app-more");
  const lead = document.getElementById("reports-app");
  if (!panel || !lead) throw new Error("Missing quotes");
  expect(lead.textContent).toContain("“a”");
  expect(lead.textContent).toContain("“c”");
  expect(panel.hidden).toBe(true);
  const button = screen.getByRole("button", { name: /2 more/ });
  fireEvent.click(button);
  expect(panel.hidden).toBe(false);
  fireEvent.click(button);
  expect(panel.hidden).toBe(true);
  // The User feedback grade goes to the quotes and opens the rest.
  const link = screen.getByRole("link", { name: "User feedback" });
  onTestFinished(() => window.history.replaceState(null, "", "/"));
  fireEvent.click(link);
  expect(panel.hidden).toBe(false);
  const headings = within(panel).getAllByRole("heading");
  const liked = headings.at(0)?.parentElement;
  const disliked = headings.at(1)?.parentElement;
  expect(liked?.textContent).toContain("“b”");
  expect(liked?.textContent).not.toContain("“d”");
  expect(disliked?.textContent).toContain("“d”");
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

it("keeps the open grade panel when the page scrolls under a resting mouse", () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  Object.assign(HTMLElement.prototype, {
    showPopover: vi.fn(),
    hidePopover: vi.fn(),
  });
  render(
    ["Overall", "Performance"].map((label) => (
      <GradeLink
        key={label}
        name="App"
        label={label}
        href="#scoring"
        go="See"
        panel="Why"
      >
        D
      </GradeLink>
    )),
  );
  const overall = screen.getByRole("link", { name: /Overall/ });
  const speed = screen.getByRole("link", { name: /Performance/ });
  const open = () =>
    [overall, speed].map((link) => link.getAttribute("aria-expanded"));
  const wait = () => act(() => void vi.advanceTimersByTime(500));
  const mouse = { pointerType: "mouse" };
  fireEvent.pointerDown(speed, { pointerType: "touch" });
  fireEvent.click(speed);
  expect(open()).toEqual(["false", "true"]);
  // A scroll enters and leaves the grades it slides past, without a move.
  fireEvent.pointerOver(overall, mouse);
  wait();
  expect(open()).toEqual(["false", "true"]);
  fireEvent.pointerOut(overall, { ...mouse, relatedTarget: speed });
  fireEvent.pointerOver(speed, { ...mouse, relatedTarget: overall });
  fireEvent.pointerOut(speed, { ...mouse, relatedTarget: document.body });
  wait();
  expect(open()).toEqual(["false", "true"]);
  // Moving the mouse still opens a panel, and leaving closes it.
  fireEvent.pointerMove(overall, mouse);
  wait();
  expect(open()).toEqual(["true", "false"]);
  fireEvent.pointerOut(overall, { ...mouse, relatedTarget: document.body });
  wait();
  expect(open()).toEqual(["false", "false"]);
  // A tap right after the mouse reached another grade keeps its own panel.
  fireEvent.pointerMove(overall, mouse);
  fireEvent.pointerDown(speed, { pointerType: "touch" });
  fireEvent.click(speed);
  wait();
  expect(open()).toEqual(["false", "true"]);
  // Coming back with the mouse opens the other panel, and a tap replaces it.
  fireEvent.pointerOut(overall, { ...mouse, relatedTarget: document.body });
  fireEvent.pointerMove(overall, mouse);
  wait();
  expect(open()).toEqual(["true", "false"]);
  fireEvent.pointerDown(speed, { pointerType: "touch" });
  fireEvent.click(speed);
  wait();
  expect(open()).toEqual(["false", "true"]);
});

it("holds a long grade panel to the side with more room", () => {
  Object.assign(HTMLElement.prototype, {
    showPopover: vi.fn(),
    hidePopover: vi.fn(),
  });
  const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get");
  const from = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
  onTestFinished(() => void vi.restoreAllMocks());
  render(
    <GradeLink name="App" label="Features" href="#matrix" go="See" panel="Why">
      C
    </GradeLink>,
  );
  const link = screen.getByRole("link", { name: /Features/ });
  const panel = document.querySelector<HTMLElement>("[popover]");
  assert(panel);
  const place = (panelHeight: number, top: number) => {
    height.mockReturnValue(panelHeight);
    from.mockReturnValue(new DOMRect(0, top, 20, 20));
    fireEvent.pointerDown(link, { pointerType: "touch" });
    fireEvent.click(link);
    const card = panel.firstElementChild;
    assert(card instanceof HTMLElement);
    const at = [panel.style.top, card.style.maxHeight];
    fireEvent.keyDown(document, { key: "Escape" });
    return at;
  };
  // The window is 768 pixels high, and 72 at its top belong to the page's bar.
  expect(innerHeight).toBe(768);
  expect(place(200, 300)).toEqual(["100px", "228px"]);
  expect(place(200, 150)).toEqual(["170px", "598px"]);
  expect(place(600, 300)).toEqual(["320px", "448px"]);
  expect(place(600, 500)).toEqual(["72px", "428px"]);
});

it("lets Tab into a grade panel that scrolls, and closes it after that", () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  Object.assign(HTMLElement.prototype, {
    showPopover: vi.fn(),
    hidePopover: vi.fn(),
  });
  const content = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get");
  render(
    <>
      <GradeLink
        name="App"
        label="Features"
        href="#matrix"
        go="See"
        panel="Why"
      >
        C
      </GradeLink>
      <button type="button">Next</button>
    </>,
  );
  const link = screen.getByRole("link", { name: /Features/ });
  const next = screen.getByRole("button", { name: "Next" });
  const card = document.querySelector("[popover]")?.firstElementChild;
  assert(card instanceof HTMLElement);
  const wait = () => act(() => void vi.advanceTimersByTime(120));
  const open = () => link.getAttribute("aria-expanded");
  // jsdom doesn't count a scripted focus as a key press.
  const matches = link.matches.bind(link);
  vi.spyOn(link, "matches").mockImplementation(
    (selector) => selector === ":focus-visible" || matches(selector),
  );
  content.mockReturnValue(600);
  act(() => link.focus());
  expect(open()).toBe("true");
  expect(card.tabIndex).toBe(0);
  act(() => card.focus());
  wait();
  expect(open()).toBe("true");
  act(() => next.focus());
  wait();
  expect(open()).toBe("false");
  // A short panel stays out of the Tab order.
  content.mockReturnValue(0);
  act(() => link.focus());
  expect(open()).toBe("true");
  expect(card.tabIndex).toBe(-1);
  // Going on and straight back keeps the panel open.
  act(() => next.focus());
  act(() => link.focus());
  wait();
  expect(open()).toBe("true");
  act(() => next.focus());
  wait();
  expect(open()).toBe("false");
});

it.each([
  [1, [1]],
  [2, [1, 1]],
  [3, [2, 1]],
  [4, [2, 2]],
])("keeps the order of %i questions in columns", (count, columns) => {
  const items = Array.from({ length: count }, (_, i) => (
    <details key={i}>{i}</details>
  ));
  const { container } = render(<QuestionColumns items={items} className="" />);
  const stacks = new Set(
    [...container.querySelectorAll("details")].map(
      (item) => item.parentElement,
    ),
  );
  expect([...stacks].map((stack) => stack?.children.length)).toEqual(columns);
  expect(container.textContent).toBe("0123".slice(0, count));
});

// oracle-change: Without a picture, grades and quotes sit to the right of the text.
it("keeps words on the left and grades and quote on the right when there is no picture", () => {
  const view = render(
    <AppReview
      text={text([quote("good", "Nice work.")])}
      slides={[]}
      feedbackId="reports-app"
      grades={<div>Grades here</div>}
      actions={null}
    />,
  );
  expect(view.container.querySelector("figure")).toBeNull();
  expect(screen.getByText("Grades here").parentElement?.className).toContain(
    "lg:col-start-2",
  );
  expect(view.container.querySelector("#reports-app")?.className).toContain(
    "lg:col-start-2",
  );
  expect(view.container.firstElementChild?.className).toContain(
    "lg:grid-rows-[auto_1fr]",
  );
  expect(
    [...view.container.querySelectorAll("div")].some(
      (div) =>
        div.className.includes("lg:col-start-1") &&
        div.className.includes("lg:row-span-2"),
    ),
  ).toBe(true);
});

it("puts text on the left, pictures on the right, FAQs in the text column, and places the picture after the intro on phones", () => {
  const html = renderToStaticMarkup(
    <AppReview
      text={text([quote("good", "Nice work.")])}
      slides={[{ src: "/shot.webp", alt: "App screenshot" }]}
      feedbackId="reports-app"
      grades={<div>Grades here</div>}
      actions={null}
    />,
  );
  expect(html).toContain("lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]");
  const textPos = html.indexOf("Good point.");
  const picturePos = html.indexOf("/shot.webp");
  const faqPos = html.indexOf("FAQs");
  expect(textPos).toBeGreaterThan(-1);
  expect(textPos).toBeLessThan(picturePos);
  expect(picturePos).toBeLessThan(faqPos);
  expect(html).toContain("lg:col-start-1 lg:row-start-1");
  // oracle-change: Both columns now stretch to bound their sticky children.
  expect(html).toContain(
    "lg:self-stretch max-lg:order-3 lg:col-start-2 lg:row-start-1",
  );
  expect(html).toMatch(
    /max-lg:order-7 lg:col-start-1[^"]*"><h4[^>]*>FAQs<\/h4>/,
  );
  expect(html).toMatch(/max-lg:order-1[^>]*><div>Grades here<\/div>/);
  expect(html).toMatch(/max-lg:order-2[^>]*>It feels /);
  expect(html).toMatch(/max-lg:order-4[^>]*><div[^>]*><h4[^>]*>The good<\/h4>/);
  expect(html).toMatch(/id="reports-app"[^>]*max-lg:order-5/);
});

// oracle-change: The measured-fit ref is a callback ref, so a gallery that
// mounts after the first render is still observed and can stick.
it("sticks a gallery that mounts late", () => {
  const view = render(
    <AppReview
      text={text([])}
      slides={[]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  view.rerender(
    <AppReview
      text={text([])}
      slides={[{ src: "/late.webp", alt: "Late picture" }]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  const figure = view.container.querySelector("figure");
  expect(figure?.querySelector("img")?.getAttribute("src")).toBe("/late.webp");
  const sticky = figure?.parentElement;
  expect(sticky?.className).toContain("lg:sticky");
});

// oracle-change: A smaller window recomputes the fit and returns the gallery
// to normal scrolling instead of staying stuck.
it("unsticks when a smaller window no longer fits the gallery", () => {
  const view = render(
    <AppReview
      text={text([])}
      slides={[{ src: "/late.webp", alt: "Late picture" }]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  const sticky = view.container.querySelector("figure")?.parentElement;
  expect(sticky?.className).toContain("lg:sticky");
  if (!sticky) throw new Error("Missing sticky gallery");
  Object.defineProperty(sticky, "scrollHeight", {
    configurable: true,
    value: 100000,
  });
  fireEvent(window, new Event("resize"));
  expect(sticky.className).not.toContain("lg:sticky");
  delete (sticky as { scrollHeight?: number }).scrollHeight;
});

it("releases a column as media grows and sticks again after collapse", () => {
  const callbacks = new Set<() => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private update: () => void) {}
      observe() {
        callbacks.add(this.update);
      }
      disconnect() {
        callbacks.delete(this.update);
      }
    },
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const view = render(
    <AppReview
      text={text([])}
      slides={[{ src: "/late.webp", alt: "Late picture" }]}
      feedbackId="reports-app"
      actions={null}
    />,
  );
  const media = view.container.querySelector("figure")?.parentElement;
  assert(media);
  for (const height of [
    window.innerHeight - 130,
    window.innerHeight - 129,
    100,
  ]) {
    Object.defineProperty(media, "scrollHeight", {
      configurable: true,
      value: height,
    });
    act(() => {
      callbacks.forEach((update) => update());
    });
    expect(media.classList.contains("lg:sticky")).toBe(
      height <= window.innerHeight - 130,
    );
  }
});

it("emphasizes exact words and favors a second source for the other viewpoint", () => {
  const first = {
    ...quote("good", "The export worked perfectly."),
    emphasis: "worked perfectly",
  };
  const other = {
    ...quote("bad", "It dropped a layer."),
    source: "Forum, 2026",
    url: "https://example.org/report",
  };
  const view = render(review([first, quote("bad", "It stalled."), other]));
  const visible = within(view.container).getAllByRole("blockquote");
  expect(visible[0]?.textContent).toContain(first.text);
  expect(visible[0]?.querySelector("strong")?.textContent).toBe(first.emphasis);
  expect(visible[0]?.querySelector("a")?.className).toContain(
    "b-text-secondary",
  );
  const link = visible[0]?.querySelector("a");
  expect(link?.textContent).toBe("source");
  expect(link?.title).toBe(first.source);
  expect(link?.getAttribute("aria-label")).toContain(first.source);
  expect(link?.href).toBe(first.url);
  expect(link?.classList.contains("block")).toBe(false);
  expect(visible[1]?.textContent).toContain(other.text);
});

it("starts past a repeated opening clip without moving its thumbnail or losing its captioned neighbor", () => {
  const clip = {
    src: "/clip.mp4?v=2",
    poster: "/poster.webp",
    width: 1280,
    height: 800,
    alt: "Opening clip",
  };
  const view = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <AppReview
        text={{ ...text([]), clip }}
        shownAbove={{ src: "/clip.mp4?v=1", poster: "/old.webp" }}
        slides={[
          { src: "/detail.webp", alt: "Detail", caption: "The second view" },
        ]}
        feedbackId="reports-app"
        actions={null}
      />
    </AgentNativeI18nProvider>,
  );
  const buttons = view.container.querySelectorAll(
    "figure button[aria-pressed]",
  );
  expect([...buttons].map((b) => b.getAttribute("aria-pressed"))).toEqual([
    "false",
    "true",
  ]);
  expect(view.container.querySelector("figcaption")?.textContent).toBe(
    "The second view",
  );
  fireEvent.click(screen.getByRole("button", { name: "Opening clip" }));
  expect(view.container.querySelector("video")).not.toBeNull();
});

it.each(["lucidchart", "omnigraffle"])(
  "shows the separate Linux grades together on %s",
  async (slug) => {
    const root = await servedPage(slug);
    const pair = [...root.querySelectorAll("ul")].find((list) =>
      list.textContent.includes("Graphviz OnlineD16.4"),
    );
    assert(pair);
    expect(pair.textContent).toContain("Mermaid Live EditorA100");
    // oracle-change: The two grades stay visible together. Their scope is now in How we timed it.
    const method = [
      ...(pair.closest("section")?.querySelectorAll("details") ?? []),
    ].find((item) =>
      item.querySelector("summary")?.textContent.includes("How we timed it"),
    );
    expect(method?.textContent).toContain(
      "separate Linux test compares only Graphviz Online and Mermaid Live Editor",
    );
  },
);

it("shows a different view below the opening on Loom and Lightroom", async () => {
  const loom = await servedPage("loom");
  expect(
    loom.querySelector("#option-clips figure img")?.getAttribute("src"),
  ).toContain("clips-timed-comment-clip.webp");
  expect(
    loom.querySelector(
      '#option-clips figure button img[src*="clips-cut.webp"]',
    ),
  ).toBeTruthy();
  const lightroom = await servedPage("lightroom");
  const gallery = lightroom.querySelector("#option-darktable figure");
  expect(gallery?.querySelector("img")?.getAttribute("src")).toContain(
    "mask-darktable.webp",
  );
  expect(gallery?.querySelector("button img")?.getAttribute("src")).toContain(
    "darktable-compare-clip.webp",
  );
});

// oracle-change: The responsive card demo replaces the coffee gallery.
it("shows responsive cards in the Figma comparison without the coffee mockups", async () => {
  const root = await servedPage("figma");
  expect(root.innerHTML).toContain("figcraft-cards-clip");
  expect(root.innerHTML).not.toMatch(
    /figcraft-(developer|prototype-play)|mountain-weather-figcraft/,
  );
});

it.each([
  ["figma", "openpencil", "openpencil.webp"],
  ["todoist", "super-productivity", "super-productivity-timer"],
])("keeps the selected still ahead of videos on %s", async (slug, id, src) => {
  const root = await servedPage(slug);
  const figure = root.querySelector(`#option-${id} figure`);
  expect(figure?.querySelector("img")?.getAttribute("src")).toContain(src);
  expect(figure?.querySelectorAll("button").length).toBeGreaterThan(1);
});

it("keeps the review language in story, grade and popover links", () => {
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="de-DE">
      <InlineText parts={[{ text: "Zen", href: "/apps/reviews/zen/" }]} />
      <GradeLink
        name="Concat"
        label="Performance"
        href="/apps/alternatives/capcut/?view=all#performance"
        go="See"
        panel="Why"
      >
        B
      </GradeLink>
    </AgentNativeI18nProvider>,
  );
  expect(
    Array.from(container.querySelectorAll("a"), (a) => a.getAttribute("href")),
  ).toEqual([
    "/de-de/apps/reviews/zen/",
    "/de-de/apps/alternatives/capcut/?view=all#performance",
    "/de-de/apps/alternatives/capcut/?view=all#performance",
  ]);
});

it("charts a test with Photoshop while the Photoshop speed section is closed", async () => {
  const root = await servedPage("photoshop");
  const legend = root.querySelectorAll("#performance > ul li");
  expect([...legend].map((item) => item.textContent).slice(0, 2)).toEqual([
    "Photoshop",
    "Compositor",
  ]);
});
