import { describe, expect, it } from "vitest";

import * as generationStream from "./index";

describe("@agent-native/core/client/generation-stream", () => {
  it("exports the preview building blocks apps compose", () => {
    expect(Object.keys(generationStream).sort()).toEqual(
      [
        "DRAFTING_ATTRIBUTE",
        "DRAFT_FINISH_MS",
        "SKELETON_ATTRIBUTE",
        "STREAMED_IN_ATTRIBUTE",
        "STREAMED_IN_CSS",
        "STREAMING_FRAME_HEIGHT_MESSAGE",
        "STREAMING_FRAME_MESSAGE",
        "STREAMING_FRAME_READY_MESSAGE",
        "TOOL_DONE_EVENT",
        "TOOL_INPUT_EVENT",
        "buildStreamingFrameDocument",
        "connectStreamingFrame",
        "createDraftOutlines",
        "isJsonStringComplete",
        "isStreamingFrameReadyMessage",
        "morphChildren",
        "parsePartialJson",
        "postStreamingFrameHtml",
        "readJsonPath",
        "readStreamingFrameHeight",
        "renderableHtmlPrefix",
        "useStreamingToolInput",
        "useStreamingToolInputs",
      ].sort(),
    );
  });
});
