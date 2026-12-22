import { describe, expect, it } from "vitest";

import { continuesFromSavedHistory } from "./integration-campaign-continuation.js";

const userMessageId = "integration-slack:A1:T1:C1:1.5-user";

function history(messages: unknown): string {
  return JSON.stringify({ messages });
}

describe("continuesFromSavedHistory", () => {
  it("continues a later chunk whose history holds this request", () => {
    for (const threadData of [
      history([{ id: userMessageId, role: "user" }]),
      history([
        { id: "integration-earlier-user", role: "user" },
        { id: userMessageId, role: "user" },
      ]),
      history([null, { id: userMessageId, role: "user" }]),
    ]) {
      expect(
        continuesFromSavedHistory({ chunkCount: 2, threadData, userMessageId }),
      ).toBe(true);
    }
  });

  it("starts the first chunk from the request even when it is already saved", () => {
    for (const chunkCount of [0, 1]) {
      expect(
        continuesFromSavedHistory({
          chunkCount,
          threadData: history([{ id: userMessageId, role: "user" }]),
          userMessageId,
        }),
      ).toBe(false);
    }
  });

  it("sends the request again when a later chunk's history lacks it", () => {
    for (const threadData of [
      undefined,
      null,
      "",
      "{}",
      history([]),
      history([{ id: "integration-earlier-user", role: "user" }]),
      history({ id: userMessageId }),
    ]) {
      expect(
        continuesFromSavedHistory({ chunkCount: 3, threadData, userMessageId }),
      ).toBe(false);
    }
  });

  it("sends the request again when the saved history can't be read", () => {
    expect(
      continuesFromSavedHistory({
        chunkCount: 2,
        threadData: "{not json",
        userMessageId,
      }),
    ).toBe(false);
  });
});
