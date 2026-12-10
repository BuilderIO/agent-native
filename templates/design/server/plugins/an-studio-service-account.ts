import { registerAnStudioChatHooks } from "@agent-native/core/server";

import {
  addChatCredits,
  assertWithinCreditLimits,
} from "../lib/an-studio-limits.js";

export default function registerAnStudioChatHooksPlugin() {
  registerAnStudioChatHooks({
    assertWithinLimits: assertWithinCreditLimits,
    recordCredits: addChatCredits,
  });
}
