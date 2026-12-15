import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { GOOGLE_SUITE_PROVIDER_IDS } from "../../connections/google-suite.js";
import { listGoogleAccountSummaries } from "../google-account.js";

const serviceSchema = z.object({
  providerId: z.enum(GOOGLE_SUITE_PROVIDER_IDS),
  label: z.string(),
  state: z.enum(["connected", "needs_access", "needs_reconnect"]),
  missingScopes: z.array(z.string()),
});

const resultSchema = z.object({
  accounts: z.array(
    z.object({
      accountId: z.string(),
      displayName: z.string().nullable(),
      services: z.array(serviceSchema),
    }),
  ),
});

type ListGoogleAccountsResult = z.infer<typeof resultSchema>;

export default defineAction({
  description:
    'List the Google accounts the current user connected and, for each, whether Gmail, Google Calendar, and Google Drive are ready ("connected"), need more access granted on the same account ("needs_access"), or need the account reconnected ("needs_reconnect"). One Google account serves every app, so check here before asking the user to connect Google again; for "needs_access" open the provider connect flow for that account instead of a new sign-in. Never returns tokens.',
  schema: z.object({
    providers: z
      .array(z.enum(GOOGLE_SUITE_PROVIDER_IDS))
      .optional()
      .describe("Only report these services. Defaults to all three."),
  }),
  outputSchema: resultSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false,
  run: async (args, ctx): Promise<ListGoogleAccountsResult> => {
    const email =
      ctx?.userEmail?.trim() ||
      fail("Listing Google accounts needs a signed-in user.", {
        errorCode: "user_required",
        statusCode: 401,
      });
    const only = args.providers;
    const accounts = await listGoogleAccountSummaries(email);
    return {
      accounts: accounts.map((account) => ({
        ...account,
        services: only
          ? account.services.filter((service) =>
              only.includes(service.providerId),
            )
          : account.services,
      })),
    };
  },
});
