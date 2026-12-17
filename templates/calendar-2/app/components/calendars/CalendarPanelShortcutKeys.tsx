import { useSyncExternalStore } from "react";

import "./calendar-panel-shortcut-keys.css";

function subscribePlatform() {
  return () => {};
}

function readPlatform() {
  return navigator.platform;
}

export function CalendarPanelShortcutKeys({
  modifier = false,
}: {
  modifier?: boolean;
}) {
  const platform = useSyncExternalStore<string | null>(
    subscribePlatform,
    readPlatform,
    () => null,
  );
  if (modifier && platform === null) return null;
  return (
    <span className="calendar-panel-shortcut-keys">
      {modifier ? (
        <kbd>{/Mac|iPod|iPhone|iPad/.test(platform ?? "") ? "⌘" : "Ctrl"}</kbd>
      ) : null}
      <kbd>{"\\"}</kbd>
    </span>
  );
}
