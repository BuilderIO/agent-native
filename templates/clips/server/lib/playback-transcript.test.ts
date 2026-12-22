import { describe, expect, it } from "vitest";

import { playbackTranscript } from "./playback-transcript.js";

const cuts = JSON.stringify({
  trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
});
const before = { startMs: 0, endMs: 1000, text: "before" };
const after = { startMs: 2000, endMs: 3000, text: "after" };
const transcript = {
  fullText: "before marker after",
  segmentsJson: JSON.stringify([
    before,
    { startMs: 900, endMs: 1100, text: "marker" },
    { startMs: 1100, endMs: 1900, text: "marker" },
    { startMs: 1900, endMs: 2200, text: "marker" },
    after,
  ]),
};

describe("playback transcript", () => {
  it("drops overlapping cues without shifting player timestamps", () => {
    const playback = playbackTranscript(transcript, 3000, cuts);
    expect(playback).toMatchObject({
      trimmed: true,
      fullText: "before after",
      segments: [before, after],
    });
    expect([999, 1000, 1999, 2000].map(playback.visibleAt)).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });
  it.each([null, "[]", "invalid"])(
    "never guesses timings from full text with cuts (%s)",
    (segmentsJson) => {
      expect(
        playbackTranscript({ ...transcript, segmentsJson }, 3000, cuts),
      ).toMatchObject({ trimmed: true, fullText: "", segments: [] });
    },
  );
  it.each([
    null,
    JSON.stringify({
      trims: [{ startMs: 1000, endMs: 1000, excluded: false }],
    }),
  ])("keeps original text for editors and uncut playback (%s)", (edits) => {
    expect(playbackTranscript(transcript, 3000, edits)).toMatchObject({
      trimmed: false,
      fullText: transcript.fullText,
    });
  });
});
