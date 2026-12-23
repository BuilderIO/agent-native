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
  durationMs: 3000,
  editsJson: current,
  videoUrl: "source.webm",
} as PublicAgentRecording;
beforeEach(() => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("applies the configured rendering policy", async () => {
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "0");
  expect(viewerCuts(legacy)).toBe("original");
  expect(viewerCuts(saveViewerCuts(legacy, parseEdits(legacy), owner))).toBe(
    "original",
  );
  expect(viewerCuts(current)).toBe("copy");
  expect(await viewerCopyFor("demo", "{}", "owner@example.com")).toBeNull();
  expect(mocks.render).not.toHaveBeenCalled();
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  expect(viewerCuts(legacy)).toBe("copy");
  expect(viewerCuts("{}")).toBe("original");
});
it.each(["", "{", "[]", '{"version":2}', '{"trims":"bad"}', '{"trims":[{}]}'])(
  "preserves playback without a revision for %s",
  async (raw) => {
    expect((await playerCopy("demo", raw, false, owner)).blocked).toBe(false);
    expect(mocks.render).not.toHaveBeenCalled();
  },
);
it("rejects malformed revisions", async () => {
  expect(
    (await playerCopy("demo", '{"viewerCopyId":"cut"}', false, owner)).blocked,
  ).toBe(true);
  expect(mocks.render).not.toHaveBeenCalled();
});
it("defaults off and scopes saves and playback to the selected owner", async () => {
  vi.stubEnv("CLIPS_VIEWER_COPIES", undefined);
  expect(viewerCuts(current, owner)).toBe("original");
  expect(
    parseEdits(saveViewerCuts("{}", parseEdits(legacy), owner)).viewerCopyId,
  ).toBeUndefined();
  vi.stubEnv("CLIPS_VIEWER_COPIES", owner.toUpperCase());
  expect(viewerCuts(current, "other@example.com")).toBe("original");
  expect(
    parseEdits(saveViewerCuts("{}", parseEdits(legacy), "other@example.com"))
      .viewerCopyId,
  ).toBeUndefined();
  const saved = saveViewerCuts("{}", parseEdits(legacy), owner);
  expect(viewerCuts(saved, owner)).toBe("copy");
  await syncViewerCopy("demo", "{}", saved, owner);
  expect(mocks.render).toHaveBeenCalledWith("demo", saved, false, owner);
});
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
  expect(viewerCuts(undone)).toBe("original");
});
