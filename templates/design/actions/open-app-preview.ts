import { defineAction, fail } from "@agent-native/core/action";
import {
  ensureFusionContainer,
  isFusionDevServerServing,
} from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { assertPreviewInvite } from "../server/lib/app-preview-access.js";
import { APP_STARTING_MESSAGE } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  description:
    "Open a shared app preview for an invited person: wake the frozen copy " +
    "and return the address to show, or that it is still starting.",
  schema: z.object({
    designId: z.string(),
    previewId: z.string(),
  }),
  outputSchema: z.object({
    status: z.enum(["starting", "ready", "error"]),
    url: z.string().optional(),
    appSession: z.string().optional(),
    expiresAt: z.number().optional(),
    message: z.string().optional(),
  }),
  run: async ({ designId, previewId }) => {
    await requireAnStudio();
    await assertPreviewInvite(designId);

    const previews = await getDb()
      .select({
        projectId: schema.designAppPreviews.projectId,
        branchName: schema.designAppPreviews.branchName,
      })
      .from(schema.designAppPreviews)
      .where(
        and(
          eq(schema.designAppPreviews.id, previewId),
          eq(schema.designAppPreviews.designId, designId),
        ),
      )
      .limit(1);
    if (previews.length === 0) {
      fail("Preview not found", { errorCode: "not_found", statusCode: 404 });
    }

    const result = await ensureFusionContainer(previews[0]);
    if (result.status === "error") {
      return { status: "error" as const, message: result.message };
    }
    if (result.status === "provisioning" || !result.url) {
      return {
        status: "starting" as const,
        message: result.message ?? APP_STARTING_MESSAGE,
      };
    }
    if (!result.appSession && !(await isFusionDevServerServing(result.url))) {
      return { status: "starting" as const, message: APP_STARTING_MESSAGE };
    }
    return {
      status: "ready" as const,
      url: result.url,
      appSession: result.appSession,
      expiresAt: result.expiresAt,
    };
  },
});
