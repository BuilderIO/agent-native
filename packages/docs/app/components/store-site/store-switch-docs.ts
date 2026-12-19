import type { Reading } from "./store-alternative-guides";

export const docsGuides: Partial<Record<string, Reading>> = {
  sibelius: {
    lead: "Use MuseScore Studio on an Apple silicon Mac to write and play back a score. If an ensemble already rehearses from Sibelius parts, check the page turns before handing out replacements.",
    options: {
      musescore: {
        fit: "Write, hear and revise individual parts.",
        detail:
          "Open the MusicXML file in MuseScore Studio. Compare the last two bars of each page with the printed part. A line break that moves just one bar can leave a player turning the page in the middle of a phrase.",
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
    lead: "FilmCraft suits a new interview edit. If you’re halfway through a cut and the next editor needs to adjust individual shots in Final Cut Pro, keep the original library and media.",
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
          "A finished movie is enough for someone reviewing the story. For someone revising the timeline, Final Cut Pro can exchange project information through FCPXML. We haven’t verified an editable FCPXML handoff to FilmCraft.",
        label: "Apple’s guide to transferring projects", // i18n-ignore: English editorial edition only.
        url: "https://support.apple.com/guide/final-cut-pro/use-xml-to-transfer-projects-verdbd66ae/mac",
      },
      {
        title: "Sending a cut for review", // i18n-ignore: English editorial edition only.
        detail:
          "If your reviewer needs an MP4, export a short scene before you switch. FilmCraft’s web release exported a playable MOV in our test, but the MP4 encoder failed.",
        label: "Follow the MP4 fix", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/filmcraft/pull/4636",
      },
    ],
  },
  "apple-notes": {
    lead: "Memos keeps short notes and attachments in a private database on your Mac. If you add groceries on your Mac and check them off on your iPhone, keep that list in Apple Notes.",
    options: {
      memos: {
        fit: "Find personal notes by tag or search.",
        detail:
          "Copy the text of a recipe into Memos, attach the original photo and add #dinner. Search for an ingredient and open the photo from the result. If the recipe refers to another note, check where the link takes you.",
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
    lead: "Univer Sheets saves edits on your Mac. It works well for a personal calculation. Keep a shared tracker in Google Sheets if teammates need to edit together or restore earlier versions.",
    options: {
      univer: {
        fit: "Calculate and filter a private copy of a table.",
        detail:
          "This edition can’t import or export Excel files. To check a quote, enter quantities in column A and prices in B. Type =A2*B2 in C2 and change the quantity. You can check the new total without changing the team’s quote.",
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
    lead: "Open Slide works for a talk you’ll give yourself, especially if you want to mix React components with slides you edit on a canvas. Keep Pitch for a sales deck if you need to track visits to a link you’ve already sent.",
    options: {
      openslide: {
        fit: "Present a live demo with speaker notes.",
        detail:
          "Try a short version of the talk. Put the demo first, move pricing just after it and add the question you want to ask in your speaker notes. Rehearse the transition in presentation mode before the call.",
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
    lead: "Use NoteCraft as a temporary sketchpad. Edits in this edition disappear when you close the tab. Keep the original notebook in OneNote for anything you’ll need after the meeting.",
    options: {
      notecraft: {
        fit: "Sketch on a copy during a single session.",
        detail:
          "Copy a paragraph into NoteCraft and sketch two possible layouts beside it. Before closing the tab, record the decision in OneNote and attach a screenshot if you need the drawing. A screenshot preserves the picture but you can’t revise individual pen strokes in it.",
      },
    },
    notes: [
      {
        title: "Will the next person see the change?", // i18n-ignore: English editorial edition only.
        detail:
          "If you share a OneNote notebook, check that the new page appears in the web version. If it’s missing, keep your local copy open while you check sync. Closing the NoteCraft tab won’t send your work to the notebook.",
        label: "Microsoft’s OneNote sync checks", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/fix-issues-when-you-can-t-sync-onenote",
      },
    ],
  },
  amplitude: {
    lead: "PostHog can show where people abandon signup. You need an account and a PostHog Cloud project that receives your events. Cloud usage above the free allowance can cost money.",
    options: {
      posthog: {
        fit: "Compare signup steps in a PostHog Cloud project.",
        detail:
          "Use a day when both tools recorded signups. Count people who started, verified their email and created a workspace. Compare the first step before looking at percentages. If fewer people entered one funnel, check the event names and how each tool identifies returning users.",
      },
    },
    notes: [
      {
        title: "How long can signup take?", // i18n-ignore: English editorial edition only.
        detail:
          "Amplitude measures the conversion window from the first step to the last. With a 24-hour window, someone who verifies an email after 20 hours and creates a workspace 6 hours later misses the cutoff. Match that window in both reports.",
        label: "Amplitude’s funnel calculations", // i18n-ignore: English editorial edition only.
        url: "https://amplitude.com/docs/analytics/charts/funnel-analysis/faq",
      },
      {
        title: "What will the events cost?", // i18n-ignore: English editorial edition only.
        detail:
          "Use your monthly event count to estimate the bill. Check session recordings separately if you plan to watch what people did before leaving.",
        label: "PostHog Cloud pricing", // i18n-ignore: English editorial edition only.
        url: "https://posthog.com/pricing",
      },
    ],
  },
  "dbdiagram-io": {
    lead: "Use drawDB to sketch tables locally without an account. Keep dbdiagram.io if your team reviews database changes by editing DBML together.",
    options: {
      drawdb: {
        fit: "Draw relationships and inspect the resulting SQL.",
        detail:
          "Create an authors table with id as its primary key and a books table with an author_id column. Connect the columns. Inspect the generated SQL for the reference from books to authors. One author should be able to have several books. Diagrams stay in your Desktop profile.",
      },
    },
    notes: [
      {
        title: "Keep the editable schema", // i18n-ignore: English editorial edition only.
        detail:
          "In dbdiagram.io, save your DBML and generate SQL for the database you use. Compare the foreign keys in that SQL with the diagram you rebuild. An exported image is useful for review, but you can’t use it to recreate the tables directly.",
        label: "dbdiagram.io’s DBML editor and export options", // i18n-ignore: English editorial edition only.
        url: "https://docs.dbdiagram.io/basic-editing-experience/",
      },
    ],
  },
  "ableton-live": {
    lead: "Choose openDAW to mix recorded audio with MIDI or Helio to write MIDI parts on an Apple silicon Mac. If you improvise by launching clips onstage, try a scene change before moving your live set.",
    options: {
      opendaw: {
        fit: "Arrange recorded takes alongside software instruments.",
        detail:
          "Build eight bars with a recorded vocal and a sampled beat. Move the vocal entrance back one beat, then listen across the loop boundary for a clipped syllable. This tests the timing you’ll hear in a finished mix.",
      },
      helio: {
        fit: "Write melodies against a scale.",
        detail:
          "Set the scale of your song and use the highlighted notes to write a bass line under a chord progression. Keep the vocal recording in your audio editor while you work out the notes.",
      },
    },
    notes: [
      {
        title: "Can you change direction mid-song?", // i18n-ignore: English editorial edition only.
        detail:
          "In Live’s Session View you can launch clips independently. Try keeping the drums going for an extra four bars before bringing in the bass. If you have to rearrange the timeline beforehand, keep Live for that performance.",
        label: "Ableton’s Session View manual", // i18n-ignore: English editorial edition only.
        url: "https://www.ableton.com/en/manual/session-view/",
      },
    ],
  },
  audition: {
    lead: "For a spoken interview, Audacity works offline on an Apple silicon Mac. This edition disables external plug-ins and cloud sharing. Choose SoundCraft if you want to play software instruments alongside the recording.",
    options: {
      audacity: {
        fit: "Clean up a voice recording with built-in effects.",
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
    lead: "Try HyperFrames for charts that change with your data. Choose EffectCraft to animate text over footage. If a title must follow a moving subject, check how much of that motion you’ll need to set by hand.",
    options: {
      hyperframes: {
        fit: "Build a reusable animation with HTML, CSS and JavaScript.",
        detail:
          "Make a bar chart with a label above each bar. Replace the largest value with a four-digit number and replay it. If the label still fits and the bars rescale, you have a useful starting point for a weekly report.",
      },
      effectcraft: {
        fit: "Animate and blend layers of text and footage.",
        detail:
          "Add a name over a speaker’s shoulder. Set its position at the start and end of the shot, then check the frame where the speaker leans forward. That’s where you’ll see if the title needs another adjustment.",
      },
    },
    notes: [
      {
        title: "Does the title follow the subject?", // i18n-ignore: English editorial edition only.
        detail:
          "After Effects can apply motion tracked from footage to another layer. For a long shot, compare the time spent correcting a tracked title with the time spent placing it by hand.",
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
          "Rebuild one project with two tasks. Change the due date and check where you expect to see it. If you have to correct the date in several places, keep the linked records in Notion until you can reproduce that relationship.",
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
    lead: "GridCraft links charts to the cells behind them. Univer Sheets is useful for filtering a list on your Mac. This edition of Univer cannot import or export Excel files.",
    options: {
      gridcraft: {
        fit: "Track a budget with a chart that changes as you edit.",
        detail:
          "Enter January and February costs, chart the two months and double January’s figure. Check that the right bar grows. If someone needs to edit the workbook in Excel, verify that they can change the source cells and update the chart there too.",
      },
      univer: {
        fit: "Sort and filter a working copy of a list.",
        detail:
          "Enter two quotes from the same supplier and filter by supplier name. Add a comment to the higher price explaining which fee changed. Keep the original workbook if you need to return the comparison as an Excel file.",
      },
    },
    notes: [
      {
        title: "Look at the file extension", // i18n-ignore: English editorial edition only.
        detail:
          "An XLSM workbook can contain VBA macros. Saving it as XLSX strips that code. If a button generates your monthly report, keep the original in Excel and check the report itself before changing tools.",
        label: "Microsoft’s Excel file formats", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
      },
    ],
  },
  powerpoint: {
    lead: "Use DeckCraft for a deck built around reusable layouts or Open Slide for a presentation with React components. If a client needs an editable PowerPoint file, agree on the handoff before rebuilding the deck.",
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
          "PowerPoint can embed supported fonts. If a teammate will rewrite the headline, embed all characters where the font allows it. Ask them to change the headline and check the line breaks before the presentation.",
        label: "Microsoft’s font embedding guide", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/office/fonts/benefits-of-embedding-custom-fonts",
      },
    ],
  },
  typora: {
    lead: "Choose StackEdit if you want your Markdown source visible beside the formatted page in a browser. Stay with Typora if you prefer to edit directly in a single formatted view.",
    options: {
      stackedit: {
        fit: "Check the source and preview side by side.",
        detail:
          "Paste this table into StackEdit. Add another row in the source and watch which column the price lands in. Before moving a folder of drafts, check a page with a relative image link in the browser and again where you’ll publish it.",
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
    lead: "DBeaver lets you browse tables and write SQL in a separate workspace. This edition leaves existing DBeaver connections alone. Use a sample database to try your everyday queries before setting up the rest.",
    options: {
      dbeaver: {
        fit: "Browse a schema and check query results in one window.",
        detail:
          "Open a sample SQLite database in both tools. Run this query to compare the result grids without changing any tables. Look for two orders totaling 35. Change 15 to 18 and check that the total updates to 38.",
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
