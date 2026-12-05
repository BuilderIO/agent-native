import { defineAction, fail } from "@agent-native/core/action";
import { uploadFile } from "@agent-native/core/file-upload";
import {
  getBuilderImageGenerationBaseUrl,
  resolveBuilderGatewayAuth,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  DESIGN_IMAGE_MODEL_IDS,
  IMAGE_ASPECT_RATIOS,
  findImageModel,
  type DesignImageModel,
  modelSupportsRatio,
} from "../shared/image-generation.js";

const REQUEST_TIMEOUT_MS = 5 * 60_000;

interface GatewayResponse {
  outputs?: Array<{ url?: string; downloadUrl?: string; mimeType?: string }>;
}

const resultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    model: z.string(),
    label: z.string(),
    url: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    model: z.string(),
    label: z.string(),
    error: z.string(),
  }),
]);

async function generateOne(input: {
  model: DesignImageModel;
  prompt: string;
  aspectRatio: (typeof IMAGE_ASPECT_RATIOS)[number];
  ownerEmail: string;
}): Promise<z.infer<typeof resultSchema>> {
  const { model } = input;
  const base = { model: model.id, label: model.label };
  try {
    if (!modelSupportsRatio(model, input.aspectRatio)) {
      return {
        ok: false,
        ...base,
        error: `${model.label} does not support ${input.aspectRatio}.`,
      };
    }
    const auth = await resolveBuilderGatewayAuth();
    if (!auth) {
      return {
        ok: false,
        ...base,
        error:
          "Builder.io is not connected, so image generation is unavailable.",
      };
    }
    const response = await fetch(
      `${getBuilderImageGenerationBaseUrl().replace(/\/$/, "")}/generations`,
      {
        method: "POST",
        headers: {
          Authorization: auth.authorization,
          ...(auth.spaceId ? { "x-builder-api-key": auth.spaceId } : {}),
          ...(auth.userId ? { "x-builder-user-id": auth.userId } : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          prompt: input.prompt,
          model: model.gatewayModel,
          count: 1,
          aspectRatio: input.aspectRatio,
          ...(model.outputFormat === "svg" ? {} : { size: model.size ?? "1K" }),
          outputFormat: model.outputFormat,
          references: [],
          source: { appId: "design", feature: "generate-image" },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      return {
        ok: false,
        ...base,
        error: `Image generation failed (${response.status}).`,
      };
    }
    const body = (await response.json()) as GatewayResponse;
    const output = body.outputs?.[0];
    const sourceUrl = output?.downloadUrl ?? output?.url;
    if (!sourceUrl) {
      return { ok: false, ...base, error: "The model returned no image." };
    }
    const download = await fetch(sourceUrl, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!download.ok) {
      return {
        ok: false,
        ...base,
        error: `Could not download the image (${download.status}).`,
      };
    }
    const mimeType =
      output?.mimeType || download.headers.get("content-type") || "image/png";
    const uploaded = await uploadFile({
      data: Buffer.from(await download.arrayBuffer()),
      filename: `generated-${model.id}-${Date.now()}.${model.outputFormat}`,
      mimeType,
      ownerEmail: input.ownerEmail,
    });
    if (!uploaded) {
      return {
        ok: false,
        ...base,
        error:
          "File storage is not configured, so the image could not be saved.",
      };
    }
    return { ok: true, ...base, url: uploaded.url };
  } catch (error) {
    return {
      ok: false,
      ...base,
      error:
        error instanceof Error ? error.message : "Image generation failed.",
    };
  }
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Generate images from a prompt with the Builder image gateway and save them to file storage. Pass one or more models to run them in parallel, one image each (the editor's Create image bar passes one). Each result is independent: some can fail while others succeed. Output is PNG, an animated GIF or an editable SVG depending on the model. Place every successful url on the canvas with insert-asset (mediaType image, title from the prompt).",
  schema: z.object({
    prompt: z.string().min(1).describe("What the image should show."),
    models: z
      .array(z.enum(DESIGN_IMAGE_MODEL_IDS))
      .min(1)
      .max(DESIGN_IMAGE_MODEL_IDS.length)
      .describe("Model ids to run, one image per model."),
    aspectRatio: z.enum(IMAGE_ASPECT_RATIOS).default("1:1"),
  }),
  outputSchema: z.object({ results: z.array(resultSchema) }),
  mcpTool: false, // spends Builder image gateway credits from the editor's Create image bar
  run: async ({ prompt, models, aspectRatio }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) fail("Sign in to generate images", { statusCode: 401 });
    const unique = [...new Set(models)];
    const results = await Promise.all(
      unique.flatMap((modelId) => {
        const model = findImageModel(modelId);
        return model
          ? [generateOne({ model, prompt, aspectRatio, ownerEmail })]
          : [];
      }),
    );
    return { results };
  },
});
