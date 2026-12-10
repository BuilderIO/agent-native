import { describe, expect, it } from "vitest";

import {
  AGENT_RESOURCE_PACK_MESSAGES,
  agentResourcePackMessagesForLocale,
} from "./agent-resources-messages.js";

const englishEntries = Object.entries(AGENT_RESOURCE_PACK_MESSAGES["en-US"]);

describe("agent resource translations", () => {
  it.each(Object.entries(AGENT_RESOURCE_PACK_MESSAGES))(
    "fills every string in %s and keeps its placeholders",
    (_locale, messages) => {
      expect(Object.keys(messages)).toEqual(englishEntries.map(([key]) => key));
      Object.values(messages).forEach((value, index) => {
        expect(value.trim()).not.toBe("");
        const english = englishEntries[index]?.[1] ?? "";
        for (const placeholder of english.match(/\{\{\w+\}\}/g) ?? []) {
          expect(value).toContain(placeholder);
        }
      });
    },
  );

  it("names the skill in the switch hint and the / menu hint", () => {
    const english = agentResourcePackMessagesForLocale("en-US");
    expect(english.useAutomatically).toBe("Use automatically");
    expect(english.useAutomaticallyHint).toContain("/{{name}}");
    expect(english.slashMenuHint).toBe("Show /{{name}} in the / menu");
  });
});
