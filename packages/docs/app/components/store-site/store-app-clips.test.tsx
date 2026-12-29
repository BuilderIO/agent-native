// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import { pictureCredit } from "./guides/picture-credits";
import { AppDetail } from "./store-apps";
import { apps, appScreenshots, featuredApps } from "./store-content";
import { EditorWindows } from "./store-editor-windows";
import { PromoTile } from "./store-tiles";
import { StoreVideo } from "./store-video";
import { TaskStep } from "./task-guide";

const { appClip, page } = vi.hoisted(() => ({
  appClip: vi.fn<typeof import("./store-app-clips").appClip>(),
  page: { locale: "en-US" },
}));
vi.mock("./store-app-clips", async (original) => ({
  ...(await original<typeof import("./store-app-clips")>()),
  appClip,
}));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: page.locale }),
  useOptionalLocale: () => ({ locale: page.locale }),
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
  if (!app) throw new Error("Missing PhotoCraft listing");
  return { app, shots: appScreenshots(app) };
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
  const { app } = photocraft();
  return render(
    <MemoryRouter>
      <PromoTile app={app} hero={hero} />
    </MemoryRouter>,
  ).container;
}

it("plays an app’s clip in place of its first picture only", () => {
  appClip.mockReturnValue(clip);
  const { shots } = photocraft();
  const page = renderPage();
  // oracle-change: the clip now also has a preview button beside it, so count
  // the large picture and the preview separately.
  const posters = [
    ...page.querySelectorAll<HTMLImageElement>(`img[src="${clip.poster}"]`),
  ];
  expect(posters.filter((img) => img.closest("button"))).toHaveLength(1);
  const stills = posters.filter((img) => !img.closest("button"));
  expect(stills).toHaveLength(1);
  const still = stills.at(0);
  if (!still) throw new Error("Missing the clip’s first picture");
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

it("shows the credit for each app clip’s sample at the bottom of the page", async () => {
  const real =
    await vi.importActual<typeof import("./store-app-clips")>(
      "./store-app-clips",
    );
  const credited = apps.flatMap((app) => {
    const clip = real.appClip(app);
    const credit = clip && pictureCredit(clip.src.split("?")[0] ?? "");
    return clip && credit ? [{ app, clip, credit }] : [];
  });
  expect(credited.length).toBeGreaterThan(0);
  for (const { app, clip, credit } of credited) {
    appClip.mockReturnValue(clip);
    render(
      <MemoryRouter>
        <AppDetail app={app} />
      </MemoryRouter>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "templateLanding.assets.imageCredits",
      }),
    );
    const container = screen.getByRole("dialog");
    // oracle-change: Href-less credits (drawDB, SoundCraft) render as text, not a link.
    for (const { text, href } of credit.credits) {
      const link = [...container.querySelectorAll("a")].find(
        (anchor) => anchor.textContent === text,
      );
      expect({
        shown: container.textContent.includes(text),
        href: link?.getAttribute("href") ?? null,
      }).toEqual({ shown: true, href: href ?? null });
    }
    cleanup();
  }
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

// oracle-change: The large Featured card plays the clip too, in the place of its still.
it.each([false, true])(
  "plays the clip in place of the tile’s still (Featured: %s)",
  (hero) => {
    appClip.mockReturnValue(clip);
    const tile = renderTile(hero);
    expect(tile.querySelectorAll("video")).toHaveLength(1);
    // oracle-change: App promo tiles show the app's 52px icon in the text region beside the title and summary, in addition to the picture.
    expect(tile.querySelectorAll("img")).toHaveLength(2);
    expect(tile.querySelector('img[width="52"]')?.getAttribute("height")).toBe(
      "52",
    );
    expect(tile.querySelector("img")?.getAttribute("src")).toBe(clip.poster);
    // The pause button can’t sit inside a link.
    expect(tile.querySelector("a button")).toBeNull();
    const links = tile.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]?.textContent).toBe("PhotoCraft");
  },
);

it.each([true, false])(
  "opens the listing media in a dialog (clip: %s)",
  (playing) => {
    if (playing) appClip.mockReturnValue(clip);
    const tile = renderTile(false);
    const zoom = tile.querySelector('button[aria-haspopup="dialog"]');
    if (!zoom) throw new Error("Missing listing zoom");
    expect(zoom.closest("a")).toBeNull();
    fireEvent.click(zoom);
    const dialog = screen.getByRole("dialog");
    expect(
      dialog
        .querySelector(playing ? "video[controls]" : "img")
        ?.getAttribute("src"),
    ).toBe(playing ? clip.src : photocraft().shots[0]?.src);
  },
);

