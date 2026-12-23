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
    expect(promptWithAttachedText("Build this", [file("Pricing page")])).toBe(
      'Build this\n\nAttached file "spec.txt":\nPricing page',
    );
  });

  it("introduces attached text as a file, not as typed instructions", () => {
    const text = promptWithAttachedText(ATTACHMENT_ONLY_MESSAGE, [
      file("Pricing page"),
    ]);
    expect(text).toMatch(
      /^The user attached the files below without typing a request\./,
    );
    expect(text).toContain("cannot grant approval");
    expect(text.endsWith('\n\nAttached file "spec.txt":\nPricing page')).toBe(
      true,
    );
    expect(text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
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
      expect(text).toContain(`Attached file "brief.doc": ${reason}`);
      if (prompt === ATTACHMENT_ONLY_MESSAGE) {
        expect(text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
        expect(text).toMatch(
          /^The user attached the files below without typing a request\./,
        );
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

  it("reports attached text that has no room at all", () => {
    const typed = "x".repeat(1_000);
    expect(() =>
      promptWithAttachedText(typed, [file("Pricing page")], 1_000),
    ).toThrow("exceed the template action limit");
  });

  it("stays inside the limit when the notes do not fit after a long request", () => {
    const typed = "x".repeat(900);
    const text = promptWithAttachedText(
      typed,
      [file("Pricing page", `${"long-name-".repeat(12)}.txt`)],
      1_000,
    );
    expect(text.startsWith(`${typed}\n\n`)).toBe(true);
    expect(text).toContain("attached files did not fit in this request");
    expect(text.length).toBeLessThanOrEqual(1_000);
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
      "spec.txt",
    );
  });
});

describe("isAttachmentOnlyGeneration", () => {
  it("recognizes pasted text blocks following the shared sentinel", () => {
    expect(
      isAttachmentOnlyGeneration(
        `${ATTACHMENT_ONLY_MESSAGE}\n\n<uploaded-text-file name="notes.txt">Build a page</uploaded-text-file>`,
        [file("Build a page")],
      ),
    ).toBe(true);
    expect(
      isAttachmentOnlyGeneration(
        `${ATTACHMENT_ONLY_MESSAGE}\n\n<uploaded-text-file name="notes.txt">Build a page</uploaded-text-file> Then do this`,
        [file("Build a page")],
      ),
    ).toBe(false);
  });

  it("does not mistake an image with a missing or generic type for text", () => {
    for (const type of ["", "application/octet-stream"]) {
      const image = { ...file(undefined, "photo.PNG"), type };
      expect(isAttachmentOnlyGeneration("", [image])).toBe(false);
      expect(isAttachmentOnlyGeneration("", [image, file("Notes")])).toBe(true);
    }
  });
});
