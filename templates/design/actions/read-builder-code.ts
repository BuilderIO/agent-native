import { defineAction, fail } from "@agent-native/core/action";
import {
  BuilderBranchFilesError,
  readBuilderBranchFiles,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import type { schema } from "../server/db/index.js";
import "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { withOwnerBuilderAccess } from "../server/lib/owner-access.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  http: { method: "GET" },
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Read the code of a full-app design's draft, read-only. Without `path`, " +
    "lists the files; with `path`, returns that file's text. Only available " +
    "while the agent is idle and its work is saved.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    path: z.string().optional().describe("A file path from the list."),
  }),
  outputSchema: z.object({
    files: z.array(z.object({ path: z.string(), size: z.number() })),
    skipped: z.array(
      z.object({ path: z.string(), reason: z.enum(["symlink", "too_large"]) }),
    ),
    file: z
      .object({ path: z.string(), content: z.string().nullable() })
      .optional(),
  }),
  run: async ({ designId, path }) => {
    await requireAnStudio(designId);
    const access = await assertAccess("design", designId, "viewer");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no app code to show.", {
        errorCode: "builder_app_missing",
        statusCode: 412,
      });
    }

    let snapshot: Awaited<ReturnType<typeof readBuilderBranchFiles>>;
    try {
      snapshot = await withOwnerBuilderAccess(
        designId,
        () =>
          readBuilderBranchFiles({
            projectId: fusionApp.projectId,
            branchName: fusionApp.branchName,
            appPath: ".",
          }),
        { minRole: "viewer" },
      );
    } catch (error) {
      const notReady =
        error instanceof BuilderBranchFilesError &&
        (error.code === "unverified" || error.code === "unavailable");
      fail(
        notReady
          ? "The code isn't available while the agent is working. Try again when it finishes."
          : failureMessage(error),
        {
          errorCode: notReady ? "code_unavailable" : "fusion_code_read_failed",
          statusCode: notReady ? 409 : 502,
        },
      );
    }

    const files = snapshot.files.map((f) => ({
      path: f.path,
      size: f.content.byteLength,
    }));
    const base = { files, skipped: snapshot.skipped };
    if (path === undefined) return base;

    const match = snapshot.files.find((f) => f.path === path);
    if (!match) {
      fail("File not found", { errorCode: "not_found", statusCode: 404 });
    }
    let content: string | null;
    try {
      content = new TextDecoder("utf-8", { fatal: true }).decode(match.content);
    } catch {
      content = null;
    }
    return { ...base, file: { path, content } };
  },
});
