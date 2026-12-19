import type { Mod } from "./store-mods-data";

export type ModExample = {
  intro: string;
  heading: string;
  example: string;
  sample?: string;
  language?: "typescript" | "json";
};

const examples: Partial<Record<Mod["id"], ModExample>> = {
  "appflowy-export-markdown": {
    intro:
      "Export a page, space or workspace as editable Markdown files that preserve the nesting of your notes.",
    heading: "Give a teammate a release plan they can edit", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Start with a Release plan page and a child page called Rollback. The export gives each document its own Markdown file. Open the nested Rollback file in a text editor and change a checklist item. The original checklist in AppFlowy stays as it was.",
  },
  "code-server-vertical-tabs": {
    intro: "A searchable sidebar lists open files by editor group.",
    heading: "Find the tests you already have open", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Open cart.test.ts and cart.ts on the left, then tax.test.ts on the right. Filter for .TEST. Both test files should remain visible in their respective groups, even though their names use lowercase letters. Clear the filter to see cart.ts again.",
  },
  "dbeaver-copy-mermaid": {
    intro:
      "Copy Mermaid turns table definitions and foreign keys into an editable relationship diagram.",
    heading: "Decide how much of the schema to show", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Try an orders table whose customer_id references customers.id. With only orders selected, customers appears by name so readers can still see the relationship. Include both tables when a teammate also needs to see which columns hold the customer’s name and email.",
  },
  "excalidraw-export-grid": {
    intro:
      "Include the background grid when you export a drawing or copy it as an image.",
    heading: "Give a floor plan a scale", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Draw a desk four squares wide and label the plan “One square = 30 cm.” Open the exported image outside the editor. A teammate should be able to count four squares across the desk and work out that it’s 120 cm wide.",
  },
  "excalidraw-highlight-words": {
    intro: "Add a background color to a few words inside an editable text box.",
    heading: "Make the deadline easy to spot", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Write “Send the final drawings by Friday at noon so the team can sign off.” Highlight just “Friday at noon” in yellow. Now add a few words before the deadline and narrow the box. The highlight should follow the words as they wrap.",
  },
  "excalidraw-paste-table": {
    intro:
      "The grid is made of editable shapes and labels. You can move it as a group, ungroup it to rearrange cells, or keep editing it after removing the mod.",
    heading: "Try it with a release plan", // i18n-ignore: English exercise, gated by modExample.
    example:
      "After pasting, change the Mobile search milestone from May 09 to May 12. Drag the grid beside your roadmap and check that Leon stays on the same row. If the Table option doesn’t appear, check that every row has the same number of cells and that the range contains at most 1,000 cells.",
    sample:
      "Workstream\tOwner\tMilestone\tStatus\nOnboarding\tMina\tMay 06\tIn review\nMobile search\tLeon\tMay 09\tIn progress\nReporting\tAri\tMay 14\tReady\nHelp center\tNoor\tMay 21\tPlanned",
  },
  "excalidraw-tidy-diagram": {
    intro:
      "Arrange connected shapes in rows while keeping their arrows attached.",
    heading: "Keep a note out of the flow", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Draw a request that branches into two checks, Cache and Auth. Connect both checks to Queue. Lock a note beside the diagram, then tidy the flow. Follow both paths into Queue. If a box ends up on its own, undo the layout and check that the arrow snaps to the box instead of merely touching its edge.",
  },
  "figcraft-classic-tools": {
    intro:
      "Classic UI moves the floating tools into a fixed bar above the canvas.",
    heading: "Keep tools in reach when the canvas is crowded", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Select a layer near the bottom of a phone layout, then switch to Classic UI. The fixed toolbar leaves the bottom edge clear while you adjust the layer. On a narrow display, close a sidebar or widen the window if the compact toolbar remains.",
  },
  "figcraft-compare-gaps": {
    intro:
      "Compare gaps shows the space between neighboring layers and marks exceptions in red when most gaps match.",
    heading: "Why are none of the numbers red?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Stack five list items with gaps of 8, 8, 16 and 16 pixels. Both sizes occur twice, so the measurements stay neutral. Change one 16-pixel gap to 8 and check again. The remaining 16-pixel gap now stands out in red.",
  },
  "figcraft-merge-shades": {
    intro:
      "Merge shades lets you choose which color to keep in each group of similar swatches.",
    heading: "Keep an intentional color difference", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Suppose your dashboard has two almost identical grays for dividers and two subtly different greens for map regions. Uncheck the green group and merge the grays. The dividers now share a color, and the map keeps both greens. One Undo restores the old divider colors.",
  },
  "figcraft-simulate-colorblindness": {
    intro:
      "Four color vision modes show how the same design can look when certain colors are hard to tell apart.",
    heading: "Can you tell which payments failed?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Try Achromatopsia on a payment list that uses green and red dots for paid and failed transactions. Cover the legend and find the failed payments. If you have to guess, give failed payments an exclamation mark and repeat the check.",
  },
  "figcraft-stress-test-text": {
    intro:
      "Stress test text makes a temporary version of a frame with longer labels so you can spot layout problems early.",
    heading: "Leave room for a second button", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Put “Continue to payment” and “Back” side by side. Check the space between them as the labels grow. If they touch, dismiss the copy with Escape and try stacking the buttons in the original. Run the test again to see how much vertical space they need.",
  },
  "ghostty-toggle-tabs": {
    intro:
      "A keyboard shortcut switches between the two tabs you used most recently in a window.",
    heading: "Change which terminals you switch between", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Put a server in tab 1, a database console in tab 2 and a test runner in tab 3. Visit them in that order. The shortcut should take you from tests to the database. Select tab 1 now and the next jump should return to the database.",
  },
  "hyperframes-linked-narration": {
    intro:
      "Replace a spoken line and its caption together, with one Undo for both.",
    heading: "Fit a correction between two cues", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Suppose a line starts at 00:12 and the next one starts at 00:15. A four-second take would overlap the next cue by a second. Trim the lead-in or record a shorter line, then listen across the transition to catch a clipped final word.",
  },
  "opendaw-strip-silence": {
    intro:
      "Cut quiet gaps out of a recording while keeping each remaining clip at its original position on the timeline.",
    heading: "Check that a pickup still lands on the beat", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Use a vocal take where the singer comes in just before the drums. Play the edited vocal with the drum track and listen for the first consonant. If the whole take falls below the threshold, Apply stays disabled so you can adjust the cutoff.",
  },
  "openpencil-merge-shades": {
    intro:
      "Merge shades cleans up small color differences across solid fills and outlines in one edit.",
    heading: "Keep a disabled icon faint", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Give two icons a #404040 fill and a third a #414141 fill. Add a fourth with #414141 at 50% fill opacity. After merging, the three opaque icons should use #404040. The disabled icon keeps its original fill because its opacity differs.",
  },
  "openpencil-remap-fonts": {
    intro:
      "Remap fonts lets you choose a replacement for each weight when you switch typefaces.",
    heading: "Try a typeface on one receipt", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Duplicate a receipt and change the typeface on just the copy. Keep the original beside it. Compare the total, the longest item name and the alignment of the prices. Even when the new family has all the same weights, its wider letters can push a price onto another line.",
  },
  "openpencil-simulate-colorblindness": {
    intro:
      "Switch between four color vision simulations while keeping your original artwork and exports unchanged.",
    heading: "Check a calendar without relying on color", // i18n-ignore: English exercise, gated by modExample.
    example:
      "In a booking calendar, make available dates blue and selected dates yellow. Try Tritanopia. Can you find the selected date at a glance? Add a ring around that date and try again in Achromatopsia to see whether the ring alone makes the selection clear.",
  },
  "openpencil-spacing-guides": {
    intro:
      "Compare gaps measures the empty space between layers in a row or column, even when you placed them by hand.",
    heading: "Fix two gaps with one move", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Place three 100-pixel cards at x positions 0, 112 and 240. The gaps read 12 and 28 pixels. Move the middle card 8 pixels to the right, to x = 120. Both gaps should now read 20 pixels, and the outer cards stay put.",
  },
  "openpencil-stress-test-text": {
    intro:
      "Stress test text expands words in a temporary copy while preserving prices and line breaks.",
    heading: "Check a price next to a longer label", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Put “Annual membership” beside “$120” in a narrow checkout row. In the copy, the words grow while the price stays $120. If the label runs into the price, reserve a column for the amount and let the label wrap. Check the row below for overlap.",
  },
  "openslide-print-handouts": {
    intro:
      "Turn a slide deck into A4 handouts with lined space for notes beside each slide.",
    heading: "Plan the print run for a workshop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A ten-slide deck produces four handout pages. The first nine slides fill three pages, and slide ten gets the same eight lines for notes on the last page. For twelve attendees, plan on 48 single-sided sheets or 24 if you print on both sides.",
  },
  "pdfcraft-compare-ocr": {
    intro:
      "Compare a PDF’s searchable text with a fresh local scan and correct individual mismatches while keeping the page image intact.",
    heading: "Check a part number that looks right but won’t turn up in search", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A packing slip shows B104, but searching for it finds nothing. Zoom in on the printed code to check whether the second character is a one or a capital I. After correcting the text, reopen the saved PDF and search for B104 again.",
  },
  "pdfcraft-find-blanks": {
    intro:
      "Review blank backs from a double-sided scan before discarding any pages.",
    heading: "Keep the signed back of a form", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Suppose a six-page scan flags pages 2, 4 and 6, but page 4 has faint initials. Command-click its thumbnail on Mac or Ctrl-click it on Windows to keep it. Confirm that only 2 and 6 remain selected. One Undo restores both pages after deletion.",
  },
  "photocraft-darkroom": {
    intro:
      "A dark workspace gives the photo more room by floating the Layers and Color Adjustments panels over the canvas.",
    heading: "Compare workspaces without changing the photo", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Keep the same photo open and switch back to Essentials. Notice how much of the image fits between the docked panels. Return to Darkroom and compare the edges of the frame with the floating controls in place. Changing layouts leaves your adjustment layers intact.",
  },
  "photocraft-separate-texture": {
    intro:
      "Frequency separation puts fine detail and broad areas of color on two editable layers above the original photo.",
    heading: "Even out a patch of color without smoothing the peel", // i18n-ignore: English exercise, gated by modExample.
    example:
      "On a citrus photo, correct a dark patch on the Tone layer and leave Texture alone. Zoom in and check that the dimples still show. If the fruit’s outline appears in the Texture preview, try a smaller radius before applying the split.",
  },
  "squoosh-limit-size": {
    intro:
      "Fit adjusts image quality to meet a file size limit with MozJPEG, lossy WebP or lossy AVIF.",
    heading: "Compare two formats under the same upload limit", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Set MozJPEG on one side and lossy WebP on the other. Enter 200 KB on both sides because each has its own target. Compare the edges of small lettering at the same zoom. For a form with a strict byte limit, 200 KB here means 200,000 bytes.",
  },
  "svgedit-merge-shades": {
    intro:
      "Group nearly identical solid fills in an SVG and choose which groups should share a color.",
    heading: "Match four blue buttons without losing a hover color", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Give two rectangles the fill #2563EB and the others #2765ED and #2360E6. The four blues group together, with #2563EB as the most common shade. If the darker blue represents a hover state, skip the blue group and merge the other colors separately.",
  },
  "univer-compare-sheets": {
    intro:
      "A comparison sheet shows which values changed even when the rows moved.",
    heading: "Check a revised stock count", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Paste the table into two sheets. On the second sheet, swap the first and last product rows and change the count for P12 from 8 to 0. With SKU as the key, only P12 should show a change. It’s still on the list, just out of stock.",
    sample: "SKU\tCount\nP10\t15\nP11\t6\nP12\t8",
  },
  "univer-formula-auditor": {
    intro:
      "A sidebar breaks a formula into smaller calculations and shows how the cells connect.",
    heading: "Find the missing delivery fee", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Paste the order into A1. Three lamps at $20 each plus $8 for delivery should cost $68, but D2 shows $60. Check which cells feed D2. The delivery fee in C2 is missing from the calculation. Change D2 to =A2*B2+C2 and check the total again.",
    sample: "Quantity\tUnit price\tDelivery\tTotal\n3\t20\t8\t=A2*B2",
  },
  "univer-match-names": {
    intro:
      "Name matching pairs likely spelling variants and flags close calls for review.",
    heading: "Which branch sent the invoice?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Compare the Billing and Directory columns. Acme, Inc. and ACME Incorporated should pair up despite the different endings. Apex Logistics has two equally plausible branches. Look for a shipping address on the invoice before assigning the charge to East or West.",
    sample:
      "Billing\tDirectory\nAcme, Inc.\tACME Incorporated\nNorthstar Health, LLC\tNorthstar Healthcare\nApex Logistics\tApex Logistics East\nZephyr Quantum Labs\tApex Logistics West\n\tBlue Ridge Timber",
  },
  "univer-split-rows": {
    intro:
      "Each item in a list gets its own row with the surrounding details copied over.",
    heading: "Make a packing list for two classrooms", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Split the Supplies column and count the items for each room. You should get three rows for Oak and two for Elm. The extra comma after pencils leaves a gap in the original list, but it won’t produce a blank row.",
    sample: "Room\tSupplies\nOak\tpencils, , paper, glue\nElm\tmarkers, tape",
  },
  "univer-unpivot-columns": {
    intro:
      "Unpivot turns column headings into labels beside the values they describe.",
    heading: "Check attendance across three workshops", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Keep Studio as the identifier and turn the three workshop columns into Workshop and Attendance. You should get five rows. South has no entry for Pottery, so that combination drops out. The two Drawing rows should still add up to 19 attendees.",
    sample:
      "Studio\tDrawing\tPottery\tPrinting\nNorth\t12\t8\t6\nSouth\t7\t\t9",
  },
  "zed-compare-syntax": {
    intro:
      "Syntax comparison highlights code changes inside a file that’s been reformatted.",
    heading: "Spot a change to free shipping", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Start with a committed TypeScript function that returns subtotal >= 50. Reindent the function and change >= to >. The comparison should draw your eye to the operator. Try a subtotal of exactly 50 to see why that one character matters.",
    language: "typescript",
    sample:
      "export function shipsFree(subtotal: number) {\n  return subtotal >= 50\n}",
  },
  "zed-open-workspace": {
    intro:
      "Open the local folders from a VS Code workspace together in Zed. Remote folders, settings and tasks stay behind.",
    heading: "Open a book alongside its illustrations", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Save the sample as book.code-workspace beside two folders named chapters and artwork. Both should appear as project roots. If only one appears, check the folder names against the file. Relative paths start from the directory that contains book.code-workspace.",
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
};

export function modExample(id: Mod["id"], locale: string) {
  return locale === "en-US" ? examples[id] : undefined;
}
