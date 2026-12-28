import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const capcutNote =
  "CapCut opens projects from its home screen and builds its editor in that time. FilmCraft, Shotcut and Kdenlive already had an empty editor open. Concat also starts on a home screen and builds its editor when a project opens. Without the opening job, CapCut would get a B. CapCut had an A before FilmCraft and Concat joined, because the score compares each app with the fastest app in each job.";
const shotcutNote =
  "Shotcut’s time to open includes its “Opening” message, which stays up for several seconds after the project appears. Without that message, Shotcut would score 45.1 instead of 23.9, still a D.";

export const concatWindowNote =
  " FilmCraft dropped from A to B solely because Concat opened the project faster, by less than a fifth of a second. Concat had a smaller window than the areas we watched in the other editors. We don’t know how much that helped.";

export const filmcraftNote =
  "FilmCraft’s speed grade applies to the Mac app. Get installs the web edition, so it may feel different.";

export const concatNote =
  "Concat’s speed grade counts import only until the clips are listed. The import time shown also includes its “Imported 11 files” message, which stays up for several seconds after that. With Scrub copies left on (the default), importing can take longer." +
  concatWindowNote;

const concatDetailNote =
  "We timed Concat 0.2.14, built by us from the maker’s source. All 11 clips were listed within 0.75 seconds. The “Imported 11 files” message cleared later, and the grade leaves that wait out (the times for Shotcut and Kdenlive still include their “Opening” message and loading note). We turned off Scrub copies, which is on by default. Concat opens its preview at half quality; we left it there for opening, importing and exporting, and switched to Full for the jumps (even at half, it draws more pixels than the preview area shows). We set the export rate to 35 Mbit/s, because 20 gave a file below the range we set for all apps. Concat exports sound at 48 kHz and has no setting to change it.";

export const startScreens =
  "CapCut starts on its home screen and has to build its editor. FilmCraft, Shotcut and Kdenlive start with an empty editor already open.";

const concatRounds = (leftOut: number[], ms: number[]) => ({
  ms: ms.filter((_, i) => !leftOut.includes(i + 1)),
  rounds: [1, 2, 3, 4, 5].filter((round) => !leftOut.includes(round)),
});

