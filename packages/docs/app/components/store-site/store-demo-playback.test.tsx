// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { assert, afterEach, beforeEach, expect, it, vi } from "vitest";

import { useDemoSteps } from "./store-demo-kit";
import { StoreVideo } from "./store-video";

// oracle-change: Steve asked for every clip in view to play together, so the
// pickCentered tests are removed: no single demo is chosen any more.
function Demo({ name }: { name: string }) {
  const { frameRef, step, live, paused, toggle } = useDemoSteps([
    100, 100, 100,
  ]);
  return (
    <div ref={frameRef} data-testid={name} data-top={0}>
      <span data-testid={`${name}-state`}>
        {live ? "live" : "idle"}:{step}:{paused ? "paused" : "running"}
      </span>
      <button onClick={toggle}>{name} toggle</button>
    </div>
  );
}

const state = (name: string) => screen.getByTestId(`${name}-state`).textContent;

/** Share of each demo inside the viewport, by test ID. */
const shares: Record<string, number> = {};
const observers = new Set<Observer>();

class Observer {
  private targets = new Set<HTMLElement>();
  constructor(
    private readonly callback: (
      entries: Partial<IntersectionObserverEntry>[],
    ) => void,
  ) {
    observers.add(this);
  }
  observe(target: HTMLElement) {
    this.targets.add(target);
    this.report();
  }
  report() {
    for (const target of this.targets) {
      const share = shares[target.dataset.testid ?? ""] ?? 0;
      this.callback([
        { target, isIntersecting: share > 0, intersectionRatio: share },
      ]);
    }
  }
  disconnect() {
    observers.delete(this);
  }
}

async function settle(ms = 20) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function scrollTo(next: Record<string, number>) {
  Object.assign(shares, next);
  act(() => observers.forEach((observer) => observer.report()));
  await settle();
}

function mockMatchMedia(reduced: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMatchMedia(false);
  vi.stubGlobal("IntersectionObserver", Observer);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  observers.clear();
  for (const key of Object.keys(shares)) delete shares[key];
});

// oracle-change: Steve asked for every clip in view to play together. This
// replaces the one-at-a-time tests: playing only the most centred demo, handing
// playback on by scroll or unmount, and letting a pressed demo take over.
// Off-screen demos must still stop.
it("steps every demo in view at once and stops the ones off screen", async () => {
  Object.assign(shares, { a: 1, b: 0.25, c: 0.2 });
  render(
    <>
      <Demo name="a" />
      <Demo name="b" />
      <Demo name="c" />
    </>,
  );
  await settle(100);
  expect([state("a"), state("b"), state("c")]).toEqual([
    "live:1:running",
    "live:1:running",
    "idle:0:running",
  ]);
  await scrollTo({ a: 0, c: 1 });
  expect([state("a"), state("b"), state("c")]).toEqual([
    "idle:1:running",
    "live:1:running",
    "live:0:running",
  ]);
});

// oracle-change: A paused demo still stays paused, but the others now keep
// running, because every demo in view plays together.
it("keeps a demo the visitor paused paused while the others run", async () => {
  Object.assign(shares, { a: 1, b: 1 });
  render(
    <>
      <Demo name="a" />
      <Demo name="b" />
    </>,
  );
  await settle();
  fireEvent.click(screen.getByText("a toggle"));
  await scrollTo({ a: 0 });
  await scrollTo({ a: 1 });
  expect([state("a"), state("b")]).toEqual(["idle:0:paused", "live:0:running"]);
});

it("rests on the last step with reduced motion until the visitor presses play", async () => {
  mockMatchMedia(true);
  shares.a = 1;
  render(<Demo name="a" />);
  await settle(300);
  expect(state("a")).toBe("idle:2:paused");
  fireEvent.click(screen.getByText("a toggle"));
  await settle();
  expect(state("a")).toBe("live:0:running");
});

/** Stubs what a clip needs to download and play, and returns a way to show one. */
function clipPlayer() {
  vi.stubGlobal("fetch", async () => new Response("clip"));
  URL.createObjectURL = () => "blob:clip";
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  return (id: string, refused = false) => {
    const { container, unmount } = render(
      <StoreVideo
        tile
        clip={{ src: "/" + id + ".mp4", width: 640, height: 400 }}
        poster="/still.webp"
        alt={id}
      />,
    );
    const video = container.querySelector("video");
    const button = container.querySelector("button");
    assert(video && button);
    video.dataset.testid = id;
    let paused = true;
    Object.defineProperty(video, "paused", { get: () => paused });
    video.pause = () => {
      paused = true;
    };
    video.play = vi.fn(async () => {
      if (refused) {
        refused = false;
        throw new DOMException("Not allowed", "NotAllowedError");
      }
      paused = false;
    });
    video.load = vi.fn();
    return { video, button, unmount };
  };
}

// oracle-change: Steve asked for every clip in view to play together. This
// replaces the test that handed playback to one selected Store card video.
it("plays every clip in view and leaves a paused one paused", async () => {
  const create = clipPlayer();
  Object.assign(shares, { a: 1, b: 0.1, c: 0 });
  const a = create("a");
  const b = create("b");
  const c = create("c");
  const paused = () => [a, b, c].map(({ video }) => video.paused);
  // The videos got their test IDs after they were first observed.
  await scrollTo({});
  await settle(250);
  expect(paused()).toEqual([false, false, true]);
  fireEvent.click(a.button);
  await scrollTo({ a: 0, b: 0, c: 1 });
  await settle(250);
  expect(paused()).toEqual([true, true, false]);
  await scrollTo({ a: 1, b: 1 });
  await settle(250);
  expect(paused()).toEqual([true, false, false]);
  fireEvent.click(a.button);
  await settle();
  expect(paused()).toEqual([false, false, false]);
});

it("does not start a refused clip on an unrelated tap or scroll", async () => {
  const create = clipPlayer();
  Object.assign(shares, { a: 1, b: 1 });
  const a = create("a", true);
  const b = create("b");
  await scrollTo({});
  await settle(250);
  fireEvent.click(document.body);
  fireEvent.keyDown(document.body);
  fireEvent.touchEnd(document.body);
  await scrollTo({ a: 0 });
  await scrollTo({ a: 1 });
  expect([a.video.paused, b.video.paused]).toEqual([true, false]);
  fireEvent.click(a.button);
  await settle();
  expect([a.video.paused, b.video.paused]).toEqual([false, false]);
});
