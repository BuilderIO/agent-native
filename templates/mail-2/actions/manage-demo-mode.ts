import {
  demoModeChangeReveals,
  demoModeChangeSchema,
  demoModeSettingsSchema,
} from "@agent-native/toolkit/app/house/demo-mode";
import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { mailDemoModeStore } from "../server/lib/mail-demo-mode.js";

export default defineAction({
  description:
    'Turn Demo mode on or off and change what it hides. While it is on, Mail leaves sensitive conversations out of every list, search, conversation and agent read; nothing in the mailbox changes. Returns the current settings; call get-demo-mode to read them without changing anything. For "also hide anything from my accountant", find the address with search-mail-contacts and pass it in addAlwaysHide; if there is no address, use addInstruction. alwaysHide wins over a confidential marking, which wins over neverHide, which wins over the AI check. Turning it off, editing the instructions or loosening a list asks the user first. Never say how many conversations are hidden or what they are.',
  schema: demoModeChangeSchema,
  outputSchema: demoModeSettingsSchema,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  needsApproval: (change) => demoModeChangeReveals(change),
  approvalProof: "review-page",
  allowPersistentApproval: false,
  persistInBrowser: false,
  run: async (change) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to use Demo mode.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return mailDemoModeStore(ownerEmail).update(change);
  },
});
