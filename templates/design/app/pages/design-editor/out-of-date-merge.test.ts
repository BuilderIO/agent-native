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

  it("keeps what only the newer frame has through a rename, and refuses to drop its new child", () => {
    const frame = (inner: string) =>
      `<!DOCTYPE html>\n<html><head></head><body>${inner}</body></html>`;
    const node = (tag: string, attrs: string, text: string) =>
      frame(`<${tag} data-agent-native-node-id="a"${attrs}>${text}</${tag}>`);
    expect(
      mergeLocalEditOverNewerFrame({
        base: node("p", "", "hi"),
        local: node("h2", "", "hi"),
        newer: node("p", ' title="agent"', "hi"),
      }),
    ).toEqual({ content: node("h2", ' title="agent"', "hi"), replaced: [] });
    expect(
      mergeLocalEditOverNewerFrame({
        base: node("div", "", "hi"),
        local: node("div", "", "mine"),
        newer: node("div", "", 'hi<b data-agent-native-node-id="n">new</b>'),
      }),
    ).toEqual({ blocked: "newer-change" });
  });
});
