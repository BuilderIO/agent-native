import { writeClientAppState } from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/use-session";
import { useCallback, useEffect, useRef, useState } from "react";

import { TAB_ID } from "../../lib/tab-id";
import type { LocalComposeField } from "./LocalCompose";

export function useWorkspaceOverlaySync(
  commandOpen: boolean,
  composeOpen: boolean,
  localDraftId: string | null,
) {
  const openOverlay = commandOpen ? "command" : composeOpen ? "composer" : null;
  const focusedField = useRef<LocalComposeField | null>(null);
  const [composeFocused, setComposeFocused] = useState(false);
  const sessionReady = useSession().status === "authenticated";
  const publish = useCallback(() => {
    if (!sessionReady) return;
    void writeClientAppState(
      `mail-workspace:${TAB_ID}`,
      {
        openOverlay,
        composerDraftId: localDraftId,
        focusedComposerField:
          openOverlay === "composer" ? focusedField.current : null,
      },
      { requestSource: TAB_ID },
    ).catch((error) => {
      console.error("Failed to sync Mail workspace state.", error);
    });
  }, [localDraftId, openOverlay, sessionReady]);
  const publishFocus = useRef<(() => void) | null>(null);
  useEffect(() => {
    publishFocus.current = openOverlay === "composer" ? publish : null;
    publish();
    return () => {
      publishFocus.current = null;
    };
  }, [openOverlay, publish]);

  const setFocusedComposerField = useCallback(
    (field: LocalComposeField | null) => {
      const previous = focusedField.current;
      if (field === previous) return;
      focusedField.current = field;
      if ((previous === null) !== (field === null))
        setComposeFocused(field !== null);
      publishFocus.current?.();
    },
    [],
  );

  return { composeFocused, setFocusedComposerField };
}
