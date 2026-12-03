import { describe, expect, it } from "vitest";

import type { UploadedFile } from "@/components/editor/PromptDialog";

import { formatUploadedFileContext } from "./generation-prompt-directives";

function file(overrides: Partial<UploadedFile>): UploadedFile {
  return {
    path: "/uploads/prompt.txt",
    originalName: "prompt.txt",
    filename: "prompt.txt",
    type: "text/plain",
    size: 2048,
    ...overrides,
  };
}

describe("formatUploadedFileContext", () => {
  it("hands the agent the extracted text of an attached file", () => {
    const context = formatUploadedFileContext([
      file({ textContent: "Build a pricing page." }),
    ]);

    expect(context).toContain("Extracted text:\nBuild a pricing page.");
    expect(context).not.toContain("(truncated)");
    expect(context).not.toContain("unavailable");
  });

  it("marks truncated text as incomplete", () => {
    const context = formatUploadedFileContext([
      file({ textContent: "First 8000 chars", textTruncated: true }),
    ]);

    expect(context).toContain("Extracted text (truncated):");
    expect(context).toContain("The rest of this file was not extracted");
  });

  it.each([undefined, "", "   \n"])(
    "reports empty or unreadable text (%j) as unavailable",
    (textContent) => {
      const context = formatUploadedFileContext([file({ textContent })]);

      expect(context).toContain("Extracted text: unavailable");
      expect(context).toContain("rather than guessing");
    },
  );

  it("does not call an image's missing text unavailable", () => {
    const context = formatUploadedFileContext([
      file({ type: "image/png", originalName: "ref.png" }),
    ]);

    expect(context).not.toContain("unavailable");
  });
});
