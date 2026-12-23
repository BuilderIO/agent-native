// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { fileTableMarkdown } from "./guides/markdown";
import { Credits, FileCompatibility } from "./store-guide-parts";
import { InterfaceGallery } from "./store-interface-gallery";

afterEach(cleanup);

it("links each credited work and its license", () => {
  const view = render(
    <Credits
      items={[
        { text: "Heath: Kees, CC BY 4.0", href: "/photo", license: "/by-4" },
        { text: "Icons: Ada", href: "/icons", license: "MIT" },
        { text: "Clips were trimmed." },
      ]}
    />,
  );
  expect(view.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
    [
      "Heath: Kees, CC BY 4.0 · License",
      "Icons: Ada · MIT",
      "Clips were trimmed.",
    ],
  );
  expect(
    view.getAllByRole("link").map((item) => item.getAttribute("href")),
  ).toEqual(["/photo", "/by-4", "/icons"]);
});

it("credits a picture’s author instead of calling it a publisher image", () => {
  const credit = { text: "Kees, CC BY-SA 4.0", href: "/photo", license: "/by" };
  const slide = { src: "/a.webp", alt: "A heath", caption: "A heath." };
  const view = render(
    <InterfaceGallery slides={[{ ...slide, source: "/photo", credit }]} />,
  );
  // oracle-change: The label now says "Publisher image", because some of these pictures are illustrations.
  expect(view.queryByText("Publisher image")).toBeNull();
  expect(
    view.getByRole("link", { name: "Kees, CC BY-SA 4.0" }).getAttribute("href"),
  ).toBe("/photo");
  expect(view.getByRole("link", { name: "License" })).toBeTruthy();
});

it("shows how each app did with the test files, before the text", () => {
  const table = {
    columns: ["Opens", "Looks right"],
    graded: 1,
    rows: [
      { app: "LibreOffice Calc", cells: [14, 0] },
      { app: "Univer Sheets", note: "Can’t open them." },
    ],
    caption: "Out of 20.",
  };
  const view = render(
    <FileCompatibility
      heading="Do files survive?"
      table={table}
      body="Some do."
      evidence={{ label: "Results", href: "/results" }}
    />,
  );
  const shown = view.getByRole("table");
  const rows = within(shown).getAllByRole("row").slice(1);
  expect(rows.map((row) => row.textContent)).toEqual([
    "LibreOffice CalcOpens14Looks right0",
    "Univer SheetsCan’t open them.",
  ]);
  expect(
    shown.compareDocumentPosition(view.getByText("Some do.")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(fileTableMarkdown(table).split("\n")).toEqual([
    "| App | Opens | Looks right |",
    "| --- | --- | --- |",
    "| LibreOffice Calc | 14 | 0 |",
    "| Univer Sheets | Can’t open them. |  |",
    "",
    "Out of 20.",
  ]);
});
