import { describe, expect, it } from "vitest";

import { buildUserMessage } from "./thread-data-builder.js";

describe("storage reconnect guidance in chat history", () => {
  it("tells history to reconnect Builder instead of retrying the upload", () => {
    const message = buildUserMessage({
      text: "Keep this failed upload visible",
      runId: "run-upload-reconnect",
      attachments: [
        {
          type: "image",
          name: "failed.png",
          contentType: "image/png",
          data: "data:image/png;base64,AAAA",
          storageRequired: true,
          storageUploadFailed: true,
          storageReconnectRequired: true,
        },
      ],
    });

    const text = (message.attachments?.[0]?.content[0] as { text: string })
      .text;
    expect(text).toContain("Reconnect Builder");
    expect(text).not.toContain("Retry the upload");
  });

  it("shows reconnect guidance for an inline URL in history", () => {
    const message = buildUserMessage({
      text: "Keep this failed upload visible",
      runId: "run-inline-url-reconnect",
      attachments: [
        {
          type: "image",
          name: "failed.png",
          contentType: "image/png",
          url: "data:image/png;base64,AAAA",
          storageRequired: true,
          storageUploadFailed: true,
          storageReconnectRequired: true,
        },
      ],
    });

    const text = (message.attachments?.[0]?.content[0] as { text: string })
      .text;
    expect(text).toContain("Reconnect Builder");
    expect(text).not.toContain("Retry the upload");
  });
});
