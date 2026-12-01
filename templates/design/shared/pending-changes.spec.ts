import { describe, expect, it } from "vitest";

import { diffFrameAgainstCapture } from "./pending-changes";

const anchor = { file: "src/Card.tsx", line: 4, column: 6 };
const capture = {
  html: '<h1 data-agent-native-node-id="a" style="color: red">Hi</h1><p data-agent-native-node-id="b">Body</p>',
  elements: { a: { anchor } },
};

describe("diffFrameAgainstCapture", () => {
  it("lists edited text and styles against the capture", () => {
    const changes = diffFrameAgainstCapture(
      {
        id: "f1",
        html: '<h1 data-agent-native-node-id="a" style="color: blue; margin: 4px">Hello</h1><p data-agent-native-node-id="b">Body</p>',
      },
      capture,
    );
    expect(changes.map((c) => [c.property, c.before, c.after])).toEqual([
      ["text", "Hi", "Hello"],
      ["color", "red", "blue"],
      ["margin", "", "4px"],
    ]);
  });

  it("is empty once an edit is undone, and skips elements with no code location", () => {
    expect(
      diffFrameAgainstCapture({ id: "f1", html: capture.html }, capture),
    ).toEqual([]);
    expect(
      diffFrameAgainstCapture(
        {
          id: "f1",
          html: '<h1 data-agent-native-node-id="a" style="color: red">Hi</h1><p data-agent-native-node-id="b">Changed</p>',
        },
        capture,
      ),
    ).toEqual([]);
  });
});
