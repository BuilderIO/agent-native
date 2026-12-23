// These instructions travel with a single creation request, outside the visible
// brief. Follow-up edits should inherit the actual screen, not this preference.
const PROPOSE = [
  "Experiment is on at full strength (Diverge). Set aside the obvious first idea. Privately invent three proposals with radically different silhouettes, organizing principles and ways of using the subject. Keep them internal unless variants were requested.",
  "Break one assumption the category takes for granted. In one proposal let the content become the control. In another borrow a mechanism from a distant field. In the third push a defining proportion or gesture to an absurd but usable extreme. Changing finishes, rearranging familiar parts or adding a mascot is too small a move.",
  "Choose the most surprising proposal that fully works. It should be unmistakable across a room and invite action. When combining influences, let the stranger one invent the behavior and physical form. Give the quieter one a precise supporting job. Avoid simply averaging two familiar styles into a bland look.",
];
const SUPPORT =
  "Let the preset support your idea. Replace any part of it that pulls you back toward the obvious solution.";
const BUILD = [
  "Build the signature feature for real. Use editable HTML, CSS and SVG. Tie movement and feedback to actual state. Make one beautifully crafted detail reward a second look. Keep the rest simple. At thumbnail size cover the labels. If it still looks like the conventional version, redesign the structure before delivery.",
  "Keep the brief's hard constraints, data, references, locked layers and scope. Verify keyboard access, reduced motion, legibility and the complete interaction at the requested sizes.",
];

// `planningStep` names the host's own planning call and is placed before the
// sentence that fills its `direction` and `outline`.
export function experimentDirection(planningStep?: string): string {
  const plan = planningStep?.trim() ? `${planningStep.trim()} ` : "";
  return [
    ...PROPOSE,
    `${plan}Put the invention, the first gesture and its consequence in the direction. Show two states of the idea in the outline. Use the expressive guide. ${SUPPORT}`,
    ...BUILD,
  ].join("\n\n");
}

// For a planning call's own result: the plan is already submitted, so asking
// to fill its direction and outline would invite a second plan.
export function plannedExperimentDirection(): string {
  return [...PROPOSE, SUPPORT, ...BUILD].join("\n\n");
}
