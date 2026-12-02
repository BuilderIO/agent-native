import type { SourceAnchor } from "@shared/app-frames";
import { useCallback, useState } from "react";

import { useInteractSourceFiles } from "./use-interact-source-files";
import { usePickedSourceAnchor } from "./use-picked-source-anchor";

export function useInteractCodePanel({
  enabled,
  interactActive,
  screenId,
  pickRect,
}: {
  enabled: boolean;
  interactActive: boolean;
  screenId: string | null;
  pickRect: { left: number; top: number; width: number; height: number } | null;
}): {
  available: boolean;
  open: boolean;
  toggle: () => void;
  close: () => void;
  sourceFiles: ReturnType<typeof useInteractSourceFiles>;
  anchor: SourceAnchor | null;
} {
  const [open, setOpen] = useState(false);
  const shown = open && enabled && interactActive;
  const sourceFiles = useInteractSourceFiles({ open: shown, screenId });
  const anchor = usePickedSourceAnchor({
    enabled: shown,
    screenId,
    pickRect,
  });
  const toggle = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => setOpen(false), []);
  return {
    available: enabled,
    open: shown,
    toggle,
    close,
    sourceFiles,
    anchor,
  };
}
