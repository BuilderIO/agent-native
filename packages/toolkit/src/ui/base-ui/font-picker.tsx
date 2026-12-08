import {
  type FontPickerOwnProps,
  fontPickerProps,
} from "@agent-native/design-system";
import { IconBackspace, IconCheck, IconChevronDown } from "@tabler/icons-react";
import * as React from "react";

import {
  buildFontPickerRows,
  displayFontFamilyName,
  FONT_FAMILY_OPTIONS,
  firstFamilyKey,
  type FontFamilySelectOption,
  FontPickerRowLabel,
  type FontPickerRow,
  type FontPickerSource,
  useFontPreviewPrefetch,
  useWarmWhenIdle,
  warmFontPickerPreviews,
} from "../../design-tweaks/font-picker-support.js";
import {
  type GoogleFontCatalogState,
  loadGoogleFontCatalog,
  resolveGoogleFont,
  useGoogleFontCatalog,
  useGoogleFontPreviewVersion,
} from "../../design-tweaks/google-fonts.js";
import { cn } from "../../utils.js";
import { isComposingKey } from "../is-composing-key.js";
import { Badge } from "./badge.js";
import { Input, InputSlot } from "./input.js";
import { Popover, PopoverPopup } from "./popover.js";
import { splitProps } from "./props.js";

export type { FontPickerSource } from "../../design-tweaks/font-picker-support.js";

export type FontPickerTab = "fonts" | "tokens";

/** A font-family token, chosen as `var(<cssVar>)`. */
export interface FontPickerToken {
  name: string;
  cssVar: string;
  /** The font stack the token holds; its row is drawn in it. */
  value: string;
}

/** The design's font tokens: loading, unreadable, or read. */
export type FontPickerTokens =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; tokens: readonly FontPickerToken[] };

const GENERIC_FAMILIES = new Set([
  "inherit",
  "initial",
  "unset",
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "math",
  "emoji",
  "fangsong",
]);

/** The picker's copy, English by default. */
export interface FontPickerLabels {
  popup: string;
  mixed: string;
  tokens: string;
  addFont: string;
  catalogUnavailable: string;
  noFonts: string;
  tokensLoading: string;
  tokensError: string;
  noTokens: string;
  detach: string;
}

/** Glyphs for the popup's buttons, the search field and the selected row. */
export interface FontPickerIcons {
  check: React.ReactNode;
}

type DataAttributes = Partial<Record<`data-${string}`, string | undefined>>;

export interface FontPickerProps
  extends
    Omit<
      React.ComponentPropsWithoutRef<"input">,
      "value" | "defaultValue" | "onChange" | "color" | "size"
    >,
    FontPickerOwnProps {
  /** The font stack, or `var(--token)` for a font token. */
  value: string;
  onValueChange: (value: string) => void;
  /** Fonts offered beside the catalog; generic families and uploads among them. */
  options?: readonly FontFamilySelectOption[];
  /** The selection holds several fonts; the trigger reads `labels.mixed`. */
  mixed?: boolean;
  /** Fonts the document already uses, listed first under "In this design". */
  documentFonts?: readonly string[];
  /** Opt into fetching Google Fonts previews and the shared catalog. Defaults to offline. */
  googleFonts?: boolean;
  /** A host-supplied catalog. Searching it never requires remote previews. */
  catalog?: GoogleFontCatalogState;
  /** A leading glyph inside the field, before the font. */
  icon?: React.ReactNode;
  /** The design's font tokens. Without them the list has no Tokens group. */
  tokens?: FontPickerTokens;
  /** Lists Detach first under Tokens while `value` is a token. */
  onDetach?: () => void;
  /** Adds an "Add font" button that calls this, after the popover closes. */
  onUpload?: () => void;
  /** Disables "Add font" while an upload runs. */
  uploading?: boolean;
  onOpenChange?: (open: boolean) => void;
  labels?: Partial<FontPickerLabels>;
  icons?: Partial<FontPickerIcons>;
  /** Attributes for the popup, such as a host's `data-*` region marker. */
  popupProps?: React.HTMLAttributes<HTMLDivElement> & DataAttributes;
}

const DEFAULT_LABELS: FontPickerLabels = {
  popup: "Font",
  mixed: "Mixed",
  tokens: "Tokens",
  addFont: "Add font",
  catalogUnavailable: "Couldn't load the full font library.",
  noFonts: "No fonts",
  tokensLoading: "Loading tokens",
  tokensError: "Couldn't load tokens.",
  noTokens: "No font tokens",
  detach: "Detach token",
};

