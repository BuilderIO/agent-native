// @vitest-environment happy-dom

import { useLabState } from "@agent-native/core/client/labs";
import { RETRYABLE_UPLOAD_INTERRUPTION_REASON } from "@shared/upload-interruption";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RecordingSummary } from "@/hooks/use-library";
import { hasRecordingBackup } from "@/lib/recording-backup";
import { getRecordingUploadRecoveryEnabled } from "@/lib/recording-recovery-policy";
import { isStaleRecordingUpload } from "@/lib/recording-status";

import { RecordingCard } from "./recording-card";

const recordingBackupMock = vi.hoisted(() => ({
  changeListener: undefined as (() => void) | undefined,
}));

vi.mock("@agent-native/core/client/labs", () => ({
  useLabState: vi.fn(() => ({
    isSuccess: true,
    source: "choice",
    enabled: true,
  })),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useFormatters: () => ({
    formatDate: () => "date",
    formatRelativeTime: () => "relative",
  }),
  useT: () => (key: string) => key,
}));

vi.mock("react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/player/agent-view-count", () => ({
  AgentViewCount: () => null,
}));

vi.mock("@/components/sharing/viewed-by-popover", () => ({
  ViewedByPopover: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div {...props}>{children}</div>
  ),
  AvatarFallback: ({
    children,
    ...props
  }: React.HTMLAttributes<HTMLSpanElement>) => (
    <span {...props}>{children}</span>
  ),
  AvatarImage: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img {...props} />
  ),
}));

vi.mock("@/components/ui/checkbox", () => ({
  Checkbox: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input type="checkbox" {...props} />
  ),
}));

vi.mock("@/components/ui/skeleton", () => ({
  Skeleton: (props: React.HTMLAttributes<HTMLDivElement>) => <div {...props} />,
}));

vi.mock("@/lib/capture-install-options", () => ({
  attemptOpenDesktopApp: vi.fn(),
}));

vi.mock("@/lib/recording-status", () => ({
  isStaleRecordingUpload: vi.fn(() => false),
  isAtRiskRecordingUpload: vi.fn(() => false),
}));

vi.mock("@/lib/recording-backup", () => ({
  hasRecordingBackup: vi.fn(() => Promise.resolve(false)),
  subscribeToRecordingBackupChanges: vi.fn(
    (_recordingId: string, listener: () => void) => {
      recordingBackupMock.changeListener = listener;
      return vi.fn();
    },
  ),
}));

vi.mock("@/lib/recording-recovery-policy", () => ({
  getRecordingUploadRecoveryEnabled: vi.fn(async () => true),
}));

vi.mock("@/lib/storage-failures", () => ({
  isStorageSetupFailureReason: () => false,
}));

const recording: RecordingSummary = {
  id: "recording-1",
  title: "Test recording",
  description: "",
  kind: "video",
  thumbnailUrl: null,
  animatedThumbnailUrl: null,
  durationMs: 1_000,
  effectiveDurationMs: 1_000,
  status: "ready",
  visibility: "private",
  hasPassword: false,
  expiresAt: null,
  ownerEmail: "owner@example.com",
  folderId: null,
  spaceIds: [],
  tags: [],
  viewCount: 0,
  agentViewCount: 0,
  createdAt: "2026-08-18T12:00:00.000Z",
  updatedAt: "2026-08-18T12:00:00.000Z",
  archivedAt: null,
  trashedAt: null,
  hasAudio: false,
  hasCamera: false,
  width: 1280,
  height: 720,
};

