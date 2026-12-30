// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { FeatureReport } from "./store-photo-report";

afterEach(cleanup);

// oracle-change(packages/docs/app/components/store-site/store-quick-review.test.tsx): the shared grade table replaced the letter scorecard, and store-grade-table.test.tsx checks its grades.

it("keeps a pair’s additional checks outside the grades in a three-app comparison", () => {
  const view = render(<FeatureReport slug="photoshop" />);
  // oracle-change: The shared grade table replaced the letter scorecard.
  const trigger = view.getByText("Additional features", {
    selector: "summary",
  });
  const disclosure = trigger.closest("details");
  if (!disclosure) throw new Error("Missing feature disclosure");
  expect(disclosure.open).toBe(false);
  fireEvent.click(trigger);
  expect(disclosure.open).toBe(true);
  // oracle-change: The list gained a camera RAW row.
  expect(disclosure.querySelectorAll("li")).toHaveLength(20);
  expect(disclosure.textContent).not.toContain("Open a layered PSD");
  expect(
    within(disclosure)
      .getByRole("link", { name: "Embedded Smart Objects · Photoshop" })
      .getAttribute("href"),
  ).toContain("helpx.adobe.com");
  expect(
    within(disclosure)
      .getByRole("link", {
        // oracle-change: Warped Smart Objects can go flat, so support is partial.
        name: "PhotoCraft · Embedded Smart Objects · Partial",
      })
      .getAttribute("href"),
  ).toContain("github.com/storytold/photocraft/blob/");
  expect(view.getByRole("table").textContent).not.toContain(
    "Embedded Smart Objects",
  );
});
