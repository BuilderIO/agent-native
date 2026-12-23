import { describe, expect, it } from "vitest";

import { findReferenceSkinViolations } from "./guard-no-reference-skin.js";

describe("no reference skin guard", () => {
  it("rejects reference skin files and references", () => {
    expect(
      findReferenceSkinViolations([
        { path: "templates/x/app/skins/reference/theme.css", text: "" },
        { path: "templates/x/app/a.ts", text: 'import "@/skins/reference/a"' },
        {
          path: "templates/x/vite.config.ts",
          text: "import './reference-skin.ts'",
        },
        {
          path: "templates/x/b.ts",
          text: "AGENT_NATIVE_INCLUDE_REFERENCE_SKIN",
        },
      ]),
    ).toEqual([
      "templates/x/app/skins/reference/theme.css",
      "templates/x/app/a.ts:1",
      "templates/x/vite.config.ts:1",
      "templates/x/b.ts:1",
    ]);
  });

  it("allows House-only files", () => {
    expect(
      findReferenceSkinViolations([
        { path: "templates/x/app/global.css", text: "@import 'tailwindcss';" },
      ]),
    ).toEqual([]);
  });
});
