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
import * as clips from "./store-app-clips";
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

const creditOf = ({ shot, clip }: Props["windows"][number]) =>
  pictureCredit(clip?.src ?? shot.src);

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
      const filed = creditOf(item);
      assert(filed, page + " credits " + item.name + "’s picture");
      for (const { text } of filed.credits)
        expect(line.textContent).toContain(text);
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
  // oracle-change: Only a license or a note puts a clip’s credit in the window.
  expect(due).toContain("after-effects HyperFrames");
  expect(credited).toEqual(due);
});

// oracle-change: HyperFrames’ clip has a licensed credit. LightCraft’s no longer needs one.
it("credits HyperFrames’ clip only while it is selected", async () => {
  const props = await guideWindows("after-effects");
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
    .filter((name) => name !== "HyperFrames");
  expect(others.length).toBeGreaterThan(0);
  expect(creditFor("HyperFrames")).toBe("anotherview, CC BY 3.0");
  expect(others.map(creditFor).join()).not.toContain("anotherview");
  expect(creditFor("HyperFrames")).toBe("anotherview, CC BY 3.0");
});

it("shows Clips itself on the Loom guide, not one of our mods", async () => {
  const props = await guideWindows("loom");
  assert(props);
  // oracle-change: The Clips picture shows the app without a mod, so no picture needs a caption.
  expect(props.windows.map(({ shot }) => shot.src)).toContain(
    "/store-preview/guides/loom-alternatives/clips-recording.png",
  );
  expect(props.windows.flatMap(({ caption }) => caption ?? [])).toEqual([]);
});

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
  // oracle-change: Only a license or a note puts a clip’s credit in the window.
  expect(due).toContain("after-effects HyperFrames");
  expect(credited).toEqual(due);
});

// oracle-change: HyperFrames’ clip has a licensed credit. LightCraft’s no longer needs one.
it("credits HyperFrames’ clip only while it is selected", async () => {
  const props = await guideWindows("after-effects");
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
    .filter((name) => name !== "HyperFrames");
  expect(others.length).toBeGreaterThan(0);
  expect(creditFor("HyperFrames")).toBe("anotherview, CC BY 3.0");
  expect(others.map(creditFor).join()).not.toContain("anotherview");
  expect(creditFor("HyperFrames")).toBe("anotherview, CC BY 3.0");
});

// oracle-change: Clips now opens with its own player. Supply the mod picture to exercise caption switching.
it("says which mod the Clips picture shows, on that picture only", async () => {
  const current = await guideWindows("loom");
  assert(current);
  const player = current.windows.find(
    ({ name }) => name === "Agent-Native Clips",
  );
  assert(player);
  expect(player.shot.src).toBe(
    "/store-preview/guides/loom-alternatives/clips-recording.png",
  );
  expect(player.caption).toBeUndefined();
  const caption = "Shown with our Copy chapters mod.";
  const opening = clips.openingWindow;
  const spy = vi.spyOn(clips, "openingWindow").mockImplementation((review) =>
    review.id === "clips"
      ? {
          src: "/store-preview/mods/clips-copy-chapters.webp",
          alt: "Copy chapters",
          width: 1184,
          height: 740,
          caption,
        }
      : opening(review),
  );
  const props = await guideWindows("loom").finally(() => spy.mockRestore());
  assert(props);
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
