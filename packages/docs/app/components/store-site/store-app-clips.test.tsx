// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { AppClip } from "./store-app-clips";
import { AppDetail } from "./store-apps";
import { appScreenshots, featuredApps } from "./store-content";
import { featuredTiles } from "./store-palettes";
import { PromoTile } from "./store-tiles";
import { StoreVideo } from "./store-video";

const { appClip } = vi.hoisted(() => ({
  appClip: vi.fn<() => AppClip | undefined>(),
}));
vi.mock("./store-app-clips", () => ({ appClip }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
  appClip.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const clip = {
  src: "/clip.mp4",
  width: 1280,
  height: 800,
  poster: "/still.webp",
  alt: "A photo with its layers beside it",
};

function photocraft() {
  const app = featuredApps.find(({ id }) => id === "photocraft");
  const tile = featuredTiles.find(({ item }) => item.id === "photocraft");
  if (!app || !tile) throw new Error("Missing PhotoCraft listing");
  return { app, theme: tile.theme, shots: appScreenshots(app) };
}

function renderPage() {
  const { app } = photocraft();
  return render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  ).container;
}

function renderTile(hero: boolean) {
  const { app, theme } = photocraft();
  return render(
    <MemoryRouter>
      <PromoTile app={app} theme={theme} hero={hero} />
    </MemoryRouter>,
  ).container;
}

it("plays an app’s clip in place of its first picture only", () => {
  appClip.mockReturnValue(clip);
  const { shots } = photocraft();
  const page = renderPage();
  const stills = page.querySelectorAll(`img[src="${clip.poster}"]`);
  expect(stills).toHaveLength(1);
  const still = stills.item(0);
  expect(still.getAttribute("alt")).toBe(clip.alt);
  expect(still.getAttribute("loading")).toBe("eager");
  // The other pictures don’t open on their own, so this one doesn’t either.
  expect(still.closest("a")).toBeNull();
  const video = still.parentElement?.querySelector("video");
  expect(video?.getAttribute("src")).toBeNull();
  expect(video?.preload).toBe("none");
  expect(page.querySelector(`img[src="${shots[0]?.src}"]`)).toBeNull();
  for (const { src } of shots.slice(1))
    expect(page.querySelector(`img[src="${src}"]`)).not.toBeNull();
});

it("keeps the pictures of an app without a clip", () => {
  const { shots } = photocraft();
  const page = renderPage();
  for (const { src } of shots) {
    const picture = page.querySelector(`img[src="${src}"]`);
    expect(picture).not.toBeNull();
    expect(picture?.parentElement?.querySelector("video")).toBeNull();
  }
});

it("plays the clip in ordinary tiles and leaves the large Featured card still", () => {
  appClip.mockReturnValue(clip);
  const tile = renderTile(false);
  expect(tile.querySelector("video")).not.toBeNull();
  expect(tile.querySelector("img")?.getAttribute("src")).toBe(clip.poster);
  // The pause button can’t sit inside a link.
  expect(tile.querySelector("a button")).toBeNull();
  cleanup();
  const card = renderTile(true);
  expect(card.querySelector("video")).toBeNull();
  expect(card.querySelector("img")?.getAttribute("src")).toBe(
    photocraft().shots[0]?.src,
  );
});

it("hides the still only while a playing clip covers it", () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () =>
    Object.assign(new EventTarget(), { matches: false }),
  );
  const media = HTMLMediaElement.prototype;
  vi.spyOn(media, "pause").mockReturnValue();
  vi.spyOn(media, "load").mockReturnValue();
  vi.spyOn(media, "paused", "get").mockReturnValue(false);
  const { container } = render(
    <StoreVideo clip={clip} poster={clip.poster} alt={clip.alt} />,
  );
  const video = container.querySelector("video");
  const still = container.querySelector("img");
  if (!video || !still) throw new Error("Missing clip");
  let presentFrame = () => {};
  Object.assign(video, {
    requestVideoFrameCallback: (callback: () => void) => {
      presentFrame = callback;
      return 1;
    },
  });
  video.setAttribute("src", "blob:clip");
  const hidden = () => still.classList.contains("opacity-0");
  const play = () => {
    fireEvent.playing(video);
    expect(hidden()).toBe(false);
    act(() => presentFrame());
    expect(hidden()).toBe(true);
  };
  play();
  fireEvent.pause(video);
  expect(hidden()).toBe(false);
  play();
  // The player empties the video when the clip fails to load.
  fireEvent.emptied(video);
  expect(hidden()).toBe(false);
});
