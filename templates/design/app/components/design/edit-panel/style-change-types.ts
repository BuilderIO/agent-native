import type { ScrubRelativeExpression } from "@agent-native/toolkit/design-tweaks";

export type RelativeStyleOperation =
  | { kind: "delta"; delta: number }
  | ({ kind: "expression" } & ScrubRelativeExpression);
import {
  getBreakpointOverrideState,
  type BreakpointOverrideState,
} from "@shared/breakpoint-media";
import type { InteractionState } from "@shared/interaction-states";

import type { ElementInfo } from "../types";

export interface CapturedStyleTarget {
  fileId: string;
  layerId: string;
  elementInfo: ElementInfo;
}

export interface CapturedSelectionColorScopeIdentity {
  fileId: string;
  sourceId?: string;
  selector?: string;
  wholeDocument?: boolean;
}

/**
 * PF12: gesture-lifecycle metadata threaded alongside a style commit.
 *
 * - "preview": a live, in-progress tick (a ScrubInput scrub sample or a
 *   DesignColorPicker drag tick) — cheap to show in the live iframe preview,
 *   but must NOT trigger the expensive source commit (projection parse + HTML
 *   patch + history entry) on every tick.
 * - "commit" (or omitted, for callers that don't pass meta at all): the
 *   gesture's authoritative final value — exactly one per gesture — which
 *   DOES trigger the full source commit. Omitting meta entirely preserves
 *   prior behavior (treated as "commit") for every non-scrub/color call site.
 * - "cancel": the preview was restored to its pointerdown value and its
 *   uncommitted history lineage should be discarded without another write.
 *
 * - `interactionState`: set on EVERY style commit (regardless of `phase`)
 *   while the inspector's element interaction-state selector
 *   (`InteractionStatePanel`) has a non-default state active — see
 *   `shared/interaction-states.ts` for the persisted format. Omitted (or
 *   `undefined`) means "commit to the element's normal inline style /
 *   class", exactly like today. This is a PHASE-2 CONTRACT: EditPanel only
 *   attaches the field, it never calls the shared upsert helpers itself —
 *   DesignEditor's `onStyleChange`/`onStylesChange` handlers must branch on
 *   `meta.interactionState` and, when present, route the commit through
 *   `upsertStateStyle` / `upsertStateStyles` (targeting `activeContent` +
 *   the selected element's `sourceId` as the node id) instead of the normal
 *   inline-style patch path, then re-derive the forced-preview twins with
 *   `duplicateStatePreviewRules` before persisting — all as ONE history
 *   step, same as any other single style commit today.
 *
 * - `breakpointReset`: set ONLY on the synthetic commit fired by a
 *   `BreakpointOverrideIndicator`'s reset button (see `breakpointContext` on
 *   `EditPanelProps`). Means "clear this property's override at
 *   `maxWidthPx`, don't write a new value" — the accompanying `value`
 *   argument on `onStyleChange`/`onStylesChange` is the CURRENT (base or
 *   wider-scope) value the field falls back to displaying, not a value to
 *   persist. CONTRACT: DesignEditor's handlers must branch on
 *   `meta.breakpointReset` and, when present, call
 *   `removeBreakpointMediaDeclaration` (or clear the matching max-width
 *   utility class — whichever persistence layer
 *   `getBreakpointOverrideState` reported the override on) for `property` at
 *   `maxWidthPx`, instead of writing `value` through the normal inline-style
 *   /  managed-breakpoint-block commit path.
 */
export interface StyleChangeMeta {
  phase?: "preview" | "commit" | "cancel";
  requirePersistedSourceAcceptance?: boolean;
  runtimeApplied?: boolean;
  routePath?: string;
  relativeDelta?: number;
  relativeExpression?: ScrubRelativeExpression;
  relativeDeltaProperties?: string[];
  relativeConstantProperties?: string[];
  interactionState?: InteractionState;
  breakpointReset?: { property: string; maxWidthPx: number };
  capturedStyleTargets?: CapturedStyleTarget[];
  capturedSelectionColorScopeIdentities?: CapturedSelectionColorScopeIdentity[];
}

export type StyleChangeHandler = (
  property: string,
  value: string,
  meta?: StyleChangeMeta,
) => void;

export type SelectionColorChangeHandler = (
  from: string,
  to: string,
  meta?: StyleChangeMeta,
) => void | boolean;

export type ApplyLayoutFlowOutcome = "applied" | "unsupported" | "failed";

/** Style patches keyed by node id; a null value removes the declaration. */
export type LayoutNodePatches = ReadonlyMap<
  string,
  Readonly<Record<string, string | null>>
>;

/**
 * Applies `containerStyles` as a layout flow change to the selection (or
 * `nodeId`), then `nodePatches` as plain style edits, all as one history
 * entry. Empty `containerStyles` applies only the patches.
 */
export type ApplyLayoutFlowHandler = (
  nodeId: string | null,
  containerStyles: Record<string, string>,
  nodePatches?: LayoutNodePatches,
) => ApplyLayoutFlowOutcome;

export type StylesChangeHandler = (
  styles: Record<string, string>,
  meta?: StyleChangeMeta,
) => void;

/** Styles for one selected layer, keyed by its screen and layer id. */
export interface StyleTargetPatch {
  fileId: string;
  layerId: string;
  styles: Record<string, string>;
}

/** Writes each layer's own styles to the selection as one history step. */
export type StylesByTargetHandler = (
  patches: readonly StyleTargetPatch[],
) => boolean;

/** An edit the caller can undo while it is still the newest history. */
export interface UndoableEdit {
  /** Undoes the edit and returns true, or returns false once newer history exists. */
  undo: () => boolean;
}

/** Runs an edit and returns how to undo it; null when it added no history. */
export type TrackUndoableEdit = (edit: () => void) => UndoableEdit | null;

export interface BreakpointOverrideFieldContext {
  nodeId: string | undefined;
  breakpointWidths: readonly number[];
  baseWidthPx: number;
  activeWidthPx: number | null;
  html: string;
  onReset: (property: string, maxWidthPx: number) => void;
}

export function resolveBreakpointOverride(
  ctx: BreakpointOverrideFieldContext | undefined,
  className: string,
  property: string,
): BreakpointOverrideState | undefined {
  if (!ctx || !ctx.nodeId || ctx.activeWidthPx == null) return undefined;
  return getBreakpointOverrideState({
    className,
    html: ctx.html,
    nodeId: ctx.nodeId,
    property,
    breakpointWidths: ctx.breakpointWidths,
    baseWidthPx: ctx.baseWidthPx,
    activeWidthPx: ctx.activeWidthPx,
  });
}
