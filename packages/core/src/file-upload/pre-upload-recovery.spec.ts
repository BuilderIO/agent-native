import { describe, expect, it, vi } from "vitest";

import type { AgentChatAttachment } from "../agent/types.js";
import { preUploadAttachments } from "./pre-upload-attachments.js";
import { JPEG_BASE64 } from "./test-image-fixtures.js";

const uploadFileMock = vi.hoisted(() => vi.fn());

vi.mock("./registry.js", () => ({
  uploadFile: uploadFileMock,
  getActiveFileUploadProvider: vi.fn(),
  findFileUploadProviderOwningUrl: vi.fn(),
}));

function makeImageAtt(): AgentChatAttachment {
  return {
    type: "image",
    name: "image.jpg",
    contentType: "image/jpeg",
    data: "data:image/jpeg;base64," + JPEG_BASE64,
  };
}

describe("storage recovery guidance", () => {
  it.each([
    { errorCode: "builder_credentials_rejected", credentialSource: "legacy" },
    { errorCode: "builder_credentials_rejected" },
    { errorCode: "app_secret_unreadable" },
  ])(
    "directs storage configuration failures to the operator (%j)",
    async (details) => {
      uploadFileMock.mockRejectedValue(
        Object.assign(new Error("untrusted detail"), details),
      );
      const att = makeImageAtt();
      const result = await preUploadAttachments({
        attachments: [att],
        ownerEmail: "user@example.com",
      });
      expect(att.storageReconnectRequired).toBeUndefined();
      expect(result.injectedText).toContain("deployment operator");
      expect(result.injectedText).not.toMatch(
        /Retry the upload|reconnected|untrusted detail/,
      );
    },
  );

  it.each([
    { errorCode: "builder_oauth_reauthorization_required" },
    {
      cause: {
        errorCode: "builder_credentials_rejected",
        credentialSource: "oauth",
      },
    },
  ])(
    "instructs the agent to reconnect Builder rather than retry (%j)",
    async (details) => {
      uploadFileMock.mockRejectedValue(
        Object.assign(new Error("untrusted detail"), details),
      );
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const att = makeImageAtt();
        const result = await preUploadAttachments({
          attachments: [att],
          ownerEmail: "user@example.com",
        });
        expect(result.uploadFailed).toBe(true);
        expect(att.storageReconnectRequired).toBe(true);
        expect(result.injectedText).toContain(
          "Builder.io connection for file storage needs to be reconnected",
        );
        expect(result.injectedText).not.toContain("Retry the upload");
        expect(result.injectedText).not.toContain("untrusted detail");
      } finally {
        warn.mockRestore();
      }
    },
  );
});
