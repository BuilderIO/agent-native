import { defineAction } from "@agent-native/core/action";
import {
  MAX_TOOL_RESULT_IMAGE_BASE64_CHARS,
  MAX_TOOL_RESULT_IMAGES,
} from "@agent-native/core/agent/tool-result-images";
import { uploadFile } from "@agent-native/core/file-upload";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  runContainerTool,
  toolResultSchema,
} from "../server/lib/container-tools.js";

const screenshotResultSchema = toolResultSchema.extend({
  images: z.array(
    z.object({
      width: z.number(),
      mediaType: z.string(),
      data: z.string(),
    }),
  ),
});

export default defineAction({
  description:
    "Screenshot a page of a Builder app design's running dev server in its branch container, at one or more widths, to check a change.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().default("/").describe("App route, like / or /settings."),
    widths: z.array(z.number().int().positive()).max(4).optional(),
  }),
  readOnly: true,
  http: false,
  mcpTool: false,
  outputSchema: z.object({
    output: z.string(),
    projectInstructions: z.string().optional(),
    screenshots: z.array(
      z.object({
        width: z.number(),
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
            filename: `design-${designId}-app-${image.width}.${image.mediaType.split("/")[1] ?? "png"}`,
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
      _agentImages: result.images
        .filter(
          (image) => image.data.length <= MAX_TOOL_RESULT_IMAGE_BASE64_CHARS,
        )
        .slice(0, MAX_TOOL_RESULT_IMAGES)
        .map((image) => ({
          data: image.data,
          mediaType: image.mediaType,
          label: `${params.path} (${image.width}px)`,
        })),
    };
  },
});
