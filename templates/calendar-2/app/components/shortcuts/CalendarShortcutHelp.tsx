import { openSettingsPage } from "@agent-native/core/client/navigation";
import { Kbd } from "@/components/ui/base-ui/kbd";
import { IconArrowRight, IconSearch, IconX } from "@tabler/icons-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { Button as ActionButton, Input } from "@/components/house/forms";
import {
  useCalendarHouseSurface,
  useIsHouseSkin,
} from "@/components/house/kit";
import { Button } from "@/components/ui/button";
import { calendarShortcutModifierGlyph } from "@/lib/calendar-keyboard-shortcuts";

import { filterCalendarShortcutHelpSections } from "./shortcut-catalog";
import type { CalendarShortcutHelpSection } from "./shortcut-catalog";
import type { CalendarShortcutSectionId } from "./shortcut-catalog";
import { platformShortcutHintParts, splitShortcutHint } from "./shortcut-hint";

import "./CalendarShortcutHelp.css";

export type { CalendarShortcutHelpSection } from "./shortcut-catalog";

type CalendarShortcutHelpProps = {
  open: boolean;
  initialQuery?: string;
  initialSection?: CalendarShortcutSectionId;
  onOpenChange: (open: boolean) => void;
  restoreFocusOnClose?: boolean;
  searchRef: RefObject<HTMLInputElement | null>;
  sections: CalendarShortcutHelpSection[];
  labels: {
    title: string;
    searchPlaceholder: string;
    noResults: string;
    globalShortcutsSetup: string;
    globalShortcutsSettingsLink: string;
    dayCountKeys: string;
    close: string;
  };
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function CalendarShortcutHelp({
  open,
  initialQuery = "",
  initialSection,
  onOpenChange,
  restoreFocusOnClose = true,
  searchRef,
  sections,
  labels,
}: CalendarShortcutHelpProps) {
  const house = useIsHouseSkin();
  const shortcutPanel = useCalendarHouseSurface("sheet", "shell.inspector");
  const Key = house ? Kbd : "kbd";
  const [query, setQuery] = useState("");
  const contentRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const visibleSections = filterCalendarShortcutHelpSections(sections, query);

  useEffect(() => {
    setQuery(open ? initialQuery : "");
  }, [initialQuery, open]);

  useLayoutEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      restoreFocusOnClose &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== searchRef.current
        ? document.activeElement
        : null;
    searchRef.current?.focus();
    return () => {
      const prior = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prior && prior.isConnected) {
        prior.focus();
      }
    };
  }, [open, restoreFocusOnClose, searchRef]);

  useEffect(() => {
    if (!open || !initialSection) return;
    const target = contentRef.current?.querySelector<HTMLElement>(
      `[data-section-id="${initialSection}"]`,
    );
    target?.scrollIntoView?.({ block: "start" });
  }, [initialSection, open]);

  useEffect(() => {
    if (!open) return;
    const focusSearch = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const isFindCombo =
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "f";
      const isSlashFocus =
        (event.key === "/" || event.key === "?") &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditableTarget(event.target);
      if (!isFindCombo && !isSlashFocus) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      searchRef.current?.focus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (event.key !== "Escape") return;
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"].calendar-command-menu',
        )
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
    };
    document.addEventListener("keydown", focusSearch, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", focusSearch, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [onOpenChange, open, searchRef]);

  useEffect(() => {
    if (!open) return;
    const insidePanel = (target: EventTarget | null) =>
      target instanceof Node && Boolean(panelRef.current?.contains(target));
    const keepFocusInside = (event: FocusEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (insidePanel(event.target)) return;
      searchRef.current?.focus();
    };
    let reclaim = 0;
    const keepTabbingInside = (event: FocusEvent) => {
      if (!insidePanel(event.target)) return;
      window.clearTimeout(reclaim);
      reclaim = window.setTimeout(() => {
        reclaim = 0;
        if (document.querySelector('[role="dialog"][data-state="open"]'))
          return;
        if (insidePanel(document.activeElement)) return;
        searchRef.current?.focus();
      }, 0);
    };
    document.addEventListener("focusin", keepFocusInside, true);
    document.addEventListener("focusout", keepTabbingInside, true);
    return () => {
      document.removeEventListener("focusin", keepFocusInside, true);
      document.removeEventListener("focusout", keepTabbingInside, true);
      window.clearTimeout(reclaim);
    };
  }, [open, searchRef]);

  if (!open) return null;

  return (
    <div className="calendar-shortcut-help-layer" {...shortcutPanel}>
      <div
        aria-hidden="true"
        className="calendar-shortcut-help-backdrop"
        onMouseDown={(event) => event.preventDefault()}
        style={{ pointerEvents: "none" }}
      />
      <div
        role="complementary"
        aria-label={labels.title}
        className="calendar-shortcut-help-panel"
        ref={panelRef}
      >
        <div className="calendar-shortcut-help-search-header">
          <div className="calendar-shortcut-help-search-wrap">
            <IconSearch
              aria-hidden="true"
              className="calendar-shortcut-help-search-glyph"
              size={12}
              stroke={1.75}
            />
            <Input
              aria-label={labels.searchPlaceholder}
              className="calendar-shortcut-help-search-field"
              placeholder={labels.searchPlaceholder}
              ref={searchRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          <ActionButton
            aria-label={labels.close}
            className={house ? undefined : "calendar-shortcut-help-close"}
            onClick={() => onOpenChange(false)}
            size={house ? "icon-xs" : "icon-sm"}
            type="button"
            variant="ghost"
          >
            <IconX size={14} aria-hidden="true" />
          </ActionButton>
        </div>
        <div
          className="calendar-shortcut-help-content"
          ref={contentRef}
          tabIndex={0}
        >
          {visibleSections.length > 0 ? (
            visibleSections.map(({ id, label, kind, rows }) => (
              <section
                className={`calendar-shortcut-help-section calendar-shortcut-help-section--${kind}`}
                data-section-id={id}
                key={label}
              >
                <h2
                  className={`calendar-shortcut-help-section-label calendar-shortcut-help-section-label--${kind}`}
                >
                  {label}
                </h2>
                <div className="calendar-shortcut-help-rows">
                  {rows.map(([rowLabel, key], rowIndex) => {
                    const hintParts = key
                      ? platformShortcutHintParts(
                          splitShortcutHint(key),
                          calendarShortcutModifierGlyph() === "⌘",
                        )
                      : [];
                    return (
                      <div
                        className={`calendar-shortcut-row${
                          key === "⌘K"
                            ? " calendar-shortcut-row-command-menu"
                            : key === "2–9"
                              ? " calendar-shortcut-row-display-2-9-days"
                              : key === "Shift+⌘E"
                                ? " calendar-shortcut-row-show-hide-weekends"
                                : key === ""
                                  ? " calendar-shortcut-row-subheading"
                                  : ""
                        }`}
                        key={`${rowLabel}-${rowIndex}`}
                      >
                        <span>{rowLabel}</span>
                        {key ? (
                          <span
                            className="calendar-shortcut-hint"
                            role="group"
                            aria-label={
                              key === "2–9" ? labels.dayCountKeys : key
                            }
                          >
                            {hintParts.map((part, partIndex) =>
                              part.kind === "key" ? (
                                <Key
                                  aria-hidden="true"
                                  className={
                                    house ? undefined : "calendar-shortcut-key"
                                  }
                                  key={`${part.kind}-${partIndex}`}
                                >
                                  {part.value}
                                </Key>
                              ) : (
                                <span
                                  className="calendar-shortcut-hint-text"
                                  key={`${part.kind}-${partIndex}`}
                                >
                                  {part.value}
                                </span>
                              ),
                            )}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          ) : (
            <div className="calendar-shortcut-help-no-results">
              <p role="status">{labels.noResults}</p>
              <p className="calendar-shortcut-help-setup">
                {labels.globalShortcutsSetup}
                {"\u00A0"}
                <Button
                  className="calendar-shortcut-help-settings-link"
                  onClick={() => {
                    onOpenChange(false);
                    openSettingsPage("calendar-general");
                  }}
                  size="sm"
                  type="button"
                  variant="link"
                >
                  {labels.globalShortcutsSettingsLink}
                  <IconArrowRight aria-hidden="true" size={12} stroke={1.5} />
                </Button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
