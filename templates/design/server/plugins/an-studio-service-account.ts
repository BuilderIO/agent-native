import {
  registerAnStudioChatHooks,
  registerAnStudioServiceAccountRefresh,
} from "@agent-native/core/server";

import {
  addChatCredits,
  assertWithinCreditLimits,
} from "../lib/an-studio-limits.js";

export default function registerAnStudioServiceAccountRefreshPlugin() {
  registerAnStudioServiceAccountRefresh();
  registerAnStudioChatHooks({
    assertWithinLimits: assertWithinCreditLimits,
    recordCredits: addChatCredits,
  });
}
