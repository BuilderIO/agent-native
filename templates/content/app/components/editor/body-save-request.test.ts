import { describe, expect, it } from "vitest";

import {
  bodySaveFields,
  bytesToBase64,
  MAX_LIVE_STATE_CHARS,
  withLiveState,
  type AuthoredContentIntent,
} from "./body-save-request";

const intent: AuthoredContentIntent = {
  editGeneration: 1,
  baseRevision: "body:1:sha256:first",
  baseContent: "Plan",
  candidateContent: "Plan today",
  liveState: new Uint8Array([1, 2, 3]),
};
const bytes = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length;

describe("the fields of a body save", () => {
  it("says the page is a new one with every body, whatever is known of its base", () => {
    expect(bodySaveFields("Plan today", intent)).toMatchObject({
      liveCopyAware: true,
      authoredBaseContent: "Plan",
      authoredCandidateContent: "Plan today",
    });
    expect(bodySaveFields("Something else", intent)).toEqual({
      liveCopyAware: true,
    });
    expect(bodySaveFields("Plan today", undefined)).toEqual({
      liveCopyAware: true,
    });
    expect(
      bodySaveFields("Plan today", { ...intent, baseRevision: undefined }),
    ).toEqual({ liveCopyAware: true });
  });

  it("adds nothing to a save without a body", () => {
    expect(bodySaveFields(undefined, intent)).toEqual({});
  });
});

describe("the editor's own doc in a save", () => {
  const request = { id: "page", ...bodySaveFields("Plan today", intent) };

  it("goes along with the text read from it", () => {
    expect(
      withLiveState(request, intent.liveState).authoredLiveStateBase64,
    ).toBe("AQID");
  });

  it("stays out of a save whose text was changed since", () => {
    const merged = { id: "page", ...bodySaveFields("Merged", intent) };
    expect(withLiveState(merged, intent.liveState)).toBe(merged);
  });

  it("stays out when it is too long, and the save still says the page is new", () => {
    const long = new Uint8Array((MAX_LIVE_STATE_CHARS / 4) * 3 + 1);
    expect(withLiveState(request, long.subarray(1))).toHaveProperty(
      "authoredLiveStateBase64",
    );
    const sent = withLiveState(request, long);
    expect(sent).not.toHaveProperty("authoredLiveStateBase64");
    expect(sent).toMatchObject({ liveCopyAware: true });
  });

  it("stays out when the whole request would be too long, counted in bytes", () => {
    const wide = { ...request, content: "é".repeat(1_000) };
    const state = new Uint8Array(300);
    const fits = bytes(wide) + 400;
    expect(withLiveState(wide, state, fits)).toHaveProperty(
      "authoredLiveStateBase64",
    );
    expect(withLiveState(wide, state, fits - 1)).toBe(wide);
  });

  it("encodes more bytes than one call can spread", () => {
    const state = Uint8Array.from({ length: 200_000 }, (_, i) => i % 251);
    expect(bytesToBase64(state)).toBe(Buffer.from(state).toString("base64"));
  });
});
