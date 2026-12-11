// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ThreadRow,
  ThreadRowBody,
  ThreadRowFooter,
  ThreadRowHeader,
  ThreadRowIndicator,
  ThreadRowList,
  ThreadRowMedia,
  ThreadRowMeta,
} from "./thread-row.js";

afterEach(cleanup);

describe("ThreadRow part", () => {
  it("renders the part's class names in order", () => {
    const { container } = render(
      <ThreadRowList>
        <li>
          <ThreadRow selected unread>
            <ThreadRowHeader>
              <ThreadRowMedia>avatars</ThreadRowMedia>
              <ThreadRowIndicator dot />
            </ThreadRowHeader>
            <ThreadRowMeta>Vee 2h</ThreadRowMeta>
            <ThreadRowBody>Hello</ThreadRowBody>
            <ThreadRowFooter>2 replies</ThreadRowFooter>
          </ThreadRow>
        </li>
      </ThreadRowList>,
    );
    const row = screen.getByRole("button");
    expect(row.className).toBe("thread-row");
    expect(row.getAttribute("type")).toBe("button");
    expect(row.hasAttribute("data-selected")).toBe(true);
    expect(row.hasAttribute("data-unread")).toBe(true);
    expect(container.querySelector(".thread-row-list")).not.toBeNull();
    for (const part of ["header", "media", "meta", "body", "footer"]) {
      expect(container.querySelector(`.thread-row-${part}`)).not.toBeNull();
    }
    expect(
      container
        .querySelector(".thread-row-indicator")
        ?.hasAttribute("data-dot"),
    ).toBe(true);
  });

  it("leaves state attributes off a plain row and keeps a caller's class", () => {
    render(<ThreadRow className="extra">x</ThreadRow>);
    const row = screen.getByRole("button");
    expect(row.hasAttribute("data-selected")).toBe(false);
    expect(row.hasAttribute("data-unread")).toBe(false);
    expect(row.classList.contains("extra")).toBe(true);
  });
});
