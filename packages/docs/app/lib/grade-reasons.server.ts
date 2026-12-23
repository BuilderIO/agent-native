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
      Compatibility: {
        sentence:
          "We didn’t have MIDI files exported from Ableton Live to check how edits in openDAW held up.",
        status: "Can't test yet",
      },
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
      Features: {
        sentence:
          "We couldn’t verify text editing, Word export, form filling or signing in Acrobat Pro.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We haven’t checked enough of Adobe Acrobat’s features for an overall score.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Acrobat on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    PdfCraft: {
      Development: {
        sentence:
          "PdfCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for PdfCraft.",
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
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
      },
    },
    EffectCraft: {
      Compatibility: {
        sentence:
          "We built these 20 projects ourselves, so they don’t count toward a file grade.",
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
    HyperFrames: {
      Compatibility: {
        sentence:
          "We didn’t have the paid Bodymovin add-on to export animations from After Effects for testing in HyperFrames.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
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
          "The two demos use different data, so the same chart can take more work to draw in one app.",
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
          "The two demos use different data, so the same chart can take more work to draw in one app.",
        status: "Can't test yet",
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
          "Memos documents how to restore its own backups, but we couldn’t verify a way to import files from Apple Notes.",
        status: "Can't test yet",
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
      Features: {
        sentence:
          "We couldn’t confirm whether Brave clears old tabs, previews links or opens links in a chosen space.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We couldn’t grade enough of Brave’s features to give it an overall grade against Arc.",
        status: "Not tested",
      },
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026, so we couldn't time it.",
        status: "Can't test yet",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026, so we couldn't time it.",
        status: "Can't test yet",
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
      Compatibility: {
        sentence:
          "We haven’t tested yet whether Audition’s own WAV files keep their edits when it opens them again.",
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
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LibreCAD.",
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
          "We couldn't confirm whether CapCut can exchange editable timelines with other editors.",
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
  },
  "alternatives/claude-code": {
    "Claude Code": {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
  },
  "alternatives/conductor": {
    Conductor: {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "A command can finish before the app has shown all the changes, and we couldn’t check when both displays were ready.",
        status: "Can't test yet",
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
          "A command can finish before the app has shown all the changes, and we couldn’t check when both displays were ready.",
        status: "Can't test yet",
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
        sentence: "We haven’t finished timing these apps yet.",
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
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/datagrip": {
    DBeaver: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
  },
  "alternatives/dbdiagram-io": {
    "dbdiagram.io": {
      Features: {
        sentence:
          "We couldn’t verify whether dbdiagram.io can arrange tables automatically or run on your own server.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "dbdiagram.io has no overall grade yet because its features grade is missing.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t timed dbdiagram.io and drawDB yet.",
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
        sentence: "We haven’t timed dbdiagram.io and drawDB yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/dropbox": {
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
  "alternatives/excel": {
    "GenOffice Sheets": {
      Compatibility: {
        sentence:
          "We left out two Excel workbooks, leaving 18 of the 20 needed for a grade.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "GenOffice Sheets first came out in August 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We took down the file grade and haven’t replaced it yet. A new grade could change the Overall score a lot.",
        status: "Not tested",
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
      Compatibility: {
        sentence:
          "We left out two Excel workbooks, leaving 18 of the 20 needed for a grade.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We took down the file count and haven't replaced it yet. The new result could change the Overall score a lot.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about working with spreadsheets in GridCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "LibreOffice Calc": {
      Compatibility: {
        sentence:
          "We left out two Excel workbooks, leaving 18 of the 20 needed for a grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We took down the file grade and haven’t replaced it yet. A new grade could change the Overall score a lot.",
        status: "Not tested",
      },
    },
    "Microsoft Excel": {
      Development: {
        sentence: "We couldn't check a full year of dated releases for Excel.",
        status: "No public record",
      },
    },
    "Univer Sheets": {
      Compatibility: {
        sentence:
          "Univer’s maker says the free edition can’t import or export Excel files, but we haven’t confirmed that in the app.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We took down the file count and haven't replaced it yet. The new result could change the Overall score a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "The Excel speed test covered only the Mac versions of Excel, GridCraft and LibreOffice Calc.",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We haven’t timed enough shared jobs in these apps for a speed grade yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/finder": {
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
      Features: {
        sentence:
          "We couldn't verify enough Finder features, including sorting folders by size, managing desktop icons and connecting to a server.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Finder has no overall grade yet because we couldn't grade its features or development.",
        status: "Can't test yet",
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
  "alternatives/gmail": {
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
          "We couldn’t verify 9 of the 13 features we checked for Agent-Native Mail.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Agent-Native Mail would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed Gmail and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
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
          "We haven’t timed Gmail and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/google-calendar": {
    "Agent-Native Calendar": {
      Compatibility: {
        sentence:
          "We haven’t checked enough calendar files to tell whether recurring events and time zones survive a return to Google Calendar.",
        status: "Can't test yet",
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
        sentence:
          "Google Calendar searches on Google’s servers, but Agent-Native Calendar’s search box only filters events it has already loaded, so the times wouldn’t compare.",
        status: "Can't test yet",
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
        sentence:
          "Google Calendar searches on Google’s servers, but Agent-Native Calendar’s search box only filters events it has already loaded, so the times wouldn’t compare.",
        status: "Can't test yet",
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
          "We haven’t timed Google Photos and Immich with the same photos already loaded in both apps yet.",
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
          "We haven’t timed Google Photos and Immich with the same photos already loaded in both apps yet.",
        status: "Not tested",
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
          "We’ve only tried small spreadsheets we made ourselves. A grade needs 20 real ones.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We couldn’t find a fair way to time these apps against each other. Google Sheets works with Google’s servers, so our times would partly measure the internet connection.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about working with spreadsheets in GridCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Univer Sheets": {
      Compatibility: {
        sentence:
          "Univer’s maker says the free edition can’t import or export Excel files, but we haven’t confirmed that in the app.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We took down the file count and haven't replaced it yet. The new result could change the Overall score a lot.",
        status: "Not tested",
      },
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
          "We haven't timed opening, editing and exporting the same booklet in both apps yet.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We haven’t finished testing whether layouts saved in DesignCraft’s web app reopen in InDesign with text and images intact.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "DesignCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in both apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for DesignCraft.",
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
          "We haven't timed importing, adjusting and exporting the same set of raw photos in both apps yet.",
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
          "We haven't timed importing, adjusting and exporting the same set of raw photos in both apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LightCraft.",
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
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for both apps.",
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
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for both apps.",
        status: "Can't test yet",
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
          "Adding a table can mean editing text or drawing shapes, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
    },
    Lucidchart: {
      Compatibility: {
        sentence:
          "Without a separate Lucidchart workspace, we couldn’t check whether exported diagrams reopened with editable shapes and connections.",
        status: "Can't test yet",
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
          "We couldn’t verify a file format that keeps shapes and connections editable when a diagram goes back to Lucidchart.",
        status: "Can't test yet",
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
    drawDB: {
      Compatibility: {
        sentence:
          "We couldn’t verify a file format that keeps shapes and connections editable when a diagram goes back to Lucidchart.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "Adding a table can mean editing text or drawing shapes, so the apps wouldn’t be doing the same job.",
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
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Manus.",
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
  "alternatives/midjourney": {
    ComfyUI: {
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow to edit and send back.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We don't have a paid Midjourney plan, so we couldn't compare their speed.",
        status: "Can't test yet",
      },
    },
    Midjourney: {
      Features: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Can't test yet",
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
          "We don't have a paid Midjourney plan, so we couldn't compare their speed.",
        status: "Can't test yet",
      },
    },
  },
  "alternatives/miro": {
    Excalidraw: {
      Compatibility: {
        sentence:
          "We couldn't check Miro's files because our test account could only join an existing team.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "Mermaid Live Editor": {
      Compatibility: {
        sentence:
          "We couldn't check Miro's files because our test account could only join an existing team.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn’t find dated releases for Mermaid Live Editor itself, separate from the diagram language it uses.",
        status: "No dated releases",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "We couldn't check Miro's files because our test account could only join an existing team.",
        status: "Can't test yet",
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
        sentence: "We haven’t finished timing these apps yet.",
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
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for AFFiNE.",
        status: "Too few reports",
      },
    },
    AppFlowy: {
      Compatibility: {
        sentence:
          "We haven’t finished checking the pages that came back into Notion, so there’s no file grade yet.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "We haven't checked whether Notion's own exports keep edits, tables and images when they're imported again.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/omnigraffle": {
    Excalidraw: {
      Compatibility: {
        sentence:
          "OmniGraffle Pro exports SVG, but we haven’t confirmed a way for Excalidraw to edit individual shapes from it.",
        status: "Can't test yet",
      },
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
          "We didn't have the same notebook ready to search and print in each app.",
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
          "Without a separate test notebook, we couldn’t check whether OneNote preserved text and handwriting when reopening exported sections.",
        status: "Can't test yet",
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
          "We didn't have the same notebook ready to search and print in each app.",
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
          "We didn't have the same notebook ready to search and print in each app.",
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
          "Without a separate Outlook test mailbox, we couldn’t check whether exported drafts stayed editable when reopened.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "MailCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We didn’t have the same test inbox in both apps to time searches and moving messages in bulk.",
        status: "Can't test yet",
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
          "Without a separate Outlook test mailbox, we couldn’t check whether exported drafts stayed editable when reopened.",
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
          "We didn’t have the same test inbox in both apps to time searches and moving messages in bulk.",
        status: "Can't test yet",
      },
    },
  },
  "alternatives/photoshop": {
    "Adobe Photoshop": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "Hacker News capped the search starting March 10, 2023, leaving 29 verified Photoshop opinions, short of the 40 needed.",
        status: "Too few reports",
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
          "PhotoCraft first came out in October 2026. PhotoCraft’s overall grade went from a B to a C because we now wait until an app has been out for six full months before we grade its development. The app itself didn’t get worse.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/pitch": {
    "Open Slide": {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "Pitch requires a paid plan to export PowerPoint files, so we couldn’t check whether the slides reopened with edits intact.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "We haven't yet tested whether layered Photoshop files exported from Pixelmator Pro stay editable when they return.",
        status: "Not tested",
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
          "We haven't yet tested whether layered Photoshop files exported from Pixelmator Pro stay editable when they return.",
        status: "Not tested",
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
          "We checked PowerPoint files with DeckCraft’s command-line tool. We haven’t finished testing its web version.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "DeckCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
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
      Overall: {
        sentence:
          "PowerPoint has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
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
          "We only tried timelines we made ourselves, so FilmCraft has no Compatibility grade.",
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
        sentence: "We haven’t finished timing these apps yet.",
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
          "We haven’t finished testing enough Premiere Pro timelines in Kdenlive to show a result.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We're still checking the files. The result could change the Overall score a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
          "We don’t have a common way to time how long both apps take to transpose and lay out the same score.",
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
          "We don’t have a common way to time how long both apps take to transpose and lay out the same score.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Sibelius.",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
      Compatibility: {
        sentence:
          "We haven’t finished checking how Designer projects hold up after an edit in MaterialCraft.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps on the same material.",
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
        sentence: "We haven’t timed these apps on the same material.",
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
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for ArmorPaint.",
        status: "Too few reports",
      },
    },
    "Material Maker": {
      Performance: {
        sentence:
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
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
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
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
          "Its makers’ own file list leaves out Painter projects, but we haven’t finished checking that in the app.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "TextureCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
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
          "We haven’t timed Superhuman and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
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
          "Both apps open the same mailbox, so there’s no mail file to convert.",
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
          "We haven’t timed Superhuman and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about the Superhuman email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/tableplus": {
    DBeaver: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
    TablePlus: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
  },
  "alternatives/tinypng": {
    Squoosh: {
      Compatibility: {
        sentence:
          "TinyPNG rejected uploads during testing, so we couldn’t check enough matching images to grade detail and transparency.",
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
          "TinyPNG rejected uploads during testing, so we couldn’t check enough matching images to grade detail and transparency.",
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
  "alternatives/tldraw": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    tldraw: {
      Development: {
        sentence:
          "The release notes we found cover tools for developers, so they can’t tell us when the tldraw web app changed.",
        status: "No dated releases",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "alternatives/todoist": {
    "Super Productivity": {
      Compatibility: {
        sentence:
          "We found no documented way to export edited tasks from this app in a format Todoist can import.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "A sign-in check stopped us from testing whether Todoist could reopen exported projects with edits intact.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We found no documented way to export edited tasks from this app in a format Todoist can import.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Vikunja.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/typora": {
    MarkText: {
      Performance: {
        sentence:
          "We haven't timed MarkText because our Markdown speed test only covers Typora and Zettlr.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for MarkText.",
        status: "Too few reports",
      },
    },
    Typora: {
      Performance: {
        sentence:
          "We haven’t graded Typora and Zettlr for speed. We tried to time them on a rented Mac, but our keystrokes reached it too unevenly for a fair comparison. We stopped before any counted round.",
        status: "Not graded",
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
        sentence:
          "We haven’t graded Typora and Zettlr for speed. We tried to time them on a rented Mac, but our keystrokes reached it too unevenly for a fair comparison. We stopped before any counted round.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Zettlr.",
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
          "Both terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "Both terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Word has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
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
      Compatibility: {
        sentence:
          "We haven’t finished checking the pages that came back into Notion, so there’s no file grade yet.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "We haven't checked whether Notion's own exports keep edits, tables and images when they're imported again.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
      Compatibility: {
        sentence:
          "We haven’t tested yet whether Audition’s own WAV files keep their edits when it opens them again.",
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "These browsers open websites directly, so there’s no browser project file to exchange.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
          "We haven’t checked enough calendar files to tell whether recurring events and time zones survive a return to Google Calendar.",
        status: "Can't test yet",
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
        sentence:
          "Google Calendar searches on Google’s servers, but Agent-Native Calendar’s search box only filters events it has already loaded, so the times wouldn’t compare.",
        status: "Can't test yet",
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
        sentence:
          "Google Calendar searches on Google’s servers, but Agent-Native Calendar’s search box only filters events it has already loaded, so the times wouldn’t compare.",
        status: "Can't test yet",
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
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for both apps.",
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
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for both apps.",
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
          "We don't have a paid Midjourney plan, so we couldn't compare their speed.",
        status: "Can't test yet",
      },
    },
    Midjourney: {
      Features: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t confirm five of the 14 Midjourney features we compare, so it has no features grade.",
        status: "Can't test yet",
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
          "We don't have a paid Midjourney plan, so we couldn't compare their speed.",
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
      "User feedback": {
        sentence:
          "Hacker News capped the search starting March 10, 2023, leaving 29 verified Photoshop opinions, short of the 40 needed.",
        status: "Too few reports",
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
          "We couldn't confirm whether CapCut can exchange editable timelines with other editors.",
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
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "Both apps connect to your database, so you can switch without moving it into another file format.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
  },
  "reviews/deckcraft": {
    DeckCraft: {
      Compatibility: {
        sentence:
          "We checked PowerPoint files with DeckCraft’s command-line tool. We haven’t finished testing its web version.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "DeckCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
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
      Overall: {
        sentence:
          "PowerPoint has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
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
          "We haven't timed opening, editing and exporting the same booklet in both apps yet.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We haven’t finished testing whether layouts saved in DesignCraft’s web app reopen in InDesign with text and images intact.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "DesignCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven't timed opening, editing and exporting the same booklet in both apps yet.",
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
      Features: {
        sentence:
          "We couldn’t verify whether dbdiagram.io can arrange tables automatically or run on your own server.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "dbdiagram.io has no overall grade yet because its features grade is missing.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t timed dbdiagram.io and drawDB yet.",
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
        sentence: "We haven’t timed dbdiagram.io and drawDB yet.",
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
          "We built these 20 projects ourselves, so they don’t count toward a file grade.",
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
          "We couldn't check Miro's files because our test account could only join an existing team.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Miro: {
      Compatibility: {
        sentence:
          "We couldn't check Miro's files because our test account could only join an existing team.",
        status: "Can't test yet",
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
        sentence: "We haven’t finished timing these apps yet.",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
        sentence: "We haven’t finished timing these apps yet.",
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
        sentence: "We haven’t finished timing these apps yet.",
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
      Overall: {
        sentence:
          "We couldn’t check whether SOLIDWORKS reopens edited STEP files from FreeCAD, so we can’t give FreeCAD an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "Both terminals run shell commands, so there’s no terminal project file to convert.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
      Compatibility: {
        sentence:
          "We left out two Excel workbooks, leaving 18 of the 20 needed for a grade.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "GridCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We took down the file count and haven't replaced it yet. The new result could change the Overall score a lot.",
        status: "Not tested",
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
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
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
          "We don't have a common way to time when the same layers are ready to edit or when a preview frame finishes drawing.",
        status: "Can't test yet",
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
          "We haven’t timed Google Photos and Immich with the same photos already loaded in both apps yet.",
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
          "We haven’t timed Google Photos and Immich with the same photos already loaded in both apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/kdenlive": {
    Kdenlive: {
      Compatibility: {
        sentence:
          "We haven’t finished testing enough Premiere Pro timelines in Kdenlive to show a result.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We're still checking the files. The result could change the Overall score a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
        sentence: "We haven’t finished timing these apps yet.",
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
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for LibreCAD.",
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
          "We haven't timed importing, adjusting and exporting the same set of raw photos in both apps yet.",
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
          "We haven't timed importing, adjusting and exporting the same set of raw photos in both apps yet.",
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
          "We couldn’t verify 9 of the 13 features we checked for Agent-Native Mail.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Even with a features grade, Agent-Native Mail would have only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed Gmail and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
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
          "We haven’t timed Gmail and Agent-Native Mail because we don’t have an identical test inbox in both apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/mailcraft": {
    MailCraft: {
      Compatibility: {
        sentence:
          "Without a separate Outlook test mailbox, we couldn’t check whether exported drafts stayed editable when reopened.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "MailCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence:
          "We didn’t have the same test inbox in both apps to time searches and moving messages in bulk.",
        status: "Can't test yet",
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
          "Without a separate Outlook test mailbox, we couldn’t check whether exported drafts stayed editable when reopened.",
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
          "We didn’t have the same test inbox in both apps to time searches and moving messages in bulk.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/marktext": {
    MarkText: {
      Performance: {
        sentence:
          "We haven't timed MarkText because our Markdown speed test only covers Typora and Zettlr.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for MarkText.",
        status: "Too few reports",
      },
    },
    Typora: {
      Performance: {
        sentence:
          "We haven’t graded Typora and Zettlr for speed. We tried to time them on a rented Mac, but our keystrokes reached it too unevenly for a fair comparison. We stopped before any counted round.",
        status: "Not graded",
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
      Compatibility: {
        sentence:
          "We haven’t finished checking how Designer projects hold up after an edit in MaterialCraft.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We haven’t timed these apps on the same material.",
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
        sentence: "We haven’t timed these apps on the same material.",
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
          "Memos documents how to restore its own backups, but we couldn’t verify a way to import files from Apple Notes.",
        status: "Can't test yet",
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
          "Without a separate Lucidchart workspace, we couldn’t check whether exported diagrams reopened with editable shapes and connections.",
        status: "Can't test yet",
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
          "We couldn’t verify a file format that keeps shapes and connections editable when a diagram goes back to Lucidchart.",
        status: "Can't test yet",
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
          "We don’t have a common way to time how long both apps take to transpose and lay out the same score.",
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
          "We don’t have a common way to time how long both apps take to transpose and lay out the same score.",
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
          "Without a separate test notebook, we couldn’t check whether OneNote preserved text and handwriting when reopening exported sections.",
        status: "Can't test yet",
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
          "We didn't have the same notebook ready to search and print in each app.",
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
          "We didn't have the same notebook ready to search and print in each app.",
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
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Word has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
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
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Manus.",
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
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "Both tools work directly on your code, so you can switch without converting a project file.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "We’re checking our speed test results before we publish them.",
        status: "Not graded",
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
      Compatibility: {
        sentence:
          "We didn’t have MIDI files exported from Ableton Live to check how edits in openDAW held up.",
        status: "Can't test yet",
      },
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
          "We don't have a fair way to time opening the same editable layers and exporting matching images across these apps.",
        status: "Can't test yet",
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
      Overall: {
        sentence:
          "PowerPoint has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
      },
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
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
      Features: {
        sentence:
          "We couldn’t verify text editing, Word export, form filling or signing in Acrobat Pro.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We haven’t checked enough of Adobe Acrobat’s features for an overall score.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "We couldn’t read a complete dated record of updates to Adobe Acrobat on desktop.",
        status: "No public record",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    PdfCraft: {
      Development: {
        sentence:
          "PdfCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
      "User feedback": {
        sentence:
          "Hacker News capped the search starting March 10, 2023, leaving 29 verified Photoshop opinions, short of the 40 needed.",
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
  "reviews/posthog": {
    Amplitude: {
      Compatibility: {
        sentence:
          "These tools read activity from a website or app, so there’s no project file to move between them.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "The two demos use different data, so the same chart can take more work to draw in one app.",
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
          "The two demos use different data, so the same chart can take more work to draw in one app.",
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
      Features: {
        sentence:
          "We couldn't verify enough Finder features, including sorting folders by size, managing desktop icons and connecting to a server.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Finder has no overall grade yet because we couldn't grade its features or development.",
        status: "Can't test yet",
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
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
          "We don't have a paid SOLIDWORKS plan or a Windows PC with graphics on its certified list.",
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
      Compatibility: {
        sentence:
          "We haven’t tested yet whether Audition’s own WAV files keep their edits when it opens them again.",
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
          "TinyPNG rejected uploads during testing, so we couldn’t check enough matching images to grade detail and transparency.",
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
          "TinyPNG rejected uploads during testing, so we couldn’t check enough matching images to grade detail and transparency.",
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
      Compatibility: {
        sentence:
          "We’re checking these files again, so there’s no file grade yet.",
        status: "Not tested",
      },
      Overall: {
        sentence:
          "We're still checking the files. The result could change the Overall score a lot.",
        status: "Not tested",
      },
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
          "We found no documented way to export edited tasks from this app in a format Todoist can import.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "A sign-in check stopped us from testing whether Todoist could reopen exported projects with edits intact.",
        status: "Can't test yet",
      },
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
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
          "A command can finish before the app has shown all the changes, and we couldn’t check when both displays were ready.",
        status: "Can't test yet",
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
          "A command can finish before the app has shown all the changes, and we couldn’t check when both displays were ready.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/texturecraft": {
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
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
          "Its makers’ own file list leaves out Painter projects, but we haven’t finished checking that in the app.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "TextureCraft first came out in October 2026, so we have fewer than six full months of releases to check.",
        status: "New",
      },
      Overall: {
        sentence:
          "We haven’t finished our file test. The Overall score will follow, because the result could change it a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn't have a working copy of Substance 3D Painter to time how quickly each app creates the same textures.",
        status: "Can't test yet",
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
      Compatibility: {
        sentence:
          "Univer’s maker says the free edition can’t import or export Excel files, but we haven’t confirmed that in the app.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We took down the file count and haven't replaced it yet. The new result could change the Overall score a lot.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "The Excel speed test covered only the Mac versions of Excel, GridCraft and LibreOffice Calc.",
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
          "A sign-in check stopped us from testing whether Todoist could reopen exported projects with edits intact.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "A sign-in check stopped our file test in Todoist, so we can’t give it an overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these task apps on the same project and batch of tasks yet.",
        status: "Not tested",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We found no documented way to export edited tasks from this app in a format Todoist can import.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We can’t give Vikunja an overall grade without checking whether Todoist can reopen tasks edited in Vikunja.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these task apps on the same project and batch of tasks yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Vikunja.",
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
      Features: {
        sentence:
          "We couldn't confirm enough of its features to give a fair grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "Word has only one of the two grades needed for an overall grade.",
        status: "Can't test yet",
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
      Performance: {
        sentence:
          "Arc stopped working on Mac and Windows on December 22, 2026, so we couldn't time it.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/zettlr": {
    Typora: {
      Performance: {
        sentence:
          "We haven’t graded Typora and Zettlr for speed. We tried to time them on a rented Mac, but our keystrokes reached it too unevenly for a fair comparison. We stopped before any counted round.",
        status: "Not graded",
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
        sentence:
          "We haven’t graded Typora and Zettlr for speed. We tried to time them on a rented Mac, but our keystrokes reached it too unevenly for a fair comparison. We stopped before any counted round.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for Zettlr.",
        status: "Too few reports",
      },
    },
  },
};
