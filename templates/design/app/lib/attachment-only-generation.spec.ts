import { describe, expect, it } from "vitest";

import type { UploadedFile } from "@/components/editor/PromptDialog";

import {
  ATTACHMENT_ONLY_MESSAGE,
  promptTitleSource,
  promptWithAttachedText,
} from "./attachment-only-generation";

function file(textContent?: string, originalName = "spec.txt"): UploadedFile {
  return {
    path: `/uploads/${originalName}`,
    originalName,
    filename: originalName,
    type: "text/plain",
    size: 10,
    ...(textContent === undefined ? {} : { textContent }),
  };
}

describe("promptWithAttachedText", () => {
  it("adds the attached text to a typed request", () => {
    expect(promptWithAttachedText("Build this", [file("Pricing page")])).toBe(
      'Build this\n\nAttached file "spec.txt":\nPricing page',
    );
  });

  it("replaces the attachment-only message with the text it stands for", () => {
    expect(
      promptWithAttachedText(ATTACHMENT_ONLY_MESSAGE, [file("Pricing page")]),
    ).toBe('Attached file "spec.txt":\nPricing page');
  });

  it("leaves the request alone when no file has text", () => {
    expect(promptWithAttachedText("Build this", [file()])).toBe("Build this");
  });

  it("marks text cut at the limit", () => {
    const text = promptWithAttachedText("Build", [file("x".repeat(500))], 100);
    expect(text).toHaveLength(100);
    expect(text.endsWith("(truncated)")).toBe(true);
  });
});

describe("promptTitleSource", () => {
  it("names a design after the attached text only when nothing was typed", () => {
    const files = [file("Pricing page")];
    expect(promptTitleSource(ATTACHMENT_ONLY_MESSAGE, files)).toBe(
      "Pricing page",
    );
    expect(promptTitleSource("Landing page", files)).toBe("Landing page");
    expect(promptTitleSource(ATTACHMENT_ONLY_MESSAGE, [file()])).toBe(
      ATTACHMENT_ONLY_MESSAGE,
    );
  });
});
