import { IconHistory, IconX } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";

import "./CalendarTimeCombobox.css";

import {
  addRecentZoneId,
  highlightSegments,
  readRecentZoneIds,
  removeRecentZoneId,
  searchZones,
  zoneCityLabel,
  zoneCatalog,
  zoneRowTitle,
  zoneShortOffset,
} from "@/components/calendar-time-zones";
import type { ZoneEntry } from "@/components/calendar-time-zones";
import {
  EditorPopoverContent,
  FieldPopover as Popover,
  FieldAnchor as PopoverAnchor,
} from "@/components/CalendarEventEditorLayer";
import { Input } from "@/components/house/forms";

// Matches the layer's CSS width; placement uses it to decide whether it fits left of the editor.
const ZONE_LAYER_WIDTH = 380;

interface CalendarTimeZoneComboboxProps {
  /** IANA id of the zone being displayed. */
  value: string;
  ariaLabel: string;
  placeholder?: string;
  removeLabel: string;
  removeAction?: string | undefined;
  disabled?: boolean;
  readOnly?: boolean;
  /** Open and focus on mount, as the collapsed label hands over to this field. */
  autoFocus?: boolean;
  onSelect: (zoneId: string) => void;
  /** Fired once the field has closed without a selection. */
  onDismiss?: () => void;
}

