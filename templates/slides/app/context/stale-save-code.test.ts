import { describe, expect, it } from "vitest";

import { staleSaveCode } from "./stale-save-code";

describe("staleSaveCode", () => {
  it("reads the reason Slides gives inside the shared save conflict", () => {
    expect(
      staleSaveCode(
        Object.assign(new Error("changed"), {
          errorCode: "save_conflict",
          details: { reason: "slide_content_stale", currentRevision: "r2" },
        }),
      ),
    ).toBe("slide_content_stale");
  });

  it("reads Slides' own codes as before", () => {
    expect(
      staleSaveCode(
        Object.assign(new Error("changed"), {
          errorCode: "deck_revision_conflict",
        }),
      ),
    ).toBe("deck_revision_conflict");
  });

  it("keeps the shared code when the conflict names no reason", () => {
    expect(
      staleSaveCode(
        Object.assign(new Error("changed"), {
          errorCode: "save_conflict",
          details: { currentRevision: "r2" },
        }),
      ),
    ).toBe("save_conflict");
  });

  it("keeps the shared code when the reason is not a code", () => {
    expect(
      staleSaveCode(
        Object.assign(new Error("changed"), {
          errorCode: "save_conflict",
          details: { reason: 409, currentRevision: "r2" },
        }),
      ),
    ).toBe("save_conflict");
  });

  it("finds no code on anything else", () => {
    expect(staleSaveCode(new Error("offline"))).toBeUndefined();
    expect(staleSaveCode(null)).toBeUndefined();
  });
});
