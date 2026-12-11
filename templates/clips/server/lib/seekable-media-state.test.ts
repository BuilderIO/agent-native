import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAppStateGet = vi.hoisted(() => vi.fn());
const mockAppStateDelete = vi.hoisted(() => vi.fn());
const mockAppStatePut = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/application-state", () => ({
  appStateGet: (...args: unknown[]) => mockAppStateGet(...args),
  appStateDelete: (...args: unknown[]) => mockAppStateDelete(...args),
  appStatePut: (...args: unknown[]) => mockAppStatePut(...args),
  appStateSessionIdForUser: (email: string, orgId?: string | null) =>
    `scope:${orgId ?? "personal"}:${email}`,
}));

import {
  clearSeekableRepairPending,
  isSeekableRepairPending,
  markSeekableRepairPending,
} from "./seekable-media-state";

describe("seekable media repair state", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAppStatePut.mockResolvedValue(undefined);
    mockAppStateDelete.mockResolvedValue(true);
  });

  it("reads the owner-scoped marker for ready recordings", async () => {
    mockAppStateGet.mockResolvedValue({
      recordingId: "rec-1",
      status: "pending",
      videoUrl: "https://cdn.example.com/rec-1.webm",
      startedAt: new Date(Date.now() - 1_000).toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "ready",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      }),
    ).resolves.toBe(true);
    expect(mockAppStateGet).toHaveBeenCalledWith(
      "scope:org-a:owner@example.com",
      "recording-seekable-repair-rec-1",
    );
  });

  it("stops polling for terminal, expired, and mismatched markers", async () => {
    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "processing",
      }),
    ).resolves.toBe(false);
    expect(mockAppStateGet).not.toHaveBeenCalled();

    mockAppStateGet.mockResolvedValue({
      recordingId: "another-recording",
      status: "pending",
      videoUrl: "https://cdn.example.com/other.webm",
      startedAt: "2026-08-13T00:00:00.000Z",
      expiresAt: "2026-08-13T00:01:00.000Z",
    });
    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "ready",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      }),
    ).resolves.toBe(false);

    mockAppStateGet.mockResolvedValue({
      recordingId: "rec-1",
      status: "pending",
      videoUrl: "https://cdn.example.com/rec-1.webm",
      startedAt: new Date(Date.now() - 120_000).toISOString(),
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "ready",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      }),
    ).resolves.toBe(false);
  });

  it("writes and clears a marker around a background repair", async () => {
    await markSeekableRepairPending({
      ownerEmail: "owner@example.com",
      orgId: "org-a",
      recordingId: "rec-1",
      videoUrl: "https://cdn.example.com/rec-1.webm",
    });
    expect(mockAppStatePut).toHaveBeenCalledWith(
      "scope:org-a:owner@example.com",
      "recording-seekable-repair-rec-1",
      expect.objectContaining({
        recordingId: "rec-1",
        status: "pending",
        videoUrl: "https://cdn.example.com/rec-1.webm",
      }),
      { requestSource: "agent" },
    );

    await clearSeekableRepairPending({
      ownerEmail: "owner@example.com",
      orgId: "org-a",
      recordingId: "rec-1",
    });
    expect(mockAppStateDelete).toHaveBeenCalledWith(
      "scope:org-a:owner@example.com",
      "recording-seekable-repair-rec-1",
      { requestSource: "agent" },
    );
  });

  it("keeps org B's marker out of org A's reads, writes, and clears", async () => {
    const store = new Map<string, Record<string, unknown>>();
    const at = (session: string, key: string) => `${session}|${key}`;
    mockAppStateGet.mockImplementation(
      async (session: string, key: string) =>
        store.get(at(session, key)) ?? null,
    );
    mockAppStatePut.mockImplementation(
      async (session: string, key: string, value: Record<string, unknown>) => {
        store.set(at(session, key), value);
      },
    );
    mockAppStateDelete.mockImplementation(
      async (session: string, key: string) => store.delete(at(session, key)),
    );
    const videoUrl = "https://cdn.example.com/rec-1.webm";
    const probe = (orgId: string) =>
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId,
        recordingId: "rec-1",
        recordingStatus: "ready",
        videoUrl,
      });

    await markSeekableRepairPending({
      ownerEmail: "owner@example.com",
      orgId: "org-b",
      recordingId: "rec-1",
      videoUrl,
    });

    await expect(probe("org-b")).resolves.toBe(true);
    await expect(probe("org-a")).resolves.toBe(false);

    await clearSeekableRepairPending({
      ownerEmail: "owner@example.com",
      orgId: "org-a",
      recordingId: "rec-1",
    });
    await expect(probe("org-b")).resolves.toBe(true);

    await clearSeekableRepairPending({
      ownerEmail: "owner@example.com",
      orgId: "org-b",
      recordingId: "rec-1",
    });
    await expect(probe("org-b")).resolves.toBe(false);
  });

  it("surfaces an unreadable state store instead of treating it as absent", async () => {
    const error = new Error("state read failed");
    mockAppStateGet.mockRejectedValue(error);

    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "ready",
      }),
    ).rejects.toBe(error);
  });

  it("surfaces a malformed marker instead of treating it as absent", async () => {
    mockAppStateGet.mockResolvedValue({ recordingId: "rec-1" });

    await expect(
      isSeekableRepairPending({
        ownerEmail: "owner@example.com",
        orgId: "org-a",
        recordingId: "rec-1",
        recordingStatus: "ready",
      }),
    ).rejects.toThrow("Malformed seekable repair marker");
  });
});
