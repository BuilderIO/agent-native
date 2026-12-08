export const IMAGE_ASPECT_RATIOS = [
  "1:1",
  "3:2",
  "4:3",
  "16:9",
  "2:3",
  "3:4",
  "9:16",
] as const;

export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];

export const IMAGE_ASPECT_RATIO_GROUPS = [
  { id: "square", ratios: ["1:1"] },
  { id: "landscape", ratios: ["3:2", "4:3", "16:9"] },
  { id: "portrait", ratios: ["2:3", "3:4", "9:16"] },
] as const satisfies readonly {
  id: string;
  ratios: readonly ImageAspectRatio[];
}[];

export interface DesignImageModel {
  id: string;
  label: string;
  gatewayModel: string;
  outputFormat: "png" | "gif" | "svg";
  size?: "2K";
  aspectRatios?: readonly ImageAspectRatio[];
}

const OPENAI_RATIOS = ["1:1", "3:2", "2:3"] as const;

const IMAGE_MODEL_LIST = [
  {
    id: "openai-2-6",
    label: "OpenAI Image 2.6",
    gatewayModel: "gpt-image-2.6-flare",
    outputFormat: "png",
    aspectRatios: OPENAI_RATIOS,
  },
  {
    id: "openai-2-6-big",
    label: "OpenAI Image 2.6 Big",
    gatewayModel: "gpt-image-2.6-sunburst",
    outputFormat: "png",
    aspectRatios: OPENAI_RATIOS,
  },
  {
    id: "openai-2-6-gif",
    label: "OpenAI Image 2.6 GIF",
    gatewayModel: "gpt-image-2.6-flare",
    outputFormat: "gif",
    aspectRatios: OPENAI_RATIOS,
  },
  {
    id: "nano-banana-2-1",
    label: "Nano Banana 2.1",
    gatewayModel: "gemini-nano-banana-2.1",
    outputFormat: "png",
  },
  {
    id: "nano-banana-pro",
    label: "Nano Banana Pro",
    gatewayModel: "gemini-3-pro-image",
    outputFormat: "png",
    size: "2K",
  },
  {
    id: "arrow-2",
    label: "QuiverAI Arrow 2",
    gatewayModel: "arrow-2",
    outputFormat: "svg",
  },
  {
    id: "arrow-2-telos",
    label: "QuiverAI Arrow 2 Telos",
    gatewayModel: "arrow-2-telos",
    outputFormat: "svg",
  },
] as const satisfies readonly DesignImageModel[];

export type DesignImageModelId = (typeof IMAGE_MODEL_LIST)[number]["id"];

export const DESIGN_IMAGE_MODELS: readonly DesignImageModel[] =
  IMAGE_MODEL_LIST;

export const DESIGN_IMAGE_MODEL_IDS = IMAGE_MODEL_LIST.map(
  (model) => model.id,
) as [DesignImageModelId, ...DesignImageModelId[]];

export function findImageModel(id: string): DesignImageModel | undefined {
  return DESIGN_IMAGE_MODELS.find((model) => model.id === id);
}

export function modelSupportsRatio(
  model: DesignImageModel,
  ratio: ImageAspectRatio,
): boolean {
  return !model.aspectRatios || model.aspectRatios.includes(ratio);
}
