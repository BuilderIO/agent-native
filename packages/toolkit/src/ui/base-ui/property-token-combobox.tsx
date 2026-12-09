import {
  IconBackspace,
  IconCheck,
  IconChevronDown,
  IconCornerDownLeft,
  IconPlus,
  IconSearch,
  IconUnlink,
} from "@tabler/icons-react";
import * as React from "react";

import { IconButton } from "./button.js";
import { Input, InputSlot } from "./input.js";
import type { PropertyNumberApi } from "./layout-properties.js";
import { Popover, PopoverPopup } from "./popover.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./tooltip.js";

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
  /**
   * The options hold exactly the typed value. They are listed first, with no
   * heading, ahead of the row that uses the typed value.
   */
  matchesDraft?: boolean;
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
  /** Shown when the query matches nothing; a function gets the query. */
  noMatches: string | ((query: string) => string);
  /** The search field's placeholder. */
  search: string;
  /** Names the search field. */
  searchLabel: string;
}

/**
 * What the create form gets from the list it replaces. A popup the form opens
 * (a select, a menu) marks itself `data-property-token-popup` so focus and
 * presses inside it keep the list open.
 */
export interface PropertyTokenCreateFormApi {
  /** Returns to the list. */
  cancel: () => void;
  /** Closes the list once the form has applied its token. */
  done: () => void;
}

/** Rows made from the typed text, after any token that equals it. */
export interface PropertyTokenDraftRows {
  /** Labels the row that commits the typed text as a custom value. */
  use?: string | undefined;
  /** Labels the row that opens `form` in place of the list. */
  create?:
    | {
        label: string;
        form: (api: PropertyTokenCreateFormApi) => React.ReactNode;
      }
    | undefined;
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
  > & { role: "combobox"; title: string | undefined };
  /** The open button, for the field's suffix; null without `showChevron`. */
  suffix: React.ReactNode;
}

type Row =
  | { kind: "detach"; id: string }
  | { kind: "use"; id: string }
  | { kind: "create"; id: string }
  | { kind: "option"; id: string; option: PropertyTokenOption };

const defaultLabels: PropertyTokenComboboxLabels = {
  open: "Tokens",
  detach: "Detach",
  loading: "Loading",
  error: "Could not load tokens",
  empty: "No tokens",
  noMatches: "No matches",
  search: "Search or type a value",
  searchLabel: "Search tokens",
};

function matches(option: PropertyTokenOption, needle: string) {
  return (
    option.label.toLowerCase().includes(needle) ||
    (option.detail?.toLowerCase().includes(needle) ?? false)
  );
}

/**
 * Binds a numeric property to a named value from a list. Typing in the field,
 * ArrowDown, Alt+ArrowDown or the open button opens the list; the last two
 * move focus to its search field. Nothing is highlighted until the user moves
 * or types. ArrowUp and ArrowDown move through the rows, Enter picks the
 * highlighted row or commits the typed value, Escape restores the value and
 * closes, Tab commits, and Backspace detaches a bound token. `draftRows` adds
 * a row that uses the typed value and one that opens a create form in place
 * of the list. Render a `PropertyNumber` from `children` and spread the field
 * onto it.
 * @import import { PropertyTokenCombobox } from "@agent-native/toolkit/ui/base-ui/property-token-combobox";
 */
