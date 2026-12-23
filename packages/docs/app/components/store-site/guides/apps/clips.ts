import type { AppGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const clips: AppGuide = {
  id: "clips",
  name: "Agent-Native Clips",
  path: "/apps/reviews/clips/",
  title: "Agent-Native Clips review 2027: Can it replace Loom?",
  description:
    "Agent-Native Clips records your screen and trims the video for free.",
  edition:
    "Reviewed December 2026 · Beta · Based on documentation and public code",
  choice: "A free, open-source screen recorder with share links",
  reason:
    "Agent-Native Clips suits people who’ve hit Loom’s 25-video limit or only pay Loom to trim. **You connect storage for your videos yourself.**",
  verdict: {
    intro:
      "Agent-Native Clips records your screen, lets you tidy the result and gives you a link to send. **It’s worth a look if you’ve hit Loom’s limit of 25 videos, or you only pay Loom so you can trim them.** It’s still in beta, and you have to set up storage. We relied on Clips’ public documentation and code. We make Clips, so weigh our opinion with that in mind.",
    good: [
      "**You can undo a cut.** The timeline lets you adjust either end of a cut or redo an edit.",
      "**Your company can run its own copy.** The code is open source, and the videos can sit in storage you control. There are apps for Mac, Windows and Linux, a web version and a Chrome extension.",
    ],
    bad: [
      "**New recordings are public by default** unless an admin changes the setting. You can limit a video to your team or make it private.",
    ],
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
  body: "The idea is the same: record, stop, send a link. Your videos sit in a library, and each has a page with room for comments and reactions.",
  result:
    "Agent-Native Clips is free, and trimming, passwords and longer recordings don’t cost extra. **What you may pay for is storage and AI.** You can connect Builder.io, which has a free tier, or storage you already rent.",
  snag: "We couldn’t find a Clips phone app to install. Its website can use your phone’s camera, but can’t record the phone’s screen, so stay with Loom if that’s where you record. **The Linux app also does less than the Mac one.** Rewind, which keeps a private recording of your recent screen, doesn’t work there yet.",
  comparison: "Features",
  tradeoff:
    "Loom covers more when you’re away from your desk, and it stores everything for you. **Clips gives away several things Loom charges for**, including trimming, passwords and browser logs for bug reports. Automatic summaries have a catch in both: Loom wants its plan at $24 per person a month, and Clips uses AI credits. Loom also writes transcripts on every plan.",
  compatibility: {
    heading: "Can I move my Loom videos to Agent-Native Clips?",
    body: "Yes, but it takes patience. **You paste public Loom links one at a time.** Clips copies the video if Loom makes the file available, and brings the transcript if Loom shows one publicly. If Loom doesn’t offer the file, Clips plays Loom’s copy instead. You can’t edit that one in Clips, and it would stop working if you deleted it from Loom. Check each one before you cancel your Loom plan. We haven’t tried this ourselves.",
    evidence: {
      label: "Importing from Loom",
      href: "https://www.agent-native.com/docs/template-clips-features#create-a-clip",
    },
  },
  takeaway:
    "**Switch to Agent-Native Clips if you’ve hit Loom’s 25-video limit, only pay to trim, or want your videos in storage you control.** Record one short walkthrough first, and send it to someone you trust.\n\n**Stay with Loom if you record on your phone, already pay for it and make long videos, or don’t want to think about storage.** Stay, too, if your team relies on Loom’s summaries every day.",
  feedback:
    "We compared Loom’s pricing and help pages with the public documentation and code for Agent-Native Clips. We haven’t used a Loom account. We make Agent-Native Clips.",
  method: [
    [
      "We haven’t graded compatibility because we didn’t download and test Loom videos. ",
      {
        text: "Loom’s free Starter plan doesn’t include downloads",
        href: "https://support.atlassian.com/loom/docs/download-your-loom-video/",
      },
      ".",
    ],
  ],
  original: "loom",
  studies: {},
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
      "**Yes, there’s an app for each.** The Linux one does less than the Mac app. For example, it can’t record the computer’s own sound yet. You can also record in a browser.",
      "What the Linux app can’t do yet",
      "https://github.com/BuilderIO/agent-native/blob/main/templates/clips/desktop/README.md",
    ],
    [
      "Can people watch without an account?",
      "**Yes, if the video is open to anyone with the link**, which is how new ones start. If you add a password, they’ll need that instead.",
      "Sharing in Clips",
      "https://www.agent-native.com/docs/template-clips-features#share",
    ],
    [
      "Is there a limit on how long I can record?",
      "**We found no time limit when you connect your own storage.** Free trial recordings hosted by Clips can have one. We haven’t tried a long recording. The storage you connect may have its own limits. If your videos are long, try a full-length one before you rely on it, including the download.",
      "Setting up storage in Clips",
      "https://www.agent-native.com/docs/template-clips-developers",
    ],
    [
      "Can I change how Agent-Native Clips works?",
      "**Yes.** Small add-ons called mods can add to it, and the code is open if you want to go further.",
      "See mods for Clips",
      "https://www.agent-native.com/apps/?tab=mods&mod=clips-copy-chapters",
    ],
  ],
};
