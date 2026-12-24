// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { mergeLocalEditOverNewerFrame } from "./out-of-date-merge";

const page = (a: string, b: string) =>
  `<!DOCTYPE html>\n<html><head></head><body><p data-agent-native-node-id="a">${a}</p><p data-agent-native-node-id="b">${b}</p></body></html>`;

describe("mergeLocalEditOverNewerFrame", () => {
  it("keeps the local value where both sides changed a node and the agent's change elsewhere", () => {
    const merged = mergeLocalEditOverNewerFrame({
      base: page("one", "two"),
      local: page("mine", "two"),
      newer: page("agent", "three"),
    });
    expect(merged).toEqual({
      content: page("mine", "three"),
      replaced: [{ id: "a", label: "p" }],
    });
  });
});
