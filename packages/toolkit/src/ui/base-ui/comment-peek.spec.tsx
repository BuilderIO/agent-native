// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CommentPeek,
  CommentPeekAuthor,
  CommentPeekBody,
  CommentPeekHeader,
  CommentPeekTime,
} from "./comment-peek.js";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CommentPeek part", () => {
  it("is a closed tooltip until opened", () => {
    const { container, rerender } = render(
      <CommentPeek id="peek">
        <CommentPeekHeader>
          <CommentPeekAuthor>Shawn McClelland</CommentPeekAuthor>
          <CommentPeekTime>4 min. ago</CommentPeekTime>
        </CommentPeekHeader>
        <CommentPeekBody>This is another comment</CommentPeekBody>
      </CommentPeek>,
    );
    const peek = container.querySelector(".comment-peek");
    expect(peek?.getAttribute("role")).toBe("tooltip");
    expect(peek?.hasAttribute("data-open")).toBe(false);
    expect(container.querySelector(".comment-peek-body")?.textContent).toBe(
      "This is another comment",
    );
    rerender(<CommentPeek id="peek" open />);
    expect(
      container.querySelector(".comment-peek")?.hasAttribute("data-open"),
    ).toBe(true);
  });
});