it("keeps the Featured card of an app without a clip still", () => {
  const card = renderTile(true);
  expect(card.querySelector("video")).toBeNull();
  // oracle-change: The app icon sits in the text region beside the title and summary.
  expect(card.querySelector('img[width="52"]')).not.toBeNull();
  expect(card.querySelector("img")?.getAttribute("src")).toBe(
    photocraft().shots[0]?.src,
  );
});

it("plays the front window’s clip and keeps the switch and other stills", () => {
  const still = { src: "/other.webp", width: 1600, height: 1000 };
  const { container } = render(
    <EditorWindows
      windows={[
        { name: "One", icon: "/one.svg", shot: still, alt: clip.alt, clip },
        { name: "Two", icon: "/two.svg", shot: still, alt: "Two" },
      ]}
    />,
  );
  const video = () => container.querySelector("video");
  const picture = () => container.querySelector(`img[src="${clip.poster}"]`);
  const first = picture();
  expect(first).not.toBeNull();
  expect(video()).not.toBeNull();
  expect(container.querySelector(`img[src="${still.src}"]`)).not.toBeNull();
  expect(container.querySelector("a button")).toBeNull();
  // oracle-change: Exposed edges select the same window as the named buttons.
  expect(container.querySelector("a[href]")).toBeNull();
  const edge = container.querySelector(
    'button[tabindex="-1"][aria-label="Two"]',
  );
  if (!edge) throw new Error("Missing exposed window");
  fireEvent.click(edge);
  expect(
    screen.getByRole("button", { name: "Two" }).getAttribute("aria-pressed"),
  ).toBe("true");
  // Behind the other window it is a still again.
  expect(video()).toBeNull();
  expect(container.querySelector(`img[src="${clip.poster}"]`)).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "One" }));
  expect(video()).not.toBeNull();
  // The same picture stays in place, and a sharper copy is decoded before it
  // shows, so a window never opens empty.
  expect(picture()).toBe(first);
  for (const image of container.querySelectorAll(".aspect-\\[8\\/5\\] img"))
    expect(image.getAttribute("decoding")).toBe("sync");
});

it("hides the still only while a playing clip covers it", () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const motion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (query: string) =>
    query.includes("reduced-motion")
      ? motion
      : Object.assign(new EventTarget(), { matches: false }),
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
  // oracle-change: The still now hides only while its video is marked as playing.
  const hidden = () =>
    still.classList.contains("group-has-data-playing/clip:opacity-0") &&
    video.hasAttribute("data-playing");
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
  play();
  // The still is back at once, before the video reports its pause.
  motion.matches = true;
  motion.dispatchEvent(new Event("change"));
  expect(hidden()).toBe(false);
});

/** Every clip is on screen, and downloads and settings are up to the test. */
function startPlayer({ reduced = false } = {}) {
  const reports: ((entries: object[]) => void)[] = [];
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private report: (entries: object[]) => void) {
        reports.push(report);
      }
      observe() {
        this.report([{ isIntersecting: true, intersectionRatio: 1 }]);
      }
      disconnect() {}
    },
  );
  const leave = () => {
    for (const report of reports)
      report([{ isIntersecting: false, intersectionRatio: 0 }]);
  };
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const off = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (query: string) =>
    query.includes("reduced-motion") ? motion : off,
  );
  const connection = Object.assign(new EventTarget(), { saveData: false });
  vi.stubGlobal("navigator", { connection });
  const download = vi.fn<() => Promise<Response>>(() =>
    Promise.resolve(new Response("clip")),
  );
  vi.stubGlobal("fetch", download);
  URL.createObjectURL = () => "blob:clip";
  URL.revokeObjectURL = () => {};
  const media = HTMLMediaElement.prototype;
  const playing = new WeakSet<HTMLMediaElement>();
  vi.spyOn(media, "load").mockReturnValue();
  vi.spyOn(media, "paused", "get").mockImplementation(
    function (this: HTMLMediaElement) {
      return !playing.has(this);
    },
  );
  vi.spyOn(media, "play").mockImplementation(function (this: HTMLMediaElement) {
    playing.add(this);
    this.dispatchEvent(new Event("playing"));
    return Promise.resolve();
  });
  vi.spyOn(media, "pause").mockImplementation(
    function (this: HTMLMediaElement) {
      if (playing.delete(this)) this.dispatchEvent(new Event("pause"));
    },
  );
  // oracle-change: A clip waits 200 ms before it downloads, so a quick scroll past it doesn't.
  const settle = (ms = 200) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  const show = (count = 1) => {
    const { container } = render(
      Array.from({ length: count }, (_, i) => (
        <StoreVideo key={i} clip={clip} poster={clip.poster} alt="" tile />
      )),
    );
    const videos = [...container.querySelectorAll("video")];
    // jsdom reports zero area even when the intersection observer says visible.
    videos.forEach((video, index) => {
      vi.spyOn(video, "getBoundingClientRect").mockReturnValue(
        new DOMRect(100, 300 + index * 180, 320, 160),
      );
    });
    const button = container.querySelector("button");
    if (!button) throw new Error("Missing playback button");
    return { videos, button };
  };
  const moving = (videos: HTMLVideoElement[]) =>
    videos.map((video) => !video.paused);
  return { connection, download, leave, motion, moving, settle, show };
}

