import { beforeEach, describe, expect, it, vi } from "vitest";

import type { canReadRecordingState } from "../lib/recording-state-access.js";

const mocks = vi.hoisted(() => ({
  resolveAccess: vi.fn(),
  register: vi.fn(),
}));
vi.mock("@agent-native/core/server", () => ({
  createCoreRoutesPlugin: mocks.register,
}));
vi.mock("@agent-native/core/sharing", () => ({
  currentAccess: () => ({}),
  resolveAccess: mocks.resolveAccess,
}));
import "./core-routes.js";

const filter: typeof canReadRecordingState =
  mocks.register.mock.calls[0]?.[0]?.applicationStateReadFilter;
const owner = "owner@example.test";
const viewer = "viewer@example.test";
const uncut = {
  id: "example",
  ownerEmail: owner,
  visibility: "private",
  editsJson: "{}",
  expiresAt: null,
  trashedAt: null,
};
const trimmed = {
  ...uncut,
  editsJson: JSON.stringify({
    version: 1,
    trims: [{ startMs: 10, endMs: 20, excluded: true }],
  }),
};
const states = [
  ["clips-ai-request-example", { transcriptText: "Example" }],
  [
    "clips-ai-request-example",
    { recordingId: "example", transcriptText: "Example" },
  ],
  ["clips-workflow-example", { status: "ready", content: "Example" }],
  [
    "clips-workflow-example",
    { recordingId: "example", status: "ready", content: "Example" },
  ],
] as const;

beforeEach(() => {
  mocks.resolveAccess.mockReset();
});

describe("Clips application state reads", () => {
  it.each(states)("checks current access for %s", async (key, value) => {
    mocks.resolveAccess
      .mockResolvedValueOnce({ role: "viewer", resource: uncut })
      .mockResolvedValueOnce({ role: "viewer", resource: trimmed })
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error("Unavailable"));
    await expect(filter(viewer, key, value)).resolves.toBe(true);
    await expect(filter(viewer, key, value)).resolves.toBe(false);
    await expect(filter(viewer, key, value)).resolves.toBe(false);
    await expect(filter(viewer, key, value)).resolves.toBe(false);
  });
  it.each([
    { expiresAt: "2000-01-01T00:00:00Z" },
    { trashedAt: "2026-01-01" },
    { editsJson: null },
    { editsJson: "invalid" },
    { id: "different" },
    { ownerEmail: null },
  ])("requires a current matching recording", async (fields) => {
    mocks.resolveAccess.mockResolvedValue({
      role: "viewer",
      resource: { ...uncut, ...fields },
    });
    await expect(filter(viewer, ...states[1])).resolves.toBe(false);
  });
  it("does not resolve unrelated entries or mismatched identifiers", async () => {
    await expect(filter(viewer, "navigation", {})).resolves.toBe(true);
    await expect(
      filter(viewer, "clips-workflow-example", { recordingId: "other" }),
    ).resolves.toBe(false);
    expect(mocks.resolveAccess).not.toHaveBeenCalled();
  });
  it("keeps concurrent sessions independent", async () => {
    const editor = "editor@example.test";
    mocks.resolveAccess.mockImplementation(
      async (_type, _id, { userEmail }) => ({
        role:
          userEmail === owner
            ? "owner"
            : userEmail === editor
              ? "editor"
              : "viewer",
        resource: trimmed,
      }),
    );
    await expect(
      Promise.all(
        [viewer, owner, editor, viewer].map((email) =>
          filter(email, ...states[3]),
        ),
      ),
    ).resolves.toEqual([false, true, true, false]);
  });
});
