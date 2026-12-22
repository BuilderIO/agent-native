// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { StoreTrial } from "./store-trials";

afterEach(cleanup);

// Serve the real sample file, not the thumbnail or a missing public asset.
it.each([
  // oracle-change: Readers now use a real DOCX to test tracked table edits.
  ["word", "DOCX", "PK\x03\x04"],
  ["photoshop", "PSD", "8BPS"],
  ["illustrator", "SVG", "<svg "],
])("offers a usable %s practice file", (slug, format, signature) => {
  render(<StoreTrial slug={slug} />);
  const link = screen.getByRole("link", { name: new RegExp(format) });
  expect(link.hasAttribute("download")).toBe(true);
  const file = readFileSync(resolve("public", "." + link.getAttribute("href")));
  expect(file.subarray(0, signature.length).toString()).toBe(signature);
  const image = screen.getByRole("img");
  expect(
    readFileSync(resolve("public", "." + image.getAttribute("src"))).length,
  ).toBeGreaterThan(0);
});

it("offers a single scan and a separate two-page comparison for Acrobat", () => {
  render(<StoreTrial slug="acrobat" />);
  // oracle-change: The scan and the matching pair must download distinct PDFs.
  for (const [name, pages] of [
    [/scanned invoice/, 1],
    [/matching pages/, 2],
  ] as const) {
    const link = screen.getByRole("link", { name });
    expect(link.hasAttribute("download")).toBe(true);
    const file = readFileSync(
      resolve("public", "." + link.getAttribute("href")),
      "latin1",
    );
    expect(file.startsWith("%PDF-")).toBe(true);
    expect(file.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages);
  }
  const image = screen.getByRole("img");
  expect(
    readFileSync(resolve("public", "." + image.getAttribute("src"))).length,
  ).toBeGreaterThan(0);
});

it.each(["lightroom"])(
  "shows a concrete %s exercise with its own product capture",
  (slug) => {
    render(<StoreTrial slug={slug} />);
    const src = screen.getByRole("img").getAttribute("src");
    // oracle-change: The exercise now uses a guest capture and both original photos.
    expect(src).toBe("/store-preview/samples/lightcraft-compare.png");
    for (const frame of ["Upright shot", "Angled shot"]) {
      const link = screen.getByRole("link", { name: new RegExp(frame) });
      expect(link.hasAttribute("download")).toBe(true);
      const file = readFileSync(
        resolve("public", "." + link.getAttribute("href")),
      );
      expect(file.readUInt16BE(0)).toBe(0xffd8);
    }
    expect(readFileSync(resolve("public", "." + src)).length).toBeGreaterThan(
      0,
    );
  },
);
