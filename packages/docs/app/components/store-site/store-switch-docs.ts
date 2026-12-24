import type { Reading } from "./store-alternative-guides";

export const docsGuides: Partial<Record<string, Reading>> = {
  sibelius: {
    lead: "MuseScore Studio can take a score from the first note to printed parts. For an ensemble already rehearsing from Sibelius, the biggest risk may be a page turn that moves into the middle of a phrase.",
    options: {
      musescore: {
        fit: "Write and play back individual parts on an Apple silicon Mac.",
        detail:
          "Try a two-page part with a rest just before the page turn. Open the MusicXML copy in MuseScore Studio and compare the last bar on page one with the Sibelius PDF. If the rest moves to page two, the player may have to turn while playing.",
      },
    },
    notes: [
      {
        title: "Keep a reference copy", // i18n-ignore: English editorial edition only.
        detail:
          "Export the score from Sibelius as MusicXML and save a PDF of the part with the tightest page turn. MuseScore can use layout settings included in the MusicXML file. Missing settings fall back to defaults.",
        label: "How MuseScore reads MusicXML", // i18n-ignore: English editorial edition only.
        url: "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
      },
    ],
  },
  "final-cut-pro": {
    lead: "FilmCraft reads and writes FCPXML 1.9 through 1.11. Connected clips appear in lanes. If the next editor needs to revise the cut in Final Cut Pro, keep the original library and media. We haven’t verified the return trip.",
    options: {
      filmcraft: {
        fit: "Cut between an interview and supporting footage.",
        detail:
          "Place an interview on the timeline, cover one sentence with a second shot and keep the voice playing underneath. Add a caption over the cut. Move the cut a second earlier and check that the caption still follows the voice.",
      },
    },
    notes: [
      {
        title: "What does the next editor need?", // i18n-ignore: English editorial edition only.
        detail:
          "A movie lets a reviewer watch the cut. To test an editable handoff, export a short scene from Final Cut as FCPXML and note the version. In FilmCraft, move a cutaway and change one caption. Check both edits back in Final Cut before handing off the project.",
        label: "Apple’s guide to transferring projects", // i18n-ignore: English editorial edition only.
        url: "https://support.apple.com/guide/final-cut-pro/use-xml-to-transfer-projects-verdbd66ae/mac",
      },
      {
        title: "Sending a cut for review", // i18n-ignore: English editorial edition only.
        detail:
          "In FilmCraft for Mac, select the format first. Switching to QuickTime reset our caption choice and turned audio back on. Check both controls before exporting.",
        label: "FilmCraft caption and export checks", // i18n-ignore: English editorial edition only.
        url: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#filmcraft-0211",
      },
    ],
  },
  "apple-notes": {
    lead: "Try Memos for a private recipe collection you search by tag on your Mac. Keep a shared shopping list in Apple Notes if you check off items on your phone. We opened a public memo while signed out of a separate Memos server. We didn’t test moving private photos into the Agent-Native version.",
    options: {
      memos: {
        fit: "Find personal notes by tag or search.",
        detail:
          "Try a manual transfer with one recipe. Copy the text into Memos, attach the photo separately and add #dinner. Search for an ingredient in the text, then reopen the photo from the result before moving the rest.",
      },
    },
    notes: [
      {
        title: "Try one attachment first", // i18n-ignore: English editorial edition only.
        detail:
          "In Notes on Mac, export a note with a photo as Markdown. Open the exported file and see which parts you can use on their own. Keep the original note until you’ve saved any missing attachments separately.",
        label: "Apple’s note export instructions", // i18n-ignore: English editorial edition only.
        url: "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
      },
    ],
  },
  "google-sheets": {
    lead: "Univer Sheets gives you a private place to run the numbers on your Mac. Keep the team’s working copy in Google Sheets when several people edit it or you need to see who changed a figure.",
    options: {
      univer: {
        fit: "Which price should you keep?",
        detail:
          "Enable the optional Keep latest mod in Univer Sheets. Paste this table into A1, select A1:C7, right-click and choose Keep latest. Pick ID and Quote date, then choose Create sheets. Look for the price of 90 under Latest records and 88 under Excluded rows. All four Q2 and Q3 rows need review.",
        example:
          "ID\tQuote date\tPrice\nQ1\t2026-12-05\t90\nQ1\t2026-12-03\t88\nQ2\t2026-12-03\t40\nQ2\t2026-12-03\t45\nQ3\tunconfirmed\t50\nQ3\t2026-12-02\t58",
      },
    },
    notes: [
      {
        title: "Who needs access after the move?", // i18n-ignore: English editorial edition only.
        detail:
          "In Google Sheets, check who can edit, comment or only view the file. Look in version history for a change you might need to undo. A local copy of the cells leaves those permissions and that history behind.",
        label: "Sharing and version history in Sheets", // i18n-ignore: English editorial edition only.
        url: "https://support.google.com/docs/answer/9331169?hl=en",
      },
    ],
  },
  pitch: {
    lead: "Open Slide lets you present a live React demo alongside ordinary slides. Pitch has the advantage after a sales call, when you want to know whether the client opened the deck you sent.",
    options: {
      openslide: {
        fit: "Present a live demo with speaker notes.",
        detail:
          "Our test covered reloading a cover slide. Before a call, rehearse the live part too. Run the React demo in presentation mode, advance to pricing and check that you can see your speaker notes while the audience sees only the slide.",
      },
    },
    notes: [
      {
        title: "Check the link your customer has", // i18n-ignore: English editorial edition only.
        detail:
          "Pitch lets you share a presentation through an external link and enable analytics. If the customer has bookmarked it, check what opens from that exact link after a revision. A new deck in another app won’t update their bookmark.",
        label: "Pitch’s sharing and analytics options", // i18n-ignore: English editorial edition only.
        url: "https://help.pitch.com/en/articles/3748926-share-an-external-link-to-your-presentation",
      },
    ],
  },
  onenote: {
    lead: "Use OneNote for a shared notebook. NoteCraft’s own Mac app kept our local text pages after we quit. If you’re sketching in the browser demo, save a copy before closing the tab.",
    options: {
      notecraft: {
        fit: "Sketch beside a paragraph during a call.",
        detail:
          "In the NoteCraft browser editor, try File → Print → Save as PDF. Open the saved file and check that the text and pen marks appear together. If the download fails or anything is missing, take a screenshot before closing the tab. Draw directly in OneNote if you need to edit the strokes later.",
      },
    },
    notes: [
      {
        title: "Will the next person see the change?", // i18n-ignore: English editorial edition only.
        detail:
          "Send a page link to colleagues who already have notebook access. If someone should see just this page, send a PDF. Changes made in NoteCraft won’t appear in the shared notebook.",
        label: "Microsoft’s notebook sharing options", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/how-to-share-a-onenote-notebook",
      },
    ],
  },
  amplitude: {
    lead: "PostHog can pair a signup funnel with session replays if you send events and recordings to PostHog Cloud. Keep your Amplitude report as a reference until you’ve checked who counts as a signup. We haven’t compared the same events in both projects.",
    options: {
      posthog: {
        fit: "Compare signup steps in a PostHog Cloud project.",
        detail:
          "Try three test signups in both projects. Have all three people verify their email within an hour. Two create a workspace that hour, including one who started anonymously and signed in. The third creates it after 26 hours.",
      },
    },
    notes: [
      {
        title: "How long can signup take?", // i18n-ignore: English editorial edition only.
        detail:
          "With a 24-hour window from signup, the 26-hour finish should fall outside the funnel. If each person’s events stay together, expect three signups, three verifications and two workspaces. If only one counts, check whether the anonymous signup and signed-in finish belong to the same person in both reports.",
        label: "Amplitude’s funnel calculations", // i18n-ignore: English editorial edition only.
        url: "https://amplitude.com/docs/analytics/charts/funnel-analysis/faq",
      },
      {
        title: "What will the events cost?", // i18n-ignore: English editorial edition only.
        detail:
          "The Agent-Native version requires a PostHog Cloud account. If you already pay for Amplitude, budget for the overlap while both tools collect events. PostHog charges for usage above its free allowances.",
        label: "PostHog Cloud pricing", // i18n-ignore: English editorial edition only.
        url: "https://posthog.com/pricing",
      },
    ],
  },
  "dbdiagram-io": {
    lead: "drawDB lets you sketch tables locally and inspect the SQL without creating an account. Keep dbdiagram.io if your team reviews schema changes together in DBML.",
    options: {
      drawdb: {
        fit: "Draw relationships and inspect the resulting SQL.",
        detail:
          "A reading list can start with two tables for books and authors. A book with two authors changes the design. Add a third table linking each book to its authors, then inspect both foreign keys in the SQL. The Agent-Native version saves diagrams in your local profile. Export a copy before moving to another computer.",
      },
    },
    notes: [
      {
        title: "Keep the editable schema", // i18n-ignore: English editorial edition only.
        detail:
          "Keep your DBML from dbdiagram.io. In drawDB, export a diagram backup and test importing it before removing the original. Check the table positions, notes and both foreign keys. SQL describes the database, but it won’t tell you how you arranged the canvas.",
        label: "How drawDB stores diagrams", // i18n-ignore: English editorial edition only.
        url: "https://www.drawdb.app/docs/",
      },
    ],
  },
  "ableton-live": {
    lead: "Use openDAW to mix audio and MIDI or Helio to write melodies. For live sets, openDAW can launch grouped clips together. We haven’t checked whether you can delay one part while the others play.",
    options: {
      opendaw: {
        fit: "Arrange recorded takes alongside software instruments.",
        detail:
          "Export the vocal and drums from Live as separate WAV files with the same start time. Drop both together at bar one in an empty openDAW arrangement. Check the first beat against your original mix, then export an .odb bundle to keep a portable copy.",
      },
      helio: {
        fit: "Write melodies against a scale on an Apple silicon Mac.",
        detail:
          "Import a MIDI file and select a note in the piano roll. Press Up to raise it one semitone. Press Right to move it later. At our starting zoom, one press moved it half a beat. Check the exported velocities before replacing your original.",
      },
    },
    notes: [
      {
        title: "Can you change direction mid-song?", // i18n-ignore: English editorial edition only.
        detail:
          "In Live’s Session View you can launch clips independently. At the same tempo in both apps, let the drums loop for four extra bars, then bring in the bass. Listen for a gap or a restart in the drum pattern.",
        label: "Ableton’s Session View manual", // i18n-ignore: English editorial edition only.
        url: "https://www.ableton.com/en/manual/session-view/",
      },
    ],
  },
  audition: {
    lead: "Audacity offers offline speech cleanup with built-in effects, but version 4.0.2 stalled while checking plug-ins in our test. If you’re mixing a podcast in SoundCraft, record the narration elsewhere and import the WAV. We checked the level and placement of an eight-second clip. We didn’t compare speech cleanup.",
    options: {
      audacity: {
        fit: "Edit speech with built-in effects on an Apple silicon Mac.",
        detail:
          "Work on a copy of one sentence. The optional Detect plosives mod marks pops so you can listen to each one. Compare the first consonant with the original after editing. A quieter pop isn’t worth losing the start of a word.",
      },
      soundcraft: {
        fit: "Mix recorded voices with a musical bed.",
        detail:
          "Put the narration and a software instrument on separate tracks. Lower the music until you can hear the end of each phrase, then replace one sentence without disturbing the accompaniment.",
      },
    },
    notes: [
      {
        title: "When the noise overlaps a voice", // i18n-ignore: English editorial edition only.
        detail:
          "Adobe’s restoration tutorial shows how to inspect frequencies in Audition. If you routinely isolate a whistle under speech, compare that repair on headphones before switching. A clean pause between words is a much easier test.",
        label: "Adobe’s audio repair tutorial", // i18n-ignore: English editorial edition only.
        url: "https://www.adobe.com/learn/audition/web/audio-restoration-techniques",
      },
    ],
  },
  "after-effects": {
    lead: "For a title that follows a speaker, try EffectCraft. For a chart you update every week, try HyperFrames. If a client sends an After Effects project, open a copy in EffectCraft and compare the layers before committing to the handoff.",
    options: {
      hyperframes: {
        fit: "Build a reusable animation with HTML, CSS and JavaScript.",
        detail:
          "Make a bar chart with a label above each bar. Replace the largest value with a four-digit number and replay it. If the label still fits and the bars rescale, you have a useful starting point for a weekly report.",
      },
      effectcraft: {
        fit: "Animate and blend layers of text and footage.",
        detail:
          "Track a point on the speaker’s jacket and apply the motion to a text layer. Play the shot through a turn and watch the gap between the name and the speaker’s shoulder.",
      },
    },
    notes: [
      {
        title: "Does the title follow the subject?", // i18n-ignore: English editorial edition only.
        detail:
          "EffectCraft and After Effects can both apply tracked motion to a layer. We checked a single frame in EffectCraft. To compare tracking, use the same shot in both apps and count how often you have to reposition the title after the speaker turns.",
        label: "Adobe’s motion tracking guide", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/track-motion/tracking-stabilizing-motion-cs5.html",
      },
    ],
  },
  notion: {
    lead: "AppFlowy keeps personal notes and databases on your Mac without an account or server. StackEdit works well for Markdown drafts. Keep shared databases in Notion if your team depends on permissions and linked records.",
    options: {
      appflowy: {
        fit: "Organize private project notes and records on your Mac.",
        detail:
          "Unzip the Notion export first. Local AppFlowy can’t import the entire Notion ZIP. Compare the CSV headers and a familiar row with the original database. Check IDs, dates and any hidden columns you need. Rebuild a relation and change one linked value to see whether its total updates.",
      },
      stackedit: {
        fit: "Revise a Markdown article alongside its formatted preview.",
        detail:
          "Paste the exported text of a page into StackEdit. Check a table, an image and a link to another page in the preview. If a link still opens Notion, the reader may still need access there.",
      },
    },
    notes: [
      {
        title: "What comes out of a workspace?", // i18n-ignore: English editorial edition only.
        detail:
          "Choose Markdown & CSV when exporting from Notion. Find one page in the Markdown files and its database rows in the CSV. Open both before deciding whether you can work from those files alone.",
        label: "Notion’s export instructions", // i18n-ignore: English editorial edition only.
        url: "https://www.notion.com/help/export-your-content",
      },
    ],
  },
  excel: {
    lead: "GridCraft is a free, open-source Excel alternative for updating budgets and charts. Keep the original XLSM in Excel for VBA. Save As in the Agent-Native version of GridCraft downloads an XLSX copy without the macros. Univer Sheets is an embeddable spreadsheet editor. This edition can’t open or save XLSX files.",
    options: {
      gridcraft: {
        fit: "Track a budget with a chart that changes as you edit.",
        detail:
          "Enter January and February costs, chart the two months and double January’s figure. Check that the right bar grows. If someone needs to edit the workbook in Excel, verify that they can change the source cells and update the chart there too.",
      },
      univer: {
        fit: "Turn monthly columns into a list you can filter.",
        detail:
          "Enable the optional Unpivot columns mod. Paste the table into A1, select B1:D3 and right-click → Unpivot columns. Keep Rep as the only ID, name the attribute column Month and leave Skip blank values checked. Choose Create sheet. You should get five data rows totaling 100. Sam’s January zero stays in the list. Ava’s missing February figure drops out.",
        example: "Rep\tJan\tFeb\tMar\nAva\t10\t\t30\nSam\t0\t20\t40",
      },
    },
    notes: [
      {
        title: "Look at the file extension", // i18n-ignore: English editorial edition only.
        detail:
          "A workbook that looks like a simple table may run a macro when someone clicks a button. Look for the .xlsm extension and ask the person who prepares the monthly report which steps they rely on.",
        label: "Microsoft’s Excel file formats", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
      },
    ],
  },
  powerpoint: {
    lead: "Both editors are open source. Choose DeckCraft for reusable slide layouts or Open Slide for a live React demo. If a client needs to revise the deck in PowerPoint, make sure they can edit a sample slide before rebuilding the rest.",
    options: {
      deckcraft: {
        fit: "Keep a series of slides consistent with a theme.",
        detail:
          "Make two slides from the same layout. Give one a long title and check where it wraps. The optional Flag overflow mod can help you find text that still spills outside its box after resizing.",
      },
      openslide: {
        fit: "Present a custom React slide alongside canvas layouts.",
        detail:
          "Try one interactive slide between two ordinary slides. Run the deck on the machine you’ll use for the talk and check that you can operate the demo and advance to the next slide.",
      },
    },
    notes: [
      {
        title: "Check the deck on a second machine", // i18n-ignore: English editorial edition only.
        detail:
          "Ask a teammate to update the title of the longest slide on their own computer. If the new line covers the chart below it, check the fonts on both machines before changing the layout.",
        label: "Microsoft’s font embedding guide", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/office/fonts/benefits-of-embedding-custom-fonts",
      },
    ],
  },
  typora: {
    lead: "StackEdit shows your Markdown alongside the finished page. Typora lets you write directly in a single formatted view. The difference is easiest to spot when you fix a table or an image link.",
    options: {
      stackedit: {
        fit: "Check the source and preview side by side.",
        detail:
          "Paste this table into StackEdit. Add another row in the source and watch which column the price lands in. The Agent-Native version keeps drafts on this device. Use Workspace backups to save a separate JSON copy of your files and folders. Check that you can reopen important Markdown files before clearing local data. Before moving a folder of drafts, check a page with a relative image link in the browser and again where you’ll publish it.",
        example: "| Item | Price |\n| --- | ---: |\n| Tea | 3 |",
      },
    },
    notes: [
      {
        title: "Where do you want to see the markup?", // i18n-ignore: English editorial edition only.
        detail:
          "Typora renders formatting inline as you type. If you often correct table separators or inspect link destinations, keeping the source open alongside the result may be worth the extra screen space.",
        label: "Typora’s live preview", // i18n-ignore: English editorial edition only.
        url: "https://support.typora.io/Quick-Start/",
      },
    ],
  },
  tableplus: {
    lead: "DBeaver and TablePlus exported the same regional sales figures from 100,000 orders. If you’re switching for DBeaver’s schema tools, budget time to set up your connections again.",
    options: {
      dbeaver: {
        fit: "Browse a schema and check query results in one window.",
        detail:
          "Run this example in a sample SQLite database. It creates two orders inside the query, so you can compare how both editors display the count and total without writing to a table.",
        example:
          "WITH orders(amount) AS (VALUES (20), (15))\nSELECT count(*) AS orders, sum(amount) AS total\nFROM orders;",
      },
    },
    notes: [
      {
        title: "Plan for the connection details", // i18n-ignore: English editorial edition only.
        detail:
          "TablePlus can export connection settings in its own file format. Keep that file for TablePlus. For a remote database in DBeaver, gather the database type, host and port separately and use a read-only account for the first comparison.",
        label: "TablePlus connection settings", // i18n-ignore: English editorial edition only.
        url: "https://tableplus.com/docs/gui-tools/manage-connections",
      },
    ],
  },
};
