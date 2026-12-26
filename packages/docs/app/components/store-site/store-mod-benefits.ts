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
      "Move the toolbar to the top of the window, with Layers on the left and Design on the right, like Figma’s earlier layout.",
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
      "See what your edits changed without flipping back and forth. An earlier version and your current picture share the canvas, with a divider you drag between them.",
    points: [
      "Compare the same spot in both versions. The two sides stay lined up when you zoom in or move around.",
      "Choose any step or snapshot in the History panel to find the edit that went too far.",
      "Switch to another step and the divider stays where you left it.",
      "Your layers, selection and undo history stay as they are while you compare.",
    ],
    howTo:
      "In the History panel, choose a step, click Pin Wipe and drag the divider. Press Escape to close the comparison.",
  },
  "figcraft-compare-gaps": {
    intro:
      "See exactly where a row or column of cards stops being even. The gap between each pair of neighboring layers is marked in pixels right on the canvas.",
    points: [
      "When most gaps are the same size, the odd ones out turn red, so the one wide gap in a row is obvious at a glance.",
      "Select the frame around the layers and every gap inside it is measured, not just layers picked out one by one.",
      "If no two gaps match, nothing turns red and every measurement stays neutral.",
    ],
    howTo:
      "Select sibling layers, or the frame around them, and choose View → Compare gaps (Alt+Shift+R). Press Escape to hide the measurements.",
  },
  "figcraft-export-presets": {
    intro:
      "Export the same layer or frame at 1x, 2x and 3x together, instead of adding and naming each size by hand.",
    points: [
      "The larger sizes get @2x and @3x suffixes set for you.",
      "SVG and WebP can sit in the same set, and a check mark shows which presets are active.",
      "Choose a checked preset again, or Undo once, to take the whole set back out.",
    ],
    howTo:
      "Select a layer or frame, click + beside Export, then open Presets and choose PNG 1x, 2x, 3x. Click Export to save them.",
  },
  "figcraft-merge-shades": {
    intro:
      "Collapse a pile of near-identical colors into one shade per group, so a file stops carrying five versions of the same gray.",
    points: [
      "Each group starts with its most-used shade selected, and you can pick a different swatch where your design system specifies one.",
      "Leave a group unchecked to keep its colors as they are.",
      "Opacity and blend modes are preserved, and hidden or locked layers, linked styles, color variables and gradients are skipped.",
    ],
    howTo:
      "Select the frame you want to clean up and choose Edit → Merge shades. Review the groups, then click Merge shades. Escape cancels.",
  },
  "figcraft-simulate-colorblindness": {
    intro:
      "Preview a page the way readers with color vision differences may see it, and catch anything that makes sense only by color.",
    points: [
      "Four simulations are available: Protanopia, Deuteranopia, Tritanopia and Achromatopsia, plus Normal for the original colors.",
      "If two chart lines blend together, give them different patterns or label each line directly.",
      "The simulations approximate full severity, and switching modes never adds an undo step.",
    ],
    howTo:
      "Open View → Color vision and choose a simulation. Choose Normal to return to the original palette.",
  },
  "figcraft-explode-layers": {
    intro:
      "Pull a frame’s layers apart in space so you can select the one hidden behind the others, without changing the document.",
    points: [
      "The picked layer and its children stay on top for a moment, and your layer order stays the same.",
      "Inspecting layers adds nothing to Undo, and Escape or Close leaves with your selection.",
      "With no selection, it uses the frame at the center of the canvas or the nearest frame.",
    ],
    howTo:
      "Select something in a frame and press Shift+3 (or Shift+U on keyboard layouts where Shift+3 has another job), or choose View → Explode layers.",
  },
  "figcraft-stress-test-text": {
    intro:
      "See whether a button or label still fits when translation makes it roughly a third longer, before you design the space too tight.",
    points: [
      "A temporary copy beside your frame has accented and repeated letters, so labels come out about 35% longer.",
      "Clipped letters, second lines and spacing changes are easy to spot side by side.",
      "The copy never reaches saved files, exports or undo history, and editing also clears it.",
    ],
    howTo:
      "Select a frame with text and choose Text → Stress test text (Alt+Shift+T). Press Escape to remove the copy.",
  },
  "figcraft-swatch-pinning": {
    intro:
      "Keep your brand colors at the front of every color picker, in every file, instead of hunting them down again.",
    points: [
      "Pinned swatches lead the grid with an outline, ahead of the current, page and recent colors.",
      "Pins stay after you reload and follow you between files.",
      "Up to 24 colors can be pinned, and duplicates are treated as one color.",
    ],
    howTo:
      "Right-click a swatch in the Fill color picker and choose Pin swatch. Right-click a pinned swatch to unpin it.",
  },
  "univer-compare-sheets": {
    intro:
      "See every value that changed between two versions of a sheet, with added and removed rows kept apart from plain price changes.",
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
      "Trace a wrong total back to the first input that went wrong, instead of guessing which cell in the chain to change.",
    points: [
      "The sidebar shows the formula, its result and intermediate calculations, and Precedents and Dependents highlight the cells feeding or using the formula.",
      "Choose any address to follow the calculation across sheets, and edit a value to watch the result update.",
      "Auditing leaves values and formatting untouched. Highlights cover up to 64 references per group on the current sheet, with up to 24 intermediate steps; some expressions have no separate step.",
    ],
    howTo:
      "Select a cell and choose Formulas → Audit formulas, or right-click the cell and choose Audit formulas. Press Esc to clear the highlights.",
  },
  "univer-match-names": {
    intro:
      "Pair the same company across two lists even when the names are spelled differently, and keep the uncertain pairs aside for a human look.",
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
      "Turn a cell holding a whole list of names into one row per person, with the rest of the row repeated beside each name.",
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
      "Turn twelve monthly columns into one clean row per month, with each customer’s details still attached to every row.",
    points: [
      "Columns left of the ones you unpivot stay attached as identifiers by default, and any column can be toggled before you create the sheet.",
      "A live preview shows the shape of the result before anything is written.",
      "The new sheet has a frozen header row and keeps your number formats, the source sheet stays untouched, and one Undo removes the result.",
    ],
    howTo:
      "Select the table and choose Unpivot columns from the context menu. Keep Item as the identifier, check the preview and click Create sheet.",
  },
  "zed-test-screenshot": {
    intro:
      "See what a failed screenshot test actually caught, right under the failing line, instead of opening the expected and actual pictures side by side yourself.",
    points: [
      "Drag across the picture to compare expected and actual, or show only the changed pixels so a missing button stands out.",
      "Fix the page and run the test again, and the picture goes away when it passes.",
      "For Playwright projects with saved reference screenshots. Apple silicon Mac only.",
    ],
    howTo:
      "In a project with Playwright and saved reference screenshots, click the triangle next to a test. If the page has changed, the picture appears under the failing line.",
  },
  "zed-compare-syntax": {
    intro:
      "Read a code diff with the formatting noise taken out, so the one changed calculation is what you actually look at.",
    points: [
      "Indentation, line wraps, quote style, optional semicolons, trailing commas and comment reflows are ignored.",
      "Uses Difftastic when it is installed, and otherwise falls back to a built-in structural comparison for TypeScript, JavaScript, JSON, CSS, HTML and plain text.",
      "Turning the mod off in the Store removes its task, shortcut and helper while keeping your own Zed settings untouched.",
    ],
    howTo:
      "Open a file with local edits and run Compare syntax from Zed’s task runner, or press Option+Shift+Command+D. Changes are reviewed against Git HEAD.",
  },
  "zed-open-workspace": {
    intro:
      "Open a VS Code workspace file once and get every local project folder together in one Zed window.",
    points: [
      "Relative paths, ~/ paths and file:// links are resolved, and duplicate folders are opened only once.",
      "Remote folders, missing paths and VS Code-only settings are skipped, so a mixed workspace still opens its local folders.",
      "Turning the mod off in the Store removes its task, shortcut and helper while keeping your own Zed settings untouched.",
    ],
    howTo:
      "Run Open workspace from Zed’s task runner, or press Option+Shift+Command+O, then choose a .code-workspace file.",
  },
  "code-server-modern-workbench": {
    intro:
      "Ask an agent about the code you are looking at without leaving it, and work in a window with the toolbar above the sidebar.",
    points: [
      "The question box opens right over your selection with a label naming the file and lines, so the agent knows exactly what you mean.",
      "Press Return to send the question to the Agents panel, and Esc closes the box without sending anything.",
    ],
    howTo:
      "Select code and press Cmd+K (Ctrl+K on Windows and Linux). Type your question, check the file and line label, then press Return.",
  },
  "code-server-vertical-tabs": {
    intro:
      "Find the file you already have open from a vertical list in the sidebar, grouped by editor pane, instead of hunting through the editor tabs.",
    points: [
      "Type part of a filename in the filter and only matching open files stay in the list.",
      "Select an entry to jump straight to that file, with its editor group kept visible.",
    ],
    howTo:
      "Open the Tabs view in the sidebar, or toggle it with Option+Shift+V. Type in Filter open tabs to narrow the list, then select a file.",
  },
  "zen-snooze-tabs": {
    intro:
      "Send a research tab away until tomorrow morning and have it back in its workspace when you are ready for it.",
    points: [
      "Choose Tomorrow 9 AM, Next week, or a custom date and time, and the tab leaves your workspace until it is due.",
      "If you need the page sooner, find it in the snoozed list and choose Wake now.",
      "Only an active, unpinned web page can be snoozed, to a time in the future.",
    ],
    howTo:
      "Open Snooze tabs on the page you want to revisit and pick when it should come back.",
  },
  "appflowy-export-markdown": {
    intro:
      "Take a page, a space or the whole workspace out of AppFlowy as ordinary Markdown files you can keep, search and edit anywhere.",
    points: [
      "Each export makes its own folder with one Markdown file per document and subfolders for nested pages.",
      "Headings, lists, checkboxes, simple tables and code stay editable as text.",
      "Databases, chats and attachments stay in AppFlowy, and your pages are not moved or deleted.",
    ],
    howTo:
      "Open the menu beside a page or space and choose Export Markdown, then pick a destination. For the whole workspace, use Settings → Manage data.",
  },
  "mailcraft-split-inbox": {
    intro:
      "Read the mail from people first and leave newsletters and automated notices for later, without either pile getting lost.",
    points: [
      "Direct and Lists tabs carry live conversation counts, and your date headings stay in place in both.",
      "Lists holds mailing lists, newsletters, billing notices and automated updates.",
      "Your messages stay where they are, and Esc brings the unified inbox straight back.",
    ],
    howTo:
      "Open the By Date menu above your messages and choose Split inbox. Switch between Direct and Lists at the top of your inbox.",
  },
  "openpencil-merge-shades": {
    intro:
      "Turn near-matching shades in your selection into one consistent color. Each group takes its most used shade, so icons and shapes stop drifting apart by a few values.",
    points: [
      "Only visible solid fills and strokes at matching opacity change. Locked layers, gradients, shared styles and variable colors stay intact.",
      "Colors inside a selected frame are included, so a whole set can be unified at once.",
      "One Undo restores every original shade if a subtle difference was intentional.",
    ],
    howTo:
      "Select layers or a frame and choose Edit → Merge shades.",
  },
  "openpencil-remap-fonts": {
    intro:
      "Replace a typeface across your selection or page in one pass, with a chosen fallback for any weight the new family lacks.",
    points: [
      "Matching weights stay as they are. Missing weights get the nearest available face suggested, and you can change any row before applying, so missing Semibold can map to Medium while Bold stays for headings.",
      "The dialog shows the affected layer count to check before you apply. If a replacement fails to load, pick another or retry first.",
      "Only fonts available in OpenPencil can be used. One Undo restores the original fonts.",
    ],
    howTo:
      "Choose Text → Remap fonts, set the scope to Selection or Page, pick the new family and check the weight mappings, then click Apply.",
  },
  "openpencil-simulate-colorblindness": {
    intro:
      "Preview your design as it appears with different color vision, so color-only distinctions become visible before you ship.",
    points: [
      "Red and green chart lines that merge into similar olive and brown shades stand out immediately.",
      "The preview changes only how the canvas looks. Fills, strokes, swatches and exports stay untouched.",
      "Switch between Protanopia, Deuteranopia, Tritanopia and Achromatopsia, then choose Normal to bring the colors back.",
    ],
    howTo:
      "Choose View → Color vision and pick a vision type. Choose Normal to restore the original view.",
  },
  "openpencil-spacing-guides": {
    intro:
      "See the exact pixel gap between neighboring shapes, with the odd one out flagged before you nudge anything.",
    points: [
      "Matching gaps show gray labels. When most gaps match, any gap that differs shows in red.",
      "Works on freely positioned sibling layers in a row or column, or on the layers inside a frame.",
      "Measurements hide on Escape or when you clear the selection. Nothing moves until you move it.",
    ],
    howTo:
      "Select the shapes together and choose View → Compare gaps, or press Alt+Shift+R. Press Escape to hide the measurements.",
  },
  "openpencil-stress-test-text": {
    intro:
      "See whether your layout survives longer translated labels, using a temporary copy stretched by about 35% with accented text.",
    points: [
      "Clipped buttons, extra wrapped lines and spacing shifts show up on the copy before real translations arrive.",
      "Only the copy changes. The comparison stays out of saved files, exports and undo history.",
      "Dismiss it with Escape or the same command. Editing the document or switching pages clears it too.",
    ],
    howTo:
      "Select one frame and choose Text → Stress test text, or press Alt+Shift+T.",
  },
  "openpencil-preview-breakpoints": {
    intro:
      "Compare one auto-layout frame at phone, tablet and desktop widths side by side, before a button wraps or stacks badly.",
    points: [
      "Phone at 390 px, tablet at 768 px and desktop at 1280 px use your current text, fonts and layout rules.",
      "One row, two rows or one column at each width shows exactly where the layout breaks.",
      "The preview leaves the file, exports and undo history unchanged. Scroll across to see all three on a smaller screen.",
    ],
    howTo:
      "Select one auto-layout frame and choose View → Preview breakpoints. Press Escape to return to editing.",
  },
  "vscode-canvas": {
    intro:
      "Spread your open tabs across a zoomable canvas where each card is a real editor. Follow an import line to the file it loads and edit it there.",
    points: [
      "Unsaved changes and undo history stay with each file when you move between the canvas and tabs.",
      "You can open a definition from Explorer or Go to Definition straight onto the canvas beside its caller.",
      "Double-click a card to zoom in, and its label to return to tabs with that editor selected.",
    ],
    howTo:
      "Press Control-Command-M on Mac (Ctrl+Alt+Space elsewhere), or choose View → Appearance → Toggle Canvas. Press the same shortcut to return to tabs.",
  },
  "vscode-live-component": {
    intro:
      "See your React component rendered just below its JSX tag. Hold Command and drag a number to change the result live, without saving first.",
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
      "Keep chat beside your code in a compact dark layout, and browse agent sessions in their own Agents window. Switch between the two with one shortcut.",
    points: [
      "Selected code attaches to chat without leaving the editor.",
      "Turning the look off in Settings restores the standard look and settings without a rebuild.",
      "Before Start Over or an edit to an earlier message sends files back, you see which files would change and which also hold changes the agent did not make.",
    ],
    howTo:
      "Press Command-I to open chat and Command-L to attach selected code. Press Command-E to switch to the Agents window, and use Agents Window in the title bar to go back.",
  },
  "vscode-code-move": {
    intro:
      "Code moved to another file normally reads as a large deletion plus a large addition. Watch the block travel to its new place, then read only what is left.",
    points: [
      "Moved runs fold into a row in both files that says where the code went and how many lines it holds.",
      "Lines that were also edited stay visible in both files.",
      "Pressing the shortcut again brings every line back.",
    ],
    howTo:
      "Open changes from several files in one diff and press Option-F7 (Alt+F7 elsewhere), or use the arrows button in the editor title bar. Click a file name on a folded row to jump to the other end.",
  },
  "vscode-pr-map": {
    intro:
      "See every file changed in a pull request as a tile, grouped by folder, with bigger changes in bigger tiles. Click a tile to open its diff.",
    points: [
      "Clicking a name highlights the files that use it on added lines.",
      "Mark files reviewed and step to the next unreviewed one without returning to the map each time.",
      "An LCOV coverage report can color lines by whether a test ran them.",
    ],
    howTo:
      "Choose Pull Request Map: Open Comparison in the Command Palette, paste a public pull request address or enter revisions such as main...HEAD, then press Control-Command-M to see the map. Press Option-Command-R to mark a file reviewed.",
  },
  "vscode-peel-stack": {
    intro:
      "See a stack of pull requests as one combined diff, then pull out any single layer to see what it changed by itself.",
    points: [
      "A pulled-out layer still shows lines that a later pull request replaced.",
      "Point at a changed line to see which layer changed it last.",
      "Notes and edits stay in a review copy inside the editor, tied to the same commits in the same order.",
    ],
    howTo:
      "Choose Git: Peel the Stack in the Command Palette and enter a public pull request from the stack, revisions such as main..HEAD, or an ordered branch list. Press Enter for the combined diff, then pull a number right and drag up or down to move through the layers.",
  },
  "squoosh-crop-freely": {
    intro:
      "Crop both Squoosh outputs to the part you want, then compare the two encoders on that same image. The crop stays reversible until you remove it.",
    points: [
      "Draw, move, or resize by edge or corner on the zoomed canvas.",
      "Watch the pixel size beside Crop before you commit.",
      "With Resize on, height follows the crop shape when width was set.",
    ],
    howTo:
      "In the Edit panel, click Crop, drag the frame, then press Enter or click Apply to keep it on both sides. Press Escape to cancel, or click Crop again, then Reset and Apply to bring back the whole photo.",
  },
  "squoosh-limit-size": {
    intro:
      "Set a file-size ceiling and Squoosh lowers quality until the export fits.",
    points: [
      "Highest fitting quality for MozJPEG, lossy WebP, or AVIF below quality 100.",
      "Whole KB only, minimum 1 KB, where 1 KB is 1,000 bytes.",
      "Each side keeps its own target.",
    ],
    howTo:
      "Choose MozJPEG, lossy WebP, or AVIF, enter Limit size in KB, and click Fit. If even the lowest quality exceeds the limit, resize the image and try again.",
  },
  "squoosh-presets": {
    intro:
      "Start from a named compression recipe instead of setting format and quality by hand.",
    points: [
      "Web hero uses AVIF at quality 48 and Avatar uses WebP at quality 80.",
      "Social JPG uses MozJPEG at quality 82 and Retina WebP uses WebP at quality 90.",
      "Tiny PNG uses OxiPNG with palette quantization on, and Resize settings stay as they are.",
    ],
    howTo:
      "Open the Compression recipe menu beside Compress and pick Web hero, Avatar, Social JPG, Tiny PNG, or Retina WebP, then fine-tune Quality on that side only.",
  },
  "ghostty-tag-agent": {
    intro:
      "On an Apple silicon Mac, at an empty Ghostty Tag prompt, tag your signed-in agent to explain a terminal error and place one suggested command at the prompt. Nothing runs until you press Return to run it.",
    points: [
      "Press Command-R to ask for a different command, or edit the suggestion in place.",
      "Screen sharing stops at the last 200 rows and history at the last four exchanges in the same shell.",
      "Agents cannot open files directly, get at most one project text file up to 8 KiB, and must return one command up to 1,000 bytes.",
      "Check every command first, since terminal text can mislead and one command can still damage files.",
    ],
    howTo:
      "Type @claude or @codex with your question at an empty prompt and press Return, then press Return again only after checking the suggested command. Press Command-R to ask for a change instead.",
  },
  "ghostty-toggle-tabs": {
    intro:
      "With Agent-Native open, Command-B jumps Ghostty back to your previous tab in the same window, and again to return.",
    points: [
      "Works while a command or log stream is running in either tab.",
      "Command-9 still selects the rightmost tab, and Control-Tab still moves one tab.",
      "Needs macOS Accessibility permission on macOS with Ghostty 1.4.0 or later.",
      "It watches only the Ghostty process and reads no scrollback, clipboard, or tab titles.",
    ],
    howTo:
      "Visit two tabs in one Ghostty window, then press Command-B to switch to the previous tab and press Command-B again to switch back.",
  },
  "vectorcraft-compare-gaps": {
    intro:
      "Compare gaps finds the odd space in a selected row or column. It marks that one gap on the canvas with its size beside the typical size.",
    points: [
      "Needs three or more selected shapes, so there are at least two gaps to compare.",
      "A gap counts as uneven only when it differs from the typical gap by more than 0.5 document units.",
      "When several gaps differ, only the one that differs most is banded, and the status bar counts how many differ.",
      "It changes nothing in the document or the selection. Press Escape, change the selection, or edit the document to clear the mark.",
    ],
    howTo:
      "Select three or more shapes in a row or column, then choose Object → Align → Compare Gaps.",
  },
  "vectorcraft-flag-fractional-edges": {
    intro:
      "Flag fractional edges checks whether shape edges land on whole output pixels at the saved export scale. It outlines the shapes that do not, so you can fix them before exporting.",
    points: [
      "An edge counts as fractional only when it is more than 0.01 output pixels off a whole pixel, measured from its artboard corner at the saved export scale (1x when none is saved).",
      "With nothing selected it checks visible objects, up to 10000. At most 500 are outlined and 12 get labels on the canvas.",
      "The status bar counts every flagged object and hovering it lists them all, even when the canvas marks are capped.",
      "It moves and snaps nothing. Press Escape, change the selection, or edit the document to clear the marks.",
    ],
    howTo:
      "Choose File → Export → Flag Fractional Edges, with a selection to limit the check or with nothing selected to check the whole drawing.",
  },
  "openslide-print-handouts": {
    intro:
      "Make handouts with three slides beside ruled note space on each A4 page, with eight lines for notes beside each slide. Save a PDF first to check small chart labels, then print copies for the room.",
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
      "Audition a new take for a spoken line, then replace its caption and audio together. One Undo restores the caption and audio together.",
    points: [
      "Takes that run past the next cue or the end of the composition are blocked, with the overrun shown in seconds.",
      "Pick a .wav, .mp3, .m4a, .ogg or .webm file, and choose another file if it conflicts with an existing take.",
      "Word timings under Estimated word timings are a proportional estimate, not a measured alignment.",
      "Only the selected cue changes, so neighboring clips and other assets stay as they are.",
    ],
    howTo:
      "Open Narration in a composition with linked captions, select a cue and choose Choose audio. Play original and Play new take to compare them, edit Caption if needed, then select Replace narration.",
  },
};

export function modBenefits(id: Mod["id"], locale: string) {
  return locale === "en-US" ? benefits[id] : undefined;
}