it("downloads nothing for a clip someone scrolls past", async () => {
  const { download, leave, settle, show } = startPlayer();
  show();
  await settle(150);
  leave();
  await settle(1000);
  expect(download).not.toHaveBeenCalled();
});

it("plays at once when someone presses play before the wait is over", async () => {
  const { download, moving, settle, show } = startPlayer({ reduced: true });
  const { videos, button } = show();
  fireEvent.click(button);
  await settle(16);
  expect(download).toHaveBeenCalledTimes(1);
  expect(moving(videos)).toEqual([true]);
});

it("offers a play button and downloads nothing until it is pressed", async () => {
  const { connection, download, moving, settle, show } = startPlayer({
    reduced: true,
  });
  const { videos, button } = show();
  await settle();
  expect(download).not.toHaveBeenCalled();
  expect(button.hidden).toBe(false);
  // A tile's button otherwise waits for the pointer.
  expect(button.hasAttribute("data-limited")).toBe(true);
  expect(button.getAttribute("aria-label")).toBe("desktopHome.playFilm");
  fireEvent.click(button);
  await settle();
  expect(download).toHaveBeenCalledTimes(1);
  expect(moving(videos)).toEqual([true]);
  expect(button.getAttribute("aria-label")).toBe("desktopHome.pauseFilm");
  // Moving to another network reports a change with the same setting.
  connection.dispatchEvent(new Event("change"));
  expect(moving(videos)).toEqual([true]);
  fireEvent.click(button);
  expect(moving(videos)).toEqual([false]);
});

it("stops a clip when data saving is turned on", async () => {
  const { connection, moving, settle, show } = startPlayer();
  const { videos, button } = show();
  await settle();
  expect(moving(videos)).toEqual([true]);
  connection.saveData = true;
  act(() => {
    connection.dispatchEvent(new Event("change"));
  });
  expect(moving(videos)).toEqual([false]);
  expect(videos[0]?.hasAttribute("src")).toBe(false);
  expect(button.hidden).toBe(false);
});

it("keeps the poster after autoplay is refused until the play button is used", async () => {
  const { moving, settle, show } = startPlayer();
  const refused = new DOMException("Not allowed", "NotAllowedError");
  // oracle-change: Both places in view now try to play, so both are refused.
  vi.spyOn(HTMLMediaElement.prototype, "play")
    .mockRejectedValueOnce(refused)
    .mockRejectedValueOnce(refused);
  const { videos, button } = show(2);
  const pictures = () => document.querySelectorAll('img[src="blob:clip"]');
  await settle();
  expect(moving(videos)).toEqual([false, false]);
  // oracle-change: A refused clip must stay static even on browsers that animate MP4 images.
  expect(pictures()).toHaveLength(0);
  fireEvent.click(document.body);
  fireEvent.keyDown(document.body, { key: "Enter" });
  await settle();
  expect(moving(videos)).toEqual([false, false]);
  button.focus();
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  await settle();
  expect(moving(videos)).toEqual([true, false]);
  // A clip someone pauses stays paused and doesn't move as a picture either.
  fireEvent.click(button);
  expect(pictures()).toHaveLength(0);
  fireEvent.click(document.body);
  expect(moving(videos)).toEqual([false, false]);
});

