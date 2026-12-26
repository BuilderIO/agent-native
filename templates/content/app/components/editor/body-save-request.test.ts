import { ACTION_KEEPALIVE_BODY_BUDGET_BYTES } from "@agent-native/core/client/hooks";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import {
  bodySaveFields,
  bytesToBase64,
  MAX_LIVE_STATE_CHARS,
  MAX_SAVE_REQUEST_BYTES,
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

  const docOf = (text: string) => {
    const doc = new Y.Doc();
    doc.getText("body").insert(0, text);
    doc.getText("body").delete(0, 2);
    return doc;
  };
  const snapshotOf = (doc: Y.Doc) =>
    Buffer.from(Y.encodeSnapshot(Y.snapshot(doc))).toString("base64");

  it("becomes a snapshot when it is too long, and the save still says the page is new", () => {
    const doc = docOf("x".repeat(MAX_LIVE_STATE_CHARS));
    const sent = withLiveState(request, Y.encodeStateAsUpdate(doc));
    expect(sent).not.toHaveProperty("authoredLiveStateBase64");
    expect(sent).toMatchObject({
      liveCopyAware: true,
      authoredLiveSnapshotBase64: snapshotOf(doc),
    });
  });

  it("is a snapshot on a closing page, as long as the request may be that long", () => {
    const doc = docOf("Plan today");
    const state = Y.encodeStateAsUpdate(doc);
    const wide = (letters: number) => ({
      ...request,
      content: "é".repeat(letters),
    });
    const sent = withLiveState(wide(20_000), state, "closing");
    expect(sent).toMatchObject({
      authoredLiveSnapshotBase64: snapshotOf(doc),
    });
    expect(sent).not.toHaveProperty("authoredLiveStateBase64");
    expect(bytes(sent)).toBeLessThanOrEqual(ACTION_KEEPALIVE_BODY_BUDGET_BYTES);
    // Two bytes a letter: without the snapshot this one still fits.
    const full = wide(
      Math.floor((ACTION_KEEPALIVE_BODY_BUDGET_BYTES - bytes(wide(0))) / 2),
    );
    expect(bytes(full)).toBeLessThanOrEqual(ACTION_KEEPALIVE_BODY_BUDGET_BYTES);
    expect(withLiveState(full, state, "closing")).toBe(full);
  });

  it("stays out when the whole request would be too long, counted in bytes", () => {
    const state = Y.encodeStateAsUpdate(docOf("Plan today"));
    const full = {
      ...request,
      content: "é".repeat(
        Math.floor(
          (MAX_SAVE_REQUEST_BYTES - bytes({ ...request, content: "" })) / 2,
        ),
      ),
    };
    expect(withLiveState(full, state)).toBe(full);
  });

  it("encodes more bytes than one call can spread", () => {
    const state = Uint8Array.from({ length: 200_000 }, (_, i) => i % 251);
    expect(bytesToBase64(state)).toBe(Buffer.from(state).toString("base64"));
  });
});
