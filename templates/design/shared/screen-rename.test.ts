import { describe, expect, it } from "vitest";

import { renameFilenamePreservingExtension } from "./screen-rename.js";

describe("renameFilenamePreservingExtension", () => {
  it("appends the current extension to a plain name", () => {
    expect(renameFilenamePreservingExtension("about.html", "Landing")).toBe(
      "Landing.html",
    );
  });

  it("keeps the current extension when the typed name already has it", () => {
    expect(renameFilenamePreservingExtension("about.html", "home.html")).toBe(
      "home.html",
    );
  });

  it("normalizes a typed extension to the current extension's case", () => {
    expect(
      renameFilenamePreservingExtension("about.html", "Landing.HTML"),
    ).toBe("Landing.html");
  });

  it("keeps the current filename when the typed name is only the extension", () => {
    expect(renameFilenamePreservingExtension("about.html", ".html")).toBe(
      "about.html",
    );
    expect(renameFilenamePreservingExtension("about.html", "  .HTML  ")).toBe(
      "about.html",
    );
  });

  it("keeps the current filename for a blank name", () => {
    expect(renameFilenamePreservingExtension("about.html", "   ")).toBe(
      "about.html",
    );
  });
});
