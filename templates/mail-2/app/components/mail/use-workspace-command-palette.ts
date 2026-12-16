import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useLocation, useNavigationType } from "react-router";

import { findPaletteCommandByShortcut } from "./command-palette-state";
import type { InboxThreadItem } from "./types";
import { useFocusOpener } from "./use-focus-opener";
import { useModalHistoryEntry } from "./use-modal-history-entry";

const VISIBILITY_MUTATION_ATTRIBUTES = new Set([
  "hidden",
  "aria-disabled",
  "data-disabled",
]);

const GENERATED_ELEMENT_ID_PREFIX = "radix-";
const ID_REFERENCE_ATTRIBUTES = [
  "aria-activedescendant",
  "aria-controls",
  "aria-labelledby",
  "aria-describedby",
] as const;

function normalizeGeneratedCommandIds(dialog: HTMLElement | null) {
  if (!dialog) return;
  const renamed = new Map<string, string>();
  const candidates = [dialog, ...dialog.querySelectorAll<HTMLElement>("[id]")];
  let index = 0;
  for (const element of candidates) {
    if (!element.id.startsWith(GENERATED_ELEMENT_ID_PREFIX)) continue;
    const next = `mail-command-id-${index}`;
    index += 1;
    renamed.set(element.id, next);
    element.id = next;
  }
  if (renamed.size === 0) return;
  for (const element of [
    dialog,
    ...dialog.querySelectorAll<HTMLElement>("*"),
  ]) {
    for (const attribute of ID_REFERENCE_ATTRIBUTES) {
      const value = element.getAttribute(attribute);
      const next = value === null ? undefined : renamed.get(value);
      if (next !== undefined) element.setAttribute(attribute, next);
    }
  }
}

export function useCloseCommandPaletteOnHistoryPop(
  commandOpen: boolean,
  closeCommandPalette: () => void,
) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousLocationKey = useRef(location.key);

  useEffect(() => {
    const locationChanged = previousLocationKey.current !== location.key;
    previousLocationKey.current = location.key;
    if (locationChanged && navigationType === "POP" && commandOpen) {
      closeCommandPalette();
    }
  }, [closeCommandPalette, commandOpen, location.key, navigationType]);
}