const DEFAULT_ICONS: FontPickerIcons = {
  check: <IconCheck />,
};

const DEFAULT_OPTIONS: readonly FontFamilySelectOption[] =
  FONT_FAMILY_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label ?? displayFontFamilyName(option.value),
  }));

const OFFLINE_CATALOG: GoogleFontCatalogState = { status: "idle" };
const ROW_HEIGHT = 20;
const SEPARATOR_HEIGHT = 9;
const LIST_HEIGHT = 368;
const POPUP_CLEARANCE = 448 + 8;
const SCREEN_ROWS = Math.ceil(LIST_HEIGHT / ROW_HEIGHT);
const OVERSCAN = 4;

type ListRow = FontPickerRow | { kind: "action"; key: string; label: string };

const DETACH_KEY = "detach";

const TOKEN_VALUE = /^var\(\s*(--[\w-]+)\s*(?:,[\s\S]*)?\)$/;

function tokenVar(value: string): string | undefined {
  return TOKEN_VALUE.exec(value.trim())?.[1];
}

type OptionRow = Extract<FontPickerRow, { kind: "option" }>;

function matchTokens(
  tokens: readonly FontPickerToken[],
  search: string,
  catalogFonts: GoogleFontCatalogState,
): OptionRow[] {
  const query = search.trim().toLocaleLowerCase();
  const prefix: FontPickerToken[] = [];
  const contains: FontPickerToken[] = [];
  for (const token of tokens) {
    const name = token.name.toLocaleLowerCase();
    if (!query || name.startsWith(query)) prefix.push(token);
    else if (name.includes(query)) contains.push(token);
  }
  const fonts =
    catalogFonts.status === "ready" ? catalogFonts.fonts : undefined;
  return [...prefix, ...contains].map((token) => {
    const font = resolveGoogleFont(firstFamilyKey(token.value), fonts);
    return {
      kind: "option",
      key: `token:${token.cssVar}`,
      value: `var(${token.cssVar})`,
      label: token.name,
      previewFamily: token.value,
      ...(font ? { font } : {}),
    };
  });
}

/**
 * Picks a font for text. The field names the font and is a combobox: clicking
 * it opens one list, the design's font-family tokens under a Tokens heading
 * and then the fonts, each name drawn in its own face, and typing in the field
 * filters it. "Add font" hands off to the host's upload. Arrow keys move
 * through the list and Enter chooses.
 *
 * @import import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
 */
