import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Allow at least a minute per picture in either app on a Mac like ours.** InvokeAI produced the first image about 13 seconds sooner than ComfyUI, but editing an existing picture took about the same time in both.\n\nWe timed image generation and edits, not how quickly the controls respond. The comparison excludes Midjourney and the modified ComfyUI copy Get installs.";
const method =
  "We timed InvokeAI 7.0.1 and ComfyUI on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed ComfyUI from its maker’s own public code of Dec 16, 2026, which calls itself version 0.49.0, not the modified copy that our Get button installs. Both used the same model file (Juggernaut XL v9), the same prompt, a size of 1024 x 1024 and 20 steps for each new picture. Changing a picture took 12 steps in both. We sent requests directly to each app. InvokeAI took 95 seconds for the first picture, then about 6½ minutes for four more against 6¾ in ComfyUI. Changing a picture took about a minute in each. Each app did every job three times, taking turns, and the middle time counts. No job varied by more than 2% between rounds. Each app gets a tenth of a second per job without a deduction.";
const limits =
  "The first picture runs from the request until the finished picture is on disk, loading the model included. Opening the app isn’t timed. Four more pictures means four new pictures in a row, until the last file is complete. Changing a picture means one new version of a given picture, until the file is complete. Changing a picture used the same input picture in both. The two apps’ pictures aren’t identical, although the settings are. We didn’t grade how good they look. InvokeAI always draws small previews while it works, so we turned on the same kind of preview in ComfyUI. Before every start we read the whole model file once, so neither app gained from the other having used it. Every picture got a new seed, so neither app could reuse an earlier picture. The prompt was the same, and we left each app’s own way of reusing earlier steps switched on. ComfyUI’s log shows that it reused the prompt it had already read. InvokeAI’s records don’t say whether it did. InvokeAI’s window was open during the test, while ComfyUI ran without one. We didn’t measure how much that matters. Everything else stayed at each app’s own default. InvokeAI ran in its single-user mode, without an account.";

export const midjourneyTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    Midjourney:
      "Midjourney makes its pictures on its own servers, so we only timed apps that run on your own computer.",
    ComfyUI:
      "These grades compare only InvokeAI and ComfyUI using the same model on the same Mac. We used ComfyUI’s public code from Dec 16, 2026. Get installs a modified copy. Midjourney wasn’t timed.",
  },
  translatedNotes: ["speed.pictureAppsTimed"],
  summary,
  method: method + " " + limits,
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

export const midjourneyPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
