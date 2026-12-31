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
  "**Immich uploaded sooner and downloaded the album far sooner.** It also made the album sooner, but only with a blinking text cursor left out of the timing.";

export const googlePhotosPerformance = {
  summary: cloudSummary,
  scope: "Five rounds per job · Mac · December 31, 2026",
  method:
    "We used Chrome 159 on an M2 Pro Mac with 16 GB of memory and macOS 26.5.2, with a Google Photos test account at original quality and Immich 4.0.1. In each round both apps got the same 24 new 640×480 JPEG crops, 1.48 to 1.73 MB in all. We uploaded them, made and named an album, and downloaded it as a ZIP. We ran five rounds, with Google Photos first in rounds one, three and five.\n\nWe timed each click or key press until the result appeared and stayed, then added the waits for each job. We left out the gaps between actions and ignored a blinking text cursor. Uploading started when we released Open in the Mac’s file window. Downloading ended when the finished ZIP was in the Downloads folder. All ten ZIPs held the 24 originals byte for byte.",
  limits:
    "Immich ran with machine learning off on a rented eight-core cloud server in the central United States, reached through an SSH tunnel from a home connection. The server and the network affect these times. ZIP times ranged from 6.9 to 16.5 seconds in Google Photos and from 0.7 to 3.6 seconds in Immich. The Google Photos library also held photos from earlier tests. With the blinking cursor counted, Immich’s album took 2.85 seconds against 2.37 in Google Photos, and the letters stay the same. We cropped Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0). The separate Ente Photos comparison used different tasks and ran both servers in a Linux virtual machine on a Mac.",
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
      "Your connection and each server’s response time can affect all three tasks.",
  },
  images: [],
  runs: [
    {
      app: "Google Photos",
      tasks: [
        {
          task: "Upload 24 photos",
          ms: [6793.78, 7840.91, 8384.5, 7554.7, 7837.71],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Create an album",
          ms: [2373.46, 2231.87, 3105.36, 2244.64, 4348.79],
          rounds: [1, 2, 3, 4, 5],
          actions: 4,
        },
        {
          task: "Download the album as a ZIP",
          ms: [8080.81, 10435.36, 13322.69, 16525.33, 6885.74],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
      ],
    },
    {
      app: "Immich",
      tasks: [
        {
          task: "Upload 24 photos",
          ms: [4959.37, 4400.75, 4952.4, 4847.53, 5045.43],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Create an album",
          ms: [1348.12, 1341.03, 1300.11, 1475.93, 1575.6],
          rounds: [1, 2, 3, 4, 5],
          actions: 4,
        },
        {
          task: "Download the album as a ZIP",
          ms: [3578.28, 1429.1, 745.02, 763.93, 700.52],
          rounds: [1, 2, 3, 4, 5],
          actions: 2,
        },
      ],
    },
  ],
};
