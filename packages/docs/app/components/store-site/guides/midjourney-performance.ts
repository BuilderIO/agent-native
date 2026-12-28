import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const invokeAiSummary =
  "**Allow at least a minute per picture in either app on a 16 GB Mac.** InvokeAI is slightly quicker on the first image after launch, while editing an existing picture takes about the same time in both.";
const invokeAiMethod =
  "We timed InvokeAI 7.0.1 and ComfyUI on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed ComfyUI from its maker’s own public code of Dec 16, 2026, which calls itself version 0.49.0, not the modified copy that our Get button installs. Both used the same model file (Juggernaut XL v9), the same prompt, a size of 1024 x 1024 and 20 steps for each new picture. Changing a picture took 12 steps in both. We sent requests directly to each app. InvokeAI took 95 seconds for the first picture, then about 6½ minutes for four more against 6¾ in ComfyUI. Changing a picture took about a minute in each. Each app did every job three times, taking turns, and the middle time counts. No job varied by more than 2% between rounds. Each app gets a tenth of a second per job without a deduction.";
const invokeAiLimits =
  "These timings measure image generation and edits, not how quickly the controls respond. The first picture runs from the request until the finished picture is on disk, loading the model included. Opening the app isn’t timed. Four more pictures means four new pictures in a row, until the last file is complete. Changing a picture means one new version of a given picture, until the file is complete. Changing a picture used the same input picture in both. The two apps’ pictures aren’t identical, although the settings are. We didn’t grade how good they look. InvokeAI always draws small previews while it works, so we turned on the same kind of preview in ComfyUI. Before every start we read the whole model file once, so neither app gained from the other having used it. Every picture got a new seed, so neither app could reuse an earlier picture. The prompt was the same, and we left each app’s own way of reusing earlier steps switched on. ComfyUI’s log shows that it reused the prompt it had already read. InvokeAI’s records don’t say whether it did. InvokeAI’s window was open during the test, while ComfyUI ran without one. We didn’t measure how much that matters. Everything else stayed at each app’s own default. InvokeAI ran in its single-user mode, without an account.";

export const invokeAiTrial: Trial = {
  fullGroup: true,
  graded: true,
  linkThrough: "ComfyUI",
  platform: "mac",
  summary: invokeAiSummary,
  method:
    invokeAiMethod +
    " " +
    invokeAiLimits +
    " We timed InvokeAI against ComfyUI, not directly against Midjourney. For its speed grade, we took how InvokeAI compared with ComfyUI and applied that to ComfyUI’s result against Midjourney. This assumes the two would differ by as much on the Midjourney jobs, which we didn’t measure.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/invokeai-comfyui/README.md",
  images: [],
  runs: [
    {
      app: "InvokeAI",
      tasks: [
        {
          task: "First picture after a start",
          ms: [95010, 95170, 96510],
          rounds: [1, 2, 3],
        },
        {
          task: "Four more pictures",
          actions: 4,
          ms: [387460, 389410, 393020],
          rounds: [1, 2, 3],
        },
        {
          task: "Change an existing picture",
          ms: [63010, 63410, 63260],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "ComfyUI",
      tasks: [
        {
          task: "First picture after a start",
          ms: [108370, 108820, 108560],
          rounds: [1, 2, 3],
        },
        {
          task: "Four more pictures",
          actions: 4,
          ms: [400160, 405360, 406410],
          rounds: [1, 2, 3],
        },
        {
          task: "Change an existing picture",
          ms: [62610, 62910, 63210],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const summary =
  "Midjourney finished all three picture jobs far sooner than ComfyUI did on a 16 GB Mac.";
const method =
  "On December 27, 2026, we timed Midjourney’s website on the Basic monthly plan (V7, Fast mode, square, Standard, personalization off) and ComfyUI 0.50.0 with SDXL Base 1.0 on a Mac with an M4 and 16 GB of memory. ComfyUI did its work on that Mac, while Midjourney ran on its own servers over our internet connection. Each job was one request that made four images, and we ran it three times. We timed from sending the request until all four finished images were showing and the progress mark was gone, including any wait in a queue. ComfyUI’s images were 1024 × 1024. Writing the prompts, choosing Remix, painting the mask and loading the steps happened before the clock started. The two apps change part of an image differently. Midjourney remade the picture from a new prompt with Remix Strong, while ComfyUI repainted an area we had painted over. Midjourney’s clock started at the first sign on screen that it had the request, and ComfyUI’s when we pressed Run. In one Midjourney edit, the last image showed in the side strip before we could see all four at full size, and we used that earlier moment.";
const limits =
  "This measures time, not picture quality or how the controls respond. Other computers will give ComfyUI other times.";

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
  ],
};

export const midjourneyPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, three rounds each · December 27, 2026",
  evidence: "How we timed it, and every run",
};
