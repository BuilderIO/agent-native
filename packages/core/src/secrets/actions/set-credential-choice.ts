import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import {
  credentialChoiceName,
  holdsCredential,
  writeCredentialChoice,
} from "../../server/credential-read-order.js";

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    'Choose which credential the caller runs on when they saved their own key and the organization has one with the same name. "shared" runs on the organization\'s and keeps the caller\'s own as the fallback when the organization has none; "personal" runs on their own first, the default. Nothing is deleted, so the other choice works again at once. Applies to the caller only, in the active organization. Pass a stored key name from list-api-keys or list-model-providers; any Builder.io connection key switches the whole connection. "Restrict personal API keys" still applies to members whatever they choose.',
  schema: z.object({
    key: z.string().min(1).describe('Stored key name, e.g. "OPENAI_API_KEY".'),
    use: z
      .enum(["personal", "shared"])
      .describe(
        '"shared" runs on the organization\'s credential; "personal" runs on the caller\'s own.',
      ),
  }),
  outputSchema: z.object({
    key: z.string(),
    use: z.enum(["personal", "shared"]),
  }),
  http: { method: "POST" },
  audit: {
    target: (args) => ({
      type: "credential-choice",
      id: credentialChoiceName(args.key),
      visibility: "private" as const,
    }),
    summary: (args) =>
      args.use === "shared"
        ? `Chose the organization's ${args.key}`
        : `Chose their own ${args.key}`,
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
    idempotentHint: true,
  },
  mcpTool: false,
  run: async (args, ctx) => {
    const email = ctx?.userEmail?.trim();
    if (!email) fail("Not authenticated.", { statusCode: 401 });
    const orgId = ctx?.orgId?.trim();
    if (!orgId) {
      fail("Select an organization to choose its credentials.", {
        statusCode: 400,
      });
    }
    if (!(await holdsCredential({ email, orgId, key: args.key }))) {
      fail(
        `Neither you nor this organization saved a credential named ${args.key}.`,
        { statusCode: 400 },
      );
    }
    await writeCredentialChoice({ email, orgId, key: args.key, use: args.use });
    return { key: credentialChoiceName(args.key), use: args.use };
  },
});
