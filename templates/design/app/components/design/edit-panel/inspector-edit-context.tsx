import { createContext, useContext, type ReactNode } from "react";

import { DesignColorTokensProvider } from "./design-color-tokens";
import type {
  CapturedStyleTarget,
  StylesByTargetHandler,
  TrackUndoableEdit,
} from "./style-change-types";

export interface InspectorEditContextValue {
  targets: readonly CapturedStyleTarget[];
  commitByTarget?: StylesByTargetHandler | undefined;
  trackUndoableEdit?: TrackUndoableEdit | undefined;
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
