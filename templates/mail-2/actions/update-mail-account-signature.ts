import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { readSignatureMap } from "../server/lib/mail-account-signatures.js";

const MAIL_ACCOUNT_SIGNATURES_KEY = "mail-2.account-signatures";
const mailAccountSignaturesSchema = z.record(z.string(), z.string());

export default defineAction({
  description:
    "Save the signature for one connected account, keyed by its email address. Saving an empty signature removes it (no signature saved).",
  schema: z.object({
    accountId: z.string().min(1).max(320),
    signature: z.string().max(10_000),
  }),
  outputSchema: z.object({ signatures: mailAccountSignaturesSchema }),
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountId, signature }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change signatures.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const updated = await mutateUserSetting(
      email,
      MAIL_ACCOUNT_SIGNATURES_KEY,
      (current) => {
        const next: Record<string, string> = {};
        for (const [key, value] of Object.entries(readSignatureMap(current)))
          next[key.trim().toLowerCase()] = value;
        const key = accountId.trim().toLowerCase();
        if (signature.trim() === "") delete next[key];
        else next[key] = signature;
        return next;
      },
    );
    return { signatures: readSignatureMap(updated) };
  },
});
