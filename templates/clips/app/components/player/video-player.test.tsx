// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { stepVideoFrame } from "@/lib/video-frame-stepping";

import {
  clampSeek,
  isMediaVersionRefresh,
  VideoPlayer,
  type VideoPlayerHandle,
} from "./video-player";

vi.mock("@agent-native/core/client/analytics", () => ({
  cn: (...classes: Array<string | false | null | undefined>) =>
    classes.filter(Boolean).join(" "),
  captureClientException: vi.fn(),
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  appApiPath: (path: string) => path,
  appBasePath: () => "",
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useAvatarUrl: () => null,
  callAction: vi.fn(),
}));

vi.mock("@/lib/video-frame-stepping", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/video-frame-stepping")>();
  return { ...actual, stepVideoFrame: vi.fn(actual.stepVideoFrame) };
});

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

let canPlayTypeSpy: ReturnType<typeof vi.spyOn>;

beforeAll(() => {
  canPlayTypeSpy = vi
    .spyOn(HTMLMediaElement.prototype, "canPlayType")
    .mockReturnValue("probably");
});

afterAll(() => {
  canPlayTypeSpy.mockRestore();
});

describe("VideoPlayer playback", () => {
  let container: HTMLDivElement;
  let root: Root;
  let handleRef: { current: VideoPlayerHandle | null };
  let onPlay = vi.fn<() => void>();
  let onPause = vi.fn<() => void>();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ playbackPosition: null }),
      }),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    handleRef = { current: null };
    onPlay = vi.fn<() => void>();
    onPause = vi.fn<() => void>();

    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            onPlay={onPlay}
            onPause={onPause}
          />
        </TooltipProvider>,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function getPlayerSurface(): HTMLDivElement {
    const surface = container.firstElementChild;
    if (!(surface instanceof HTMLDivElement)) {
      throw new Error("player surface root <div> did not render");
    }
    return surface;
  }

  function getVideo(): HTMLVideoElement {
    const video = container.querySelector("video");
    if (!video) {
      throw new Error(
        "no <video> element rendered — unsupportedFormat fallback shown instead",
      );
    }
    return video;
  }

  function getPlayerControls(): HTMLDivElement {
    const scrubber = container.querySelector<HTMLElement>(
      "[data-player-scrubber]",
    );
    const controls = scrubber?.parentElement?.parentElement;
    if (!(controls instanceof HTMLDivElement)) {
      throw new Error("player controls did not render");
    }
    return controls;
  }

  it("renders without throwing when a stored video URL is malformed", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="http://["
            durationMs={10_000}
            persistPlaybackPosition={false}
          />
        </TooltipProvider>,
      );
    });

    expect(getVideo().getAttribute("src")).toBe("http://[");
  });

  it("toggles play/pause on the real video element when the surface is clicked", () => {
    const surface = getPlayerSurface();
    const video = getVideo();

    expect(video.paused).toBe(true);
    expect(handleRef.current?.video?.paused).toBe(true);

    act(() => {
      surface.click();
    });

    expect(video.paused).toBe(false);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onPause).not.toHaveBeenCalled();
    expect(handleRef.current?.video?.paused).toBe(false);

    act(() => {
      surface.click();
    });

    expect(video.paused).toBe(true);
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it("keeps a paused clip paused when its playback speed changes", () => {
    const video = getVideo();
    const playSpy = vi.spyOn(video, "play");

    act(() => {
      getPlayerSurface().click();
    });
    expect(video.paused).toBe(false);

    act(() => {
      handleRef.current?.pause();
      handleRef.current?.setSpeed(1.5);
      vi.advanceTimersByTime(20);
    });

    expect(video.playbackRate).toBe(1.5);
    expect(video.paused).toBe(true);
    expect(playSpy).toHaveBeenCalledTimes(1);
  });

  it("runs queued frame steps in order instead of netting them", async () => {
    const video = getVideo();

    // A step back from the first frame can't move, so , , . ends one in.
    await act(async () => {
      handleRef.current?.stepFrame(-1);
      handleRef.current?.stepFrame(-1);
      handleRef.current?.stepFrame(1);
    });

    expect(video.currentTime).toBeCloseTo(1 / 30, 2);
  });

  it("drops queued frame steps once another seek takes over", async () => {
    const video = getVideo();
    vi.mocked(stepVideoFrame).mockImplementationOnce(async () => {
      // The viewer scrubs while the first step is in flight.
      handleRef.current?.seek(2000);
      return false;
    });

    await act(async () => {
      handleRef.current?.stepFrame(1);
      handleRef.current?.stepFrame(1);
    });

    expect(video.currentTime).toBe(2);
  });

  it("only pauses while the key that paused playback is held", async () => {
    const video = getVideo();
    // A known duration keeps the pause from probing for one by seeking.
    Object.defineProperty(video, "duration", { value: 10, configurable: true });
    act(() => {
      getPlayerSurface().click();
    });
    const playingAt = video.currentTime;

    await act(async () => {
      handleRef.current?.stepFrame(1);
      handleRef.current?.stepFrame(1, true);
      handleRef.current?.stepFrame(1, true);
    });
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(playingAt);

    await act(async () => {
      handleRef.current?.stepFrame(1);
    });
    expect(video.currentTime).toBeCloseTo(playingAt + 1 / 30, 2);
  });

  it("keeps playback errors above the player controls", () => {
    const video = getVideo();
    vi.spyOn(video, "load").mockImplementation(() => {});

    for (let i = 0; i < 3; i++) {
      act(() => {
        video.dispatchEvent(new Event("error"));
      });
    }

    const error = container.querySelector<HTMLElement>('[role="status"]');
    expect(error?.textContent).toContain("Video could not be loaded.");
    expect(error?.parentElement?.className).toContain("top-3");

    const controls = getPlayerControls();
    expect(controls.className).toContain("z-20");
  });

  it("retries a second playback error with a fresh cache-bust before failing", () => {
    const video = getVideo();
    const load = vi.spyOn(video, "load").mockImplementation(() => {});

    act(() => {
      video.dispatchEvent(new Event("error"));
    });
    act(() => {
      video.dispatchEvent(new Event("error"));
    });

    expect(load).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("stops picture-in-picture playback when the player unmounts", () => {
    const video = getVideo();
    const exitPictureInPicture = vi.fn().mockResolvedValue(undefined);
    const pipElementDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "pictureInPictureElement",
    );
    const exitPipDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "exitPictureInPicture",
    );

    Object.defineProperty(document, "pictureInPictureElement", {
      configurable: true,
      value: video,
    });
    Object.defineProperty(document, "exitPictureInPicture", {
      configurable: true,
      value: exitPictureInPicture,
    });

    try {
      act(() => {
        getPlayerSurface().click();
      });
      expect(video.paused).toBe(false);

      act(() => {
        root.render(null);
      });

      expect(video.paused).toBe(true);
      expect(exitPictureInPicture).toHaveBeenCalledOnce();
    } finally {
      if (pipElementDescriptor) {
        Object.defineProperty(
          document,
          "pictureInPictureElement",
          pipElementDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, "pictureInPictureElement");
      }
      if (exitPipDescriptor) {
        Object.defineProperty(
          document,
          "exitPictureInPicture",
          exitPipDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, "exitPictureInPicture");
      }
    }
  });

  it("shows buffering while autoplay starts instead of a second play button", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/slack-clip.webm"
            durationMs={10_000}
            autoPlay
            persistPlaybackPosition={false}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    expect(video.autoplay).toBe(true);
    expect(container.textContent).toContain("Buffering");
    expect(
      container.querySelector('button[aria-label="videoPlayer.playClip"]'),
    ).toBeNull();

    act(() => {
      video.dispatchEvent(new Event("playing"));
    });

    expect(container.textContent).not.toContain("Buffering");
    expect(
      container.querySelector('button[aria-label="videoPlayer.playClip"]'),
    ).toBeNull();
  });

  it("restores click-to-play when autoplay is blocked", async () => {
    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockRejectedValue(
        new DOMException("Autoplay blocked", "NotAllowedError"),
      );

    try {
      await act(async () => {
        root.render(
          <TooltipProvider>
            <VideoPlayer
              ref={(instance) => {
                handleRef.current = instance;
              }}
              recordingId="recording-1"
              videoUrl="https://cdn.example.com/slack-clip.webm"
              durationMs={10_000}
              autoPlay
              persistPlaybackPosition={false}
            />
          </TooltipProvider>,
        );
        await Promise.resolve();
      });

      expect(playSpy).toHaveBeenCalled();
      expect(container.textContent).not.toContain("Buffering");
      expect(
        container.querySelector('button[aria-label="videoPlayer.playClip"]'),
      ).not.toBeNull();
    } finally {
      playSpy.mockRestore();
    }
  });

  it("keeps the center play control actionable before media readiness events fire", () => {
    const video = getVideo();
    const centerPlay = container.querySelector<HTMLButtonElement>(
      'button[aria-label="videoPlayer.playClip"]',
    );
    const playIcon = centerPlay?.querySelector("svg");

    expect(video.readyState).toBe(0);
    expect(container.textContent).not.toContain("Preparing clip");
    expect(centerPlay).not.toBeNull();
    expect(playIcon).not.toBeNull();
    expect(playIcon?.getAttribute("class")).not.toContain("ml-[6%]");

    act(() => {
      centerPlay?.click();
    });

    expect(video.paused).toBe(false);
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it("keeps paused progress visible and interactive after the idle timeout", () => {
    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    const controls = getPlayerControls();
    expect(controls.className).toContain("opacity-100");
    expect(controls.className).not.toContain("pointer-events-none");
  });

  it("hides playback comments while the end CTA is visible", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            persistPlaybackPosition={false}
            comments={[
              {
                id: "comment-end",
                content: "This should stay below the CTA.",
                videoTimestampMs: 9_900,
              },
            ]}
            cta={{
              id: "cta-1",
              label: "Visit site",
              url: "https://example.com",
              color: "#000000",
              placement: "end",
            }}
          />
        </TooltipProvider>,
      );
    });

    act(() => {
      handleRef.current?.seek(9_900);
    });

    expect(
      container.querySelector("[data-player-playback-comment]"),
    ).toBeNull();
    expect(
      container.querySelector<HTMLElement>("[data-player-end-cta]")?.style
        .zIndex,
    ).toBe("60");
    expect(container.textContent).toContain("Visit site");
  });

  it("keeps an active marker hover preview above the playback comment", () => {
    const frame = {
      url: "https://cdn.builder.io/api/v1/image/clip",
      name: "Frame",
    };
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            persistPlaybackPosition={false}
            comments={[
              {
                id: "comment-active",
                content: "This is active.",
                attachments: [frame],
                videoTimestampMs: 1_000,
              },
            ]}
          />
        </TooltipProvider>,
      );
    });

    act(() => {
      handleRef.current?.seek(1_000);
    });

    const marker = container.querySelector<HTMLButtonElement>(
      '[aria-label="1 comment"]',
    );
    act(() => {
      marker?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });

    const hoverPreview = container.querySelector("[data-player-comment-hover]");
    const playbackComment = container.querySelector(
      "[data-player-playback-comment]",
    );
    expect(hoverPreview).not.toBeNull();
    expect(playbackComment).not.toBeNull();
    for (const preview of [hoverPreview, playbackComment]) {
      expect(
        preview
          ?.querySelector("[data-review-composer-image] img")
          ?.getAttribute("src"),
      ).toBe(frame.url);
    }
    expect(hoverPreview?.className).toContain("z-50");
    expect(playbackComment?.className).toContain("z-40");
    expect(getPlayerControls().className).toContain("z-20");
  });

  it("keeps throughout CTAs above playback comments", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            persistPlaybackPosition={false}
            comments={[
              {
                id: "comment-throughout",
                content: "This is active.",
                videoTimestampMs: 1_000,
              },
            ]}
            cta={{
              id: "cta-throughout",
              label: "Visit site",
              url: "https://example.com",
              color: "#000000",
              placement: "throughout",
            }}
          />
        </TooltipProvider>,
      );
    });

    act(() => {
      handleRef.current?.seek(1_000);
    });

    const cta = container.querySelector<HTMLAnchorElement>(
      'a[href="https://example.com"]',
    );
    expect(cta?.parentElement?.className).toContain("z-50");
    expect(
      container.querySelector("[data-player-playback-comment]"),
    ).not.toBeNull();
  });

  it("keeps the pause control visible on mobile after the idle timeout", () => {
    const video = getVideo();
    Object.defineProperty(video, "paused", {
      configurable: true,
      value: false,
    });

    act(() => {
      video.dispatchEvent(new Event("play"));
      vi.advanceTimersByTime(2_000);
    });

    const controls = getPlayerControls();
    expect(controls.className).toContain("opacity-100");
    expect(controls.className).toContain("sm:pointer-events-none");
    expect(
      container.querySelector('button[aria-label="Pause"]'),
    ).not.toBeNull();
  });

  it("keeps owner playback on the same-origin media request path", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            role="owner"
            videoUrl="/api/video/recording-1"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    expect(video.hasAttribute("crossorigin")).toBe(false);

    act(() => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="videoPlayer.playClip"]',
        )
        ?.click();
    });

    expect(video.paused).toBe(false);
  });

  it("reloads stable media URLs when the stored media version changes", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1"
            videoFormat="webm"
            mediaVersion="raw"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    expect(getVideo().getAttribute("src")).toContain("media=raw");

    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1"
            videoFormat="webm"
            mediaVersion="repaired"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    expect(getVideo().getAttribute("src")).toContain("media=repaired");
  });

  it("uses an updated timestamp as the media version when the replacement size is unchanged", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1"
            videoFormat="webm"
            mediaVersion="2026-08-13T12:00:00.000Z"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    expect(getVideo().getAttribute("src")).toContain(
      "media=2026-08-13T12%3A00%3A00.000Z",
    );
  });

  it("starts after an intro cut instead of rewinding into the excluded range", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            editsJson={JSON.stringify({
              version: 1,
              trims: [{ startMs: 0, endMs: 3_000, excluded: true }],
              blurs: [],
            })}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    Object.defineProperty(video, "duration", {
      configurable: true,
      value: 10,
    });

    act(() => {
      video.dispatchEvent(new Event("loadeddata"));
    });
    expect(video.currentTime).toBe(3);

    act(() => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="videoPlayer.playClip"]',
        )
        ?.click();
    });

    expect(video.currentTime).toBe(3);
    expect(video.paused).toBe(false);
  });

  it("syncs time on the frame playback crosses a caption boundary", () => {
    const onTimeUpdate = vi.fn();
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            transcriptSegments={[
              { startMs: 0, endMs: 1_000, text: "First line." },
              { startMs: 1_000, endMs: 2_000, text: "Second line." },
            ]}
            onTimeUpdate={onTimeUpdate}
          />
        </TooltipProvider>,
      );
    });
    const video = getVideo();
    act(() => {
      getPlayerSurface().click();
    });
    expect(video.paused).toBe(false);
    onTimeUpdate.mockClear();

    video.currentTime = 0.5;
    act(() => {
      vi.advanceTimersByTime(32);
    });
    expect(onTimeUpdate).not.toHaveBeenCalled();

    video.currentTime = 1.02;
    act(() => {
      vi.advanceTimersByTime(32);
    });
    expect(onTimeUpdate).toHaveBeenCalledWith(1020, 10_000);

    video.currentTime = 2.5;
    act(() => {
      vi.advanceTimersByTime(32);
    });
    const frames = vi.spyOn(window, "requestAnimationFrame");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(frames).not.toHaveBeenCalled();

    video.currentTime = 0.5;
    act(() => {
      video.dispatchEvent(new Event("timeupdate"));
    });
    act(() => {
      vi.advanceTimersByTime(32);
    });
    expect(frames).toHaveBeenCalled();
  });

  it("shows the edited duration without exposing cut ranges", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            editsJson={JSON.stringify({
              version: 1,
              trims: [{ startMs: 2_000, endMs: 4_000, excluded: true }],
              blurs: [],
            })}
          />
        </TooltipProvider>,
      );
    });

    expect(container.querySelector('[title^="Cut:"]')).toBeNull();
    expect(container.textContent).toContain("0:00/0:08");
    expect(container.textContent).not.toContain("0:00/0:10");
    expect(container.textContent).not.toContain("10 sec");
  });

  it("reports native playback time directly on the original timeline", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            editsJson={JSON.stringify({
              version: 1,
              trims: [{ startMs: 2_000, endMs: 4_000, excluded: true }],
              blurs: [],
            })}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    Object.defineProperty(video, "currentTime", {
      configurable: true,
      value: 6,
    });

    expect(handleRef.current?.getCurrentOriginalMs()).toBe(6_000);
  });

  it("reports imperative native seeks to the parent playback clock", () => {
    const onTimeUpdate = vi.fn();

    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://cdn.example.com/clip.webm"
            durationMs={10_000}
            onTimeUpdate={onTimeUpdate}
          />
        </TooltipProvider>,
      );
    });

    act(() => {
      handleRef.current?.seek(4_000);
    });

    expect(onTimeUpdate).toHaveBeenCalledWith(4_000, 10_000);
  });

  it("reads the latest Loom position from the imperative handle", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            ref={(instance) => {
              handleRef.current = instance;
            }}
            recordingId="recording-1"
            videoUrl="https://www.loom.com/share/loom-recording"
            embedProvider="loom"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    act(() => {
      handleRef.current?.seek(4_000);
    });

    expect(handleRef.current?.getCurrentOriginalMs()).toBe(4_000);
  });

  it("stops a hung play attempt and leaves playback retryable", () => {
    const video = getVideo();
    const playSpy = vi
      .spyOn(video, "play")
      .mockReturnValue(new Promise<void>(() => {}));
    const pauseSpy = vi.spyOn(video, "pause");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const centerPlay = container.querySelector<HTMLButtonElement>(
      'button[aria-label="videoPlayer.playClip"]',
    );

    act(() => {
      centerPlay?.click();
    });
    expect(container.textContent).toContain("Starting playback");

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(container.textContent).not.toContain("Starting playback");
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(
      "Playback is taking too long to start. Try again.",
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "[clips] playback issue: play-start-timeout",
      expect.objectContaining({ recordingId: "recording-1" }),
    );

    const retry = container.querySelector<HTMLButtonElement>(
      'button[aria-label="videoPlayer.playClip"]',
    );
    act(() => {
      retry?.click();
    });

    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Starting playback");
  });

  it("shows buffering instead of starting playback after playback has begun", async () => {
    const video = getVideo();
    const centerPlay = container.querySelector<HTMLButtonElement>(
      'button[aria-label="videoPlayer.playClip"]',
    );

    await act(async () => {
      centerPlay?.click();
      await Promise.resolve();
    });

    const playSpy = vi
      .spyOn(video, "play")
      .mockReturnValue(new Promise<void>(() => {}));

    act(() => {
      void handleRef.current?.play();
    });

    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Buffering");
    expect(container.textContent).not.toContain("Starting playback");

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    const controls = getPlayerControls();
    expect(controls.className).toContain("opacity-100");
    expect(controls.className).not.toContain("pointer-events-none");
  });

  it("ignores stalled events when future frames are already buffered", () => {
    const video = getVideo();
    Object.defineProperty(video, "paused", {
      value: false,
      configurable: true,
    });
    Object.defineProperty(video, "readyState", {
      value: 4,
      configurable: true,
    });

    act(() => {
      video.dispatchEvent(new Event("playing"));
      video.dispatchEvent(new Event("stalled"));
    });

    expect(container.textContent).not.toContain("Buffering");

    Object.defineProperty(video, "readyState", {
      value: 2,
      configurable: true,
    });

    act(() => {
      video.dispatchEvent(new Event("stalled"));
    });

    expect(container.textContent).toContain("Buffering");
  });

  it.each(["AbortError", "NotAllowedError"])(
    "keeps %s play rejections as retryable non-errors",
    async (name) => {
      const video = getVideo();
      vi.spyOn(video, "play").mockRejectedValue(
        new DOMException("Expected playback rejection", name),
      );
      const centerPlay = container.querySelector<HTMLButtonElement>(
        'button[aria-label="videoPlayer.playClip"]',
      );

      await act(async () => {
        centerPlay?.click();
        await Promise.resolve();
      });
      act(() => {
        vi.advanceTimersByTime(15_000);
      });

      expect(container.textContent).not.toContain("Starting playback");
      expect(container.textContent).not.toContain("Could not start playback");
      expect(container.textContent).not.toContain(
        "Playback is taking too long to start",
      );
      expect(
        container.querySelector('button[aria-label="videoPlayer.playClip"]'),
      ).not.toBeNull();
    },
  );

  it("rewinds an ended autoplay player when replay is requested", () => {
    const video = getVideo();
    Object.defineProperty(video, "ended", {
      configurable: true,
      value: true,
    });
    video.currentTime = 10;

    act(() => {
      void handleRef.current?.play();
    });

    expect(video.currentTime).toBe(0);
    expect(video.paused).toBe(false);
  });

  it("replays from the start when the surface is clicked after the clip ended", () => {
    const surface = getPlayerSurface();
    const video = getVideo();

    act(() => {
      surface.click();
    });
    expect(video.paused).toBe(false);

    video.currentTime = 10;
    Object.defineProperty(video, "ended", { configurable: true, value: true });
    act(() => {
      video.dispatchEvent(new Event("ended"));
    });

    act(() => {
      surface.click();
    });

    expect(video.currentTime).toBe(0);
    expect(video.paused).toBe(false);
  });

  it("toggles playback on touch taps and suppresses the synthetic follow-up click", () => {
    const surface = getPlayerSurface();
    const video = getVideo();

    act(() => {
      surface.click();
    });
    expect(video.paused).toBe(false);

    act(() => {
      surface.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          clientX: 40,
          clientY: 40,
        }),
      );
      surface.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          clientX: 40,
          clientY: 40,
        }),
      );
    });

    expect(video.paused).toBe(true);
    expect(onPause).toHaveBeenCalledTimes(1);

    act(() => {
      surface.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(video.paused).toBe(true);
    expect(onPlay).toHaveBeenCalledOnce();

    act(() => {
      surface.click();
    });

    expect(video.paused).toBe(false);
    expect(onPlay).toHaveBeenCalledTimes(2);
  });

  it("uses WebKit video fullscreen when the player container cannot enter fullscreen", () => {
    const surface = getPlayerSurface();
    const video = getVideo();
    const enterFullscreen = vi.fn();

    Object.defineProperty(surface, "requestFullscreen", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(video, "webkitEnterFullscreen", {
      configurable: true,
      value: enterFullscreen,
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Fullscreen (F)"]')
        ?.click();
    });

    expect(enterFullscreen).toHaveBeenCalledTimes(1);
  });

  it("prefers WebKit video fullscreen when the document API is unavailable", () => {
    const surface = getPlayerSurface();
    const video = getVideo();
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    const enterFullscreen = vi.fn();

    Object.defineProperty(surface, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });
    Object.defineProperty(video, "webkitEnterFullscreen", {
      configurable: true,
      value: enterFullscreen,
    });
    const fullscreenEnabledDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "fullscreenEnabled",
    );
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: false,
    });

    try {
      act(() => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Fullscreen (F)"]',
          )
          ?.click();
      });

      expect(requestFullscreen).not.toHaveBeenCalled();
      expect(enterFullscreen).toHaveBeenCalledTimes(1);
    } finally {
      if (fullscreenEnabledDescriptor) {
        Object.defineProperty(
          document,
          "fullscreenEnabled",
          fullscreenEnabledDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, "fullscreenEnabled");
      }
    }
  });

  it("retries video fullscreen when a mobile container request is a no-op", async () => {
    const surface = getPlayerSurface();
    const video = getVideo();
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    const enterFullscreen = vi.fn();

    Object.defineProperty(surface, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });
    Object.defineProperty(video, "webkitEnterFullscreen", {
      configurable: true,
      value: enterFullscreen,
    });
    const fullscreenEnabledDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "fullscreenEnabled",
    );
    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });

    try {
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Fullscreen (F)"]',
          )
          ?.click();
        await Promise.resolve();
      });

      expect(requestFullscreen).toHaveBeenCalledTimes(1);
      expect(enterFullscreen).toHaveBeenCalledTimes(1);
    } finally {
      if (fullscreenEnabledDescriptor) {
        Object.defineProperty(
          document,
          "fullscreenEnabled",
          fullscreenEnabledDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, "fullscreenEnabled");
      }
    }
  });

  it("uses a fixed viewport when fullscreen APIs are unavailable", () => {
    const surface = getPlayerSurface();
    const video = getVideo();

    Object.defineProperty(surface, "requestFullscreen", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(video, "webkitEnterFullscreen", {
      configurable: true,
      value: undefined,
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Fullscreen (F)"]')
        ?.click();
    });

    expect(surface.className).toContain("fixed");
    expect(surface.className).toContain("h-dvh");
  });

  it("defers mediaUpdatedAt source swaps while playback is active with readyState >= 2 and applies them on pause", () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1?media=v1"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 3,
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="videoPlayer.playClip"]',
        )
        ?.click();
    });
    expect(video.paused).toBe(false);
    expect(video.getAttribute("src")).toContain("media=v1");

    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1?media=v2"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    expect(video.paused).toBe(false);
    expect(video.getAttribute("src")).toContain("media=v1");

    act(() => {
      video.pause();
    });

    expect(video.getAttribute("src")).toContain("media=v2");
  });

  it("keeps <video src> intact during active MP4 playback with MediaSource enabled when mediaUpdatedAt bumps", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/video/")) {
        return Promise.resolve({
          ok: true,
          status: 206,
          // Non-fragmented MP4 header (ftyp + mdat, no mvex)
          arrayBuffer: async () => new Uint8Array(64).buffer,
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ playbackPosition: null }),
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "MediaSource",
      class {
        static isTypeSupported() {
          return true;
        }
      },
    );

    try {
      await act(async () => {
        root.render(
          <TooltipProvider>
            <VideoPlayer
              recordingId="recording-1"
              videoUrl="/api/video/recording-1"
              mediaVersion="v1"
              videoFormat="mp4"
              durationMs={120_000}
            />
          </TooltipProvider>,
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const video = getVideo();
      expect(video.getAttribute("src")).toContain("media=v1");
      Object.defineProperty(video, "readyState", {
        configurable: true,
        value: 3,
      });

      act(() => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="videoPlayer.playClip"]',
          )
          ?.click();
      });
      expect(video.paused).toBe(false);

      const sniffCallsBeforeRefresh = fetchMock.mock.calls.filter(([u]) =>
        String(u).includes("/api/video/"),
      ).length;

      await act(async () => {
        root.render(
          <TooltipProvider>
            <VideoPlayer
              recordingId="recording-1"
              videoUrl="/api/video/recording-1"
              mediaVersion="v2"
              videoFormat="mp4"
              durationMs={120_000}
            />
          </TooltipProvider>,
        );
        await Promise.resolve();
      });

      // Must NOT clear src to undefined (mse.mode = "pending") or re-sniff v2
      // while playback is active.
      expect(video.paused).toBe(false);
      expect(video.getAttribute("src")).toContain("media=v1");
      const sniffCallsAfterRefresh = fetchMock.mock.calls.filter(([u]) =>
        String(u).includes("/api/video/"),
      ).length;
      expect(sniffCallsAfterRefresh).toBe(sniffCallsBeforeRefresh);

      await act(async () => {
        video.pause();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(video.getAttribute("src")).toContain("media=v2");
    } finally {
      vi.unstubAllGlobals();
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    }
  });

  it("resumes playback automatically after one click when a background media refresh aborts play()", async () => {
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1?media=v1"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });

    const video = getVideo();
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 3,
    });

    // Background media revision arrives while paused, triggering a reload.
    act(() => {
      root.render(
        <TooltipProvider>
          <VideoPlayer
            recordingId="recording-1"
            videoUrl="/api/video/recording-1?media=v2"
            durationMs={10_000}
          />
        </TooltipProvider>,
      );
    });
    expect(video.getAttribute("src")).toContain("media=v2");

    // First play() call during the reload rejects with AbortError; second call
    // on canplay succeeds without requiring a second click.
    const origPlay = video.play.bind(video);
    const playSpy = vi
      .spyOn(video, "play")
      .mockImplementationOnce(() =>
        Promise.reject(
          new DOMException(
            "The play() request was interrupted by a new load request.",
            "AbortError",
          ),
        ),
      )
      .mockImplementation(() => origPlay());

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          'button[aria-label="videoPlayer.playClip"]',
        )
        ?.click();
      await Promise.resolve();
    });

    act(() => {
      video.dispatchEvent(new Event("canplay"));
    });

    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(video.paused).toBe(false);
  });

  it("keeps the center play button in its own centered anchor with the speed pill positioned below it", () => {
    const playButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="videoPlayer.playClip"]',
    );
    expect(playButton).not.toBeNull();
    if (!playButton) return;
    const anchor = playButton.parentElement;
    expect(anchor?.className).toContain("relative");
    const speedPill = anchor?.querySelector<HTMLDivElement>(
      "div[data-player-ui]",
    );
    expect(speedPill).not.toBeNull();
    if (!speedPill) return;
    expect(speedPill.className).toContain("absolute");
    expect(speedPill.className).toContain("top-full");
  });
});

