import type { Trial } from "../store-fieldwork";

const summary =
  "**In our December 30 test, an older build of EffectCraft’s web edition took about ten times as long as After Effects or HyperFrames to render the same clip.** **After a fresh start it finished opening the project first, but HyperFrames showed its main preview sooner.** After Effects and EffectCraft exported stills faster than HyperFrames. **EffectCraft’s results and grade here apply only to that build.**";
const scope =
  "Five rounds for opening the project and saving a still, four for H.264 video, three for ProRes and the larger project · Mac · December 30, 2026 · EffectCraft from Desktop 0.2.2425";
const method =
  "On the same Mac, we animated 2,400 rectangles for 12 seconds at 1080p and 25 frames per second. Before every try, we quit and restarted each app. We timed opening until every preview picture stopped changing, and each export until the file finished writing. We also exported ProRes video and opened a project with 24,000 rectangles. The grade counts both opening jobs and both video renders, but not the still, which every app saved in under a second; that added the ProRes and larger-project jobs under a rule we set before timing, and we confirmed the rule after seeing the times. The bars show the middle time for each job.";
const limits =
  "We used After Effects 27.0.1, HyperFrames 0.10.42 and EffectCraft 0.26.0 in Chrome. Our EffectCraft build came with Agent-Native Desktop 0.2.2425, and EffectCraft’s times and grade here apply only to it. Later Desktop releases include different EffectCraft builds. We checked one of them, from Desktop 0.2.2705, against the old one on another Mac. Its video render times changed enough that it needs a new test of all three apps. We haven’t run that test, so we give no grade to it or any later build. HyperFrames’ preview server was already running when we opened its project. Its main preview of that project appeared first, after 473 milliseconds, but its thumbnails took longer. We didn’t time reopening a project inside a running app. We saved stills with the button in HyperFrames’ editor and rendered its video from its command, which launched a browser for each export. For all three apps, we timed a second export of the same frame. HyperFrames’ H.264 video, at its default quality, used 9.7 Mbps, compared with 14.8 for After Effects and 15.0 for EffectCraft. EffectCraft’s H.264 render used more than 15 GB of extra disk space on our 16 GB Mac, and we stopped it twice when the disk ran low. We planned five rounds of H.264 renders. We stopped EffectCraft’s fifth and didn’t run the other two, so no app’s fifth render counts. We checked the last 30 captured frames of EffectCraft’s four counted H.264 renders. In three of them, rounds two to four, a warning that the graphics device had been lost appeared before the video file was written. All 300 frames of the video decoded. We don’t know whether this changed the render time. One of the two stopped tries showed the warning too, and neither counts. The scene had no video footage, text or effects. This test replaces our December 28 run, which kept After Effects and EffectCraft open and timed HyperFrames from its command. Not graded: a December 26 test of After Effects and EffectCraft’s web edition. Preparing all 300 frames for smooth playback took 9.36 and 12.83 seconds. Showing 8 frames at full resolution took 1.15 and 3.15 seconds. The three-app test with HyperFrames replaced it. We didn’t record why.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/after-effects-trio-1230/README.md";

export const afterEffectsTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  metric: "After Effects, EffectCraft and HyperFrames on a Mac",
  scope,
  summary,
  method: method + " " + limits,
  timesNote:
    "EffectCraft’s times and grade are for its build from Desktop 0.2.2425. Newer builds have no grade yet.",
  source,
  images: [],
  runs: [
    {
      app: "Adobe After Effects",
      tasks: [
        {
          task: "Open the project",
          ms: [1140, 1152, 1129, 1135, 1176],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [10261, 10294, 10131, 10474],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Export a still frame as PNG",
          ms: [66, 99, 82, 100, 73],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of ProRes video",
          ms: [9343, 9260, 8909],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a larger project",
          ms: [1782, 1796, 1802],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "EffectCraft",
      tasks: [
        {
          task: "Open the project",
          ms: [685, 608, 713, 686, 717],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [122036, 105768, 107573, 106785],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Export a still frame as PNG",
          ms: [252, 253, 245, 247, 250],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of ProRes video",
          ms: [90432, 92930, 93002],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a larger project",
          ms: [1443, 1405, 1470],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "HyperFrames",
      tasks: [
        {
          task: "Open the project",
          ms: [1628, 1689, 1651, 1967, 1669],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of 1080p video",
          ms: [10644, 10600, 10495, 11470],
          rounds: [1, 2, 3, 4],
        },
        {
          task: "Export a still frame as PNG",
          ms: [439, 424, 443, 422, 424],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Render 12 seconds of ProRes video",
          ms: [13697, 13567, 13503],
          rounds: [1, 2, 3],
        },
        {
          task: "Open a larger project",
          ms: [5684, 5841, 5937],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const afterEffectsPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed it, and every run",
};
