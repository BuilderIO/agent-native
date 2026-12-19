// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render } from "@testing-library/react";
import { expect, it } from "vitest";

import { StoreTrial } from "./store-trials";

it("offers the editable source and exports with the cover first and the draft removed", () => {
  const { getByRole } = render(<StoreTrial slug="figma" />);
  function download(name: string) {
    const link = getByRole("link", { name });
    expect(link.hasAttribute("download")).toBe(true);
    const href = link.getAttribute("href");
    if (!href?.startsWith("/store-preview/samples/"))
      throw new Error("Missing sample link");
    return readFileSync(resolve("public", href.slice(1)));
  }
  // Each source frame has a distinct width. Read the exported PDF page boxes
  // to catch swapped sample files and a wrong selection with the right count.
  function widths(name: string) {
    const pdf = download(name).toString("latin1");
    return [...pdf.matchAll(/\/MediaBox\[0 0 (\d+) 228\]/g)].map((match) =>
      Number(match[1]),
    );
  }
  expect(widths("Six-page PDF")).toEqual([336, 337, 338, 339, 340, 341]);
  expect(widths("Client PDF")).toEqual([337, 336, 338, 339, 341]);
  expect(download("FigCraft file").includes("document.json")).toBe(true);
});
