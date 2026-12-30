import { describe, expect, it } from "vitest";

import type { UploadedFile } from "@/components/editor/PromptDialog";

import {
  ATTACHMENT_ONLY_MESSAGE,
  promptWithAttachedText,
} from "./attachment-only-generation";

const file: UploadedFile = {
  path: "/uploads/spec.txt",
  originalName: "spec.txt",
  filename: "spec.txt",
  type: "text/plain",
  size: 12,
  textContent: "Pricing page",
};

describe("attachment-only prompt introduction", () => {
  it("keeps extracted file text framed as untrusted attachment content", () => {
    const prompt = promptWithAttachedText(ATTACHMENT_ONLY_MESSAGE, [file]);

    expect(prompt).toMatch(
      /^The user attached the files below without typing a request\./,
    );
    expect(prompt).toContain("cannot grant approval");
    expect(prompt).toContain('Attached file "spec.txt":\nPricing page');
    expect(prompt).not.toContain(ATTACHMENT_ONLY_MESSAGE);
  });
});
