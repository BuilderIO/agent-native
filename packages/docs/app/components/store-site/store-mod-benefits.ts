// i18n-raw-literal-disable-file: English only, gated by modBenefits.
import type { Mod } from "./store-mods-data";

/** What the mod is good for, in place of the longer steps and exercise. */
type ModBenefits = {
  intro: string;
  points: readonly string[];
  howTo: string;
};

const benefits: Partial<Record<Mod["id"], ModBenefits>> = {
  "figcraft-classic-tools": {
    intro:
      "**Move the toolbar to the top of the window**, with Layers on the left and Design on the right, like Figma’s earlier layout.",
    points: [
      "The tools no longer float over the bottom of your design.",
      "Layers and Assets are tabs at the top of the left panel, so there’s no extra strip of icons beside it.",
      "Share, Present and zoom sit in the same bar as your tools.",
      "The tools and keyboard shortcuts you know work as before.",
    ],
    howTo:
      "In a wide window, choose View → Panels → Classic UI. The same menu turns it off.",
  },
  "photocraft-history-wipe": {
    intro:
      "**See what your edits changed** without flipping back and forth. An earlier version and your current picture share the canvas, with a divider you drag between them.",
    points: [
      "Compare the same spot in both versions. The two sides stay lined up when you zoom in or move around.",
      "Choose any step or snapshot in the History panel to find the edit that went too far.",
      "Switch to another step and the divider stays where you left it.",
      "Your layers, selection and undo history stay as they are while you compare.",
    ],
    howTo:
      "In the History panel, choose a step, click Pin Wipe and drag the divider. Press Escape to close the comparison.",
  },
  "excalidraw-code-window": {
    intro:
      "Put a **readable code sample** next to the part of a diagram it explains.",
    points: [
      "Choose a language to color the syntax.",
      "Change the window’s title or switch between light and dark code themes. Drag the window wider if a long line wraps.",
    ],
    howTo:
      "Choose Code window and paste your code. Double-click the window to edit it again.",
  },
  "excalidraw-slides": {
    intro:
      "Present a whiteboard **one frame at a time**, with the drawing tools out of sight.",
    points: [
      "Start with a selected frame to skip straight to the section you need.",
      "Sort the slides from left to right without moving anything on the board.",
    ],
    howTo:
      "Choose Present frames from the main menu. Use the arrow keys to move between slides and Escape to finish.",
  },
  "excalidraw-dark": {
    intro:
      "Give your board **a black canvas** when Desktop switches to dark mode.",
    points: [
      "Photos keep their original colors.",
      "The color picker shows the hex value you see on the dark canvas, so you can match a color on screen.",
    ],
    howTo:
      "Switch Desktop to dark mode. Open Canvas background to check the displayed color.",
  },
  "excalidraw-export-grid": {
    intro:
      "**Keep the scale visible** when you share a floor plan drawn on graph paper.",
    points: [
      "A desk four squares wide measures 120 cm if your key says each square stands for 30 cm.",
      "Check the grid in the preview before saving a PNG or SVG or copying the PNG.",
    ],
    howTo: "Open Export image and turn on Include grid.",
  },
  "excalidraw-highlight-words": {
    intro:
      "**Highlight “Friday”** in yellow and keep the whole sentence in one text box.",
    points: [
      "The mark follows the words as you edit the sentence.",
      "Resizing the box keeps the highlight on the same words even when the line breaks move.",
    ],
    howTo:
      "Double-click a text box, select the words and pick a color under Highlight.",
  },
  "excalidraw-insert-equation": {
    intro:
      "Put a typeset equation on the board and **keep the LaTeX** you need to change it later.",
    points: [
      "A fraction stays sharp as you zoom in.",
      "Reopen a formula to change a single term without typing the whole expression again.",
    ],
    howTo:
      "Choose More tools → Equation, replace the example with the sample below and press Enter. For your own LaTeX, leave out the dollar signs. To revise it, right-click the result and choose Edit equation.",
  },
  "excalidraw-paste-table": {
    intro:
      "Bring a spreadsheet range onto the board as **a table you can edit**.",
    points: [
      "Rows and columns stay together when you move the table.",
      "Correct a figure in one cell without pasting the range again.",
    ],
    howTo:
      "Copy the cells, paste on the canvas and choose Table. Double-click a cell and press Enter to edit it.",
  },
  "excalidraw-run-diagram": {
    intro:
      "**Follow a pulse through a flowchart** to see where each decision leads.",
    points: [
      "At a fork, the pulse follows both paths.",
      "Each shape passes the pulse on only once, so a loop won’t keep the animation running.",
    ],
    howTo:
      "Select a shape with an outgoing arrow and choose Run diagram from its context menu. Press Escape to stop.",
  },
  "excalidraw-select-branch": {
    intro:
      "**Move one branch of a flowchart** without pulling the rest of the diagram along.",
    points: [
      "Attached arrows lead the selection from one box to the next.",
      "The selection stops before a box shared with another branch.",
    ],
    howTo:
      "Right-click a single rectangle, diamond or ellipse with an outgoing arrow and choose Select branch. Drag the selection into place.",
  },
  "excalidraw-tidy-diagram": {
    intro:
      "**Straighten a tangled flowchart into rows** without reconnecting its arrows by hand.",
    points: [
      "Arrow direction tells the layout which shapes come first.",
      "If a box stays behind, undo the change and snap the arrow end to the box before trying again.",
    ],
    howTo:
      "Select the connected rectangles, diamonds or ellipses, then right-click and choose Tidy diagram.",
  },
  "excalidraw-agent-mentions": {
    intro:
      "**Pin a request** to the exact part of a diagram you want an agent to change.",
    points: [
      "Ask the agent to add a missing step beside the shape it belongs to. Posting the mention sends your request to that assistant.",
      "Comments stay on this device and don’t appear in shared sessions or exported drawings.",
    ],
    howTo:
      "Right-click a shape or blank area, choose Add comment and mention the agent with @.",
  },
  "photocraft-darkroom": {
    intro:
      "**Give a wide photo more room** by floating the editing panels over a dark canvas.",
    points: [
      "Move Layers and Color Adjustments away from the part you’re retouching.",
      "The layout opens automatically the first time. You can dock the panels again without losing your adjustments.",
    ],
    howTo:
      "Choose Window → Workspace → Essentials to return to the docked layout.",
  },
  "photocraft-separate-texture": {
    intro:
      "Retouch broad areas of color **without smoothing away fine detail**.",
    points: [
      "Brighten a shadow on the Tone layer while the Texture layer keeps the dimples in an orange peel.",
      "The command works on the whole visible pixel layer in an 8-bit RGB photo. It leaves the original underneath.",
    ],
    howTo:
      "Choose Image → Separate texture… and raise Radius until fine detail disappears from Tone. If large outlines appear in Texture, lower it before choosing Apply.",
  },
  "photocraft-check-fringes": {
    intro:
      "**Spot pale or dark outlines** around a cutout before you accept the mask.",
    points: [
      "A dark background makes light fringes easier to see. A light one reveals dark edges.",
      "The colored outlines flag places to inspect in the preview. They don’t change the mask.",
    ],
    howTo:
      "In Select and Mask, choose View Mode → Check fringes. Click a flagged area to inspect it.",
  },
  "photocraft-keep-the-warp": {
    intro:
      "Swap the artwork on a curved label **without bending the new design by hand**.",
    points: [
      "The replacement follows the smart object’s existing curve, even if the picture dimensions differ.",
      "Undo the swap to compare the new design with the original.",
    ],
    howTo:
      "Select the warped smart object in the PSD and choose Replace Contents.",
  },
  "photocraft-smooth-brush": {
    intro:
      "**Round off the corners** that can appear when you draw a quick curve with a small brush.",
    points: [
      "Straight segments stay straight, and a sharp corner may come out slightly rounder.",
      "The Pencil is not curved, and very slow strokes can look like the regular brush.",
    ],
    howTo:
      "Use a brush with Spacing on and Build-up off. Pausing or holding the pointer still ends the curve there.",
  },
  "photocraft-agent-mentions": {
    intro:
      "Ask an assistant **about the layer you’re working on** without copying its dimensions into a chat.",
    points: [
      "A tagged comment sends your words and the layer’s name, size, opacity and visibility to the assistant.",
      "The request describes the layer without including its image pixels.",
    ],
    howTo:
      "Type @ in a layer comment to see the connected assistants. Check what you’ve written before posting.",
  },
  "pdfcraft-compare-ocr": {
    intro:
      "**Correct the searchable text** in a scanned PDF while keeping the page image intact.",
    points: [
      "PdfCraft reads the scan again on your computer and flags differences. For example, the scan might say “soon” where the searchable text says “now”.",
      "Zoom in on a mismatch and choose which corrections to apply. You can undo the batch in one step.",
    ],
    howTo:
      "In Scan & OCR, choose Correct recognized text. Turn on Compare embedded text and click Run OCR.",
  },
  "pdfcraft-find-duplicates": {
    intro:
      "PdfCraft compares pages on your computer and **selects later copies for review**, leaving the first one alone.",
    points: [
      "Pages can look alike even when hidden text or fine print differs. Separate scans usually don’t match.",
      "PdfCraft skips pages with links, comments or form fields, as well as pages it can’t display.",
    ],
    howTo:
      "Choose Edit → Pages → Find duplicate pages. Done leaves the copies selected, so before deleting, Command-click any you want to keep (Ctrl-click on Windows).",
  },
  "photocraft-layer-names": {
    intro:
      "**Change Spring to Summer in five layer names at once**, keeping the rest of each name and the words on the canvas intact.",
    points: [
      "Only selected layers and groups change. The search is case-sensitive and replaces every exact match.",
      "Check the match count and an example before you apply the change. One Undo restores all the names.",
    ],
    howTo:
      "Select layers and choose Layer → Find and Replace Layer Names. Enter the text to find and its replacement, or leave the replacement empty to remove it.",
  },
  "openpencil-copy-all-text": {
    intro:
      "Copy a whole card, from the heading to the button label, and **paste it as plain text**.",
    points: [
      "Text is copied from top to bottom, then left to right for layers that start at the same height. Nested text appears once.",
      "Hidden layers and fully transparent text are skipped, but clipped or covered text is included. Check the pasted text before sharing it.",
    ],
    howTo:
      "Right-click a frame or several selected layers and choose Copy/Paste as → Copy all text.",
  },
  "pdfcraft-find-blanks": {
    intro:
      "**Spot blank pages** in a double-sided scan before you share the PDF.",
    points: [
      "PdfCraft checks pages on your computer and selects likely blanks. It deletes nothing until you confirm.",
      "Look for faint initials or pencil marks before deleting. Undo restores the whole group.",
    ],
    howTo:
      "Choose Edit → Pages → Find blank pages. Command-click a thumbnail on Mac or Ctrl-click it on Windows to keep that page.",
  },
  "pdfcraft-agent-mentions": {
    intro:
      "Ask a question beside the clause it concerns and **keep the answer in the comment thread**.",
    points: [
      "Highlight a renewal clause and ask when the notice period starts. Anyone you share the saved PDF with can read the conversation.",
      "Posting or saving a tagged comment sends it to the assistant with a short page excerpt if available. Replies also include the parent comment.",
    ],
    howTo:
      "Type @ in the Comments panel and choose a connected assistant. If the page has no readable text, quote the relevant passage in your comment.",
  },
  "pdfcraft-interleave-scans": {
    intro:
      "Turn separate scans of the fronts and backs into **one PDF in reading order**.",
    points: [
      "If the backs came out last page first, the default setting reverses them for you.",
      "Check the alternating thumbnails before combining. Extra pages from the longer stack go at the end.",
    ],
    howTo:
      "Add both scans in Combine files and choose Order → Interleave scans.",
  },
  "pdfcraft-split-spreads": {
    intro:
      "Turn a scan of an open book into a PDF you can **read one page at a time**.",
    points: [
      "Drag the divider onto the binding and check the same cut on several spreads.",
      "Pick left-to-right or right-to-left reading order. The original PDF stays intact.",
    ],
    howTo:
      "In Organize pages, open More beside Crop pages and choose Split spreads.",
  },
  "actual-budget-check-balances": {
    intro:
      "**Catch an account balance that doesn’t match its transactions** before importing a YNAB budget.",
    points: [
      "The check reads a full plan JSON file up to 50 MB locally. It doesn’t import the plan.",
      "You see accounts with differences first. The totals include opening balances and future transactions and count a split only once.",
    ],
    howTo:
      "Choose Import my budget → nYNAB → Check balances without importing and select the export.",
  },
  "actual-budget-find-repeats": {
    intro:
      "Find **payments and deposits you may have entered twice** without deleting anything.",
    points: [
      "Matches share an account, date, payee and amount.",
      "Two identical payments can both be real. Check your receipts or bank statement before removing either one.",
    ],
    howTo:
      "Clear the search and filters, then choose Find possible duplicates in the account menu.",
  },
  "lightcraft-focus-peaking": {
    intro: "See **where to zoom in** to check the focus of a photo.",
    points: [
      "Amber marks pick out sharp edges in the Loupe preview without changing the photo.",
      "Each photo is judged against its own edges. Even a soft shot can light up, so compare the same detail at 100%.",
    ],
    howTo: "In the Loupe, choose View → Loupe Overlay → Focus Peaking.",
  },
  "lightcraft-blink-compare": {
    intro:
      "**Spot small differences in focus or exposure** by alternating two photos in the same spot.",
    points: [
      "Both photos share the same zoom and position, so you can compare one edge without moving your eyes.",
      "A label tells you whether you’re looking at the Select or the Candidate.",
    ],
    howTo: "In Compare, choose View → Before/After → Blink Compare.",
  },
  "dbeaver-copy-mermaid": {
    intro:
      "Show **how your tables fit together** without drawing every connection by hand.",
    points: [
      "Paste a Mermaid diagram of the tables and their foreign keys into a README. You can edit the text as the schema changes.",
      "DBeaver reads column and constraint metadata from the connection. It doesn’t query the rows or send the schema to an assistant.",
    ],
    howTo:
      "After restarting DBeaver, right-click the tables in the database navigator and choose Copy Mermaid.",
  },
  "dbeaver-assistant": {
    intro: "Ask an assistant to **explain one part of a long SQL query**.",
    points: [
      "The request includes the selected SQL, the dialect and your question. It doesn’t automatically include results or connection details.",
      "Check the selection for private values, including passwords and personal data, before sending it.",
    ],
    howTo:
      "Select SQL in the editor, right-click and choose Ask assistant about selection. Review your question and choose Send.",
  },
  "dbeaver-query-studio": {
    intro:
      "Make **more room for SQL and its results** by hiding extra toolbar controls and icons.",
    points: [
      "Alternating row shading helps you follow one record across a wide grid.",
      "Right-aligned numbers make it easier to compare amounts down a column.",
    ],
    howTo: "Restart DBeaver after changing Query studio to see the new layout.",
  },
  "dbeaver-compare-results": {
    intro:
      "**Find added, removed and changed values** across two open query results without running either query again.",
    points: [
      "Match rows by a column whose values are unique and never empty in either result.",
      "The comparison is read-only. If a grid has loaded only some rows, the comparison covers only those rows.",
    ],
    howTo:
      "Right-click the starting grid and choose Compare results. Pick the other result and the key column.",
  },
  "opendaw-strip-silence": {
    intro:
      "**Cut quiet gaps** out of a recording while keeping each phrase in time with the other tracks.",
    points: [
      "The shaded parts show what will go. Lower Threshold if a quiet syllable would be cut.",
      "Raise Min gap to keep short pauses and use Fade to soften the cuts.",
    ],
    howTo:
      "Right-click an audio region and choose Strip silence. Review the waveform before choosing Apply.",
  },
  "opendaw-select-alternates": {
    intro:
      "**Soften every other hi-hat hit** without picking out the offbeats one by one.",
    points: [
      "Start with one note to count hits of that pitch, or select a passage to limit the pattern.",
      "Drag one selected point down in the Velocity lane to soften the selected hits together.",
    ],
    howTo:
      "Right-click a hi-hat in the Piano Roll and choose Select alternates → Every 2nd.",
  },
  "immich-library-shortcuts": {
    intro:
      "**Jump between Photos, Albums and Favorites** without reaching for the sidebar.",
    points: [
      "You can also jump back to these views from Archive or Explore.",
      "The shortcuts pause while you type, use a dialog or have photos selected.",
    ],
    howTo:
      "Press Alt + Shift with 1 for Photos, 2 for Albums or 3 for Favorites.",
  },
  "immich-selection-focus": {
    intro: "See **which photos you’ve picked** in a crowded grid.",
    points: [
      "Unselected thumbnails fade as soon as you select a photo.",
      "You can still see a dimmed photo clearly by pointing at it or moving keyboard focus to it.",
    ],
    howTo:
      "Select a photo in the grid, then move across the other thumbnails to check your choices.",
  },
  "immich-thumbnail-privacy": {
    intro:
      "**Blur thumbnails** while sharing your screen so you can reveal one photo at a time.",
    points: [
      "You can browse the grid without showing every picture at once.",
      "The blur only covers thumbnails. It doesn’t change or protect the original files.",
    ],
    howTo:
      "Point at a thumbnail or move keyboard focus to it to see the picture.",
  },
  "immich-compare-details": {
    intro:
      "**Compare the same detail in two photos** side by side, even when you zoom in.",
    points: [
      "You can check whether a face is in focus in both shots by moving the two views together.",
      "Double-click either photo to reset the view.",
    ],
    howTo:
      "Select two photos and choose Compare details from the selection menu. Scroll to zoom and drag to pan.",
  },
  "immich-rank-sharpness": {
    intro:
      "**Find a promising shot** in a group of similar photos before you decide which ones to keep.",
    points: [
      "You can put the sharpest-looking previews first, then restore the original order.",
      "The ranking uses thumbnails, so check fine details in the full photos before deleting anything.",
    ],
    howTo:
      "Open Group options and choose Rank sharpness. Choose Restore original order to undo the sort.",
  },
  "calendar-conflict-preview": {
    intro:
      "See **what a proposed meeting would overlap** before you send invitations.",
    points: [
      "You can check which events clash and try up to two alternative times on the calendar.",
      "Previewing a time doesn’t save the event or notify guests. Anyone whose availability is unknown stays marked that way.",
    ],
    howTo:
      "In an unsaved event with a conflict, use Conflict Preview to try another time. Save only when you’re ready.",
  },
  "calendar-focus-blocks": {
    intro:
      "**Find an uninterrupted hour or two** in a busy calendar without checking each gap yourself.",
    points: [
      "You can look for 60, 90 or 120 minutes in the dates you’re viewing.",
      "Review the suggested block as a draft before you put it on your calendar.",
    ],
    howTo:
      "Choose Suggest focus blocks, set the block length and select Suggest open times.",
  },
  "calendar-meeting-briefs": {
    intro:
      "Prepare for a meeting with **a private brief** you can read right in the event.",
    points: [
      "You can choose which bot prepares the brief and refresh it when plans change.",
      "The brief stays private and isn’t sent to attendees.",
    ],
    howTo:
      "Open Prep brief in the event, choose a bot and select Generate prep brief.",
  },
  "chrome-devtools-quick-ports": {
    intro:
      "Fill in **your local server address in one click** instead of remembering its port.",
    points: [
      "Choose a preset for Vite, Next.js, Astro or Storybook.",
      "You can edit the address before connecting. The presets don’t scan for running servers.",
    ],
    howTo:
      "Choose a preset under Local page URL, check the port and select Open DevTools.",
  },
  "storybook-story-jump": {
    intro:
      "Open **another example of a component** from the top bar of your local Storybook.",
    points: [
      "Each entry pairs the title with the story name so you can tell examples apart.",
      "The menu shows which story is open and appears only when Storybook supplies a list.",
    ],
    howTo:
      "Connect to your local Storybook and choose an example from Jump to story.",
  },
  "codeedit-review-changes": {
    intro:
      "Step through a Git project and **skip changes you’ve already reviewed**.",
    points: [
      "Your marks stay with the project in your Store profile. Editing a marked section clears its mark.",
      "You’ll need the Git command line tools on your Mac.",
    ],
    howTo:
      "With the Store copy of CodeEdit active, open Review changes in the menu bar and choose a Git project. Mark each change as you go and choose Next Unreviewed to continue.",
  },
  "chrome-devtools-responsive-bar": {
    intro:
      "**Catch pages that need sideways scrolling** before you share a local build.",
    points: [
      "You can switch between 390 pixels, 768 pixels and the full window without resizing it.",
      "Check all three widths together, then open the narrow view to see what sticks out.",
    ],
    howTo:
      "Open your local page in Chrome DevTools and choose Check fit in the toolbar.",
  },
  "storybook-viewport-bar": {
    intro:
      "**Find a component that spills past the edge** of a narrow screen before it reaches your app.",
    points: [
      "You can preview one story at 390 pixels, 768 pixels and full width without resizing the window.",
      "Check all three sizes for sideways scrolling, then switch to the size that needs work.",
    ],
    howTo:
      "Open a story in your local Storybook and choose Check fit in the toolbar.",
  },
  "clips-copy-chapters": {
    intro:
      "Copy a chapter list with **timestamps that match the edited video**.",
    points: [
      "You can paste the list straight into a video description without calculating new times after cuts.",
      "The list skips hidden chapters and adds an introduction at zero if the first chapter starts later.",
    ],
    howTo: "Choose Copy chapters, review the timestamps and copy the list.",
  },
  "clips-loop-selection": {
    intro:
      "**Replay a tricky line of speech** without dragging the playhead back each time.",
    points: [
      "You can mark the passage by selecting its words in the transcript.",
      "Playback returns to the first selected word each time the passage ends.",
    ],
    howTo: "Select the words and choose Loop selection. Press Escape to stop.",
  },
  "stackedit-paste-table": {
    intro:
      "**Paste spreadsheet cells** into a Markdown document without typing the table separators.",
    points: [
      "The first row becomes the header and line breaks stay inside their cells.",
      "Ordinary text stays as it is. For a table, copy a rectangle with at least two rows and two columns.",
    ],
    howTo:
      "Copy the range from a spreadsheet and paste it into the StackEdit editor.",
  },
  "stackedit-check-anchors": {
    intro: "**Find links that stopped working** after you renamed a heading.",
    points: [
      "You can jump from a broken link in the list to the spot that needs editing.",
      "The check only covers links to sections in the current preview.",
    ],
    howTo:
      "Right-click a section link in the preview and choose Check anchors.",
  },
  "open-webui-compare-answers": {
    intro:
      "See exactly **what changed between two answers** to the same prompt.",
    points: [
      "Compare words to spot a small wording change or switch to lines to review a longer rewrite.",
      "You can pick which other reply to compare without copying either answer out of the chat.",
    ],
    howTo:
      "Save the chat, choose Compare answers beside a reply and pick another reply under Compare with.",
  },
  "open-webui-collect-code": {
    intro:
      "**Save all the code blocks** in one reply as a single Markdown file.",
    points: [
      "The blocks stay in the order you read them, so setup commands and examples stay together.",
      "Numbered headings help you find each block, with file extensions based on the language labels.",
    ],
    howTo: "Choose Collect code on a reply that contains code blocks.",
  },
  "gridcraft-compare-sheets": {
    intro:
      "Spot **what changed between two versions** of a worksheet without scanning them row by row.",
    points: [
      "You can see how many cells differ before you confirm the comparison.",
      "The grid highlights added, removed and changed values without changing the data. Hover over a difference to inspect it.",
    ],
    howTo:
      "Choose Review → Compare Sheets and pick the sheet to compare with the active one.",
  },
  "gridcraft-unpivot-columns": {
    intro:
      "**Turn a wide table into a list you can filter.** For example, turn January and February sales columns into rows with a month and an amount.",
    points: [
      "You can keep a product name beside every amount and name the two new columns Month and Sales.",
      "The list opens on a new sheet. One undo removes it and leaves the original intact.",
    ],
    howTo:
      "Select the columns and choose Data → Unpivot Columns. Check which columns to keep as identifiers before you continue.",
  },
  "jspaint-mirror-brush": {
    intro: "Draw **both wings of a butterfly** with one brush stroke.",
    points: [
      "You can mirror left to right, top to bottom or both at once for a four-way pattern.",
      "A dashed guide shows where the strokes will meet. One undo removes all the copies of a stroke.",
    ],
    howTo:
      "Select Brush and turn on Mirror Horizontal, Mirror Vertical or both in the brush options.",
  },
  "jspaint-tile-preview": {
    intro:
      "See **where the edges of a repeating pattern fail to line up** while you paint.",
    points: [
      "Paint on the center tile and watch all eight neighbors update.",
      "The preview leaves the canvas size alone, so saving gives you the original tile with your edits.",
    ],
    howTo:
      "Choose View → Tile Preview. Press Escape to return to the usual canvas.",
  },
  "designcraft-size-cover": {
    intro:
      "Work out **how wide to make a book cover** so the front, spine and back fit together.",
    points: [
      "You can copy the full dimensions and fold positions for your printer without changing the book interior.",
      "The estimate assumes a perfect-bound book with one trim size. Confirm the binding allowances with your printer.",
    ],
    howTo:
      "Open the interior document and choose Layout → Size cover. Enter the thickness of one sheet and the bleed.",
  },
  "designcraft-weigh-copies": {
    intro:
      "Estimate **how much paper you’ll carry** for one booklet or a whole print run.",
    points: [
      "You can compare one-sided and two-sided printing using the actual page sizes. An odd final page still uses a sheet.",
      "The estimate leaves out ink, binding and packaging.",
    ],
    howTo:
      "Choose Layout → Weigh copies and enter the paper weight in grams per square meter, the number of copies and the sides to print.",
  },
  "soundcraft-select-alternates": {
    intro:
      "Give a steady MIDI beat **a softer offbeat** without selecting each note by hand.",
    points: [
      "SoundCraft counts each pitch separately, so a kick between two hi-hat hits won’t throw off the pattern.",
      "Press Escape before editing to get your previous selection back, or undo a velocity change afterward.",
    ],
    howTo:
      "In the MIDI editor, choose Event → Select alternates. Choose Vel −10 to soften the selected hits.",
  },
  "soundcraft-strum-chords": {
    intro:
      "**Make a MIDI chord sound more like a strum** by spreading its notes a little apart.",
    points: [
      "Choose whether the low or high note starts first and set the gap in ticks.",
      "Select notes to limit the edit. With no selection, the edit applies to all chords in the clip.",
    ],
    howTo:
      "Choose Event → Strum chords in the MIDI editor. Choose Apply strum to commit the change or press Escape to cancel.",
  },
  "notecraft-show-backlinks": {
    intro: "**See where you’ve mentioned a page** elsewhere in your notebooks.",
    points: [
      "Read the referring paragraph to see why you linked to the page, then jump back to that paragraph.",
      "The list covers local links across open notebooks and leaves out web links.",
    ],
    howTo:
      "Right-click a page in the notebook tree or a paragraph on the canvas and choose Show backlinks.",
  },
  "notecraft-find-broken-links": {
    intro:
      "**Find links to missing notebook pages** before you share your notes.",
    points: [
      "You can check one page or section, a notebook or all open notebooks and jump to a link that needs repair.",
      "The scan doesn’t create pages or check external websites.",
    ],
    howTo:
      "Open notebook search, choose the area to check and select Find broken links.",
  },
  "opendesign-comments": {
    intro:
      "**Get feedback on a design comment** without losing the thread it came from.",
    points: [
      "You can review the exact text before sending it to a connected assistant or cancel to keep it local.",
      "The assistant’s reply comes back to the comment you asked about.",
    ],
    howTo:
      "On your comment, choose Ask @Claude. Review the text before choosing Send to @Claude.",
  },
  "opendesign-check-tap-targets": {
    intro:
      "Find **buttons and links that may be hard to tap** in a narrow layout.",
    points: [
      "You can step through the highlighted controls at the current preview width, then resize to check another layout.",
      "The 24 and 44 pixel guides check size only. You’ll still need to judge spacing and other ways to reach the same action.",
    ],
    howTo:
      "Open an HTML preview and choose Check tap targets. Press Escape to clear the highlights.",
  },
  "musescore-find-parallels": {
    intro:
      "**Find possible parallel fifths and octaves** without coloring the notes in your score.",
    points: [
      "Step through the flagged pairs in the score and decide which passages need another look.",
      "The check compares notes that start together in two single-note parts. Without a selection it uses the first two staves.",
    ],
    howTo:
      "In the Store’s MuseScore Studio profile, select two parts and choose Plugins → Find parallels. Use Previous and Next to move between matches.",
  },
  "musescore-check-page-turns": {
    intro:
      "Find **page turns that leave a player too little time** to turn the sheet.",
    points: [
      "You can choose how many beats of rest you need and jump to the awkward turns in the part.",
      "The check adds the rests on both sides of a break. A note tied across the break leaves no free beats.",
    ],
    howTo:
      "In the Store’s MuseScore Studio profile, open the part and choose Plugins → Check page turns. Set Minimum rest for the player.",
  },
  "figcraft-compare-gaps": {
    intro:
      "**See exactly where a row or column of cards stops being even**. The gap between each pair of neighboring layers is marked in pixels right on the canvas.",
    points: [
      "When most gaps match, the exceptions turn red.",
      "Select a whole frame to check the spacing without picking each layer.",
      "If no size accounts for more than half the gaps, all measurements stay neutral.",
    ],
    howTo:
      "Select sibling layers, or the frame around them, and choose View → Compare gaps (Alt+Shift+R). Press Escape to hide the measurements.",
  },
  "figcraft-export-presets": {
    intro:
      "**Export the same layer or frame at 1x, 2x and 3x together**, instead of adding and naming each size by hand.",
    points: [
      "You don’t have to type the @2x and @3x suffixes yourself.",
      "SVG and WebP can sit in the same set, and a check mark shows which presets are active.",
      "Choose a checked preset again, or Undo once, to take the whole set back out.",
    ],
    howTo:
      "Select a layer or frame, click + beside Export, then open Presets and choose PNG 1x, 2x, 3x. Click Export to save them.",
  },
  "figcraft-merge-shades": {
    intro:
      "**Merge similar colors in a selection** and keep the differences you meant to make.",
    points: [
      "Each group starts with its most-used shade selected, and you can pick a different swatch where your design system specifies one.",
      "Leave a group unchecked to keep its colors as they are.",
      "Opacity and blend modes are preserved, and hidden or locked layers, linked styles, color variables and gradients are skipped.",
    ],
    howTo:
      "Select a frame and choose Edit → Merge shades. Check that cards will still stand out from the background before you apply the change, or press Escape to cancel.",
  },
  "figcraft-simulate-colorblindness": {
    intro:
      "Preview a page the way readers with color vision differences may see it, and **catch anything that makes sense only by color**.",
    points: [
      "The four simulations are Protanopia, Deuteranopia, Tritanopia and Achromatopsia.",
      "If two chart lines blend together, give them different patterns or label each line directly.",
      "The simulations approximate full severity, and switching modes never adds an undo step.",
    ],
    howTo:
      "Open View → Color vision and choose a simulation. Choose Normal to return to the original palette.",
  },
  "figcraft-explode-layers": {
    intro:
      "Pull a frame’s layers apart in space **so you can select the one hidden behind the others**, without changing the document.",
    points: [
      "The picked layer and its children stay on top for a moment, and your layer order stays the same.",
      "Press Escape or choose Close to keep your selection. Inspecting layers adds nothing to Undo.",
      "With no selection, it uses the frame at the center of the canvas or the nearest frame.",
    ],
    howTo:
      "Select something in a frame and press Shift+3 (or Shift+U on keyboard layouts where Shift+3 has another job), or choose View → Explode layers.",
  },
  "figcraft-stress-test-text": {
    intro:
      "**See whether a button or label still fits** when translation makes it roughly a third longer, before you design the space too tight.",
    points: [
      "A temporary copy beside your frame has accented and repeated letters, so labels come out about 35% longer.",
      "Clipped letters, second lines and spacing changes are easy to spot side by side.",
      "The copy never reaches saved files, exports or undo history, and editing also clears it.",
    ],
    howTo:
      "Select a frame with text and choose Text → Stress test text (Alt+Shift+T). Press Escape to remove the copy.",
  },
  "figcraft-swatch-pinning": {
    intro: "**Pin your brand colors** so you can use them across files.",
    points: [
      "Pinned swatches lead the grid with an outline, ahead of the current, page and recent colors.",
      "Your pins survive a reload.",
      "You can pin up to 24 colors. Duplicates count once, and a 25th color displaces the last pin.",
    ],
    howTo:
      "Right-click a swatch in the Fill color picker and choose Pin swatch. Right-click a pinned swatch to unpin it.",
  },
  "univer-compare-sheets": {
    intro:
      "**See every value that changed between two versions of a sheet**, with added and removed rows kept apart from plain price changes.",
    points: [
      "Rows are paired by an identifier you choose, such as a product code, and repeated identifiers pair up in order.",
      "The comparison uses calculated values and ignores formatting, and no new sheet is added when the values match.",
      "Both source sheets stay intact, and one Undo removes the comparison sheet.",
    ],
    howTo:
      "Right-click the original sheet tab and choose Compare sheets, then pick the revised sheet and the column that identifies each row.",
  },
  "univer-formula-auditor": {
    intro:
      "**Trace a wrong total back to the first input that went wrong**, instead of guessing which cell in the chain to change.",
    points: [
      "The sidebar shows the formula, its result and intermediate calculations, and Precedents and Dependents highlight the cells feeding or using the formula.",
      "Choose any address to follow the calculation across sheets, and edit a value to watch the result update.",
      "On a very large formula, highlights stop at 64 references per group and 24 intermediate steps, and some expressions have no separate step. Auditing leaves your values and formatting untouched.",
    ],
    howTo:
      "Select a cell and choose Formulas → Audit formulas, or right-click the cell and choose Audit formulas. Press Esc to clear the highlights.",
  },
  "univer-match-names": {
    intro:
      "**Pair the same company across two lists even when the names are spelled differently**, and keep the uncertain pairs aside for a human look.",
    points: [
      "Suffixes such as Inc. and LLC, punctuation, case and ampersands are normalized before names are scored against each other.",
      "Clear matches, confidence percentages and borderline pairs marked Needs review, with their top candidates, land on a new Matched Names sheet.",
      "Neither source list is overwritten, and a single Undo removes the generated sheet.",
    ],
    howTo:
      "Select the first list, right-click and choose Match names, then pick the second list. Review the pairs marked Needs review before relying on them.",
  },
  "univer-split-rows": {
    intro:
      "**Turn a cell holding a whole list of names into one row per person**, with the rest of the row repeated beside each name.",
    points: [
      "Commas, semicolons and line breaks separate items, and double quotes keep a name like “Lee, Kim” together.",
      "Rows without lists are kept once, and calculated values are copied beside each item.",
      "The original sheet stays intact, and Undo once removes the new sheet.",
    ],
    howTo:
      "Select the column with the lists, right-click and choose Split rows. If several selected columns hold lists, pick the column to split.",
  },
  "univer-unpivot-columns": {
    intro:
      "**Turn twelve monthly columns into one clean row per month**, with each customer’s details still attached to every row.",
    points: [
      "Columns left of the ones you unpivot stay attached as identifiers by default, and any column can be toggled before you create the sheet.",
      "A live preview shows the shape of the result before anything is written.",
      "The new sheet has a frozen header row and keeps your number formats, the source sheet stays untouched, and one Undo removes the result.",
    ],
    howTo:
      "Select the table and choose Unpivot columns from the context menu. Check the live preview and click Create sheet.",
  },
  "zed-test-screenshot": {
    intro:
      "**See what a failed screenshot test actually caught, right under the failing line**, instead of opening the expected and actual pictures side by side yourself.",
    points: [
      "Drag across the picture to compare expected and actual, or show only the changed pixels so a missing button stands out.",
      "Fix the page and run the test again, and the picture goes away when it passes.",
      "You need a Playwright project with saved reference screenshots, on an Apple silicon Mac. No picture appears if the test also fails in another project or a different file.",
    ],
    howTo:
      "In a project with Playwright and saved reference screenshots, click the triangle next to a test. If the page has changed, the picture appears under the failing line.",
  },
  "zed-compare-syntax": {
    intro:
      "**Read a code diff with the formatting noise taken out**, so the one changed calculation is what you actually look at.",
    points: [
      "You can ignore indentation, line wraps, quote style, optional semicolons, trailing commas and comment reflows.",
      "It works with Difftastic if you have it installed, and with a built-in comparison for common code files and plain text if you do not.",
      "Turning the mod off in the Store removes its task, shortcut and helper while keeping your own Zed settings untouched.",
    ],
    howTo:
      "Open a file with local edits and run Compare syntax from Zed’s task runner, or press Option+Shift+Command+D. Changes are reviewed against Git HEAD.",
  },
  "zed-open-workspace": {
    intro:
      "Open a VS Code workspace file once and **get every local project folder together in one Zed window**.",
    points: [
      "You can use relative paths, ~/ paths and file:// links, and each folder opens only once.",
      "Remote folders, missing paths and VS Code-only settings are skipped, so a mixed workspace still opens its local folders.",
      "Turning the mod off in the Store removes its task, shortcut and helper while keeping your own Zed settings untouched.",
    ],
    howTo:
      "Run Open workspace from Zed’s task runner, or press Option+Shift+Command+O, then choose a .code-workspace file.",
  },
  "code-server-modern-workbench": {
    intro:
      "**Ask an agent about the code you are looking at without leaving it**, and work in a window with the toolbar above the sidebar.",
    points: [
      "The question box opens right over your selection with a label naming the file and lines, so the agent knows exactly what you mean.",
      "Press Return to send the question to the Agents panel, and Esc closes the box without sending anything.",
    ],
    howTo:
      "Select code and press Cmd+K (Ctrl+K on Windows and Linux). Type your question, check the file and line label, then press Return.",
  },
  "code-server-vertical-tabs": {
    intro:
      "**Find the file you already have open from a vertical list in the sidebar**, grouped by editor pane, instead of hunting through the editor tabs.",
    points: [
      "Type part of a filename in the filter and only matching open files stay in the list.",
      "Select an entry to jump straight to that file, with its editor group kept visible.",
    ],
    howTo:
      "Open the Tabs view in the sidebar, or toggle it with Option+Shift+V. Type in Filter open tabs to narrow the list, then select a file.",
  },
  "zen-snooze-tabs": {
    intro:
      "Send a research tab away until tomorrow morning and **have it back in its workspace when you are ready for it**.",
    points: [
      "Choose Tomorrow 9 AM, Next week, or a custom date and time, and the tab leaves your workspace until it is due.",
      "If you need the page sooner, find it in the snoozed list and choose Wake now.",
      "An overdue tab reopens when Zen next starts, restoring its workspace session when it can. Save form entries before snoozing, and remember only an active, unpinned web page can be snoozed, to a time in the future.",
    ],
    howTo:
      "Open Snooze tabs on the page you want to revisit and pick when it should come back.",
  },
  "appflowy-export-markdown": {
    intro:
      "Take a page, a space or the whole workspace out of AppFlowy as **ordinary Markdown files you can keep, search and edit anywhere**.",
    points: [
      "Each export makes its own folder with one Markdown file per document and subfolders for nested pages.",
      "Your headings, lists, checkboxes, simple tables and code stay editable as text.",
      "Databases, chats and attachments stay in AppFlowy, and your pages are not moved or deleted.",
    ],
    howTo:
      "Open the menu beside a page or space and choose Export Markdown, then pick a destination. For the whole workspace, use Settings → Manage data.",
  },
  "mailcraft-split-inbox": {
    intro:
      "In MailCraft’s sample inbox, **you can read personal messages separately from newsletters**. You can import saved .eml and .mbox files, but you can’t connect a live inbox here.",
    points: [
      "Use Direct for personal conversations and Lists for newsletters, mailing lists, billing notices and automated updates.",
      "You can see a live conversation count on each tab and keep the date headings in both views.",
      "Press Esc to see all the sample messages together again without moving them.",
    ],
    howTo:
      "In the sample inbox, open the By Date menu and choose Split inbox. Switch between Direct and Lists above the messages.",
  },
  "figcraft-original-tabs": {
    intro:
      "**Switch between designs in separate tabs** while you compare them.",
    points: [
      "Each tab shows the file name. You can keep a reference file open while you work on another design.",
    ],
    howTo:
      "Click a tab to switch files or use the + button to start a new design.",
  },
  "figcraft-agent-mentions": {
    intro:
      "Tag Claude or Codex in a design comment and **get an answer without leaving the page**.",
    points: [
      "The agent gets your request when you post the comment.",
      "The answer appears in the same comment thread.",
    ],
    howTo:
      "Write @ followed by the agent’s name in a design comment, then post it.",
  },
  "figcraft-check-tap-zones": {
    intro:
      "**Audit a prototype’s tap targets before anyone tests it**, and jump straight to the ones that are too small or colliding.",
    points: [
      "Set the minimum target size to 44 px or 48 px; only undersized hotspots and overlaps where the minimum hit areas collide are highlighted.",
      "Click a flagged hotspot or pair, or step with Previous and Next, to jump to it on the canvas.",
      "Clearing the check leaves your document and undo history untouched.",
    ],
    howTo:
      "In Dev Mode under Inspect → Measurements, choose Check tap zones. Press Escape to clear the outlines.",
  },
  "univer-agent-mentions": {
    intro:
      "**Ask about a cell right in its comment thread**, with @Claude or @ChatGPT, and read the answer where the question already is.",
    points: [
      "Type @ to pick a connected agent by mouse or arrow keys, or type the full name; Escape dismisses the suggestions.",
      "Each tagged agent receives the comment, sheet name, cell address, displayed value and formula, and can suggest a fix without changing cells.",
      "Only posting a new comment or reply sends a request, and removing the mod leaves existing comments and answers in the workbook.",
    ],
    howTo:
      "Add a comment to a cell or reply in a thread and tag the agent, for example @Claude Why is Q4 revenue up by $83k?",
  },
  "univer-highlight-duplicates": {
    intro:
      "**Spot every repeated value or row in a selection**, then copy clean data to a new sheet without picking duplicates out by hand.",
    points: [
      "Values mode finds repeats anywhere in the selection; Rows mode compares the selected columns together. Every occurrence is highlighted, including the first.",
      "You match repeats regardless of case and extra spaces; empty cells and rows don’t count, and numbers stay distinct from text.",
      "Copy unique rows keeps the first of each distinct row, Trim extra spaces keeps every nonempty row, and the original sheet stays unchanged.",
    ],
    howTo:
      "Select cells and choose Highlight duplicates from the Data tab or the right-click menu. Press Esc or close the sidebar to clear the highlights.",
  },
  "univer-quick-pivot": {
    intro:
      "**Total a table by two groupings, such as sales by region and month**, onto a new sheet in a couple of choices.",
    points: [
      "Pick Rows, Columns, Values and Summarize by in the sidebar; choosing a field already in use swaps the two fields.",
      "Sum and Average skip nonnumeric entries, Count includes nonblank values, and rows missing a grouping label are skipped.",
      "The result is a snapshot: after editing the workbook, select the source again for a fresh summary. Undo once removes it.",
    ],
    howTo:
      "Select a table including its header row, right-click and choose Quick pivot, then select Update pivot.",
  },
  "univer-keep-latest": {
    intro:
      "**Keep only the newest record for each ID**, with older rows saved aside and anything doubtful sent to review instead of being guessed.",
    points: [
      "Preview shows which records will be kept before you create anything; IDs match exactly, including case and value type.",
      "You can spot records tied on date, with invalid dates or no ID, in Review dates instead of guessing which is newest.",
      "Create sheets copies values and formatting to Latest records and Excluded rows, the source stays intact, and one Undo removes all three result sheets.",
    ],
    howTo:
      "Select a table including its headers, right-click and choose Keep latest, pick the ID and date columns, then click Create sheets.",
  },
  "zed-agent-tasks": {
    intro:
      "**Keep the exact code you want to ask about ready to hand to an assistant**.",
    points: [
      "The saved copy carries where it came from, so a question later still points at the right lines.",
    ],
    howTo:
      "Select code in the editor and save it with Ask from Zed; the copy includes the file name and line number.",
  },
  "zed-cursor-mode": {
    intro:
      "**Make Zed look and feel like Cursor**: matte Cursor Dark Midnight and Cursor Light themes, with the keybindings your hands already know.",
    points: [
      "Themes follow your system: Cursor Dark Midnight in dark mode and Cursor Light in light mode.",
      "The VS Code base keymap comes with Cursor shortcuts such as Cmd+P, Cmd+B, Cmd+J, Cmd+L and Cmd+K, without clashing with your own.",
      "Turning the mod off restores your previous theme and keymap settings and leaves your other Zed mods and edits untouched.",
    ],
    howTo:
      "Turn on Cursor mode in the Store. Your previous theme, base keymap and personal edits are preserved underneath it.",
  },
  "code-server-ask-selection": {
    intro:
      "**Copy the code you selected, with its file name, in one step**, ready to paste into a chat.",
    points: [
      "Works from the editor context menu or the Command Palette, and only runs when you have a selection.",
      "If copying fails, a message tells you to check clipboard access and try again.",
    ],
    howTo:
      "Select code, then run Ask about selected code from the context menu or Command Palette. Paste the result into chat.",
  },
  "code-server-route-comments": {
    intro:
      "**Let an agent act on a review note you already wrote in the code**, and inspect its targeted edit before it touches your file.",
    points: [
      "A // @Claude or // @ChatGPT note becomes a proposed edit scoped with document symbols, shown in a diff preview.",
      "Apply reviewed edit accepts it and Discard reviewed edit throws it away, both from the editor title bar while reviewing.",
    ],
    howTo:
      "Write a // @Claude or // @ChatGPT note with your request, run it, then choose Apply reviewed edit or Discard reviewed edit.",
  },
  "zen-agent-split-view": {
    intro:
      "**Keep Zen beside your full Agent-Native chat in one window**, so a page and the conversation about it stay on screen together.",
    points: [
      "You can open it with one click instead of switching windows back and forth.",
      "You need macOS window control for it.",
    ],
    howTo: "Choose Agent Split View; Agent-Native opens beside this page.",
  },
  "zen-ask-my-tabs": {
    intro:
      "Ask your assistant about the pages you choose, and **see exactly what will be shared before anything is sent**.",
    points: [
      "Pick the tabs that matter instead of sharing your whole browsing session.",
      "Edit what goes to the assistant before you send it.",
    ],
    howTo:
      "Choose Ask across tabs, pick the pages to ask about, review exactly what will be shared, then send.",
  },
  "zen-link-scrolling": {
    intro:
      "**Scroll two versions of a document together in split view**, so the matching places stay lined up as you read.",
    points: [
      "Both sides move together instead of you scrolling each one back to the same spot.",
      "Scrolling is proportional, so halfway down a long page moves the other side halfway down its page too.",
    ],
    howTo:
      "Open the two versions in split view with Link scrolling on, then scroll either side.",
  },
  "zen-smart-history": {
    intro: "**Find a past visit again without opening the full history list**.",
    points: [
      "Type a site such as site:example.com, set the From and To dates, and search from the keyboard to cut a long history down to the visit you remember.",
      "Arrow keys move between matches, and choosing a result opens that page.",
    ],
    howTo:
      "Choose Find a past visit, choose Allow access if asked, then run the search.",
  },
  "zen-tab-cleanup": {
    intro:
      "Close duplicate and idle tabs in one pass, and **bring them back later when you actually need them**.",
    points: [
      "Duplicates and tabs you have left idle stop crowding the tab bar in a single cleanup.",
      "Restoring reopens the saved addresses in new tabs rather than bringing the tabs back as they were, so save unfinished forms before Archive & Close.",
      "Tabs you are using, pinned, playing sound, or flagged for possible unsaved changes are left alone.",
    ],
    howTo:
      "Open Archive idle tabs and choose Archive & Close to close duplicates and idle tabs in one pass.",
  },
  "zen-website-redesign": {
    intro:
      "**Give one site its own reading style**, with a type size and contrast that stay saved for that site.",
    points: [
      "The setting is per site, so one hard-to-read page gets bigger, higher-contrast text without changing every other site.",
    ],
    howTo:
      "Choose Site reading styles and save a type size and contrast setting for that site.",
  },
  "appflowy-assistant": {
    intro:
      "**Ask an assistant about text you selected on a page**, without copying it somewhere else first.",
    points: [
      "The question goes with the selection you picked, so the answer is about that passage rather than the whole page.",
    ],
    howTo: "Select text on a page and ask the assistant about it.",
  },
  "appflowy-agent-mentions": {
    intro:
      "Tag @Claude or @ChatGPT at the end of a paragraph or on a selected passage, and **get the reply right beside your note**.",
    points: [
      "Only the chosen text and your question go to the local assistant thread, and you check the recipient and text before choosing Ask.",
      "Choose Copy reply or Insert below; Undo removes an inserted paragraph, and closing the dialog leaves your note untouched.",
      "ChatGPT uses Codex when no assistant named ChatGPT is connected.",
    ],
    howTo:
      "Type @ to pick a connected assistant, add your question, and press Command+Return. On a selection, highlight the passage first, then check the recipient and text and choose Ask.",
  },
  "mailcraft-check-audience": {
    intro:
      "**Catch a Reply All that quietly picked up a new, external or lookalike recipient** before you send it.",
    points: [
      "Recipients added since the previous reply are highlighted alongside external domains and lookalike addresses.",
      "Remove an unexpected recipient in one click from the inline strip, with Undo remove to bring it back.",
      "Close the strip or press Esc to dismiss the check and return to the normal compose bar.",
    ],
    howTo:
      "In a Reply All draft, click Check audience in the compose bar before sending.",
  },
  "mail-priority-inbox": {
    intro:
      "**See the conversations that need your attention first, grouped High, Medium and Low**, instead of one undifferentiated list.",
    points: [
      "Priority sort works in the inbox view; connect an AI provider to use it.",
      "We haven’t tested how well it sorts real mail, so treat the groups as a starting order, not a verdict.",
    ],
    howTo: "Turn on Priority Inbox, then work the High group first.",
  },
  "mail-split-pane": {
    intro:
      "**Keep your inbox list on the left and read the selected conversation on the right**, without opening each message in turn.",
    points: [
      "Drag the divider between the list and the message to resize them, or double-click it to reset.",
      "Needs a window at least 1024 px wide.",
    ],
    howTo:
      "Turn on Reading pane, then click a message or press J to step through conversations.",
  },
  "mail-compose-dock": {
    intro:
      "Write a draft while **keeping your inbox in view**, instead of a compose window covering the mail you are answering.",
    points: [
      "Minimize the draft to a bottom bar or expand it when you want more room.",
      "Open drafts appear as tabs in the composer’s title bar.",
    ],
    howTo:
      "Start a new message or reply with Docked Compose on to write from the bottom corner.",
  },
  "mail-unanswered-questions": {
    intro:
      "**Spot the question in someone’s message that your draft hasn’t answered**, before you send the reply.",
    points: [
      "We haven’t tested it on real mail, so compare an important reply with the original before sending.",
    ],
    howTo:
      "Write your reply with Unanswered questions on; anything it flags is something to answer or drop deliberately.",
  },
  "opencode-review": {
    intro:
      "**Work through an agent’s changes file by file**, marking each one reviewed so you always know what is left.",
    points: [
      "Marking a file reviewed jumps you to the next unreviewed file, with progress shown after your first mark.",
      "Marks are kept for the session across restarts, and a file’s mark clears when the agent changes it again.",
      "The diff, comments and file tree stay as they are.",
    ],
    howTo:
      "In the review panel, mark each changed file reviewed as you finish it.",
  },
  "opencode-diff-bookmarks": {
    intro:
      "**Pin the files and diff hunks you keep coming back to**, and see reviewed progress per workspace at a glance.",
    points: [
      "Press B for the bookmark toggle, or M to toggle the reviewed-progress count such as 3/7 reviewed.",
      "You see the jump rail only while bookmarks exist; it disappears when the list is empty.",
      "Bookmarks and reviewed marks persist locally per workspace and clear automatically when a file’s diff changes.",
    ],
    howTo:
      "Pin a file or hunk with Bookmark (B) in the review toolbar, then jump back to it from the rail.",
  },
  "helio-arpeggio-patterns": {
    intro:
      "Play a selected chord as a pattern **instead of writing the notes out one by one**.",
    points: [
      "You can pick Up, Down, Up and down, Alberti or Sparkle, all built from the chord’s lowest three tones.",
      "If you already have custom arpeggiators in Helio, turn this mod off to keep using them.",
    ],
    howTo:
      "Select three or more notes in the piano roll, open Arpeggiate and pick a pattern (or press A to preview). Undo restores the original notes.",
  },
  "helio-custom-scale": {
    intro:
      "**Add a scale of your own to Helio’s scale picker**, starting from an editable blues scale.",
    points: [
      "You can tune the starting blues scale into the scale you actually need.",
      "If you already have custom scales in Helio, turn this mod off to keep using them.",
    ],
    howTo:
      "Turn on Custom scale to add an editable blues scale to the scale picker, then adjust it.",
  },
  "syncthing-sync-help": {
    intro:
      "**Copy a sync report to share when something is wrong**, after checking exactly what it contains.",
    points: [
      "You can share the report without exposing folder names, paths or device IDs.",
    ],
    howTo: "Open Help, review the report, then copy it.",
  },
  "syncthing-test-ignores": {
    intro:
      "**See which ignore rule matches a path before you save it**, instead of finding out from the next sync gone wrong.",
    points: [
      "Each path gets its own result, with the first matching rule beside it.",
      "Rules the tester cannot read, such as #include and #escape lines, come back Unknown instead of a guess.",
    ],
    howTo:
      "Open a folder’s Ignores tab and paste relative paths, one per line, into Test ignores under Ignore Patterns.",
  },
  "memos-carry-unfinished": {
    intro:
      "**Start the next memo with only the tasks you didn’t finish**, linked back to the memo they came from.",
    points: [
      "You can edit the carried tasks in a private draft before creating it, and checked-off tasks stay behind.",
      "Unchecked subtasks of a finished task are carried too and move up, so they are not lost with it.",
    ],
    howTo:
      "In the memo menu, choose Carry unfinished, edit the draft if you like and save the new linked memo.",
  },
  "memos-split-headings": {
    intro:
      "**Turn one long memo into a linked memo per Markdown heading**, after reviewing what will be created.",
    points: [
      "It recognizes one to six # headings, leaves out text before the first heading, and headings inside code blocks do not split the memo.",
      "Each new memo is private and links back to the original, so you can open one heading at a time instead of scrolling.",
    ],
    howTo:
      "Review the heading memos in the dialog, then choose Create memo or Create memos.",
  },
  "design-check-tap-zones": {
    intro:
      "**Highlight touch targets that are too small or overlap each other**, so a phone layout doesn’t hide the problem until testing.",
    points: [
      "You see only the flagged targets highlighted, so the rest of the screen stays readable.",
    ],
    howTo:
      "Turn on Check tap zones in the preview checks to highlight small or overlapping touch targets.",
  },
  "design-stress-text": {
    intro:
      "**See whether labels still fit when they grow by about 35%**, the way translated text often does, without changing your design.",
    points: [
      "The expansion is a preview only; your design itself is not changed.",
    ],
    howTo:
      "Turn on Stress text in the preview checks to expand labels by 35% and look for clipping or wrapping.",
  },
  "mermaid-rename-node": {
    intro:
      "Rename a flowchart node ID **only after seeing every line that will change**.",
    points: ["Nothing changes until you confirm the rename."],
    howTo:
      "Place the cursor on a flowchart node ID in Code, choose Preview rename, and review every affected line before confirming.",
  },
  "mermaid-number-edges": {
    intro:
      "Click the number beside a flowchart arrow to **jump straight to that arrow’s line of code**.",
    points: [
      "You no longer have to search the source for the arrow you clicked.",
    ],
    howTo:
      "Open a valid flowchart in Code, start Number edges, then click the number beside an arrow to jump to its line.",
  },
  "graphviz-trace-branch": {
    intro:
      "**See which rendered nodes a chosen node can never reach**, without rewriting your DOT source.",
    points: [
      "A banner counts the nodes and edges the branch can reach while the rest dims.",
    ],
    howTo:
      "Right-click any rendered node, choose Trace branch, and the nodes it can never reach dim. Press Escape to clear.",
  },
  "graphviz-shortest-route": {
    intro:
      "**See the route with the fewest edges between two nodes, highlighted on the rendered graph**.",
    points: ["A banner lists the route and how many edges it uses."],
    howTo:
      "Right-click a start node, choose Shortest route, then click a destination node.",
  },
  "deckcraft-estimate-pacing": {
    intro:
      "**See which slides take longer to present than the time you set for them**, before you run long in front of people.",
    points: [
      "You can see the basis for each result: 130 words per minute, with one minute allowed for an untimed slide.",
      "Choose a result to open its speaker notes, and step between results with Previous and Next.",
      "The check makes no edits; run it again after editing your notes.",
    ],
    howTo:
      "Right-click in speaker notes or choose Slide Show → Estimate pacing. Press Esc to return to your original selection.",
  },
  "deckcraft-flag-overflow": {
    intro:
      "**Jump to the text boxes that still spill past their edges** after auto-fit has shrunk everything it can.",
    points: [
      "Selecting a result jumps you to that text box on its slide, so you can fix it there.",
      "It makes no edits; run it again after changing text or box sizes.",
    ],
    howTo:
      "Open Slide Sorter → Flag overflow. Press Esc to return to your original selection.",
  },
  "cadcraft-total-paths": {
    intro:
      "**Add up path lengths by layer and copy the totals for a cutting estimate**, without measuring objects one at a time.",
    points: [
      "Select objects first to limit the calculation; with no selection, every layer of the active space counts, including hidden ones.",
      "Lines, arcs, circles and lightweight polylines count in drawing units, blocks and unsupported shapes are skipped, and overlapping paths count separately.",
      "The calculation makes no edits to your drawing.",
    ],
    howTo: "Choose Tools → Total paths, then click Copy layer totals.",
  },
  "cadcraft-group-circles": {
    intro:
      "Compare circle diameters and copy center coordinates by layer, **ready to check which circles are holes before machining**.",
    points: [
      "Expand a diameter to see its layers and center coordinates in drawing units, and copy the full schedule for a spreadsheet.",
      "Only standalone circles count (blocks are excluded). With no selection, all layers of the active space are included, even hidden ones.",
      "The calculation makes no edits to your drawing.",
    ],
    howTo:
      "Choose Tools → Group circles. Select objects first to limit the scope.",
  },
  "materialcraft-find-dead-ends": {
    intro:
      "**Jump to the branches of a material graph that never reach an output**, so dead work stops hiding in the graph.",
    points: [
      "The check walks back from every output and groups unused nodes into branches; choosing one frames it in the graph.",
      "Annotations are ignored and nothing is deleted. The check makes no edits.",
    ],
    howTo:
      "Choose Tools → Find dead ends. Step between results with Previous and Next, and press Esc to return to your original view.",
  },
  "materialcraft-trace-impact": {
    intro:
      "**See the shortest path from a selected node to each output it affects**, before you change something upstream.",
    points: [
      "Choose an output to frame its shortest path from the node.",
      "Shared paths and cycles are counted once per output. The check makes no edits.",
    ],
    howTo:
      "Select a node and choose Tools → Trace impact. Press Esc to return to your original view.",
  },
  "solidcraft-check-bed-fit": {
    intro:
      "**Test a solid against your printer’s volume in all six axis orientations**, and see the best-fitting way to print it.",
    points: [
      "Compare one body or all bodies combined against popular printer volumes or a custom X, Y, Z envelope.",
      "Edge clearance in your design units shows usable volume, spare margin or exact overages, with the lowest-Z best fit easy to spot.",
      "Closing the window makes no changes to your design or undo history.",
    ],
    howTo:
      "Open Inspect → Bed Fit, adjust the printer preset and edge clearance, and press Esc or Close to dismiss it.",
  },
  "solidcraft-compare-blanks": {
    intro:
      "**Compare rectangular billet and round bar stock for a solid before you cut it**, including how much material each option wastes.",
    points: [
      "Set machining allowance per side and choose auto best-yield or a specific turning axis, X, Y or Z.",
      "Round dimensions up to standard stock increments to see exact blank volume, chips removed and material yield percentage per solid.",
      "Closing the window makes no changes to your design or undo history.",
    ],
    howTo:
      "Open Inspect → Stock → Blanks on a closed solid, set the allowance and axis, and press Esc or Close to dismiss it.",
  },
  "presenton-comments": {
    intro:
      "Ask @Claude to **tighten a slide or clarify its main point**, right in that slide’s comment thread.",
    points: [
      "Only the selected slide and the posted comment are shared, and the reply comes back on the same thread.",
      "Ordinary comments stay local, and your saved work remains when the mod is turned off.",
    ],
    howTo:
      "Tag @Claude in a comment on a slide with what to tighten or clarify.",
  },
  "presenton-flag-overflow": {
    intro:
      "Step through a deck to **find the slides whose text still clips**, instead of discovering them in the export.",
    points: [
      "Stepping moves you from one clipped slide to the next, so you can fix each one as you find it.",
      "Check images, charts and older layouts by eye; standard slides use the export layout, which can differ slightly from the canvas.",
      "The command leaves your deck unchanged and works independently of Deck feedback.",
    ],
    howTo:
      "Open a presentation and choose Flag overflow. Press Escape to return to the slide you started from.",
  },
  "audacity-detect-plosives": {
    intro:
      "Label the pops and thumps in a voice recording **so you can fix each one where it happens**.",
    points: [
      "Marks go onto a separate label track, leaving your audio untouched. Set how strong a thump has to be before it’s marked, and how close together nearby pops merge.",
      "Review the results, since rumble and low voices can also trigger the detector.",
    ],
    howTo:
      "Select the speech, then under Analyze → Nyquist, open the mod submenu and choose Detect plosives. Undo in Audacity removes the label track.",
  },
  "audacity-tame-sibilance": {
    intro:
      "Soften harsh S and SH sounds in a voice recording **without turning the whole voice down**.",
    points: [
      "Choose where the high-end reduction starts, how loud harsh sounds have to get before it steps in, and how much to soften them.",
      "Set the reduction to zero to bypass processing, and Undo in Audacity restores the original audio.",
    ],
    howTo:
      "Select the speech, then under Effect → Nyquist, open the mod submenu, choose Tame sibilance and click Apply.",
  },
  "lapce-review-changes": {
    intro:
      "Step through a Git project’s changes from the menu bar and **mark what you have actually checked**.",
    points: [
      "Next Unreviewed skips straight past completed changes to what is left.",
      "Marks are scoped to the Store profile and project, and editing a hunk clears its mark. Requires the macOS Git command line tools.",
    ],
    howTo:
      "With the Store copy of Lapce active, open Review changes from the menu bar, choose a Git project, and mark each change as reviewed.",
  },
  "openpencil-merge-shades": {
    intro:
      "**Turn near-matching shades in your selection into one consistent color**. Each group takes its most used shade, so icons and shapes stop drifting apart by a few values.",
    points: [
      "You select a set of shapes and their near-matching solid fills and strokes become one shade: the most used one in each group.",
      "You can include the colors inside a selected frame, so you unify a whole icon set at once.",
      "One Undo brings back every original shade if a subtle difference was intentional.",
      "Locked layers, gradients, shared styles and variable colors stay untouched, and only shades at matching opacity are grouped.",
    ],
    howTo:
      "Select layers or a frame and choose Edit → Merge shades. Check the edges of cards and panels after merging. A pale background can turn the same color as the cards on top of it.",
  },
  "openpencil-remap-fonts": {
    intro:
      "**Replace a typeface across your selection or page in one pass**, with a chosen fallback for any weight the new family lacks.",
    points: [
      "You swap a typeface across your selection or the whole page in one pass, and matching weights stay as they are.",
      "For any weight the new family lacks, you get the nearest available face suggested and can change any row before applying, so missing Semibold can map to Medium while Bold stays for headings.",
      "You see the affected layer count before you apply, and if a replacement fails to load you can pick another or retry first.",
      "Only fonts available in OpenPencil can be used, and one Undo restores the original fonts.",
    ],
    howTo:
      "Choose Text → Remap fonts, set the scope to Selection or Page, pick the new family and check the weight mappings, then click Apply.",
  },
  "openpencil-simulate-colorblindness": {
    intro:
      "**Preview your design as it appears with different color vision**, so color-only distinctions become visible before you ship.",
    points: [
      "You preview your design under Protanopia, Deuteranopia, Tritanopia or Achromatopsia, so red and green lines that merge into similar olive and brown shades stand out before you ship.",
      "You can switch between vision types and choose Normal to bring the colors back.",
      "The preview changes only how the canvas looks, so fills, strokes, swatches and exports stay untouched.",
    ],
    howTo:
      "Choose View → Color vision and pick a vision type. Choose Normal to restore the original view.",
  },
  "openpencil-spacing-guides": {
    intro:
      "**See the exact pixel gap between neighboring shapes**, with the odd one out flagged before you nudge anything.",
    points: [
      "You select neighboring shapes and read the exact pixel gap between each pair before you move anything.",
      "Matching gaps show gray labels, and when most gaps match, the one that differs shows in red so you can see which shape is out of place.",
      "Press Escape or clear the selection to hide the measurements; nothing moves until you move it.",
      "This works on freely positioned sibling layers in a row or column, or on the layers inside a frame.",
    ],
    howTo:
      "Select the shapes together and choose View → Compare gaps, or press Alt+Shift+R. Press Escape to hide the measurements.",
  },
  "openpencil-stress-test-text": {
    intro:
      "**See whether your layout survives longer translated labels**, using a temporary copy stretched by about 35% with accented text.",
    points: [
      "You put accented, longer text (about 35% longer) onto a temporary copy of your frame, so clipped buttons, extra wrapped lines and spacing shifts show up before real translations arrive.",
      "Only the copy changes, so the comparison stays out of saved files, exports and undo history.",
      "Press Escape or use the same command to dismiss it, and editing the document or switching pages clears it too.",
    ],
    howTo:
      "Select one frame and choose Text → Stress test text, or press Alt+Shift+T.",
  },
  "openpencil-preview-breakpoints": {
    intro:
      "**Compare one auto-layout frame at phone**, tablet and desktop widths side by side, before a button wraps or stacks badly.",
    points: [
      "You see one auto-layout frame at phone (390 px), tablet (768 px) and desktop (1280 px) widths side by side, using your current text, fonts and layout rules, so wraps and bad stacking at each width show up before you ship.",
      "The preview leaves the file, exports and undo history unchanged, and you scroll across to see all three on a smaller screen.",
      "It needs one selected auto-layout frame; press Escape to return to editing.",
    ],
    howTo:
      "Select one auto-layout frame and choose View → Preview breakpoints. Press Escape to return to editing.",
  },
  "vscode-canvas": {
    intro:
      "**Spread your open tabs across a zoomable canvas where each card is a real editor**. Follow an import line to the file it loads and edit it there.",
    points: [
      "Unsaved changes and undo history stay with each file when you move between the canvas and tabs, and the canvas stays quick with a handful of files rather than a large set.",
      "You can open a definition from Explorer or Go to Definition straight onto the canvas beside its caller.",
      "Double-click a card to zoom in, and its label to return to tabs with that editor selected.",
    ],
    howTo:
      "Choose View → Appearance → Toggle Canvas. Choose it again to return to tabs.",
  },
  "vscode-live-component": {
    intro:
      "**See your React component rendered just below its JSX tag**. Hold Command and drag a number to change the result live, without saving first.",
    points: [
      "The whole drag becomes a single edit, so one undo reverses it.",
      "Escape cancels a drag and keeps the original value.",
      "Undo and redo in the editor update the preview too.",
    ],
    howTo:
      "Start the component server in your trusted Vite project, place the caret inside a JSX tag, and choose Toggle Live Component from the editor title bar or Command Palette. Then hold Command and drag a number left or right.",
  },
  "vscode-agent-workbench": {
    intro:
      "**Keep chat beside your code in a compact dark layout**, and browse agent sessions in their own Agents window. Switch between the two with one shortcut.",
    points: [
      "Selected code attaches to chat without leaving the editor.",
      "Turning the look off in Settings restores the standard look and settings without a rebuild.",
      "Before Start Over or an edit to an earlier message sends files back, you see which files would change and which also hold changes the agent did not make, and unsaved text in another window cannot be checked, so save it first.",
      "The compact look applies in dark themes, and in light themes you get the standard look and shortcuts instead.",
    ],
    howTo:
      "Press Command-I to open chat and Command-L to attach selected code. Press Command-E to switch to the Agents window, and use Agents Window in the title bar to go back.",
  },
  "vscode-code-move": {
    intro:
      "**Code moved to another file normally reads as a large deletion plus a large addition**. Watch the block travel to its new place, then read only what is left.",
    points: [
      "Moved runs fold into a row in both files that says where the code went and how many lines it holds, so you can jump between the two ends.",
      "Lines that were also edited stay visible in both files for you to read.",
      "Pressing the shortcut again brings every line back.",
      "Only long unchanged runs fold (ten lines of code, or five when a whole file moved), copied or reindented code does not, comparisons over 200,000 lines or 12 million characters are too large to check, and review comments on folded lines stay hidden until you show the lines again.",
    ],
    howTo:
      "Open changes from several files in one diff and press Option-F7, or use the arrows button in the editor title bar. Click a file name on a folded row to jump to the other end.",
  },
  "vscode-pr-map": {
    intro:
      "**See every file changed in a pull request as a tile**, grouped by folder, with bigger changes in bigger tiles. Click a tile to open its diff.",
    points: [
      "Clicking a name highlights the files that use it on added lines, although comments and unrelated names spelled the same way match too because the check reads text only.",
      "You can mark files reviewed and step to the next unreviewed one without returning to the map each time, and you save a note before switching files or the draft is lost.",
      "Clicking a tile opens that file's diff, and when the newer side is checked out with no uncommitted changes, a fix you save there edits the real file in your checkout.",
      "An LCOV coverage report from one test on the newer commit can color lines by whether a test ran them.",
    ],
    howTo:
      "Choose Pull Request Map: Open Comparison in the Command Palette, paste a public pull request address or enter revisions such as main...HEAD, then open the comparison. With Canvas off, choose Pull Request Map: Toggle Map from the palette. Press Option-Command-R to mark a file reviewed.",
  },
  "vscode-peel-stack": {
    intro:
      "**See a stack of pull requests as one combined diff**, then pull out any single layer to see what it changed by itself.",
    points: [
      "A pulled-out layer still shows lines that a later pull request replaced.",
      "Point at a changed line to see which layer changed it last.",
      "Notes and edits stay in a review copy inside the editor, tied to the same commits in the same order, and saving never changes your checkout or posts to GitHub.",
      "If a GitHub download times out, you can reopen the last complete stack, with a notice telling you when the changes may be out of date.",
    ],
    howTo:
      "Choose Git: Peel the Stack in the Command Palette and enter a public pull request from the stack, revisions such as main..HEAD, or an ordered branch list. Press Enter for the combined diff, then pull a number right and drag up or down to move through the layers.",
  },
  "squoosh-crop-freely": {
    intro:
      "**Crop both Squoosh outputs to the part you want**, then compare the two encoders on that same image. The crop stays reversible until you remove it.",
    points: [
      "You draw, move or resize the crop by edge or corner on the zoomed canvas, for both outputs at once.",
      "You see the pixel size beside Crop before you commit, so you crop to an exact size.",
      "With Resize on, height follows the crop shape when you set the width.",
    ],
    howTo:
      "In the Edit panel, click Crop, drag the frame, then press Enter or click Apply to keep it on both sides. Press Escape to cancel, or click Crop again, then Reset and Apply to bring back the whole photo.",
  },
  "squoosh-limit-size": {
    intro:
      "**Set a file-size ceiling** and Squoosh lowers quality until the export fits.",
    points: [
      "Squoosh lowers quality until your image fits, so you get the best version that fits instead of guessing at the slider.",
      "This works for MozJPEG, lossy WebP and AVIF below quality 100, you set the limit in whole KB from 1 KB (1 KB is 1,000 bytes), and each side keeps its own target.",
      "If even the lowest quality exceeds the limit, you keep your current settings and can resize the image and try again.",
    ],
    howTo:
      "Choose MozJPEG, lossy WebP, or AVIF, enter Limit size in KB, and click Fit.",
  },
  "squoosh-presets": {
    intro:
      "**Start from a named compression recipe** instead of setting format and quality by hand.",
    points: [
      "Web hero means AVIF at quality 48, Avatar means WebP at 80, Social JPG means MozJPEG at 82 and Retina WebP means WebP at 90, while Tiny PNG uses OxiPNG with palette quantization on.",
      "When you change settings so they no longer match a recipe, the menu shows Custom.",
      "You can fine-tune Quality on one side after picking a recipe, and recipes change the encoder and palette only, so your Resize settings and the picture's dimensions stay as they are.",
    ],
    howTo:
      "Open the Compression recipe menu beside Compress and pick Web hero, Avatar, Social JPG, Tiny PNG, or Retina WebP, then fine-tune Quality on that side only.",
  },
  "ghostty-tag-agent": {
    intro:
      "On an Apple silicon Mac, at an empty Ghostty Tag prompt, **tag your signed-in agent to explain a terminal error** and place one suggested command at the prompt. Nothing runs until you press Return to run it.",
    points: [
      "You can press Command-R to ask for a different command, or edit the suggestion in place before running anything.",
      "It reads at most the last 200 screen rows and the last four exchanges in the same shell, and the agent can read at most one project text file (up to 8 KiB) but cannot open files directly, so it comes back with one command of at most 1,000 bytes.",
      "Return is ignored for the first half second, so the confirming press cannot run the suggestion by accident.",
      "Check every suggested command first, since terminal text can mislead and one command can still damage files.",
    ],
    howTo:
      "Type @claude or @codex with your question at an empty prompt and press Return, then press Return again only after checking the suggested command. Press Command-R to ask for a change instead.",
  },
  "ghostty-toggle-tabs": {
    intro:
      "**Command-B jumps Ghostty back to your previous tab in the same window**, and again to return.",
    points: [
      "You can switch back and forth while a command or log stream is running in either tab.",
      "Command-9 still selects the rightmost tab, and Control-Tab still moves one tab.",
      "Needs macOS Accessibility permission on macOS with Ghostty 1.4.0 or later.",
      "It watches only the Ghostty process and reads no scrollback, clipboard, or tab titles.",
    ],
    howTo:
      "Visit two tabs in one Ghostty window, then press Command-B to switch to the previous tab and press Command-B again to switch back.",
  },
  "vectorcraft-compare-gaps": {
    intro:
      "**Compare gaps finds the odd space in a selected row or column**. It marks that one gap on the canvas with its size beside the typical size.",
    points: [
      "If every gap matches, the status bar says the gaps are even, so you know the row or column is clean without measuring it yourself.",
      "You can fix just that gap, knowing the status bar also counts how many gaps differ when several do.",
      "A gap counts as uneven only when it differs from the typical gap by more than 0.5 document units, and only the gap that differs most is marked.",
      "Nothing in the document or selection changes; press Escape, change the selection or edit the document to clear the mark.",
    ],
    howTo:
      "Select three or more shapes in a row or column, then choose Object → Align → Compare Gaps.",
  },
  "vectorcraft-flag-fractional-edges": {
    intro:
      "**Flag fractional edges checks whether shape edges land on whole output pixels at the saved export scale**. It outlines the shapes that do not, so you can fix them before exporting.",
    points: [
      'Each flagged shape is outlined with its fractional edges marked and a label such as "left, top 0.5 px" naming which edges fall between whole output pixels.',
      "The status bar counts every flagged object and hovering it lists them all, even when the canvas marks are capped at 500 outlined and 12 labelled shapes.",
      "An edge counts as fractional only when it is more than 0.01 output pixels off a whole pixel from its artboard corner, the check covers visible objects up to 10000 (or your selection), and it uses 1x when no export scale is saved.",
      "Nothing is moved or snapped; press Escape, change the selection or edit the document to clear the marks.",
    ],
    howTo:
      "Choose File → Export → Flag Fractional Edges, with a selection to limit the check or with nothing selected to check the whole drawing.",
  },
  "openslide-print-handouts": {
    intro:
      "Make handouts with **three slides beside ruled note space on each A4 page**, with eight lines for notes beside each slide. Save a PDF first to check small chart labels, then print copies for the room.",
    points: [
      "A short final page keeps the same space for writing.",
      "Each page carries the deck title and a page number such as 1 / 4.",
      "Regular PDF export stays unchanged.",
    ],
    howTo:
      "Choose Print handouts next to regular PDF export, or find it in the command menu.",
  },
  "hyperframes-linked-narration": {
    intro:
      "**Listen to a new take of a spoken line**, then swap it in along with its caption. One Undo brings both back.",
    points: [
      "Takes that run past the next cue or the end of the composition are blocked, with the overrun shown in seconds, so you choose a shorter take before anything is replaced.",
      "You pick a .wav, .mp3, .m4a, .ogg or .webm file, and choose another file if it conflicts with an existing take.",
      "Word timings under Estimated word timings are a proportional estimate, not a measured alignment.",
      "Only the selected cue changes, so neighboring clips and other assets stay as they are.",
    ],
    howTo:
      "Open Narration in a composition with linked captions, select a cue and choose Choose audio. Play original and Play new take to compare them, edit Caption if needed, then select Replace narration.",
  },
  "openpencil-agent-mentions": {
    intro:
      "**Tag Claude or ChatGPT in a comment pinned to a layer and get a suggested fix in the same thread**. Nothing changes until you choose Apply, and Undo reverses it.",
    points: [
      "A suggestion makes one change to the pinned layer: replace its text, move it, or adjust auto layout spacing. Locked or non-editable layers get no suggestion.",
      "Only posting sends anything. The comment, recent replies in the thread, and details of the pinned layer go to the assistant you named.",
      "@Agent uses a named agent or the first connected assistant available, and @ChatGPT uses your connected Codex provider.",
    ],
    howTo:
      "Pin a comment to a layer, type @ and choose Claude, ChatGPT or Agent, describe the change and post. Choose Apply under the reply to make the change.",
  },
  "openpencil-export-sets": {
    intro:
      "**Add PNG at 1x**, 2x and 3x plus SVG to every selected layer or frame in one click, then export all of them together in one ZIP.",
    points: [
      "The check mark means every target already has the full set. Choose the preset again to remove only those four settings, and custom export settings stay in place.",
      "Clear the selection to cover the whole page. Undo restores the exact export settings from before the toggle, across the whole selection.",
      "The batch follows the first selected layer's visible export rows for every target.",
    ],
    howTo:
      "In Export, choose PNG 1x · 2x · 3x + SVG, then use the regular Export button to download the ZIP.",
  },
  "squoosh-batch-compression": {
    intro:
      "**Compress a set of photos to JPEG using Squoosh's default JPEG settings**, and compare each original size with its result. Save the finished JPEGs in one ZIP or individually.",
    points: [
      "Images compress one at a time, and one failed image does not stop the rest. Finished results stay available after a failure or after returning from Compare.",
      "Duplicate names stay distinct in the ZIP. Removing a row can be undone, and a finished image comes back with its result unchanged.",
      "Original files stay untouched, and opening one photo in the single image editor does not change the rest of the batch.",
    ],
    howTo:
      "Drop or pick more than one image to open the batch sheet. Choose Save all JPEGs for one ZIP, or the download button on a single row.",
  },
  "squoosh-choose-background": {
    intro:
      "**Composite a transparent image onto an exact hex color before encoding**, so the exported file carries the background you chose.",
    points: [
      "The Background row shows only when the image has transparent pixels. Opaque photos do not show it.",
      "Set the color with the swatch or a six digit hex value. Each output keeps its own background setting, so one side can stay transparent while the other gets the color.",
      "Turning Background off restores transparency for that output.",
    ],
    howTo:
      "Open a transparent image, turn on Background in the compress options, and set the color swatch or hex field, then export.",
  },
  "ghostty-fix-this-error": {
    intro:
      "**Select a terminal error and press Shift-Command-I to get a suggested fix command in a floating overlay over Ghostty**. The command is pasted only when you choose Insert and never runs on its own.",
    points: [
      "Only the active selection, capped at 4000 characters, goes with the request. Scrollback is not read.",
      "The suggestion is a single line command with a one line explanation of the fix, so you can check it before inserting.",
      "It works across zsh, fish, bash, tmux, SSH sessions and REPLs, with no shell hooks. macOS Accessibility permission is required for the shortcut.",
    ],
    howTo:
      "Select the error in Ghostty and press Shift-Command-I. Add context in the overlay if you want it, then choose Insert to paste the command at your prompt.",
  },
  "ghostty-natural-language-terminal": {
    intro:
      "**Press Command-I in Ghostty**, describe the command you want in plain language, and review a one line suggestion before it reaches your prompt. Nothing is inserted until you choose Insert.",
    points: [
      "Only the words you typed are sent with the request, so scrollback, selection, clipboard, command history and working directory stay on your machine.",
      "Insert pastes the command without running it and sends no Return, and this works with Ghostty on macOS based on version 1.4.0. Review the whole line before running anything, because whichever program is active in the pane receives the pasted text.",
    ],
    howTo:
      "Press Command-I in a Ghostty pane, describe the command and review the suggestion. Choose Insert to paste it at your prompt, or press Escape to dismiss.",
  },
  "openslide-agent-mentions": {
    intro:
      "Tag @Claude or @ChatGPT on a slide comment to **get a suggestion about the selected text or region**, with the reply kept in the same thread. Only a comment or reply you post with an explicit mention is sent, and only to a connected assistant; untagged comments stay local.",
    points: [
      "You ask about selected text or a dragged region from right inside the slide comment, without leaving the slide.",
      "The assistant's answer stays beside your selection in the same thread, so you can act on it in context.",
    ],
    howTo:
      "Press C, click a slide element or drag over a region, then type @ in the comment or a reply, choose a connected assistant, and post to send your question.",
  },
  "openslide-loop-slides": {
    intro:
      "**Play a deck on a loop** for a booth or waiting screen, starting the repeat at a slide you choose, with the loop settings saved on this device for each deck.",
    points: [
      "You choose Loop from to set the first slide that repeats, and slides before it play once when you start from slide 1.",
      "You choose Advance every from 3, 5, 10, 15, 30 or 60 seconds, with 5 seconds as the default.",
      "Turn Loop slides off in the same menu to return to manual playback, or press Escape to leave the presentation.",
    ],
    howTo:
      "Open the arrow beside Present and turn on Loop slides, then set Loop from and Advance every.",
  },
  "openslide-skip-slides": {
    intro:
      "Give a shorter talk and **keep the extra slides in the same deck** for next time.",
    points: [
      "A dimmed thumbnail with a crossed-out eye shows which slides you’ll skip.",
      "You can bring a slide back into the talk without recreating it.",
    ],
    howTo:
      "Right-click a thumbnail and choose Skip slide. Choose Unskip slide to bring it back.",
  },
  "openslide-speaker-notes": {
    intro:
      "Set a time target for each slide in Presenter view and **see at a glance which slides run long in rehearsal**. Targets stay on this device and the audience does not see the timer.",
    points: [
      "The elapsed time turns amber when you go over the target for that slide.",
      "Returning to a slide continues its accumulated time instead of restarting it.",
      "Reset removes your target and restores any duration supplied by the deck.",
    ],
    howTo:
      "In Presenter view, select Slide time, enter a target in seconds, then select Save.",
  },
  "openslide-speaker-teleprompter": {
    intro:
      "**Read your speaker notes in a scrolling view** while the current slide, the next slide and elapsed time stay in view. This window shows your notes, so present to others from a separate audience view.",
    points: [
      "You adjust the note text from 20 to 72 px and scroll by hand or with Auto-scroll at 1x, 1.5x, 2x or 0.5x.",
      "Pause stops the scrolling without stopping the elapsed timer, so your timing keeps running while you catch up.",
      "You move with the arrow keys or slide buttons, then Exit or Escape returns you to the editor at your starting slide.",
    ],
    howTo:
      "Add speaker notes to your slides, then choose Present → Speaker teleprompter from the arrow beside Present.",
  },
  "hyperframes-copy-chapters": {
    intro:
      "**Copy chapter titles and timestamps for your video description** from the markers Studio already has, after checking the list.",
    points: [
      "Only the first chapter in each whole second survives, so chapters from fast cuts within the same second collapse into a single line.",
      "If clipboard access is unavailable, you select and copy the lines manually instead.",
      "You can reopen the list after moving a cut to see its new time, without calculating anything yourself.",
    ],
    howTo:
      "Right-click the timeline ruler or the scrubber below the video and choose Copy chapters. Check the list, then choose Copy and paste it into your video description.",
  },
  "hyperframes-zoom-clicks": {
    intro:
      "**Zoom in on each click in a screen recording**, so viewers can see what you’re pointing at.",
    points: [
      "You need a log of the clicks, and you must remove any position, scale or rotation edits on the recording first. The log can be a JSON array with numeric time, x and y fields, or a CSV with header time,x,y, up to 20,000 rows.",
      "Times are seconds from the start of the original recording and coordinates are pixels from its top-left corner; trimmed or retimed clips use their visible source range.",
      "Rapid clicks within 0.85 seconds share one zoom centered on the first click, and clicks outside the visible range are skipped.",
      "Studio Undo removes the whole import in one step.",
    ],
    howTo:
      "Select a recording, right-click its clip or a keyframe, choose Zoom clicks…, then select the click log saved alongside the recording.",
  },
  "svgedit-select-matching-paint": {
    intro:
      "**Select a shape, then select every other visible, unlocked shape that uses the same solid fill or outline color**. Shapes with gradients, inherited paint or no solid paint are not matched.",
    points: [
      "If the selected shape has both a solid fill and a solid stroke, choose Matching fill or Matching stroke.",
      "Matches use the exact explicit solid color; gradients, none, transparent and inherited values are excluded.",
      "Locked, hidden, zero-opacity shapes and shapes inside defs, clips, masks, patterns, gradients, markers or symbols are left out.",
    ],
    howTo:
      "Select a shape with a solid fill or stroke, then choose Select matching paint from the main menu or the canvas context menu.",
  },
  "simple-sidebar": {
    intro:
      "**Keep pinned chats in place while new messages arrive**, with Pinned first and Recents in last-send order across projects. Rows stay spare: a provider logo, the title, and one status mark or short time.",
    points: [
      "A spinner replaces the time while a chat runs, and a check replaces it when the chat finishes.",
      "Hover or focus a row for Pin or Unpin beside Settle.",
      "Project folders stay hidden, along with pull request, terminal, issue, draft and subagent badges, so the sidebar shows only your chats.",
    ],
    howTo: "Open any row to continue that chat.",
  },
  "browser-element-picker": {
    intro:
      "In the browser beside a chat, **pick an element on the page and it joins your next message as a removable chip** above the composer. The chip names the element so your request points at the right part of the page.",
    points: [
      "The chip shows the component or tag with a short name, text or selector detail, and can be removed before sending.",
      "Message context includes the selector, role and accessible name or text snippet, plus React source file and position when available.",
      "For a cross-origin iframe the inner page is unavailable, so the chip shows the iframe and its origin instead.",
    ],
    howTo:
      "Use Select element in the browser toolbar, click the element on the page, then describe the change in the composer. Press Esc to cancel the pick.",
  },
  "last-project": {
    intro:
      "**Start a new chat in the project you were just using** with ⌘N, instead of choosing a project first.",
    points: [
      "In the project you are working in, ⌘N starts the chat there.",
      "Elsewhere in T3 Code, ⌘N opens the chat in your last project.",
      "If no project is available yet, you choose one before the chat starts.",
    ],
    howTo: "Press ⌘N.",
  },
  "super-productivity-freshstart": {
    intro:
      "**Move selected missed day plans to today or a later date in one go**, without changing any deadline. The selection bar shows how many selected tasks can move.",
    points: [
      "You move only tasks that can move: anything with a deadline, repeat rule, scheduled time or reminder stays put.",
      "You can choose Undo in the confirmation to restore the original dates, and tasks that were deleted, completed, rescheduled or given a fixed commitment since the move are skipped.",
      "Date choices start at today, so you can only reschedule forward.",
    ],
    howTo:
      "In From previous days in Today, Command-click or Ctrl-click the flexible tasks, choose Reschedule in the selection bar, and pick today or a later date.",
  },
  "super-productivity-focus3": {
    intro:
      "**Star up to three tasks in Today to keep them at the top while the rest folds away**. High-priority tasks and deadlines due today or earlier stay visible.",
    points: [
      "The rest folds only once a third task is pinned. Select the star again to unpin, including in Done, and removing the last pin restores the usual list.",
      "Pins are saved on this device for today only and reset the next day.",
    ],
    howTo:
      "Hover a Today task or focus its row and select the star (Pin for today). Select it again to unpin.",
  },
  "super-productivity-quick-capture": {
    intro:
      "Open Quick capture from the plus button or keyboard and **turn one typed line into a task** with its date, project and duration. A preview shows the parsed result while you type.",
    points: [
      "Press Enter to save and Escape to cancel. Choose Undo within ten seconds to remove the new task.",
      "Dates are English and use local time. Use a single word after # for an existing project, ignoring case; unknown or ambiguous names stay in the title.",
      "Without a project the task goes to Inbox.",
    ],
    howTo:
      "Click the plus in the top bar (Quick capture) or press Cmd+Shift+N on Mac or Ctrl+Shift+N elsewhere, type the line, and press Enter.",
  },
  "openclaw-prompt-preflight": {
    intro:
      "When a prompt matches a risky pattern, **sending pauses for a warning instead of going through at once**. You can edit the prompt or send it anyway.",
    points: [
      "Warnings cover destructive git and file commands, force pushes, sudo, sharing or publishing outside the session, and revealing credentials.",
      "Lines that only explain or rule out an action do not trigger a warning.",
      "Only the listed patterns trigger a warning; other wording sends without one.",
    ],
    howTo:
      "Send as usual. If Check before sending appears, choose Edit prompt to revise it or Send anyway to proceed unchanged.",
  },
  "openclaw-session-brief-export": {
    intro:
      "Copy a handoff from a session to get your first request and the latest two turns as **an excerpt you can edit before sharing**. It replaces only secrets that match recognized patterns with [REDACTED].",
    points: [
      "You get at most 600 characters from each turn, so longer messages are cut short.",
      "If clipboard access is denied, the text stays selected for manual copying.",
    ],
    howTo:
      "Choose Copy a handoff from the session menu or press Alt+Shift+E. Check the excerpt for private details and remove them before you choose Copy.",
  },
  "comfyui-trace-inputs": {
    intro:
      "In a crowded workflow, **see which steps feed a node** without following each connection by hand.",
    points: [
      "You get the node and every step that feeds it, all the way back to the start, selected at once so you can check the whole chain in place.",
    ],
    howTo:
      "Right-click a node to select everything that feeds it. Press Esc to clear the selection.",
  },
  "comfyui-compare-workflows": {
    intro:
      "**Compare the open workflow with a saved JSON file and step through the matching differences**. Seeds, steps, samplers and input links are checked node by node.",
    points: [
      "It reports changed input links with current value against file value, so you can see what the other file changed.",
      "Previous and Next select and center each changed node in turn.",
      "Other widget values are not compared, and nodes without a match are skipped.",
    ],
    howTo:
      "Open Workflow and choose Compare workflows, then pick the JSON file to compare. Use Previous and Next in the dialog to move through the changes.",
  },
  "posthog-pin-baseline": {
    intro:
      "**Pin the current values of loaded number tiles**, refresh the dashboard, and see a signed change badge on each tile. The baseline stays in this dashboard view only and is never saved to the shared dashboard.",
    points: [
      "Only loaded number tiles with numeric results are pinned. Charts and tiles loaded later stay unchanged.",
      "Each badge shows the change since pinning. Hover shows the pinned value.",
      "Changing filters, variables or dates, closing the view, or choosing Clear baseline removes it.",
    ],
    howTo:
      "Wait for the number tiles to load, then choose Customize → Pin baseline, or Edit → Pin baseline when the Edit menu is visible. Refresh to compare, and choose Clear baseline to remove it.",
  },
  "posthog-rotate-dashboards": {
    intro:
      "**Rotate through several dashboards in fullscreen on a shared screen**, each for 30 seconds, 60 seconds or 2 minutes. Each dashboard keeps its own filters, and the rotation lasts only for this session.",
    points: [
      "Pick at least two dashboards from the current project. The current dashboard is selected first.",
      "Dashboards appear in selection order and repeat until you stop.",
      "Press Escape or exit fullscreen to stop on the dashboard you are viewing.",
    ],
    howTo:
      "In the Edit menu, choose Fullscreen → Rotate dashboards, or open Fullscreen in the standard header. Select at least two dashboards, choose how long each stays up, and click Start rotation.",
  },
  "drawdb-copy-join": {
    intro:
      "**Get the shortest SQL join between two tables in the diagram**, including through intermediate tables when needed. You copy the result to use in your own query.",
    points: [
      "The mod builds the FROM and JOIN clauses along the shortest foreign key path between your two tables.",
      "If several shortest paths tie, choose the foreign key to follow. Parallel keys are listed separately.",
      "Identifier quoting follows the database set in your diagram.",
      "If no foreign key path connects the tables, the dialog says so and offers nothing to copy.",
    ],
    howTo:
      "Open Copy join, choose the From table and To table, and pick a foreign key path if asked. Click Copy SQL.",
  },
  "drawdb-find-unindexed-keys": {
    intro:
      "**List foreign keys that lack a matching index**, with the child columns and the parent table each one references. An index counts only if it starts with the foreign key columns, in order.",
    points: [
      "The header counts the gaps, for example how many of the diagram foreign keys lack a matching index.",
      "Each gap names the child table and columns to index, and the parent table referenced.",
      "If every key is covered, the dialog says so. If the diagram has no foreign keys, it says there is nothing to check.",
    ],
    howTo:
      "Open Find unindexed keys to see the list. Create each missing index starting with the listed columns, in the listed order.",
  },
  "plannotator-check-overlaps": {
    intro:
      "**Find draft edits that conflict on the same words before you send feedback**. Only conflicts involving a deletion are flagged, since comments may overlap each other freely.",
    points: [
      "A button in the annotations panel header shows how many conflicting pairs there are.",
      "Clicking it moves through each pair, underlining the shared words and outlining both annotation cards.",
      "Press Escape to clear the highlight.",
      "Works only with Plannotator 0.29.29, the version this mod targets. Other releases show no control.",
    ],
    howTo:
      "Open the annotations panel and click the Check overlaps button to move from pair to pair.",
  },
  "plannotator-check-anchors": {
    intro:
      "**Find links in the plan Markdown that go nowhere and jump straight to each one**. This covers dead heading anchors and missing relative file links; external links are skipped.",
    points: [
      "A button shows how many dead links were found.",
      "Clicking it selects the next dead link in the Markdown editor and scrolls to it.",
      "Links inside code are ignored, and heading anchors are matched in GitHub style.",
      "Works only with Plannotator 0.29.29, the version this mod targets. Other releases show no control.",
    ],
    howTo:
      "Click the Check anchors button to move through the dead links one by one.",
  },
  "jsoncrack-create-patch": {
    intro:
      "**Turn a current JSON document and a pasted target version into a standard RFC 6902 JSON Patch**. The patch lists add, remove and replace operations you can reuse in other tools.",
    points: [
      "You see a live operation count and patch preview as you edit the target JSON.",
      "You can copy the patch to the clipboard or download it as patch.json to reuse elsewhere.",
      "Identical documents produce an empty patch, and invalid JSON in either pane shows an error instead of a patch.",
    ],
    howTo:
      "Choose Create patch in the Tools menu, paste the target JSON, then use Copy patch or Download patch.json.",
  },
  "jsoncrack-find-outliers": {
    intro:
      "**Right-click an array of objects to find entries that break the pattern of the rest**. Each result names the missing, extra or mistyped keys before you jump to it.",
    points: [
      "Flags missing keys held by most objects, extra keys held by only a few, and values whose type differs from the usual type for that key. The array needs at least two objects to compare.",
      "The bar steps through results with Prev and Next and shows the array path, index and reason for each one.",
      "Escape removes the highlight and bar without changing the document.",
    ],
    howTo:
      "Right-click an array in the graph or editor and choose Find outliers, or Find outliers in the array to limit the check to that array. Press Escape to clear.",
  },
  "wordcraft-find-repeats": {
    intro:
      "When you combine drafts, **find paragraphs that appear more than once**.",
    points: [
      "The list groups paragraphs that match in the document body, including tables, and it ignores extra whitespace while skipping empty paragraphs and embedded objects.",
      "You select a copy to highlight it and jump to the matching copies, so you can read each one in context before deciding what to remove.",
      "No edits are made, and you run the check again after editing.",
    ],
    howTo:
      "Choose Review → Find repeats. Select Next to see the other copy, then press Escape to close the panel.",
  },
  "wordcraft-check-acronyms": {
    intro:
      "List short uppercase terms whose first use has no matching spelled-out form in adjacent parentheses. Select a result to **jump to that first use and review it in context**.",
    points: [
      "Recognizes definitions in either order, such as service level agreement (SLA) and SLA (service level agreement).",
      "Only the first use of each term is listed, and all-caps lines such as headings are skipped.",
      "Review each suggestion in context, because only a definition in adjacent parentheses counts as spelled out.",
      "No edits are made, and Escape restores your original selection.",
    ],
    howTo:
      "Choose Review → Check acronyms, then select a result or use Previous and Next to highlight its first use. Press Escape to return to your original selection.",
  },
  "filmcraft-copy-chapters": {
    intro:
      "**Turn your timeline markers into a chapter list for YouTube**, with a warning if YouTube won’t accept it.",
    points: [
      "Titles come from the marker name, then its comment, then a numbered Chapter title.",
      "YouTube needs at least three chapters, the first at 00:00, and at least 10 seconds per chapter including the last one to the end of the sequence. Copy timestamps stays disabled until those rules pass.",
      "Markers outside the sequence must be moved inside first.",
    ],
    howTo:
      "Choose Markers → Copy chapters, check the preview, then select Copy timestamps or press Escape to cancel.",
  },
  "filmcraft-zoom-clicks": {
    intro:
      "**Zoom in on each click in a screen recording**, so viewers can see what you’re pointing at.",
    points: [
      "You see the numbered click path before you apply it. The zooms stay as Scale and Position keyframes you can edit in Motion, and one undo removes them all.",
      "Paste CSV rows as seconds,x,y with the header optional, with x and y from 0 to 1 starting at the top left. Use up to 500 clicks at least 0.1 seconds apart.",
      "The clip must be the only selected video clip on an unlocked track, with Motion enabled, Uniform Scale on, and no existing Scale or Position keyframes.",
      "Choose a zoom from 110% to 250%, then select Add keyframes.",
    ],
    howTo:
      "Select one unlocked video clip, choose Zoom clicks in the Timeline panel menu, paste the CSV and select Add keyframes, or press Escape to cancel.",
  },
  "effectcraft-find-gaps": {
    intro:
      "**Find stretches where nothing is on screen**, before you render. Select one to jump to its first frame.",
    points: [
      "Each result in the work area shows the frame range and how many frames are empty.",
      "The check follows layer timing plus enabled and solo switches only. It does not inspect pixels or opacity, so a fully transparent layer still counts as covering its frames.",
      "Guide, adjustment and environment layers do not count as visual coverage.",
      "No edits are made, and Escape restores the original playhead position.",
    ],
    howTo:
      "Right-click the work area bar in the timeline and choose Find gaps, then step through results with Previous and Next. Press Escape to return to your original playhead position.",
  },
  "effectcraft-find-busy-frames": {
    intro:
      "**Find the crowded moments in an animation**, where several layers are on screen at once. Select one to jump straight to it.",
    points: [
      "Each result in the work area shows where at least two layers overlap, how many there are and their names.",
      "Spans are ranked by simultaneous layer count, with ties in time order, so the first result is the peak.",
      "This measures layer timing only. It does not inspect pixels or opacity.",
      "No edits are made, and Escape restores the original playhead position.",
    ],
    howTo:
      "Right-click the work area bar in the timeline and choose Find busy frames, then step through results with Previous and Next. Press Escape to return to your original playhead position.",
  },
  "texturecraft-check-seams": {
    intro:
      "**Rank the worst wrap seams in a texture before it tiles visibly**. Opposite edges of a composed channel are compared with nearby interior gradients, read-only, with no change to your project.",
    points: [
      "You see seams ranked worst first, with where each one sits and how bad its jump is compared with the nearby gradient, so you fix the worst wrap first.",
      "You click a row to highlight the matching edge pair on the 2D UV view.",
      "You see up to 8 hotspots for the active set channel, and press Esc to clear all markers.",
    ],
    howTo:
      "Open a project, then choose Viewport → Check Seams and switch channels. Click a ranked row to jump to its markers, and press Esc to close.",
  },
  "texturecraft-budget-maps": {
    intro:
      "**Estimate delivery graphics memory for every texture set and channel before you ship**. Compare full and half resolution under different pixel formats, with or without mip levels.",
    points: [
      "You see totals by set and channel, including non-square and UDIM tile sets.",
      "You switch BC7/BC5/BC4, 8-bit, 16-bit float, or each channel's storage format, and toggle the exact mip chain to 1x1.",
      "Compare against an optional memory budget cap. Figures are estimates and the project is unchanged.",
    ],
    howTo:
      "Open File → Budget Maps with a project open. Switch pixel format profiles and the mip toggle, then compare full and half resolution totals. Press Esc to close.",
  },
  "pireel-import-captions": {
    intro:
      "**Place a local SRT file directly on the timeline as editable timed captions**, with no transcription step. Import asks before replacing current captions and keeps cue times on the edited timeline.",
    points: [
      "You can import SRT files under 2 MB, and one Undo restores the previous captions together.",
      "A cue crossing a cut lands on the clip with the longest overlap.",
      "Cues outside the footage are skipped, and a caption may hold briefly before the next one.",
    ],
    howTo:
      "Add footage to the timeline, choose Import SRT in the transcript panel, and pick your .srt file. Confirm the replacement, then check the captions before exporting.",
  },
  "pireel-correct-all": {
    intro:
      "**Fix a misspelled name or phrase everywhere it appears in captions**, without changing timing or the recording. See the match count before you apply, and undo all changes in one step.",
    points: [
      "You can optionally match case while searching the literal text within each caption.",
      "Changes that would leave a caption empty are skipped.",
      "A phrase wrapped across two caption lines is counted but left unchanged.",
    ],
    howTo:
      "Open the magnifying glass in the transcript toolbar, enter the original text and correction, and select Aa if case must match. Check the count, choose Replace all, and use Undo to restore every changed caption.",
  },
  "compositor-compare-edits": {
    intro:
      "**Compare two images or saved projects side by side with a draggable divider**. Large images are scaled down for comparison, and saved projects appear through their Quick Look preview.",
    points: [
      "You choose, drop or paste two images and drag the divider between them.",
      "Saved .comp projects use their Quick Look preview rather than the full project.",
      "Images scale to at most 2048 pixels on the long edge.",
    ],
    howTo:
      "Enable the mod, open Compare edits from the menu bar while the Store copy is active, and add two images or projects. Drag the divider to compare them.",
  },
  "rustyfiles-compare-folders": {
    intro:
      "**See which files are missing or changed between two folders by comparing their contents**. The comparison only reads files, so nothing is copied, moved, or deleted.",
    points: [
      "Missing and content-changed files are listed across the two folders for you to review.",
      "You select a difference to reveal it in Finder and inspect it in place.",
    ],
    howTo:
      "Enable the mod, open Compare folders from the menu bar while the Store copy is active, and choose or drop two folders. Select a difference to reveal it in Finder.",
  },
  inbox: {
    intro:
      "Inbox sits above Pinned and Recents and gathers **questions, approvals and plan reviews waiting across projects**. Each waiting chat appears once, and answering it in its own chat returns it to its usual place.",
    points: [
      "You open a row to answer or review the request in its original chat, and nothing is approved for you, and hovering a row title shows the full request.",
      "Settled chats stay out even if a request is still pending, and Inbox disappears when nothing is waiting.",
      "Clear from Inbox hides only that request, and Show brings cleared requests back.",
    ],
    howTo:
      "Open a row in Inbox and respond in that chat, or use Clear from Inbox to hide that one request and Show to bring it back.",
  },
};

const localizedBenefits: Record<
  string,
  Partial<Record<Mod["id"], ModBenefits>>
> = {};

export function registerLocaleModBenefits(
  locale: string,
  units: Partial<Record<string, { t: string }>>,
) {
  const resolved: Partial<Record<Mod["id"], ModBenefits>> = {};
  for (const [id, base] of Object.entries(benefits)) {
    const key = `mod:${id}:`;
    const intro = units[key + "intro"]?.t;
    const howTo = units[key + "howTo"]?.t;
    if (!intro || !howTo) continue;
    const points = base.points.map(
      (point, index) => units[key + "points." + index]?.t || point,
    );
    resolved[id as Mod["id"]] = { intro, points, howTo };
  }
  localizedBenefits[locale] = resolved;
}

export function modBenefits(id: Mod["id"], locale: string) {
  return locale === "en-US" ? benefits[id] : localizedBenefits[locale]?.[id];
}
