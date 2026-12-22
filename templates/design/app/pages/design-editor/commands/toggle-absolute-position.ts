import type { CodeLayerNode } from "@shared/code-layer";
import { buildCodeLayerProjection } from "@shared/code-layer";

import { trace } from "@/components/design/design-trace";
import type { ElementInfo } from "@/components/design/types";
import type { DesignFile } from "@/pages/design-editor/types";

import { planAbsoluteEntry, planAbsoluteExit } from "../absolute-position";
import {
  toastLayoutMoveRefusal,
  type CommitNodeStylePatches,
} from "./align-selection";

export interface ToggleAbsolutePositionArgs {
  activeFile: DesignFile | undefined;
  canEditDesign: boolean;
  commitNodePositions: CommitNodeStylePatches;
  getActiveFileSelectedNodeIds: (content: string) => string[];
  getFreshActiveContent: () => string;
  liveElementForNode: (node: CodeLayerNode) => Element | null;
  selectedElement: ElementInfo | null;
  t: (key: string) => string;
}

export function runToggleAbsolutePosition(
  args: ToggleAbsolutePositionArgs,
  absolute: boolean,
) {
  const { activeFile, canEditDesign, t } = args;
  if (!canEditDesign || !activeFile) return;
  const refuse = (reason: string) => {
    trace("structure", "absolute-position-abandoned", { reason, absolute });
    toastLayoutMoveRefusal(t, "unmeasurable");
  };
  const baseContent = args.getFreshActiveContent();
  const source = { kind: "design-file" as const, fileId: activeFile.id };
  const nodeIds = args.getActiveFileSelectedNodeIds(baseContent);
  if (nodeIds.length !== 1) return;
  const node = buildCodeLayerProjection(baseContent, { source }).nodes.find(
    (candidate) => candidate.id === nodeIds[0],
  );
  const element = node ? args.liveElementForNode(node) : null;
  if (!node || !element) return refuse("not-found");
  const view = element.ownerDocument.defaultView;
  if (
    !view ||
    !(element instanceof (view as Window & typeof globalThis).HTMLElement)
  ) {
    return refuse("not-html");
  }
  const parent = element.parentElement;
  const parentDisplay = parent ? view.getComputedStyle(parent).display : "";
  if (!/flex|grid/.test(parentDisplay)) return;
  const plan = absolute
    ? planAbsoluteEntry(element)
    : planAbsoluteExit(element, args.selectedElement?.inlineStyles?.transform);
  if (plan.status !== "planned") return refuse(plan.reason);
  const committed = args.commitNodePositions(
    baseContent,
    new Map([[node.id, plan.patch]]),
    source,
  );
  if (!committed.applied) {
    toastLayoutMoveRefusal(t, "commit-failed", committed.message);
  }
}