describe("RecordingCard behavior", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    recordingBackupMock.changeListener = undefined;
    vi.mocked(useLabState).mockReturnValue({
      isSuccess: true,
      source: "choice",
      enabled: true,
    } as ReturnType<typeof useLabState>);
    vi.mocked(isStaleRecordingUpload).mockReturnValue(false);
    vi.mocked(hasRecordingBackup).mockResolvedValue(false);
    vi.mocked(getRecordingUploadRecoveryEnabled).mockResolvedValue(true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it("does not offer retry for a permanent failed upload", async () => {
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: "File storage is not configured.",
          }}
          onRetry={onRetry}
        />,
      );
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("clipsFinalRaw.retry");
    expect(hasRecordingBackup).not.toHaveBeenCalled();
  });

  it("offers retry for a retryable interrupted upload with a local backup", async () => {
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={onRetry}
        />,
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("clipsFinalRaw.retry");
    expect(hasRecordingBackup).toHaveBeenCalledWith(recording.id);
    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledWith(
      recording.id,
    );
  });

  it("does not offer Retry for a new Off recording with a backup", async () => {
    vi.mocked(useLabState).mockReturnValue({
      isSuccess: true,
      source: "choice",
      enabled: false,
    } as ReturnType<typeof useLabState>);
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    vi.mocked(getRecordingUploadRecoveryEnabled).mockResolvedValue(false);

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={vi.fn()}
        />,
      );
      await Promise.resolve();
    });

    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledWith(
      recording.id,
    );
    expect(container.textContent).not.toContain("clipsFinalRaw.retry");
  });

  it("keeps a recording created Off non-retryable when Labs is later On", async () => {
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    vi.mocked(getRecordingUploadRecoveryEnabled).mockResolvedValue(false);

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={vi.fn()}
        />,
      );
    });

    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledWith(
      recording.id,
    );
    expect(container.textContent).not.toContain("clipsFinalRaw.retry");
  });

  it("withholds Retry while the saved policy is loading with Labs On", async () => {
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    let resolvePolicy!: (enabled: boolean) => void;
    vi.mocked(getRecordingUploadRecoveryEnabled).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolvePolicy = resolve;
      }),
    );

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={vi.fn()}
        />,
      );
    });

    expect(container.textContent).not.toContain("clipsFinalRaw.retry");

    await act(async () => resolvePolicy(true));

    expect(container.textContent).toContain("clipsFinalRaw.retry");
  });

  it("rechecks unsnapshotted uploads when inherited Off becomes an explicit choice", async () => {
    vi.mocked(useLabState).mockReturnValue({
      isSuccess: true,
      source: "legacy",
      enabled: false,
      mixed: false,
      isLoading: false,
      isError: false,
      isStateError: false,
      legacyValues: {
        useCustomSCKPipeline: false,
        customSCKPipelineLiveUploadEnabled: false,
        uploadRetryResume: false,
      },
      refetch: vi.fn(),
    } as ReturnType<typeof useLabState>);
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    vi.mocked(getRecordingUploadRecoveryEnabled)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const onRetry = vi.fn();
    const props = {
      recording: {
        ...recording,
        status: "failed" as const,
        failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
      },
      onRetry,
    };

    await act(async () => root.render(<RecordingCard {...props} />));

    expect(container.textContent).not.toContain("clipsFinalRaw.retry");

    vi.mocked(useLabState).mockReturnValue({
      isSuccess: true,
      source: "choice",
      enabled: false,
    } as ReturnType<typeof useLabState>);

    await act(async () => root.render(<RecordingCard {...props} />));

    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("clipsFinalRaw.retry");
  });

  it("offers retry when a local backup finishes after the card mounts", async () => {
    vi.mocked(hasRecordingBackup)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const onRetry = vi.fn();
    let resolvePolicy!: (enabled: boolean) => void;
    vi.mocked(getRecordingUploadRecoveryEnabled).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolvePolicy = resolve;
      }),
    );

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={onRetry}
        />,
      );
      await Promise.resolve();
    });

    expect(getRecordingUploadRecoveryEnabled).not.toHaveBeenCalled();
    expect(container.textContent).toContain(
      "clipsFinalRaw.retryUnavailableHere",
    );
    expect(container.textContent).not.toContain("clipsFinalRaw.retrying");

    await act(async () => {
      recordingBackupMock.changeListener?.();
      await Promise.resolve();
    });

    expect(hasRecordingBackup).toHaveBeenCalledTimes(2);
    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledWith(
      recording.id,
    );
    expect(container.querySelector("button")?.textContent).not.toBe(
      "clipsFinalRaw.retry",
    );

    await act(async () => resolvePolicy(true));

    expect(container.textContent).toContain("clipsFinalRaw.retry");
    expect(container.textContent).not.toContain(
      "clipsFinalRaw.retryUnavailableHere",
    );
  });

  it("waits for the backup lookup before reporting a missing backup without fetching policy", async () => {
    let resolveBackup!: (found: boolean) => void;
    vi.mocked(hasRecordingBackup).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolveBackup = resolve;
      }),
    );

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={vi.fn()}
        />,
      );
    });

    expect(container.textContent).not.toContain("clipsFinalRaw.retry");
    expect(getRecordingUploadRecoveryEnabled).not.toHaveBeenCalled();

    await act(async () => resolveBackup(false));

    expect(container.textContent).toContain(
      "clipsFinalRaw.retryUnavailableHere",
    );
    expect(getRecordingUploadRecoveryEnabled).not.toHaveBeenCalled();
  });

  it("keeps an interrupted recording with a saved backup retryable after Labs is Off", async () => {
    vi.mocked(useLabState).mockReturnValue({
      isSuccess: true,
      source: "choice",
      enabled: false,
    } as ReturnType<typeof useLabState>);
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            status: "failed",
            failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
          }}
          onRetry={onRetry}
        />,
      );
      await Promise.resolve();
    });

    expect(useLabState).toHaveBeenCalledWith("clips.resilient-recording");
    expect(container.textContent).toContain("clipsFinalRaw.retry");
    expect(hasRecordingBackup).toHaveBeenCalledWith(recording.id);
    expect(getRecordingUploadRecoveryEnabled).toHaveBeenCalledWith(
      recording.id,
    );
  });

  it("does not offer retry for a stale processing upload", async () => {
    vi.mocked(isStaleRecordingUpload).mockReturnValue(true);
    vi.mocked(hasRecordingBackup).mockResolvedValue(true);
    const onRetry = vi.fn();

    await act(async () => {
      root.render(
        <RecordingCard
          recording={{ ...recording, status: "processing" }}
          onRetry={onRetry}
        />,
      );
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("clipsFinalRaw.retry");
    expect(hasRecordingBackup).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    "shows a failed policy check when Labs is %s",
    async (enabled) => {
      vi.mocked(useLabState).mockReturnValue({
        isSuccess: true,
        source: "choice",
        enabled,
      } as ReturnType<typeof useLabState>);
      vi.mocked(hasRecordingBackup).mockResolvedValue(true);
      vi.mocked(getRecordingUploadRecoveryEnabled).mockRejectedValueOnce(
        new Error("Stored recording recovery policy is unreadable"),
      );

      await act(async () => {
        root.render(
          <RecordingCard
            recording={{
              ...recording,
              status: "failed",
              failureReason: RETRYABLE_UPLOAD_INTERRUPTION_REASON,
            }}
            onRetry={vi.fn()}
          />,
        );
      });

      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        "clipsFinalRaw.retryCheckFailed",
      );
      expect(container.textContent).not.toContain(
        "clipsFinalRaw.retryUnavailableHere",
      );
      expect(container.querySelector("button")?.textContent).not.toBe(
        "clipsFinalRaw.retry",
      );
    },
  );

  it.each([
    [12_345, "0:12"],
    [3_599_000, "59:59"],
    [3_600_000, "1:00:00"],
    [16_571_000, "4:36:11"],
    [36_610_000, "10:10:10"],
  ])("shows %i ms as %s on the thumbnail", (effectiveDurationMs, expected) => {
    act(() => {
      root.render(
        <RecordingCard recording={{ ...recording, effectiveDurationMs }} />,
      );
    });

    const thumbnail = container.querySelector('[role="article"] > div');
    expect(
      Array.from(thumbnail?.children ?? [], (child) => child.textContent),
    ).toContain(expected);
  });

  it("keeps screenshot cards free of playback duration", () => {
    act(() => {
      root.render(
        <RecordingCard recording={{ ...recording, kind: "image" }} />,
      );
    });

    expect(container.textContent).not.toContain("0:01");
  });

  it("localizes the shared default recording title", () => {
    act(() => {
      root.render(
        <RecordingCard
          recording={{ ...recording, title: "Untitled recording" }}
        />,
      );
    });

    expect(container.querySelector("a")?.getAttribute("aria-label")).toBe(
      "editableTitle.untitled",
    );
  });

  it("keeps selection checkboxes outlined over dark thumbnails", () => {
    const darkThumbnailUrl =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='black'/%3E%3C/svg%3E";

    act(() => {
      root.render(
        <RecordingCard
          recording={{ ...recording, thumbnailUrl: darkThumbnailUrl }}
          selectionMode
          onToggleSelect={vi.fn()}
        />,
      );
    });

    const checkbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    );
    const thumbnail = container.querySelector<HTMLImageElement>("img");

    expect(thumbnail?.getAttribute("src")).toBe(darkThumbnailUrl);
    expect(checkbox?.parentElement?.contains(thumbnail)).toBe(true);
    expect(checkbox?.className).toContain("sm:opacity-100");
    expect(checkbox?.className).not.toContain("sm:opacity-0");
    expect(checkbox?.className).toContain("border-ring");
    expect(checkbox?.className).toContain("ring-1 ring-ring");
    expect(checkbox?.className).toContain("bg-background");
  });

  it("keeps the static thumbnail when the pointer enters a card", () => {
    const thumbnailUrl = "/api/thumbnail/recording-1";

    act(() => {
      root.render(
        <RecordingCard
          recording={{
            ...recording,
            thumbnailUrl,
            animatedThumbnailUrl: "/api/thumbnail/recording-1?animated=1",
          }}
        />,
      );
    });

    const card = container.querySelector<HTMLElement>('[role="article"]');
    const thumbnail = card?.querySelector<HTMLImageElement>("img");
    expect(thumbnail?.getAttribute("src")).toBe(thumbnailUrl);

    act(() => {
      card?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });

    expect(thumbnail?.getAttribute("src")).toBe(thumbnailUrl);
  });

  it.each(["dropdown", "context"])(
    "adds a clip to a space once without moving its folder from the %s menu",
    async (menu) => {
      const add = vi.fn();
      const move = vi.fn();
      const clip = { ...recording, spaceIds: ["current"] };
      const spaces = [
        { id: "current", name: "Existing" },
        { id: "space-2", name: "Marketing" },
      ];
      act(() => {
        root.render(
          <RecordingCard
            recording={clip}
            moveTargets={[{ id: "folder-2", name: "Marketing" }]}
            onMove={move}
            spaceActions={{ spaces, add, isPending: false }}
          />,
        );
      });
      const item = (name: string) =>
        Array.from(
          document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find((node) => node.textContent === name);
      act(() => {
        if (menu === "dropdown") {
          container
            .querySelector('button[aria-label="clipsFinalRaw.recordingMenu"]')
            ?.dispatchEvent(
              new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
            );
        } else {
          container.querySelector('[role="article"]')?.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              clientX: 10,
              clientY: 10,
            }),
          );
        }
      });
      await vi.waitFor(() =>
        expect(item("libraryGrid.addToSpace")).toBeDefined(),
      );
      expect(item("clipsFinalRaw.moveToFolder")).toBeDefined();
      act(() => {
        const trigger = item("libraryGrid.addToSpace");
        trigger?.focus();
        trigger?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
        );
      });
      await vi.waitFor(() => expect(item("Marketing")).toBeDefined());
      expect(item("Existing")?.getAttribute("aria-disabled")).toBe("true");
      act(() => item("Existing")?.click());
      expect(add).not.toHaveBeenCalled();
      act(() => item("Marketing")?.click());
      expect(add).toHaveBeenCalledTimes(1);
      expect(add).toHaveBeenCalledWith([clip], "space-2");
      expect(move).not.toHaveBeenCalled();
      expect(clip.spaceIds).toEqual(["current"]);
    },
  );

  it("defers trash until the dropdown menu has closed", async () => {
    const onTrash = vi.fn();

    act(() => {
      root.render(<RecordingCard recording={recording} onTrash={onTrash} />);
    });

    const menuTrigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="clipsFinalRaw.recordingMenu"]',
    );
    expect(menuTrigger).not.toBeNull();

    await act(async () => {
      menuTrigger?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const deleteItem = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) =>
      item.textContent?.includes("libraryGrid.moveToTrashAction"),
    );
    expect(deleteItem).not.toBeUndefined();

    act(() => deleteItem?.click());
    expect(onTrash).not.toHaveBeenCalled();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onTrash).toHaveBeenCalledTimes(1);
    expect(onTrash).toHaveBeenCalledWith(recording);
  });

  it("names a trashed clip's menu actions Restore and Delete forever", async () => {
    const trashed = { ...recording, trashedAt: "2026-08-19T12:00:00.000Z" };
    const menuLabels = () =>
      Array.from(document.querySelectorAll('[role="menuitem"]')).map(
        (item) => item.textContent,
      );
    const expectTrashLabels = () => {
      expect(menuLabels()).toEqual(
        expect.arrayContaining([
          "trashRoute.restore",
          "trashRoute.deleteForever",
        ]),
      );
      expect(menuLabels()).not.toContain("libraryGrid.archiveAction");
      expect(menuLabels()).not.toContain("libraryGrid.moveToTrashAction");
    };

    act(() => {
      root.render(
        <RecordingCard
          recording={trashed}
          selectionMode
          onArchive={vi.fn()}
          onTrash={vi.fn()}
        />,
      );
    });

    act(() => {
      container
        .querySelector('button[aria-label="clipsFinalRaw.recordingMenu"]')
        ?.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
        );
    });
    await vi.waitFor(expectTrashLabels);

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await vi.waitFor(() => expect(menuLabels()).toEqual([]));

    act(() => {
      container.querySelector('[role="article"]')?.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: true,
          clientX: 10,
          clientY: 10,
        }),
      );
    });
    await vi.waitFor(expectTrashLabels);
  });
});
