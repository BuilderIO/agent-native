import { ACTION_KEEPALIVE_BODY_BUDGET_BYTES } from "@agent-native/core/client/hooks";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import {
  bodySaveFields,
  bytesToBase64,
  MAX_SAVE_REQUEST_BYTES,
  shownText,
  withLiveSnapshot,
  type AuthoredContentIntent,
} from "./body-save-request";

const intent: AuthoredContentIntent = {
  editGeneration: 1,
  baseRevision: "body:1:sha256:first",
  baseContent: "Plan",
  candidateContent: "Plan today",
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

describe("the text the editor showed last", () => {
  it("has a snapshot, and a draft put back from elsewhere has none", () => {
    const shown = shownText();
    expect(shown.snapshotOf("Plan")).toBeUndefined();
    const doc = new Y.Doc();
    const first = Y.snapshot(doc);
    shown.read("Plan", first);
    expect(shown.snapshotOf("Plan")).toBe(first);
    expect(shown.snapshotOf("Plan and an old draft")).toBeUndefined();
    const second = Y.snapshot(doc);
    shown.read("Plan today", second);
    expect(shown.shownNow("Plan")).toBeUndefined();
    expect(shown.shownNow("Plan today")).toBe(second);
    // The edit before it may be reported only now.
    expect(shown.snapshotOf("Plan")).toBe(first);
    expect(shown.snapshotOf("Plan today")).toBe(second);
    for (let key = 0; key < 7; key += 1)
      shown.read(`Plan today ${key}`, Y.snapshot(doc));
    expect(shown.snapshotOf("Plan")).toBeUndefined();
    expect(shown.snapshotOf("Plan today")).toBe(second);
  });
});

describe("what the editor's own doc held, in a save", () => {
  const request = { id: "page", ...bodySaveFields("Plan today", intent) };
  const doc = new Y.Doc();
  doc.getText("body").insert(0, "A Plan today");
  doc.getText("body").delete(0, 2);
  const snapshot = Y.snapshot(doc);
  const encoded = Buffer.from(Y.encodeSnapshot(snapshot)).toString("base64");
  /** `request` with letters of two bytes, as many as fit `most`. */
  const filled = (most: number) => ({
    ...request,
    content: "é".repeat(
      Math.floor((most - bytes({ ...request, content: "" })) / 2),
    ),
  });

  it("goes along with the text read from it, and stays as it was then", () => {
    doc.getText("body").insert(0, "Later ");
    expect(withLiveSnapshot(request, snapshot).authoredLiveSnapshotBase64).toBe(
      encoded,
    );
  });

  it("stays out of a save whose text was changed since", () => {
    const merged = { id: "page", ...bodySaveFields("Merged", intent) };
    expect(withLiveSnapshot(merged, snapshot)).toBe(merged);
  });

  it.each([
    ["open", MAX_SAVE_REQUEST_BYTES],
    ["closing", ACTION_KEEPALIVE_BODY_BUDGET_BYTES],
  ] as const)(
    "stays out when the request of an %s page would be too long, counted in bytes",
    (page, most) => {
      const full = filled(most);
      expect(bytes(full)).toBeLessThanOrEqual(most);
      expect(withLiveSnapshot(full, snapshot, page)).toBe(full);
      const roomy = filled(most - 200);
      const sent = withLiveSnapshot(roomy, snapshot, page);
      expect(sent.authoredLiveSnapshotBase64).toBe(encoded);
      expect(bytes(sent)).toBeLessThanOrEqual(most);
    },
  );

  it("goes along when a closing page's request is too long without it", () => {
    const long = filled(ACTION_KEEPALIVE_BODY_BUDGET_BYTES + 100);
    expect(bytes(long)).toBeGreaterThan(ACTION_KEEPALIVE_BODY_BUDGET_BYTES);
    expect(
      withLiveSnapshot(long, snapshot, "closing").authoredLiveSnapshotBase64,
    ).toBe(encoded);
  });

  it("encodes more bytes than one call can spread", () => {
    const state = Uint8Array.from({ length: 200_000 }, (_, i) => i % 251);
    expect(bytesToBase64(state)).toBe(Buffer.from(state).toString("base64"));
  });
});
