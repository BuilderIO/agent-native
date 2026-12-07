import { describe, expect, it } from "vitest";

import {
  chatTitleSourceText,
  fallbackChatTitle,
} from "./fallback-chat-title.js";

// oracle-change: removed replays of core context-stripping edge cases (nested marker, lookalike tags, encoded producer); packages/core/src/shared/agent-chat-context.spec.ts owns stripAgentChatContextFromMessage

describe("fallbackChatTitle", () => {
  it("strips inline legacy context whether it is closed or unclosed", () => {
    expect(fallbackChatTitle("Plan <context>private</context> next")).toBe(
      "Plan next",
    );
    expect(fallbackChatTitle("Plan <context>private remainder")).toBe("Plan");
  });
});

describe("chatTitleSourceText", () => {
  it("takes app tags out of the text and leaves other mentions", () => {
    expect(
      chatTitleSourceText(
        "@[Calendar|app:calendar] what is on today and check @[Mail|app:mail] too",
      ),
    ).toBe("what is on today and check too");
    expect(chatTitleSourceText("summarize @[notes.md|file]")).toBe(
      "summarize @[notes.md|file]",
    );
  });

  it("uses the app names when the message is only app tags", () => {
    expect(
      chatTitleSourceText(
        "@[Calendar|app:calendar] @[Mail|app:mail] @[Calendar|app:calendar]",
      ),
    ).toBe("Calendar, Mail");
  });
});
