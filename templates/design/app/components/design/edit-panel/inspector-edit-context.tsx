import { createContext, useContext, type ReactNode } from "react";

import { DesignColorTokensProvider } from "./design-color-tokens";
import type {
  CapturedStyleTarget,
  StylesByTargetHandler,
  TrackUndoableEdit,
} from "./style-change-types";

export interface InspectorEditContextValue {
  /** The selected layers the inspector edits, one per target. */
  targets: readonly CapturedStyleTarget[];
  commitByTarget?: StylesByTargetHandler | undefined;
  trackUndoableEdit?: TrackUndoableEdit | undefined;
  /** Pushes saved token values into the canvas. */
  onTokensApplied?:
    | ((resolvedCssVars: Record<string, string>) => void)
    | undefined;
}

const InspectorEditContext = createContext<InspectorEditContextValue>({
  targets: [],
});

export const InspectorEditProvider = InspectorEditContext.Provider;

export function useInspectorEdit(): InspectorEditContextValue {
  return useContext(InspectorEditContext);
}

/** The inspector's token source and edit context, around its sections. */
export function InspectorProviders({
  designId,
  edit,
  children,
}: {
  designId: string | undefined;
  edit: InspectorEditContextValue;
  children: ReactNode;
}) {
  return (
    <DesignColorTokensProvider designId={designId}>
      <InspectorEditProvider value={edit}>{children}</InspectorEditProvider>
    </DesignColorTokensProvider>
  );
}
