import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveAccess = vi.hoisted(() => vi.fn());

const { MockForbiddenError } = vi.hoisted(() => {
  class MockForbiddenError extends Error {}
  return { MockForbiddenError };
});

vi.mock("@agent-native/core", () => ({
  defineAction: (options: unknown) => options,
  embedApp: (options: unknown) => ({ embedApp: options }),
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: (input: { to: string }) => `deep-link:${input.to}`,
}));

vi.mock("@agent-native/core/sharing", () => ({
  ForbiddenError: MockForbiddenError,
  resolveAccess: (...args: unknown[]) => mockResolveAccess(...args),
}));

import action from "./show-recording";

const showRecording = action as unknown as {
  mcpApp: { compactCatalog: boolean; resource: unknown };
  run: (args: {
    recordingId: string;
    startMs?: number;
  }) => Promise<{ recordingId: string; title: string | null; path: string }>;
  link: (input: { args: { recordingId: string; startMs?: number } }) => {
    url: string;
    label: string;
  };
};

beforeEach(() => {
  mockResolveAccess.mockReset();
});

describe("show-recording", () => {
  it("opens the bare player piece for the clip", async () => {
    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: { title: "Weekly demo", trashedAt: null, expiresAt: null },
    });

    await expect(
      showRecording.run({ recordingId: "rec 1", startMs: 12_500 }),
    ).resolves.toEqual({
      recordingId: "rec 1",
      title: "Weekly demo",
      path: "/player/rec%201?t=12.5",
    });
    expect(showRecording.mcpApp.resource).toBeDefined();
  });

  it("links the Open button to the clip's page in Clips", () => {
    expect(
      showRecording.link({ args: { recordingId: "rec-1", startMs: 3000 } }),
    ).toMatchObject({
      url: "deep-link:/r/rec-1?t=3",
      label: "Open clip in Clips",
    });
    expect(showRecording.link({ args: { recordingId: "rec-1" } }).url).toBe(
      "deep-link:/r/rec-1",
    );
  });

  it("refuses a clip the caller cannot open", async () => {
    mockResolveAccess.mockResolvedValue(null);
    await expect(showRecording.run({ recordingId: "rec-1" })).rejects.toThrow(
      "No access to recording rec-1",
    );

    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        title: "Trashed",
        trashedAt: "2026-11-01T00:00:00.000Z",
        expiresAt: null,
      },
    });
    await expect(showRecording.run({ recordingId: "rec-1" })).rejects.toThrow(
      "No access to recording rec-1",
    );

    mockResolveAccess.mockResolvedValue({
      role: "viewer",
      resource: {
        title: "Expired",
        trashedAt: null,
        expiresAt: "2020-01-01T00:00:00.000Z",
      },
    });
    await expect(showRecording.run({ recordingId: "rec-1" })).rejects.toThrow(
      "Recording has expired",
    );
  });
});
