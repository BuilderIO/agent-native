import type { Question } from "./store-comparison-questions";

export const docsQuestions: Record<string, Question[]> = {
  sibelius: [
    [
      "Why does my part take an extra page in MuseScore?",
      "**Notes and page layout travel separately.** MusicXML can include breaks and spacing, but missing settings fall back to MuseScore’s defaults. Before shrinking the whole part, compare the first line that wraps differently with your Sibelius PDF.",
      "MuseScore’s MusicXML import settings",
      "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    ],
    [
      "Can I send the clarinet player just their part?",
      "**Export the clarinet part as a PDF.** Open the part first to check the rests and page turns, then select it in the export dialog. The player can read the PDF without installing a notation editor.",
      "Create, edit and export parts in MuseScore",
      "https://handbook.musescore.org/en_gb/basics/parts",
    ],
  ],
  "final-cut-pro": [
    [
      "Can I finish a Final Cut project in FilmCraft?",
      "**Keep the Final Cut library and original clips.** A movie export combines your shots into one video. Final Cut can describe a timeline in XML, but we haven’t verified that FilmCraft can rebuild it, so start with a new cut if you need to keep editing individual shots.",
      "What Final Cut transfers in XML",
      "https://support.apple.com/guide/final-cut-pro/use-xml-to-transfer-projects-verdbd66ae/mac",
    ],
    [
      "How do I keep captions editable when I move a video?",
      "**Export a separate caption file for each language before you leave Final Cut.** Burned-in words are hard to correct later. If you trim the opening in another editor, check the timing of the first line and the last.",
      "Apple’s caption export options",
      "https://support.apple.com/guide/final-cut-pro/export-closed-captions-ver245c7581b/mac",
    ],
  ],
  "apple-notes": [
    [
      "Is Markdown or PDF better for moving my notes?",
      "**Choose by what you need next.** Start with Markdown for a recipe you plan to rewrite. Keep a PDF beside it for a marked-up plan, so you can see where the annotations belong.",
      "Export notes on a Mac",
      "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
    ],
    [
      "Will my shared Apple Notes list stay in sync with Memos?",
      "**A copied list is independent.** Someone checking off an item in Apple Notes won’t update your copy in Memos. Keep a shared shopping list in Notes and move personal reference material, such as recipes, separately.",
      "How sharing works in Apple Notes",
      "https://support.apple.com/en-ge/guide/notes/apda5307056b/4.13/mac/26",
    ],
  ],
  "google-sheets": [
    [
      "Can I take a live price list offline and still get updates?",
      "**A pasted price is a snapshot.** If your quote uses IMPORTRANGE, Google Sheets fetches prices from another spreadsheet. Label the local copy with the date and refresh it from the source before sending a new quote.",
      "How IMPORTRANGE refreshes data",
      "https://support.google.com/docs/answer/3093340?hl=en",
    ],
    [
      "How can I try a different budget without changing the team’s sheet?",
      "**Keep the shared sheet as the original.** Copy just the quantities and rates you want to vary into Univer Sheets, then calculate a separate total. When the team agrees, update the shared sheet so the decision appears in its version history.",
      "Google Sheets sharing and version history",
      "https://support.google.com/docs/answer/9331169?hl=en",
    ],
  ],
  pitch: [
    [
      "Can I retire a Pitch link after moving the deck?",
      "**Check for embedded copies first.** Disabling a Pitch link also stops presentations embedded through that link from loading. Replace the embed on your site and check it as a visitor before retiring the old link.",
      "How Pitch links and embeds work",
      "https://help.pitch.com/en/articles/3748926-share-an-external-link-to-your-presentation",
    ],
    [
      "How do I know whether the client opened the deck I sent?",
      "**A Pitch external link can enable analytics.** We have not verified an equivalent in Open Slide, so treat that as unverified rather than absent. If the customer bookmarked the link, open that exact link after a revision, because a new deck in another app won’t update their bookmark.",
      "Pitch’s sharing and analytics options",
      "https://help.pitch.com/en/articles/3748926-share-an-external-link-to-your-presentation",
    ],
    [
      "Why did the headlines wrap differently after I exported to PowerPoint?",
      "**The font may have changed.** Pitch can’t embed every typeface in a PPTX. Check which font the receiving computer actually uses before shortening the copy, and save a PDF too if you need an exact visual reference.",
      "What Pitch includes in PowerPoint exports",
      "https://help.pitch.com/en/articles/6713988-export-a-presentation-to-power-point",
    ],
  ],
  onenote: [
    [
      "Why can’t I download my whole work notebook?",
      "**OneNote’s web export is for personal OneDrive notebooks.** It excludes notebooks stored in work or school OneDrive accounts and SharePoint. Check the notebook’s location before planning a bulk move.",
      "Microsoft’s notebook export limits",
      "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
    ],
    [
      "My latest notes are missing online. Which copy should I keep?",
      "**Keep the device with the newest page open.** Compare it with OneNote on the web and save a copy of missing text before troubleshooting sync. A sketch in this edition of NoteCraft also needs to be saved elsewhere before you close the tab.",
      "Troubleshoot OneNote sync",
      "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/fix-issues-when-you-can-t-sync-onenote",
    ],
  ],
  amplitude: [
    [
      "Why do the same events produce different signup rates?",
      "**Compare the number of people at each step.** If the first count differs, check how each tool identifies a visitor who signs in. If the counts diverge later, match the step order, filters and time allowed to finish.",
      "PostHog’s funnel settings",
      "https://posthog.com/docs/product-analytics/funnels",
    ],
    [
      "Can I estimate PostHog costs from my monthly active users?",
      "**Count the events those users generate.** A person who visits once and a person who opens twenty reports each count as one user, but their event totals can differ sharply. Estimate session replay separately if you record visits.",
      "PostHog’s usage calculator",
      "https://posthog.com/pricing",
    ],
  ],
  "dbdiagram-io": [
    [
      "Should I save DBML, SQL or an image before switching?",
      "**Keep the DBML and export SQL for your database.** DBML preserves the source your team can revise in dbdiagram.io. Generate the SQL, then compare its foreign keys with the diagram you rebuild; an image helps a design review but can’t recreate the tables.",
      "dbdiagram.io editing and export options",
      "https://docs.dbdiagram.io/basic-editing-experience/",
    ],
    [
      "How do I tell whether a relationship points the right way?",
      "**Find the column that stores the reference.** Several books can belong to one author, so each book stores an author ID: the foreign key belongs on books.author_id and references authors.id. Look for that pairing in the exported SQL.",
      "DBML relationship examples",
      "https://dbml.dbdiagram.io/docs/",
    ],
  ],
  "ableton-live": [
    [
      "How do I move a mix without losing the sound of my plug-ins?",
      "**Render the tracks you need as audio while the instruments and effects still work in Live.** Use the same start point for every track. Export the full mix too, so you can hear if a shared reverb or master effect sounds different after the move.",
      "Ableton’s individual track export options",
      "https://www.ableton.com/en/manual/managing-files-and-sets/",
    ],
    [
      "Should I move my live set if the recorded mix sounds right?",
      "**Rehearse an unplanned transition first.** In Live you can repeat a backing clip while a singer talks to the audience. If the replacement needs a fixed arrangement, use it for the recorded mix and keep Live for the show.",
      "How Session View launches clips",
      "https://www.ableton.com/en/manual/session-view/",
    ],
  ],
  audition: [
    [
      "Can Audacity remove a fan hum without damaging the voice?",
      "**Start with room tone that contains the fan but no speech.** Use it to capture a noise profile, then preview a sentence and listen to the removed sound with Residue. If you hear words in that residue, reduce the effect.",
      "Audacity’s noise reduction controls",
      "https://manual.audacityteam.org/man/noise_reduction.html",
    ],
    [
      "What should I send a producer who wants to adjust the music later?",
      "**Keep voice and music on separate tracks.** Send the saved Audacity project to another Audacity user, or export separate audio files with a common start time for someone mixing elsewhere. A single stereo mix makes the balance much harder to change.",
      "Saving and sharing Audacity projects",
      "https://manual.audacityteam.org/man/audacity_projects.html",
    ],
  ],
  "after-effects": [
    [
      "Can I reuse a chart animation every week without moving every bar?",
      "**Drive the bars and labels from the same data.** In HyperFrames you can calculate their positions in JavaScript. Give the chart one unusually long label and one very large value before you settle on a layout.",
      "How HyperFrames renders HTML compositions",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "When is it worth keeping After Effects for a title?",
      "**Keep it when the title needs to follow unpredictable movement.** Two position keyframes might cover a steady pan. A player changing direction several times is a better case for tracking the footage and applying the motion to a layer.",
      "Adobe’s motion tracking guide",
      "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/track-motion/tracking-stabilizing-motion-cs5.html",
    ],
  ],
  notion: [
    [
      "Will my linked Notion databases still work after a CSV export?",
      "**Relations become text URLs.** A task may still show a link to a project, but editing the project won’t update a rollup in your spreadsheet. Rebuild one relationship and compare its totals before moving the rest.",
      "Notion’s explanation of exported relations",
      "https://www.notion.com/help/relations-and-rollups",
    ],
    [
      "Can I move a whole Notion wiki as Markdown?",
      "**Include subpages when exporting and keep the resulting folders together.** Open an article several levels deep and follow its links. If an image or reference still points back to a private Notion page, your readers may need access there.",
      "Notion’s page and workspace export options",
      "https://www.notion.com/help/export-your-content",
    ],
  ],
  excel: [
    [
      "Why did my monthly report button stop working after I saved a copy?",
      "**An XLSX file can’t store VBA macros.** Return to the original XLSM workbook if the button runs a macro. Changing the copy’s filename back to XLSM won’t restore the missing code.",
      "Excel formats that preserve macros",
      "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
    ],
    [
      "Can Univer Sheets give my manager an Excel file back?",
      "**Not in this edition: it can’t open or save Excel files.** Use it for sorting and filtering a working copy on your Mac, and keep the original workbook for anything you must return as Excel. Check the file extension first: a simple-looking table may still run a macro from .xlsm.",
      "Excel formats that preserve macros",
      "https://support.microsoft.com/en-us/excel/file-formats-that-are-supported-in-excel",
    ],
    [
      "Can I use CSV to move a workbook with multiple tabs?",
      "**CSV saves one sheet at a time.** It’s useful for a list of transactions. Keep the workbook too if your summary sheet calculates totals from other tabs or you need to edit a chart later.",
      "Microsoft’s guide to saving a sheet as CSV",
      "https://support.microsoft.com/en-us/office/save-a-workbook-to-text-format-txt-or-csv-3e9a9d6c-70da-4255-aa28-fcacf1f081e6",
    ],
  ],
  powerpoint: [
    [
      "Why does the deck look right until someone edits a heading?",
      "**The file may contain only the characters already used.** If the new heading needs different letters, PowerPoint may substitute a font. Embed all characters when the font permits it, or choose a typeface everyone has.",
      "PowerPoint’s font embedding options",
      "https://support.microsoft.com/en-us/office/fonts/benefits-of-embedding-custom-fonts",
    ],
    [
      "Can a client safely revise a DeckCraft deck in PowerPoint?",
      "**Test one sample slide first.** Ask the client to update the title of your longest slide on their own computer before rebuilding the rest. If the new line covers a chart, check the fonts on both machines before changing the layout.",
      "PowerPoint’s font embedding options",
      "https://support.microsoft.com/en-us/office/fonts/benefits-of-embedding-custom-fonts",
    ],
    [
      "What should I send when the client only needs to approve the slides?",
      "**A PDF keeps the layout fixed** and gives reviewers stable page numbers for comments. For an interactive slide, include a recording or arrange a live demo so the client can see what happens when someone clicks.",
      "Save a PowerPoint deck as a PDF",
      "https://support.microsoft.com/en-us/office/save-powerpoint-presentations-as-pdf-files-9b5c786b-9c6e-4fe6-81f6-9372f77c47c8",
    ],
  ],
  typora: [
    [
      "Why do images disappear when I move a Markdown file?",
      "**The file may contain only the path to the picture.** Move the image folder with the draft and preserve the relative paths. A path starting at your home folder can work on your computer and fail for every reader.",
      "Typora’s image path settings",
      "https://support.typora.io/Images/",
    ],
    [
      "How do I keep a vertical bar inside a table cell?",
      "**Put a backslash before the bar** so the editor treats it as text: A \\| B inside one cell. In StackEdit, the preview makes it easy to see whether the rest of the row has shifted.",
      "GitHub Flavored Markdown table examples",
      "https://github.github.com/gfm/#tables-extension-",
    ],
  ],
  tableplus: [
    [
      "Can I use my TablePlus connection file in DBeaver?",
      "**Plan to recreate the connection.** We haven’t verified a direct import of the TablePlus file. In DBeaver, choose the database driver, enter host, port and database name, and use a read-only account for the first comparison. Run Test Connection before opening a data editor.",
      "DBeaver’s connection wizard",
      "https://dbeaver.com/docs/dbeaver/Create-Connection/",
    ],
    [
      "How do I run just one query from a longer SQL file?",
      "**Select the statement you want and use Execute SQL Statement.** Execute SQL Script can run several statements in sequence, so start with a read-only query and confirm which database is active before anything that writes.",
      "DBeaver’s statement and script commands",
      "https://dbeaver.com/docs/dbeaver/SQL-Execution/",
    ],
  ],
};