const FontPicker = React.forwardRef<HTMLDivElement, FontPickerProps>(
  (props, ref) => {
    const [
      ,
      {
        className,
        value,
        onValueChange,
        options = DEFAULT_OPTIONS,
        mixed = false,
        documentFonts,
        googleFonts = false,
        catalog,
        tokens,
        icon,
        onDetach,
        onUpload,
        uploading = false,
        onOpenChange,
        labels: labelsProp,
        icons: iconsProp,
        popupProps,
        onPointerEnter,
        onPointerDown,
        onFocus,
        ...rest
      },
    ] = splitProps(fontPickerProps, props);
    const labels = { ...DEFAULT_LABELS, ...labelsProp };
    const icons = { ...DEFAULT_ICONS, ...iconsProp };
    const [open, setOpen] = React.useState(false);
    const [side, setSide] = React.useState<"bottom" | "left" | "right">(
      "bottom",
    );
    const triggerRef = React.useRef<HTMLDivElement | null>(null);
    const setTriggerRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        triggerRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );
    const source: FontPickerSource = "all";
    const [search, setSearch] = React.useState("");
    const [typing, setTyping] = React.useState(false);
    const [activeIndex, setActiveIndex] = React.useState(-1);
    const [scrollTop, setScrollTop] = React.useState(0);
    const viewportRef = React.useRef<HTMLDivElement>(null);
    const listId = React.useId();
    const sharedCatalog = useGoogleFontCatalog();
    const catalogState =
      catalog ?? (googleFonts ? sharedCatalog : OFFLINE_CATALOG);
    const catalogFonts =
      catalogState.status === "ready" ? catalogState.fonts : undefined;
    useGoogleFontPreviewVersion();

    const selectedVar = mixed ? undefined : tokenVar(value);
    const selectedToken =
      selectedVar !== undefined && tokens?.status === "ready"
        ? tokens.tokens.find((token) => token.cssVar === selectedVar)
        : undefined;
    const selectedLabel = mixed
      ? labels.mixed
      : (selectedToken?.name ??
        options.find((option) => option.value === value)?.label ??
        displayFontFamilyName(value));
    const selectedKey =
      mixed || selectedVar !== undefined ? "" : firstFamilyKey(value);
    const tokenChip =
      selectedVar === undefined
        ? undefined
        : selectedToken
          ? displayFontFamilyName(selectedToken.value)
          : selectedVar.replace(/^--/, "");

    const documentFontsKey = (documentFonts ?? []).join("\n");
    const optionsKey = options
      .map((option) => `${option.value}\t${option.label}`)
      .join("\n");
    const optionsRef = React.useRef(options);
    optionsRef.current = options;
    const fontRows = React.useMemo(
      () =>
        buildFontPickerRows({
          options: optionsRef.current,
          catalogFonts,
          documentFonts: documentFontsKey ? documentFontsKey.split("\n") : [],
          search,
          source,
          labels: {},
        }).filter(
          (row) =>
            row.kind !== "option" ||
            !GENERIC_FAMILIES.has(firstFamilyKey(row.value)),
        ),
      [optionsKey, catalogFonts, documentFontsKey, search, source],
    );
    const detachable = onDetach !== undefined && selectedVar !== undefined;
    const tokenRows = React.useMemo(
      () =>
        tokens?.status === "ready"
          ? [
              ...(detachable && !search.trim()
                ? [
                    {
                      kind: "option" as const,
                      key: DETACH_KEY,
                      value: DETACH_KEY,
                      label: labels.detach,
                      previewFamily: "inherit",
                    },
                  ]
                : []),
              ...matchTokens(tokens.tokens, search, catalogState),
            ]
          : [],
      [tokens, search, catalogState, detachable, labels.detach],
    );
    const rows: readonly ListRow[] = React.useMemo(
      () => [
        ...tokenRows,
        ...(tokenRows.length && fontRows.length
          ? [{ kind: "header", key: "separator", label: "" } as const]
          : []),
        ...fontRows,
        ...(onUpload
          ? [
              {
                kind: "action",
                key: "add-font",
                label: labels.addFont,
              } as const,
            ]
          : []),
      ],
      [tokenRows, fontRows, onUpload, labels.addFont],
    );
    const selectedIndex = rows.findIndex((row) =>
      row.kind !== "option"
        ? false
        : selectedVar !== undefined
          ? row.value === `var(${selectedVar})`
          : selectedKey !== "" &&
            !row.value.startsWith("var(") &&
            firstFamilyKey(row.value) === selectedKey,
    );

    const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const actionIndex = onUpload ? rows.length - 1 : -1;
    const actionRow = actionIndex >= 0 ? rows[actionIndex] : undefined;
    const scrollCount = onUpload ? rows.length - 1 : rows.length;
    const last = Math.min(
      scrollCount,
      Math.ceil((scrollTop + LIST_HEIGHT) / ROW_HEIGHT) + OVERSCAN,
    );
    const visibleRows = rows.slice(first, last);
    const separatorIndex = rows.findIndex((row) => row.kind === "header");
    const rowTop = (index: number) =>
      separatorIndex >= 0 && index > separatorIndex
        ? (index - 1) * ROW_HEIGHT + SEPARATOR_HEIGHT
        : index * ROW_HEIGHT;

    const previewRows = React.useMemo(
      () =>
        rows.map(
          (row): FontPickerRow =>
            row.kind === "action"
              ? { kind: "header", key: row.key, label: row.label }
              : row,
        ),
      [rows],
    );
    const noteScroll = useFontPreviewPrefetch({
      open: open && googleFonts,
      rows: previewRows,
      first,
      last,
      search,
      screenRows: SCREEN_ROWS,
    });

    const warm = () => {
      if (!googleFonts) return;
      warmFontPickerPreviews({
        options,
        documentFonts: documentFontsKey ? documentFontsKey.split("\n") : [],
        selectedKey,
        screenRows: SCREEN_ROWS,
        ...(catalog !== undefined ? { catalog } : {}),
      });
    };
    useWarmWhenIdle(warm);

    const scrollToIndex = (index: number, center = false) => {
      const viewport = viewportRef.current;
      if (!viewport || index === actionIndex) return;
      const height = viewport.clientHeight || LIST_HEIGHT;
      const top = rowTop(index);
      let next = viewport.scrollTop;
      if (center) next = top - (height - ROW_HEIGHT) / 2;
      else if (top < next) next = top;
      else if (top + ROW_HEIGHT > next + height) {
        next = top + ROW_HEIGHT - height;
      }
      next = Math.max(0, next);
      viewport.scrollTop = next;
      setScrollTop(next);
    };

    const firstOptionIndex = (
      list: readonly ListRow[],
      from: number,
      step: 1 | -1,
    ) => {
      for (let index = from; index >= 0 && index < list.length; index += step) {
        if (list[index]?.kind !== "header") return index;
      }
      return -1;
    };

    const resetList = () => {
      setActiveIndex(-2);
      const viewport = viewportRef.current;
      if (viewport) viewport.scrollTop = 0;
      setScrollTop(0);
    };

    const changeOpen = (next: boolean) => {
      const trigger = triggerRef.current;
      const view = trigger?.ownerDocument.defaultView;
      if (next && trigger && view) {
        const box = trigger.getBoundingClientRect();
        setSide(
          view.innerHeight - box.bottom >= POPUP_CLEARANCE
            ? "bottom"
            : box.left >= view.innerWidth - box.right
              ? "left"
              : "right",
        );
      }
      setOpen(next);
      onOpenChange?.(next);
      if (!next) {
        setSearch("");
        setTyping(false);
        setScrollTop(0);
        return;
      }
      if (googleFonts && catalog === undefined) void loadGoogleFontCatalog();
      const index =
        selectedIndex >= 0 ? selectedIndex : firstOptionIndex(rows, 0, 1);
      setActiveIndex(index);
      requestAnimationFrame(() => scrollToIndex(Math.max(index, 0), true));
    };

    const choose = (row: ListRow) => {
      if (row.kind === "header") return;
      changeOpen(false);
      if (row.kind === "action") onUpload?.();
      else if (row.value === DETACH_KEY) onDetach?.();
      else onValueChange(row.value);
    };

    const effectiveActive =
      activeIndex === -2 ? firstOptionIndex(rows, 0, 1) : activeIndex;

    const onFieldKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (isComposingKey(event)) return;
      if (!open) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          changeOpen(true);
        }
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        changeOpen(false);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const start =
          effectiveActive < 0
            ? step === 1
              ? 0
              : rows.length - 1
            : effectiveActive + step;
        const next = firstOptionIndex(rows, start, step);
        if (next >= 0) {
          setActiveIndex(next);
          scrollToIndex(next);
        }
      } else if (event.key === "Enter") {
        const row = effectiveActive >= 0 ? rows.at(effectiveActive) : undefined;
        if (row && row.kind !== "header") {
          event.preventDefault();
          choose(row);
        }
      }
    };

    const activeRowId =
      effectiveActive >= 0 && rows[effectiveActive]?.kind !== "header"
        ? `${listId}-${effectiveActive}`
        : undefined;

    const hasOptions = rows.some((row) => row.kind === "option");
    const notes = [
      tokens?.status === "loading"
        ? { state: "loading", text: labels.tokensLoading }
        : tokens?.status === "error"
          ? { state: "error", text: labels.tokensError }
          : null,
      catalogState.status === "error"
        ? { state: "error", text: labels.catalogUnavailable }
        : null,
    ].filter((note) => note !== null);

    const renderRow = (
      row: ListRow,
      index: number,
      style: React.CSSProperties | undefined,
    ) => {
      if (row.kind === "header") {
        return (
          <div
            key={row.key}
            role="none"
            className="combobox-separator font-picker-separator"
            style={style}
          />
        );
      }
      const selected = index === selectedIndex;
      return (
        <div
          key={row.key}
          id={`${listId}-${index}`}
          role="option"
          aria-selected={selected}
          data-highlighted={index === effectiveActive ? "" : undefined}
          data-font-family={
            row.kind === "option" ? row.font?.family : undefined
          }
          data-custom-font-option={
            row.kind === "option" && row.custom ? "" : undefined
          }
          className="combobox-item font-picker-row"
          style={style}
          onMouseMove={() => {
            if (index !== effectiveActive) setActiveIndex(index);
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => choose(row)}
        >
          <span className="combobox-item-indicator">
            {selected ? icons.check : null}
          </span>
          {row.kind === "action" ? (
            <span className="font-picker-label">{row.label}</span>
          ) : row.value === DETACH_KEY ? (
            <>
              <span className="font-picker-label">{row.label}</span>
              <IconBackspace aria-hidden className="property-token-shortcut" />
            </>
          ) : googleFonts ? (
            <FontPickerRowLabel
              row={row}
              className="font-picker-label"
              pendingClassName="font-picker-label"
            />
          ) : (
            <span
              className="font-picker-label"
              style={{ fontFamily: row.previewFamily ?? row.value }}
            >
              {row.label}
            </span>
          )}
        </div>
      );
    };

    return (
      <Popover
        open={open}
        onOpenChange={(next, details) => {
          if (
            !next &&
            details.reason === "outside-press" &&
            triggerRef.current?.contains(details.event.target as Node)
          ) {
            details.cancel();
            return;
          }
          changeOpen(next);
        }}
      >
        <div
          ref={setTriggerRef}
          className={cn("font-picker", className)}
          onClick={() => {
            if (open) return;
            changeOpen(true);
            triggerRef.current?.querySelector("input")?.focus();
          }}
        >
          <Input
            {...rest}
            {...(props.variant !== undefined && { variant: props.variant })}
            {...(props.color !== undefined && { color: props.color })}
            {...(props.radius !== undefined && { radius: props.radius })}
            role="combobox"
            spellCheck={false}
            autoComplete="off"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open ? activeRowId : undefined}
            title={rest.title ?? selectedLabel}
            value={typing ? search : selectedLabel}
            data-token-chip={tokenChip && !open && !typing ? "" : undefined}
            onValueChange={(next) => {
              if (!open) changeOpen(true);
              setTyping(true);
              setSearch(next);
              resetList();
            }}
            onPointerEnter={(event) => {
              onPointerEnter?.(event);
              warm();
            }}
            onPointerDown={(event) => {
              onPointerDown?.(event);
              warm();
            }}
            onFocus={(event) => {
              onFocus?.(event);
              event.currentTarget.select();
              warm();
            }}
            onKeyDown={onFieldKeyDown}
          >
            {icon ? (
              <InputSlot side="left" aria-hidden>
                {icon}
              </InputSlot>
            ) : null}
            {tokenChip && !open && !typing ? (
              <InputSlot
                side="left"
                className="property-token-chip"
                aria-hidden
              >
                <Badge
                  variant="surface"
                  color="gray"
                  className="property-token-badge"
                >
                  <span>{tokenChip}</span>
                </Badge>
              </InputSlot>
            ) : null}
            <InputSlot side="right" aria-hidden>
              <IconChevronDown />
            </InputSlot>
          </Input>
        </div>
        <PopoverPopup
          {...popupProps}
          className={cn("font-picker-popup", popupProps?.className)}
          anchor={triggerRef}
          side={side}
          align="start"
          sideOffset={4}
          padding="none"
          width="var(--anchor-width)"
          collisionAvoidance={{
            side: "shift",
            align: "shift",
            fallbackAxisSide: "none",
          }}
          dir={rest.dir}
          role="presentation"
          initialFocus={false}
          finalFocus={false}
        >
          {notes.map((note) => (
            <div
              key={note.text}
              role="status"
              className="combobox-status font-picker-status"
              data-state={note.state}
            >
              {note.text}
            </div>
          ))}
          <div className="font-picker-listbox">
            <div
              ref={viewportRef}
              id={listId}
              role="listbox"
              aria-label={labels.popup}
              aria-owns={actionRow ? `${listId}-${actionIndex}` : undefined}
              tabIndex={0}
              className="combobox-list font-picker-list"
              data-size="sm"
              data-variant="solid"
              onScroll={(event) => {
                const next = event.currentTarget.scrollTop;
                noteScroll(next);
                setScrollTop(next);
              }}
            >
              {!hasOptions ? (
                <div className="combobox-empty">
                  {tokens !== undefined && fontRows.length === 0
                    ? labels.noTokens
                    : labels.noFonts}
                </div>
              ) : null}
              <div
                className="font-picker-rows"
                style={{ height: rowTop(scrollCount) }}
              >
                {visibleRows.map((row, offset) => {
                  const index = first + offset;
                  return renderRow(row, index, { top: rowTop(index) });
                })}
              </div>
            </div>
            {actionRow ? (
              <div
                className="combobox-list font-picker-footer"
                data-size="sm"
                data-variant="solid"
              >
                {renderRow(actionRow, actionIndex, undefined)}
              </div>
            ) : null}
          </div>
        </PopoverPopup>
      </Popover>
    );
  },
);
FontPicker.displayName = "FontPicker";

export { FontPicker };
