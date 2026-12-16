import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

export function shouldShowPaletteNavHint(query: string, resultCount: number) {
  return query.toLowerCase().endsWith("j") && resultCount > 1;
}

export function paletteModifierLabel(platform: string) {
  return platform.includes("Mac") ? "⌘" : "Ctrl";
}

// Typing "j" in the search box usually means "move down"; the hint teaches
// the shortcut once more than one result is listed.
export function PaletteNavHint({
  query,
  countVisibleItems,
}: {
  query: string;
  countVisibleItems: () => number;
}) {
  const t = useT();
  const [count, setCount] = useState(0);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() =>
      setCount(countVisibleItems()),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [query, countVisibleItems]);
  if (!shouldShowPaletteNavHint(query, count)) return null;
  return (
    <div className="mail-palette-nav-hint" data-mail-palette-nav-hint>
      <span>{t("mail.workspace.commandNavHintPrefix")}</span>
      <kbd>{paletteModifierLabel(window.navigator.platform)}</kbd>
      <kbd>J</kbd>
      <span>{t("mail.workspace.commandNavHintSuffix")}</span>
    </div>
  );
}
