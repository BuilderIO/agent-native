import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**SolidCraft saved the most time when opening a large model.** The whole model appeared in about a second, compared with eight seconds in FreeCAD.\n\nSolidCraft also exported sooner, while FreeCAD finished resizing sooner but crashed once during that job.\n\nGive opening speed more weight if you often receive large supplier models. We timed one large model, so don’t assume the same saving on a single bracket.";
const method =
  "We timed FreeCAD 26.3.0 and the SolidCraft 0.71.0 Mac app on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026, with the same file. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the practice pictures without seeing the times. After every export we opened the file again and checked all 4,000 parts. The model is a 32.6 MB STEP file with 4,000 identical drilled plates, made by our own script. Opening runs from the last click in the import window until the whole model has finished appearing. Doubling the size adds up the waits after each click or key: until the enlarged preview shows, and after OK. In FreeCAD it also includes the wait for the scale fields after you confirm the origin. Exporting runs from the click on Save until the file is completely written. FreeCAD finished doubling the size about half a second sooner. Export took 0.7 seconds in SolidCraft and 1.4 in FreeCAD. We haven’t timed SOLIDWORKS.";
const limits =
  "FreeCAD crashed once in four timed attempts, in the second step of doubling the size. We don’t know what caused the crash. Our test script may have played a part. We left that attempt out and repeated the round, and only the repeat counts. In an earlier try that we didn’t time, FreeCAD also crashed when we clicked OK to scale a model. Separately, in other tries we didn’t time, macOS said “FreeCAD quit unexpectedly” after we had quit it normally. When we had exported a file first, the file was already complete. Without any one round, FreeCAD gets 42.2 to 42.6 and SolidCraft 96.6 to 97.5. No letter changes. SolidCraft had already done part of the export before our clock started, while its export window was open. With that work added for both apps, the grades and the fastest app in each job stay the same (FreeCAD 45.6, SolidCraft 97.5). Added for only one of the two apps, FreeCAD would get 40.8 to 47.4, still a D. In two steps of FreeCAD’s practice the reader saw the finished picture earlier than our clock, by 0.46 seconds in opening and 0.16 seconds in doubling the size. With that taken off, FreeCAD gets 43.3 and SolidCraft 96.4. No letter changes. SolidCraft kept using about 14% of one processor core while it waited in its Open window. We raised the limit for that kind of background work for both apps before any counted round. Where the enlarged model ends up differs: FreeCAD scales around the origin, SolidCraft around the middle of the model. The size is the same. We stopped or set aside twelve other attempts before scoring, none because of a fault in either app.";

export const solidworksTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/solidcraft-freecad/README.md",
  gradeNotes: {
    SOLIDWORKS:
      "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD and SolidCraft.",
    SolidCraft:
      "We timed SolidCraft 0.71.0 on a Mac. Most other checks on this page come from its 0.69.1 documentation.",
    FreeCAD:
      "We timed FreeCAD 26.3.0 on a Mac. Most other checks on this page used 26.3.0 on Linux.",
  },
  timedVersions: [
    { app: "SolidCraft", timed: "0.71.0", checked: "0.69.1", others: "docs" },
  ],
  images: [],
  runs: [
    {
      app: "SolidCraft",
      tasks: [
        {
          task: "Open a model with 4,000 parts",
          ms: [1023.5, 1027.3, 1017],
          rounds: [1, 2, 3],
        },
        {
          task: "Double the size of all 4,000 parts",
          ms: [5151.6, 5126.8, 5123.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the enlarged model as STEP",
          ms: [656.3, 665.7, 657],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FreeCAD",
      tasks: [
        {
          task: "Open a model with 4,000 parts",
          ms: [8004.7, 7943.2, 7937],
          rounds: [1, 2, 3],
        },
        {
          task: "Double the size of all 4,000 parts",
          ms: [4669.1, 4648.3, 4387.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the enlarged model as STEP",
          ms: [1438.2, 1398.1, 1395.1],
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
    "Median times for three jobs with one model of 4,000 parts, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
