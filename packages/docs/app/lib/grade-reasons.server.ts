import type { GradeReasons } from "../components/store-site/store-grade-reasons";

// Only the entries for the current page travel to the browser.
export const gradeReasons: Partial<
  Record<string, Record<string, GradeReasons>>
> = {
  "alternatives/ableton-live": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we didn’t have a signed-in copy of Ableton Live for testing.",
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
          "We haven’t timed these apps, because we didn’t have a signed-in copy of Ableton Live for testing.",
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
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
      },
    },
    "ONLYOFFICE Document Editor": {
      Performance: {
        sentence:
          "We haven’t timed ONLYOFFICE against Acrobat, because we didn’t finish checking whether merging and organizing pages could be timed the same way.",
        status: "Not tested",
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
          "After Effects and EffectCraft rendered the same 209-layer project differently in all eight frames we checked, so comparing their speed wouldn’t be fair.",
        status: "Not compared",
      },
    },
    EffectCraft: {
      Compatibility: {
        sentence:
          "We built these 20 projects ourselves, and we couldn’t find 20 by other people that we’re allowed to use, so there’s no file grade.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "After Effects and EffectCraft rendered the same 209-layer project differently in all eight frames we checked, so comparing their speed wouldn’t be fair.",
        status: "Not compared",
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
    },
  },
  "alternatives/amplitude": {
    Amplitude: {
      Compatibility: {
        sentence:
          "We haven’t tested how well past events, charts and settings move between these tools.",
        status: "Not tested",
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
          "We haven’t tested how well past events, charts and settings move between these tools.",
        status: "Not tested",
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
          "We haven’t tested how well past events, charts and settings move between these tools.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Umami, because we don’t have an Amplitude account with the same events to compare it with.",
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
      Performance: {
        sentence:
          "We haven’t timed AFFiNE here, because our Apple Notes test ended without a speed grade.",
        status: "Can't test yet",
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
          "We haven’t graded Apple Notes and Memos for speed. In a trial run with 10,000 notes, we didn’t find three jobs long enough to time fairly.",
        status: "Not graded",
      },
    },
    Memos: {
      Compatibility: {
        sentence:
          "Memos’ import page asks for a ZIP file exported by Memos. We found no way there to bring in a note from Apple Notes.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t graded Apple Notes and Memos for speed. In a trial run with 10,000 notes, we didn’t find three jobs long enough to time fairly.",
        status: "Not graded",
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
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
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
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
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
    },
    SoundCraft: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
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
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for CADCraft.",
        status: "Too few reports",
      },
    },
    LibreCAD: {
      Performance: {
        sentence:
          "We left LibreCAD out of the planned AutoCAD speed test, because its Mac app isn’t signed by its maker.",
        status: "Not tested",
      },
    },
    "QCAD Community": {
      Performance: {
        sentence:
          "We left QCAD out of the planned AutoCAD speed test, because its download opens with a trial of the paid Professional version.",
        status: "Not tested",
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
    },
    Concat: {
      Compatibility: {
        sentence:
          "We tried one MP4 from Concat in CapCut with captions we supplied separately, too little to give a grade.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We didn’t time Concat in the CapCut and Shotcut test.",
        status: "Not tested",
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
      Performance: {
        sentence: "We didn’t time FilmCraft in the CapCut and Shotcut test.",
        status: "Not tested",
      },
    },
    Kdenlive: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
      Performance: {
        sentence: "We didn’t time Kdenlive in the CapCut and Shotcut test.",
        status: "Not tested",
      },
    },
  },
  "alternatives/chatgpt": {
    ChatGPT: {
      Compatibility: {
        sentence:
          "We haven’t tested how well past chats, instructions and settings move between these apps.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
    },
    "Open WebUI": {
      Compatibility: {
        sentence:
          "We haven’t tested how well past chats, instructions and settings move between these apps.",
        status: "Not tested",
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
          "We haven’t tested how well past chats, instructions and settings move between these apps.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With ChatGPT running on OpenAI’s servers and Jan using a local model, we’d mostly be timing the models and the hardware.",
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
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
      },
    },
    "Codex CLI": {
      Compatibility: {
        sentence:
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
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
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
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
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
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
          "All three work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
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
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "We verified desktop releases in seven months, including January’s update with subagents, but couldn’t confirm the other five months.",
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
          "We haven’t been able to grade its features, and we don’t work out an Overall grade from development alone.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
  },
  "alternatives/datagrip": {
    DBeaver: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DbGate: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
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
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We haven’t timed ChartDB. dbdiagram.io didn’t show our whole 41-table diagram, so we couldn’t check that both apps had finished the same picture.",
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
          "All three sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Dropbox’s release notes include changes to its website and admin tools, so we couldn’t verify a full year of updates to its desktop sync app.",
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
          "All three sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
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
          "All three sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Nextcloud, because a sync time would mostly measure the servers and the internet connection.",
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
          "Our screenshots let us judge how 6 of the 19 returned designs looked when first opened in FigCraft. That’s too few to grade compatibility.",
        status: "Not graded",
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
          "Our screenshots let us judge how 11 of the 20 returned designs looked when first opened in OpenPencil. That’s too few to grade compatibility.",
        status: "Not graded",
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
      Performance: {
        sentence:
          "FilmCraft gets no speed grade. Its web edition stopped working twice with 4K files while we prepared the test.",
        status: "Not graded",
      },
    },
    "Final Cut Pro": {
      Performance: {
        sentence:
          "We couldn’t finish a fair speed test of Final Cut Pro and Kdenlive on December 24.",
        status: "Not graded",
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
          "We couldn’t finish a fair speed test of Final Cut Pro and Kdenlive on December 24.",
        status: "Not graded",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "In this comparison, only the export met our rules for a shared job. A speed grade needs at least three shared jobs. We graded Shotcut’s speed separately in our CapCut comparison.",
        status: "Not graded",
      },
    },
  },
  "alternatives/finder": {
    Finder: {
      Compatibility: {
        sentence:
          "All three work with your existing files. We haven’t tested how well favorites, shortcuts and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Finder changed.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We show Finder’s times without a grade. When we repeated Finder’s test on the second Mac, it was 5 to 9% faster in every job, more than our limit of 5%.",
        status: "Not graded",
      },
    },
    RustyFiles: {
      Compatibility: {
        sentence:
          "All three work with your existing files. We haven’t tested how well favorites, shortcuts and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "RustyFiles first came out in November 2026, so it has no full month of releases to check yet.",
        status: "New",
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
          "muCommander works with your existing files. We haven’t tested how well favorites, shortcuts and settings come across.",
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
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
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
          "We couldn’t grade Agent-Native Mail’s features or development, so it has no overall grade.",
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
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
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
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Thunderbird, because we have no test mailbox with the same mail in all the apps.",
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
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We couldn’t grade Agent-Native Calendar’s features, file compatibility or development, so it has no overall grade.",
        status: "Not graded",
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
        status: "Not graded",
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
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We only tried Thunderbird on Linux, so we couldn’t compare it fairly with Google Calendar on a Mac.",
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
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
      },
    },
  },
  "alternatives/google-docs": {
    "GenOffice Docs": {
      Compatibility: {
        sentence:
          "In our first test, we couldn’t tell whether differences came from the apps or from replacement fonts. The second test stopped during setup, before we could check the fonts or score any files.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these editors against Google Docs.",
        status: "Not tested",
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
          "In our first test, we couldn’t tell whether differences came from the apps or from replacement fonts. The second test stopped during setup, before we could check the fonts or score any files.",
        status: "Not graded",
      },
      Development: {
        sentence:
          "We couldn’t verify every month of Google Docs updates on the web from Google’s announcements.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Not tested",
      },
    },
    "LibreOffice Writer": {
      Compatibility: {
        sentence:
          "In our first test, we couldn’t tell whether differences came from the apps or from replacement fonts. The second test stopped during setup, before we could check the fonts or score any files.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these editors against Google Docs.",
        status: "Not tested",
      },
    },
    "ONLYOFFICE Document Editor": {
      Compatibility: {
        sentence:
          "In our first test, we couldn’t tell whether differences came from the apps or from replacement fonts. The second test stopped during setup, before we could check the fonts or score any files.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these editors against Google Docs.",
        status: "Not tested",
      },
    },
    WordCraft: {
      Compatibility: {
        sentence:
          "In our first test, we couldn’t tell whether differences came from the apps or from replacement fonts. The second test stopped during setup, before we could check the fonts or score any files.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "We couldn’t time opening, editing and exporting the same long report the same way in the browser and the desktop editors.",
        status: "Not tested",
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
          "We didn’t test moving photos from Google Photos to Ente Photos.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Ente Photos, because we don’t have the same photo library set up in both apps.",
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
          "We didn’t repeat the file test because we couldn’t verify that our script would remove only our own files from Google Drive.",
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
          "We didn’t repeat the file test because we couldn’t verify that our script would remove only our own files from Google Drive.",
        status: "Not tested",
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
        sentence:
          "We haven’t timed Illustrator yet. When we do, we’ll work out all the scores again.",
        status: "Not tested",
      },
    },
    "SVG-Edit": {
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions needed to grade user feedback for SVG-Edit.",
        status: "Too few reports",
      },
    },
    VectorCraft: {},
  },
  "alternatives/indesign": {
    "Adobe InDesign": {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 layouts have a clear result. Here 16 did.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    Scribus: {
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
      Performance: {
        sentence:
          "In Chrome, LightCraft’s web edition (0.23.0) stopped while exporting a batch of 20 raw photos and again with 12. We couldn’t grade its speed.",
        status: "Not graded",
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
          "We couldn’t grade darktable’s speed because we couldn’t rule out that our own checks slowed it down.",
        status: "Not graded",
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
          "We haven’t tested how well past tasks, instructions and settings move between these assistants.",
        status: "Not tested",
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
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "We haven’t tested how well past tasks, instructions and settings move between these assistants.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
    },
    "Hermes Agent": {
      Compatibility: {
        sentence:
          "We haven’t tested how well past tasks, instructions and settings move between these assistants.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Manus and Hermes Agent can take different steps each time they tackle a task. How long they take also depends on the AI models they use.",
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
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow. We haven’t tested how well prompts and reference pictures come across.",
        status: "Not tested",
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
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow. We haven’t tested how well prompts and reference pictures come across.",
        status: "Not tested",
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
          "A finished Midjourney picture doesn’t contain InvokeAI settings. We haven’t tested how well prompts and reference pictures come across.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Midjourney makes pictures on its own servers and InvokeAI on your computer, so a time would mostly compare the machines and the models.",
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
          "We verified updates every month from April through November 2026, including nested frames in September, but couldn’t check the preceding four months.",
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
      Performance: {
        sentence:
          "We haven’t timed Notion, AppFlowy or AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
      },
    },
    AppFlowy: {
      Performance: {
        sentence:
          "We haven’t timed Notion, AppFlowy or AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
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
          "We haven’t timed Excalidraw against OmniGraffle, because Excalidraw couldn’t open OmniGraffle’s files as shapes we could edit.",
        status: "Not tested",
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
          "We haven’t timed Thunderbird against Outlook, because we don’t have a separate Microsoft mailbox for testing.",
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
      "User feedback": {
        sentence:
          "We verified fewer than 40 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Open Slide": {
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
          "Pitch has no speed grade, because we couldn’t time its picture job reliably.",
        status: "Not graded",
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
      Performance: {
        sentence: "PhotoCraft wasn’t part of our Pixelmator Pro speed test.",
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
      Performance: {
        sentence:
          "We haven’t graded PowerPoint and DeckCraft for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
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
          "We haven’t graded PowerPoint and DeckCraft for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
    "Open Slide": {
      Performance: {
        sentence:
          "We haven’t timed Open Slide here, because it can’t open PowerPoint files.",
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
      Performance: {
        sentence:
          "We couldn’t finish a fair speed test of Premiere Pro and FilmCraft. We timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
      },
    },
    Kdenlive: {
      Performance: {
        sentence: "We couldn’t finish a fair speed test of these apps.",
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
          "We couldn’t finish a fair speed test of Premiere Pro and FilmCraft. We timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a fair speed test of Shotcut for this comparison.",
        status: "Not graded",
      },
    },
  },
  "alternatives/sibelius": {
    "MuseScore Studio": {
      Compatibility: {
        sentence:
          "We haven’t tested whether Sibelius reopens scores edited in MuseScore Studio, because the trial didn’t activate in our setup.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t run our speed test on Sibelius and MuseScore Studio, because the Sibelius trial didn’t activate in our setup.",
        status: "Not tested",
      },
    },
    Sibelius: {
      Development: {
        sentence:
          "Avid dates the desktop release of Sibelius 2026.6 to June 25, but leaves other versions undated.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t run our speed test on Sibelius and MuseScore Studio, because the Sibelius trial didn’t activate in our setup.",
        status: "Not tested",
      },
    },
    "LilyPond and Frescobaldi": {
      Compatibility: {
        sentence:
          "We haven’t tested sending scores back to Sibelius, because the trial didn’t activate in our setup. On the way into LilyPond, one of 20 MusicXML scores came out right.",
        status: "Not tested",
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
    },
    MaterialCraft: {
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so it has no full month of releases to check yet.",
        status: "New",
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
    },
    "Material Maker": {
      Performance: {
        sentence: "We haven’t timed these apps on the same model.",
        status: "Not tested",
      },
    },
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a second signed-in copy of Substance for a fair test.",
        status: "Not tested",
      },
    },
    TextureCraft: {
      Compatibility: {
        sentence:
          "Its makers’ own file list leaves out Painter projects, and we haven’t tested one in the app.",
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
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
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
          "We couldn’t grade Agent-Native Mail’s features or development, so it has no overall grade.",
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
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We found dated Mail updates in April and July 2026, but couldn’t verify a full year of desktop releases.",
        status: "No public record",
      },
      Features: {
        sentence:
          "We couldn't confirm a few of its features, and they could change the grade.",
        status: "Can't test yet",
      },
      Overall: {
        sentence:
          "We couldn’t grade Superhuman’s features or development, so it has no overall grade.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed these apps, because we don’t have a paid Superhuman account for testing.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      Compatibility: {
        sentence:
          "All three open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t timed Thunderbird against Superhuman, because we don’t have a paid Superhuman account for testing.",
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
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    TablePlus: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DbGate: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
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
          "These apps only make pictures smaller, so there’s nothing to bring with you.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh and MAZANOKE work in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
    },
    TinyPNG: {
      Compatibility: {
        sentence:
          "These apps only make pictures smaller, so there’s nothing to bring with you.",
        status: "Doesn't apply",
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
    },
    MAZANOKE: {
      Compatibility: {
        sentence:
          "These apps only make pictures smaller, so there’s nothing to bring with you.",
        status: "Doesn't apply",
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
      Compatibility: {
        sentence:
          "We used tldraw’s own boards to test Excalidraw and haven’t graded tldraw itself on them.",
        status: "Not tested",
      },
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
          "We haven’t timed AFFiNE, because its import list has no entry for tldraw boards.",
        status: "Not tested",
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
    },
  },
  "alternatives/typora": {
    MarkText: {
      Performance: {
        sentence:
          "MarkText’s release notes say the Mac download is unsigned, and a Mac’s own command-line check rejected our copy, so we didn’t time it.",
        status: "Not tested",
      },
    },
    Typora: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
    Zettlr: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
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
          "We haven’t been able to grade its features, and we don’t work out an Overall grade from development alone.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
  },
  "alternatives/warp": {
    Ghostty: {
      Compatibility: {
        sentence:
          "All three run the same shell commands. We haven’t graded how well themes, shortcuts and settings come across.",
        status: "Not graded",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "All three run the same shell commands. We haven’t graded how well themes, shortcuts and settings come across.",
        status: "Not graded",
      },
    },
    iTerm2: {
      Compatibility: {
        sentence:
          "All three run the same shell commands. We haven’t graded how well themes, shortcuts and settings come across.",
        status: "Not graded",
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
      Performance: {
        sentence:
          "We left GenOffice Docs out of the speed test because we couldn’t reliably time any of the three jobs in practice.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 40 firsthand opinions about GenOffice Docs needed to grade user feedback.",
        status: "Too few reports",
      },
    },
    "LibreOffice Writer": {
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
    WordCraft: {
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/appflowy": {
    AppFlowy: {
      Performance: {
        sentence:
          "We haven’t timed Notion or AppFlowy, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
        status: "Not tested",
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
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
      },
    },
    "Google Chrome": {
      Compatibility: {
        sentence:
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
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
        status: "Not graded",
      },
      Overall: {
        sentence:
          "We couldn’t grade Agent-Native Calendar’s features, file compatibility or development, so it has no overall grade.",
        status: "Not graded",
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
        status: "Not graded",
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
          "We haven’t been able to grade its features, and we don’t work out an Overall grade from development alone.",
        status: "Can't test yet",
      },
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
  },
  "reviews/comfyui": {
    ComfyUI: {
      Compatibility: {
        sentence:
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow. We haven’t tested how well prompts and reference pictures come across.",
        status: "Not tested",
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
          "A finished Midjourney picture doesn’t contain a ComfyUI workflow. We haven’t tested how well prompts and reference pictures come across.",
        status: "Not tested",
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
        sentence: "We haven’t timed Concat against CapCut.",
        status: "Not tested",
      },
    },
    Concat: {
      Compatibility: {
        sentence:
          "We tried one MP4 from Concat in CapCut with captions we supplied separately, too little to give a grade.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed Concat against CapCut.",
        status: "Not tested",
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
          "Both connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DataGrip: {
      Compatibility: {
        sentence:
          "Both connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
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
      Performance: {
        sentence:
          "We haven’t graded PowerPoint and DeckCraft for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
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
          "We haven’t graded PowerPoint and DeckCraft for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
  },
  "reviews/designcraft": {
    "Adobe InDesign": {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
    DesignCraft: {
      Compatibility: {
        sentence:
          "We give a letter only when at least 20 layouts have a clear result. Here 16 did.",
        status: "Not graded",
      },
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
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
          "After Effects and EffectCraft rendered the same 209-layer project differently in all eight frames we checked, so comparing their speed wouldn’t be fair.",
        status: "Not compared",
      },
    },
    EffectCraft: {
      Compatibility: {
        sentence:
          "We built these 20 projects ourselves, and we couldn’t find 20 by other people that we’re allowed to use, so there’s no file grade.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "After Effects and EffectCraft rendered the same 209-layer project differently in all eight frames we checked, so comparing their speed wouldn’t be fair.",
        status: "Not compared",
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
          "We verified updates every month from April through November 2026, including nested frames in September, but couldn’t check the preceding four months.",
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
          "Our screenshots let us judge how 6 of the 19 returned designs looked when first opened in FigCraft. That’s too few to grade compatibility.",
        status: "Not graded",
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
      Performance: {
        sentence:
          "We couldn’t finish a fair speed test of Premiere Pro and FilmCraft. We timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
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
          "We couldn’t finish a fair speed test of Premiere Pro and FilmCraft. We timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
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
          "Both run the same shell commands. We haven’t graded how well themes, shortcuts and settings come across.",
        status: "Not graded",
      },
    },
    Warp: {
      Compatibility: {
        sentence:
          "Both run the same shell commands. We haven’t graded how well themes, shortcuts and settings come across.",
        status: "Not graded",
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
    },
  },
  "reviews/gridcraft": {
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
      Performance: {
        sentence: "We couldn’t finish a fair speed test of these apps.",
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
        sentence: "We couldn’t finish a fair speed test of these apps.",
        status: "Not tested",
      },
    },
  },
  "reviews/librecad": {
    LibreCAD: {
      Performance: {
        sentence:
          "We left LibreCAD out of the planned AutoCAD speed test, because its Mac app isn’t signed by its maker.",
        status: "Not tested",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We didn’t time AutoCAD against LibreCAD because LibreCAD’s Mac app isn’t signed by its maker.",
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
          "We didn’t time Lightroom against LightCraft because LightCraft’s web edition (0.23.0) stopped while exporting raw photos before the timed test.",
        status: "Not tested",
      },
    },
    LightCraft: {
      Compatibility: {
        sentence:
          "LightCraft’s documentation says it reads some of Lightroom’s edits but saves its own in a different format. We haven’t tested its files in Lightroom.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "In Chrome, LightCraft’s web edition (0.23.0) stopped while exporting a batch of 20 raw photos and again with 12. We couldn’t grade its speed.",
        status: "Not graded",
      },
    },
  },
  "reviews/mail": {
    "Agent-Native Mail": {
      Compatibility: {
        sentence:
          "Both open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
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
          "We couldn’t grade Agent-Native Mail’s features or development, so it has no overall grade.",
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
          "Both open the same mailbox. We haven’t tested how well rules, signatures and settings come across.",
        status: "Not tested",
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
    },
    Typora: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
  },
  "reviews/materialcraft": {
    MaterialCraft: {
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so it has no full month of releases to check yet.",
        status: "New",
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
          "We haven’t graded Apple Notes and Memos for speed. In a trial run with 10,000 notes, we didn’t find three jobs long enough to time fairly.",
        status: "Not graded",
      },
    },
    Memos: {
      Compatibility: {
        sentence:
          "Memos’ import page asks for a ZIP file exported by Memos. We found no way there to bring in a note from Apple Notes.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t graded Apple Notes and Memos for speed. In a trial run with 10,000 notes, we didn’t find three jobs long enough to time fairly.",
        status: "Not graded",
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
          "We haven’t tested whether Sibelius reopens scores edited in MuseScore Studio, because the trial didn’t activate in our setup.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We haven’t run our speed test on Sibelius and MuseScore Studio, because the Sibelius trial didn’t activate in our setup.",
        status: "Not tested",
      },
    },
    Sibelius: {
      Development: {
        sentence:
          "Avid dates the desktop release of Sibelius 2026.6 to June 25, but leaves other versions undated.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t run our speed test on Sibelius and MuseScore Studio, because the Sibelius trial didn’t activate in our setup.",
        status: "Not tested",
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/open-webui": {
    ChatGPT: {
      Compatibility: {
        sentence:
          "We haven’t tested how well past chats, instructions and settings move between these apps.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "The two apps can use different AI models and servers, which changes how long you wait for a reply.",
        status: "Can't test yet",
      },
    },
    "Open WebUI": {
      Compatibility: {
        sentence:
          "We haven’t tested how well past chats, instructions and settings move between these apps.",
        status: "Not tested",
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
          "We haven’t tested how well past tasks, instructions and settings move between these assistants.",
        status: "Not tested",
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
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "We haven’t tested how well past tasks, instructions and settings move between these assistants.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t give the two assistants the same tools and AI model on the same computer.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/opencode": {
    "Claude Code": {
      Compatibility: {
        sentence:
          "Both work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
      },
    },
    OpenCode: {
      Compatibility: {
        sentence:
          "Both work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
      },
    },
  },
  "reviews/opendaw": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We haven’t timed these apps, because we didn’t have a signed-in copy of Ableton Live for testing.",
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
          "We haven’t timed these apps, because we didn’t have a signed-in copy of Ableton Live for testing.",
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
          "Our screenshots let us judge how 11 of the 20 returned designs looked when first opened in OpenPencil. That’s too few to grade compatibility.",
        status: "Not graded",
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
          "In our PowerPoint trial, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
    "Open Slide": {
      Performance: {
        sentence:
          "We haven’t timed Open Slide here, because it can’t open PowerPoint files.",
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
      Performance: {
        sentence:
          "We haven’t graded Adobe Acrobat and PdfCraft for speed. We timed three jobs in five rounds, but the result changed with how we counted two things: work the apps did between our steps, and small late changes on screen.",
        status: "Not graded",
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
          "We haven’t tested how well past events, charts and settings move between these tools.",
        status: "Not tested",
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
          "We haven’t tested how well past events, charts and settings move between these tools.",
        status: "Not tested",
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
          "We left QCAD out of the planned AutoCAD speed test, because its download opens with a trial of the paid Professional version.",
        status: "Not tested",
      },
    },
    AutoCAD: {
      Performance: {
        sentence:
          "We didn’t time AutoCAD against QCAD because QCAD’s download opens with a trial of the paid Professional version.",
        status: "Not tested",
      },
    },
  },
  "reviews/rustyfiles": {
    Finder: {
      Compatibility: {
        sentence:
          "Both work with your existing files. We haven’t tested how well favorites, shortcuts and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Apple’s security updates give dates for macOS, but they don’t tell us when Finder changed.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We show Finder’s times without a grade. When we repeated Finder’s test on the second Mac, it was 5 to 9% faster in every job, more than our limit of 5%.",
        status: "Not graded",
      },
    },
    RustyFiles: {
      Compatibility: {
        sentence:
          "Both work with your existing files. We haven’t tested how well favorites, shortcuts and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "RustyFiles first came out in November 2026, so it has no full month of releases to check yet.",
        status: "New",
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
        sentence: "We couldn’t finish a fair speed test of these apps.",
        status: "Not tested",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We haven’t finished a fair speed test of Shotcut for this comparison.",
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
    },
    SoundCraft: {
      Performance: {
        sentence:
          "We haven't timed editing and exporting the same audio recordings across these apps yet.",
        status: "Not tested",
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
          "These apps only make pictures smaller, so there’s nothing to bring with you.",
        status: "Doesn't apply",
      },
      Performance: {
        sentence:
          "TinyPNG uploads pictures for compression while Squoosh works in your browser, so the comparison would include upload time for only one app.",
        status: "Can't test yet",
      },
    },
    TinyPNG: {
      Compatibility: {
        sentence:
          "These apps only make pictures smaller, so there’s nothing to bring with you.",
        status: "Doesn't apply",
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
    },
  },
  "reviews/stackedit": {
    StackEdit: {
      Performance: {
        sentence:
          "We haven’t graded these apps for speed. In a trial run with nearly the longest text StackEdit accepts, we couldn’t time every job fairly.",
        status: "Not graded",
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
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We haven’t graded these apps for speed. In a trial run with nearly the longest text StackEdit accepts, we couldn’t time every job fairly.",
        status: "Not graded",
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
        sentence:
          "We haven’t timed Illustrator yet. When we do, we’ll work out all the scores again.",
        status: "Not tested",
      },
    },
    "SVG-Edit": {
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
          "Both sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "Dropbox’s release notes include changes to its website and admin tools, so we couldn’t verify a full year of updates to its desktop sync app.",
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
          "Both sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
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
          "Both work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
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
          "Both work directly on your code. We haven’t tested how well instructions, past sessions and settings come across.",
        status: "Not tested",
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
    },
    TextureCraft: {
      Compatibility: {
        sentence:
          "Its makers’ own file list leaves out Painter projects, and we haven’t tested one in the app.",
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
        sentence:
          "We haven’t timed Illustrator yet. When we do, we’ll work out all the scores again.",
        status: "Not tested",
      },
    },
    VectorCraft: {},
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
      Performance: {
        sentence: "We haven’t finished timing these apps yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/zed": {
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    Zed: {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
  },
  "reviews/zen": {
    Arc: {
      Compatibility: {
        sentence:
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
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
          "We haven’t tested how well bookmarks, passwords, extensions and settings move between these browsers.",
        status: "Not tested",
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
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
    Zettlr: {
      Performance: {
        sentence: "We haven’t timed these apps.",
        status: "Not tested",
      },
    },
  },
};
