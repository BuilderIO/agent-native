// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  playerQuery: {
    data: undefined as unknown,
    isLoading: true,
    refetch: (() => Promise.resolve()) as (
      options?: unknown,
    ) => Promise<unknown>,
  },
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => mocks.playerQuery,
  useActionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupPopover", () => ({
  FileStorageSetupPopover: () => null,
}));
vi.mock("@agent-native/toolkit/app/save-conflict", () => ({
  useSaveConflictPrompt: () => ({ resolveOverlap: vi.fn(), prompt: null }),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-video-storage-status", () => ({
  useVideoStorageStatus: () => ({
    data: { configured: true },
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/lib/waveform-peaks", () => ({
  computePeaks: vi.fn(async () => null),
}));
vi.mock("@/lib/video-filmstrip", () => ({
  extractFilmstripThumbnails: vi.fn(async () => ({
    status: "ok",
    frames: [],
  })),
}));
vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  PopoverContent: () => null,
}));
vi.mock("@/components/ui/tabs", () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TabsList: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TabsTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./editor-toolbar", () => ({
  EditorToolbar: ({ playheadMs }: { playheadMs: number }) => (
    <output data-testid="playhead">{Math.round(playheadMs)}</output>
  ),
}));
vi.mock("./chapters-editor", () => ({ ChaptersEditor: () => null }));
vi.mock("./redaction-lane", () => ({ RedactionLane: () => null }));
vi.mock("./redaction-overlay", () => ({ RedactionOverlay: () => null }));
vi.mock("./stitch-manager", () => ({ StitchManager: () => null }));
vi.mock("./thumbnail-picker", () => ({ ThumbnailPicker: () => null }));
vi.mock("./timeline", () => ({ Timeline: () => null }));
vi.mock("./timeline-track", () => ({ TimelineTrack: () => null }));
vi.mock("./transcript-editor", () => ({ TranscriptEditor: () => null }));
vi.mock("./waveform", () => ({ Waveform: () => null }));

import { EditorLayout } from "./editor-layout";

const playerData = {
  recording: {
    id: "recording-example",
    title: "Example",
    durationMs: 10_000,
    videoUrl: "https://cdn.example.com/recording-example.mp4",
    videoFormat: "mp4",
    editsJson: null,
  },
  transcript: null,
  chapters: [],
};

describe("EditorLayout playback once the video mounts", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("follows the video's time and applies the speed after loading ends", async () => {
    let finishRefresh = () => {};
    const refreshed = new Promise<void>((resolve) => {
      finishRefresh = resolve;
    });
    mocks.playerQuery = {
      data: undefined,
      isLoading: true,
      refetch: () => refreshed,
    };
    const render = () =>
      act(() => {
        root.render(
          <EditorLayout recordingId="recording-example" onBack={() => {}} />,
        );
      });

    render();
    expect(container.querySelector("video")).toBeNull();

    mocks.playerQuery = {
      ...mocks.playerQuery,
      data: playerData,
      isLoading: false,
    };
    render();
    expect(container.querySelector("video")).toBeNull();

    finishRefresh();
    const video = await vi.waitFor(async () => {
      await act(async () => {});
      const mounted = container.querySelector("video");
      if (!mounted) throw new Error("the editor has not mounted its video");
      return mounted;
    });

    Object.defineProperty(video, "currentTime", {
      configurable: true,
      writable: true,
      value: 2.5,
    });
    act(() => {
      video.dispatchEvent(new Event("timeupdate"));
    });

    expect(
      container.querySelector('[data-testid="playhead"]')?.textContent,
    ).toBe("2500");
    expect(video.playbackRate).toBe(1.2);
  });
});
