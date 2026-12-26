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
  "openpencil-agent-mentions": {
    intro:
      "Tag Claude or ChatGPT in a comment pinned to a layer and get a suggested fix in the same thread. Nothing changes until you choose Apply, and Undo reverses it.",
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
      "Add PNG at 1x, 2x and 3x plus SVG to every selected layer or frame in one click, then export all of them together in one ZIP.",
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
      "Compress a set of photos to JPEG using Squoosh's default JPEG settings, and compare each original size with its result. Save the finished JPEGs in one ZIP or individually.",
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
      "Composite a transparent image onto an exact hex color before encoding, so the exported file carries the background you chose.",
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
      "Select a terminal error and press Shift-Command-I to get a suggested fix command in a floating overlay over Ghostty. The command is pasted only when you choose Insert and never runs on its own.",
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
      "Press Command-I in Ghostty, describe the command you want in plain language, and review a one line suggestion before it reaches your prompt. Nothing is inserted until you choose Insert.",
    points: [
      "Only the words you typed are sent with the request. Scrollback, selection, clipboard, command history and working directory are not sent.",
      "Insert pastes the command without running it and sends no Return. Review the whole line before you run anything.",
      "For Ghostty on macOS, based on version 1.4.0.",
    ],
    howTo:
      "Press Command-I in a Ghostty pane, describe the command and review the suggestion. Choose Insert to paste it at your prompt, or press Escape to dismiss.",
  },
  "openslide-agent-mentions": {
    intro:
      "Tag @Claude or @ChatGPT on a slide comment to get a suggestion about the selected text or region, with the reply kept in the same thread. Only a comment or reply you post with an explicit mention is sent, and only to a connected assistant; untagged comments stay local.",
    points: [
      "Ask about selected text or a dragged region without leaving the slide comment.",
      "Keep the answer beside the selection in the same thread.",
      "Keep ordinary comments local: nothing is sent unless you post an explicit @mention of an available assistant.",
    ],
    howTo:
      "Press C, click a slide element or drag over a region, then type @ in the comment or a reply, choose a connected assistant, and post to send your question.",
  },
  "openslide-loop-slides": {
    intro:
      "Play a deck on a loop for a booth or waiting screen, starting the repeat at a slide you choose. Slides before the loop start play once when you start playback from slide 1, and the loop settings are saved on this device for each deck.",
    points: [
      "Choose Loop from to set the first slide that repeats.",
      "Choose Advance every from 3, 5, 10, 15, 30 or 60 seconds; 5 seconds is the default.",
      "Turn Loop slides off in the same menu to return to manual playback, or press Escape to leave the presentation.",
    ],
    howTo:
      "Open the arrow beside Present and turn on Loop slides, then set Loop from and Advance every.",
  },
  "openslide-speaker-notes": {
    intro:
      "Set a time target for each slide in Presenter view and see at a glance which slides run long in rehearsal. Targets stay on this device and the audience does not see the timer.",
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
      "Read your speaker notes in a scrolling view while the current slide, the next slide and elapsed time stay in view. This window shows your notes, so present to others from a separate audience view.",
    points: [
      "Adjust note text from 20 to 72 px and scroll by hand or with Auto-scroll at 1x, 1.5x, 2x or 0.5x.",
      "Pause stops the scrolling without stopping the elapsed timer.",
      "Move with the arrow keys or the slide buttons, then Exit or Escape returns to the editor at your starting slide.",
    ],
    howTo:
      "Add speaker notes to your slides, then choose Present → Speaker teleprompter from the arrow beside Present.",
  },
  "hyperframes-zoom-clicks": {
    intro:
      "Turn a recording click log into zoom keyframes that move in on each clicked control. You supply the log in a set format, and existing position, scale or rotation edits on the recording must be removed first.",
    points: [
      "Accept a JSON array with numeric time, x and y fields, or a CSV with header time,x,y, up to 20,000 rows.",
      "Times are seconds from the start of the original recording and coordinates are pixels from its top-left corner; trimmed or retimed clips use their visible source range.",
      "Rapid clicks within 0.85 seconds share one zoom centered on the first click, and clicks outside the visible range are skipped.",
      "Studio Undo removes the whole import in one step.",
    ],
    howTo:
      "Select a recording, right-click its clip or a keyframe, choose Zoom clicks…, then select the click log saved alongside the recording.",
  },
  "svgedit-select-matching-paint": {
    intro:
      "Select a shape, then select every other visible, unlocked shape that uses the same solid fill or outline color. Shapes with gradients, inherited paint or no solid paint are not matched.",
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
      "Keep pinned chats in place while new messages arrive, with Pinned first and Recents in last-send order across projects. Rows stay spare: a provider logo, the title, and one status mark or short time.",
    points: [
      "A spinner replaces the time while a chat runs, and a check replaces it when the chat finishes.",
      "Hover or focus a row for Pin or Unpin beside Settle.",
      "Project folders are hidden, along with pull request, terminal, issue, draft and subagent badges.",
    ],
    howTo:
      "Hover or focus a sidebar row and use Pin or Unpin beside Settle. Open any row to continue that chat.",
  },
  "browser-element-picker": {
    intro:
      "In the browser beside a chat, pick an element on the page and it joins your next message as a removable chip above the composer. The chip names the element so your request points at the right part of the page.",
    points: [
      "The chip shows the component or tag with a short name, text or selector detail, and can be removed before sending.",
      "Message context includes the selector, role and accessible name or text snippet, plus React source file and position when available.",
      "For a cross-origin iframe the inner page is unavailable, so the chip shows the iframe and its origin instead.",
    ],
    howTo:
      "Use Select element in the browser toolbar, click the element on the page, then describe the change in the composer. Press Esc to cancel the pick.",
  },
  "inbox": {
    intro:
      "Inbox sits above Pinned and Recents and gathers questions, approvals and plan reviews waiting across projects. Each waiting chat appears once, and answering it in its own chat returns it to its usual place.",
    points: [
      "Open a row to answer or review in the original chat. Nothing is approved for you.",
      "Settled chats stay out even if a request is still pending, and Inbox disappears when nothing is waiting.",
      "Clear from Inbox hides only that request. Show brings cleared requests back.",
    ],
    howTo:
      "Open a row in Inbox and respond in that chat, or use Clear from Inbox to hide that one request and Show to bring it back.",
  },
  "super-productivity-freshstart": {
    intro:
      "Move selected missed day plans to today or a later date in one go, without changing any deadline. The selection bar shows how many selected tasks can move.",
    points: [
      "Tasks with a deadline, repeat rule, scheduled time or reminder stay put.",
    "Choose Undo in the confirmation to restore the original dates. Tasks deleted, completed, rescheduled or given a fixed commitment since the move are skipped.",
      "Date choices start at today.",
    ],
    howTo:
      "In From previous days in Today, Command-click or Ctrl-click the flexible tasks, choose Reschedule in the selection bar, and pick today or a later date.",
  },
  "super-productivity-focus3": {
    intro:
      "Star up to three tasks in Today to keep them at the top while the rest folds away. High-priority tasks and deadlines due today or earlier stay visible.",
    points: [
      "The rest folds only once a third task is pinned. Select the star again to unpin, including in Done, and removing the last pin restores the usual list.",
      "Pins are saved on this device for today only and reset the next day.",
    ],
    howTo:
      "Hover a Today task or focus its row and select the star (Pin for today). Select it again to unpin.",
  },
  "super-productivity-quick-capture": {
    intro:
      "Open Quick capture from the plus button or keyboard and turn one typed line into a task with its date, project and duration. A preview shows the parsed result while you type.",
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
      "When a prompt matches a risky pattern, sending pauses for a warning instead of going through at once. You can edit the prompt or send it anyway.",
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
      "Copy a handoff gathers your first request and the latest two turns into editable text you can paste elsewhere. Secrets are replaced with [REDACTED] before copying.",
    points: [
      "Each turn is capped at 600 characters.",
      "Edit the excerpt in the Copy a handoff dialog before copying. If clipboard access is denied, the text stays selected for manual copying.",
    ],
    howTo:
      "Open the session menu and choose Copy a handoff, or press Alt+Shift+E, edit the excerpt, and choose Copy.",
  },
  "comfyui-compare-workflows": {
    intro:
      "Compare the open workflow with a saved JSON file and step through the matching differences. Seeds, steps, samplers and input links are checked node by node.",
    points: [
      "Checks seed, steps and sampler values on nodes with the same ID and type in both files.",
      "Reports changed input links with current value against file value.",
      "Previous and Next select and center each changed node in turn.",
      "Other widget values are not compared, and nodes without a match are skipped.",
    ],
    howTo:
      "Open Workflow and choose Compare workflows, then pick the JSON file to compare. Use Previous and Next in the dialog to move through the changes.",
  },
  "posthog-pin-baseline": {
    intro:
      "Pin the current values of loaded number tiles, refresh the dashboard, and see a signed change badge on each tile. The baseline stays in this dashboard view only and is never saved to the shared dashboard.",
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
      "Rotate through several dashboards in fullscreen on a shared screen, each for 30 seconds, 60 seconds or 2 minutes. Each dashboard keeps its own filters, and the rotation lasts only for this session.",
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
      "Get the shortest SQL join between two tables in the diagram, including through intermediate tables when needed. You copy the result to use in your own query.",
    points: [
      "Builds the FROM and JOIN clauses along the shortest foreign key path between the two tables.",
      "If several shortest paths tie, choose the foreign key to follow. Parallel keys are listed separately.",
      "Identifier quoting follows the diagram database.",
      "If no foreign key path connects the tables, the dialog says so and offers nothing to copy.",
    ],
    howTo:
      "Open Copy join, choose the From table and To table, and pick a foreign key path if asked. Click Copy SQL.",
  },
  "drawdb-find-unindexed-keys": {
    intro:
      "List foreign keys that lack a matching index, with the child columns and the parent table each one references. An index counts only if it starts with the foreign key columns, in order.",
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
      "Find draft edits that conflict on the same words before you send feedback. Only conflicts involving a deletion are flagged, since comments may overlap each other freely.",
    points: [
      "A button in the annotations panel header shows how many conflicting pairs there are.",
      "Clicking it moves through each pair, underlining the shared words and outlining both annotation cards.",
      "Press Escape to clear the highlight.",
      "Works only with the pinned Plannotator version this mod targets. Other releases show no control.",
    ],
    howTo:
      "Open the annotations panel and click the Check overlaps button to move from pair to pair.",
  },
  "plannotator-check-anchors": {
    intro:
      "Find links in the plan Markdown that go nowhere and jump straight to each one. This covers dead heading anchors and missing relative file links; external links are skipped.",
    points: [
      "A button shows how many dead links were found.",
      "Clicking it selects the next dead link in the Markdown editor and scrolls to it.",
      "Links inside code are ignored, and heading anchors are matched in GitHub style.",
      "Works only with the pinned Plannotator version this mod targets. Other releases show no control.",
    ],
    howTo:
      "Click the Check anchors button to move through the dead links one by one.",
  },
  "jsoncrack-create-patch": {
    intro:
      "Turn a current JSON document and a pasted target version into a standard RFC 6902 JSON Patch. The patch lists add, remove and replace operations you can reuse in other tools.",
    points: [
      "Live operation count and patch preview as you edit the target JSON.",
      "Copy the patch to the clipboard or download it as patch.json.",
      "Identical documents produce an empty patch, and invalid JSON in either pane shows an error instead of a patch.",
    ],
    howTo:
      "Choose Create patch in the Tools menu, paste the target JSON, then use Copy patch or Download patch.json.",
  },
  "jsoncrack-find-outliers": {
    intro:
      "Right-click an array of objects to find entries that break the pattern of the rest. Each result names the missing, extra or mistyped keys before you jump to it.",
    points: [
      "Flags missing keys held by most objects, extra keys held by only a few, and values whose type differs from the usual type for that key. The array needs at least two objects to compare.",
      "The bar steps through results with Prev and Next and shows the array path, index and reason for each one.",
      "Escape removes the highlight and bar without changing the document.",
    ],
    howTo:
      "Right-click an array in the graph or editor and choose Find outliers, or Find outliers in the array to limit the check to that array. Press Escape to clear.",
  },
  "wordcraft-check-acronyms": {
    intro:
      "List short uppercase terms whose first use has no matching spelled-out form in adjacent parentheses. Select a result to jump to that first use and review it in context.",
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
      "Preview timeline markers as a YouTube chapter list, with a warning when the markers would not pass YouTube rules. Copy the finished timestamps only when the preview is valid.",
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
      "Paste recorded click positions and times to add zoom keyframes to one video clip. The zooms stay as editable Scale and Position keyframes in Motion, and the whole edit undoes at once.",
    points: [
      "The preview shows the numbered click path and counts for clicks and keyframes before you apply.",
      "Paste CSV rows as seconds,x,y with the header optional, with x and y from 0 to 1 starting at the top left. Use up to 500 clicks at least 0.1 seconds apart.",
      "The clip must be the only selected video clip on an unlocked track, with Motion enabled, Uniform Scale on, and no existing Scale or Position keyframes.",
      "Choose a zoom from 110% to 250%, then select Add keyframes.",
    ],
    howTo:
      "Select one unlocked video clip, choose Zoom clicks in the Timeline panel menu, paste the CSV and select Add keyframes, or press Escape to cancel.",
  },
  "effectcraft-find-gaps": {
    intro:
      "List the frame ranges in the work area where no enabled visual layer is timed on. Select a range to jump to its first frame.",
    points: [
      "Each result shows the frame range and how many frames are uncovered.",
      "The check follows layer timing plus enabled and solo switches only. It does not inspect pixels or opacity, so a fully transparent layer still counts as covering its frames.",
      "Guide, adjustment and environment layers do not count as visual coverage.",
      "No edits are made, and Escape restores the original playhead position.",
    ],
    howTo:
      "Right-click the work area bar in the timeline and choose Find gaps, then step through results with Previous and Next. Press Escape to return to your original playhead position.",
  },
  "effectcraft-find-busy-frames": {
    intro:
      "List the spans in the work area where at least two visual layers overlap, ranked from busiest to quietest. Select a span to jump to its first frame and see which layers are active there.",
    points: [
      "Each result shows the frame range, the layer count, and the overlapping layer names.",
      "Spans are ranked by simultaneous layer count, with ties in time order, so the first result is the peak.",
      "This measures layer timing only. It does not inspect pixels or opacity.",
      "No edits are made, and Escape restores the original playhead position.",
    ],
    howTo:
      "Right-click the work area bar in the timeline and choose Find busy frames, then step through results with Previous and Next. Press Escape to return to your original playhead position.",
  },
  "texturecraft-check-seams": {
    intro:
      "Rank the worst wrap seams in a texture before it tiles visibly. Opposite edges of a composed channel are compared with nearby interior gradients, read-only, with no change to your project.",
    points: [
      "Worst discontinuities ranked with UV and pixel locations, jump percent, and jump-to-gradient ratio.",
      "Click a row to highlight the matching edge pair on the 2D UV view.",
      "Shows up to 8 hotspots for the active set channel; press Esc to clear all markers.",
    ],
    howTo:
      "Open a project, then choose Viewport → Check Seams and switch channels. Click a ranked row to jump to its markers, and press Esc to close.",
  },
  "texturecraft-budget-maps": {
    intro:
      "Estimate delivery graphics memory for every texture set and channel before you ship. Compare full and half resolution under different pixel formats, with or without mip levels.",
    points: [
      "Totals by set and channel, including non-square and UDIM tile sets.",
      "Switch BC7/BC5/BC4, 8-bit, 16-bit float, or each channel storage format; toggle the exact mip chain to 1x1.",
      "Compare against an optional memory budget cap. Figures are estimates and the project is unchanged.",
    ],
    howTo:
      "Open File → Budget Maps with a project open. Switch pixel format profiles and the mip toggle, then compare full and half resolution totals. Press Esc to close.",
  },
  "pireel-import-captions": {
    intro:
      "Place a local SRT file directly on the timeline as editable timed captions, with no transcription step. Import asks before replacing current captions and keeps cue times on the edited timeline.",
    points: [
      "SRT files under 2 MB only; one Undo restores the previous captions together.",
      "A cue crossing a cut lands on the clip with the longest overlap.",
      "Cues outside the footage are skipped, and a caption may hold briefly before the next one.",
    ],
    howTo:
      "Add footage to the timeline, choose Import SRT in the transcript panel, and pick your .srt file. Confirm the replacement, then check the captions before exporting.",
  },
  "pireel-correct-all": {
    intro:
      "Fix a misspelled name or phrase everywhere it appears in captions, without changing timing or the recording. See the match count before you apply, and undo all changes in one step.",
    points: [
      "Optional match-case search over literal text within each caption.",
      "Changes that would leave a caption empty are skipped.",
      "A phrase wrapped across two caption lines is counted but left unchanged.",
    ],
    howTo:
      "Open the magnifying glass in the transcript toolbar, enter the original text and correction, and select Aa if case must match. Check the count, choose Replace all, and use Undo to restore every changed caption.",
  },
  "compositor-compare-edits": {
    intro:
      "Compare two images or saved projects side by side with a draggable divider. Large images are scaled down for comparison, and saved projects appear through their Quick Look preview.",
    points: [
      "Choose, drop, or paste two images and drag the divider between them.",
      "Saved .comp projects use their Quick Look preview rather than the full project.",
      "Images scale to at most 2048 pixels on the long edge.",
    ],
    howTo:
      "Enable the mod, open Compare edits from the menu bar while the Store copy is active, and add two images or projects. Drag the divider to compare them.",
  },
  "rustyfiles-compare-folders": {
    intro:
      "See which files are missing or changed between two folders by comparing their contents. The comparison only reads files, so nothing is copied, moved, or deleted.",
    points: [
      "Missing and content-changed files listed across the two folders.",
      "Reveal any difference in Finder to inspect it in place.",
      "Read-only comparison with no copying or deleting.",
    ],
    howTo:
      "Enable the mod, open Compare folders from the menu bar while the Store copy is active, and choose or drop two folders. Select a difference to reveal it in Finder.",
  },
};

export function modBenefits(id: Mod["id"], locale: string) {
  return locale === "en-US" ? benefits[id] : undefined;
}
