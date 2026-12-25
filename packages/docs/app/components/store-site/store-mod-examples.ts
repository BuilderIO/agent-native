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
      "In the picture, Everyday Card reports -2,138.67, but its transactions add up to -2,106.67. The gap is 32.00, so look for a missing or extra entry of that amount in YNAB before you import the file.",
  },
  "actual-budget-find-repeats": {
    intro:
      "Filter an account down to payments and deposits that may have been entered twice.",
    heading: "Decide which entry to keep", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Two cinema payments of 32.00 on the same day could be a repeat or two real visits. In the picture, only one has a note, so check your receipts or bank statement before you delete the other. The mod never merges or deletes anything. Remove the filter to see the whole account again.",
  },
  "appflowy-export-markdown": {
    intro:
      "Export a page, space or workspace as editable Markdown files that preserve the nesting of your notes.",
    heading: "Give a teammate a release plan they can edit", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Export a release plan with a page for each milestone. Your teammate can edit the checklists in any text editor, and your original pages stay in AppFlowy.",
  },
  "vscode-live-component": {
    heading: "Try a different corner radius", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Drag the number in a button’s border radius until the corners look right. Press Escape during the drag to keep the original value.",
  },
  "vscode-agent-workbench": {
    heading: "Turn the look off", // i18n-ignore: English exercise, gated by modExample.
    example:
      "In Settings, search for @id:workbench.agentWorkbench and clear Workbench: Agent Workbench. VS Code’s standard look and settings come back without a rebuild. Pane sizes, open panes and the current chat’s agent can stay as they are.",
  },
  "vscode-code-move": {
    heading: "Find the line that changed on the way", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Say you move a long function to a new file and fix one condition in it. Press Option-F7. Runs of ten or more code lines that stayed the same fold away, and the condition is still there to read in both files.",
  },
  "vscode-pr-map": {
    heading: "Look over your own branch", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Open your project folder and enter main...HEAD. Click a file on the map, fix a line in the diff and save. With no other changes to that file, you’re editing the real one.",
  },
  "vscode-peel-stack": {
    heading: "Go through a branch one commit at a time", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Open your project folder and enter main..HEAD. Each commit becomes a layer. Click one to see its own changes, including lines that a later commit replaced.",
  },
  "code-server-modern-workbench": {
    intro:
      "Select some code and press Cmd+K, or Ctrl+K on Windows and Linux, to ask an agent about it without leaving the editor.",
    heading: "Use another Cmd+K shortcut on selected code", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Say you want to comment out lines 22–28 with Cmd+K, then Cmd+C. The first shortcut opens the question box. Leave it empty and press Cmd+C: the box closes and your shortcut runs. Use Ctrl in place of Cmd on Windows and Linux. With nothing selected, the question box never opens.",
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
  "excalidraw-code-window": {
    intro:
      "Put a short piece of code in its own window on the board. It gets syntax colors and stays editable, right next to your boxes and arrows.",
    heading: "Match the window to a Python script", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Select the window and find Code Window in the panel on the left. Change TypeScript to Python, and a title that still says app.ts becomes main.py. Switch Code theme from Dark to Light for a handout that will be printed. If a long line wraps, drag the window wider. The language list also has JavaScript, Rust, JSON, Bash and CSS.",
  },
  "excalidraw-dark": {
    intro:
      "Fixed Dark Mode follows Desktop’s theme with a true black canvas, keeps photos true to color and shows matching color codes in the picker.",
    heading: "Check a color before you share the board", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Open the menu, find Canvas background and click the current color. In dark mode, the Hex code field shows the color as it looks in the dark, so a white canvas should read 000000. You can also type a short code such as f00 or a name such as red. Very bright colors come out a little deeper in the dark, and the field shows that once you leave it. Then switch Desktop to light and check the board there too.",
  },
  "excalidraw-export-grid": {
    intro:
      "Include the background grid when you export a drawing or copy it as an image.",
    heading: "Give a floor plan a scale", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Draw a desk four squares wide and add a key that says “One square = 30 cm.” With the grid in the exported image, anyone reading the plan can see that the desk needs 120 cm of wall space.",
  },
  "excalidraw-highlight-words": {
    intro: "Add a background color to a few words inside an editable text box.",
    heading: "Make the deadline easy to spot", // i18n-ignore: English exercise, gated by modExample.
    example:
      "In “Send the final drawings by Friday at noon,” highlight “Friday at noon” in yellow. The highlight stays with the deadline as you edit the sentence or resize the text box.",
  },
  "excalidraw-insert-equation": {
    intro:
      "Insert equation turns LaTeX you type into a sharp equation on your board, one you can reopen and edit later.",
    heading: "Turn it into the variance formula", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Right-click the formula and choose Edit equation. Replace the text with \\sigma^2 = \\frac{1}{N}\\sum_{i=1}^{N}(x_i - \\mu)^2 and click Apply. If you see “Check the LaTeX and try again.”, look for a missing brace or a stray dollar sign. Undo brings back the previous formula.",
    language: "latex",
    sample: "\\sigma = \\sqrt{\\frac{1}{N}\\sum_{i=1}^{N}(x_i - \\mu)^2}",
    sampleInSteps: true,
  },
  "excalidraw-paste-table": {
    intro:
      "The grid is made of editable shapes and labels. You can move it as a group, ungroup it to rearrange cells, or keep editing it after removing the mod.",
    heading: "Try it with a release plan", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Paste the table beside your roadmap. If Mobile search slips to May 12, edit the date directly on the canvas. If you don’t see Table when you paste, use a rectangular range with at most 1,000 cells.",
    sample:
      "Workstream\tOwner\tMilestone\tStatus\nOnboarding\tMina\tMay 06\tIn review\nMobile search\tLeon\tMay 09\tIn progress\nReporting\tAri\tMay 14\tReady\nHelp center\tNoor\tMay 21\tPlanned",
  },
  "excalidraw-run-diagram": {
    intro:
      "Run diagram sends a pulse along your arrows, so you can see which steps a request reaches and where its path splits.",
    heading: "Follow a retry loop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Draw a decision with one arrow to the next step and another back to an earlier one. Select the first shape and press play. The pulse takes both arrows, but each shape passes it on only once, so the run ends instead of circling. An arrow whose tip isn’t attached to a shape ends in a spark.",
  },
  "excalidraw-select-branch": {
    intro:
      "Select branch picks up a box together with the boxes its attached arrows lead to, so you can recolor or move that part of a flowchart at once.",
    heading: "When Select branch is missing from the menu", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Right-click Sunset walk and the option isn’t there, because no arrow starts at that box. Try Cannon Beach, one step up. If it still doesn’t appear, check that only one box is selected and that both ends of its arrow are attached. The arrow and the next box must be unlocked, with no second arrow pointing to that box.",
  },
  "excalidraw-slides": {
    intro:
      "Turn the frames on your board into slides and step through them one at a time, with the toolbars out of the way.",
    heading: "Why does the last stop come up first?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Until you sort them, slides follow the order you drew the frames, so a final stop drawn first opens the show. Open Slides in the sidebar and choose Sort left to right. The frames stay where they are on the board. A frame you add later goes to the end, so sort again if it belongs earlier.",
  },
  "excalidraw-tidy-diagram": {
    intro:
      "Arrange connected shapes in rows while keeping their arrows attached.",
    heading: "Why did one shape stay put?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If a shape stays behind, its arrow may only touch the edge of the box. Undo the layout, drag the end of the arrow until it snaps to the shape, then choose Tidy diagram again.",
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
      "If a list has three 8-pixel gaps and one 16-pixel gap, the wider gap appears in red. With two gaps of each size, neither size is more common, so all four measurements stay neutral.",
  },
  "figcraft-export-presets": {
    intro:
      "Add 1x, 2x and 3x PNG export settings together from one Presets menu, which also offers SVG and WebP 2x.",
    heading: "Keep a renamed export beside the set", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Say your 1x row has the suffix _print. Choosing PNG 1x, 2x, 3x leaves it alone and adds plain 1x, 2x and 3x rows, four in total. Choose the set again and only _print remains. If you meant _print to be your 1x file, remove the extra plain row with its minus button.",
  },
  "figcraft-merge-shades": {
    intro:
      "Merge shades lets you choose which color to keep in each group of similar swatches.",
    heading: "Keep an intentional color difference", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Suppose your dashboard has two almost identical grays for dividers and two subtly different greens for map regions. Uncheck the green group and merge the grays. The dividers now share a color, and the map keeps both greens. One Undo restores the old divider colors.",
  },
  "figcraft-explode-layers": {
    intro:
      "Spread out the layers of the current frame in 3D without changing the document.",
    heading: "Look behind a label", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If a label covers an icon, tilt the frame until you can see the gap between them. Select the icon in the separated view.",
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
      "Longer translations of “Continue to payment” can crowd the Back button. Press Escape to dismiss the temporary copy, then try stacking the buttons in the original layout.",
  },
  "zed-test-screenshot": {
    intro: "See what changed on the page without leaving the test.",
    heading: "Find a missing button", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A test compares your shop’s product page with a saved picture. Remove the Buy now button and run the test. Drag across the picture under the failing line until you find the gap, then put the button back and run the test again.",
  },
  "ghostty-tag-agent": {
    intro: "Ask about a terminal error without leaving the prompt.",
    heading: "Read the command before running it", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Your dev server can’t use port 3000. Ask @claude to change the port, then press Command-R and ask for 3002 instead. Check the new command before you press Return.",
  },
  "figcraft-swatch-pinning": {
    intro:
      "Pin the colors you keep reaching for, and they lead the color picker’s swatch grid in every file you open.",
    heading: "Move your main color to the front", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Your pins read teal, indigo, red, but indigo 6366F1 is now the main brand color. Shift+click its pin and the order becomes indigo, teal, red. A plain click would only apply it. The grid holds 24 pins, so pinning a 25th drops the last one.",
  },
  "ghostty-toggle-tabs": {
    intro:
      "A keyboard shortcut switches between the two tabs you used most recently in a window.",
    heading: "Switch between tests and server logs", // i18n-ignore: English exercise, gated by modExample.
    example:
      "With your server logs open, switch to the terminal where you run tests. Use the shortcut to look back at the logs after a failed test, then press it again to return to the test runner.",
  },
  "hyperframes-linked-narration": {
    intro:
      "Replace a spoken line and its caption together, with one Undo for both.",
    heading: "Fit a correction between two cues", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Suppose a line starts at 00:12 and the next one starts at 00:15. A four-second take would overlap the next cue by a second. Trim the lead-in or record a shorter line, then listen across the transition to catch a clipped final word.",
  },
  "lightcraft-blink-compare": {
    intro:
      "Blink compare alternates your Select and Candidate in one pane at the same pan and zoom, so small differences catch your eye.",
    heading: "Judge focus at 100% while the shots alternate", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Choose View → Zoom 100% and watch one rocky edge. If it looks soft in only one of the shots, the label tells you which one. The Select here is a black-and-white copy of the same photo. Judge the edge by its detail, because the shots also differ in color.",
  },
  "lightcraft-focus-peaking": {
    intro:
      "Focus peaking draws amber marks over the sharpest edges of a photo in the Loupe, so you can see where to check focus.",
    heading: "Compare two takes without counting amber", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A softer take can still light up, because each photo is marked against its own edges, up to about 8% of the frame. Choose View → Zoom 100% and compare the same ridge in both takes. “No sharp edges found” means nothing in that frame was sharp enough to mark.",
  },
  "opendaw-strip-silence": {
    intro:
      "Cut quiet gaps out of a recording while keeping each remaining clip at its original position on the timeline.",
    heading: "Keep the start of a vocal phrase", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Listen to the vocal and drum tracks together. If the first consonant sounds clipped, lower the threshold to keep more of the quiet sound at the start of each phrase.",
  },
  "openpencil-merge-shades": {
    intro:
      "Merge shades cleans up small color differences across solid fills and outlines in one edit.",
    heading: "Keep a disabled icon faint", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Most of your toolbar icons use #404040, but a few use #414141. Merge the two shades to make the toolbar consistent. A disabled icon at 50% opacity keeps its lighter appearance.",
  },
  "openpencil-preview-breakpoints": {
    intro:
      "See one auto-layout frame at phone, tablet and desktop widths side by side, without making a copy for each size.",
    heading: "What if the phone cuts off a row?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Four cards that are each 300 pixels wide need at least 1,200 pixels, so a row that can’t wrap won’t fit in 390. Press Escape, turn on wrapping in that row’s auto layout settings and preview again. If Preview breakpoints is grayed out, check that you’ve selected a single frame and that it uses auto layout.",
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
  "vscode-canvas": {
    intro:
      "Canvas spreads your open tabs across a zoomable workspace. Each card is an editor.",
    heading: "Change a shared style", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Open a component and the stylesheet it imports. Follow the line to the stylesheet and edit a rule. Return to tabs with the same unsaved edits and undo history.",
  },
  "openpencil-spacing-guides": {
    intro:
      "Compare gaps measures the empty space between layers in a row or column, even when you placed them by hand.",
    heading: "Fix two gaps with one move", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If the gaps on either side of a card measure 12 and 28 pixels, move the card 8 pixels toward the wider gap. Both gaps now measure 20 pixels, and the outer cards stay put.",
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
    heading: "Find a part number in a scanned PDF", // i18n-ignore: English exercise, gated by modExample.
    example:
      "A packing slip shows B104, but searching for it finds nothing. Compare the scanned number with the searchable text. If the scan read the digit 1 as a capital I, correct the text so you can find the part by number.",
  },
  "pdfcraft-find-blanks": {
    intro:
      "Review blank backs from a double-sided scan before discarding any pages.",
    heading: "Keep the signed back of a form", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If a page marked as blank has faint initials on the back, Command-click its thumbnail on Mac or Ctrl-click it on Windows to keep it. Delete the remaining blank pages together.",
  },
  "photocraft-smooth-brush": {
    intro:
      "Smooth brush rounds out the bends in quick freehand strokes, especially with a small brush.",
    heading: "Trace the curve of the coast", // i18n-ignore: English exercise, gated by modExample.
    example:
      "With a small hard brush at 10% smoothing, draw a quick curve along the coast. Undo the stroke, then redo it. Draw a slower curve beside it to compare the shapes. Switch to the Pencil and try the same motion to see its straight joins.",
  },
  "photocraft-check-fringes": {
    intro:
      "Check fringes previews a cutout on dark and light mattes and outlines edge halos, so you can inspect them before clicking OK.",
    heading: "Trim a halo you want gone", // i18n-ignore: English exercise, gated by modExample.
    example:
      "The list shows six of the 24 regions, and Next takes you through the rest. Click “Light halo · 1140 px”, pick the paintbrush, third from the top on the left, and the − button beside Size. Paint along that edge, then check whether the region is still listed. If you trim too much, switch to + and paint it back.",
  },
  "photocraft-darkroom": {
    intro:
      "A dark workspace gives the photo more room by floating the Layers and Color Adjustments panels over the canvas.",
    heading: "Compare workspaces without changing the photo", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Use Darkroom when you need to see more of a wide landscape. Move the floating panels away from the horizon as you edit, then switch back to Essentials to dock them again. Your adjustments stay in place.",
  },
  "photocraft-history-wipe": {
    intro:
      "Pin an earlier state from the History panel and drag a divider across the canvas to compare it with the picture as it is now.",
    heading: "Find the edit that went too far", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Say you brightened a photo, sharpened it and then raised the contrast, and now the sky looks harsh. Pin the original, then choose the sharpening step from the same list. The divider stays where it is while the left side changes. If the sky still looks fine there, the contrast is to blame. Press Escape and undo that one step.",
  },
  "photocraft-separate-texture": {
    intro:
      "Frequency separation puts fine detail and broad areas of color on two editable layers above the original photo.",
    heading: "Even out a patch of color without smoothing the peel", // i18n-ignore: English exercise, gated by modExample.
    example:
      "To brighten a shadow on an orange, edit the Tone layer and leave Texture alone. The dimples in the peel stay visible. If the outline of the fruit appears in the Texture preview, try a smaller radius.",
  },
  "squoosh-crop-freely": {
    intro:
      "Crop freely lets you frame the part of a photo you want to keep, then compare two compression settings on exactly that area.",
    heading: "Loosen a crop you already applied", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If the crop turns out too tight, click Crop again. The full photo returns with your frame on it, so you can pull an edge outward to bring back more of the sky. Click Apply once more, then compare both sides. To start over with the whole photo, click Reset and then Apply.",
  },
  "squoosh-limit-size": {
    intro:
      "Fit adjusts image quality to meet a file size limit with MozJPEG, lossy WebP or lossy AVIF.",
    heading: "Compare two formats under the same upload limit", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Set MozJPEG on one side and lossy WebP on the other. Enter 200 KB on both sides because each has its own target. Compare the edges of small lettering at the same zoom. For a form with a strict byte limit, 200 KB here means 200,000 bytes.",
  },
  "squoosh-presets": {
    intro:
      "A menu beside Compress sets the format, quality and palette for a common job, so you don’t have to know which encoder suits a banner.",
    heading: "Why is the avatar still so large?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Recipes leave the picture’s dimensions alone, so a wide photo stays just as wide with Avatar. Turn on Resize and enter a width of 400, then choose Avatar. Your resize settings stay in place when you switch recipes. For a flat logo, try Tiny PNG, which reduces the image to 256 colors.",
  },
  "svgedit-merge-shades": {
    intro:
      "Group nearly identical solid fills in an SVG and choose which groups should share a color.",
    heading: "Preserve a button’s hover color", // i18n-ignore: English exercise, gated by modExample.
    example:
      "If the darker blue on a button marks its hover state, skip that group of blues. You can still merge the nearly identical grays used for borders across the rest of the drawing.",
  },
  "univer-compare-sheets": {
    intro:
      "A comparison sheet shows which values changed even when the rows moved.",
    heading: "Check a revised stock count", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Paste the table into two sheets. In the second, put P12 first and change its count from 8 to 0. Compare by SKU to see that P12 sold out, even though it moved to another row.",
    sample: "SKU\tCount\nP10\t15\nP11\t6\nP12\t8",
  },
  "univer-formula-auditor": {
    intro:
      "A sidebar breaks a formula into smaller calculations and shows how the cells connect.",
    heading: "Find the missing delivery fee", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Paste the order into A1. Three lamps at $20 each plus $8 for delivery cost $68, but D2 shows $60. Trace D2 to see that the formula skips the delivery fee in C2. Change it to =A2*B2+C2 to include delivery.",
    sample: "Quantity\tUnit price\tDelivery\tTotal\n3\t20\t8\t=A2*B2",
  },
  "univer-match-names": {
    intro:
      "Name matching pairs likely spelling variants and flags close calls for review.",
    heading: "Which branch sent the invoice?", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Compare Billing with Directory. Acme, Inc. matches ACME Incorporated, but Apex Logistics could refer to either branch. Use the shipping address on the invoice to decide between East and West.",
    sample:
      "Billing\tDirectory\nAcme, Inc.\tACME Incorporated\nNorthstar Health, LLC\tNorthstar Healthcare\nApex Logistics\tApex Logistics East\nZephyr Quantum Labs\tApex Logistics West\n\tBlue Ridge Timber",
  },
  "univer-split-rows": {
    intro:
      "Each item in a list gets its own row with the surrounding details copied over.",
    heading: "Make a packing list for two classrooms", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Split Supplies at each comma. Oak gets three rows and Elm gets two, each labeled with the room name. The extra comma after pencils leaves no empty row on your packing list.",
    sample: "Room\tSupplies\nOak\tpencils, , paper, glue\nElm\tmarkers, tape",
  },
  "univer-unpivot-columns": {
    intro:
      "Unpivot turns column headings into labels beside the values they describe.",
    heading: "Count attendees by workshop", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Keep Studio as the identifier and name the new columns Workshop and Attendance. Filter the five rows by Drawing to see the 12 attendees from North and 7 from South. South’s blank Pottery entry drops out.",
    sample:
      "Studio\tDrawing\tPottery\tPrinting\nNorth\t12\t8\t6\nSouth\t7\t\t9",
  },
  "vectorcraft-compare-gaps": {
    intro:
      "Compare gaps marks the spacing that stands out in a selected row or column and shows its size beside the typical one.",
    heading: "Close the space, then measure again", // i18n-ignore: English exercise, gated by modExample.
    example:
      "The 48 px gap needs to lose 24 px. Select the two badges to its right and lower X by 24, taking the row from 912 to 888 px wide. Select all six and run Compare Gaps again. It should report “Gaps are even: 24 px”. Otherwise, recheck the X value.",
  },
  "vectorcraft-flag-fractional-edges": {
    intro:
      "Flag fractional edges outlines shapes whose edges fall between whole pixels at your export scale, so you can fix them before exporting.",
    heading: "Nudge Cafe onto the pixel grid", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Cafe reads “left, right 0.5 px”. Select it, add 0.5 to X in Properties and run the command again. With only that shape selected, it should report “No fractional edges at 1x”. Then deselect everything and run the command once more. Two shapes should be left on the list.",
  },
  "zed-compare-syntax": {
    intro:
      "Syntax comparison highlights code changes inside a file that’s been reformatted.",
    heading: "Spot a change to free shipping", // i18n-ignore: English exercise, gated by modExample.
    example:
      "Save and commit the sample, then change >= to > and reformat the file. Syntax comparison highlights the operator change. An order of exactly $50 no longer qualifies for free shipping.",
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
