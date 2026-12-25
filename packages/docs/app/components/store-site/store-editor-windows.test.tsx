// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { SITE_URL } from "../../seo";
import { reviews } from "./guides";
import { needsCredit, pictureCredit } from "./guides/picture-credits";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import type { EditorWindows as Windows } from "./store-editor-windows";
import { StoreReview } from "./store-review";

type Props = ComponentProps<typeof Windows>;

const { shown } = vi.hoisted(() => ({ shown: [] as unknown[] }));
vi.mock("./store-editor-windows", async (original) => ({
  ...(await original<typeof import("./store-editor-windows")>()),
  EditorWindows: (props: unknown) => {
    shown.push(props);
    return null;
  },
}));
const { EditorWindows } = await vi.importActual<
  typeof import("./store-editor-windows")
>("./store-editor-windows");

afterEach(cleanup);

const inSite = (page: ReactNode) => (
  <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
    <MemoryRouter>{page}</MemoryRouter>
  </AgentNativeI18nProvider>
);

function windowsOf(page: ReactNode) {
  shown.length = 0;
  renderToStaticMarkup(inSite(page));
  return shown.at(0) as Props | undefined;
}

async function guideWindows(slug: string) {
  const page = await loader({
    params: { slug },
    request: new Request(SITE_URL + "/apps/alternatives/" + slug + "/"),
  });
  assert("items" in page);
  return windowsOf(<StoreAlternatives page={page} />);
}

const makerOf = ({ shot, clip }: Props["windows"][number]) =>
  pictureCredit(clip ? (clip.src.split("?").at(0) ?? "") : shot.src)?.maker;

const creditsIn = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>("span.row-start-1"),
];
const visibleCredits = (root: HTMLElement) =>
  creditsIn(root).filter((line) => !line.classList.contains("invisible"));

function checkTabs(page: string, props: Props) {
  const { container, unmount } = render(inSite(<EditorWindows {...props} />));
  const check = (item: Props["windows"][number]) => {
    const lines = visibleCredits(container);
    expect([page, item.name, lines.length <= 1]).toEqual([
      page,
      item.name,
      true,
    ]);
    for (const line of lines) {
      const maker = makerOf(item);
      assert(maker, page + " credits " + item.name + "’s picture");
      expect(line.textContent).toContain(maker);
      expect(line.getAttribute("aria-hidden")).toBe("false");
    }
  };
  const total = creditsIn(container).length;
  const seen = new Set<string>();
  const note = () => {
    for (const line of visibleCredits(container)) seen.add(line.innerHTML);
  };
  const { windows } = props;
  const first = windows.at(0);
  if (first) check(first);
  note();
  if (windows.length > 1)
    for (const item of [...windows].reverse()) {
      fireEvent.click(
        within(container).getByRole("button", { name: item.name }),
      );
      check(item);
      note();
    }
  const all = new Set(creditsIn(container).map((line) => line.innerHTML));
  expect([page, seen]).toEqual([page, all]);
  unmount();
  return total;
}

it("shows a credit only with its own picture on every guide", async () => {
  let credits = 0;
  const due: string[] = [];
  const credited: string[] = [];
  for (const { slug } of alternatives) {
    const props = await guideWindows(slug);
    if (props?.windows.length) credits += checkTabs(slug, props);
    for (const { name, clip, creditsClip } of props?.windows ?? []) {
      if (!clip || !needsCredit(clip.src)) continue;
      due.push(slug + " " + name);
      if (creditsClip) credited.push(slug + " " + name);
    }
  }
  expect(credits).toBeGreaterThan(0);
  expect(due).toContain("lightroom LightCraft");
  expect(credited).toEqual(due);
});

