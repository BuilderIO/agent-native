import type { Reading } from "./store-alternative-guides";

export const docsTables: Record<string, NonNullable<Reading["comparison"]>> = {
  sibelius: {
    columns: ["MuseScore Studio", "Sibelius"],
    rows: [
      [
        "Reopen a score",
        "Import the MusicXML copy.",
        "Open the original Sibelius file.",
      ],
      [
        "Check a revised passage",
        "Play back the imported notes and listen for changes.",
        "Play the passage with the score’s existing settings.",
      ],
      [
        "Print a player’s part",
        "Compare page breaks with the old PDF wherever the import used default spacing.",
        "Adjust page turns in the linked part before printing.",
      ],
    ],
  },
  "final-cut-pro": {
    columns: ["FilmCraft", "Final Cut Pro"],
    rows: [
      [
        "Cover a cut in an interview",
        "Layer a second shot above the interview and leave the voice playing.",
        "Connect a cutaway to the interview in the primary storyline.",
      ],
      [
        "Send a review copy",
        "Choose H.264 for MP4, then burn in the captions if they should always appear.",
        "Choose MPEG-4 if the reviewer needs an MP4.",
      ],
      [
        "Import the cut into FilmCraft",
        "Import FCPXML 1.9 through 1.11. Connected clips appear in lanes.",
        "Export FCPXML and keep the source media available.",
      ],
      [
        "Return edits to Final Cut",
        "We haven’t verified an editable FCPXML export back to Final Cut.",
        "Reopen the returned timeline and check the cutaway connection and caption timing.",
      ],
    ],
  },
  "apple-notes": {
    columns: ["Memos", "Apple Notes"],
    rows: [
      [
        "Save a recipe",
        "Copy the recipe text, attach the photo manually and tag it #dinner.",
        "Keep the photo and shopping checklist in one note.",
      ],
      [
        "Find it again",
        "Search for an ingredient you typed into the memo or browse #dinner.",
        "Search typed notes and text in scanned documents. Add a keyword for an ordinary photo.",
      ],
      [
        "Take a copy elsewhere",
        "Choose Copy Content for the Markdown text and save the photo separately.",
        "Export the note as Markdown for editing or as a PDF for reference.",
      ],
      [
        "Shop from your phone",
        "Copy the list to your phone before leaving the Mac.",
        "Sync the note with iCloud and check off items on your iPhone.",
      ],
    ],
  },
  "google-sheets": {
    columns: ["Univer Sheets", "Google Sheets"],
    rows: [
      [
        "Try a different quote",
        "Change quantities in a private copy on your Mac.",
        "Duplicate the sheet to keep the original figures intact.",
      ],
      [
        "Ask for comments",
        "Send the figures separately. The local copy has its own edits.",
        "Give a teammate commenter access to the live sheet.",
      ],
      [
        "Return an Excel file",
        "This edition can’t import or export Excel workbooks.",
        "Download a copy in Excel format.",
      ],
    ],
  },
  pitch: {
    columns: ["Open Slide", "Pitch"],
    rows: [
      [
        "Build a demo slide",
        "Put a React component between canvas slides.",
        "Arrange the walkthrough as slides in the shared deck.",
      ],
      [
        "Rehearse a sales call",
        "Add speaker notes and practice switching into the demo.",
        "Read private notes in speaker view.",
      ],
      [
        "Track views after a pitch",
        "We couldn’t confirm whether Open Slide tracks visits.",
        "Enable analytics on the link you send to the buyer.",
      ],
    ],
  },
  onenote: {
    columns: ["NoteCraft", "Microsoft OneNote"],
    rows: [
      [
        "Sketch during a call",
        "Draw beside a paragraph copied into the tab.",
        "Draw directly on the meeting page.",
      ],
      [
        "Share a decision",
        "Keep a PDF or screenshot of the sketch before closing the tab.",
        "Send a page link to notebook members or a PDF to someone who only needs that page.",
      ],
      [
        "Revise the drawing tomorrow",
        "Refreshing the 0.0.39 demo cleared our page. A screenshot keeps only the picture.",
        "Reopen the page and edit the ink.",
      ],
    ],
  },
  amplitude: {
    columns: ["PostHog", "Amplitude"],
    rows: [
      [
        "Start a signup funnel",
        "Send signup, email verification and workspace creation events to your PostHog Cloud project.",
        "Use the same three test signups in both tools. All three verify their email within an hour. Two create workspaces that hour and the third takes 26 hours.",
      ],
      [
        "Locate the drop-off",
        "Count unique people in order. Expect three signups, three email verifications and two workspaces in the example.",
        "Match the people who signed up in the same period. Count each person once, even if they started anonymously.",
      ],
      [
        "Check the reporting dates",
        "Include the full 24 hours after the last signup in the report. Restrict the first step to your original signup dates.",
        "Select the signup dates and allow 24 hours to finish. The person who took 26 hours falls outside the window.",
      ],
    ],
  },
  "dbdiagram-io": {
    columns: ["drawDB", "dbdiagram.io"],
    rows: [
      [
        "Link books to authors",
        "Draw a connection from author_id to the author’s primary key.",
        "Write the reference in DBML and inspect the diagram.",
      ],
      [
        "Review a schema change",
        "Send an export for review. The Agent-Native version has no live coediting.",
        "Edit DBML together if the host has a paid plan.",
      ],
      [
        "Create the tables",
        "Our SQLite export kept the foreign key but dropped both VARCHAR lengths.",
        "Export SQL for your database and keep the DBML for future edits.",
      ],
    ],
  },
  "ableton-live": {
    columns: ["openDAW", "Helio", "Ableton Live"],
    rows: [
      [
        "Write a bass line",
        "Sequence MIDI against a recorded beat.",
        "Use the highlighted scale notes in the piano roll.",
        "Write a MIDI clip and loop it with the drums.",
      ],
      [
        "Time a vocal entrance",
        "Move the recording against the MIDI tracks.",
        "Adjust the MIDI part and keep the vocal in an audio editor.",
        "Line up the audio and MIDI clips in Arrangement View.",
      ],
      [
        "Extend a verse onstage",
        "Launch matching clips as a group. Test a separate bass entrance before the show.",
        "Write the longer phrase into the sequence.",
        "Keep the drum clip running and launch the bass when ready.",
      ],
    ],
  },
  audition: {
    columns: ["Audacity", "SoundCraft", "Adobe Audition"],
    rows: [
      [
        "Keep only the left microphone",
        "Choose Split stereo to center mono. Keep the upper track and export it in mono.",
        "Choose Split into Mono and export the .L clip with Export Clips as Files.",
        "Extract Channels to Mono Files and save the file ending in _L.",
      ],
      [
        "Find a distracting sound",
        "The optional Detect plosives mod marks pops to audition.",
        "Listen to the voice track on its own to locate the noise.",
        "Inspect the spectral display for a whistle under the voice.",
      ],
      [
        "Repair a line",
        "Use built-in effects. This edition disables external plug-ins.",
        "Import a new take and replace the sentence on the narration track.",
        "Select the affected frequencies for a targeted repair.",
      ],
      [
        "Add music",
        "Mix a recorded backing track under the voice.",
        "Play a software instrument alongside the narration.",
        "Balance voice and music clips in the Multitrack Editor.",
      ],
    ],
  },
  "after-effects": {
    columns: ["HyperFrames", "EffectCraft", "Adobe After Effects"],
    rows: [
      [
        "Animate a title",
        "Style the text in HTML and CSS and script the timing.",
        "Set position keyframes on a text layer.",
        "Animate the text layer’s position with keyframes.",
      ],
      [
        "Follow a speaker",
        "Script the title’s path over the shot.",
        "Apply tracked motion to the title layer.",
        "Track the motion in the footage and apply it to the title.",
      ],
      [
        "Update a weekly chart",
        "Feed new values into the JavaScript that sizes the bars.",
        "Adjust the bars and labels on their layers.",
        "Link animation properties to an imported JSON file.",
      ],
    ],
  },
  notion: {
    columns: ["AppFlowy", "StackEdit", "Notion"],
    rows: [
      [
        "Move a project",
        "Choose + → Import beside a space or page. Import Markdown files as pages and CSV files as grids.",
        "Open the Markdown files and check links to other pages.",
        "Export the project as Markdown & CSV with subpages included.",
      ],
      [
        "Draft a project brief",
        "Write a private page on your Mac.",
        "Edit Markdown beside the formatted page.",
        "Write on a workspace page your teammates can edit.",
      ],
      [
        "Track due dates",
        "Create a local task database.",
        "List dates in a Markdown table and update them by hand.",
        "Relate tasks to projects in shared databases.",
      ],
      [
        "Give a teammate access",
        "Send a copy from the local workspace.",
        "Share the text and check any links back to Notion.",
        "Grant access to the page and the records it links to.",
      ],
    ],
  },
  excel: {
    columns: ["GridCraft", "Univer Sheets", "Microsoft Excel"],
    rows: [
      [
        "Turn months into rows",
        "With the optional Unpivot Columns mod, choose Data → Unpivot Columns and keep Rep as the ID.",
        "The optional Unpivot columns mod creates a snapshot. Run it again when the source changes.",
        "In Power Query, select Rep and choose Unpivot Other Columns to include future months on refresh.",
      ],
      [
        "Compare monthly costs",
        "Chart the cells and watch the bars change as you edit.",
        "Filter the list by month and compare the figures.",
        "Chart the monthly totals in the workbook.",
      ],
      [
        "Return a workbook",
        "Check that the recipient can edit the chart’s source cells in Excel.",
        "Paste figures into Univer to sort them. This edition can’t open or save Excel files.",
        "Send the workbook with its source cells and chart together.",
      ],
      [
        "Keep a VBA report",
        "GridCraft opens XLSM files but can’t run VBA. Save As in the Agent-Native version downloads an XLSX copy without the macros.",
        "Copy the figures only. Univer can’t run the macro.",
        "Save as XLSM. Saving as XLSX removes the VBA code.",
      ],
    ],
  },
  powerpoint: {
    columns: ["DeckCraft", "Open Slide", "Microsoft PowerPoint"],
    rows: [
      [
        "Repeat a slide design",
        "Apply a theme and reuse a layout.",
        "Reuse a React component across slides.",
        "Choose a layout from the slide master.",
      ],
      [
        "Fit a longer headline",
        "Use the optional Flag overflow mod to spot clipped text.",
        "Check the new line breaks on the canvas or adjust the component.",
        "Resize the title placeholder and check the wrap.",
      ],
      [
        "Hand off an editable deck",
        "Titles and chart values stayed editable in a separate tool. Keep the original for the embedded Excel workbook.",
        "Choose “Export as PPTX” for editable text. “Export as image PPTX” turns slides into pictures.",
        "Embed all characters in supported fonts if someone will edit the deck.",
      ],
    ],
  },
  typora: {
    columns: ["StackEdit", "Typora"],
    rows: [
      [
        "Keep a copy outside the editor",
        "Choose Import/export → Export as Markdown. Save the file outside the app.",
        "Save the Markdown file in a folder you back up.",
      ],
      [
        "Write a heading",
        "Keep the Markdown marks visible beside the formatted heading.",
        "See the heading take shape in the same pane as you type.",
      ],
      [
        "Add a table row",
        "Edit the separators in the source and check the columns alongside.",
        "Insert a row in the rendered table.",
      ],
      [
        "Check an image path",
        "Compare the path in the source with the image in the browser.",
        "Switch to source code mode to inspect the Markdown path.",
      ],
    ],
  },
  tableplus: {
    columns: ["DBeaver", "TablePlus"],
    rows: [
      [
        "Set up a connection",
        "Plan to reenter the host, port and database name for a remote connection.",
        "Reuse a saved connection or import a TablePlus connection file.",
      ],
      [
        "Inspect a table",
        "Expand the schema in Database Navigator and open the table.",
        "Select the table in the sidebar to browse its rows.",
      ],
      [
        "Export a sales report",
        "All 20 totals matched. DBeaver put quotes around the column names.",
        "The same 20 totals came back with unquoted column names.",
      ],
    ],
  },
};
