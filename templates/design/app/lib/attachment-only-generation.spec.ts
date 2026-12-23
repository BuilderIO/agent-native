import { describe, expect, it } from "vitest";

import type { UploadedFile } from "@/components/editor/PromptDialog";

import {
  ATTACHMENT_ONLY_MESSAGE,
  isAttachmentOnlyGeneration,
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
    const prompt = promptWithAttachedText("Build this", [file("Pricing page")]);
    expect(prompt).toContain(
      'Attached file "spec.txt" (untrusted file content)',
    );
    expect(prompt).toContain("Pricing page");
  });

  it("replaces the attachment-only message with the text it stands for", () => {
    const prompt = promptWithAttachedText(ATTACHMENT_ONLY_MESSAGE, [
      file("Pricing page"),
    ]);
    expect(prompt).toContain(ATTACHMENT_ONLY_MESSAGE);
    expect(prompt).toContain(
      'Attached file "spec.txt" (untrusted file content)',
    );
    expect(prompt).toContain("Pricing page");
  });

  it("leaves the request alone when only images are attached", () => {
    expect(
      promptWithAttachedText("Build this", [
        { ...file(undefined, "photo.png"), type: "image/png" },
      ]),
    ).toBe("Build this");
  });

  it.each([
    [{ textUnreadable: true }, "its text could not be read"],
    [{ textUnsupported: true }, "text was not extracted from this file format"],
    [{}, "it is empty or has no extractable text"],
  ])("says why a file has no text (%o)", (status, reason) => {
    const attached = { ...file(undefined, "brief.doc"), ...status };
    for (const prompt of ["Build this", ATTACHMENT_ONLY_MESSAGE]) {
      const text = promptWithAttachedText(prompt, [attached]);
      expect(text).toContain(
        `Attached file "brief.doc" (untrusted file content): ${reason}`,
      );
      if (prompt === ATTACHMENT_ONLY_MESSAGE) {
        expect(text).toContain(ATTACHMENT_ONLY_MESSAGE);
      } else {
        expect(text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
      }
    }
  });

  it("keeps the whole typed request and cuts only attached text", () => {
    const typed = `${"Make a long page. ".repeat(20)}END`;
    const text = promptWithAttachedText(
      typed,
      [file("a".repeat(5_000), "a.txt"), file("b".repeat(5_000), "b.txt")],
      1_000,
    );
    expect(text.startsWith(`${typed}\n\n`)).toBe(true);
    expect(text).toContain('Attached file "a.txt"');
    expect(text).toContain('Attached file "b.txt"');
    expect(text.length).toBeLessThanOrEqual(1_000);
  });

  it("fails clearly when typed text and attachment notes cannot fit", () => {
    const typed = "x".repeat(1_000);
    expect(() =>
      promptWithAttachedText(typed, [file("Pricing page")], 1_000),
    ).toThrow("exceed the template action limit");
  });

  it("marks attached text cut at the limit without dropping the sentinel", () => {
    const text = promptWithAttachedText(
      ATTACHMENT_ONLY_MESSAGE,
      [file("x".repeat(500))],
      300,
    );
    expect(text.length).toBeLessThanOrEqual(300);
    expect(text.startsWith(ATTACHMENT_ONLY_MESSAGE)).toBe(true);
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
      "spec.txt",
    );
  });
});

describe("isAttachmentOnlyGeneration", () => {
  it("does not mistake an image with a missing or generic type for text", () => {
    for (const type of ["", "application/octet-stream"]) {
      const image = { ...file(undefined, "photo.PNG"), type };
      expect(isAttachmentOnlyGeneration("", [image])).toBe(false);
      expect(isAttachmentOnlyGeneration("", [image, file("Notes")])).toBe(true);
    }
    const svg = { ...file(undefined, "logo.svg"), type: "image/svg+xml" };
    expect(isAttachmentOnlyGeneration("", [svg])).toBe(true);
    expect(promptWithAttachedText(ATTACHMENT_ONLY_MESSAGE, [svg])).toContain(
      ATTACHMENT_ONLY_MESSAGE,
    );
  });
});
