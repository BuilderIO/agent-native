// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { StoreSearchBox } from "./store-search-box";

afterEach(cleanup);

function box(value: string, sent: string[]) {
  return (
    <StoreSearchBox
      label="Search"
      value={value}
      onChange={(next) => sent.push(next)}
    />
  );
}
const input = () => screen.getByRole<HTMLInputElement>("searchbox");
const type = (value: string) =>
  fireEvent.change(input(), { target: { value } });

it("keeps every letter while the URL is still catching up", () => {
  const sent: string[] = [];
  const { rerender } = render(box("", sent));
  type("t");
  type("ta");
  expect(input().value).toBe("ta");
  // The first navigation settles after the second letter.
  rerender(box("t", sent));
  expect(input().value).toBe("ta");
  type("tab");
  rerender(box("tab", sent));
  expect(input().value).toBe("tab");
  expect(sent).toEqual(["t", "ta", "tab"]);
});

it("follows the URL again once it matches, for Back and Clear search", () => {
  const { rerender } = render(box("", []));
  type("tab");
  rerender(box("tab", []));
  rerender(box("", []));
  expect(input().value).toBe("");
});
