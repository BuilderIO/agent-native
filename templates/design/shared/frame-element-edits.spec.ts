import { describe, expect, it } from "vitest";

import { changedFrameTargets } from "./frame-element-edits.js";

describe("changedFrameTargets", () => {
  it("reports a save that only added elements without node ids", () => {
    const before = '<main data-agent-native-node-id="m"></main>';
    const after = before.replace("</main>", "<section>New</section></main>");
    expect(changedFrameTargets(before, after)).toEqual(["|content"]);
  });

  it("counts whitespace inside pre but not formatting between elements", () => {
    expect(changedFrameTargets("<pre>a  b</pre>", "<pre>a b</pre>")).toEqual([
      "|content",
    ]);
    expect(
      changedFrameTargets("<p>a</p><p>b</p>", "<p>a</p>\n  <p>b</p>"),
    ).toEqual([]);
    expect(
      changedFrameTargets(
        "<span>a</span><span>b</span>",
        "<span>a</span> <span>b</span>",
      ),
    ).toEqual(["|content"]);
  });

  it("lists the edited element and style rule but not an untouched sibling", () => {
    const before =
      '<style>.a{color:red}</style><p data-agent-native-node-id="a">Hi</p><p data-agent-native-node-id="b">Yo</p>';
    const after =
      '<style>.a{color:blue}</style><p data-agent-native-node-id="a">Hey</p><p data-agent-native-node-id="b">Yo</p>';
    expect(changedFrameTargets(before, after).sort()).toEqual([
      ".a|color",
      "a",
    ]);
  });

  it("ignores a save that only stamps node ids", () => {
    expect(
      changedFrameTargets(
        "<p>Hi</p><p>Yo</p>",
        '<p data-agent-native-node-id="a">Hi</p><p data-agent-native-node-id="b">Yo</p>',
      ),
    ).toEqual([]);
  });

  it("sees a change to an earlier duplicate declaration", () => {
    const css = (a: string) => `<style>.a{color:${a}}.a{color:blue}</style>`;
    expect(changedFrameTargets(css("red"), css("green"))).toHaveLength(1);
  });
});
