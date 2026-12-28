import type { Trial } from "../store-fieldwork";

const summary =
  "**Immich showed all 300 new previews in under half a minute.** Ente Photos needed nearly two minutes. Both libraries already held 3,900 photos. Immich also downloaded the album in under a second, while Ente needed almost 14.\n\nOn a new browser, signing in and seeing sharp previews took about a tenth as long in Immich as in Ente. Reloading an open library took under a second in both apps, so only the first sign-in counts toward the grade.";
const scope =
  "Median of three rounds on one Linux computer · December 26–27, 2026";
const method =
  "We ran both self-hosted web apps in Chromium on the same Linux computer, one at a time. We made 4,200 distinct files from 13 photos by changing their dates and names. After each upload we checked all 300 previews immediately and then every 10 seconds until they were ready. We timed sign-in until the first screen was sharp. Both apps returned one ZIP. We checked every original byte for byte after timing.";
const limits =
  "Ente’s times include encryption and decryption. Its optional city list couldn’t load offline. In earlier practice, Ente’s default limit allowed 400 of 520 files in one batch. We left the limits unchanged and used batches of 300. This Linux test excluded phone backup and Google Photos.";
const note =
  "Immich went first in round 1 and Ente in rounds 2 and 4. We dropped round 3 for both apps after two frames arrived out of order in Ente, including on the one retry. Round 4 replaced it. Processor readings include the apps themselves, so we couldn’t compare background use separately.";
const context =
  "Both self-hosted apps ran on the same Linux computer. The first sign-in includes the wait for sharp previews. Ente also encrypts and decrypts photos in the browser.";

export const localPhotosTrial: Trial = {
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

const cloudSummary =
  "Google Photos uploaded 24 photos about a second and a half sooner. Immich was much quicker at downloading the album, finishing in less than a fifth of the time. Creating an album took about three seconds in either app.";

export const googlePhotosPerformance = {
  summary: cloudSummary,
  scope: "Three paired rounds per job · Mac · December 27, 2026",
  method:
    "We used Chrome 159 on an M4 Mac with 16 GB of memory. We uploaded the same 24 fresh JPEG crops to each service at original quality, created an album from the selected photos and downloaded the album as a ZIP. We checked that each ZIP contained all 24 originals byte for byte. We used the middle of three valid pairs per job. We excluded one upload pair because we missed the completion count and one album pair because selection failed.",
  limits:
    "Immich 4.0.1 ran on a rented eight-core cloud server reached through a relay. Hosting and the network affected the times. Google Photos ZIP times varied by 81% and Immich album times by 15%. We cropped Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0).",
  evidence: "How we timed it, and every run",
};

export const googlePhotosTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope: googlePhotosPerformance.scope,
  summary: cloudSummary,
  method: googlePhotosPerformance.method + " " + googlePhotosPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-photos-immich/README.md",
  gradeNotes: {
    "Google Photos":
      "Uploading photos, creating an album and downloading it all depend on your connection and how quickly each server responds.",
    Immich:
      "We reached the rented Immich server through a relay. The Linux test against Ente Photos used a different setup and different jobs.",
  },
  images: [],
  runs: [
    {
      app: "Google Photos",
      tasks: [
        {
          task: "Upload 24 photos",
          ms: [9094.299125, 9084.789209, 9574.087],
          rounds: [2, 3, 4],
        },
        {
          task: "Create an album",
          ms: [2677.220833, 3032.802041, 3057.29475],
          rounds: [1, 2, 4],
        },
        {
          task: "Download the album as a ZIP",
          ms: [8797.789375, 12482.688291, 5386.256417],
          rounds: [1, 2, 4],
        },
      ],
    },
    {
      app: "Immich",
      tasks: [
        {
          task: "Upload 24 photos",
          ms: [11185.402, 10625.678, 10117.797459],
          rounds: [2, 3, 4],
        },
        {
          task: "Create an album",
          ms: [3395.208875, 2958.3525, 2946.383584],
          rounds: [1, 2, 4],
        },
        {
          task: "Download the album as a ZIP",
          ms: [1480.57975, 1682.934459, 1505.963792],
          rounds: [1, 2, 4],
        },
      ],
    },
  ],
};
