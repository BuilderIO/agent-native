import { useEffect } from "react";

import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { isMailEditableTarget } from "./mail-workflow-keyboard";

const APP_SWITCH_KEYS: Record<string, "mail" | "calendar"> = {
  "1": "mail",
  "2": "calendar",
};

export function resolveAppSwitchDestination(
  event: Pick<
    KeyboardEvent,
    "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
  >,
): "mail" | "calendar" | null {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
    return null;
  return APP_SWITCH_KEYS[event.key] ?? null;
}

// Bare 1 and 2 move between the mail and calendar apps, matching the pair of
// shortcuts the rail buttons spell out. Any open composer, search or pane owns
// the keyboard first, so the switch only fires on an otherwise idle surface.
export function useAppSwitchShortcut({
  blocked,
  destination,
  onSwitch,
}: {
  blocked: boolean;
  destination: "mail" | "calendar";
  onSwitch: (destination: "mail" | "calendar") => void;
}) {
  useEffect(() => {
    const handle = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (event.defaultPrevented || blocked || info.overlayOpen) return;
      if (isMailEditableTarget(event.target)) return;
      const next = resolveAppSwitchDestination(event);
      if (!next) return;
      event.preventDefault();
      if (next !== destination) onSwitch(next);
    };
    return registerKeyHandler(handle);
  }, [blocked, destination, onSwitch]);
}
