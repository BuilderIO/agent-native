import { describe, expect, it } from "vitest";

import type { UploadedFile } from "@/components/editor/PromptDialog";

import { promptWithAttachedText } from "./attachment-only-generation";

function file(): UploadedFile {
  return {
    path: "/uploads/spec.txt",
    originalName: "spec.txt",
    filename: "spec.txt",
    type: "text/plain",
    size: 12,
    textContent: "Pricing page",
  };
}

describe("promptWithAttachedText template limit", () => {
  it("fails instead of exceeding the limit when a typed request leaves no room for a file note", () => {
    expect(() =>
      promptWithAttachedText("x".repeat(1_000), [file()], 1_000),
    ).toThrow("exceed the template action limit");
  });
});
