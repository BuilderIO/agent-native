import { ActionContractError, defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { assertAgentsMayEditPagesText } from "./_document-agent-lock.js";
import {
  githubSyncSummary,
  syncGitHubSource,
  takeGitHubFileVersion,
} from "./_github-source.js";

const SYNC_BUDGET_MS = 20_000;

const resolveGitHubSyncConflictSchema = z
  .object({
    documentId: z
      .string()
      .min(1)
      .describe(
        "Exact ID of a page in a collection linked to a GitHub folder, held back because a push changed what people had edited",
      ),
  })
  .strict();

const resolveGitHubSyncConflictOutput = z.object({
  documentId: z.string(),
  databaseDocumentId: z.string(),
  syncState: z.enum(["unchanged", "synced", "partial", "busy", "error"]),
  summary: z.string(),
});

export default defineAction({
  description:
    "Resolve a GitHub sync conflict on a page by taking the file's version from GitHub: the page's text, title and columns become the file's, dropping the edits that overlapped the push. The dropped edits stay in the page's History.",
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  agentInputSchema: resolveGitHubSyncConflictSchema,
  schema: resolveGitHubSyncConflictSchema,
  outputSchema: resolveGitHubSyncConflictOutput,
  http: { method: "POST" },
  run: async ({ documentId }, ctx) => {
    await assertAccess("document", documentId, "editor");
    await assertAgentsMayEditPagesText(getDb(), [documentId], ctx);
    const taken = await takeGitHubFileVersion(documentId);
    if (taken.status === "not-linked") {
      throw new ActionContractError(
        "This page isn't in a collection linked to a GitHub folder.",
        { errorCode: "NOT_GITHUB_LINKED", statusCode: 409 },
      );
    }
    if (taken.status === "no-conflict") {
      throw new ActionContractError(
        "This page has no conflict with its GitHub file.",
        { errorCode: "NO_GITHUB_CONFLICT", statusCode: 409 },
      );
    }
    const sync = await syncGitHubSource({
      sourceId: taken.sourceId,
      budgetMs: SYNC_BUDGET_MS,
      trigger: "manual",
      force: true,
    });
    await writeAppState("refresh-signal", { ts: Date.now() }).catch(
      (error: unknown) => {
        console.warn(
          "[github-source] refresh signal failed:",
          error instanceof Error ? error.message : String(error),
        );
      },
    );
    return {
      documentId,
      databaseDocumentId: taken.databaseDocumentId,
      syncState: sync.state,
      summary:
        sync.state === "busy"
          ? "The page takes GitHub's version when the sync already running gets to it."
          : `The page takes GitHub's version. ${githubSyncSummary("The collection", sync)}`,
    };
  },
  changeResource: (_input, result) =>
    documentChangeResource(result.databaseDocumentId),
});
