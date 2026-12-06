import {
  defineAction,
  embedApp,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core";
import {
  signShortLivedToken,
  buildDeepLink,
  getAppProductionUrl,
  getRequestContext,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import {
  buildCodingHandoffPrompt,
  buildHandoffZipUrl,
  buildRawHandoffUrl,
  normalizeHandoffFormat,
  normalizeHandoffOrigin,
} from "../server/lib/coding-handoff.js";
import {
  trackDesignExported,
  withDesignExportFailureTracking,
} from "../server/lib/design-export-tracking.js";
import { buildDesignSnapshot } from "../server/lib/design-snapshot.js";
import { isBoardFile } from "../shared/board-file.js";
import "../server/db/index.js";

const HANDOFF_TTL_SECONDS = 7 * 24 * 60 * 60;

function designDeepLink(designId: string): string {
  return buildDeepLink({
    app: "design",
    view: "editor",
    params: { designId },
  });
}

export default defineAction({
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  description:
    "Turn a design into code: create an agent handoff for a design project. " +
    "Returns tokenized raw and ZIP URLs external agents can fetch, plus a " +
    "ready-to-copy prompt. The bundle reflects the design's CURRENT " +
    "state — live editor (collab) content plus the user's applied visual " +
    "tweaks resolved into the HTML :root — so the generated code matches the " +
    "tuned design, not the original generated tokens. This is the canonical " +
    "design->code tool.",
  schema: z.object({
    id: z.string().describe("Design ID to export for coding tools"),
    origin: z
      .string()
      .optional()
      .describe(
        "Optional app origin such as https://design.agent-native.com. Used to return an absolute raw-code URL.",
      ),
    format: z
      .enum(["markdown", "json"])
      .optional()
      .default("markdown")
      .describe("Raw bundle response format for the generated URL"),
  }),
  readOnly: true,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  mcpApp: {
    compactCatalog: true,
    resource: embedApp({
      title: "Design agent handoff",
      description: "Open the design in the real Design editor.",
      iframeTitle: "Agent-Native Design",
      openLabel: "Open design",
      height: 680,
    }),
  },
  run: withDesignExportFailureTracking<{
    id: string;
    origin?: string;
    format: "markdown" | "json";
  }>("coding_handoff")(async ({ id, origin, format }, ctx, facts) => {
    const access = await assertAccess("design", id, "viewer");
    const design = access.resource as typeof schema.designs.$inferSelect;
    facts.designId = id;

    const snapshot = await buildDesignSnapshot(id, design.data);
    const fileCount = snapshot.files.filter(
      (file) => !isBoardFile(file.filename),
    ).length;
    facts.fileCount = fileCount;

    if (fileCount === 0) {
      throw new Error("This design has no files to hand off yet");
    }

    const token = signShortLivedToken({
      resourceId: id,
      ttlSeconds: HANDOFF_TTL_SECONDS,
    });
    const handoffFormat = normalizeHandoffFormat(format);
    if (origin !== undefined && normalizeHandoffOrigin(origin) === null) {
      fail(
        `Invalid origin "${origin}": expected an absolute http(s) origin such as https://design.example.com.`,
        { errorCode: "invalid_handoff_origin", statusCode: 422 },
      );
    }
    const resolvedOrigin =
      origin || getRequestContext()?.requestOrigin || getAppProductionUrl();
    const rawUrl = buildRawHandoffUrl({
      id,
      token,
      origin: resolvedOrigin,
      format: handoffFormat,
    });
    const zipUrl = buildHandoffZipUrl({
      id,
      token,
      origin: resolvedOrigin,
    });
    const prompt = buildCodingHandoffPrompt({
      rawUrl,
      zipUrl,
      title: design.title,
      fileCount,
    });

    trackDesignExported(
      { ...facts, exportFormat: "coding_handoff", status: "completed" },
      ctx,
    );

    return {
      designId: id,
      rawUrl,
      zipUrl,
      prompt,
      clipboardText: prompt,
      format: handoffFormat,
      fileCount,
      appliedTweaks: snapshot.appliedTweaks,
      resolvedCssVars: snapshot.resolvedCssVars,
      deepLink: designDeepLink(id),
      expiresAt: new Date(
        Date.now() + HANDOFF_TTL_SECONDS * 1000,
      ).toISOString(),
    };
  }),
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const designId = (result as { designId?: string }).designId;
    if (!designId) return null;
    return {
      url: designDeepLink(designId),
      label: "Open design",
      view: "editor",
    };
  },
});
