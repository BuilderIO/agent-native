export interface DesignHarnessOptions {
  experiment?: boolean;
  styleId?: string;
}

// These instructions travel with a single creation request, outside the visible
// brief. Follow-up edits should inherit the actual screen, not this preference.
export const EXPERIMENT_DIRECTION = [
  "\n\nExperiment is on for this creation. Explore three unique ways to organize the subject before choosing a direction. Keep these alternatives internal unless the user requested variants. A change of font or palette alone does not count.",
  "Start from what the audience needs to see, compare or do. Try borrowing the arrangement of a real object from that activity. Try a different vantage point or scale. Try making the evidence itself the control. Choose the strongest idea that makes this particular task easier to understand.",
  "Carry that decision into the outline you send to start-design-task with experiment true. Make it visible in the silhouette, the order of attention or the primary gesture. Show how the same idea works when the content changes or the user takes the next step. Give supporting sections quieter roles.",
  "Use the expressive guide. Let type, image crops, diagrams or motion explain something concrete. Use editable HTML, CSS and SVG for labels, measured marks and controls. Use actual supplied or generated assets for subjects. Keep controls reachable with a keyboard, respect reduced motion and retain useful content without effects.",
  "Inspect the rendered result at thumbnail size. Imagine it in grayscale. If it could be the usual layout under a new coat of paint, change its structure. At full size check the longest label, the densest state, the main action and the narrowest requested viewport. Check empty and selected states.",
  "Stay inside the brief. Exact copy, data, dimensions, accessibility, brand rules, supplied references and locked layers take precedence. Leave unrelated work alone. This setting grants no permission to change scope or create extra screens.",
].join("\n\n");

export function designHarnessContext(options?: DesignHarnessOptions): string {
  const parts: string[] = [];
  if (options?.experiment === true) parts.push(EXPERIMENT_DIRECTION);
  if (options?.styleId && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.styleId)) {
    parts.push(
      `\n\nUse styleId "${options.styleId}" in start-design-task. Apply its resolved style only where the brief leaves room. Keep the selected style across related screens.`,
    );
  }
  return parts.join("");
}
