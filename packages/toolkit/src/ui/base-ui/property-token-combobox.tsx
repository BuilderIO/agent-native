import { IconBackspace, IconCheck, IconChevronDown } from "@tabler/icons-react";
import * as React from "react";

import type { PropertyNumberApi } from "./layout-properties.js";
import { Popover, PopoverPopup } from "./popover.js";

/** One row of the token list. */
export interface PropertyTokenOption {
  id: string;
  label: string;
  /** The value the row stands for, shown after the label. */
  detail?: string;
  icon?: React.ReactNode;
  /** The row is what the property is bound to or set to now. */
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface PropertyTokenOptionGroup {
  id: string;
  /** The group's heading. Leave it out for a group that needs none. */
  label?: string | undefined;
  options: readonly PropertyTokenOption[];
}

export type PropertyTokenListStatus = "ready" | "loading" | "error";

export interface PropertyTokenComboboxLabels {
  /** Names the list and the button that opens it. */
  open: string;
  detach: string;
  loading: string;
  error: string;
  empty: string;
  noMatches: string;
}

/** What the number field needs to become the combobox's input. */
export interface PropertyTokenComboboxField {
  apiRef: React.MutableRefObject<PropertyNumberApi | null>;
  /** The bound token's name, shown in place of the number. */
  textValue: string | undefined;
  onKeyDown: React.KeyboardEventHandler<HTMLInputElement>;
  onDraftChange: (draft: string) => void;
  inputProps: Pick<
    React.AriaAttributes,
    | "aria-activedescendant"
    | "aria-autocomplete"
    | "aria-controls"
    | "aria-expanded"
  > & { role: "combobox" };
  /** The open button, for the field's suffix; null without `showChevron`. */
  suffix: React.ReactNode;
}

type Row =
  | { kind: "detach"; id: string }
  | { kind: "option"; id: string; option: PropertyTokenOption };

const defaultLabels: PropertyTokenComboboxLabels = {
  open: "Tokens",
  detach: "Detach",
  loading: "Loading",
  error: "Could not load tokens",
  empty: "No tokens",
  noMatches: "No matches",
};

function isNumericDraft(draft: string) {
  const trimmed = draft.trim();
  return trimmed === "" || /^[-+]?[\d.(]/.test(trimmed);
}

function matches(option: PropertyTokenOption, needle: string) {
  return (
    option.label.toLowerCase().includes(needle) ||
    (option.detail?.toLowerCase().includes(needle) ?? false)
  );
}

/**
 * Binds a numeric property to a named value from a list. The list opens on
 * ArrowDown or its button and filters as the text stops looking like a number.
 * ArrowUp and ArrowDown move through it, Enter picks, Escape closes, and
 * Backspace detaches a bound token. Render a `PropertyNumber` from `children`
 * and spread the field onto it.
 * @import import { PropertyTokenCombobox } from "@agent-native/toolkit/ui/base-ui/property-token-combobox";
 */
export function PropertyTokenCombobox({
  groups,
  status = "ready",
  bound,
  mixed = false,
  disabled = false,
  onOpen,
  refocusKey,
  labels: labelOverrides,
  showChevron = true,
  chevronClassName,
  popupProps,
  container,
  children,
}: {
  groups:
    | readonly PropertyTokenOptionGroup[]
    | ((query: string) => readonly PropertyTokenOptionGroup[]);
  status?: PropertyTokenListStatus;
  bound?: { label: string; detach: () => void } | null;
  mixed?: boolean;
  disabled?: boolean;
  onOpen?: () => void;
  refocusKey?: string | undefined;
  labels?: Partial<PropertyTokenComboboxLabels>;
  showChevron?: boolean;
  chevronClassName?: string | undefined;
  popupProps?: Record<`data-${string}`, string>;
  container?: React.ComponentProps<typeof PopoverPopup>["container"];
  children: (field: PropertyTokenComboboxField) => React.ReactNode;
}) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const listId = React.useId();
  const apiRef = React.useRef<PropertyNumberApi | null>(null);
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const edited = React.useRef(false);
  const refocus = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const detachable = mixed ? null : (bound ?? null);

  const sections = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const listed =
      typeof groups === "function"
        ? groups(query)
        : needle
          ? groups.map((group) => ({
              ...group,
              options: group.options.filter((option) =>
                matches(option, needle),
              ),
            }))
          : groups;
    return listed.filter((group) => group.options.length > 0);
  }, [groups, query]);

  const rows = React.useMemo<Row[]>(
    () => [
      ...(detachable && !query
        ? [{ kind: "detach" as const, id: `${listId}-detach` }]
        : []),
      ...sections.flatMap((group) =>
        group.options.map((option) => ({
          kind: "option" as const,
          id: `${listId}-${option.id}`,
          option,
        })),
      ),
    ],
    [detachable, query, sections, listId],
  );
  const activeIndex = rows.length ? Math.min(active, rows.length - 1) : -1;
  const activeRow = activeIndex >= 0 ? rows[activeIndex] : undefined;
  const activeRowId = open ? activeRow?.id : undefined;
  React.useEffect(() => {
    if (!activeRowId) return;
    document.getElementById(activeRowId)?.scrollIntoView({ block: "nearest" });
  }, [activeRowId]);

  const openList = () => {
    onOpen?.();
    const current = rows.findIndex(
      (row) => row.kind === "option" && row.option.selected,
    );
    setActive(current >= 0 ? current : 0);
    setOpen(true);
  };
  const closeList = () => {
    setOpen(false);
    setQuery("");
  };
  const finish = () => {
    apiRef.current?.resetDraft();
    closeList();
    edited.current = false;
    apiRef.current?.blur();
  };

  React.useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    apiRef.current?.focus();
  }, [refocusKey]);

  const pick = (index: number) => {
    const row = rows.at(index);
    if (!row) return;
    finish();
    if (row.kind === "detach") {
      refocus.current = true;
      detachable?.detach();
    } else if (row.option.selected) {
      apiRef.current?.focus();
    } else if (!row.option.disabled) {
      refocus.current = true;
      row.option.onSelect();
    }
  };

  const onKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (event) => {
    const plain = !event.metaKey && !event.ctrlKey && !event.shiftKey;
    const backspace = event.key === "Backspace" || event.key === "Delete";
    if (!open) {
      if (
        event.key === "ArrowDown" &&
        plain &&
        (rows.length > 0 || status === "error")
      ) {
        event.preventDefault();
        openList();
      } else if (backspace && detachable && !edited.current) {
        event.preventDefault();
        finish();
        refocus.current = true;
        detachable.detach();
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!rows.length) {
        closeList();
        return;
      }
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : rows.length - 1;
      setActive((activeIndex + step) % rows.length);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      pick(activeIndex);
    } else if (backspace && detachable && !edited.current) {
      event.preventDefault();
      pick(0);
    } else if (
      event.key === "Escape" ||
      event.key === "Tab" ||
      event.key === "Enter"
    ) {
      closeList();
    }
  };

  const onDraftChange = (draft: string) => {
    edited.current = true;
    if (isNumericDraft(draft)) {
      closeList();
      return;
    }
    onOpen?.();
    setQuery(draft);
    setActive(0);
    setOpen(true);
  };

  const message =
    status === "loading"
      ? labels.loading
      : status === "error"
        ? labels.error
        : query
          ? labels.noMatches
          : labels.empty;

  const field: PropertyTokenComboboxField = {
    apiRef,
    textValue: detachable?.label,
    onKeyDown,
    onDraftChange,
    inputProps: {
      role: "combobox",
      "aria-expanded": open,
      "aria-controls": open ? listId : undefined,
      "aria-autocomplete": "list",
      "aria-activedescendant": open ? activeRow?.id : undefined,
    },
    // Decoration, as in Base UI's Combobox.Icon: the field is the trigger.
    suffix: showChevron ? (
      <IconChevronDown
        aria-hidden
        data-property-token-chevron=""
        className={chevronClassName}
      />
    ) : null,
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        if (
          details.reason === "outside-press" &&
          anchorRef.current?.contains(details.event.target as Node)
        ) {
          details.cancel();
          return;
        }
        closeList();
      }}
    >
      <div
        ref={anchorRef}
        className="property-token-combobox"
        data-bound={detachable ? "" : undefined}
        style={{ inlineSize: "100%", minInlineSize: 0 }}
        onFocusCapture={() => {
          edited.current = false;
          onOpen?.();
        }}
        // The whole field opens the list, as a combobox does; the scrub handle
        // keeps dragging.
        onClick={(event) => {
          if (disabled || open) return;
          const target = event.target as Element;
          if (target.closest(".number-field-scrub-area")) return;
          openList();
        }}
        onBlurCapture={(event) => {
          const next = event.relatedTarget as Node | null;
          if (!next || !anchorRef.current?.contains(next)) closeList();
        }}
      >
        {children(field)}
      </div>
      <PopoverPopup
        anchor={anchorRef}
        align="start"
        sideOffset={4}
        padding="none"
        width="max-content"
        initialFocus={false}
        finalFocus={false}
        // The listbox is the combobox's popup; the wrapper is not a dialog.
        role="presentation"
        container={container}
        {...popupProps}
      >
        <div
          id={listId}
          role="listbox"
          aria-label={labels.open}
          className="combobox-list property-token-list"
          data-size="sm"
          data-variant="solid"
          // As wide as the field; wider only when a row would otherwise clip.
          style={{
            minInlineSize: "var(--anchor-width)",
            maxHeight: "min(var(--available-height), 360px)",
          }}
        >
          {rows.length === 0 ? (
            <div className="combobox-empty">{message}</div>
          ) : status === "loading" || status === "error" ? (
            <div role="status" className="combobox-status">
              {message}
            </div>
          ) : null}
          {rows[0]?.kind === "detach" ? (
            <Row
              row={rows[0]}
              index={0}
              activeIndex={activeIndex}
              onPick={pick}
              onActive={setActive}
            >
              <span style={truncate}>{labels.detach}</span>
              <IconBackspace aria-hidden className="property-token-shortcut" />
            </Row>
          ) : null}
          {sections.map((group, groupIndex) => (
            <div
              key={group.id}
              role="group"
              aria-label={group.label}
              className="combobox-group"
            >
              {group.label ? (
                <div role="presentation" className="combobox-group-label">
                  {group.label}
                </div>
              ) : groupIndex > 0 || rows[0]?.kind === "detach" ? (
                <div role="separator" className="combobox-separator" />
              ) : null}
              {group.options.map((option) => {
                const index = rows.findIndex(
                  (row) => row.kind === "option" && row.option === option,
                );
                const row = rows.at(index);
                if (!row) return null;
                return (
                  <Row
                    key={row.id}
                    row={row}
                    index={index}
                    activeIndex={activeIndex}
                    onPick={pick}
                    onActive={setActive}
                  >
                    <span className="combobox-item-indicator">
                      {option.selected ? <IconCheck aria-hidden /> : null}
                    </span>
                    {option.icon}
                    <span style={truncate}>{option.label}</span>
                    {option.detail ? <small>{option.detail}</small> : null}
                  </Row>
                );
              })}
            </div>
          ))}
        </div>
      </PopoverPopup>
    </Popover>
  );
}

const truncate = {
  flex: 1,
  minInlineSize: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

function Row({
  row,
  index,
  activeIndex,
  onPick,
  onActive,
  children,
}: {
  row: Row;
  index: number;
  activeIndex: number;
  onPick: (index: number) => void;
  onActive: (index: number) => void;
  children: React.ReactNode;
}) {
  const highlighted = index === activeIndex;
  const option = row.kind === "option" ? row.option : undefined;
  return (
    <div
      id={row.id}
      role="option"
      aria-selected={option?.selected ?? false}
      aria-disabled={option?.disabled || undefined}
      data-highlighted={highlighted ? "" : undefined}
      data-disabled={option?.disabled ? "" : undefined}
      data-property-token-option={option ? option.id : row.kind}
      className="combobox-item property-token-option"
      onPointerDown={(event) => {
        event.preventDefault();
        if (!option?.disabled) onPick(index);
      }}
      onPointerMove={() => {
        if (!highlighted) onActive(index);
      }}
    >
      {children}
    </div>
  );
}