export function useWorkspaceCommandPalette() {
  const commandInputRef = useRef<HTMLInputElement>(null);
  const commandDialogPortalRef = useRef<HTMLDivElement>(null);
  const commandOpenerRef = useRef<HTMLElement | null>(null);
  const commandEscapeRef = useRef(false);
  const resolveOpener = useFocusOpener();
  const highlightedCommandItemRef = useRef<HTMLElement | null>(null);
  const commandStartsUnhighlightedRef = useRef(false);
  const pointerHoveredCommandItemRef = useRef<HTMLElement | null>(null);
  const keyboardPointerPriorityItemRef = useRef<HTMLElement | null>(null);
  const visibleCommandItemsRef = useRef<HTMLElement[]>([]);
  const visibleCommandItemsDirtyRef = useRef(true);
  const observerActiveRef = useRef(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [highlightedPaletteId, setHighlightedPaletteId] = useState<
    string | null
  >(null);
  const [commandThread, setCommandThread] = useState<InboxThreadItem | null>(
    null,
  );

  const measureVisibleCommandItems = useCallback(() => {
    const list = commandInputRef.current
      ?.closest(".mail-command-dialog-content")
      ?.querySelector(".mail-command-list");
    if (!list) {
      visibleCommandItemsRef.current = [];
      visibleCommandItemsDirtyRef.current = false;
      return visibleCommandItemsRef.current;
    }

    const items = Array.from(
      list.querySelectorAll<HTMLElement>("[cmdk-item]"),
    ).filter(
      (item) =>
        !item.hidden &&
        item.getAttribute("aria-disabled") !== "true" &&
        item.getAttribute("data-disabled") !== "true" &&
        item.getClientRects().length > 0,
    );
    visibleCommandItemsRef.current = items;
    visibleCommandItemsDirtyRef.current = false;
    return items;
  }, []);

  const getVisibleCommandItems = useCallback(() => {
    if (!observerActiveRef.current || visibleCommandItemsDirtyRef.current) {
      return measureVisibleCommandItems();
    }
    return visibleCommandItemsRef.current;
  }, [measureVisibleCommandItems]);

  const syncActiveDescendant = useCallback(() => {
    const input = commandInputRef.current;
    const id = highlightedCommandItemRef.current?.id;
    if (!input) return;
    if (id) {
      if (input.getAttribute("aria-activedescendant") !== id) {
        input.setAttribute("aria-activedescendant", id);
      }
    } else if (input.hasAttribute("aria-activedescendant")) {
      input.removeAttribute("aria-activedescendant");
    }
  }, []);

  const setHighlightedCommandItem = useCallback(
    (item: HTMLElement | null, source: "keyboard" | "pointer" = "keyboard") => {
      const current = highlightedCommandItemRef.current;
      if (
        current === item &&
        (!item || item.getAttribute("data-mail-command-highlighted") === "true")
      ) {
        syncActiveDescendant();
        return;
      }
      if (current !== item) {
        current?.removeAttribute("data-mail-command-highlighted");
      }
      highlightedCommandItemRef.current = item;
      item?.setAttribute("data-mail-command-highlighted", "true");
      syncActiveDescendant();
      setHighlightedPaletteId(item?.dataset.mailCommandId ?? null);
      if (!item || source === "pointer") return;

      item.scrollIntoView({ block: "nearest", inline: "nearest" });
      const list = item.closest<HTMLElement>(".mail-command-list");
      if (list && getVisibleCommandItems()[0] === item) {
        list.scrollTop = 0;
      }
    },
    [getVisibleCommandItems, syncActiveDescendant],
  );

  const highlightFirstCommandItem = useCallback(() => {
    const items = getVisibleCommandItems();
    const shortcutItem = findPaletteCommandByShortcut(
      items,
      commandInputRef.current?.value ?? "",
    );
    setHighlightedCommandItem(shortcutItem ?? items[0] ?? null);
  }, [getVisibleCommandItems, setHighlightedCommandItem]);

  useEffect(() => {
    if (!commandOpen) return;
    visibleCommandItemsDirtyRef.current = true;
  }, [commandOpen, commandQuery]);

  useEffect(() => {
    if (!commandOpen) {
      observerActiveRef.current = false;
      visibleCommandItemsRef.current = [];
      visibleCommandItemsDirtyRef.current = true;
      return;
    }

    const resolvePaletteContainer = () =>
      commandInputRef.current?.closest<HTMLElement>(
        ".mail-command-dialog-content",
      ) ?? commandDialogPortalRef.current;

    const clearSelectionSemantics = (invalidateVisible: boolean) => {
      normalizeGeneratedCommandIds(resolvePaletteContainer());
      if (invalidateVisible) {
        visibleCommandItemsDirtyRef.current = true;
      }
      const items = getVisibleCommandItems();
      const allItems = commandInputRef.current
        ?.closest(".mail-command-dialog-content")
        ?.querySelectorAll<HTMLElement>(".mail-command-list [cmdk-item]");

      allItems?.forEach((item) => {
        if (item.hasAttribute("aria-selected")) {
          item.removeAttribute("aria-selected");
        }
        if (item.hasAttribute("aria-current")) {
          item.removeAttribute("aria-current");
        }
      });

      if (!items.includes(highlightedCommandItemRef.current as HTMLElement)) {
        if (
          commandStartsUnhighlightedRef.current &&
          highlightedCommandItemRef.current === null
        ) {
          setHighlightedPaletteId(null);
        } else {
          highlightFirstCommandItem();
        }
      }

      if (!pointerHoveredCommandItemRef.current) {
        pointerHoveredCommandItemRef.current = items[0] ?? null;
      }
      syncActiveDescendant();
    };

    const handleResize = () => {
      visibleCommandItemsDirtyRef.current = true;
    };

    const observer = new MutationObserver((records) => {
      normalizeGeneratedCommandIds(resolvePaletteContainer());
      if (
        records.every(
          (record) =>
            record.target === commandInputRef.current &&
            record.attributeName === "aria-activedescendant",
        )
      ) {
        syncActiveDescendant();
        return;
      }
      const affectsVisibility = records.some(
        (record) =>
          record.type === "childList" ||
          (record.type === "attributes" &&
            record.attributeName !== null &&
            VISIBILITY_MUTATION_ATTRIBUTES.has(record.attributeName)),
      );
      clearSelectionSemantics(affectsVisibility);
    });

    const target = resolvePaletteContainer();
    if (target) {
      observerActiveRef.current = true;
      observer.observe(target, {
        attributes: true,
        attributeFilter: [
          "aria-selected",
          "aria-current",
          "aria-activedescendant",
          "id",
          "hidden",
          "aria-disabled",
          "data-disabled",
        ],
        childList: true,
        subtree: true,
      });
    }
    clearSelectionSemantics(true);
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      observerActiveRef.current = false;
      visibleCommandItemsRef.current = [];
      visibleCommandItemsDirtyRef.current = true;
      highlightedCommandItemRef.current?.removeAttribute(
        "data-mail-command-highlighted",
      );
      highlightedCommandItemRef.current = null;
      syncActiveDescendant();
      setHighlightedPaletteId(null);
      pointerHoveredCommandItemRef.current = null;
      keyboardPointerPriorityItemRef.current = null;
      commandStartsUnhighlightedRef.current = false;
    };
  }, [
    commandOpen,
    getVisibleCommandItems,
    highlightFirstCommandItem,
    syncActiveDescendant,
  ]);

  useEffect(() => {
    if (commandOpen) commandInputRef.current?.focus();
  }, [commandOpen]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") commandEscapeRef.current = true;
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      window.setTimeout(() => {
        commandEscapeRef.current = false;
      }, 0);
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp, true);
    };
  }, [commandOpen]);

  useEffect(() => {
    if (!commandOpen) setCommandQuery("");
  }, [commandOpen]);

  const setCommandOpenTracked = useCallback<Dispatch<SetStateAction<boolean>>>(
    (next) => {
      if (next === true) commandOpenerRef.current = resolveOpener();
      setCommandOpen(next);
    },
    [resolveOpener],
  );
  const closeCommandPalette = useCallback(() => {
    setCommandOpen(false);
    setCommandThread(null);
    const opener = commandOpenerRef.current;
    commandOpenerRef.current = null;
    const escapeClosed = commandEscapeRef.current;
    commandEscapeRef.current = false;
    if (escapeClosed) {
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => {
          const target = opener?.isConnected
            ? opener
            : document.querySelector<HTMLElement>(".mail-workspace");
          target?.focus({ preventScroll: true });
        }),
      );
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  useModalHistoryEntry(commandOpen, closeCommandPalette, () =>
    setCommandOpenTracked(true),
  );

  return {
    commandInputRef,
    commandDialogPortalRef,
    highlightedCommandItemRef,
    commandStartsUnhighlightedRef,
    pointerHoveredCommandItemRef,
    keyboardPointerPriorityItemRef,
    commandQuery,
    setCommandQuery,
    commandOpen,
    setCommandOpen: setCommandOpenTracked,
    highlightedPaletteId,
    commandThread,
    setCommandThread,
    getVisibleCommandItems,
    setHighlightedCommandItem,
    highlightFirstCommandItem,
    closeCommandPalette,
  };
}