it("credits LightCraft’s clip only while it is selected", async () => {
  const props = await guideWindows("lightroom");
  assert(props);
  const { container } = render(inSite(<EditorWindows {...props} />));
  const creditFor = (name: string) => {
    fireEvent.click(within(container).getByRole("button", { name }));
    return visibleCredits(container)
      .map((line) => line.textContent)
      .join();
  };
  const others = props.windows
    .map(({ name }) => name)
    .filter((name) => name !== "LightCraft");
  expect(others.length).toBeGreaterThan(0);
  expect(creditFor("LightCraft")).toContain("Tingwei Zhang");
  expect(creditFor("LightCraft")).toContain("MIT or Apache-2.0");
  expect(others.map(creditFor).join()).not.toContain("Tingwei Zhang");
  expect(creditFor("LightCraft")).toContain("Tingwei Zhang");
});

it("says which mod the Clips picture shows, on that picture only", async () => {
  const props = await guideWindows("loom");
  assert(props);
  const caption = "Shown with the Copy chapters mod.";
  expect(
    props.windows.flatMap(({ shot, caption: text }) =>
      text ? [[shot.src, text]] : [],
    ),
  ).toEqual([["/store-preview/mods/clips-copy-chapters.webp", caption]]);
  const { container } = render(inSite(<EditorWindows {...props} />));
  const shows = props.windows.map(({ name }) => {
    fireEvent.click(within(container).getByRole("button", { name }));
    return container.textContent.includes(caption);
  });
  expect(shows.filter(Boolean)).toHaveLength(1);
});

it("shows a credit only with its own picture on every review", () => {
  let credits = 0;
  for (const review of reviews) {
    const props = windowsOf(<StoreReview {...reviewReport(review)} />);
    if (props?.windows.length) credits += checkTabs(review.id, props);
  }
  expect(credits).toBeGreaterThan(0);
});

// oracle-change: DesignCraft's window picture is now the text-wrap clip; its credit is the Preyer painting, not the Highsmith coastal photo.
it("doesn’t show DesignCraft’s photo credit while Scribus is selected", async () => {
  const props = await guideWindows("indesign");
  assert(props);
  const { container } = render(inSite(<EditorWindows {...props} />));
  const text = () =>
    visibleCredits(container)
      .map((line) => line.textContent)
      .join();
  const select = (name: string) =>
    fireEvent.click(within(container).getByRole("button", { name }));
  select("DesignCraft");
  const credit = text();
  expect(credit).toContain("Painting: Emilie Preyer, Still Life with Fruit");
  expect(credit).not.toContain("DesignCraft");
  select("Scribus");
  expect(text()).toBe("");
  select("DesignCraft");
  expect(text()).toBe(credit);
});

// oracle-change: a slide-less review credits its opening clip in the top window, because no gallery can carry the credit.
it("shows no hero credit on figma, illustrator or audition top windows", async () => {
  for (const slug of ["figma", "illustrator", "audition"]) {
    const props = await guideWindows(slug);
    assert(props, slug);
    const { container } = render(inSite(<EditorWindows {...props} />));
    const text = creditsIn(container)
      .map((line) => line.textContent)
      .join();
    expect([slug, text.includes("Artwork by us.")]).toEqual([slug, false]);
    expect([slug, text.includes("Music tracks generated by us.")]).toEqual([
      slug,
      false,
    ]);
  }
});

// oracle-change: drawDB has no slides, so its clip credit shows in the top window instead of a gallery.
it("shows drawDB’s linkless credit in the top window", () => {
  const review = reviews.find(({ id }) => id === "drawdb");
  assert(review);
  const props = windowsOf(<StoreReview {...reviewReport(review)} />);
  assert(props);
  const names = props.windows.map(({ name }) => name);
  assert(names.includes("drawDB"));
  const { container } = render(inSite(<EditorWindows {...props} />));
  fireEvent.click(within(container).getByRole("button", { name: "drawDB" }));
  expect(
    visibleCredits(container)
      .map((line) => line.textContent)
      .join(),
  ).toContain("Sample database made up by us.");
});
