// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { collectPageDiagnostics } from "./page-diagnostics.js";

describe("page diagnostics targets", () => {
  it("reports each requested target once, as missing when no element carries it", () => {
    document.body.innerHTML = "";
    const { targets } = collectPageDiagnostics(["hero", "cta", "hero"]);
    expect(targets).toEqual([
      { nodeId: "hero", status: "missing", bounds: null },
      { nodeId: "cta", status: "missing", bounds: null },
    ]);
  });
});
