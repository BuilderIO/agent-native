import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "On Windows, **SolidCraft was fastest** at opening a large model, moving a part and exporting it. SOLIDWORKS opened the model and moved a part sooner than FreeCAD, but FreeCAD exported it much sooner. The model used many identical plates, so other designs may give different results.\n\nFreeCAD showed the plate in its new position before it finished applying the move. In one practice run, the wait was much shorter after earlier edits.";
const method =
  "We timed SOLIDWORKS Design Professional for Makers 2027 SP0.0, FreeCAD 26.3.0 and SolidCraft 0.71.0 on the same rented Windows PC (Shadow, AMD EPYC 7543P, 8 threads, 28 GB RAM, NVIDIA RTX A4500, Windows 11 Home 10.0.26300, 2389 × 1543) with the same file on December 27, 2026. The model is a 32.6 MB STEP file with 4,000 identical drilled plates, made by our own script. Each app opened it as one set of 4,000 bodies and used its own on-screen commands. The three jobs were opening the model, exporting it unchanged as STEP, and moving one corner plate by 10 mm. Each app did every job at least three times and the middle time counts. SolidCraft ran four rounds and the others three; with four, we take the average of the two middle times. The clock starts with the click that runs the command. It stops when the screen has stopped changing and the app responds again, or when the exported file is complete. Notices that disappear by themselves don’t count. Each app gets a tenth of a second per job without a deduction. Before every opening we cleared SolidCraft’s saved copy of the import. Each move was the first change after opening the file. FreeCAD took about 11 seconds after OK to apply it, though its preview already showed the move; in one practice try after earlier changes to the same plate, the move took half a second.";
const limits =
  "We also planned to time doubling the size of all parts. In our practice try, SOLIDWORKS didn’t finish within our 10-minute limit (it took about 14 minutes), and FreeCAD crashed twice, so we left that job out. SOLIDWORKS kept its default 3D Interconnect setting. It asks whether to run Import Diagnostics after opening, and its opening time ends at that question. We corrected one SOLIDWORKS opening time after a flicker in the screen corner stopped the clock late. We controlled the PC through a remote desktop, but the clock ran on the PC itself. The rented PC shut down before a fifth SolidCraft round. No fifth result could have changed a grade. An earlier Mac test of doubling the parts isn’t graded: FreeCAD took 4.65 seconds and SolidCraft 5.13.";

export const solidworksTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/solidworks-windows/README.md",
  detailNotes: {
    SOLIDWORKS:
      "We timed SOLIDWORKS Design Professional for Makers 2027 on Windows. Other checks on this page use the maker’s documentation.",
    FreeCAD:
      "We timed FreeCAD 26.3.0 on Windows. Most other checks on this page used 26.3.0 on Linux.",
    SolidCraft:
      "We timed SolidCraft 0.71.0 on Windows. Most other checks on this page come from its 0.69.1 documentation.",
  },
  images: [],
  extendedTasks: [
    "Open a model with 4,000 parts",
    "Export the model as STEP",
    "Move one part by 10 mm",
  ],
  runs: [
    {
      app: "SOLIDWORKS",
      tasks: [
        {
          task: "Open a model with 4,000 parts",
          ms: [27200.0, 26075.0, 26358.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the model as STEP",
          ms: [46095.0, 46183.0, 45720.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Move one part by 10 mm",
          ms: [5127.0, 5335.0, 5519.0],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FreeCAD",
      tasks: [
        {
          task: "Open a model with 4,000 parts",
          ms: [37662.0, 36558.0, 34328.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the model as STEP",
          ms: [8234.0, 8054.0, 7815.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Move one part by 10 mm",
          ms: [11070.0, 12061.0, 10883.0],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "SolidCraft",
      tasks: [
        {
          task: "Open a model with 4,000 parts",
          ms: [11529.0, 11669.0, 12511.0, 13253.0],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Export the model as STEP",
          ms: [1433.0, 1376.0, 1348.0, 1308.0],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Move one part by 10 mm",
          ms: [723.0, 658.0, 542.0, 603.0],
          rounds: [1, 2, 3, 4],
        },
      ],
    },
  ],
};

// A separate Mac test without SOLIDWORKS, so its times don’t set any grade.
export const solidworksMacTrial: Trial = {
  platform: "mac",
  metric: "SolidCraft and FreeCAD on a Mac",
  scope: "Three rounds on one Mac · December 28, 2026",
  summary:
    "On a Mac, SolidCraft’s desktop app opened our drawing in **less than half the time** FreeCAD took. It also rebuilt the part sooner. Both apps took about as long to finish opening the assembly, though SolidCraft showed the model early. We didn’t test SOLIDWORKS or SolidCraft’s web app here.",
  method:
    "December 28, 2026 · The test used the maker’s SolidCraft Mac app, 0.76.0, and FreeCAD 26.3.0 for Mac. Get installs SolidCraft’s web edition, which this test didn’t cover. Both ran on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.7. The model was our own plate with 1,200 holes. The three jobs were rebuilding it after changing its width from 80 to 60 mm, opening its assembly and opening its drawing. The order changed between rounds and the middle time of three counts. The rebuild clock started at the first key press. Each job ended at the last change on screen, including an app’s own message that it had finished. For the assembly that was SolidCraft’s “Opened” message, at 6.45 seconds, although the model was on screen after about a second. SolidCraft’s rebuild time includes its progress bar. These results cover one model only and aren’t combined with the Windows test.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/cad-native-mac/README.md",
  images: [],
  runs: [
    {
      app: "SolidCraft",
      tasks: [
        {
          task: "Rebuild a part after changing its width",
          ms: [3187.4, 3193.8, 3184.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Open an assembly",
          ms: [6447.9, 6461.5, 6445.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a drawing",
          ms: [6762.6, 6799.7, 6733.9],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FreeCAD",
      tasks: [
        {
          task: "Rebuild a part after changing its width",
          ms: [6600.6, 6596.5, 6624.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Open an assembly",
          ms: [6332.4, 6346.5, 6348.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a drawing",
          ms: [18723.2, 18544.0, 18617.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const solidworksPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one model of 4,000 parts · December 27, 2026",
  evidence: "How we timed it, and every run",
};
