// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  CommentPin,
  CommentPinAvatar,
  CommentPinCount,
} from "./comment-pin.js";

afterEach(cleanup);

describe("CommentPin part", () => {
  it("is a typed button with no state by default", () => {
    const { container } = render(
      <CommentPin aria-label="Comment">
        <CommentPinAvatar>A</CommentPinAvatar>
        <CommentPinCount>3</CommentPinCount>
      </CommentPin>,
    );
    const pin = container.querySelector("button.comment-pin");
    expect(pin?.getAttribute("type")).toBe("button");
    expect(pin?.hasAttribute("data-unread")).toBe(false);
    expect(container.querySelector(".comment-pin-avatar")).not.toBeNull();
    expect(container.querySelector(".comment-pin-count")?.textContent).toBe(
      "3",
    );
  });

  it("maps its state props to data attributes", () => {
    const { container } = render(
      <CommentPin unread selected resolved className="extra" />,
    );
    const pin = container.querySelector(".comment-pin");
    expect(pin?.hasAttribute("data-unread")).toBe(true);
    expect(pin?.hasAttribute("data-selected")).toBe(true);
    expect(pin?.hasAttribute("data-resolved")).toBe(true);
    expect(pin?.classList.contains("extra")).toBe(true);
  });
});
