import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { buildDeepLink } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { lockPagesAndAssertAgentsMayEditText } from "./_document-agent-lock.js";

const booleanArg = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return value;
}, z.boolean());

export default defineAction({
  changeResource: (input) => documentChangeResource(input.id),
  retrySafe: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  description:
    "Set whether a page uses the window's full width. Off, the default, keeps text in a reading-width column; on, its text and tables use the page's whole width. It's saved on the page, so everyone who opens it sees the same layout. The page's ••• menu has the same Full width switch.",
  schema: z.object({
    id: z.string().describe("Document ID"),
    fullWidth: booleanArg.describe(
      "true widens the page to the window's full width; false brings back the reading-width column.",
    ),
  }),
  outputSchema: z.object({
    ok: z.literal(true),
    id: z.string(),
    fullWidth: z.boolean(),
    deepLink: z.string(),
  }),
  run: async ({ id, fullWidth }, ctx) => {
    await assertAccess("document", id, "editor");

    const updated = await getDb().transaction(async (tx) => {
      await lockPagesAndAssertAgentsMayEditText(
        tx as unknown as ReturnType<typeof getDb>,
        [id],
        ctx,
      );
      return tx
        .update(schema.documents)
        .set({ fullWidth: fullWidth ? 1 : 0 })
        .where(
          and(eq(schema.documents.id, id), isNull(schema.documents.trashedAt)),
        )
        .returning({ id: schema.documents.id });
    });
    if (updated.length === 0) {
      throw new ActionContractError("Document not found.", {
        errorCode: "DOCUMENT_NOT_FOUND",
        statusCode: 404,
      });
    }

    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      ok: true as const,
      id,
      fullWidth,
      deepLink: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId: id },
      }),
    };
  },
});