describe("clampSeek", () => {
  const videoWith = (duration: number): HTMLVideoElement =>
    ({ duration, seekable: { length: 0 } }) as unknown as HTMLVideoElement;

  it("returns integer millisecond inputs unchanged", () => {
    const v = videoWith(600);
    for (let ms = 0; ms <= 600_000; ms++) {
      if (clampSeek(ms, v, 600_000) !== ms) {
        throw new Error(`clampSeek(${ms}) === ${clampSeek(ms, v, 600_000)}`);
      }
    }
    expect(clampSeek(1001, v, 600_000)).toBe(1001);
  });

  it("clamps past the end to the resolved duration", () => {
    const v = videoWith(600);
    expect(clampSeek(700_000, v, 600_000)).toBe(600_000);
  });

  it("falls back to video duration, then seekable, when duration is unresolved", () => {
    expect(clampSeek(700_000, videoWith(600), 0)).toBe(600_000);

    const seekableOnly = {
      duration: Number.POSITIVE_INFINITY,
      seekable: { length: 1, end: () => 30 },
    } as unknown as HTMLVideoElement;
    expect(clampSeek(90_000, seekableOnly, 0)).toBe(30_000);
  });

  it("floors a fractional bound rather than exceeding it", () => {
    expect(clampSeek(90_000, videoWith(30.0005), 0)).toBe(30_000);
  });

  it("never returns a negative time", () => {
    expect(clampSeek(-5, videoWith(600), 600_000)).toBe(0);
  });
});

describe("isMediaVersionRefresh", () => {
  const base = "/api/video/rec-1";

  it("detects a media version bump on the same recording", () => {
    expect(isMediaVersionRefresh(`${base}?media=a`, `${base}?media=b`)).toBe(
      true,
    );
  });

  it("ignores identical media versions", () => {
    expect(isMediaVersionRefresh(`${base}?media=a`, `${base}?media=a`)).toBe(
      false,
    );
  });

  it("ignores cache-bust recovery params", () => {
    expect(
      isMediaVersionRefresh(`${base}?media=a&cb=1`, `${base}?media=a`),
    ).toBe(false);
  });

  it("treats a different recording as a new source, not a refresh", () => {
    expect(
      isMediaVersionRefresh(`${base}?media=a`, "/api/video/rec-2?media=b"),
    ).toBe(false);
  });

  it("treats a missing source as not a refresh", () => {
    expect(isMediaVersionRefresh(undefined, `${base}?media=b`)).toBe(false);
  });
});
