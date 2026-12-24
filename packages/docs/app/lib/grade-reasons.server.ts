import type { GradeReasons } from "../components/store-site/store-grade-reasons";

// Only the entries for the current page travel to the browser.
export const gradeReasons: Partial<
  Record<string, Record<string, GradeReasons>>
> = {
  "alternatives/ableton-live": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
    },
    Helio: {
      Compatibility: {
        sentence:
          "We didn’t have MIDI files exported from Ableton Live to check how edits in Helio held up.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "Helio's GitHub change list has version numbers without dates, and we couldn't check its website for dated releases.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Helio music sequencer, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    openDAW: {
      Development: {
        sentence:
          "We found release dates for parts of openDAW but none for the music app itself.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for openDAW.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/acrobat": {
    "Adobe Acrobat": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Acrobat on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
      },
    },
    PdfCraft: {
      Development: {
        sentence:
          "PdfCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for PdfCraft.",
        status: "Too few reports",
      },
    },
    "ONLYOFFICE Document Editor": {
      Compatibility: {
        sentence:
          "We added ONLYOFFICE on December 24, 2026, and haven’t run our PDF tests in it yet.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We added ONLYOFFICE on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in ONLYOFFICE, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/after-effects": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe After Effects on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have one project that the apps all open.",
        status: "Not tested",
      },
    },
    EffectCraft: {
      Compatibility: {
        sentence:
          "We built these 20 projects ourselves, and we couldn’t find 20 by other people that we’re allowed to use, so there’s no file grade.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "EffectCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We made the test projects ourselves, so they don’t earn a grade. Counting them would change Overall a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have one project that the apps all open.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for EffectCraft.",
        status: "Too few reports",
      },
    },
    HyperFrames: {
      Compatibility: {
        sentence:
          "We didn’t have the paid Bodymovin add-on to export animations from After Effects for testing in HyperFrames.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have one project that the apps all open.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for HyperFrames.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/amplitude": {
    Amplitude: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same events loaded into both.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 40 firsthand opinions about Amplitude needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
    PostHog: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same events loaded into both.",
        status: "Can't test yet",
      },
    },
    Umami: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Umami on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Umami.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/apple-notes": {
    AFFiNE: {
      Compatibility: {
        sentence:
          "None of the 13 notes we tried passed in AFFiNE. The other seven weren’t in Apple Notes’ export, so we can’t give a grade.",
        status: "Not graded",
      },
      Overall: {
        sentence:
          "None of the 13 notes passed. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We didn’t have the same set of notes in each app to check that every search covered the whole collection.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AFFiNE.",
        status: "Too few reports",
      },
    },
    "Apple Notes": {
      Compatibility: {
        sentence:
          "We could export only 13 of the 20 notes needed for a grade because Apple Notes didn’t import every file.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Apple Notes changed.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test enough exported notes to give Apple Notes an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We didn’t have the same set of notes in each app to check that every search covered the whole collection.",
        status: "Can't test yet",
      },
    },
    Memos: {
      Compatibility: {
        sentence:
          "Memos’ import page asks for a ZIP file exported by Memos. We found no way there to bring in a note from Apple Notes.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We’re still checking whether Memos can bring in notes exported from Apple Notes. The result could change its Overall score a lot, so we’re holding it back.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn’t have the same set of notes in each app to check that every search covered the whole collection.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 40 firsthand opinions about Memos needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/arc": {
    Arc: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Features: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Overall: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Performance: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026, so we couldn't time it.",
        status: "No longer available",
      },
    },
    Brave: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
  },
  "alternatives/audition": {
    "Adobe Audition": {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Audition on desktop.",
        status: "No public record",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Adobe Audition.",
        status: "Too few reports",
      },
    },
    SoundCraft: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "SoundCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the SoundCraft audio editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Audacity: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/autocad": {
    CADCraft: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "CADCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for CADCraft.",
        status: "Too few reports",
      },
    },
    LibreCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 10 firsthand opinions about LibreCAD, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    "QCAD Community": {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about QCAD Community Edition, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/capcut": {
    CapCut: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release dates we found cover mobile devices, leaving us without a complete record for CapCut on desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t confirm whether CapCut can exchange editable timelines with other editors, and the answer could change its grade.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for CapCut.",
        status: "Too few reports",
      },
    },
    Concat: {
      Compatibility: {
        sentence:
          "We haven’t checked how videos and captions exported from Concat look in CapCut.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Concat first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Concat video editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    FilmCraft: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "FilmCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FilmCraft.",
        status: "Too few reports",
      },
    },
    Kdenlive: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a speed test of Shotcut. It quit twice while we were setting up, each time when it opened our second test project.",
        status: "Not graded",
      },
    },
  },
  "alternatives/chatgpt": {
    ChatGPT: {
      Compatibility: {
        sentence:
          "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "Hacker News capped searches starting September 10, 2023 and March 10, 2024, leaving 37 verified ChatGPT opinions, short of the 40 needed.",
        status: "Too few reports",
      },
    },
    "Open WebUI": {
      Compatibility: {
        sentence:
          "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
    },
    Jan: {
      Compatibility: {
        sentence:
          "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Jan on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Jan.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/claude-code": {
    "Claude Code": {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
    },
    "Codex CLI": {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Codex CLI on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Codex CLI.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/conductor": {
    Conductor: {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have a copy of Conductor to test.",
        status: "Not tested",
      },
    },
    "T3 Code": {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have a copy of Conductor to compare it with.",
        status: "Not tested",
      },
    },
    Emdash: {
      Compatibility: {
        sentence:
          "All three tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have a copy of Conductor to compare it with.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Emdash.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/cursor": {
    Cursor: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn't confirm whether Cursor's desktop app had a dated release in July 2026, so our 12-month record is incomplete.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Cursor is now Grok Build. We couldn’t open its terms page, so we don’t know whether we may publish speed tests.",
        status: "Not tested",
      },
    },
    "VS Code (OSS)": {
      Features: {
        sentence:
          "We couldn’t confirm whether the version Get installs includes Copilot or supports notebooks, debugging and tests.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "VS Code (OSS) has no overall grade yet because its features grade is missing.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We stopped before timing VS Code (OSS) because macOS showed a prompt we couldn’t identify after we started Agent-Native, the app it runs in.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the open source version of VS Code, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
  },
  "alternatives/datagrip": {
    DBeaver: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
    DbGate: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added DbGate on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for DbGate.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/dbdiagram-io": {
    "dbdiagram.io": {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for dbdiagram.io.",
        status: "Too few reports",
      },
    },
    drawDB: {
      Overall: {
        sentence:
          "We made the test files ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
    ChartDB: {
      Overall: {
        sentence:
          "We made the test files ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We added ChartDB on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for ChartDB.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/dropbox": {
    Dropbox: {
      Compatibility: {
        sentence:
          "All three sync your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn't verify every month of updates to Dropbox's file sync app from the combined release notes we checked.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Dropbox sends files through its servers while Syncthing can send them directly between devices, so the network route affects the result.",
        status: "Can't test yet",
      },
    },
    Syncthing: {
      Compatibility: {
        sentence:
          "All three sync your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Dropbox sends files through its servers while Syncthing can send them directly between devices, so the network route affects the result.",
        status: "Can't test yet",
      },
    },
    Nextcloud: {
      Compatibility: {
        sentence:
          "All three sync your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Nextcloud on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Nextcloud.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/excel": {
    "GenOffice Sheets": {
      Development: {
        sentence:
          "GenOffice Sheets first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "The Excel speed test covered only the Mac versions of Excel, GridCraft and LibreOffice Calc.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions about GenOffice Sheets needed to grade user feedback.",
        status: "Too few reports",
      },
    },
    GridCraft: {
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about working with spreadsheets in GridCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Excel": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Excel.",
        status: "No public record",
      },
    },
    "Univer Sheets": {
      Performance: {
        sentence:
          "The free version of Univer Sheets can’t open or save an Excel file, so it can’t do the same jobs as Excel.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/figma": {
    "Agent-Native Design": {
      Compatibility: {
        sentence:
          "We haven’t tested Figma designs in the edition of Agent-Native Design that Get installs.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We left Agent-Native Design out of the speed test, because its picture export failed when we checked it earlier.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Design.",
        status: "Too few reports",
      },
    },
    FigCraft: {
      Compatibility: {
        sentence:
          "We couldn’t sign in to Figma with our test account, so we couldn’t test how Figma designs hold up in FigCraft.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "FigCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FigCraft.",
        status: "Too few reports",
      },
    },
    Figma: {
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
    },
    OpenPencil: {
      Compatibility: {
        sentence:
          "We couldn’t sign in to Figma with our test account, so we couldn’t test how Figma designs hold up in OpenPencil.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the OpenPencil design editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/final-cut-pro": {
    FilmCraft: {
      Compatibility: {
        sentence:
          "We haven’t opened a real Final Cut project in FilmCraft or Kdenlive yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "FilmCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t timed enough shared jobs in these apps for a speed grade yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FilmCraft.",
        status: "Too few reports",
      },
    },
    "Final Cut Pro": {
      Performance: {
        sentence:
          "We haven’t timed enough shared jobs in these apps for a speed grade yet.",
        status: "Not tested",
      },
    },
    Kdenlive: {
      Compatibility: {
        sentence:
          "We haven’t opened a real Final Cut project in FilmCraft or Kdenlive yet.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed enough shared jobs in these apps for a speed grade yet.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a speed test of Shotcut. It quit twice while we were setting up, each time when it opened our second test project.",
        status: "Not graded",
      },
    },
  },
  "alternatives/finder": {
    Finder: {
      Compatibility: {
        sentence:
          "All three manage your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Finder changed.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t graded Finder and RustyFiles for speed. We set up a test on a rented Mac, but our clicks reached it too unevenly for a fair comparison, so we stopped before timing either app.",
        status: "Not graded",
      },
    },
    RustyFiles: {
      Compatibility: {
        sentence:
          "All three manage your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "RustyFiles first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded Finder and RustyFiles for speed. We set up a test on a rented Mac, but our clicks reached it too unevenly for a fair comparison, so we stopped before timing either app.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for RustyFiles.",
        status: "Too few reports",
      },
    },
    muCommander: {
      Compatibility: {
        sentence:
          "muCommander manages your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added muCommander on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for muCommander.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/gmail": {
    "Agent-Native Mail": {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t verify a complete release history for the Mail app in Agent-Native Desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify 11 of the 15 features we checked for Agent-Native Mail.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Agent-Native Mail would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these two, because we have no test mailbox with enough mail for a fair comparison.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Mail.",
        status: "Too few reports",
      },
    },
    Gmail: {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Mobile updates and announcements of gradual rollouts don’t give us a complete record of Gmail releases on the web.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed these two, because we have no test mailbox with enough mail for a fair comparison.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Thunderbird on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/google-calendar": {
    "Agent-Native Calendar": {
      Compatibility: {
        sentence:
          "Agent-Native Calendar couldn’t import the four calendar files with repeating events that we made. We only give a letter for files that other people published.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "We couldn’t verify a complete release history for the Calendar app in Agent-Native Desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify enough features to grade Agent-Native Calendar, including booking reminders and checks for conflicts across calendars.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We need grades for features and file compatibility before we can give Agent-Native Calendar an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Calendar.",
        status: "Too few reports",
      },
    },
    "Google Calendar": {
      Compatibility: {
        sentence:
          "We haven’t checked enough calendar files to tell whether recurring events and time zones survive a return to Google Calendar.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "Google’s announcements don’t tell us which updates reached Calendar on the web in every month we checked.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      Compatibility: {
        sentence:
          "We haven’t checked enough calendar files to tell whether recurring events and time zones survive a move to Thunderbird.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We added Thunderbird on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/google-chrome": {
    Brave: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
  },
  "alternatives/google-docs": {
    "GenOffice Docs": {
      Compatibility: {
        sentence:
          "We didn’t reopen the edited documents in Google Docs to check how they looked.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "GenOffice Docs first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions about GenOffice Docs needed to grade user feedback.",
        status: "Too few reports",
      },
    },
    "Google Docs": {
      Compatibility: {
        sentence:
          "We haven’t checked enough Word files exported from Google Docs to tell whether formatting and edits survive when they return.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn’t verify every month of Google Docs updates on the web from Google’s announcements.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Can't test yet",
      },
    },
    "LibreOffice Writer": {
      Compatibility: {
        sentence:
          "We didn’t reopen the edited documents in Google Docs to check how they looked.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Can't test yet",
      },
    },
    "ONLYOFFICE Document Editor": {
      Compatibility: {
        sentence:
          "We didn’t reopen the edited documents in Google Docs to check how they looked.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in ONLYOFFICE, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    WordCraft: {
      Compatibility: {
        sentence:
          "We didn’t reopen the edited documents in Google Docs to check how they looked.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "WordCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in WordCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/google-photos": {
    "Google Photos": {
      Compatibility: {
        sentence:
          "We haven’t checked whether Google Photos keeps dates and captions when exported photos are added back.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Mobile release dates don’t tell us when Google Photos changed on the web, and we couldn’t verify a complete web history.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed these two because we don’t have the same photo library set up in both.",
        status: "Not tested",
      },
    },
    Immich: {
      Compatibility: {
        sentence:
          "We haven't tested moving photos from Google Photos to Immich.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed these two because we don’t have the same photo library set up in both.",
        status: "Not tested",
      },
    },
    "Ente Photos": {
      Compatibility: {
        sentence:
          "We added Ente Photos on December 24, 2026, and haven’t tested moving photos from Google Photos to Ente Photos yet.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We added Ente Photos on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Ente Photos.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/google-sheets": {
    "Google Sheets": {
      Compatibility: {
        sentence:
          "We haven’t tested whether Google Sheets keeps number formatting when it reopens its own Excel exports.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of Google Sheets updates on the web.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t find a fair way to time these apps against each other. Google Sheets works with Google’s servers, so our times would partly measure the internet connection.",
        status: "Can't test yet",
      },
    },
    GridCraft: {
      Compatibility: {
        sentence:
          "We removed our file test because of a problem with how we set up the browser, so GridCraft has no count here for now.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about working with spreadsheets in GridCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Univer Sheets": {
      Performance: {
        sentence:
          "We couldn’t find a fair way to time these apps against each other. Google Sheets works with Google’s servers, so our times would partly measure the internet connection.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/illustrator": {
    "Adobe Illustrator": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "SVG-Edit": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for SVG-Edit.",
        status: "Too few reports",
      },
    },
    VectorCraft: {
      Development: {
        sentence:
          "VectorCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for VectorCraft.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/indesign": {
    "Adobe InDesign": {
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in InDesign and DesignCraft yet.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 layouts have a clear result. Here 16 did.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "DesignCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in InDesign and DesignCraft yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for DesignCraft.",
        status: "Too few reports",
      },
    },
    Scribus: {
      Overall: {
        sentence:
          "None of the 14 layouts we counted came in unchanged. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 layouts have a clear result. Here 14 did, and none of them came in unchanged.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "Scribus 1.6 can only search and replace in one text at a time, so it can’t do all three jobs in our speed test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Scribus.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/lightroom": {
    "Adobe Lightroom": {
      Compatibility: {
        sentence:
          "We haven’t checked whether Lightroom keeps adjustments editable when exported raw photos are reopened.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven't timed importing, adjusting and exporting the same set of raw photos in Lightroom and LightCraft yet.",
        status: "Not tested",
      },
    },
    LightCraft: {
      Compatibility: {
        sentence:
          "LightCraft’s documentation says it reads some of Lightroom’s edits but saves its own in a different format. We haven’t tested its files in Lightroom.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "LightCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't timed importing, adjusting and exporting the same set of raw photos in Lightroom and LightCraft yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LightCraft.",
        status: "Too few reports",
      },
    },
    darktable: {
      Compatibility: {
        sentence:
          "We haven’t checked whether darktable keeps adjustments editable when photos are reopened in another app.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We added darktable on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for darktable.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/loom": {
    "Agent-Native Clips": {
      Compatibility: {
        sentence:
          "We didn’t have the paid Loom Business plan needed to download recordings and upload edited copies for comparison.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We need a file compatibility grade for Agent-Native Clips before we can give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for all three apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Agent-Native Clips screen recorder, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Loom: {
      Compatibility: {
        sentence:
          "We didn’t have the paid Loom Business plan needed to download recordings and upload edited copies for comparison.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for all three apps.",
        status: "Can't test yet",
      },
    },
    Cap: {
      Compatibility: {
        sentence:
          "We added Cap on December 24, 2026, and haven’t checked whether its Loom imports and exported files open cleanly in the other apps yet.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for all three apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Cap.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/lucidchart": {
    Excalidraw: {
      Compatibility: {
        sentence:
          "We couldn’t verify a file format that keeps shapes and connections editable when a diagram goes back to Lucidchart.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Adding a table means editing text, drawing shapes or changing a database model, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
    },
    Lucidchart: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have a separate Lucidchart test account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release notes cover several Lucid apps, so we couldn’t verify which months brought updates to Lucidchart.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't verify whether you can draw in Lucidchart without an account, so we haven't graded its features.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn't grade Lucidchart's features or file compatibility, so we can't give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "Adding a table means editing text, drawing shapes or changing a database model, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Lucidchart.",
        status: "Too few reports",
      },
    },
    "Mermaid Live Editor": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have a separate Lucidchart test account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t find dated releases for Mermaid Live Editor itself, separate from the diagram language it uses.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Adding a table means editing text, drawing shapes or changing a database model, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Mermaid Live Editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    drawDB: {
      Compatibility: {
        sentence:
          "We couldn’t verify a file format that keeps shapes and connections editable when a diagram goes back to Lucidchart.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "Adding a table means editing text, drawing shapes or changing a database model, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/manus": {
    Manus: {
      Compatibility: {
        sentence:
          "These assistants work on tasks, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "The Manus update list leaves out the years, so we couldn’t tell which releases fell in the past 12 months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified 33 firsthand opinions about Manus, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "These assistants work on tasks, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "Hacker News capped one OpenClaw search at the newest 1,000 matches, leaving fewer than 40 verified opinions to grade.",
        status: "Too few reports",
      },
    },
    "Hermes Agent": {
      Compatibility: {
        sentence:
          "These assistants work on tasks, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Hermes Agent on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Hermes Agent.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/midjourney": {
    ComfyUI: {
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Midjourney makes pictures on its own servers, while ComfyUI normally uses your computer, so a timing would mostly compare the machines.",
        status: "Can't test yet",
      },
    },
    Midjourney: {
      Features: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow to edit and send back.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to the Midjourney app.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Midjourney makes pictures on its own servers, while ComfyUI normally uses your computer, so a timing would mostly compare the machines.",
        status: "Can't test yet",
      },
    },
    InvokeAI: {
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain InvokeAI settings to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added InvokeAI on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for InvokeAI.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/miro": {
    Excalidraw: {
      Compatibility: {
        sentence:
          "We haven’t tested Miro boards in Excalidraw, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
    },
    "Mermaid Live Editor": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t find dated releases for Mermaid Live Editor itself, separate from the diagram language it uses.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Mermaid Live Editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Miro: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of Miro releases for the past 12 months.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify whether Miro lets you draw without an account, works offline or turns Mermaid text into a diagram.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn't grade Miro's features or file compatibility, so we can't give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
    },
  },
  "alternatives/notion": {
    AFFiNE: {
      Overall: {
        sentence:
          "We made the test pages ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed Notion, AppFlowy or AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AFFiNE.",
        status: "Too few reports",
      },
    },
    AppFlowy: {
      Overall: {
        sentence:
          "We made the test pages ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed Notion, AppFlowy or AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AppFlowy.",
        status: "Too few reports",
      },
    },
    Notion: {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 20 pages by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Notion, AppFlowy or AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
    },
  },
  "alternatives/omnigraffle": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Graphviz Online lays out diagrams from text while visual editors place shapes, so changing a label involves different work.",
        status: "Can't test yet",
      },
    },
    "Graphviz Online": {
      Compatibility: {
        sentence:
          "OmniGraffle can open DOT files, but we couldn’t verify a way to send editable diagrams in the other direction.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We found no dated releases for Graphviz Online itself, the web editor used here.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Graphviz Online lays out diagrams from text while visual editors place shapes, so changing a label involves different work.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Graphviz Online editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    OmniGraffle: {
      Performance: {
        sentence:
          "Graphviz Online lays out diagrams from text while visual editors place shapes, so changing a label involves different work.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for OmniGraffle.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/onenote": {
    AFFiNE: {
      Compatibility: {
        sentence:
          "We found a way to import OneNote sections, but no way to send an editable notebook back.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same notebook set up in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AFFiNE.",
        status: "Too few reports",
      },
    },
    "Microsoft OneNote": {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 20 OneNote notebooks by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for OneNote.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test an exported notebook to give OneNote an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same notebook set up in each app.",
        status: "Can't test yet",
      },
    },
    NoteCraft: {
      Compatibility: {
        sentence:
          "We found a way to import OneNote sections, but no way to send an editable notebook back.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "NoteCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same notebook set up in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for NoteCraft.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/outlook": {
    MailCraft: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 20 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "MailCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps. MailCraft’s maker says its Mac app isn’t signed with an Apple certificate yet, so we didn’t install it for a speed test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the MailCraft email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Outlook": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 20 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for Outlook.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test whether exported drafts stayed editable to give Outlook an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps. MailCraft’s maker says its Mac app isn’t signed with an Apple certificate yet, so we didn’t install it for a speed test.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 20 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We added Thunderbird on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/photoshop": {
    "Adobe Photoshop": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Compositor: {
      Development: {
        sentence:
          "Compositor first came out in September 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Compositor photo editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    PhotoCraft: {
      Development: {
        sentence:
          "PhotoCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/pitch": {
    DeckCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 files have a clear result. Here 19 did.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "DeckCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We added DeckCraft to this page on December 24, 2026, and haven’t timed it against Pitch yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Open Slide": {
      Performance: {
        sentence:
          "We can’t finish timing these apps without a Pitch test account.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Pitch: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because the PowerPoint export we’d need is part of a paid Pitch plan.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We can’t finish timing these apps without a Pitch test account.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Pitch presentation app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/pixelmator": {
    Compositor: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t make the set of Pixelmator Pro files we’d need to test it.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "Compositor first came out in September 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Compositor photo editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    PhotoCraft: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t make the set of Pixelmator Pro files we’d need to test it.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "PhotoCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "Pixelmator Pro": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/powerpoint": {
    DeckCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 files have a clear result. Here 19 did.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "DeckCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft PowerPoint": {
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for PowerPoint.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
    },
    "Open Slide": {
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/premiere-pro": {
    FilmCraft: {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 20 files by other people that we’re allowed to use.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "FilmCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We made the test timelines ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FilmCraft.",
        status: "Too few reports",
      },
    },
    Kdenlive: {
      Compatibility: {
        sentence:
          "We only tried timelines we made ourselves, so Kdenlive has no Compatibility grade.",
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We made the test timelines ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
    "Premiere Pro": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Premiere Pro on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a speed test of Shotcut. It quit twice while we were setting up, each time when it opened our second test project.",
        status: "Not graded",
      },
    },
  },
  "alternatives/sibelius": {
    "MuseScore Studio": {
      Compatibility: {
        sentence:
          "We couldn’t activate the Sibelius trial to check whether it would reopen scores edited in MuseScore Studio.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We can't give MuseScore Studio an overall grade without checking how edited scores reopen in Sibelius.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We don’t have a common way to time how long each app takes to transpose and lay out the same score.",
        status: "Can't test yet",
      },
    },
    Sibelius: {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of Sibelius desktop releases, and some listed versions have no dates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We don’t have a common way to time how long each app takes to transpose and lay out the same score.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Sibelius.",
        status: "Too few reports",
      },
    },
    "LilyPond and Frescobaldi": {
      Compatibility: {
        sentence:
          "We couldn’t activate the Sibelius trial to check scores sent back to it. On the way into LilyPond, one of 20 MusicXML scores came out right.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "LilyPond builds a score from typed text, so it has no click-to-change step like Sibelius for our speed test to time.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LilyPond and Frescobaldi.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/solidworks": {
    FreeCAD: {
      Compatibility: {
        sentence:
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD and SolidCraft.",
        status: "Can't test yet",
      },
    },
    SOLIDWORKS: {
      Development: {
        sentence:
          "We couldn’t verify when SOLIDWORKS issued desktop updates because its service pack calendar was unavailable.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD and SolidCraft.",
        status: "Can't test yet",
      },
    },
    SolidCraft: {
      Compatibility: {
        sentence:
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "SolidCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD and SolidCraft.",
        status: "Can't test yet",
      },
    },
  },
  "alternatives/substance-3d-designer": {
    "Material Maker": {
      Performance: {
        sentence: "We haven’t timed these apps on the same material.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Material Maker.",
        status: "Too few reports",
      },
    },
    MaterialCraft: {
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "Only 4 of the 12 saved copies looked right in Designer to both of our AI readers. Counting that would lower this score by more than 10 points, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for MaterialCraft.",
        status: "Too few reports",
      },
    },
    "Substance 3D Designer": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about Substance 3D Designer, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/substance-3d-painter": {
    ArmorPaint: {
      Compatibility: {
        sentence:
          "We didn't try opening Substance 3D Painter projects in ArmorPaint.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We tried our own build of ArmorPaint on Linux. We haven’t bought the Mac app or timed it against Painter.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for ArmorPaint.",
        status: "Too few reports",
      },
    },
    "Material Maker": {
      Performance: {
        sentence: "We haven’t timed these apps on the same model.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Material Maker.",
        status: "Too few reports",
      },
    },
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven't verified the 40 firsthand opinions needed to grade user feedback for Substance 3D Painter.",
        status: "Too few reports",
      },
    },
    TextureCraft: {
      Compatibility: {
        sentence:
          "Its makers’ own file list leaves out Painter projects, and we haven’t tested one in the app.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "TextureCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t tested Painter projects in TextureCraft. The result could change the Overall score a lot, so we’re holding it back.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for TextureCraft.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/superhuman": {
    "Agent-Native Mail": {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t verify a complete release history for the Mail app in Agent-Native Desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify 14 of the 19 features we checked for Agent-Native Mail.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Agent-Native Mail would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a paid Superhuman account for testing.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Mail.",
        status: "Too few reports",
      },
    },
    Superhuman: {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Superhuman Mail on desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm a few of its features, and they could change the grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Superhuman would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a paid Superhuman account for testing.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Superhuman email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Thunderbird: {
      Compatibility: {
        sentence:
          "All three open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added Thunderbird on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/tableplus": {
    DBeaver: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
    TablePlus: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
    DbGate: {
      Compatibility: {
        sentence:
          "All three apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added DbGate on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for DbGate.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/tinypng": {
    Squoosh: {
      Compatibility: {
        sentence:
          "TinyPNG’s website refused our test uploads, so we couldn’t run the same pictures through all three apps.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh and MAZANOKE work in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Squoosh.",
        status: "Too few reports",
      },
    },
    TinyPNG: {
      Compatibility: {
        sentence:
          "TinyPNG’s website refused our test uploads, so we couldn’t run the same pictures through all three apps.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We found posts about changes to TinyPNG but no complete dated release history for the web compressor.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh and MAZANOKE work in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for TinyPNG.",
        status: "Too few reports",
      },
    },
    MAZANOKE: {
      Compatibility: {
        sentence:
          "TinyPNG’s website refused our test uploads, so we couldn’t run the same pictures through all three apps.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh and MAZANOKE work in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for MAZANOKE.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/tldraw": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We haven’t graded Excalidraw and tldraw for speed. In a trial run with a 995-shape board, both apps finished every job in under half a second, too quick for a fair grade.",
        status: "Not graded",
      },
    },
    tldraw: {
      Development: {
        sentence:
          "The release notes we found cover tools for developers, so they can’t tell us when the tldraw web app changed.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We haven’t graded Excalidraw and tldraw for speed. In a trial run with a 995-shape board, both apps finished every job in under half a second, too quick for a fair grade.",
        status: "Not graded",
      },
    },
    AFFiNE: {
      Compatibility: {
        sentence:
          "We added AFFiNE on December 24, 2026, and haven’t tested how its boards transfer to or from tldraw and Excalidraw.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We added AFFiNE on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AFFiNE.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/todoist": {
    "Super Productivity": {
      Compatibility: {
        sentence:
          "We haven’t graded this. Super Productivity has a Todoist import, but it needs a key to the Todoist account, and we didn’t try it.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t test saving and reopening files in Todoist.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We haven’t graded this. Vikunja can bring in Todoist tasks, but its guide doesn’t list an export that Todoist can open.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 21 firsthand opinions about Vikunja, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/typora": {
    MarkText: {
      Performance: {
        sentence:
          "MarkText’s release notes say the Mac download is unsigned, and a Mac’s own command-line check rejected our copy, so we didn’t time it.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 4 firsthand opinions about MarkText, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    Typora: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Typora lists some versions without dates, so we couldn’t verify which months had updates.",
        status: "No public record",
      },
    },
    Zettlr: {
      Overall: {
        sentence:
          "Only 3 of 18 Markdown files passed. Counting that would lower this score by more than 10 points, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 32 firsthand opinions about Zettlr, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/vs-code": {
    "VS Code (OSS)": {
      Features: {
        sentence:
          "We couldn’t confirm whether the version Get installs includes Copilot or supports notebooks, debugging and tests.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "VS Code (OSS) has no overall grade yet because its features grade is missing.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We stopped before timing VS Code (OSS) because macOS showed a prompt we couldn’t identify after we started Agent-Native, the app it runs in.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the open source version of VS Code, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
  },
  "alternatives/warp": {
    Ghostty: {
      Compatibility: {
        sentence:
          "All three terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "All three terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
    },
    iTerm2: {
      Compatibility: {
        sentence:
          "All three terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We added iTerm2 on December 24, 2026, and haven’t timed it yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for iTerm2.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/word": {
    "GenOffice Docs": {
      Development: {
        sentence:
          "GenOffice Docs first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We’ve checked how these documents look back in Word, but not yet in GenOffice itself. That could change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions about GenOffice Docs needed to grade user feedback.",
        status: "Too few reports",
      },
    },
    "LibreOffice Writer": {
      Overall: {
        sentence:
          "Only 3 of 12 documents came back right in Word. Counting that would lower the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "Microsoft Word": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Word.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "ONLYOFFICE Document Editor": {
      Overall: {
        sentence:
          "We’ve checked how these documents look back in Word, but not yet in ONLYOFFICE itself. That could change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in ONLYOFFICE, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    WordCraft: {
      Development: {
        sentence:
          "WordCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "Only 4 of the 12 documents looked right both in WordCraft and back in Word. Counting that would lower the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in WordCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/appflowy": {
    AppFlowy: {
      Overall: {
        sentence:
          "We made the test pages ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed Notion or AppFlowy, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AppFlowy.",
        status: "Too few reports",
      },
    },
    Notion: {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 20 pages by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Notion or AppFlowy, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
    },
  },
  "reviews/audacity": {
    "Adobe Audition": {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Audition on desktop.",
        status: "No public record",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Adobe Audition.",
        status: "Too few reports",
      },
    },
    Audacity: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/brave": {
    Brave: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/cadcraft": {
    CADCraft: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "CADCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for CADCraft.",
        status: "Too few reports",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/calendar": {
    "Agent-Native Calendar": {
      Compatibility: {
        sentence:
          "Agent-Native Calendar couldn’t import the four calendar files with repeating events that we made. We only give a letter for files that other people published.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "We couldn’t verify a complete release history for the Calendar app in Agent-Native Desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify enough features to grade Agent-Native Calendar, including booking reminders and checks for conflicts across calendars.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We need grades for features and file compatibility before we can give Agent-Native Calendar an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Calendar.",
        status: "Too few reports",
      },
    },
    "Google Calendar": {
      Compatibility: {
        sentence:
          "We haven’t checked enough calendar files to tell whether recurring events and time zones survive a return to Google Calendar.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "Google’s announcements don’t tell us which updates reached Calendar on the web in every month we checked.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
  },
  "reviews/clips": {
    "Agent-Native Clips": {
      Compatibility: {
        sentence:
          "We didn’t have the paid Loom Business plan needed to download recordings and upload edited copies for comparison.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We need a file compatibility grade for Agent-Native Clips before we can give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for Loom and Agent-Native Clips.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Agent-Native Clips screen recorder, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Loom: {
      Compatibility: {
        sentence:
          "We didn’t have the paid Loom Business plan needed to download recordings and upload edited copies for comparison.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for Loom and Agent-Native Clips.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/code-server": {
    "VS Code (OSS)": {
      Features: {
        sentence:
          "We couldn’t confirm whether the version Get installs includes Copilot or supports notebooks, debugging and tests.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "VS Code (OSS) has no overall grade yet because its features grade is missing.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We stopped before timing VS Code (OSS) because macOS showed a prompt we couldn’t identify after we started Agent-Native, the app it runs in.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the open source version of VS Code, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/comfyui": {
    ComfyUI: {
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Midjourney makes pictures on its own servers, while ComfyUI normally uses your computer, so a timing would mostly compare the machines.",
        status: "Can't test yet",
      },
    },
    Midjourney: {
      Features: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow to edit and send back.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to the Midjourney app.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Midjourney makes pictures on its own servers, while ComfyUI normally uses your computer, so a timing would mostly compare the machines.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/compositor": {
    "Adobe Photoshop": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Compositor: {
      Development: {
        sentence:
          "Compositor first came out in September 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Compositor photo editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/concat": {
    CapCut: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release dates we found cover mobile devices, leaving us without a complete record for CapCut on desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t confirm whether CapCut can exchange editable timelines with other editors, and the answer could change its grade.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for CapCut.",
        status: "Too few reports",
      },
    },
    Concat: {
      Compatibility: {
        sentence:
          "We haven’t checked how videos and captions exported from Concat look in CapCut.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Concat first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We don't have a fair way to time opening a project or jumping to frames across these video editors.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Concat video editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/dbeaver": {
    DBeaver: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/deckcraft": {
    DeckCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 files have a clear result. Here 19 did.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "DeckCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft PowerPoint": {
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for PowerPoint.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/designcraft": {
    "Adobe InDesign": {
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in InDesign and DesignCraft yet.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 layouts have a clear result. Here 16 did.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "DesignCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in InDesign and DesignCraft yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for DesignCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/drawdb": {
    "dbdiagram.io": {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for dbdiagram.io.",
        status: "Too few reports",
      },
    },
    drawDB: {
      Overall: {
        sentence:
          "We made the test files ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
  },
  "reviews/effectcraft": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe After Effects on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
      },
    },
    EffectCraft: {
      Compatibility: {
        sentence:
          "We built these 20 projects ourselves, and we couldn’t find 20 by other people that we’re allowed to use, so there’s no file grade.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "EffectCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We made the test projects ourselves, so they don’t earn a grade. Counting them would change Overall a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for EffectCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/excalidraw": {
    Excalidraw: {
      Compatibility: {
        sentence:
          "We haven’t tested Miro boards in Excalidraw, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
    },
    Miro: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of Miro releases for the past 12 months.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify whether Miro lets you draw without an account, works offline or turns Mermaid text into a diagram.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn't grade Miro's features or file compatibility, so we can't give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because our test account could only join an existing Miro team.",
        status: "Not tested",
      },
    },
  },
  "reviews/figcraft": {
    FigCraft: {
      Compatibility: {
        sentence:
          "We couldn’t sign in to Figma with our test account, so we couldn’t test how Figma designs hold up in FigCraft.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "FigCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FigCraft.",
        status: "Too few reports",
      },
    },
    Figma: {
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
    },
  },
  "reviews/filmcraft": {
    FilmCraft: {
      Development: {
        sentence:
          "FilmCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We made the test timelines ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for FilmCraft.",
        status: "Too few reports",
      },
    },
    "Premiere Pro": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Premiere Pro on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
  },
  "reviews/freecad": {
    FreeCAD: {
      Compatibility: {
        sentence:
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD.",
        status: "Can't test yet",
      },
    },
    SOLIDWORKS: {
      Development: {
        sentence:
          "We couldn’t verify when SOLIDWORKS issued desktop updates because its service pack calendar was unavailable.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as FreeCAD.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/ghostty": {
    Ghostty: {
      Compatibility: {
        sentence:
          "Both terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "Both terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/graphviz": {
    "Graphviz Online": {
      Compatibility: {
        sentence:
          "OmniGraffle can open DOT files, but we couldn’t verify a way to send editable diagrams in the other direction.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We found no dated releases for Graphviz Online itself, the web editor used here.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Graphviz Online lays out diagrams from text while visual editors place shapes, so changing a label involves different work.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Graphviz Online editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    OmniGraffle: {
      Performance: {
        sentence:
          "Graphviz Online lays out diagrams from text while visual editors place shapes, so changing a label involves different work.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for OmniGraffle.",
        status: "Too few reports",
      },
    },
  },
  "reviews/gridcraft": {
    GridCraft: {
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about working with spreadsheets in GridCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Excel": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Excel.",
        status: "No public record",
      },
    },
  },
  "reviews/helio": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
    },
    Helio: {
      Compatibility: {
        sentence:
          "We didn’t have MIDI files exported from Ableton Live to check how edits in Helio held up.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "Helio's GitHub change list has version numbers without dates, and we couldn't check its website for dated releases.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Helio music sequencer, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/hyperframes": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe After Effects on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have one project that both apps open.",
        status: "Not tested",
      },
    },
    HyperFrames: {
      Compatibility: {
        sentence:
          "We didn’t have the paid Bodymovin add-on to export animations from After Effects for testing in HyperFrames.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have one project that both apps open.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for HyperFrames.",
        status: "Too few reports",
      },
    },
  },
  "reviews/immich": {
    "Google Photos": {
      Compatibility: {
        sentence:
          "We haven’t checked whether Google Photos keeps dates and captions when exported photos are added back.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Mobile release dates don’t tell us when Google Photos changed on the web, and we couldn’t verify a complete web history.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed these two because we don’t have the same photo library set up in both.",
        status: "Not tested",
      },
    },
    Immich: {
      Compatibility: {
        sentence:
          "We haven't tested moving photos from Google Photos to Immich.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed these two because we don’t have the same photo library set up in both.",
        status: "Not tested",
      },
    },
  },
  "reviews/kdenlive": {
    Kdenlive: {
      Compatibility: {
        sentence:
          "We only tried timelines we made ourselves, so Kdenlive has no Compatibility grade.",
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We made the test timelines ourselves, so they don’t earn a grade. Counting them would change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
    "Premiere Pro": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Premiere Pro on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
  },
  "reviews/librecad": {
    LibreCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 10 firsthand opinions about LibreCAD, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/lightcraft": {
    "Adobe Lightroom": {
      Compatibility: {
        sentence:
          "We haven’t checked whether Lightroom keeps adjustments editable when exported raw photos are reopened.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven't timed importing, adjusting and exporting the same set of raw photos in Lightroom and LightCraft yet.",
        status: "Not tested",
      },
    },
    LightCraft: {
      Compatibility: {
        sentence:
          "LightCraft’s documentation says it reads some of Lightroom’s edits but saves its own in a different format. We haven’t tested its files in Lightroom.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "LightCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven't timed importing, adjusting and exporting the same set of raw photos in Lightroom and LightCraft yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LightCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/mail": {
    "Agent-Native Mail": {
      Compatibility: {
        sentence:
          "Both apps open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn’t verify a complete release history for the Mail app in Agent-Native Desktop.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn’t verify 11 of the 15 features we checked for Agent-Native Mail.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Agent-Native Mail would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these two, because we have no test mailbox with enough mail for a fair comparison.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Agent-Native Mail.",
        status: "Too few reports",
      },
    },
    Gmail: {
      Compatibility: {
        sentence:
          "Both apps open the same mailbox, so there’s no mail file to convert.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Mobile updates and announcements of gradual rollouts don’t give us a complete record of Gmail releases on the web.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t timed these two, because we have no test mailbox with enough mail for a fair comparison.",
        status: "Not tested",
      },
    },
  },
  "reviews/mailcraft": {
    MailCraft: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 20 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "MailCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps. MailCraft’s maker says its Mac app isn’t signed with an Apple certificate yet, so we didn’t install it for a speed test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the MailCraft email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Outlook": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 20 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for Outlook.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test whether exported drafts stayed editable to give Outlook an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps. MailCraft’s maker says its Mac app isn’t signed with an Apple certificate yet, so we didn’t install it for a speed test.",
        status: "Not tested",
      },
    },
  },
  "reviews/marktext": {
    MarkText: {
      Performance: {
        sentence:
          "MarkText’s release notes say the Mac download is unsigned, and a Mac’s own command-line check rejected our copy, so we didn’t time it.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 4 firsthand opinions about MarkText, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    Typora: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Typora lists some versions without dates, so we couldn’t verify which months had updates.",
        status: "No public record",
      },
    },
  },
  "reviews/materialcraft": {
    MaterialCraft: {
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "Only 4 of the 12 saved copies looked right in Designer to both of our AI readers. Counting that would lower this score by more than 10 points, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for MaterialCraft.",
        status: "Too few reports",
      },
    },
    "Substance 3D Designer": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about Substance 3D Designer, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/memos": {
    "Apple Notes": {
      Compatibility: {
        sentence:
          "We could export only 13 of the 20 notes needed for a grade because Apple Notes didn’t import every file.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Apple Notes changed.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test enough exported notes to give Apple Notes an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We didn’t have the same set of notes in each app to check that every search covered the whole collection.",
        status: "Can't test yet",
      },
    },
    Memos: {
      Compatibility: {
        sentence:
          "Memos’ import page asks for a ZIP file exported by Memos. We found no way there to bring in a note from Apple Notes.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We’re still checking whether Memos can bring in notes exported from Apple Notes. The result could change its Overall score a lot, so we’re holding it back.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn’t have the same set of notes in each app to check that every search covered the whole collection.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 40 firsthand opinions about Memos needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
  },
  "reviews/mermaid": {
    Lucidchart: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have a separate Lucidchart test account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release notes cover several Lucid apps, so we couldn’t verify which months brought updates to Lucidchart.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't verify whether you can draw in Lucidchart without an account, so we haven't graded its features.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn't grade Lucidchart's features or file compatibility, so we can't give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "Adding a table can mean editing text or drawing shapes, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Lucidchart.",
        status: "Too few reports",
      },
    },
    "Mermaid Live Editor": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have a separate Lucidchart test account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t find dated releases for Mermaid Live Editor itself, separate from the diagram language it uses.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Adding a table can mean editing text or drawing shapes, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Mermaid Live Editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/musescore": {
    "MuseScore Studio": {
      Compatibility: {
        sentence:
          "We couldn’t activate the Sibelius trial to check whether it would reopen scores edited in MuseScore Studio.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We can't give MuseScore Studio an overall grade without checking how edited scores reopen in Sibelius.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We don’t have a common way to time how long Sibelius and MuseScore Studio take to transpose and lay out the same score.",
        status: "Can't test yet",
      },
    },
    Sibelius: {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of Sibelius desktop releases, and some listed versions have no dates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We don’t have a common way to time how long Sibelius and MuseScore Studio take to transpose and lay out the same score.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Sibelius.",
        status: "Too few reports",
      },
    },
  },
  "reviews/notecraft": {
    "Microsoft OneNote": {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 20 OneNote notebooks by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for OneNote.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t verify enough features or test an exported notebook to give OneNote an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same notebook set up in each app.",
        status: "Can't test yet",
      },
    },
    NoteCraft: {
      Compatibility: {
        sentence:
          "We found a way to import OneNote sections, but no way to send an editable notebook back.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "NoteCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same notebook set up in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for NoteCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/onlyoffice": {
    "Microsoft Word": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Word.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "ONLYOFFICE Document Editor": {
      Overall: {
        sentence:
          "We’ve checked how these documents look back in Word, but not yet in ONLYOFFICE itself. That could change the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in ONLYOFFICE, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/open-webui": {
    ChatGPT: {
      Compatibility: {
        sentence:
          "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "Hacker News capped searches starting September 10, 2023 and March 10, 2024, leaving 37 verified ChatGPT opinions, short of the 40 needed.",
        status: "Too few reports",
      },
    },
    "Open WebUI": {
      Compatibility: {
        sentence:
          "These chat tools work with conversations, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/openclaw": {
    Manus: {
      Compatibility: {
        sentence:
          "These assistants work on tasks, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "The Manus update list leaves out the years, so we couldn’t tell which releases fell in the past 12 months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified 33 firsthand opinions about Manus, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "These assistants work on tasks, so there’s no shared project file to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "Hacker News capped one OpenClaw search at the newest 1,000 matches, leaving fewer than 40 verified opinions to grade.",
        status: "Too few reports",
      },
    },
  },
  "reviews/opencode": {
    "Claude Code": {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/opendaw": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
    },
    openDAW: {
      Development: {
        sentence:
          "We found release dates for parts of openDAW but none for the music app itself.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "We couldn't establish a fair speed test with the same instruments playing every part of the score in each app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for openDAW.",
        status: "Too few reports",
      },
    },
  },
  "reviews/openpencil": {
    Figma: {
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
    },
    OpenPencil: {
      Compatibility: {
        sentence:
          "We couldn’t sign in to Figma with our test account, so we couldn’t test how Figma designs hold up in OpenPencil.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t graded speed here. Each of the three jobs we tried took FigCraft less than a second, which is too short for a fair comparison.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the OpenPencil design editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/openslide": {
    "Microsoft PowerPoint": {
      Development: {
        sentence:
          "We couldn't check a full year of dated releases for PowerPoint.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven't verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
    },
    "Open Slide": {
      Performance: {
        sentence:
          "We haven’t verified a third task we can time fairly on the same presentation across these apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/pdfcraft": {
    "Adobe Acrobat": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Acrobat on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
      },
    },
    PdfCraft: {
      Development: {
        sentence:
          "PdfCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for PdfCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/photocraft": {
    "Adobe Photoshop": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    PhotoCraft: {
      Development: {
        sentence:
          "PhotoCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/posthog": {
    Amplitude: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same events loaded into both.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 40 firsthand opinions about Amplitude needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
    PostHog: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have the same events loaded into both.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/qcad": {
    "QCAD Community": {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about QCAD Community Edition, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We haven't timed the same drawing edits across these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/rustyfiles": {
    Finder: {
      Compatibility: {
        sentence:
          "Both apps manage your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Finder changed.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t graded Finder and RustyFiles for speed. We set up a test on a rented Mac, but our clicks reached it too unevenly for a fair comparison, so we stopped before timing either app.",
        status: "Not graded",
      },
    },
    RustyFiles: {
      Compatibility: {
        sentence:
          "Both apps manage your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "RustyFiles first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We haven’t graded Finder and RustyFiles for speed. We set up a test on a rented Mac, but our clicks reached it too unevenly for a fair comparison, so we stopped before timing either app.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for RustyFiles.",
        status: "Too few reports",
      },
    },
  },
  "reviews/shotcut": {
    "Premiere Pro": {
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Premiere Pro on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t finished timing these video editors on the same project.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a speed test of Shotcut. It quit twice while we were setting up, each time when it opened our second test project.",
        status: "Not graded",
      },
    },
  },
  "reviews/solidcraft": {
    SOLIDWORKS: {
      Development: {
        sentence:
          "We couldn’t verify when SOLIDWORKS issued desktop updates because its service pack calendar was unavailable.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as SolidCraft.",
        status: "Can't test yet",
      },
    },
    SolidCraft: {
      Compatibility: {
        sentence:
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "SolidCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "SOLIDWORKS only runs on Windows, so we can’t time it on the same Mac as SolidCraft.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/soundcraft": {
    "Adobe Audition": {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Audition on desktop.",
        status: "No public record",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Adobe Audition.",
        status: "Too few reports",
      },
    },
    SoundCraft: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "SoundCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the SoundCraft audio editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/squoosh": {
    Squoosh: {
      Compatibility: {
        sentence:
          "TinyPNG’s website refused our test uploads, so we couldn’t run the same pictures through both.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh works in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Squoosh.",
        status: "Too few reports",
      },
    },
    TinyPNG: {
      Compatibility: {
        sentence:
          "TinyPNG’s website refused our test uploads, so we couldn’t run the same pictures through both.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We found posts about changes to TinyPNG but no complete dated release history for the web compressor.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh works in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for TinyPNG.",
        status: "Too few reports",
      },
    },
  },
  "reviews/stackedit": {
    StackEdit: {
      Performance: {
        sentence: "We haven’t timed StackEdit and Typora on the same document.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for StackEdit.",
        status: "Too few reports",
      },
    },
    Typora: {
      Development: {
        sentence:
          "Typora lists some versions without dates, so we couldn’t verify which months had updates.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t timed StackEdit and Typora on the same document.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/super-productivity": {
    "Super Productivity": {
      Compatibility: {
        sentence:
          "We haven’t graded this. Super Productivity has a Todoist import, but it needs a key to the Todoist account, and we didn’t try it.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t test saving and reopening files in Todoist.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
  },
  "reviews/svgedit": {
    "Adobe Illustrator": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "SVG-Edit": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for SVG-Edit.",
        status: "Too few reports",
      },
    },
  },
  "reviews/syncthing": {
    Dropbox: {
      Compatibility: {
        sentence:
          "Both apps sync your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "We couldn't verify every month of updates to Dropbox's file sync app from the combined release notes we checked.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Dropbox sends files through its servers while Syncthing can send them directly between devices, so the network route affects the result.",
        status: "Can't test yet",
      },
    },
    Syncthing: {
      Compatibility: {
        sentence:
          "Both apps sync your existing files, so switching doesn’t require converting them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Dropbox sends files through its servers while Syncthing can send them directly between devices, so the network route affects the result.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/t3": {
    Conductor: {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have a copy of Conductor to test.",
        status: "Not tested",
      },
    },
    "T3 Code": {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We haven’t timed this, because we don’t have a copy of Conductor to compare it with.",
        status: "Not tested",
      },
    },
  },
  "reviews/texturecraft": {
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven't verified the 40 firsthand opinions needed to grade user feedback for Substance 3D Painter.",
        status: "Too few reports",
      },
    },
    TextureCraft: {
      Compatibility: {
        sentence:
          "Its makers’ own file list leaves out Painter projects, and we haven’t tested one in the app.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "TextureCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t tested Painter projects in TextureCraft. The result could change the Overall score a lot, so we’re holding it back.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for TextureCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/univer": {
    "Microsoft Excel": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Excel.",
        status: "No public record",
      },
    },
    "Univer Sheets": {
      Performance: {
        sentence:
          "The free version of Univer Sheets can’t open or save an Excel file, so it can’t do the same jobs as Excel.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/vectorcraft": {
    "Adobe Illustrator": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    VectorCraft: {
      Development: {
        sentence:
          "VectorCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for VectorCraft.",
        status: "Too few reports",
      },
    },
  },
  "reviews/vikunja": {
    Todoist: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t test saving and reopening files in Todoist.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We haven’t graded this. Vikunja can bring in Todoist tasks, but its guide doesn’t list an export that Todoist can open.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 21 firsthand opinions about Vikunja, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
  },
  "reviews/wordcraft": {
    "Microsoft Word": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Word.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    WordCraft: {
      Development: {
        sentence:
          "WordCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "Only 4 of the 12 documents looked right both in WordCraft and back in Word. Counting that would lower the Overall score a lot, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about editing documents in WordCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/zed": {
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files, so there’s no editor project to convert.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/zen": {
    Arc: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Development: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Features: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Overall: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026.",
        status: "No longer available",
      },
      Performance: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026, so we couldn't time it.",
        status: "No longer available",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
    },
  },
  "reviews/zettlr": {
    Typora: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Typora lists some versions without dates, so we couldn’t verify which months had updates.",
        status: "No public record",
      },
    },
    Zettlr: {
      Overall: {
        sentence:
          "Only 3 of 18 Markdown files passed. Counting that would lower this score by more than 10 points, so we’re holding it back.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified 32 firsthand opinions about Zettlr, short of the 40 needed for a grade.",
        status: "Too few reports",
      },
    },
  },
};
