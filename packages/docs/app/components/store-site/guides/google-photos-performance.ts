import type { Trial } from "../store-fieldwork";

const summary =
  "With 3,900 photos already in the library, **Immich took 25 seconds to add 300 more and show every preview**. Ente Photos took 1 minute 53 seconds. Downloading the same album took 0.95 seconds in Immich and 13.75 seconds in Ente.\n\nThe first sign-in on a new browser took 0.55 seconds in Immich and 5.73 seconds in Ente. Both apps reloaded an open library in under a second in practice, so we replaced that everyday task with first sign-in.";
const scope =
  "Median of three rounds on one Linux computer · December 26–27, 2026";
const method =
  "We ran both self-hosted web apps in Chromium on the same Linux computer, one at a time. We made 4,200 distinct files from 13 photos by changing their dates and names. After each upload we checked all 300 previews immediately and then every 10 seconds until they were ready. We timed sign-in until the first screen was sharp. Both apps returned one ZIP. We checked every original byte for byte after timing.";
const limits =
  "Ente’s times include encryption and decryption. Its optional city list couldn’t load offline. In earlier practice, Ente’s default limit allowed 400 of 520 files in one batch. We left the limits unchanged and used batches of 300. We didn’t test phone backup, an internet connection or Google Photos.";
const note =
  "Immich went first in round 1 and Ente in rounds 2 and 4. We dropped round 3 for both apps after two frames arrived out of order in Ente, including on the one retry. Round 4 replaced it. Processor readings include the apps themselves, so we couldn’t compare background use separately.";
const context =
  "We timed self-hosted web apps on one Linux computer. First sign-in on a new browser includes the wait for sharp previews. Ente also encrypts and decrypts photos in the browser.";

export const googlePhotosTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  scope,
  summary,
  method: [method, limits, note].join(" "),
  gradeNotes: { Immich: context, "Ente Photos": context },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/immich-ente/README.md",
  images: [],
  runs: [
    {
      app: "Immich",
      tasks: [
        {
          task: "Upload 300 photos and see every preview",
          ms: [24784.423020000017, 24767.582720000006, 24764.797816000006],
          rounds: [1, 2, 4],
        },
        {
          task: "Sign in on a new browser with 4,200 photos",
          ms: [550.7371308124857, 562.634877859382, 541.4090663906536],
          rounds: [1, 2, 4],
        },
        {
          task: "Download 300 originals in one album",
          ms: [936.9816600000486, 946.4560310000088, 999.679186000023],
          rounds: [1, 2, 4],
        },
      ],
    },
    {
      app: "Ente Photos",
      tasks: [
        {
          task: "Upload 300 photos and see every preview",
          ms: [112691.67648499995, 113121.98770299996, 112926.1096859998],
          rounds: [1, 2, 4],
        },
        {
          task: "Sign in on a new browser with 4,200 photos",
          ms: [5864.926725359401, 5728.29156396864, 5715.649089859333],
          rounds: [1, 2, 4],
        },
        {
          task: "Download 300 originals in one album",
          ms: [13676.972416999983, 13916.765076999785, 13754.502051000018],
          rounds: [1, 2, 4],
        },
      ],
    },
  ],
};

export const googlePhotosPerformance = {
  summary,
  scope,
  method,
  limits,
  note,
  shortLabels: {
    "Upload 300 photos and see every preview": "Upload",
    "Sign in on a new browser with 4,200 photos": "First sign-in",
    "Download 300 originals in one album": "Download",
  },
  evidence: "How we timed it, and every run",
};
