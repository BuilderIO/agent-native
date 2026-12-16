import { useEffect } from "react";

import { INSPECTOR_CODE_SECTION_ATTRIBUTE } from "@/components/design/edit-panel/code-section";

export const SELECTION_SOURCE_CHIP = "agent-native:selection-source-chip";
export const SELECTION_SOURCE_ALT = "agent-native:selection-source-alt";
export const SELECTION_SOURCE_CHIP_CLICK =
  "agent-native:selection-source-chip-click";

function screenFrame(screenId: string): HTMLIFrameElement | null {
  return document.querySelector<HTMLIFrameElement>(
    `iframe[data-screen-iframe-id="${CSS.escape(screenId)}"]`,
  );
}

function post(screenId: string, message: Record<string, unknown>): void {
  screenFrame(screenId)?.contentWindow?.postMessage(message, "*");
}

export function revealInspectorCodeSection(root: ParentNode = document): void {
  const section = root.querySelector<HTMLElement>(
    `[${INSPECTOR_CODE_SECTION_ATTRIBUTE}]`,
  );
  if (!section) return;
  section.scrollIntoView({ block: "nearest" });
  const developer = section.querySelector<HTMLElement>("button[aria-expanded]");
  if (developer?.getAttribute("aria-expanded") === "false") developer.click();
  developer?.focus();
}

export function useSelectionSourceChip({
  screenId,
  label,
}: {
  screenId: string | null;
  label: string | null;
}): void {
  useEffect(() => {
    if (!screenId) return;
    const send = () =>
      post(screenId, { type: SELECTION_SOURCE_CHIP, text: label });
    send();
    const onLoad = (event: Event) => {
      if (event.target === screenFrame(screenId)) send();
    };
    document.addEventListener("load", onLoad, true);
    return () => {
      document.removeEventListener("load", onLoad, true);
      post(screenId, { type: SELECTION_SOURCE_CHIP, text: null });
    };
  }, [label, screenId]);

  useEffect(() => {
    if (!screenId || !label) return;
    const setHeld = (held: boolean) =>
      post(screenId, { type: SELECTION_SOURCE_ALT, held });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Alt") setHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Alt") setHeld(false);
    };
    const onBlur = () => setHeld(false);
    const onMessage = (event: MessageEvent) => {
      const frame = screenFrame(screenId);
      if (!frame || event.source !== frame.contentWindow) return;
      if (
        (event.data as { type?: unknown } | null)?.type ===
        SELECTION_SOURCE_CHIP_CLICK
      ) {
        revealInspectorCodeSection();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("message", onMessage);
    };
  }, [label, screenId]);
}