export const capcutTrial: Trial = {
  fullGroup: true,
  pairedGradeNotice:
    capcutNote + " " + shotcutNote + " " + concatNote + " " + filmcraftNote,
  gradeNotes: {
    CapCut: capcutNote,
    Shotcut: shotcutNote,
    FilmCraft: filmcraftNote + concatWindowNote,
    Concat: concatNote,
  },
  detailNotes: {
    Concat: concatDetailNote,
  },
  ownSession: ["Kdenlive", "FilmCraft", "Concat"],
  scope:
    "Median times for four jobs, three rounds each in CapCut, Shotcut, Kdenlive and FilmCraft and five in Concat · December 24 to 26, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md",
  summary:
    "**CapCut was the quickest of the five editors at jumping between shots and exporting the finished video.** Each jump took well under a tenth of a second. In Kdenlive a jump takes more than half a second, enough to notice when you’re hunting for a shot.\n\nConcat was fastest to open a project, and FilmCraft was fastest to bring in footage. " +
    startScreens +
    " Concat starts on its home screen and builds its editor when a project opens." +
    "\n\nKdenlive was the slowest to bring in footage, so expect a pause at the start of a project.",
  method:
    "December 24, 2026 · We tested CapCut 10.0.0 and Shotcut 26.11.15 on a Mac mini with M4 and 16 GB, macOS 26.6.2. AI agents set up and ran the test. We didn’t check when any of the editors would accept the next click. We used ten generated one-minute 1080p clips at 25 frames a second, each with its own color, white blocks and tones, plus a ten-minute WAV soundtrack: 11 files, 661.68 MB in all. In each app we built the same edit by hand, with the clips back to back, the music and one title. We exported its first minute. Three rounds. CapCut went first in rounds 1 and 3, Shotcut in round 2. Before every job we put the project and settings back and started the app again. Starting it isn’t in the times. Each time adds up the app’s own waits, without the pauses between our clicks. For opening, the clock started with the first click on the recent project. For the jumps, we add up eight waits, each from a click on the timeline until the preview stops changing. The clock ran until nothing changed any more in the area we watched. For the export, it ran until the last change to the finished file. Both previews were the same size, 628 × 353 points, at full quality and without smaller stand-in files. We used CapCut without signing in. Hardware encoding and decoding were on in both apps. CapCut has them on by default. In Shotcut both are off by default, and we turned them on. Both exports were 1080p H.264 at 25 frames a second, set to 20 Mb/s, with 44.1 kHz sound. Excluding audio, the video averaged 17.357 to 17.360 Mb/s across the three CapCut exports and 19.001 Mb/s in each Shotcut export. We checked length, pictures and sound of every file, but didn’t compare picture quality. Shotcut’s double-click to open the project included 60 ms between clicks. We chose the export settings beforehand, which may have helped Shotcut by opening its export panel in advance. In CapCut the clock started with the shortcut for the export window, in Shotcut with the click on the Export tab. The title is smaller and lower in Shotcut, because we kept each app’s default style. Shotcut’s project appeared before its “Opening” message faded. The message added 4.53 to 5.03 seconds across the three trials. In CapCut, a plus sign on an imported thumbnail stayed visible for another 55 to 67 milliseconds. We counted both changes. Leaving out the hover plus leaves CapCut at a C. In the import, we timed the file window until the list of all 11 files stood still, and the click on the first file until it was selected. Marking all 11 files wasn’t timed in either app. Both import checks watch only the 11 file rows. In CapCut, a corner of the window sometimes changed later, after the first selection, so leaving it out could favor CapCut. Two buttons in that window, “Import” in CapCut and “New Folder” in Shotcut, became active slightly after the list appeared. We didn’t count that, because the next step doesn’t use them. Shotcut crashed while closing all 13 times we quit it with a video project open during setup, so in both apps we closed the project before quitting, outside the times. We detected no crashes in the counted rounds. We can’t tell a crash while closing from a normal quit in CapCut as reliably as in Shotcut, so we may have missed some there. After the import, Shotcut’s project has to be saved by hand. That isn’t in the times. After an export, CapCut goes on by itself with a vertical version. That starts after our file is finished and isn’t in the times. During export, CapCut did 2.62, 2.61 and 2.60 seconds of background work between our steps in rounds 1, 2 and 3. That time is outside the score. We measured none in the other jobs or in Shotcut. We timed Kdenlive 26.12.0 on December 25, 2026, on the Mac mini that had run CapCut 10.0.0 and Shotcut 26.11.15 the day before, with the same project, clips and export settings. It did every job three times and the middle time counts. As for the other apps, a tenth of a second per job is free, and for the jumps a tenth of a second per jump. In the import, the clock runs until Kdenlive’s loading note is gone. The clips were in the list at least 4.6 seconds earlier. Without that note and two windows that were still moving, importing takes 4.0 seconds and exporting 8.6, and Kdenlive would still get a D. With the sound wave counted as well, it would still get a D. In Kdenlive we clicked OK to import the files, and that click counts. Marking all 11 files wasn’t timed in any app. Kdenlive didn’t crash in the counted rounds. We didn’t record whether something briefly covered the window. We timed FilmCraft 0.21.1’s standalone Mac app on December 26, 2026, on the same Mac, with the same project, clips and export settings, in three rounds. Get installs its web edition, which we didn’t time. We set FilmCraft to start with an empty project instead of its demo project, and we didn’t time the default. FilmCraft’s window has a fixed size of 1600 × 960, and its video picture was 628 × 353 pixels. For CapCut and Shotcut we watched an area of 1918 × 959, with a picture of 628 × 353. For Kdenlive the area was 1920 × 960 and the picture 630 × 353. Concat’s window was 1400 × 900 and its picture 667 × 374. That was the smallest of these areas, and we haven’t measured whether a smaller window makes an app faster. FilmCraft’s thumbnails on the timeline filled in clip by clip within the 0.27 to 0.29 seconds we timed for opening. FilmCraft showed no sound wave when the project opened, CapCut and Shotcut did, and Kdenlive draws it later. We didn’t wait for it. If opening the project had counted until Kdenlive’s sound wave was drawn, 8.4 seconds at the longest, Kdenlive would still get a D. We timed Concat 0.2.14 on December 26, 2026, with the same project and clips, in five rounds. It got two more because its first three varied too much. We left out Concat’s first Open round and its second and fifth Import rounds. The last change the timer saw there was in the window’s buttons or a desktop widget, so those times don’t show when Concat finished. Leaving them out changes no grade. Scored on import, jumps and export only, FilmCraft gets 90.6, an A close to the cutoff of 90, CapCut 85.7 (B), Shotcut 42.8 (D), Kdenlive 21.9 (D) and Concat 46.3 (D).",
  runs: [
    {
      app: "CapCut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1175.036333333701, 1174.2846666686237, 1175.2197083309293],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1166.7796666659415, 1192.5364999994636, 1203.1321249976754],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [494.2292499952018, 488.41416665539145, 480.60074999183416],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [4832.9632916636765, 4858.185416664928, 4842.190958328545],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Shotcut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [5424.788166664541, 4937.948833335191, 4915.525125000626],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [2188.4424166716635, 2133.6128333359957, 2161.8167083263397],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3186.1199166700244, 3187.0042916722596, 3265.8653333336115],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [8832.184666663408, 8846.27187500149, 8824.94149999693],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [4344.180541679263, 4324.4770416766405, 4311.559416666627],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [8604.114541649818, 8656.592624992132, 8648.946583330631],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [5748.709708273411, 5728.366916671395, 5695.063083335757],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [9133.301625013351, 9117.597083315253, 9126.191749989986],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FilmCraft",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [272.3712500035763, 289.9338333308697, 292.43166664242744],
          rounds: [1, 2, 3],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [649.6385000050068, 650.5435416698456, 658.0156666636467],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [711.4062082767487, 715.1469166874886, 729.0648748874664],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [6648.737541645765, 6648.324541687965, 6644.610333353281],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Concat",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ...concatRounds(
            [1],
            [
              1545.6855416595936, 106.47254168987274, 105.46008330583572,
              106.34950000047684, 106.02574998140335,
            ],
          ),
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ...concatRounds(
            [2, 5],
            [
              5017.228541642427, 11991.13312497735, 4974.276291668415,
              5010.2791666686535, 8339.69775006175,
            ],
          ),
          // Grades the 749 ms it took to list the clips, not the 5,010 ms median
          // that also waits for the “Imported 11 files” message.
          addedMs: 749 - 5010.2791666686535,
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ...concatRounds(
            [],
            [
              656.3388749361038, 656.4326667189598, 643.1651248633862,
              633.5861666798592, 635.7388750314713,
            ],
          ),
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ...concatRounds(
            [],
            [
              7441.376583337784, 7440.495791614056, 7435.349333375692,
              7461.262458264828, 7446.466333329678,
            ],
          ),
        },
      ],
    },
  ],
  images: [],
};
