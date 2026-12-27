import type { Mod } from "./store-mods-data";

export type ModExample = {
  /** English only. A translated one belongs in the mod's guide texts. */
  intro?: string;
  heading: string;
  example: string;
  sample?: string;
  language?: "typescript" | "json" | "latex";
  /** The steps mention the sample, so every page shows it below them. */
  sampleInSteps?: true;
};

const examples: Partial<Record<Mod["id"], ModExample>> = {
  "actual-budget-check-balances": {
    intro:
      "See which accounts in a YNAB export don’t add up before you bring them into Actual Budget.",
    heading: "Find the account that’s off", // i18n-ignore: English exercise, gated by modExample.
    example:
      "When a reported balance doesn’t match the total of its transactions, look in YNAB for a missing or extra entry equal to the gap before you import the file.",
  },
  "actual-budget-find-repeats": {
    intro:
      "Filter an account down to payments and deposits that may have been entered twice.",
    heading: "Decide which entry to keep", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Two matching entries on the same day could be a repeat or two real visits, so check your receipts or bank statement before deleting one. The filter is a snapshot, so run the check again after an edit. Nothing is merged or deleted.",
  },
  "code-server-modern-workbench": {
    intro:
      "Select some code and press Cmd+K, or Ctrl+K on Windows and Linux, to ask an agent about it without leaving the editor.",
    heading: "Use another Cmd+K shortcut on selected code", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Editor shortcuts that start with Cmd+K still work. The first press opens the question box. Leave it empty and press the second key, such as Cmd+C to comment out the selected lines, and the box closes while your shortcut runs. Use Ctrl in place of Cmd on Windows and Linux. With nothing selected, the question box never opens.",
  },
  "code-server-vertical-tabs": {
    intro: "A searchable sidebar lists open files by editor group.",
    heading: "Find the tests you already have open", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Type .test in the sidebar to find files like cart.test.ts and tax.test.ts across split editors. Each file stays under its editor group, so you can tell which side it’s open on.",
  },
  "dbeaver-copy-mermaid": {
    intro:
      "Copy Mermaid turns table definitions and foreign keys into an editable relationship diagram.",
    heading: "Decide how much of the schema to show", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Try an orders table whose customer_id references customers.id. With only orders selected, customers appears by name so readers can still see the relationship. Include both tables when a teammate also needs to see which columns hold the customer’s name and email.",
  },
  "excalidraw-dark": {
    intro:
      "Fixed Dark Mode follows Desktop’s theme with a true black canvas, keeps photos true to color and shows matching color codes in the picker.",
    heading: "Check a color before you share the board", // i18n-ignore: English exercise, gated by modExample.
    example:
      "You can also type a short code such as f00 or a name such as red. Very bright colors come out a little deeper in the dark, and the field shows that once you leave it. Then switch Desktop to light and check the board there too.",
  },
  "excalidraw-insert-equation": {
    intro:
      "Insert equation turns LaTeX you type into a sharp equation on your board, one you can reopen and edit later.",
    heading: "Turn it into the variance formula", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Replace the text with \\sigma^2 = \\frac{1}{N}\\sum_{i=1}^{N}(x_i - \\mu)^2 and click Apply. If you see “Check the LaTeX and try again.”, look for a missing brace or a stray dollar sign. Undo brings back the previous formula.",
    language: "latex",
    sample: "\\sigma = \\sqrt{\\frac{1}{N}\\sum_{i=1}^{N}(x_i - \\mu)^2}",
    sampleInSteps: true,
  },
  "excalidraw-paste-table": {
    intro:
      "The grid is made of editable shapes and labels. You can move it as a group, ungroup it to rearrange cells, or keep editing it after removing the mod.",
    heading: "Try it with a release plan", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Turn a release plan with owners and dates into a table beside your roadmap, without drawing each cell. If you don’t see Table when you paste, use a rectangular range with at most 1,000 cells.",
    sample:
      "Workstream\tOwner\tMilestone\tStatus\nOnboarding\tMina\tMay 06\tIn review\nMobile search\tLeon\tMay 09\tIn progress\nReporting\tAri\tMay 14\tReady\nHelp center\tNoor\tMay 21\tPlanned",
  },
  "excalidraw-run-diagram": {
    intro:
      "Run diagram sends a pulse along your arrows, so you can see which steps a request reaches and where its path splits.",
    heading: "Follow a retry loop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Run from the first step of a retry loop to see every route out of each decision, including the one that goes back. An arrow whose tip isn’t attached to a shape ends in a spark, which shows you where to reconnect it.",
  },
  "excalidraw-select-branch": {
    intro:
      "Select branch picks up a box together with the boxes its attached arrows lead to, so you can recolor or move that part of a flowchart at once.",
    heading: "When Select branch is missing from the menu", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If Select branch is missing from the menu, check that only one box is selected and that an arrow starts at that box with both ends attached. The arrow and the next box must be unlocked, with no second arrow pointing to that box.",
  },
  "excalidraw-slides": {
    intro:
      "Turn the frames on your board into slides and step through them one at a time, with the toolbars out of the way.",
    heading: "Why does the last stop come up first?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Until you sort them, slides follow the order you drew the frames, so a final stop drawn first opens the show. A frame you add later goes to the end, so sort again if it belongs earlier.",
  },
  "figcraft-compare-gaps": {
    intro:
      "Compare gaps shows the space between neighboring layers and marks exceptions in red when most gaps match.",
    heading: "Why are none of the numbers red?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If a list has three 8-pixel gaps and one 16-pixel gap, the wider gap appears in red. With two gaps of each size, neither size is more common, so all four measurements stay neutral.",
  },
  "figcraft-export-presets": {
    intro:
      "Add 1x, 2x and 3x PNG export settings together from one Presets menu, which also offers SVG and WebP 2x.",
    heading: "Keep a renamed export beside the set", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A 1x row you’ve renamed with a suffix such as _print stays as it is. PNG 1x, 2x, 3x adds plain 1x, 2x and 3x rows beside it, and choosing the set again removes only those. If your renamed row was meant to be the 1x file, remove the extra plain row with its minus button.",
  },
  "figcraft-merge-shades": {
    intro:
      "Merge shades lets you choose which color to keep in each group of similar swatches.",
    heading: "Keep an intentional color difference", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Uncheck any group whose difference is intentional, such as two greens that mark different map regions. Only the checked groups merge, and one Undo restores the old colors.",
  },
  "figcraft-explode-layers": {
    intro:
      "Spread out the layers of the current frame in 3D without changing the document.",
    heading: "Look behind a label", // i18n-ignore: English exercise, gated by modExample.
    example:
      "When one layer covers another, such as a label over an icon, tilt the frame until they separate, then select the hidden layer right there.",
  },
  "figcraft-simulate-colorblindness": {
    intro:
      "Four color vision modes show how the same design can look when certain colors are hard to tell apart.",
    heading: "Can you tell which payments failed?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Switch to Achromatopsia to see your payment list in shades of gray. If the red and green dots look alike, add an exclamation mark to failed payments so readers can tell them apart.",
  },
  "figcraft-stress-test-text": {
    intro:
      "Stress test text makes a temporary version of a frame with longer labels so you can spot layout problems early.",
    heading: "Leave room for a second button", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Check rows where two buttons sit side by side, since a longer translation can crowd one of them. Press Escape to dismiss the temporary copy, then fix the original, for example by stacking the buttons.",
  },
  "figcraft-swatch-pinning": {
    intro:
      "Pin the colors you keep reaching for, and they lead the color picker’s swatch grid in every file you open.",
    heading: "Move your main color to the front", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If indigo replaces teal as your main brand color, Shift+click the indigo swatch to move it to the front. A plain click applies the color without changing the order.",
  },
  "lightcraft-blink-compare": {
    intro:
      "Blink compare alternates your Select and Candidate in one pane at the same pan and zoom, so small differences catch your eye.",
    heading: "Judge focus at 100% while the shots alternate", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Choose View → Zoom 100% (or double-click the photo) and watch one fine edge. If the two versions differ in color, such as a black-and-white copy, judge the edge by its crispness rather than the color shift.",
  },
  "lightcraft-focus-peaking": {
    intro:
      "Focus peaking draws amber marks over the sharpest edges of a photo in the Loupe, so you can see where to check focus.",
    heading: "Compare two takes without counting amber", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Because each photo is judged against its own sharpest edges, even a soft take can light up with amber. Use the marks to find the same edge in both shots, then zoom to 100% to judge which one is truly crisp.",
  },
  "opendaw-strip-silence": {
    intro:
      "Cut quiet gaps out of a recording while keeping each remaining clip at its original position on the timeline.",
    heading: "Keep the start of a vocal phrase", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Play the result with the rest of your mix right after applying. If a soft consonant got clipped or an edit clicks, Undo restores the original region in one step so you can retry with a gentler cut without re-recording.",
  },
  "photocraft-smooth-brush": {
    intro:
      "Smooth brush rounds out the bends in quick freehand strokes, especially with a small brush.",
    heading: "Trace the curve of the coast", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Smoothing shows most on quick curves drawn with a small hard brush. Try 10% smoothing, and Undo the stroke if it strays from the shape you’re tracing.",
  },
  "photocraft-check-fringes": {
    intro:
      "Check fringes previews a cutout on dark and light mattes and outlines edge halos, so you can inspect them before clicking OK.",
    heading: "Trim a halo you want gone", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Use Next to find a light halo and trim the edge with the − brush. If you remove too much, switch to + and paint it back.",
  },
  "svgedit-merge-shades": {
    intro:
      "**Group nearly identical solid fills in an SVG** and choose which groups should share a color.",
    heading: "Preserve a button’s hover color", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If the darker blue on a button marks its hover state, skip that group of blues. You can still merge the nearly identical grays used for borders across the rest of the drawing.",
  },
  "univer-compare-sheets": {
    intro:
      "A comparison sheet shows which values changed even when the rows moved.",
    heading: "Check a revised stock count", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Match rows by a code such as the SKU below, so a count that drops to zero still shows up against the right product, even if its row has moved.",
    sample: "SKU\tCount\nP10\t15\nP11\t6\nP12\t8",
  },
  "univer-formula-auditor": {
    intro:
      "A sidebar breaks a formula into smaller calculations and shows how the cells connect.",
    heading: "Find the missing delivery fee", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A total can look plausible and still leave something out. In the sample order below, tracing D2 shows that the formula never reads the delivery fee in C2. Use =A2*B2+C2 to include it.",
    sample: "Quantity\tUnit price\tDelivery\tTotal\n3\t20\t8\t=A2*B2",
  },
  "univer-match-names": {
    intro:
      "Name matching pairs likely spelling variants and flags close calls for review.",
    heading: "Which branch sent the invoice?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Check close calls against something besides the name. In this sample, Apex Logistics could be the East or West branch, so the shipping address on an invoice would settle it.",
    sample:
      "Billing\tDirectory\nAcme, Inc.\tACME Incorporated\nNorthstar Health, LLC\tNorthstar Healthcare\nApex Logistics\tApex Logistics East\nZephyr Quantum Labs\tApex Logistics West\n\tBlue Ridge Timber",
  },
  "univer-split-rows": {
    intro:
      "Each item in a list gets its own row with the surrounding details copied over.",
    heading: "Make a packing list for two classrooms", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Each item gets its own row, labeled with its room, and stray extra commas don’t leave empty rows on your packing list.",
    sample: "Room\tSupplies\nOak\tpencils, , paper, glue\nElm\tmarkers, tape",
  },
  "univer-unpivot-columns": {
    intro:
      "Unpivot turns column headings into labels beside the values they describe.",
    heading: "Count attendees by workshop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "With Studio as the identifier, the workshop headings in this sample become one column you can filter or total. South’s blank Pottery cell adds no row.",
    sample:
      "Studio\tDrawing\tPottery\tPrinting\nNorth\t12\t8\t6\nSouth\t7\t\t9",
  },
  "zed-compare-syntax": {
    intro:
      "Syntax comparison highlights code changes inside a file that’s been reformatted.",
    heading: "Spot a change to free shipping", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A change from >= to > is easy to miss once a file has been reformatted. In the function below, it would stop an order of exactly $50 from shipping free, and syntax comparison highlights that operator.",
    language: "typescript",
    sample:
      "export function shipsFree(subtotal: number) {\n  return subtotal >= 50\n}",
  },
  "zed-open-workspace": {
    intro:
      "Open the local folders from a VS Code workspace together in Zed. Remote folders, settings and tasks stay behind.",
    heading: "Open a book alongside its illustrations", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Save the sample as book.code-workspace beside your chapters and artwork folders. Open it in Zed to work on the text and illustrations together. If you move the workspace file, update the paths to point to the folders from its new location.",
    language: "json",
    sample:
      '{\n  "folders": [\n    { "path": "chapters" },\n    { "path": "artwork" }\n  ]\n}',
  },
  "zen-snooze-tabs": {
    intro:
      "Set a time for a tab to reopen, then take it out of your current window.",
    heading: "What if Zen is closed at wake-up time?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "An overdue tab is scheduled to reopen when Zen next starts. Zen first tries to restore the closed tab with its workspace. If the session is gone, it opens the saved URL in a regular window. Save unfinished form entries before snoozing.",
  },
  "openpencil-merge-shades": {
    intro:
      "Merge shades cleans up small color differences across solid fills and outlines in one edit.",
    heading: "Keep a disabled icon faint", // i18n-ignore: English exercise, gated by modExample.
    example:
      "The most common shade wins, and shades are grouped by opacity, so a disabled icon with a half-opaque fill isn’t merged with your solid icons and stays faint.",
  },
  "openpencil-preview-breakpoints": {
    intro:
      "See one auto-layout frame at phone, tablet and desktop widths side by side, without making a copy for each size.",
    heading: "What if the phone cuts off a row?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A row that’s wider than the phone preview gets cut off. Turn on wrapping in its auto layout settings, then check that the items stack at 390 pixels.",
  },
  "openpencil-remap-fonts": {
    intro:
      "Remap fonts lets you choose a replacement for each weight when you switch typefaces.",
    heading: "Will the headline still fit?", // i18n-copy-ignore: i18n-ignore English exercise gated by modExample.
    example:
      "Wider letters can push a headline onto an extra line. Select just the title and try the new font there before you change the whole page.",
  },
  "openpencil-simulate-colorblindness": {
    intro:
      "Switch between four color vision simulations while keeping your original artwork and exports unchanged.",
    heading: "Do your key colors still stand out?", // i18n-copy-ignore: i18n-ignore English exercise gated by modExample.
    example:
      "Colors that carry meaning, such as red and green, can look much closer in a simulation. If two shapes blend together, make one lighter or add an outline, and compare again.",
  },
  "openpencil-spacing-guides": {
    intro:
      "Compare gaps measures the empty space between layers in a row or column, even when you placed them by hand.",
    heading: "Fix two gaps with one move", // i18n-ignore: English exercise, gated by modExample.
    example:
      "To even out the gaps on both sides of a layer, move it toward the wider gap by half the difference. The layers on either side stay put.",
  },
  "openpencil-stress-test-text": {
    intro:
      "Stress test text expands words in a temporary copy while preserving prices and line breaks.",
    heading: "Check a price next to a longer label", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Longer labels grow while prices stay the same, so check rows where the two share a line. If they overlap, give the price its own column and leave room for the label to wrap.",
  },
  "ghostty-tag-agent": {
    intro: "Ask about a terminal error without leaving the prompt.",
    heading: "Read the command before running it", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Nothing runs until you press Return, so read the suggestion first. If it isn’t what you want, press Command-R and say what to change, such as using a different port.",
  },
  "ghostty-toggle-tabs": {
    intro:
      "A keyboard shortcut switches between the two tabs you used most recently in a window.",
    heading: "Switch between tests and server logs", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Use it when you go back and forth between two tabs, such as server logs and a test runner. One press takes you to the other, and the next brings you back.",
  },
  "vscode-canvas": {
    intro:
      "Canvas spreads your open tabs across a zoomable workspace. Each card is an editor.",
    heading: "Change a shared style", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Keep a component beside the stylesheet it imports, so you can change a shared style and read the markup it affects without switching tabs. Save each file as usual.",
  },
  "vscode-peel-stack": {
    heading: "Go through a branch one commit at a time", // i18n-ignore: English exercise, gated by modExample.
    example:
      "In your project folder, run Git: Peel the Stack on main..HEAD to turn each commit along first-parent history into a layer, then click any commit to inspect it on its own.",
  },
  "squoosh-crop-freely": {
    intro:
      "Crop freely lets you frame the part of a photo you want to keep, then compare two compression settings on exactly that area.",
    heading: "Loosen a crop you already applied", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If the crop turns out too tight, click Crop again. The full photo returns with your frame on it, so you can pull an edge outward to bring back more of the sky. Click Apply once more, then compare both sides.",
  },
  "squoosh-presets": {
    intro:
      "A menu beside Compress sets the format, quality and palette for a common job, so you don’t have to know which encoder suits a banner.",
    heading: "Why is the avatar still so large?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A preset doesn’t change the picture’s dimensions, so a wide photo stays wide after you pick Avatar. Turn on Resize and set the width you need. It stays the same when you switch recipes. For a flat logo, try Tiny PNG to shrink the color palette.",
  },
  "openslide-print-handouts": {
    intro:
      "Turn a slide deck into A4 handouts with lined space for notes beside each slide.",
    heading: "Plan the print run for a workshop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Each page holds three slides, so divide your slide count by three, round up and multiply by the number of copies to get your page count. Printing on both sides uses about half the paper.",
  },
};

export function modExample(id: Mod["id"], locale: string) {
  return locale === "en-US" ? examples[id] : undefined;
}

/** The sample that belongs to the steps, on English and translated pages alike. */
export function stepsSample(id: Mod["id"]) {
  const example = examples[id];
  return example?.sampleInSteps ? example.sample : undefined;
}

/** The sample that belongs to the English exercise. */
export function exerciseSample({ sample, sampleInSteps }: ModExample) {
  return sampleInSteps ? undefined : sample;
}
