import { afterEach, assert, expect, it, vi } from "vitest";

import { parseEdits } from "../../app/lib/timestamp-mapping.js";
import type { PublicAgentRecording } from "./public-agent-context.js";
import {
  discardPreviousCopy,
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
const current = saveViewerCuts("{}", parseEdits(legacy));
const source = {
  id: "demo",
  durationMs: 3000,
  editsJson: current,
  videoUrl: "source.webm",
} as PublicAgentRecording;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("only schedules a copy for new cuts until the older recordings are enabled", async () => {
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "0");
  expect(viewerCuts(legacy)).toBe("original");
  expect(viewerCuts(saveViewerCuts(legacy, parseEdits(legacy)))).toBe(
    "original",
  );
  expect(viewerCuts(current)).toBe("copy");
  expect(await viewerCopyFor("demo", "{}", "owner@example.com")).toBeNull();
  expect(mocks.render).not.toHaveBeenCalled();
  vi.stubEnv("CLIPS_RENDER_EXISTING_TRIMS", "1");
  expect(viewerCuts(legacy)).toBe("copy");
  expect(viewerCuts("{}")).toBe("original");
});
it.each([
  "{",
  "[]",
  '{"trims":"bad"}',
  '{"trims":[{}]}',
  '{"viewerCopyId":"cut"}',
])("refuses malformed edits %s", async (raw) => {
  expect(
    (await playerCopy("demo", raw, false, "owner@example.com")).blocked,
  ).toBe(true);
  expect(mocks.render).not.toHaveBeenCalled();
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
  const changed = saveViewerCuts(current, edits);
  expect(parseEdits(changed).viewerCopyId).not.toBe(
    parseEdits(current).viewerCopyId,
  );
  const undone = saveViewerCuts(changed, parseEdits("{}"));
  await discardPreviousCopy("demo", current, changed);
  await discardPreviousCopy("demo", changed, undone);
  expect(mocks.discard.mock.calls).toEqual([
    ["demo", current],
    ["demo", changed],
  ]);
  expect(viewerCuts(undone)).toBe("original");
});
