import { beforeEach, afterEach, assert, expect, it, vi } from "vitest";

import { parseEdits } from "../../app/lib/timestamp-mapping.js";
import type { PublicAgentRecording } from "./public-agent-context.js";
import {
  syncViewerCopy,
  frameRecording,
  playerCopy,
  saveViewerCuts,
  viewerCopyFor,
  viewerCuts,
} from "./viewer-cuts.js";

const mocks = vi.hoisted(() => ({ render: vi.fn(), discard: vi.fn() }));
vi.mock("./viewer-copy.js", () => ({
  resolveViewerCopy: mocks.render,
  discardCopies: mocks.discard,
}));
const legacy = JSON.stringify({
  trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
});
const owner = "owner@example.com";
const current = JSON.stringify({
  ...JSON.parse(legacy),
  viewerCopyId: "revision",
});
const source = {
  id: "demo",
  ownerEmail: owner,
  durationMs: 3000,
  editsJson: current,
  videoUrl: "source.webm",
} as PublicAgentRecording;
beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", "release-verified");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("requires an owner in a scoped rollout", () => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", owner);
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  expect(() => saveViewerCuts("{}", parseEdits(legacy), undefined)).toThrow(
    "Recording owner is required",
  );
  expect(viewerCuts(current, owner)).toBe("invalid");
  expect(viewerCuts(current, undefined)).toBe("invalid");
  expect(viewerCuts("{", owner)).toBe("invalid");
  expect(viewerCuts("{", "other@example.com")).toBe("invalid");
  expect(viewerCuts(legacy, null)).toBe("invalid");
  expect(viewerCuts(legacy, "other@example.com")).toBe("invalid");
  expect(viewerCuts(current, "other@example.com")).toBe("invalid");
});
it.each([owner, undefined])(
  "keeps the independent hold active with scope %s",
  async (scope) => {
    vi.stubEnv("CLIPS_VIEWER_COPIES", scope);
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", owner);
    for (const edits of [legacy, current, "{"]) {
      expect((await playerCopy("demo", edits, false, owner)).blocked).toBe(
        true,
      );
      expect((await playerCopy("demo", edits, true, owner)).blocked).toBe(
        false,
      );
    }
    expect(viewerCuts("{}", owner)).toBe("original");
    expect(viewerCuts(current, "other@example.com")).toBe("invalid");
    expect(mocks.render).not.toHaveBeenCalled();
  },
);
it("applies the configured rendering policy", async () => {
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "0");
  expect(viewerCuts(legacy, owner)).toBe("invalid");
  expect(
    viewerCuts(saveViewerCuts(legacy, parseEdits(legacy), owner), owner),
  ).toBe("invalid");
  expect(viewerCuts(current, owner)).toBe("invalid");
  expect(await viewerCopyFor("demo", "{}", "owner@example.com")).toBeNull();
  expect(mocks.render).not.toHaveBeenCalled();
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  expect(viewerCuts(legacy, owner)).toBe("copy");
  expect(viewerCuts("{}", owner)).toBe("original");
});
it.each([
  null,
  undefined,
  "",
  "{",
  "[]",
  '{"version":2}',
  '{"trims":"bad"}',
  '{"trims":[{}]}',
])("holds playback with unreadable edits for %s", async (raw) => {
  expect((await playerCopy("demo", raw, false, owner)).blocked).toBe(true);
  expect((await playerCopy("demo", raw, true, owner)).blocked).toBe(false);
  expect(mocks.render).not.toHaveBeenCalled();
});
it("rejects malformed revisions", async () => {
  expect(
    (await playerCopy("demo", '{"viewerCopyId":"cut"}', false, owner)).blocked,
  ).toBe(true);
  expect(mocks.render).not.toHaveBeenCalled();
});
it.each([undefined, "", "0", "1", "release", "release-verified "])(
  "holds playback with setting %s",
  async (setting) => {
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", setting);
    const saved = saveViewerCuts("{}", parseEdits(legacy), owner);
    await syncViewerCopy("demo", "{}", saved, owner);
    for (const edits of [legacy, current, saved]) {
      expect((await playerCopy("demo", edits, false, owner)).blocked).toBe(
        true,
      );
      expect((await playerCopy("demo", edits, true, owner)).blocked).toBe(
        false,
      );
    }
    expect(viewerCuts("{}", owner)).toBe("original");
    expect(mocks.render).not.toHaveBeenCalled();
  },
);
it.each(["preparing", "failed"])(
  "holds frames and playback when %s",
  async (state) => {
    mocks.render.mockResolvedValue({ state });
    expect(
      (await playerCopy("demo", current, false, "owner@example.com")).blocked,
    ).toBe(true);
    expect(await frameRecording(source, false)).toBeNull();
    expect(await frameRecording(source, true)).toBe(source);
    expect(
      (await playerCopy("demo", current, true, "owner@example.com")).blocked,
    ).toBe(false);
  },
);
it("maps captions and agent frames once and keeps the editing timeline intact", async () => {
  mocks.render.mockResolvedValue({
    state: "ready",
    video: "copy.mp4",
    revision: "second",
  });
  const view = await playerCopy("demo", current, false, "owner@example.com");
  expect(view.time(2500)).toBe(1500);
  expect(
    (await playerCopy("demo", current, true, "owner@example.com")).time(2500),
  ).toBe(2500);
  expect(await frameRecording(source, false)).toMatchObject({
    videoUrl: "copy.mp4",
    durationMs: 2000,
    editsJson: "{}",
  });
});
it("retires only the old generation after another edit or undo", async () => {
  const edits = parseEdits(current);
  const trim = edits.trims[0];
  assert.isDefined(trim);
  trim.endMs = 2200;
  const changed = saveViewerCuts(current, edits, owner);
  expect(parseEdits(changed).viewerCopyId).not.toBe(
    parseEdits(current).viewerCopyId,
  );
  const undone = saveViewerCuts(changed, parseEdits("{}"), owner);
  await syncViewerCopy("demo", current, changed, owner);
  await syncViewerCopy("demo", changed, undone, owner);
  expect(mocks.discard.mock.calls).toEqual([
    ["demo", current],
    ["demo", changed],
  ]);
  expect(viewerCuts(undone, owner)).toBe("original");
});

it.each([owner, undefined])(
  "allows undo and cleanup under hold with scope %s",
  async (scope) => {
    vi.stubEnv("CLIPS_VIEWER_COPIES", scope);
    vi.stubEnv("CLIPS_VIEWER_COPY_HOLD", owner);
    const saved = saveViewerCuts("{}", parseEdits(legacy), owner);
    expect(parseEdits(saved).viewerCopyId).toBeDefined();
    expect((await playerCopy("demo", saved, false, owner)).blocked).toBe(true);
    const cleared = saveViewerCuts(saved, parseEdits("{}"), owner);
    await syncViewerCopy("demo", saved, cleared, owner);
    expect(mocks.discard).toHaveBeenCalledWith("demo", saved);
    expect(viewerCuts(cleared, owner)).toBe("original");
    expect(mocks.render).not.toHaveBeenCalled();
  },
);
