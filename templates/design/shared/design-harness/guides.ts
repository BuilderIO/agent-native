import { z } from "zod";

// The agent picks subjects from the brief. A fixed vocabulary keeps this a
// bounded data lookup, including for external callers with no filesystem.
export const designGuides = {
  "web-app":
    "Open on a useful working state with a real record or decision in focus. Show its selection, nearby context and next action. Keep navigation stable as the working area changes. Cover the empty, busy and failure states that affect the main flow.",
  "landing-page":
    "Pair the offer with evidence the audience can inspect at first glance. Develop that evidence in the next section. Use supplied claims, prices and imagery accurately. Give the primary action a real destination and keep it reachable on a narrow screen.",
  mobile:
    "Prioritize the one action someone can do with a thumb. Test a narrow viewport, long content, keyboard focus, scroll boundaries and bottom safe areas. Give touch targets breathing room. Do not shrink a desktop layout to fit.",
  table:
    "Choose the column people scan first. Align related values, use tabular numerals and make sorting, units and exceptions visible in text. Derive revised values and totals from the same records. Check the longest label and the last row at actual size.",
  charts:
    "Use one dataset for marks, labels and totals. Put units in context. Bars share a zero baseline and a linear scale. Compute lengths from the values and plot span. Verify the order, min, max, sum and one intermediate ratio. Keep data labels editable and supply equivalent text.",
  artwork:
    "Honor the exact canvas and safe area. Use a single focal relationship between subject and type. Check legibility at actual display size and inspect the edges at 1:1. Produce only requested sizes, each as its own fixed canvas with no device previews.",
  responsive:
    "Design reflow from the content constraints. Keep navigation, evidence and actions usable as columns collapse. Test both wide and narrow widths and the wrap point of the longest label. Preserve the user's requested device set.",
  components:
    "Reuse supplied tokens and existing components. Define repeated shapes and behavior once. Keep labels, roles, focus and disabled states consistent. Expose meaningful CSS custom properties for the controls a user will actually adjust.",
  interaction:
    "Trace the primary task from entry to a visible outcome. Bind controls to real navigation or state. Inline previews block form submission. For simulated forms, use a local button handler with validation and support Enter in single-line fields. Include a way back. Test pointer and keyboard activation, focus after transitions, validation and recovery. Use reduced motion for nonessential animation.",
  imagery:
    "Inspect supplied assets and reuse their identities. Choose crops that keep the subject recognizable at each size. Source new artwork through connected Assets tools when available. Keep UI text and annotations editable and out of image pixels. Never invent a successful asset request.",
  expressive:
    "Let one subject-specific device organize the work. A queue might show depth through overlap or a schedule through shared position. Let the device explain a second state. Use CSS, SVG or existing native effects only where they clarify the idea. Remove decoration that competes with the task. Check the structure without color or animation.",
  reference:
    "Inspect the supplied source before building. Record the dominant regions, proportions, hierarchy, tokens and interaction states. Preserve supplied copy and vectors. Compare the result against the reference at matching dimensions and fix the largest structural discrepancy first.",
  "multi-screen":
    "Map each requested screen or state to one named output. Reserve targets with generate-screens before authoring them. Use the returned filenames and placements. Share tokens, navigation and record data. Follow links from selection through confirmation and verify names, dates, quantities, totals and status match at each step. Check every named output. Device previews are not separate pages.",
  edit: "Read the current file with get-design-snapshot. For a local HTML change, pass the smallest non-overlapping targetNodeIds to edit-design with unique search and replacement text. Preserve all unrelated markup, IDs, tokens, scripts and locked subtrees. On conflict read the live source again and rebase only the intended change.",
} as const;

export const guideIdSchema = z.enum(
  Object.keys(designGuides) as [
    keyof typeof designGuides,
    ...(keyof typeof designGuides)[],
  ],
);

export const renderReview =
  "Inspect the saved screen via take-design-screenshot. Compare the render with the outline, verify the data and exercise the primary interaction. Inspect clipping and repairHints. If ok is false, report the verification gap. Otherwise fix confirmed defects with scoped edit-design changes and recheck at the same dimensions. Never equate a saved file with a clean render.";