export function CalendarTimeZoneCombobox({
  value,
  ariaLabel,
  placeholder,
  removeLabel,
  removeAction,
  disabled,
  readOnly,
  autoFocus,
  onSelect,
  onDismiss,
}: CalendarTimeZoneComboboxProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasReadOnly = useRef(readOnly);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [listNode, setListNode] = useState<HTMLDivElement | null>(null);
  const skipBlurRef = useRef(false);
  const selectFrameRef = useRef(0);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const seed = useMemo(
    () => [value, Intl.DateTimeFormat().resolvedOptions().timeZone, "UTC"],
    [value],
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readRecentZoneIds(seed),
  );

  const [entries, setEntries] = useState<ZoneEntry[] | null>(null);
  const current = useMemo(
    () =>
      entries?.find((entry) => entry.id === value) ?? {
        city: zoneCityLabel(value),
        shortOffset: zoneShortOffset(value),
        title: value,
      },
    [entries, value],
  );
  const rows = useMemo(
    () => searchZones(query ?? "", entries ?? [], recentIds),
    [entries, query, recentIds],
  );

  const openList = () => {
    setQuery(null);
    setRecentIds(readRecentZoneIds(seed));
    if (!entries) setEntries(zoneCatalog());
    setOpen(true);
    if (selectFrameRef.current !== 0)
      cancelAnimationFrame(selectFrameRef.current);
    selectFrameRef.current = requestAnimationFrame(() => {
      selectFrameRef.current = 0;
      inputRef.current?.select();
    });
  };

  useEffect(() => {
    return () => {
      if (selectFrameRef.current !== 0)
        cancelAnimationFrame(selectFrameRef.current);
    };
  }, []);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (wasReadOnly.current && !readOnly && autoFocus) {
      inputRef.current?.focus();
      openList();
    }
    wasReadOnly.current = readOnly;
  }, [readOnly]);

  const queryEmpty = !query;
  useEffect(() => {
    if (open && queryEmpty) {
      const index = rows.findIndex((row) => row.entry.id === value);
      setHighlighted(index >= 0 ? index : 0);
    }
  }, [open, queryEmpty, rows, value]);

  useEffect(() => {
    if (!open) return;
    const list = listNode;
    const row = list?.querySelector<HTMLElement>('[data-highlighted="true"]');
    if (!list || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(
        0,
        top - (list.clientHeight - row.offsetHeight) / 2,
      );
    }
  }, [open, highlighted, rows, listNode]);

  const close = (dismissed: boolean) => {
    setOpen(false);
    setQuery(null);
    if (dismissed) onDismiss?.();
  };

  const choose = (zoneId: string | undefined) => {
    if (zoneId) {
      setRecentIds(addRecentZoneId(zoneId, seed));
      if (zoneId !== value) onSelect(zoneId);
    }
    close(true);
  };

  const text = query ?? zoneRowLabel(current);

  return (
    <Popover open={open && !readOnly}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="calendar-event-editor-timezone-field">
          <span className="calendar-event-editor-timezone-offset">
            {current.shortOffset}
          </span>
          <Input
            ref={inputRef}
            className="calendar-event-editor-timezone-input"
            type="text"
            autoComplete="off"
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-autocomplete="list"
            aria-haspopup="listbox"
            placeholder={placeholder}
            value={text}
            disabled={disabled}
            readOnly={readOnly}
            onFocus={() => {
              if (!readOnly) openList();
            }}
            onChange={(change) => {
              setQuery(change.target.value);
              setHighlighted(0);
              setOpen(true);
            }}
            onBlur={() => {
              if (skipBlurRef.current) {
                skipBlurRef.current = false;
                return;
              }
              close(true);
            }}
            onKeyDown={(key) => {
              if (key.nativeEvent.isComposing || key.keyCode === 229) return;
              if (key.key === "Escape") {
                key.preventDefault();
                key.stopPropagation();
                skipBlurRef.current = true;
                close(true);
                key.currentTarget.blur();
                return;
              }
              if (readOnly) return;
              if (key.key === "Enter") {
                key.preventDefault();
                skipBlurRef.current = true;
                choose(rows[highlighted]?.entry.id);
                key.currentTarget.blur();
                return;
              }
              if (key.key === "ArrowDown" || key.key === "ArrowUp") {
                key.preventDefault();
                if (!open) {
                  openList();
                  return;
                }
                if (rows.length === 0) return;
                const step = key.key === "ArrowDown" ? 1 : -1;
                setHighlighted((index) =>
                  Math.min(rows.length - 1, Math.max(0, index + step)),
                );
              }
            }}
          />
        </div>
      </PopoverAnchor>
      <EditorPopoverContent
        anchorRef={anchorRef}
        width={ZONE_LAYER_WIDTH}
        className="calendar-zone-combobox"
        role="presentation"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
      >
        <div
          ref={setListNode}
          role="listbox"
          aria-label={ariaLabel}
          className="calendar-time-combobox-list"
          style={{ maxHeight: 298 }}
        >
          {rows.map((row, index) => {
            const title = zoneRowTitle(row.entry);
            return (
              <div key={`${index}-${row.entry.id}`}>
                {row.showDivider ? (
                  <div className="calendar-time-combobox-divider" />
                ) : null}
                <div
                  role="option"
                  aria-selected={row.entry.id === value}
                  data-highlighted={index === highlighted ? "true" : undefined}
                  className="calendar-time-combobox-item"
                  onMouseMove={() => {
                    if (index !== highlighted) setHighlighted(index);
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    skipBlurRef.current = true;
                    choose(row.entry.id);
                    inputRef.current?.blur();
                  }}
                >
                  <span className="calendar-zone-combobox-offset">
                    {row.entry.longOffset}
                  </span>
                  <span
                    className="calendar-zone-combobox-title"
                    data-dimmed={query ? "true" : undefined}
                  >
                    {highlightSegments(title, query ?? "").map((segment, at) =>
                      segment.match ? (
                        <strong key={at}>{segment.text}</strong>
                      ) : (
                        segment.text
                      ),
                    )}
                  </span>
                  {row.isRecent ? (
                    <button
                      type="button"
                      className="calendar-zone-combobox-remove"
                      aria-label={removeLabel}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setRecentIds(removeRecentZoneId(row.entry.id, seed));
                      }}
                    >
                      {removeAction ?? (
                        <>
                          <IconHistory
                            size={14}
                            className="calendar-zone-combobox-remove-recent"
                            aria-hidden="true"
                          />
                          <IconX
                            size={12}
                            className="calendar-zone-combobox-remove-hover"
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </EditorPopoverContent>
    </Popover>
  );
}

function zoneRowLabel(entry: { city: string; title: string }): string {
  return entry.city || entry.title;
}
