import { describe, expect, it } from "vitest";

import { CONTEXT_LEAVE_OUT_ITEM_PATTERN } from "../agent/context-xray/leave-out.js";
import { CORE_CONTEXT_LEAVE_OUT_ITEMS } from "./context-xray.js";

describe("CORE_CONTEXT_LEAVE_OUT_ITEMS", () => {
  it("names the items core lets a chat leave out, in the form the store accepts", () => {
    expect(CORE_CONTEXT_LEAVE_OUT_ITEMS).toEqual({
      personalInstructions: "personal-instructions",
      memory: "memory",
    });
    for (const item of Object.values(CORE_CONTEXT_LEAVE_OUT_ITEMS)) {
      expect(item).toMatch(CONTEXT_LEAVE_OUT_ITEM_PATTERN);
    }
  });
});
