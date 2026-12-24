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

  it("counts only the edited element, keeping the agent's change beside it", () => {
    const section = (heading: string, copy: string) =>
      `<!DOCTYPE html>\n<html><head></head><body><section data-agent-native-node-id="s"><h1 data-agent-native-node-id="h">${heading}</h1><p data-agent-native-node-id="p">${copy}</p></section></body></html>`;
    expect(
      mergeLocalEditOverNewerFrame({
        base: section("Title", "copy"),
        local: section("Mine", "copy"),
        newer: section("Agent", "agent copy"),
      }),
    ).toEqual({
      content: section("Mine", "agent copy"),
      replaced: [{ id: "h", label: "h1" }],
    });
  });
});
