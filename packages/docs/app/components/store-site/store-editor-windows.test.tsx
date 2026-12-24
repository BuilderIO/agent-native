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
import { pictureCredit } from "./guides/picture-credits";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import type { EditorWindows as Windows } from "./store-editor-windows";
import { StoreReview } from "./store-review";

type Props = ComponentProps<typeof Windows>;

// Collects the pictures each real page passes in, so every tab can be tried.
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
  pictureCredit(clip ? (clip.src.split("?")[0] ?? "") : shot.src)?.maker;

const creditsIn = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>("span.row-start-1"),
];
const visibleCredits = (root: HTMLElement) =>
  creditsIn(root).filter((line) => !line.classList.contains("invisible"));

/** Selects every tab in turn and returns how many credits the pictures have. */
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
  const [first] = windows;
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
  // Every credit is still on the page, and each one shows with its own tab.
  const all = new Set(creditsIn(container).map((line) => line.innerHTML));
  expect([page, seen]).toEqual([page, all]);
  unmount();
  return total;
}

it("shows a credit only with its own picture on every guide", async () => {
  let credits = 0;
  for (const { slug } of alternatives) {
    const props = await guideWindows(slug);
    if (props?.windows.length) credits += checkTabs(slug, props);
  }
  expect(credits).toBeGreaterThan(0);
});

it("shows a credit only with its own picture on every review", () => {
  let credits = 0;
  for (const review of reviews) {
    const props = windowsOf(<StoreReview {...reviewReport(review)} />);
    if (props?.windows.length) credits += checkTabs(review.id, props);
  }
  expect(credits).toBeGreaterThan(0);
});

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
  expect(credit).toContain("Highsmith");
  // The tab already names the app.
  expect(credit).not.toContain("DesignCraft");
  select("Scribus");
  expect(text()).toBe("");
  select("DesignCraft");
  expect(text()).toBe(credit);
});
