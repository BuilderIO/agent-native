import { describe, expect, it } from "vitest";

import { restoreUserEdits } from "./frame-element-edits";

const page = (a: string, b: string) =>
  `<html><body><p data-agent-native-node-id="a" style="color: ${a}">A</p><p data-agent-native-node-id="b" style="color: ${b}">B</p></body></html>`;

describe("restoreUserEdits", () => {
  it("keeps a user-touched element and applies the agent's change to its sibling", () => {
    const { content, skipped } = restoreUserEdits(
      page("red", "red"),
      page("blue", "blue"),
      new Set(["a"]),
    );
    expect(content).toContain('node-id="a" style="color: red"');
    expect(content).toContain('node-id="b" style="color: blue"');
    expect(skipped.map((s) => s.target)).toEqual(["a"]);
  });
});
