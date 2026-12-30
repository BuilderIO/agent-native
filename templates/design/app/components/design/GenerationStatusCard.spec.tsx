import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { GenerationStatusCard } from "./GenerationStatusCard";

describe("GenerationStatusCard", () => {
  it("shows a neutral persistent retry after an attachment-only reply", () => {
    const markup = renderToStaticMarkup(
      createElement(GenerationStatusCard, {
        issue: "Generation stopped.",
        retryablePrompt: "",
        canRetry: true,
        isNotice: true,
        onRetry: vi.fn(),
      }),
    );

    expect(markup).toContain('role="status"');
    expect(markup).toContain("<button");
    expect(markup).not.toContain('""');
  });

  it("does not show the generated attachment-only sentinel as prompt text", () => {
    const markup = renderToStaticMarkup(
      createElement(GenerationStatusCard, {
        issue: "Generation stopped.",
        retryablePrompt: "Use the attached context.",
        canRetry: true,
        onRetry: vi.fn(),
      }),
    );

    expect(markup).not.toContain("Use the attached context.");
    expect(markup).toContain("<button");
  });
});
