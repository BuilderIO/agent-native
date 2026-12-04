import { describe, expect, it } from "vitest";

import { splitAgentUserMessageMentions } from "./components.js";

describe("splitAgentUserMessageMentions", () => {
  it("takes the mentions out of the text, once each, in order", () => {
    expect(
      splitAgentUserMessageMentions(
        "what is on @[Calendar|app:calendar] today and check @[Mail|app:mail] too @[Calendar|app:calendar]",
      ),
    ).toEqual({
      mentions: [
        { label: "Calendar", icon: "app:calendar" },
        { label: "Mail", icon: "app:mail" },
      ],
      text: "what is on today and check too",
    });
  });

  it("keeps line breaks and leaves a bare @word alone", () => {
    expect(
      splitAgentUserMessageMentions("@[Docs|file] first\nemail @alice at 3pm"),
    ).toEqual({
      mentions: [{ label: "Docs", icon: "file" }],
      text: "first\nemail @alice at 3pm",
    });
  });

  it("leaves empty text when the message is only mentions", () => {
    expect(
      splitAgentUserMessageMentions("@[Mail|app:mail] @[Calendar|app:calendar]")
        .text,
    ).toBe("");
  });
});
