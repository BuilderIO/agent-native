import type { ElementInfo } from "../types";
import {
  availableSizingForElement,
  inferElementSizing,
  isContainerElement,
  isParentFlex,
  isParentGrid,
} from "./element-classification";
import { isMixedValue } from "./selection-helpers";

export interface LayoutSelectionFacts {
  selectionCount: number;
  inAutoLayout: boolean;
  absoluteOverride: boolean;
  constrainable: boolean;
  svgShape: boolean;
  container: boolean;
  hasAutoLayout: boolean;
  canResizeToFit: boolean;
}

export interface LayoutSelectionCapabilities {
  canAddAutoLayout: boolean;
  autoLayoutOpen: boolean;
  canDistribute: boolean;
  tidyUpApplies: boolean;
}

export type DistributeAvailability = "hidden" | "disabled" | "enabled";

export interface LayoutAvailability {
  header: {
    resizeToFit: boolean;
    tidyUp: boolean;
    absolutePosition: boolean;
    distribute: DistributeAvailability;
  };
  rows: {
    constraints: boolean;
    addAutoLayout: boolean;
    autoLayoutSection: boolean;
    size: boolean;
  };
}

export const DISTRIBUTE_MIN_SELECTION = 3;

function isAbsolutelyPositioned(element: ElementInfo): boolean {
  const position = (element.computedStyles.position || "").toLowerCase();
  return position === "absolute" || position === "fixed";
}

function isInAutoLayout(element: ElementInfo): boolean {
  return isParentFlex(element) || isParentGrid(element);
}

function canBeConstrained(element: ElementInfo): boolean {
  const absolute = isAbsolutelyPositioned(element);
  const hasParentFrame =
    element.parentIsDocumentRoot !== true &&
    (element.parentBoundingRect !== undefined ||
      element.parentAutoLayout !== undefined);
  return hasParentFrame && element.svgShapeOffset === undefined && absolute;
}

export function layoutSelectionFacts(
  element: ElementInfo,
  selectionCount: number,
  selected: readonly ElementInfo[] = [element],
): LayoutSelectionFacts {
  const sizing = availableSizingForElement(element);
  const hugs = (["horizontal", "vertical"] as const).map((axis) =>
    sizing[axis]?.includes("hug"),
  );
  return {
    selectionCount,
    inAutoLayout: selected.every(isInAutoLayout),
    absoluteOverride: selected.every(
      (layer) => isInAutoLayout(layer) && isAbsolutelyPositioned(layer),
    ),
    constrainable: selected.every(canBeConstrained),
    svgShape: element.svgShapeOffset !== undefined,
    container: isContainerElement(element),
    hasAutoLayout:
      isContainerElement(element) &&
      (element.isFlexContainer === true ||
        element.isGridContainer === true ||
        isMixedValue(element.computedStyles.display) ||
        /flex|grid/.test(element.computedStyles.display || "")),
    canResizeToFit:
      hugs.every(Boolean) &&
      !(
        inferElementSizing(element, "horizontal") === "hug" &&
        inferElementSizing(element, "vertical") === "hug"
      ),
  };
}

export function layoutAvailability(
  facts: LayoutSelectionFacts,
  capabilities: LayoutSelectionCapabilities,
): LayoutAvailability {
  const multiple = facts.selectionCount > 1;
  const autoLayoutSection =
    facts.container && (facts.hasAutoLayout || capabilities.autoLayoutOpen);
  return {
    header: {
      resizeToFit: facts.canResizeToFit,
      tidyUp: multiple && capabilities.tidyUpApplies,
      absolutePosition:
        !facts.svgShape && facts.selectionCount === 1 && facts.inAutoLayout,
      distribute: !multiple
        ? "hidden"
        : facts.selectionCount >= DISTRIBUTE_MIN_SELECTION &&
            capabilities.canDistribute
          ? "enabled"
          : "disabled",
    },
    rows: {
      constraints: facts.constrainable,
      addAutoLayout: capabilities.canAddAutoLayout && !autoLayoutSection,
      autoLayoutSection,
      size: true,
    },
  };
}
