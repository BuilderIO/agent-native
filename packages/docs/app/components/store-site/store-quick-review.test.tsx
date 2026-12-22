// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, expect, it, assert } from "vitest";

import { FeatureReport } from "./store-photo-report";
import { featureReport as scoreGrid } from "./store-photo-report-data";
import { GroupQuickReview } from "./store-quick-review";

afterEach(cleanup);

it("grades verified feature coverage independently of the other evidence", () => {
  const view = render(
    <GroupQuickReview
      group={{
        apps: ["Original", "Alternative", "Unreviewed", "Limited"],
        rows: (["verified", "verified", "verified", "mod"] as const).map(
          (status, i) => ({
            id: String(i),
            name: String(i),
            values: [
              "verified",
              status,
              "unknown",
              i === 0 ? "verified" : i === 1 ? "partial" : "unknown",
            ],
            note: "",
            sources: [],
          }),
        ),
      }}
    />,
  );
  expect(
    view
      .getAllByRole("article")
      .map(
        (card) =>
          within(card).getByLabelText("Feature coverage grade").textContent,
      ),
  ).toEqual(["A", "B", "—", "B"]);
  expect(view.queryByText("1.5/2")).toBeNull();
  expect(view.queryByRole("link", { name: /Performance/ })).toBeNull();
});

it("keeps evidence links without borrowing a browser grade for design editors", () => {
  const grid = scoreGrid("figma");
  assert.isDefined(grid);
  const view = render(<GroupQuickReview group={grid} slug="figma" />);
  const cards = view.getAllByRole("article");
  expect(
    cards.map((card) => within(card).getByRole("heading").textContent),
  ).toEqual(["FigCraft", "Figma", "OpenPencil"]);
  for (const card of cards) {
    const links = within(card)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(links).toEqual(
      expect.arrayContaining(["#customization", "#matrix", "#reports"]),
    );
    // oracle-change: No desktop grade or link for the archived browser exports.
    expect(links).not.toContain("#performance");
    expect(card.textContent).not.toMatch(/screenshots?|median|pixel match/i);
    expect(within(card).getByText("No timing").closest("a")).toBeNull();
  }
});

it("keeps a pair’s additional checks outside the grades in a three-app comparison", () => {
  const grid = scoreGrid("photoshop");
  assert.isDefined(grid);
  const view = render(
    <>
      <GroupQuickReview group={grid} slug="photoshop" />
      <FeatureReport slug="photoshop" />
    </>,
  );
  const cards = view.getAllByRole("article").map((card) => within(card));
  const photo = cards.at(0),
    original = cards.at(1),
    third = cards.at(2);
  if (!photo || !original || !third) throw new Error("Incomplete comparison");
  // oracle-change: A decoder alone cannot supply an app timing link.
  for (const card of [photo, original, third]) {
    expect(card.queryByRole("link", { name: /Performance/ })).toBeNull();
  }
  // oracle-change: Compositor has no additional checklist here. All three use the core matrix.
  expect(photo.getByLabelText("Feature coverage grade").textContent).toBe("C");
  expect(
    view.getByText("Grading & pricing").closest("details")?.textContent,
  ).toContain("core features only");
  expect(original.getByLabelText("Feature coverage grade").textContent).toBe(
    "A",
  );
  expect(
    view
      .getByText("Additional features", { selector: "a" })
      .getAttribute("href"),
  ).toBe("#additional-features");
  const trigger = view.getByText("Additional features", {
    selector: "summary",
  });
  const disclosure = trigger.closest("details");
  if (!disclosure) throw new Error("Missing feature disclosure");
  expect(disclosure.open).toBe(false);
  fireEvent.click(trigger);
  expect(disclosure.open).toBe(true);
  expect(disclosure.querySelectorAll("li")).toHaveLength(19);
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

it("opens pricing and additional checks from the scorecard", () => {
  const grid = scoreGrid("photoshop");
  assert.isDefined(grid);
  const view = render(
    <>
      <GroupQuickReview group={grid} slug="photoshop" />
      <FeatureReport slug="photoshop" />
    </>,
  );
  for (const id of ["pricing", "additional-features"]) {
    const target = view.container.querySelector("details#" + id);
    const link = view.container.querySelector('a[href="#' + id + '"]');
    if (!link || !(target instanceof HTMLDetailsElement)) throw new Error(id);
    expect(target.open).toBe(false);
    fireEvent.click(link);
    expect(target.open).toBe(true);
  }
});

it("uses both sets of documented features for both products in a pair", () => {
  const view = render(
    <GroupQuickReview
      slug="lightroom"
      group={{
        apps: ["LightCraft", "Adobe Lightroom"],
        rows: Array.from({ length: 4 }, (_, i) => ({
          id: String(i),
          name: String(i),
          note: "",
          sources: [],
          values: [
            i === 3 ? "missing" : "verified",
            i === 3 ? "partial" : "verified",
          ],
        })),
      }}
    />,
  );
  // Core scores of 75% and 87.5% both start at B. The five documented extras
  // contribute 40% and 100%, respectively, at one quarter weight.
  expect(
    view
      .getAllByRole("article")
      .map(
        (card) =>
          within(card).getByLabelText("Feature coverage grade").textContent,
      ),
  ).toEqual(["C", "A"]);
});

it("does not borrow Zed’s VS Code grade when the Cursor study is absent", () => {
  const view = render(
    <GroupQuickReview
      slug="cursor"
      group={{
        apps: ["Cursor", "Zed"],
        rows: [
          {
            id: "open",
            name: "Open",
            values: ["verified", "verified"],
            note: "",
            sources: [],
          },
        ],
      }}
    />,
  );
  expect(view.getAllByText("No timing")).toHaveLength(2);
  expect(view.queryByRole("link", { name: /Performance/ })).toBeNull();
});
