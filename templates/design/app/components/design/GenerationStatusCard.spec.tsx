import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { GenerationStatusCard } from "./GenerationStatusCard";

describe("GenerationStatusCard", () => {
  it("shows retry even when an attachment-only retry has no prompt text", () => {
    const markup = renderToStaticMarkup(
      createElement(GenerationStatusCard, {
        issue: "Generation stopped.",
        retryablePrompt: "",
        canRetry: true,
        onRetry: vi.fn(),
      }),
    );

    expect(markup).toContain("<button");
    expect(markup).not.toContain('""');
  });
});
