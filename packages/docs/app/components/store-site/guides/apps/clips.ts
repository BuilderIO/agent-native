import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const clips: AppGuide = {
  id: "clips",
  name: "Agent-Native Clips",
  path: "/apps/reviews/clips/",
  title: "Agent-Native Clips review 2027: Can it replace Loom?",
  description:
    "Agent-Native Clips lets you trim screen recordings for free. See when it’s worth setting up your own storage and when to stick with Loom.",
  edition:
    "Reviewed December 2026 · Beta · Tried in a browser with an invented recording",
  choice: "A free, open-source screen recorder with share links",
  reason:
    "Agent-Native Clips suits people who’ve hit Loom’s 25-video limit or only pay Loom to trim. **You connect storage for your videos yourself.**",
  verdict: {
    intro:
      "If you only pay Loom to trim a few seconds off a walkthrough, **Agent-Native Clips lets you do that for free.** We make Clips, and it’s still in beta. In our browser we could undo a cut, but the edited video was still preparing for download when we stopped waiting.",
    good: [
      "**A bad cut isn’t permanent.** We cut both ends off a recording, then brought one back.",
      "**You get a warning before you make a blur permanent.** The editor told us the box we drew was still a preview.",
      "**You can choose where to keep your recordings.** Clips’ developer guide lists Builder.io, which has a free tier, and services such as Amazon S3.",
    ],
    bad: [
      "**Check who can watch before you send anything.** Our recording started out open to anyone with the link. We saw options for limiting access in the Share panel.",
      "**A blur can miss part of an email address.** Burn in failed twice on one recording. On another, a few letters still showed beside our box. Watch the finished video before you send it.",
      "**Try a full walkthrough before switching.** We didn’t get a transcript for our recording, and we haven’t tried a long video.",
    ],
  },
  window: {
    src: "/store-preview/guides/loom-alternatives/clips-cut.webp",
    width: 2880,
    height: 1800,
    alt: "An invented order list in the Agent-Native Clips editor, with gray sections at each end of the timeline",
  },
  slides: [
    {
      src: "/store-preview/mods/clips-copy-chapters.webp",
      alt: "The Copy chapters mod in Agent-Native Clips showing a list of chapter times and names",
      caption:
        "The Copy chapters mod for Agent-Native Clips puts your chapter list on the clipboard.",
    },
    {
      src: "/store-preview/mods/clips-loop-selection.webp",
      alt: "The Loop selection mod in Agent-Native Clips showing a highlighted line of a transcript and a Stop looping button",
      caption:
        "The Loop selection mod for Agent-Native Clips repeats the part of the transcript you pick.",
    },
  ],
  originalLead:
    "/store-preview/guides/loom-alternatives/loom-trim-by-loom.webp",
  headline: "Does Agent-Native Clips feel like Loom?",
  body: "Each recording has its own page. Clips’ guide describes comments and reactions, much like Loom’s. **The editor took some finding.** In our browser, we had to switch it on in Settings under Labs before we could edit on the timeline.",
  result:
    "We trimmed a recording for free in the browser. According to Clips’ guide, storage and AI can cost extra.",
  snag: "We couldn’t find a Clips phone app to install. Its release notes describe camera recording on the mobile website. If you need to record your phone’s screen, stay with Loom.",
  comparison: "Features",
  tradeoff:
    "Loom stores the videos for you. **Clips lets you trim for free**, and its guide lists passwords and a Chrome extension that can attach browser logs to a bug report. Loom charges for those features. Loom lists transcripts on every plan. Clips tries to transcribe on your device first, according to its guide.",
  compatibility: {
    heading: "Can I move my Loom videos to Agent-Native Clips?",
    body: "**Check whether you have a copy or just a player.** We read Clips’ import guide but didn’t try an import ourselves. Paste a public Loom video address into Clips. If Loom offers the video file, Clips copies it into your storage. Otherwise Clips plays it from Loom, and you can’t edit it in Clips. Keep the original in Loom in that case. Clips can also import a public transcript.",
    evidence: {
      label: "Importing from Loom",
      href: "https://www.agent-native.com/docs/template-clips-features#create-a-clip",
    },
  },
  takeaway:
    "**Try Agent-Native Clips if you’ve hit Loom’s 25-video limit or only pay to trim.** Record a typical walkthrough and check that you can download it before moving your library.\n\n**Stay with Loom if you record on your phone or want storage taken care of.** If your team relies on transcripts, check a recording of your own voice in Clips before you switch.",
  feedback:
    "We used our own copy of Agent-Native Clips in a test browser, with an invented list of orders. We didn’t use a camera, join videos, import from Loom or try the desktop apps. We also didn’t try passwords, comments, view counts, browser logs or AI titles. For the features we didn’t try, we used the public documentation and code. We did try downloading an edited video, but it was still being prepared when we stopped waiting. Our test browser may have been the reason. Loom’s side comes from its pricing and help pages, because we haven’t used a Loom account. We make Agent-Native Clips.",
  original: "loom",
  notes: {
    length:
      "Loom’s free plan allows 25 videos of up to five minutes each. Clips’ release notes describe longer recordings. We found no 25-video cap in the documentation for connected storage. We didn’t try a long recording.",
    record:
      "We recorded our screen in Clips in a browser. Clips’ guide also lists camera recording, which we didn’t try.",
    comments:
      "Loom and Clips both describe comments tied to a moment in the video. We didn’t try commenting.",
    viewers:
      "Clips’ guide says it counts views by AI apps separately from views by people.",
    linux:
      "Loom offers a Chrome extension but no Linux desktop app. Clips’ desktop guide says its Linux app records your microphone but can’t capture the computer’s own sound.",
  },
  studies: {},
  stories: [
    {
      kind: "images",
      id: "fix-a-mistake",
      heading: "Can it trim a recording?",
      body: "Yes. In our browser we cut a few seconds from each end. **The gray sections on the timeline have a button to bring them back.** We restored one end. Loom’s help says you can also revert to the original there, but trimming requires a paid plan. Clips’ guide describes an AI assistant that cuts silences and filler words. We didn’t try it.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/loom-alternatives/clips-cut.webp",
          alt: "The Agent-Native Clips editor with the first and last parts of a recording grayed out on the timeline",
        },
      ],
      credit: ["Our own recording. The customers and orders are invented."],
    },
    {
      kind: "images",
      id: "hide-private-details",
      heading: "Can it blur an email address?",
      body: "**A few letters were still legible.** We drew a box over a column of invented email addresses. The editor warned that the blur was only a preview. Clips’ guide says Burn in permanently replaces the original, so check the box carefully first.\n\nBurn in failed twice on one recording. On another it worked, but you can still see the first letters beside the box below. We don’t know why. Check the whole video and read the transcript before sending it. Loom’s help says its Chrome extension can blur parts of some websites while you record on a paid plan.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/loom-alternatives/clips-cover-emails.webp",
          alt: "The Agent-Native Clips editor with a blurred box over a column of email addresses, and a warning that the box isn’t applied yet",
        },
        {
          label: "The finished video",
          src: "/store-preview/guides/clips/clips-finished-cover.webp",
          alt: "The finished recording in Agent-Native Clips, with the first few letters of each email address showing beside the blurred box",
        },
      ],
      credit: ["Our own recording. The email addresses are invented."],
    },
    {
      kind: "images",
      id: "who-can-watch",
      heading: "Can I choose who watches?",
      body: "**Open Share before you send the video.** Our recording was set to anyone with the link. We saw options to limit access to the team and add a password. We didn’t test a password. Clips’ release notes say you can choose a default for new recordings unless your team has locked that setting.",
      images: [
        {
          label: "Agent-Native Clips",
          src: "/store-preview/guides/clips/clips-share-panel.webp",
          alt: "The sharing options in Agent-Native Clips, set to anyone with the link, with a switch for a password",
        },
      ],
      credit: [
        "Our own recording. We removed the test account’s name from the picture.",
      ],
    },
  ],
  questions: [
    [
      "Is Agent-Native Clips free?",
      "**The app is, but storage and AI may not be.** You connect Builder.io, which has a free tier, or storage of your own. Transcripts and summaries can use AI credits.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Is Agent-Native Clips finished?",
      "**Not yet. It’s in beta**, so expect some rough edges. Record something short first and check the result before you rely on it.",
      "Clips’ status in its public code",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/shared/app-status.ts",
    ],
    [
      "Does Agent-Native Clips work on Windows and Linux?",
      "**Clips lists both desktop apps.** Its desktop guide says the Linux app can’t capture the computer’s own sound. We tried the browser version only.",
      "What the Linux app can’t do yet",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
    ],
    [
      "Can people watch without an account?",
      "**Check the Share panel first.** Clips’ guide says a video set to anyone with the link can be watched without an account. We opened the panel but didn’t try watching signed out.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Is there a limit on how long I can record?",
      "**We haven’t tried a long recording.** Clips’ release notes describe recordings longer than five minutes. Check the limits of your storage plan and try a full-length download before you rely on it.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Can I change how Agent-Native Clips works?",
      "**Yes.** For example, the Copy chapters mod puts chapter times and names on your clipboard.",
      "Copy chapters for Clips",
      "https://www.agent-native.com/apps/?tab=mods&mod=clips-copy-chapters",
    ],
  ],
};
