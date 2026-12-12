import { ActionContractError, defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { assertAgentsMayEditPagesText } from "./_document-agent-lock.js";
import {
  githubSyncSummary,
  readGitHubRowStatus,
  syncGitHubSource,
  takeGitHubFileVersion,
  waitForGitHubSync,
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
  applied: z.boolean(),
  pageStatus: z.enum(["synced", "taking-file", "conflicted", "not-linked"]),
  summary: z.string(),
});

export default defineAction({
  description:
    "Resolve a GitHub sync conflict on a page by taking the file's version from GitHub: the page's text, title and columns become the file's, dropping the edits that overlapped the push. The page's earlier text and title stay in its History; earlier column values don't. `applied` is false when a sync already running kept this one from taking the file, which the next sync then does. `pageStatus` is the page's state afterwards: `synced` when it took the file, `taking-file` while it waits for the next sync, `conflicted` when someone edited the page after the request (those edits stay, nothing is taken, and the page is held for a new choice; asking again on a waiting page keeps the first request's time), or `not-linked` when the file left the folder first.",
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
    const syncNow = () =>
      syncGitHubSource({
        sourceId: taken.sourceId,
        budgetMs: SYNC_BUDGET_MS,
        trigger: "manual",
        force: true,
      });
    let sync = await syncNow();
    if (sync.state === "busy") {
      await waitForGitHubSync(taken.sourceId, Date.now() + SYNC_BUDGET_MS);
      sync = await syncNow();
    }
    const pageStatus = await readGitHubRowStatus(documentId);
    const applied = pageStatus === "synced";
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
      applied,
      pageStatus,
      summary: applied
        ? `The page took GitHub's version. ${githubSyncSummary("The collection", sync)}`
        : pageStatus === "conflicted"
          ? "Someone edited the page after the request, so it kept those edits and took nothing from GitHub. It's held until someone chooses again."
          : pageStatus === "not-linked"
            ? "The page is no longer linked to a file in the GitHub folder, so there was nothing to take."
            : sync.state === "busy"
              ? "The page takes GitHub's version when the sync already running finishes."
              : `The page takes GitHub's version at the next sync, since this one didn't get to it. ${githubSyncSummary("The collection", sync)}`,
    };
  },
  changeResource: (_input, result) =>
    documentChangeResource(result.databaseDocumentId),
});
