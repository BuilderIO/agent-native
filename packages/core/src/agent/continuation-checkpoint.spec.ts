import { expect, it } from "vitest";

import type { EngineMessage } from "./engine/types.js";
import { appendContinuationCheckpoint } from "./production-agent.js";

it("keeps identical text when it arrived on a different attempt", () => {
  const messages: EngineMessage[] = [
    { role: "user", content: [{ type: "text", text: "go" }] },
    { role: "assistant", content: [{ type: "text", text: "Repeat " }] },
  ];
  const beforeAttempt = new Set(messages);
  appendContinuationCheckpoint(
    messages,
    [{ type: "text", text: "Repeat " }],
    beforeAttempt,
  );
  expect(messages).toHaveLength(3);
  expect(messages.at(-1)).toMatchObject({
    role: "assistant",
    content: [
      {
        type: "text",
        text: expect.stringContaining(
          "<interrupted-assistant-prefix>\nRepeat \n</interrupted-assistant-prefix>",
        ),
      },
    ],
  });
});
