import { defineAction, fail } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { connectWikiLinksTo } from "../server/lib/connect-wiki-links.js";
import { givenPageNames } from "../server/lib/wiki-link-targets.js";
import { assertDocumentMutationAccess } from "./_document-mutation-access.js";

export default defineAction({
  description:
    "Set the other names a page answers to in [[wiki links]], such as the file name it came from (without .md) or its aliases, replacing the names recorded before; [] clears them. Its title always counts. Greyed links to one of these names in the page's workspace connect to it when no other page answers to that name. Returns the names now recorded, and how many links in how many pages connected.",
  mcpTool: true,
  searchHints: ["wiki link aliases", "page file name", "obsidian aliases"],
  schema: z
    .object({
      id: z.string().min(1).describe("The page's document ID."),
      names: z
        .array(z.string().trim().min(1).max(500))
        .max(50)
        .describe("Every other name the page answers to."),
    })
    .strict(),
  outputSchema: z.object({
    names: z.array(z.string()),
    connected: z.object({
      pages: z.number().int().nonnegative(),
      links: z.number().int().nonnegative(),
    }),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ id, names }, ctx) => {
    const access = await assertDocumentMutationAccess(id, "editor");
    const page = access.resource as {
      spaceId?: string | null;
      trashedAt?: string | null;
    };
    if (page.trashedAt) {
      fail("Restore the page from Trash before naming it.", {
        errorCode: "DOCUMENT_TRASHED",
        statusCode: 409,
      });
    }
    const rows = givenPageNames(id, names);
    await getDb().transaction(async (tx) => {
      await tx
        .delete(schema.pageNames)
        .where(eq(schema.pageNames.documentId, id));
      if (rows.length) await tx.insert(schema.pageNames).values(rows);
    });
    const connected = await connectWikiLinksTo({
      ctx,
      spaceId: page.spaceId ?? null,
      documentIds: [id],
    });
    if (connected.pages) {
      await writeAppState("refresh-signal", { ts: Date.now() });
    }
    return { names: rows.map((row) => row.name), connected };
  },
});
