// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  assert,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { useDemoSteps } from "./store-demo-kit";
import { pickCentered, visibleShare, type Box } from "./store-demo-playback";
import { StoreVideo } from "./store-video";

const box = (top: number, height = 400): Box => ({
  left: 0,
  right: 800,
  top,
  bottom: top + height,
});

describe("pickCentered", () => {
  it("prefers the demo nearest the viewport centre", () => {
    expect(pickCentered([box(-100), box(300), box(900)], 1000, 1000)).toBe(1);
  });

  it("ignores demos that are mostly off screen", () => {
    expect(visibleShare(box(900), 1000, 1000)).toBe(0.25);
    expect(visibleShare(box(901), 1000, 1000)).toBeLessThan(0.25);
    expect(pickCentered([box(901), box(1500)], 1000, 1000)).toBe(-1);
  });

  it("picks the first of two equally centred demos", () => {
    expect(pickCentered([box(300), box(300)], 1000, 1000)).toBe(0);
  });
});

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

const tops: Record<string, number> = {};
const state = (name: string) => screen.getByTestId(`${name}-state`).textContent;

function layout(next: Record<string, number>) {
  Object.assign(tops, next);
}

async function settle(ms = 20) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function scrollTo(next: Record<string, number>) {
  layout(next);
  await act(async () => {
    fireEvent.scroll(window);
    await vi.advanceTimersByTimeAsync(20);
  });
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
  Object.defineProperty(window, "innerWidth", {
    value: 1000,
    configurable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: 1000,
    configurable: true,
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const top = tops[this.dataset.testid ?? ""] ?? 5000;
      return {
        ...box(top),
        x: 0,
        y: top,
        width: 800,
        height: 400,
        toJSON() {},
      };
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const key of Object.keys(tops)) delete tops[key];
});

describe("one playing demo per page", () => {
  it("plays only the most centred of several visible demos", async () => {
    layout({ a: 100, b: 320, c: 700 });
    render(
      <>
        <Demo name="a" />
        <Demo name="b" />
        <Demo name="c" />
      </>,
    );
    await settle();
    expect([state("a"), state("b"), state("c")]).toEqual([
      "idle:0:running",
      "live:0:running",
      "idle:0:running",
    ]);
    await settle(100);
    expect([state("a"), state("b"), state("c")]).toEqual([
      "idle:0:running",
      "live:1:running",
      "idle:0:running",
    ]);
  });

  it("hands playback to the next demo on scroll and keeps the first one's place", async () => {
    layout({ a: 320, b: 800 });
    render(
      <>
        <Demo name="a" />
        <Demo name="b" />
      </>,
    );
    await settle();
    await settle(100);
    expect(state("a")).toBe("live:1:running");
    await scrollTo({ a: -160, b: 320 });
    expect(state("a")).toBe("idle:1:running");
    expect(state("b")).toBe("live:0:running");
    await settle(100);
    expect(state("a")).toBe("idle:1:running");
    expect(state("b")).toBe("live:1:running");
  });

  it("pauses a demo that scrolls off screen and nothing else takes over", async () => {
    layout({ a: 320 });
    render(<Demo name="a" />);
    await settle();
    expect(state("a")).toBe("live:0:running");
    await scrollTo({ a: -2000 });
    expect(state("a")).toBe("idle:0:running");
    await scrollTo({ a: 320 });
    expect(state("a")).toBe("live:0:running");
  });

  it("keeps a demo the visitor paused paused, and does not start another", async () => {
    layout({ a: 320, b: 800 });
    render(
      <>
        <Demo name="a" />
        <Demo name="b" />
      </>,
    );
    await settle();
    fireEvent.click(screen.getByText("a toggle"));
    await settle(300);
    expect(state("a")).toBe("idle:0:paused");
    expect(state("b")).toBe("idle:0:running");
    fireEvent.click(screen.getByText("a toggle"));
    await settle();
    expect(state("a")).toBe("live:0:running");
  });

  it("plays a demo the visitor starts even if it is not the most centred, until the next scroll", async () => {
    layout({ a: 320, b: 800 });
    render(
      <>
        <Demo name="a" />
        <Demo name="b" />
      </>,
    );
    await settle();
    fireEvent.click(screen.getByText("b toggle"));
    fireEvent.click(screen.getByText("b toggle"));
    await settle();
    expect(state("a")).toBe("idle:0:running");
    expect(state("b")).toBe("live:0:running");
    await scrollTo({ a: 330, b: 800 });
    expect(state("a")).toBe("live:0:running");
    expect(state("b")).toBe("idle:0:running");
  });

  it("starts the next demo when the playing one unmounts", async () => {
    layout({ a: 320, b: 700 });
    const { rerender } = render(
      <>
        <Demo name="a" />
        <Demo name="b" />
      </>,
    );
    await settle();
    expect(state("b")).toBe("idle:0:running");
    rerender(<Demo name="b" />);
    await settle();
    expect(state("b")).toBe("live:0:running");
  });

  it("rests on the last step with reduced motion until the visitor presses play", async () => {
    mockMatchMedia(true);
    layout({ a: 320 });
    render(<Demo name="a" />);
    await settle(300);
    expect(state("a")).toBe("idle:2:paused");
    fireEvent.click(screen.getByText("a toggle"));
    await settle();
    expect(state("a")).toBe("live:0:running");
  });
});

it("hands Store card playback to the selected video, respects pause and releases it on unmount", async () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        private readonly callback: (
          entries: Partial<IntersectionObserverEntry>[],
        ) => void,
      ) {}
      observe(target: Element) {
        this.callback([{ target, isIntersecting: true, intersectionRatio: 1 }]);
      }
      disconnect() {}
    },
  );
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    blob: async () => new Blob(),
  }));
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL() {
        return "blob:clip";
      }
      static override revokeObjectURL() {}
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const create = (id: string) => {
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
    video.play = async () => {
      paused = false;
    };
    video.load = vi.fn();
    return { video, button, unmount };
  };
  layout({ a: 310, b: 680 });
  const a = create("a");
  const b = create("b");
  try {
    await settle(250);
    expect([a.video.paused, b.video.paused]).toEqual([false, true]);
    fireEvent.click(b.button);
    await settle();
    expect([a.video.paused, b.video.paused]).toEqual([true, false]);
    fireEvent.click(b.button);
    await scrollTo({ a: 620, b: 300 });
    expect([a.video.paused, b.video.paused]).toEqual([true, true]);
    b.unmount();
    await settle();
    expect(a.video.paused).toBe(false);
  } finally {
    a.unmount();
    b.unmount();
    vi.unstubAllGlobals();
  }
});