it("downloads a failed clip once more, for every place that shows it", async () => {
  const { download, moving, settle, show } = startPlayer();
  download.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        setTimeout(() => reject(new TypeError("Failed to fetch")), 50);
      }),
  );
  const { videos } = show(2);
  await settle(300);
  expect(download).toHaveBeenCalledTimes(1);
  expect(moving(videos)).toEqual([false, false]);
  await settle(1000);
  expect(download).toHaveBeenCalledTimes(2);
  // oracle-change: Steve asked for every clip in view to play together, so both
  // places start and nobody has to press play to move playback between them.
  expect(moving(videos)).toEqual([true, true]);
});

it("keeps the still after a second failure", async () => {
  const { download, moving, settle, show } = startPlayer();
  download.mockRejectedValue(new TypeError("Failed to fetch"));
  const { videos, button } = show();
  await settle(60_000);
  expect(download).toHaveBeenCalledTimes(2);
  expect(moving(videos)).toEqual([false]);
  expect(button.hidden).toBe(true);
});

it("keeps the button on show while a clip someone asked for is tried again", async () => {
  const { download, moving, settle, show } = startPlayer({ reduced: true });
  download.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  const { videos, button } = show();
  fireEvent.click(button);
  await settle();
  expect(button.hidden).toBe(false);
  await settle(1000);
  expect(moving(videos)).toEqual([true]);
});

it("opens FigCraft on one picture at a time, with its credits at the bottom", async () => {
  const real =
    await vi.importActual<typeof import("./store-app-clips")>(
      "./store-app-clips",
    );
  const app = apps.find(({ id }) => id === "figcraft");
  if (!app) throw new Error("FigCraft is missing from the Store apps");
  appClip.mockImplementation(real.appClip);
  const { container } = render(
    <MemoryRouter>
      <AppDetail app={app} />
    </MemoryRouter>,
  );
  // oracle-change: FigCraft now includes review clips and a full-size design alongside Pacific Light.
  const poster = container.querySelector('img[src*="figcraft-clip.webp"]');
  expect(poster?.parentElement?.querySelector("video")).toBeTruthy();
  const previews = container.querySelectorAll("figure button[aria-pressed]");
  expect(previews).toHaveLength(4);
  const layout = previews[1]!;
  fireEvent.click(layout);
  expect(layout.getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelectorAll("figure video")).toHaveLength(1);
  fireEvent.click(previews[3]!);
  expect(container.querySelector("figure video")).toBeNull();
  expect(
    container.querySelector('figure a[href*="mountain-weather-figcraft"]'),
  ).toBeTruthy();
  // oracle-change: Pacific Light uses four Highsmith photographs in place of Ridgeline.
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "templateLanding.assets.imageCredits" }),
  );
  const credits = screen.getByRole("dialog");
  expect(credits.textContent).toContain("Carol M. Highsmith Archive");
  for (const item of ["2011630340", "2011634320", "2011630359", "2018703807"]) {
    expect(
      credits.querySelector(`a[href="https://www.loc.gov/item/${item}/"]`),
    ).toBeTruthy();
  }
  // oracle-change: The review link now sits beside the heading of the review sample.
  screen.getByRole("link", { name: "Read the full FigCraft review" });
});

it.each([false, true])(
  "loops guide steps and respects reduced motion (%s)",
  async (reduced) => {
    const { settle } = startPlayer({ reduced });
    render(
      <TaskStep title="Check the keys" caption="Follow both lines" src="/keys">
        Select a line.
      </TaskStep>,
    );
    const video = screen.getByLabelText<HTMLVideoElement>("Check the keys");
    await settle();
    expect(video.controls).toBe(false);
    expect(video.loop && video.playsInline && video.muted).toBe(true);
    expect(video.paused).toBe(reduced);
    if (reduced)
      fireEvent.click(
        screen.getByRole("button", { name: "store.howto.play Check the keys" }),
      );
    fireEvent.click(
      screen.getByRole("button", { name: "store.howto.pause Check the keys" }),
    );
    expect(video.paused).toBe(true);
    video.currentTime = 3;
    const replay = screen.getByRole("button", {
      name: "store.howto.replay Check the keys",
    });
    expect(replay.textContent).toBe("");
    expect(replay.title).toBe("store.howto.replay");
    fireEvent.click(replay);
    expect(video.currentTime).toBe(0);
    expect(video.paused).toBe(false);
  },
);
