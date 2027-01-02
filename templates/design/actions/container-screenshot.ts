import { defineAction } from "@agent-native/core/action";
import { uploadFile } from "@agent-native/core/file-upload";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  isContainerToolsEnabled,
  runContainerTool,
  toolResultSchema,
} from "../server/lib/container-tools.js";

const screenshotResultSchema = toolResultSchema.extend({
  images: z.array(
    z.object({
      // Only PNG captures report a width.
      width: z.number().optional(),
      mediaType: z.string(),
      data: z.string(),
    }),
  ),
});

export default defineAction({
  description:
    "Screenshot a route of the running Builder app behind a Design (designId), at one or more widths, to check a change. path is an app route such as /settings.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().default("/").describe("App route, like / or /settings."),
    widths: z.array(z.number().int().positive()).max(4).optional(),
  }),
  readOnly: true,
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
  outputSchema: z.object({
    output: z.string(),
    projectInstructions: z.string().optional(),
    screenshots: z.array(
      z.object({
        width: z.number().optional(),
        // null when file storage is not configured.
        url: z.string().nullable(),
        uploadError: z.string().optional(),
      }),
    ),
    _agentImages: z.array(
      z.object({ data: z.string(), mediaType: z.string(), label: z.string() }),
    ),
  }),
  run: async ({ designId, ...params }, ctx) => {
    const { result, projectInstructions } = await runContainerTool(
      designId,
      "screenshot",
      params,
      ctx,
      screenshotResultSchema,
    );
    const ownerEmail = getRequestUserEmail();
    const screenshots = await Promise.all(
      result.images.map(async (image) => {
        try {
          const uploaded = await uploadFile({
            data: Buffer.from(image.data, "base64"),
            mimeType: image.mediaType,
            filename: `design-${designId}-app${image.width ? `-${image.width}` : ""}.${image.mediaType.split("/")[1] ?? "png"}`,
            ...(ownerEmail ? { ownerEmail } : {}),
          });
          return { width: image.width, url: uploaded?.url ?? null };
        } catch (error) {
          // The agent still sees the images inline; only the saved copy is lost.
          return {
            width: image.width,
            url: null,
            uploadError: error instanceof Error ? error.message : String(error),
          };
        }
      }),
    );
    return {
      output: result.toolResult,
      projectInstructions,
      screenshots,
      _agentImages: result.images.map((image) => ({
        data: image.data,
        mediaType: image.mediaType,
        label: image.width ? `${params.path} (${image.width}px)` : params.path,
      })),
    };
  },
});
