import type { ElementInfo } from "../types";

const INTERACTIVE_TAGS: ReadonlySet<string> = new Set([
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
]);

export function isInteractiveElement(element: ElementInfo): boolean {
  return (
    INTERACTIVE_TAGS.has(element.tagName.toLowerCase()) ||
    element.computedStyles.cursor === "pointer"
  );
}
