// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { StoreTrial } from "./store-trials";

afterEach(cleanup);

// Serve the real sample file, not the thumbnail or a missing public asset.
it.each([["photoshop", "PSD", "8BPS"]])(
  "offers a usable %s practice file",
  (slug, format, signature) => {
    render(<StoreTrial slug={slug} />);
    const link = screen.getByRole("link", { name: new RegExp(format) });
    expect(link.hasAttribute("download")).toBe(true);
    const file = readFileSync(
      resolve("public", "." + link.getAttribute("href")),
    );
    expect(file.subarray(0, signature.length).toString()).toBe(signature);
    const image = screen.getByRole("img");
    expect(
      readFileSync(resolve("public", "." + image.getAttribute("src"))).length,
    ).toBeGreaterThan(0);
  },
);

// oracle-change: The checked Acrobat, Word, Lightroom and Illustrator guides replaced their old exercises and practice files.
it.each(["acrobat", "word", "lightroom", "illustrator"])(
  "leaves the old exercise off the %s guide, which has its own page file",
  (slug) => {
    const { container } = render(<StoreTrial slug={slug} />);
    expect(container.innerHTML).toBe("");
  },
);
