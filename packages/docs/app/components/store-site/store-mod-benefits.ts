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
};

export function modBenefits(id: Mod["id"], locale: string) {
  return locale === "en-US" ? benefits[id] : undefined;
}
