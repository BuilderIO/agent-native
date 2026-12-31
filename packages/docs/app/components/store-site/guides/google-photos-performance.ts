import type { Trial } from "../store-fieldwork";

const summary =
  "On our own server, **Ente Photos was a little quicker to add photos, but Immich was much faster at downloading the album.** Immich also signed in faster in a new browser.";
const scope = "Median of three rounds per job · Mac · December 30, 2026";
const method =
  "On December 30, 2026, we timed the self-hosted web apps of Immich 4.0.1 and Ente Photos on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, in Chrome 159 without a visible window. Both servers ran on that Mac in a local Linux virtual machine, one app at a time. We used 300 files made from 13 public-domain photos by changing their dates and names. Each job ran three times in each app. Immich went first in rounds one and three, Ente in round two, and the middle time counts. Uploading ran from handing over the files (in Ente, from pressing Start upload) until the first screen of new photos was complete. Immich needed reloads for that. Downloading ran from pressing the album’s download button until the ZIP was downloaded and copied to a folder, and we checked every file. We signed in on a new browser and timed from the first submit until the photo grid was complete. Ente asks for the password on a second screen, and we left out the time that screen waited for us. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more.";
const limits =
  "This was a separate test from the one with Google Photos. We counted Ente’s thin loading bar at the bottom of the screen, at upload and at sign-in. Its upload took 12.99 seconds with the bar and 12.59 without it, and the letters are the same either way. Download times include our script’s copying of the ZIP, for both apps. Our sign-in script overwrote some result files, so we rebuilt the upload times from the run log and the recording. Opening the library, jumping to an older month and searching by file name took under a second in both on December 28, so they don’t count. Ente’s times include encryption and decryption. We used Ente’s latest published server and web builds as of December 26.";

export const localPhotosTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/immich-ente-mac/README.md",
  images: [],
  runs: [
    {
      app: "Immich",
      tasks: [
        {
          task: "Upload 300 photos and see the new ones",
          ms: [15640, 15669, 15684],
          rounds: [1, 2, 3],
        },
        {
          task: "Sign in on a new browser",
          ms: [490, 492, 486],
          rounds: [1, 2, 3],
        },
        {
          task: "Download 300 originals in one album",
          ms: [1524, 1522, 1652],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Ente Photos",
      tasks: [
        {
          task: "Upload 300 photos and see the new ones",
          ms: [12992, 12891, 13157],
          rounds: [1, 2, 3],
        },
        {
          task: "Sign in on a new browser",
          ms: [2942, 2923, 2929],
          rounds: [1, 2, 3],
        },
        {
          task: "Download 300 originals in one album",
          ms: [5869, 5868, 5899],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const cloudSummary =
  "Google Photos uploaded the photos sooner. Immich was much quicker at downloading the album.";

export const googlePhotosPerformance = {
  summary: cloudSummary,
  scope: "Three paired rounds per job · Mac · December 27, 2026",
  method:
    "We used Chrome 159 on an M4 Mac with 16 GB of memory. We uploaded the same 24 fresh JPEG crops to each service at original quality, created an album from the selected photos and downloaded the album as a ZIP. We checked that each ZIP contained all 24 originals byte for byte. We used the middle of three valid pairs per job. We excluded one upload pair because we missed the completion count and one album pair because selection failed.",
  limits:
    "Immich 4.0.1 ran on a rented eight-core cloud server reached through a relay. Hosting and the network affected the times. The separate Ente Photos comparison used different tasks and ran both servers in a Linux virtual machine on a Mac. Google Photos ZIP times varied by 81% and Immich album times by 15%. We cropped Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0). Google Photos upload times include our own checking for the end, up to about half a second each.",
  evidence: "How we timed it, and every run",
};

export const googlePhotosTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope: googlePhotosPerformance.scope,
  retiming: "photos",
  summary: cloudSummary,
  method: googlePhotosPerformance.method + " " + googlePhotosPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-photos-immich/README.md",
  gradeNotes: {
    "Google Photos":
      "Your connection and each server’s response time can affect all three tasks.",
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
