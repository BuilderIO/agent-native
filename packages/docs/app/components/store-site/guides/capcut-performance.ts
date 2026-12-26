import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const opening =
  "We timed opening until the screen stopped changing. Shotcut’s “Opening” message disappeared 4.5 to 5 seconds after the project appeared. Without that wait, Shotcut showed the project in 0.39 seconds versus 1.18 seconds for CapCut. Excluding that message and a hover icon on a clip thumbnail after import in CapCut changes the grades to B for CapCut and C for Shotcut.";
const note =
  "Shotcut’s grade includes the few seconds its “Opening” message stays on screen. Without that wait, the grades would be B for CapCut and C for Shotcut.";

export const capcutTrial: Trial = {
  fullGroup: true,
  pairedGradeNotice: note,
  ownSession: ["Kdenlive"],
  scope: opening,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md",
  summary:
    "**CapCut keeps up best while you edit.** Jumping to another moment is almost instant there. In Kdenlive it takes more than half a second each time, enough to notice when you’re hunting for a shot, and Shotcut sits in between.\n\nCapCut also finished a short export in about half the time of the other two. Kdenlive was the slowest to bring in footage, so expect a pause at the start of a project.\n\nShotcut shows your project before CapCut does, but its “Opening” message stays up for several seconds. Shotcut’s opening time includes that message.\n\nWe only timed these three editors.",
  method:
    "December 24, 2026 · We tested CapCut 10.0.0 and Shotcut 26.11.15 on a Mac mini with M4 and 16 GB, macOS 26.6.2. AI agents set up and ran the test. We didn’t check when any of the editors would accept the next click. We used ten generated one-minute 1080p clips at 25 frames a second, each with its own color, white blocks and tones, plus a ten-minute WAV soundtrack: 11 files, 661.68 MB in all. In each app we built the same edit by hand, with the clips back to back, the music and one title. We exported its first minute. Three rounds. CapCut went first in rounds 1 and 3, Shotcut in round 2. Before every job we put the project and settings back and started the app again. Starting it isn’t in the times. Each time adds up the app’s own waits, without the pauses between our clicks. For opening, the clock started with the first click on the recent project. For the jumps, we add up eight waits, each from a click on the timeline until the preview stops changing. The clock ran until nothing changed any more in the area we watched. For the export, it ran until the last change to the finished file. Both previews were the same size, 628 × 353 points, at full quality and without smaller stand-in files. We used CapCut without signing in. Hardware encoding and decoding were on in both apps. CapCut has them on by default. In Shotcut both are off by default, and we turned them on. Both exports were 1080p H.264 at 25 frames a second, set to 20 Mb/s, with 44.1 kHz sound. Excluding audio, the video averaged 17.357 to 17.360 Mb/s across the three CapCut exports and 19.001 Mb/s in each Shotcut export. We checked length, pictures and sound of every file, but didn’t compare picture quality. Shotcut’s double-click to open the project included 60 ms between clicks. We chose the export settings beforehand, which may have helped Shotcut by opening its export panel in advance. In CapCut the clock started with the shortcut for the export window, in Shotcut with the click on the Export tab. The title is smaller and lower in Shotcut, because we kept each app’s default style. Shotcut’s project appeared before its “Opening” message faded. The message added 4.53 to 5.03 seconds across the three trials. In CapCut, a plus sign on an imported thumbnail stayed visible for another 55 to 67 milliseconds. We counted both changes. A separate reader who had seen no grades checked all 12 opening and final import sequences. The timer matched the reader’s final frame in all 12. Excluding the “Opening” message and the hover plus gives CapCut 80.27 (B) and Shotcut 59.84 (C). Using the reader’s earliest complete picture for all 12 steps, including before the CapCut preview sharpened, also gives B and C. In the import, we timed the file window until the list of all 11 files stood still, and the click on the first file until it was selected. Marking all 11 files wasn’t timed in either app. Before the first counted round, the test lead reviewed the pictures and narrowed both checks to the same 11 file rows in each app. After the first selection, a corner of the window changed later in 4 of 7 CapCut trials and none of 7 Shotcut trials. In one of those four trials, separator lines also moved. Excluding those changes could favor CapCut. Two buttons in that window, “Import” in CapCut and “New Folder” in Shotcut, became active slightly after the list appeared. We didn’t count that, because the next step doesn’t use them. The AI agent that proposed the change had already seen Shotcut’s practice times for the Playlist menu and Add Files, plus the duration shown by Shotcut for a separate test export. It saw no CapCut times or counted results. The test lead made the decision, and separate reviewers calculated the scores. Shotcut crashed while closing in all 13 setup runs where we quit it with a video project open. It didn’t crash in the 11 where we closed the project first. So in both apps we closed the project before quitting, outside the times. We detected no crashes in the counted rounds. We can’t tell a crash while closing from a normal quit in CapCut as reliably as in Shotcut, so we may have missed some there. In CapCut we also clicked an empty spot in the title bar before closing the project, because a small extra window had taken the keyboard. That isn’t in the times. After the import, Shotcut’s project has to be saved by hand. That isn’t in the times. After an export, CapCut goes on by itself with a vertical version. That starts after our file is finished and isn’t in the times. Before anyone opened the counted times, another AI agent, which knew neither the times nor our timer’s answers, marked the end of all 29 practice steps from pictures. It agreed with the timer on every one. Before anyone opened the counted times, a second AI model reviewed the test program and both changes to the import test. The timer ignores very small color differences, up to 6 of 255 levels. We checked what would happen if each visual step took another 17 or 57 milliseconds in either app or both. Neither grade changed. We switched off automatic updates in the Mac’s own settings, but a management program on the Mac keeps update checks and downloads on. No update check ran during the counted rounds. During export, CapCut did 2.62, 2.61 and 2.60 seconds of background work between our steps in rounds 1, 2 and 3. That time is outside the score. We measured none in the other jobs or in Shotcut. Giving 0.10 seconds for every action instead of every job would leave both grades unchanged. We timed Kdenlive 26.12.0 on December 25, 2026, on the Mac mini that had run CapCut 10.0.0 and Shotcut 26.11.15 the day before, with the same project, clips and export settings. It did every job three times and the middle time counts. As for the other two apps, a tenth of a second per job is free, and for the jumps a tenth of a second per jump. A separate reader checked Kdenlive’s practice pictures without seeing the times. We didn’t wait for Kdenlive to finish drawing the sound wave, which it does in the background. In CapCut and Shotcut it was part of the area we watched. If opening the project had counted until the sound wave was drawn, 8.4 seconds at the longest, Kdenlive would get 22.9, still a D. In the import, the clock runs until Kdenlive’s loading note is gone. The clips were in the list at least 4.6 seconds earlier. Without that note and two windows that were still moving, importing takes 4.0 seconds and exporting 8.6, and Kdenlive gets 33.2, still a D. With both changes together it gets 28.2, a D. In Kdenlive we clicked OK to import the files, and that click counts. Marking all 11 files wasn’t timed in any app. Leaving out any one round changes no letter. Kdenlive gets 27.0 to 27.1. The reader agreed with our clock on 10 of 13 Kdenlive practice steps and got both check folders right. In the other three the clock waited for the loading note or a moving window, as above. Other programs used at most 6.1% of the processor, and the apps were never more than 5.0 points apart. We didn’t record how much processor time our own checks took in this test. We set aside two series that stopped before any counted round, because Kdenlive was still drawing clip pictures or the sound wave when our tool took its comparison picture. That was our setup. Kdenlive didn’t crash in the counted rounds. For CapCut and Shotcut, the timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. For Kdenlive, we didn’t record whether something briefly covered the window.",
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
  ],
  images: [],
};
