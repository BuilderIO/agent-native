import {
  designGuides as sharedDesignGuides,
  type DesignGuideId,
} from "@agent-native/core/design-harness";

// Design's own tools replace the product-neutral text for these entries.
export const designGuides = {
  ...sharedDesignGuides,
  imagery:
    "Inspect supplied assets and reuse their identities. Choose crops that keep the subject recognizable at each size. Source new artwork through connected Assets tools when available. Keep UI text and annotations editable and out of image pixels. Never invent a successful asset request.",
  "multi-screen":
    "Map each requested screen or state to one named output. Reserve targets with generate-screens before authoring them. Use the returned filenames and placements. Share tokens, navigation and record data. Follow links from selection through confirmation and verify names, dates, quantities, totals and status match at each step. Check every named output. Device previews are not separate pages.",
  edit: "Read the current file with get-design-snapshot. For a local HTML change, pass the smallest non-overlapping targetNodeIds to edit-design with unique search and replacement text. Preserve all unrelated markup, IDs, tokens, scripts and locked subtrees. On conflict read the live source again and rebase only the intended change.",
} satisfies Record<DesignGuideId, string>;

export const renderReview =
  "Inspect the saved screen via take-design-screenshot. Compare the render with the outline, verify the data and exercise the primary interaction. Inspect clipping and repairHints. If ok is false, report the verification gap. Otherwise fix confirmed defects with scoped edit-design changes and recheck at the same dimensions. Look at every screenshot and fix what is wrong before finishing. Never equate a saved file with a clean render, and never claim controls, audio or interactions were tested unless something exercised them; say untested rather than installing test tools.";
