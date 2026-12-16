import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatOutputTail, OUTPUT_TAIL_CHARS } from "./qa-deploy-paths-lib.ts";

describe("formatOutputTail", () => {
  it("includes trimmed output on its own line", () => {
    assert.equal(formatOutputTail("\n  build failed\n\n"), "\nbuild failed");
  });

  it("keeps only the end of output longer than the cap", () => {
    const tail = formatOutputTail(
      `head-marker${"x".repeat(OUTPUT_TAIL_CHARS)}end`,
    );
    assert.equal(tail.length, OUTPUT_TAIL_CHARS + 1);
    assert.ok(tail.endsWith("xend"));
    assert.ok(!tail.includes("head-marker"));
  });

  it("adds nothing for empty or whitespace-only output", () => {
    assert.equal(formatOutputTail(""), "");
    assert.equal(formatOutputTail(" \n\t "), "");
  });
});