export function PropertyTokenCombobox({
  groups,
  status = "ready",
  bound,
  mixed = false,
  mixedDetach,
  leadingRows,
  draftRows,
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
  mixedDetach?: { label: string; detach: () => void } | null;
  leadingRows?: readonly PropertyTokenOption[];
  draftRows?: (query: string) => PropertyTokenDraftRows | null;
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
  const popupRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const edited = React.useRef(false);
  const refocus = React.useRef(false);
  const queryFromField = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(-1);
  const [creating, setCreating] = React.useState(false);
  const [searchFocusRequest, setSearchFocusRequest] = React.useState(0);
  const [openedForSearch, setOpenedForSearch] = React.useState(false);
  const detachable = mixed ? null : (bound ?? null);
  const detachRow = detachable
    ? { label: labels.detach, detach: detachable.detach }
    : mixed
      ? (mixedDetach ?? null)
      : null;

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
  const exact = sections.filter((group) => group.matchesDraft);
  const others = sections.filter((group) => !group.matchesDraft);
  const typed = query.trim() ? (draftRows?.(query) ?? null) : null;
  const leading = query.trim() ? [] : (leadingRows ?? []);

  const rows = React.useMemo<Row[]>(() => {
    const optionRows = (list: readonly PropertyTokenOptionGroup[]) =>
      list.flatMap((group) =>
        group.options.map((option) => ({
          kind: "option" as const,
          id: `${listId}-${option.id}`,
          option,
        })),
      );
    return [
      ...(detachRow && !query
        ? [{ kind: "detach" as const, id: `${listId}-detach` }]
        : []),
      ...leading.map((option) => ({
        kind: "option" as const,
        id: `${listId}-${option.id}`,
        option,
      })),
      ...optionRows(exact),
      ...(typed?.use ? [{ kind: "use" as const, id: `${listId}-use` }] : []),
      ...(typed?.create && exact.length === 0
        ? [{ kind: "create" as const, id: `${listId}-create` }]
        : []),
      ...optionRows(others),
    ];
  }, [detachRow, query, leading, exact, others, typed, listId]);
  const activeIndex =
    active >= 0 && rows.length ? Math.min(active, rows.length - 1) : -1;
  const activeRow = activeIndex >= 0 ? rows[activeIndex] : undefined;
  const activeRowId = open && !creating ? activeRow?.id : undefined;
  const selectedRowId = rows.find(
    (row) => row.kind === "option" && row.option.selected,
  )?.id;
  React.useEffect(() => {
    if (!activeRowId) return;
    document.getElementById(activeRowId)?.scrollIntoView({ block: "nearest" });
  }, [activeRowId]);
  React.useEffect(() => {
    if (!open || !selectedRowId) return;
    document
      .getElementById(selectedRowId)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, selectedRowId]);
  React.useEffect(() => {
    if (searchFocusRequest) searchRef.current?.focus();
  }, [searchFocusRequest]);

  const openList = (focusSearch: boolean) => {
    onOpen?.();
    setActive(-1);
    setCreating(false);
    setOpenedForSearch(focusSearch);
    setOpen(true);
    if (focusSearch) {
      apiRef.current?.resetDraft();
      edited.current = false;
    }
  };
  const closeList = () => {
    setOpen(false);
    setCreating(false);
    setQuery("");
    setActive(-1);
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

  const commitTyped = () => {
    const text = query;
    const typedInField = queryFromField.current;
    closeList();
    edited.current = false;
    if (typedInField) {
      apiRef.current?.blur();
    } else {
      apiRef.current?.commitText(text);
      apiRef.current?.focus();
    }
  };

  const pick = (index: number) => {
    const row = rows.at(index);
    if (!row) return;
    if (row.kind === "use") {
      commitTyped();
      return;
    }
    if (row.kind === "create") {
      apiRef.current?.resetDraft();
      edited.current = false;
      setActive(-1);
      setCreating(true);
      return;
    }
    finish();
    if (row.kind === "detach") {
      refocus.current = true;
      detachRow?.detach();
    } else if (row.option.selected) {
      apiRef.current?.focus();
    } else if (!row.option.disabled) {
      refocus.current = true;
      row.option.onSelect();
    }
  };

  const move = (key: "ArrowDown" | "ArrowUp") => {
    if (!rows.length) return;
    if (activeIndex < 0) {
      setActive(key === "ArrowDown" ? 0 : rows.length - 1);
      return;
    }
    const step = key === "ArrowDown" ? 1 : rows.length - 1;
    setActive((activeIndex + step) % rows.length);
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
        openList(event.altKey);
      } else if (backspace && detachRow && !edited.current) {
        event.preventDefault();
        finish();
        refocus.current = true;
        detachRow.detach();
      }
      return;
    }
    if (event.key === "ArrowDown" && event.altKey && plain) {
      event.preventDefault();
      setSearchFocusRequest((n) => n + 1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!rows.length) {
        closeList();
        return;
      }
      event.preventDefault();
      move(event.key);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      pick(activeIndex);
    } else if (backspace && detachRow && !edited.current) {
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

  const onSearchKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (
    event,
  ) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeIndex >= 0) pick(activeIndex);
      else if (typed?.use) commitTyped();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList();
      apiRef.current?.focus();
    } else if (event.key === "Tab") {
      closeList();
    }
  };

  const onDraftChange = (draft: string) => {
    edited.current = true;
    queryFromField.current = true;
    if (!open) {
      onOpen?.();
      setOpenedForSearch(false);
    }
    setQuery(draft);
    setActive(draft.trim() ? 0 : -1);
    setCreating(false);
    setOpen(true);
  };

  const noMatches =
    typeof labels.noMatches === "function"
      ? labels.noMatches(query.trim())
      : labels.noMatches;
  const message =
    status === "loading"
      ? labels.loading
      : status === "error"
        ? labels.error
        : query
          ? noMatches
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
      "aria-activedescendant": activeRowId,
      title: detachable?.label,
    },
    suffix: showChevron ? (
      <IconButton
        type="button"
        size="sm"
        variant="ghost"
        color="gray"
        tabIndex={-1}
        aria-label={labels.open}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        data-property-token-chevron=""
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (open) {
            closeList();
            return;
          }
          openList(true);
        }}
        className={chevronClassName}
      >
        <IconChevronDown aria-hidden />
      </IconButton>
    ) : null,
  };

  const insideCombobox = (node: Node | null) =>
    node !== null &&
    (anchorRef.current?.contains(node) === true ||
      popupRef.current?.contains(node) === true ||
      (node instanceof Element &&
        node.closest("[data-property-token-popup]") !== null));

  const rowProps = (row: Row, index: number) => ({
    row,
    index,
    activeIndex,
    onPick: pick,
    onActive: setActive,
  });
  const firstRows = [...leading, ...exact.flatMap((group) => group.options)];
  const optionRow = (option: PropertyTokenOption) => {
    const index = rows.findIndex(
      (row) => row.kind === "option" && row.option === option,
    );
    const row = rows.at(index);
    if (!row || index < 0) return null;
    return (
      <OptionRow key={row.id} {...rowProps(row, index)}>
        <OptionContent option={option} highlighted={index === activeIndex} />
      </OptionRow>
    );
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        if (
          details.reason === "outside-press" &&
          insideCombobox(details.event.target as Node)
        ) {
          details.cancel();
          return;
        }
        if (details.reason === "escape-key" && creating) {
          details.cancel();
          setCreating(false);
          setSearchFocusRequest((n) => n + 1);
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
        onBlurCapture={(event) => {
          if (!insideCombobox(event.relatedTarget as Node | null)) closeList();
        }}
      >
        {children(field)}
      </div>
      <PopoverPopup
        ref={popupRef}
        aria-label={labels.open}
        anchor={anchorRef}
        align="start"
        sideOffset={4}
        padding="none"
        width={
          creating
            ? "max(240px, var(--anchor-width))"
            : "max(200px, var(--anchor-width))"
        }
        initialFocus={openedForSearch ? searchRef : false}
        finalFocus={false}
        container={container}
        onBlurCapture={(event: React.FocusEvent<HTMLDivElement>) => {
          if (!insideCombobox(event.relatedTarget as Node | null)) closeList();
        }}
        {...popupProps}
      >
        <div className="property-token-search">
          <Input
            ref={searchRef}
            size="sm"
            role="combobox"
            aria-label={labels.searchLabel}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeRowId}
            placeholder={labels.search}
            value={query}
            data-property-token-search=""
            onValueChange={(next) => {
              queryFromField.current = false;
              setQuery(next);
              setActive(next.trim() ? 0 : -1);
              setCreating(false);
            }}
            onKeyDown={onSearchKeyDown}
          >
            <InputSlot side="left" aria-hidden>
              <IconSearch />
            </InputSlot>
          </Input>
        </div>
        <div
          id={listId}
          role="listbox"
          aria-label={labels.open}
          className="autocomplete-list"
          data-size="md"
          data-variant="soft"
          data-color="gray"
          style={{ maxHeight: "min(var(--available-height), 360px)" }}
        >
          {rows.length === 0 ? (
            <div
              className="autocomplete-empty"
              role="option"
              aria-disabled="true"
              aria-selected="false"
              aria-live="polite"
            >
              {message}
            </div>
          ) : null}
          {detachRow && rows[0]?.kind === "detach" ? (
            <OptionRow {...rowProps(rows[0], 0)}>
              <IconUnlink aria-hidden />
              <span style={truncate}>{detachRow.label}</span>
              <IconBackspace aria-hidden className="property-token-shortcut" />
            </OptionRow>
          ) : null}
          {firstRows.length > 0 ? (
            <div role="group" className="autocomplete-group">
              {firstRows.map((option) => optionRow(option))}
            </div>
          ) : null}
          {rows.map((row, index) =>
            row.kind === "use" ? (
              <OptionRow key={row.id} {...rowProps(row, index)}>
                <span style={truncate}>{typed?.use}</span>
                <IconCornerDownLeft
                  aria-hidden
                  className="property-token-shortcut"
                />
              </OptionRow>
            ) : row.kind === "create" && !creating ? (
              <OptionRow key={row.id} {...rowProps(row, index)}>
                <IconPlus aria-hidden />
                <span style={truncate}>{typed?.create?.label}</span>
              </OptionRow>
            ) : null,
          )}
          {creating && typed?.create ? (
            <div className="property-token-create">
              {typed.create.form({
                cancel: () => {
                  setCreating(false);
                  setSearchFocusRequest((n) => n + 1);
                },
                done: () => {
                  refocus.current = true;
                  closeList();
                  edited.current = false;
                },
              })}
            </div>
          ) : null}
          {others.map((group, groupIndex) => (
            <div
              key={group.id}
              role="group"
              aria-label={group.label}
              className="autocomplete-group"
            >
              {groupIndex === 0 &&
              (rows[0]?.kind !== "option" || firstRows.length > 0) ? (
                <div role="none" className="autocomplete-separator" />
              ) : null}
              {group.label ? (
                <div
                  role="presentation"
                  className="autocomplete-group-label"
                  title={group.label}
                  style={truncateBlock}
                >
                  {group.label}
                </div>
              ) : groupIndex > 0 ? (
                <div role="none" className="autocomplete-separator" />
              ) : null}
              {group.options.map((option) => optionRow(option))}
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

const truncateBlock = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

function OptionContent({
  option,
  highlighted,
}: {
  option: PropertyTokenOption;
  highlighted: boolean;
}) {
  return (
    <>
      {option.icon}
      <TruncatedName
        label={option.label}
        detail={option.detail}
        highlighted={highlighted}
      />
      {option.detail ? <small>{option.detail}</small> : null}
      {option.selected ? <IconCheck aria-hidden /> : null}
    </>
  );
}

function TruncatedName({
  label,
  detail,
  highlighted,
}: {
  label: string;
  detail: string | undefined;
  highlighted: boolean;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = React.useState(false);
  const [cut, setCut] = React.useState(false);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (node && (hovered || highlighted)) {
      setCut(node.scrollWidth > node.clientWidth);
    }
  }, [hovered, highlighted, label]);
  return (
    <Tooltip
      open={cut && (hovered || highlighted)}
      onOpenChange={(next) => setHovered(next)}
    >
      <TooltipTrigger
        render={<span ref={ref} style={truncate} />}
        data-property-token-name=""
      >
        {label}
      </TooltipTrigger>
      <TooltipPopup side="left" sideOffset={12}>
        <div>{label}</div>
        {detail ? <div>{detail}</div> : null}
      </TooltipPopup>
    </Tooltip>
  );
}

function OptionRow({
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
      className="autocomplete-item property-token-option"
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
