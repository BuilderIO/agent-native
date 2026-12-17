import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  EditorPopoverContent,
  FieldPopover as Popover,
  FieldAnchor as PopoverAnchor,
} from "@/components/CalendarEventEditorLayer";

import "./EventSuggestMenu.css";

export interface SuggestMenuRow {
  key: string;
  // Rows without a handler (section titles, dividers) are skipped by arrows.
  selectable: boolean;
  render: (state: { highlighted: boolean }) => ReactNode;
}

export interface SuggestMenuController {
  highlight: number;
  setHighlight: (index: number) => void;
  /** Returns true when the key was consumed by the open menu. */
  handleKeyDown: (event: KeyboardEvent<HTMLElement>) => boolean;
}

export function useSuggestMenu({
  rows,
  open,
  autoHighlight = true,
  onSelect,
  onClose,
}: {
  rows: SuggestMenuRow[];
  open: boolean;
  autoHighlight?: boolean;
  onSelect: (index: number) => void;
  onClose: () => void;
}): SuggestMenuController {
  const [highlight, setHighlight] = useState(-1);
  const signature = rows.map((row) => row.key).join("\u0000");

  useEffect(() => {
    setHighlight(autoHighlight ? rows.findIndex((row) => row.selectable) : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, open, autoHighlight]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.nativeEvent?.isComposing || event.keyCode === 229) return false;
      if (!open || !rows.length) return false;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return true;
      }
      if (event.key === "Tab") {
        onClose();
        return false;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        let next = highlight < 0 ? (step === 1 ? -1 : rows.length) : highlight;
        let found = -1;
        for (let count = 0; count < rows.length; count++) {
          next = (next + step + rows.length) % rows.length;
          if (rows[next]?.selectable) {
            found = next;
            break;
          }
        }
        setHighlight(found);
        return true;
      }
      if (
        event.key === "Enter" &&
        highlight >= 0 &&
        rows[highlight]?.selectable
      ) {
        event.preventDefault();
        onSelect(highlight);
        return true;
      }
      return false;
    },
    [highlight, onClose, onSelect, open, rows],
  );

  return { highlight, setHighlight, handleKeyDown };
}

export function EventSuggestMenu({
  className,
  open,
  inline = false,
  anchorRef,
  rows,
  controller,
  onSelect,
  width,
  maxHeight,
  label,
}: {
  className?: string;
  open: boolean;
  inline?: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  rows: SuggestMenuRow[];
  controller: SuggestMenuController;
  onSelect: (index: number) => void;
  width: number;
  maxHeight?: number | string;
  label: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>("[data-highlighted='true']")
      ?.scrollIntoView({ block: "nearest" });
  }, [controller.highlight]);

  const list = (
    <div
      ref={listRef}
      className="calendar-suggest-menu-list"
      role="listbox"
      aria-label={label}
      style={maxHeight ? { maxHeight } : undefined}
      onMouseDown={(event) => event.preventDefault()}
    >
      {rows.map((row, index) => (
        <div
          key={row.key}
          role={row.selectable ? "option" : "presentation"}
          aria-selected={
            row.selectable ? controller.highlight === index : undefined
          }
          data-highlighted={controller.highlight === index}
          data-selectable={row.selectable}
          className="calendar-suggest-menu-row"
          onMouseMove={() => {
            if (row.selectable && controller.highlight !== index) {
              controller.setHighlight(index);
            }
          }}
          onClick={() => {
            if (row.selectable) onSelect(index);
          }}
        >
          {row.render({ highlighted: controller.highlight === index })}
        </div>
      ))}
    </div>
  );

  if (inline) {
    if (!open || rows.length === 0) return null;
    return (
      <div
        className={[
          "calendar-suggest-menu",
          className,
          "calendar-suggest-menu--inline",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {list}
      </div>
    );
  }

  return (
    <Popover open={open && rows.length > 0}>
      <PopoverAnchor virtualRef={anchorRef as RefObject<HTMLElement>} />
      <EditorPopoverContent
        anchorRef={anchorRef}
        width={width}
        className={["calendar-suggest-menu", className]
          .filter(Boolean)
          .join(" ")}
        style={{ width }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (anchorRef.current?.contains(event.target as Node)) {
            event.preventDefault();
          }
        }}
      >
        {list}
      </EditorPopoverContent>
    </Popover>
  );
}

/** Wraps matched characters of `text` in <strong>, mirroring the fuzzy highlight of suggestion rows. */
export function HighlightedText({
  text,
  query,
}: {
  text: string;
  query: string;
}) {
  const needle = query.trim();
  const match = needle
    ? new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").exec(text)
    : null;
  if (!match) return <>{text}</>;
  const index = match.index;
  return (
    <>
      {text.slice(0, index)}
      <strong>{text.slice(index, index + match[0].length)}</strong>
      {text.slice(index + match[0].length)}
    </>
  );
}
