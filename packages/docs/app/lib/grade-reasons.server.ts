import type { GradeReasons } from "../components/store-site/store-grade-reasons";
import enUS from "../i18n/en-US";

// Only the entries for the current page travel to the browser.
export const gradeReasons: Partial<
  Record<string, Record<string, GradeReasons>>
> = {
  "alternatives/ableton-live": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We didn’t time Ableton Live because we don’t have a signed-in copy.",
        status: "Can't test yet",
      },
    },
    Helio: {
      Compatibility: {
        sentence:
          "We didn’t have a verified empty Live Set or MIDI exports from Live to test in Helio.",
        status: "Can't test yet",
      },
    },
    openDAW: {
      Development: {
        sentence:
          "openDAW’s first dated release notes came out on November 30, 2026, and we found no dated releases of the app before that.",
        status: "No public record",
      },
    },
  },
  "alternatives/acrobat": {
    "Adobe Acrobat": {},
    PdfCraft: {},
    "ONLYOFFICE Document Editor": {
      Performance: {
        sentence:
          "We tried our three Acrobat jobs in ONLYOFFICE 10.0.0 on Linux, and only rearranging pages worked the same way. To add a PDF, we copied its pages across. To save some pages as a new file, we deleted all the others from a copy. We need at least three matching jobs for a speed grade.",
        status: "Not graded",
      },
    },
  },
  "alternatives/after-effects": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "Adobe’s public feature list dates After Effects updates in January, April, June and September 2026 but was last changed in September, so we can’t count the full year.",
        status: "No public record",
      },
    },
    EffectCraft: {},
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
          "Amplitude only works in a signed-in online account, so we haven’t timed it against PostHog.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 10 firsthand opinions about Amplitude needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
    PostHog: {
      Performance: {
        sentence:
          "We timed PostHog and Umami on Linux. Only two tasks took long enough to count. We need three for a speed grade.",
        status: "Not graded",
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
          "We timed PostHog and Umami on Linux. Only two tasks took long enough to count. We need three for a speed grade.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Umami.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/apple-notes": {
    "Apple Notes": {
      Compatibility: {
        sentence:
          "We didn’t grade Apple Notes here, because our test checked how its notes came through AFFiNE and back.",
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
    },
  },
  "alternatives/arc": {
    Arc: {
      Compatibility: {
        sentence:
          "Arc shut down on December 22, 2026, and we had no installed copy to test moving bookmarks and settings from.",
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
          "Arc shut down on December 22, 2026, and we had no installed copy to test moving bookmarks and settings from.",
        status: "Not tested",
      },
    },
    Zen: {
      Compatibility: {
        sentence:
          "Arc shut down on December 22, 2026, and we had no installed copy to test moving bookmarks and settings from.",
        status: "Not tested",
      },
    },
  },
  "alternatives/audition": {
    "Adobe Audition": {
      Development: {
        sentence:
          "We couldn’t open Adobe’s release notes and found no other list that dates every Adobe Audition update.",
        status: "No public record",
      },
    },
  },
  "alternatives/autocad": {
    AutoCAD: {},
  },
  "alternatives/capcut": {
    CapCut: {
      Compatibility: {
        sentence:
          "We haven’t verified how edits to exported videos and captions hold up when the files go back into CapCut.",
        status: "Not tested",
      },
    },
    Concat: {
      Compatibility: {
        sentence:
          "We tested one project we made in CapCut. A grade needs 10 projects published by others with their original media.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "Concat opens our ten-minute test edit and jumps to all eight points we check. We haven’t finished testing its import and export, so there’s no speed grade yet.",
        status: "Not compared",
      },
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
        status: "Too few reports",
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
      Performance: {
        sentence:
          "ChatGPT’s answers come from OpenAI’s servers, while Open WebUI waits for a model you connect, so a time would measure that model, not the app.",
        status: "Can't test yet",
      },
    },
    Gemini: {
      Compatibility: {
        sentence:
          "We didn’t check whether past chats carry over. Gemini needs a Google account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We couldn’t confirm which months Google released Gemini updates to everyone.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Gemini’s answers come from AI models on Google’s servers, so a time would measure those servers, not the app.",
        status: "Can't test yet",
      },
    },
    Jan: {
      Compatibility: {
        sentence:
          "Jan’s makers offer no way to import past chats, so we couldn’t test moving recipe chats into Jan.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With ChatGPT running on OpenAI’s servers and Jan using a local model, we’d mostly be timing the models and the hardware.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Jan.",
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
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Codex CLI.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/conductor": {
    Conductor: {
      Compatibility: {
        sentence:
          "Without a Conductor account, we couldn’t check which instructions, past sessions and settings carried over.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t time Conductor 0.107.2 because its first screen only let us continue by signing up, so we couldn’t open a project without an account.",
        status: "Not tested",
      },
    },
    "T3 Code": {
      Performance: {
        sentence:
          "We couldn’t get one set of steps to work the same way in T3 Code and Emdash, so we don’t have times we can compare.",
        status: "Not tested",
      },
    },
    Emdash: {
      Compatibility: {
        sentence:
          "We couldn’t select the project folders in Emdash because the Mac’s file picker required an extra permission to control it.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t get one set of steps to work the same way in T3 Code and Emdash, so we don’t have times we can compare.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Emdash.",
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
          "Cursor is now Grok Build, which asks you to sign in before you can use it, so we couldn’t time it.",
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
    },
  },
  "alternatives/datagrip": {
    DataGrip: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DbGate: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for DbGate.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/dbdiagram-io": {
    "dbdiagram.io": {
      Performance: {
        sentence:
          "dbdiagram.io runs on its maker’s website, while we timed drawDB and ChartDB from copies on one Mac without an internet connection. A time for dbdiagram.io would include its servers and the connection.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for dbdiagram.io.",
        status: "Too few reports",
      },
    },
    drawDB: {
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
    ChartDB: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for ChartDB.",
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
    },
    Nextcloud: {
      Compatibility: {
        sentence:
          "All three sync your existing files. We haven’t tested how well shared links, older versions and settings come across.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Nextcloud.",
        status: "Too few reports",
      },
    },
    "Google Drive": {
      Performance: {
        sentence:
          "Google Drive syncs through Google’s servers, so a sync time would mostly measure those servers and your connection.",
        status: "Can't test yet",
      },
    },
  },
  "alternatives/excel": {
    "GenOffice Sheets": {
      Performance: {
        sentence:
          "We haven’t timed GenOffice Sheets. In our 120,000-row workbook, the version we used on December 22, 2026, didn’t recalculate and refused to sort or refresh the PivotTable, so it couldn’t do the same jobs as Excel.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found 9 firsthand reports about GenOffice Sheets. A grade needs 10.",
        status: "Too few reports",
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
          "We verified fewer than 10 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/figma": {
    "Agent-Native Design": {
      Performance: {
        sentence:
          "Agent-Native Design exported our test picture, but when it duplicated 70 objects, some copies weren't saved (58 of 70 in our first try, 57 in our second). That left only two jobs to compare, and a speed grade needs three.",
        status: "Not graded",
      },
      "User feedback": {
        sentence: enUS.feedback.designSearch,
        status: "Too few reports",
      },
    },
    Figma: {
      Performance: {
        sentence:
          "We timed FigCraft and OpenPencil without an internet connection. Figma saves its files online, so its time would include its servers and your connection.",
        status: "Not tested",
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
    },
    muCommander: {
      Compatibility: {
        sentence:
          "All ten file copies we tried in muCommander stopped partway. We don’t know why, so we haven’t graded it.",
        status: "Not tested",
      },
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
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
          "Agent-Native Mail opens the mail in your Gmail account, so both apps depend on Google’s servers. We also had no test mailbox with enough mail to time them fairly.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about Agent-Native Mail from people outside the Agent-Native team. A grade needs 10.",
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
          "Agent-Native Mail opens the mail in your Gmail account, so both apps depend on Google’s servers. We also had no test mailbox with enough mail to time them fairly.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Thunderbird.",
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
        sentence:
          "We prepared a test with 5,000 made-up events for both apps, but it stopped in Google Calendar before we could time the first job. So we don’t have times to compare yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about Agent-Native Calendar from people outside the Agent-Native team. A grade needs 10.",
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
        sentence:
          "We prepared a test with 5,000 made-up events for both apps, but it stopped in Google Calendar before we could time the first job. So we don’t have times to compare yet.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      Performance: {
        sentence:
          "We only tried Thunderbird on Linux, so we couldn’t compare it fairly with Google Calendar on a Mac.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Thunderbird.",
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
      Performance: {
        sentence:
          "We left GenOffice Docs out of the speed test because we couldn’t reliably time any of the three jobs in practice.",
        status: "Not tested",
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
          "We couldn’t find a fair way to time these apps against each other. Google Docs works with Google’s servers, so our times would partly measure the internet connection.",
        status: "Can't test yet",
      },
    },
    "LibreOffice Writer": {},
    "ONLYOFFICE Document Editor": {
      Compatibility: {
        sentence:
          "ONLYOFFICE asked for Keychain access before showing the first of the 12 Word documents. We stopped without granting access, so we couldn’t check how the layouts looked in the editor.",
        status: "Not graded",
      },
    },
    WordCraft: {},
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
          "Google Photos keeps your library on Google’s servers, so our times would partly measure those servers and your connection. We also had no matching photo library in it.",
        status: "Not tested",
      },
    },
    Immich: {
      Compatibility: {
        sentence:
          "We couldn’t set up an isolated Immich library for the Google Photos import test.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "In a practice run with 300 photos, Immich and Ente both reloaded the library in under a second. That’s too quick for our test to compare fairly, so we had only two of the three jobs we need for a speed grade.",
        status: "Not graded",
      },
    },
    "Ente Photos": {
      Compatibility: {
        sentence:
          "We saw thumbnails in Ente Photos, but the test library was removed before we could check each full-size picture.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "A self-hosted Ente server with the default rate limit accepted only 400 of 520 photos in one batch, so we practiced with 300. At that size Ente and Immich both reloaded the library in under a second. That’s too quick for our test to compare fairly, so we had only two of the three jobs we need for a speed grade.",
        status: "Not graded",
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
    "Univer Sheets": {
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/granola": {
    Granola: {
      Performance: {
        sentence:
          "We didn’t play our test call to Granola, so we can’t say how long it would take to summarize it.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence: "We haven’t counted firsthand opinions about Granola yet.",
        status: "Too few reports",
      },
      Development: {
        sentence:
          "Granola’s updates page announces new features, not every release of the app, so we can’t count its months.",
        status: "No dated releases",
      },
    },
    Meetily: {
      Compatibility: {
        sentence:
          "Meetily has no way to bring in old Granola notes that we could find.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We only checked what each app wrote. The apps used different AI models, so their times wouldn’t compare the apps themselves.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found fewer than 10 firsthand opinions about Meetily, too few for a grade.",
        status: "Too few reports",
      },
    },
    Anarlog: {
      Compatibility: {
        sentence:
          "We haven’t tried moving a Granola library, because that needs a Granola account with real meetings in it.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We only checked what each app wrote. The apps used different AI models, so their times wouldn’t compare the apps themselves.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found fewer than 10 firsthand opinions about Anarlog, too few for a grade.",
        status: "Too few reports",
      },
    },
    Yogurt: {
      Compatibility: {
        sentence:
          "We haven’t tried moving a Granola library, because that needs a Granola account with real meetings in it.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We only checked what each app wrote. The apps used different AI models, so their times wouldn’t compare the apps themselves.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found fewer than 10 firsthand opinions about Yogurt, too few for a grade.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/illustrator": {
    "SVG-Edit": {
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
        status: "Too few reports",
      },
    },
    VectorCraft: {},
  },
  "alternatives/indesign": {
    DesignCraft: {
      Compatibility: {
        sentence: "16 layouts had clear results.",
        status: "Not graded",
      },
    },
    Scribus: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Scribus.",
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
    },
    LightCraft: {
      Compatibility: {
        sentence:
          "LightCraft’s documentation says it reads some of Lightroom’s edits but saves its own in a different format. We haven’t tested its files in Lightroom.",
        status: "Not tested",
      },
    },
    darktable: {
      Compatibility: {
        sentence:
          "We haven’t checked whether darktable keeps adjustments editable when photos are reopened in another app.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for darktable.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/loom": {
    "Agent-Native Clips": {
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for all three apps.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence: enUS.feedback.designSearch,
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
      Performance: {
        sentence:
          "Cap records on your computer, Loom stores videos on its servers, and Clips uses storage you connect yourself, so the wait would measure the connection and storage, not the app.",
        status: "Can't test yet",
      },
    },
  },
  "alternatives/lucidchart": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
    },
    Lucidchart: {
      Compatibility: {
        sentence: "We haven’t tested this. It needs a Lucidchart account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release notes cover several Lucid apps, so we couldn’t verify which months brought updates to Lucidchart.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We timed draw.io and Excalidraw offline on local copies. Lucidchart runs online and needs an account, so it wasn’t in that test.",
        status: "Not tested",
      },
    },
    "Mermaid Live Editor": {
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
    },
    drawDB: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for drawDB.",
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
          "9to5Mac reported the March desktop launch and Homebrew lists updates from May through November. We couldn’t verify the other four months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Manus runs in the cloud, while OpenClaw runs on a computer you choose with a model you supply, so a time would measure the computer and model, not the app.",
        status: "Can't test yet",
      },
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "OpenClaw imports past sessions only from another OpenClaw setup through its running gateway, so we couldn’t test moving recipe chats into it in this round.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Manus runs in the cloud, while OpenClaw runs on a computer you choose with a model you supply, so a time would measure the computer and model, not the app.",
        status: "Can't test yet",
      },
    },
    "Hermes Agent": {
      Compatibility: {
        sentence:
          "Hermes Agent imports past sessions only from Claude Code or Codex, so we couldn’t test moving recipe chats into it.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Manus and Hermes Agent can take different steps each time they tackle a task, and how long they take also depends on the AI model used.",
        status: "Not tested",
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
    },
  },
  "alternatives/miro": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
    },
    "Mermaid Live Editor": {
      Development: {
        sentence:
          "We couldn’t find dated releases for Mermaid Live Editor itself, separate from the diagram language it uses.",
        status: "No dated releases",
      },
      Performance: {
        sentence:
          "Miro keeps its boards online, so a time against it would include Miro’s servers and your connection.",
        status: "Not tested",
      },
    },
    Miro: {
      Compatibility: {
        sentence: "We haven’t tested this. It needs a Miro account.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Miro keeps its boards online, so a time would include Miro’s servers and your connection.",
        status: "Not tested",
      },
    },
  },
  "alternatives/notion": {
    AFFiNE: {},
    AppFlowy: {},
    Notion: {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 10 pages by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We tried to time Notion against AFFiNE. With a 90,000-word page, too few jobs took long enough to compare. With 180,000 words of plain lines, AFFiNE didn’t finish opening the page within about five minutes in either of two tries.",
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
    },
    "Graphviz Online": {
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
          "We found 3 firsthand reports about Graphviz Online. A grade needs 10.",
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
    "Microsoft OneNote": {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 10 OneNote notebooks by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn’t sign in to OneNote, so we had no notebook there to time.",
        status: "Not tested",
      },
    },
    NoteCraft: {
      Performance: {
        sentence:
          "NoteCraft saved our whole 176,271-word note, but when we copied it as plain text, the 1,332 words in its tables were missing. That left only two jobs to compare, and a speed grade needs three.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about NoteCraft. A grade needs 10.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/outlook": {
    MailCraft: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 10 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the MailCraft email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Outlook": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 10 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed Outlook. Our mail test ran on Linux, and Microsoft makes its desktop Outlook app for Windows and Mac.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/photoshop": {
    "Adobe Photoshop": {
      Performance: {
        sentence:
          "We haven’t finished timing Photoshop for this comparison yet.",
        status: "Not tested",
      },
    },
    Compositor: {
      "User feedback": {
        sentence: enUS.feedback.threeRecent,
        status: "Too few reports",
      },
    },
  },
  "alternatives/pitch": {
    DeckCraft: {
      Compatibility: {
        sentence: "19 files had clear results.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Open Slide": {
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    Pitch: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because the PowerPoint export we’d need is part of a paid Pitch plan.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Pitch presentation app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/pixelmator": {
    Compositor: {
      "User feedback": {
        sentence: enUS.feedback.threeRecent,
        status: "Too few reports",
      },
    },
    PhotoCraft: {
      Performance: {
        sentence:
          "We timed PhotoCraft’s web edition against Compositor on one Mac. The Pixelmator Pro test used two separate Macs and didn’t include PhotoCraft, so we can’t compare those times directly.",
        status: "Not tested",
      },
    },
  },
  "alternatives/powerpoint": {
    DeckCraft: {
      Compatibility: {
        sentence: "19 files had clear results.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Google Slides": {
      Compatibility: {
        sentence:
          "We didn’t open the PowerPoint files in Google Slides, which needs a Google account.",
        status: "Can't test yet",
      },
      Development: {
        sentence:
          "Google’s announcements don’t show when Slides updates reached everyone in each of the 12 months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t find a fair way to time Google Slides against the other apps here. It works with Google’s servers, so our times would partly measure the internet connection.",
        status: "Can't test yet",
      },
    },
    "Microsoft PowerPoint": {
      Performance: {
        sentence:
          "We haven’t graded PowerPoint for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
    "Open Slide": {
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/premiere-pro": {
    "Premiere Pro": {
      Development: {
        sentence:
          "Adobe’s public developer notes list new Premiere versions without release dates, so we can’t count its monthly updates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Premiere Pro 27.0.1 wouldn’t start after we refused it access to the Documents, Desktop and Downloads folders. In an earlier test we timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
      },
    },
  },
  "alternatives/sibelius": {
    Sibelius: {
      Development: {
        sentence:
          "Scoring Notes dates Sibelius updates in eight of the 12 months we checked, but we couldn’t rule out a small patch in the other four, so there’s no grade.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t time Sibelius because the trial didn’t activate in our setup.",
        status: "Not tested",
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
    },
    SOLIDWORKS: {
      Development: {
        sentence:
          "We found dated SOLIDWORKS updates in five of the twelve months through November 2026: February, April, July, September and November. We couldn’t confirm the other seven, so there’s no grade.",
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
    },
  },
  "alternatives/substance-3d-designer": {
    MaterialCraft: {
      Development: {
        sentence:
          "MaterialCraft first came out in November 2026, so it has no full month of releases to check yet.",
        status: "New",
      },
      "User feedback": {
        sentence: enUS.feedback.noneFound,
        status: "Too few reports",
      },
    },
    "Substance 3D Designer": {
      Performance: {
        sentence:
          "We haven’t timed Substance 3D Designer. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
        status: "Not tested",
      },
    },
  },
  "alternatives/substance-3d-painter": {
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We haven’t timed Substance 3D Painter. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
        status: "Not tested",
      },
    },
    TextureCraft: {
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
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
        sentence: "We haven’t timed these apps. Superhuman needs a paid plan.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about Agent-Native Mail from people outside the Agent-Native team. A grade needs 10.",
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
      Performance: {
        sentence: "We haven’t timed these apps. Superhuman needs a paid plan.",
        status: "Not tested",
      },
    },
    Thunderbird: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for Thunderbird.",
        status: "Too few reports",
      },
    },
  },
  "alternatives/tableplus": {
    TablePlus: {
      Compatibility: {
        sentence:
          "All three connect to the database you already have. We haven’t tested how well saved connections, queries and settings come across.",
        status: "Not tested",
      },
    },
    DbGate: {
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for DbGate.",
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
    },
  },
  "alternatives/tldraw": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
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
    },
    AFFiNE: {
      Performance: {
        sentence:
          "We tested two drawing editors inside our own web pages. We didn’t run AFFiNE’s workspace in those pages.",
        status: "Not tested",
      },
    },
  },
  "alternatives/todoist": {
    "Super Productivity": {
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t test saving and reopening files in Todoist.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We haven’t graded this. Vikunja can bring in Todoist tasks, but its guide doesn’t list an export that Todoist can open.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
  },
  "alternatives/typora": {
    MarkText: {
      Performance: {
        sentence:
          "We timed MarkText only against Zettlr, on Linux, three rounds each. See [our MarkText and Zettlr test on Linux](/apps/reviews/marktext/#performance).",
        status: "Not tested",
      },
    },
    Typora: {
      Development: {
        sentence:
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
  },
  "alternatives/vs-code": {
    Cursor: {
      Compatibility: {
        sentence:
          "When we opened Cursor without an account, we saw only the sign-in screen. We couldn’t check whether it saved our edit in the 10 projects.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "We verified desktop releases in seven months, including January’s update with subagents, but couldn’t confirm the other five months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Cursor is now Grok Build, which asks you to sign in before you can use it, so we couldn’t time it.",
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
    },
    "Visual Studio Code": {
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
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for iTerm2.",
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
    },
    "LibreOffice Writer": {},
    "ONLYOFFICE Document Editor": {},
    WordCraft: {},
  },
  "reviews/appflowy": {
    AppFlowy: {},
    Notion: {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 10 pages by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We tried to time Notion against AFFiNE. With a 90,000-word page, too few jobs took long enough to compare. With 180,000 words of plain lines, AFFiNE didn’t finish opening the page within about five minutes in either of two tries.",
        status: "Not tested",
      },
    },
  },
  "reviews/audacity": {
    "Adobe Audition": {
      Development: {
        sentence:
          "We couldn’t open Adobe’s release notes and found no other list that dates every Adobe Audition update.",
        status: "No public record",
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
    AutoCAD: {},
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
        sentence:
          "We prepared a test with 5,000 made-up events for both apps, but it stopped in Google Calendar before we could time the first job. So we don’t have times to compare yet.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about Agent-Native Calendar from people outside the Agent-Native team. A grade needs 10.",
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
        sentence:
          "We prepared a test with 5,000 made-up events for both apps, but it stopped in Google Calendar before we could time the first job. So we don’t have times to compare yet.",
        status: "Not tested",
      },
    },
  },
  "reviews/clips": {
    "Agent-Native Clips": {
      Performance: {
        sentence:
          "The wait for uploads, video processing and transcripts depends on network and server traffic that we can’t keep the same for Loom and Agent-Native Clips.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence: enUS.feedback.designSearch,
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
    Cap: {
      Performance: {
        sentence:
          "Cap records on your computer, Loom stores videos on its servers, and Clips uses storage you connect yourself, so the wait would measure the connection and storage, not the app.",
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
    },
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    Cursor: {
      Performance: {
        sentence:
          "Cursor is now Grok Build, which asks you to sign in before you can use it, so we couldn’t time it.",
        status: "Not tested",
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
        sentence:
          "We haven’t finished timing Photoshop for this comparison yet.",
        status: "Not tested",
      },
    },
    Compositor: {
      "User feedback": {
        sentence: enUS.feedback.threeRecent,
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
      Performance: {
        sentence:
          "CapCut has a speed grade in our CapCut comparison. Concat wasn’t in that test, and we haven’t finished testing it, so we don’t compare their speed here yet.",
        status: "Not compared",
      },
    },
    Concat: {
      Compatibility: {
        sentence:
          "We tested one project we made in CapCut. A grade needs 10 projects published by others with their original media.",
        status: "Not graded",
      },
      Performance: {
        sentence:
          "Concat opens our ten-minute test edit and jumps to all eight points we check. We haven’t finished testing its import and export, so there’s no speed grade yet.",
        status: "Not compared",
      },
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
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
        sentence: "19 files had clear results.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about creating presentations in DeckCraft, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft PowerPoint": {
      Performance: {
        sentence:
          "We haven’t graded PowerPoint for speed. In a trial run, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
  },
  "reviews/designcraft": {
    DesignCraft: {
      Compatibility: {
        sentence: "16 layouts had clear results.",
        status: "Not graded",
      },
    },
  },
  "reviews/drawdb": {
    "dbdiagram.io": {
      Performance: {
        sentence:
          "dbdiagram.io runs on its maker’s website, while we timed drawDB and ChartDB from copies on one Mac without an internet connection. A time for dbdiagram.io would include its servers and the connection.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for dbdiagram.io.",
        status: "Too few reports",
      },
    },
    drawDB: {
      Compatibility: {
        sentence:
          "We can’t give a letter because a script generated the SQL from our own apps’ designs.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We haven’t verified the 10 firsthand opinions needed to grade user feedback for drawDB.",
        status: "Too few reports",
      },
    },
  },
  "reviews/effectcraft": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "Adobe’s public feature list dates After Effects updates in January, April, June and September 2026 but was last changed in September, so we can’t count the full year.",
        status: "No public record",
      },
    },
    EffectCraft: {},
  },
  "reviews/excalidraw": {
    Excalidraw: {
      Development: {
        sentence:
          "The dated releases we found cover Excalidraw’s drawing library and paid service, leaving no dated record for the free web app.",
        status: "No dated releases",
      },
    },
    Miro: {
      Compatibility: {
        sentence: "We haven’t tested this. It needs a Miro account.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Miro keeps its boards online, so a time would include Miro’s servers and your connection.",
        status: "Not tested",
      },
    },
    "Mermaid Live Editor": {
      Performance: {
        sentence:
          "Miro keeps its boards online, so a time against it would include Miro’s servers and your connection.",
        status: "Not tested",
      },
    },
  },
  "reviews/figcraft": {
    Figma: {
      Performance: {
        sentence:
          "We timed FigCraft and OpenPencil without an internet connection. Figma saves its files online, so its time would include its servers and your connection.",
        status: "Not tested",
      },
    },
    "Agent-Native Design": {
      Performance: {
        sentence:
          "Agent-Native Design exported our test picture, but when it duplicated 70 objects, some copies weren't saved (58 of 70 in our first try, 57 in our second). That left only two jobs to compare, and a speed grade needs three.",
        status: "Not graded",
      },
    },
  },
  "reviews/filmcraft": {
    FilmCraft: {
      Performance: {
        sentence:
          "We graded FilmCraft’s speed in our [CapCut comparison](/apps/alternatives/capcut/#performance).",
        status: "Not graded",
      },
    },
    "Premiere Pro": {
      Development: {
        sentence:
          "Adobe’s public developer notes list new Premiere versions without release dates, so we can’t count its monthly updates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Premiere Pro 27.0.1 wouldn’t start after we refused it access to the Documents, Desktop and Downloads folders. In an earlier test we timed only two small steps, and a grade needs three shared jobs.",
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
    },
    SOLIDWORKS: {
      Development: {
        sentence:
          "We found dated SOLIDWORKS updates in five of the twelve months through November 2026: February, April, July, September and November. We couldn’t confirm the other seven, so there’s no grade.",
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
          "We found 3 firsthand reports about Graphviz Online. A grade needs 10.",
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
  "reviews/helio": {
    "Ableton Live": {
      Performance: {
        sentence:
          "We didn’t time Ableton Live because we don’t have a signed-in copy.",
        status: "Can't test yet",
      },
    },
    Helio: {
      Compatibility: {
        sentence:
          "We didn’t have a verified empty Live Set or MIDI exports from Live to test in Helio.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/hyperframes": {
    "Adobe After Effects": {
      Development: {
        sentence:
          "Adobe’s public feature list dates After Effects updates in January, April, June and September 2026 but was last changed in September, so we can’t count the full year.",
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
          "Google Photos keeps your library on Google’s servers, so our times would partly measure those servers and your connection. We also had no matching photo library in it.",
        status: "Not tested",
      },
    },
    Immich: {
      Compatibility: {
        sentence:
          "We couldn’t set up an isolated Immich library for the Google Photos import test.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "In a practice run with 300 photos, Immich and Ente both reloaded the library in under a second. That’s too quick for our test to compare fairly, so we had only two of the three jobs we need for a speed grade.",
        status: "Not graded",
      },
    },
    "Ente Photos": {
      Performance: {
        sentence:
          "A self-hosted Ente server with the default rate limit accepted only 400 of 520 photos in one batch, so we practiced with 300. At that size Ente and Immich both reloaded the library in under a second. That’s too quick for our test to compare fairly, so we had only two of the three jobs we need for a speed grade.",
        status: "Not graded",
      },
    },
  },
  "reviews/kdenlive": {
    "Premiere Pro": {
      Development: {
        sentence:
          "Adobe’s public developer notes list new Premiere versions without release dates, so we can’t count its monthly updates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Premiere Pro 27.0.1 wouldn’t start after we refused it access to the Documents, Desktop and Downloads folders. In an earlier test we timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
      },
    },
    Kdenlive: {
      Performance: {
        sentence:
          "We graded Kdenlive’s speed in our [CapCut comparison](/apps/alternatives/capcut/#performance).",
        status: "Not graded",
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
    },
    LightCraft: {
      Compatibility: {
        sentence:
          "LightCraft’s documentation says it reads some of Lightroom’s edits but saves its own in a different format. We haven’t tested its files in Lightroom.",
        status: "Not tested",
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
          "Agent-Native Mail opens the mail in your Gmail account, so both apps depend on Google’s servers. We also had no test mailbox with enough mail to time them fairly.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about Agent-Native Mail from people outside the Agent-Native team. A grade needs 10.",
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
          "Agent-Native Mail opens the mail in your Gmail account, so both apps depend on Google’s servers. We also had no test mailbox with enough mail to time them fairly.",
        status: "Not tested",
      },
    },
  },
  "reviews/mailcraft": {
    MailCraft: {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 10 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the MailCraft email app, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
    "Microsoft Outlook": {
      Compatibility: {
        sentence:
          "We haven’t tested this, because we don’t have 10 Outlook drafts by other people that we’re allowed to use.",
        status: "Can't test yet",
      },
      Performance: {
        sentence:
          "We haven’t timed Outlook. Our mail test ran on Linux, and Microsoft makes its desktop Outlook app for Windows and Mac.",
        status: "Not tested",
      },
    },
  },
  "reviews/marktext": {
    Typora: {
      Performance: {
        sentence:
          "Typora wasn’t in this test. We timed MarkText and Zettlr on Linux, three rounds each, and MarkText exported HTML and PDF much faster.",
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
      "User feedback": {
        sentence: enUS.feedback.noneFound,
        status: "Too few reports",
      },
    },
    "Substance 3D Designer": {
      Performance: {
        sentence:
          "We haven’t timed Substance 3D Designer. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
        status: "Not tested",
      },
    },
  },
  "reviews/memos": {
    "Apple Notes": {
      Compatibility: {
        sentence:
          "We didn’t grade Apple Notes here, because our test checked how its notes came through AFFiNE and back.",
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
    },
  },
  "reviews/mermaid": {
    Lucidchart: {
      Compatibility: {
        sentence: "We haven’t tested this. It needs a Lucidchart account.",
        status: "Not tested",
      },
      Development: {
        sentence:
          "The release notes cover several Lucid apps, so we couldn’t verify which months brought updates to Lucidchart.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Adding a table can mean editing text or drawing shapes, so the apps wouldn’t be doing the same job.",
        status: "Can't test yet",
      },
    },
    "Mermaid Live Editor": {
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
    },
  },
  "reviews/musescore": {
    Sibelius: {
      Development: {
        sentence:
          "Scoring Notes dates Sibelius updates in eight of the 12 months we checked, but we couldn’t rule out a small patch in the other four, so there’s no grade.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "We couldn’t time Sibelius because the trial didn’t activate in our setup.",
        status: "Not tested",
      },
    },
  },
  "reviews/notecraft": {
    "Microsoft OneNote": {
      Compatibility: {
        sentence:
          "We haven’t graded this, because we don’t have 10 OneNote notebooks by other people that we’re allowed to use.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We didn’t sign in to OneNote, so we had no notebook there to time.",
        status: "Not tested",
      },
    },
    NoteCraft: {
      Performance: {
        sentence:
          "NoteCraft saved our whole 176,271-word note, but when we copied it as plain text, the 1,332 words in its tables were missing. That left only two jobs to compare, and a speed grade needs three.",
        status: "Not graded",
      },
      "User feedback": {
        sentence:
          "We found no recent firsthand reports about NoteCraft. A grade needs 10.",
        status: "Too few reports",
      },
    },
  },
  "reviews/onlyoffice": {
    "ONLYOFFICE Document Editor": {},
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
      Performance: {
        sentence:
          "ChatGPT’s answers come from OpenAI’s servers, while Open WebUI waits for a model you connect, so a time would measure that model, not the app.",
        status: "Can't test yet",
      },
    },
    Jan: {
      Performance: {
        sentence:
          "With ChatGPT running on OpenAI’s servers and Jan using a local model, we’d mostly be timing the models and the hardware.",
        status: "Not tested",
      },
    },
    Gemini: {
      Performance: {
        sentence:
          "Gemini’s answers come from AI models on Google’s servers, so a time would measure those servers, not the app.",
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
          "9to5Mac reported the March desktop launch and Homebrew lists updates from May through November. We couldn’t verify the other four months.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Manus runs in the cloud, while OpenClaw runs on a computer you choose with a model you supply, so a time would measure the computer and model, not the app.",
        status: "Can't test yet",
      },
    },
    OpenClaw: {
      Compatibility: {
        sentence:
          "OpenClaw imports past sessions only from another OpenClaw setup through its running gateway, so we couldn’t test moving recipe chats into it in this round.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "Manus runs in the cloud, while OpenClaw runs on a computer you choose with a model you supply, so a time would measure the computer and model, not the app.",
        status: "Can't test yet",
      },
    },
    "Hermes Agent": {
      Performance: {
        sentence:
          "Manus and Hermes Agent can take different steps each time they tackle a task, and how long they take also depends on the AI model used.",
        status: "Not tested",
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
          "We didn’t time Ableton Live because we don’t have a signed-in copy.",
        status: "Can't test yet",
      },
    },
    openDAW: {
      Development: {
        sentence:
          "openDAW’s first dated release notes came out on November 30, 2026, and we found no dated releases of the app before that.",
        status: "No public record",
      },
    },
  },
  "reviews/openpencil": {
    Figma: {
      Performance: {
        sentence:
          "We timed FigCraft and OpenPencil without an internet connection. Figma saves its files online, so its time would include its servers and your connection.",
        status: "Not tested",
      },
    },
    "Agent-Native Design": {
      Performance: {
        sentence:
          "Agent-Native Design exported our test picture, but when it duplicated 70 objects, some copies weren't saved (58 of 70 in our first try, 57 in our second). That left only two jobs to compare, and a speed grade needs three.",
        status: "Not graded",
      },
    },
  },
  "reviews/openslide": {
    "Microsoft PowerPoint": {
      Performance: {
        sentence:
          "In our PowerPoint trial, two of the three jobs were too quick to time reliably.",
        status: "Not graded",
      },
    },
    "Open Slide": {
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Open Slide presentation editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/pdfcraft": {
    "Adobe Acrobat": {},
    PdfCraft: {},
  },
  "reviews/photocraft": {
    "Adobe Photoshop": {
      Performance: {
        sentence:
          "We haven’t finished timing Photoshop for this comparison yet.",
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
          "Amplitude only works in a signed-in online account, so we haven’t timed it against PostHog.",
        status: "Can't test yet",
      },
      "User feedback": {
        sentence:
          "We couldn’t verify the 10 firsthand opinions about Amplitude needed for a user feedback grade.",
        status: "Too few reports",
      },
    },
    PostHog: {
      Performance: {
        sentence:
          "We timed PostHog and Umami on Linux. Only two tasks took long enough to count. We need three for a speed grade.",
        status: "Not graded",
      },
    },
    Umami: {
      Performance: {
        sentence:
          "We timed PostHog and Umami on Linux. Only two tasks took long enough to count. We need three for a speed grade.",
        status: "Not graded",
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
    },
  },
  "reviews/shotcut": {
    "Premiere Pro": {
      Development: {
        sentence:
          "Adobe’s public developer notes list new Premiere versions without release dates, so we can’t count its monthly updates.",
        status: "No public record",
      },
      Performance: {
        sentence:
          "Premiere Pro 27.0.1 wouldn’t start after we refused it access to the Documents, Desktop and Downloads folders. In an earlier test we timed only two small steps, and a grade needs three shared jobs.",
        status: "Not graded",
      },
    },
    Shotcut: {
      Performance: {
        sentence:
          "We graded Shotcut’s speed in our [CapCut comparison](/apps/alternatives/capcut/#performance).",
        status: "Not graded",
      },
    },
  },
  "reviews/solidcraft": {
    SOLIDWORKS: {
      Development: {
        sentence:
          "We found dated SOLIDWORKS updates in five of the twelve months through November 2026: February, April, July, September and November. We couldn’t confirm the other seven, so there’s no grade.",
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
    },
  },
  "reviews/soundcraft": {
    "Adobe Audition": {
      Development: {
        sentence:
          "We couldn’t open Adobe’s release notes and found no other list that dates every Adobe Audition update.",
        status: "No public record",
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
          "We haven’t graded StackEdit for speed. In a trial run with nearly the longest text StackEdit accepts, we couldn’t time every job fairly.",
        status: "Not graded",
      },
    },
    Typora: {
      Development: {
        sentence:
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
  },
  "reviews/super-productivity": {
    "Super Productivity": {
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
    Todoist: {
      Compatibility: {
        sentence:
          "We haven’t graded this. We didn’t test saving and reopening files in Todoist.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
  },
  "reviews/svgedit": {
    "SVG-Edit": {
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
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
    },
    "Google Drive": {
      Performance: {
        sentence:
          "Google Drive syncs through Google’s servers, so a sync time would mostly measure those servers and your connection.",
        status: "Can't test yet",
      },
    },
  },
  "reviews/t3": {
    Conductor: {
      Compatibility: {
        sentence:
          "Without a Conductor account, we couldn’t check which instructions, past sessions and settings carried over.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "We couldn’t time Conductor 0.107.2 because its first screen only let us continue by signing up, so we couldn’t open a project without an account.",
        status: "Not tested",
      },
    },
    "T3 Code": {
      Performance: {
        sentence:
          "We couldn’t get one set of steps to work the same way in T3 Code and Emdash, so we don’t have times we can compare.",
        status: "Not tested",
      },
    },
  },
  "reviews/texturecraft": {
    "Substance 3D Painter": {
      Performance: {
        sentence:
          "We haven’t timed Substance 3D Painter. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
        status: "Not tested",
      },
    },
    TextureCraft: {
      "User feedback": {
        sentence: enUS.feedback.twoRecent,
        status: "Too few reports",
      },
    },
  },
  "reviews/univer": {
    "Univer Sheets": {
      Performance: {
        sentence:
          "The free version of Univer Sheets can’t open or save an Excel file, so it can’t do the same jobs as Excel.",
        status: "Not tested",
      },
      "User feedback": {
        sentence:
          "We verified fewer than 10 firsthand opinions about the Univer spreadsheet editor, so we haven’t graded user feedback.",
        status: "Too few reports",
      },
    },
  },
  "reviews/vectorcraft": {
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
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
    Vikunja: {
      Compatibility: {
        sentence:
          "We haven’t graded this. Vikunja can bring in Todoist tasks, but its guide doesn’t list an export that Todoist can open.",
        status: "Not tested",
      },
      Performance: {
        sentence:
          "With 300 tasks in the list, all three apps typically finished each of our jobs in under a second. That’s too quick for our test to compare fairly, so there’s no speed grade.",
        status: "Not graded",
      },
    },
  },
  "reviews/wordcraft": {
    WordCraft: {},
  },
  "reviews/zed": {
    "Visual Studio Code": {
      Compatibility: {
        sentence:
          "These editors work directly on your source files. We haven’t graded how well projects and settings come across. Extension support counts under Features.",
        status: "Not graded",
      },
    },
    Cursor: {
      Performance: {
        sentence:
          "Cursor is now Grok Build, which asks you to sign in before you can use it, so we couldn’t time it.",
        status: "Not tested",
      },
    },
  },
  "reviews/zen": {
    Arc: {
      Compatibility: {
        sentence:
          "Arc shut down on December 22, 2026, and we had no installed copy to test moving bookmarks and settings from.",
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
          "Arc shut down on December 22, 2026, and we had no installed copy to test moving bookmarks and settings from.",
        status: "Not tested",
      },
    },
  },
  "reviews/zettlr": {
    Typora: {
      Development: {
        sentence:
          "Typora published version 1.13 in April 2026 and 1.14 in July, but its list leaves some updates undated.",
        status: "No public record",
      },
    },
  },
};
