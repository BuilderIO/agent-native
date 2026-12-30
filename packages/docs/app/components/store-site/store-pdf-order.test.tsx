import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, it } from "vitest";

it("offers the editable source and exports with the cover first and the draft removed", () => {
  // oracle-change: The checked Figma guide dropped the exercise that linked these. Other pages still use the files, so read them directly.
  function download(name: string) {
    return readFileSync(resolve("public/store-preview/samples", name));
  }
  // Each source frame has a distinct width. Read the exported PDF page boxes
  // to catch swapped sample files and a wrong selection with the right count.
  function widths(name: string) {
    const pdf = download(name).toString("latin1");
    return [...pdf.matchAll(/\/MediaBox\[0 0 (\d+) 228\]/g)].map((match) =>
      Number(match[1]),
    );
  }
  expect(widths("fieldwork-original.pdf")).toEqual([
    336, 337, 338, 339, 340, 341,
  ]);
  expect(widths("fieldwork-ordered.pdf")).toEqual([337, 336, 338, 339, 341]);
  expect(download("fieldwork.figcraft").includes("document.json")).toBe(true);
});
