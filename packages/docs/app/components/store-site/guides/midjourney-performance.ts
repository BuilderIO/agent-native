import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Midjourney V7 finished all three picture jobs far sooner than ComfyUI or InvokeAI did on a 16 GB Mac.";
const method =
  "Midjourney made V9 the default on December 9, 2026. We didn’t time V9. On December 27, 2026, we timed Midjourney’s website on the Basic monthly plan (V7, Fast mode, square, Standard, personalization off) and ComfyUI 0.50.0 with SDXL Base 1.0 on a Mac with an M4 and 16 GB of memory. ComfyUI did its work on that Mac, while Midjourney ran on its own servers over our internet connection. Each job was one request that made four images, and we ran it three times. We timed from sending the request until all four finished images were showing and the progress mark was gone, including any wait in a queue. ComfyUI’s images were 1024 × 1024. Writing the prompts, choosing Remix, painting the mask and loading the steps happened before the clock started. The two apps change part of an image differently. Midjourney remade the picture from a new prompt with Remix Strong, while ComfyUI repainted an area we had painted over. Midjourney’s clock started at the first sign on screen that it had the request, and ComfyUI’s when we pressed Run. In one Midjourney edit, the last image showed in the side strip before we could see all four at full size, and we used that earlier moment.";
const limits =
  "This measures time, not picture quality or how the controls respond. Other computers will give ComfyUI other times. InvokeAI 7.0.1 ran the same three jobs on that Mac, with macOS 26.7, the same model file, prompts, seeds and settings. It used torch 2.7.1 and ComfyUI used torch 2.16.0. The two didn’t take turns: ComfyUI did all its runs first. InvokeAI’s clock started when we pressed Invoke. It spaces its sampling steps and repaints an area in its own way, so the two apps’ pictures differ.";

export const midjourneyTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/midjourney-comfyui/README.md",
  images: [],
  runs: [
    {
      app: "Midjourney",
      tasks: [
        {
          task: "Make four new images",
          ms: [41391, 24891, 23760],
          rounds: [1, 2, 3],
        },
        {
          task: "Change part of an image",
          ms: [25936, 22551, 23632],
          rounds: [1, 2, 3],
        },
        {
          task: "Make subtle variations",
          ms: [14124, 21690, 15200],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ComfyUI",
      tasks: [
        {
          task: "Make four new images",
          ms: [451200, 467500, 478600],
          rounds: [1, 2, 3],
        },
        {
          task: "Change part of an image",
          ms: [473400, 496500, 501700],
          rounds: [1, 2, 3],
        },
        {
          task: "Make subtle variations",
          ms: [219500, 203100, 209400],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "InvokeAI",
      tasks: [
        {
          task: "Make four new images",
          ms: [381942, 391464, 389795],
          rounds: [1, 2, 3],
        },
        {
          task: "Change part of an image",
          ms: [402555, 395826, 388953],
          rounds: [1, 2, 3],
        },
        {
          task: "Make subtle variations",
          ms: [156376, 135184, 136148],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const midjourneyPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, three rounds each · December 27, 2026",
  evidence: "How we timed it, and every run",
};
