import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { readSignatureMap } from "../server/lib/mail-account-signatures.js";

const MAIL_ACCOUNT_SIGNATURES_KEY = "mail-2.account-signatures";

const mailAccountSignaturesSchema = z.record(z.string(), z.string());

export default defineAction({
  description:
    "Read the signed-in user's saved per-account signatures, keyed by the connected account's email address. Pass accountId to also get that account's signature as `signature` (empty string when none is saved).",
  schema: z.object({ accountId: z.string().min(1).max(320).optional() }),
  outputSchema: z.object({
    signatures: mailAccountSignaturesSchema,
    signature: z.string().optional(),
  }),
  readOnly: true,
  agentTool: true,
  mcpTool: false, // an in-app setting read by the open screen
  run: async ({ accountId }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to view signatures.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const stored = await getUserSetting(email, MAIL_ACCOUNT_SIGNATURES_KEY);
    const signatures = readSignatureMap(stored);
    if (accountId === undefined) return { signatures };
    const wanted = accountId.trim().toLowerCase();
    const match = Object.entries(signatures).find(
      ([key]) => key.trim().toLowerCase() === wanted,
    );
    return { signatures, signature: match?.[1] ?? "" };
  },
});
