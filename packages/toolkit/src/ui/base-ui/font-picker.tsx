import {
  type FontPickerOwnProps,
  fontPickerProps,
} from "@agent-native/design-system";
import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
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
import { IconButton } from "./button.js";
import { FontPickerHeader, FontPickerStatus } from "./font-picker-shell.js";
import { Input, InputSlot } from "./input.js";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "./menu.js";
import { Popover, PopoverPopup, PopoverTrigger } from "./popover.js";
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
  fonts: string;
  tokens: string;
  close: string;
  search: string;
  sources: string;
  allFonts: string;
  googleFonts: string;
  inThisDesign: string;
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
  close: React.ReactNode;
  sources: React.ReactNode;
  addFont: React.ReactNode;
  search: React.ReactNode;
  check: React.ReactNode;
}

type DataAttributes = Partial<Record<`data-${string}`, string | undefined>>;

export interface FontPickerProps
  extends
    Omit<
      React.ComponentPropsWithoutRef<"button">,
      "value" | "defaultValue" | "onChange" | "color"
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
  /** The design's font tokens. Without them the popup has no Tokens tab. */
  tokens?: FontPickerTokens;
  /** Lists Detach first on the Tokens tab while `value` is a token. */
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
  fonts: "Fonts",
  tokens: "Tokens",
  close: "Close",
  search: "Search",
  sources: "Font sources",
  allFonts: "All fonts",
  googleFonts: "Google Fonts",
  inThisDesign: "In this design",
  addFont: "Add font",
  catalogUnavailable: "Couldn't load the full font library.",
  noFonts: "No fonts",
  tokensLoading: "Loading tokens",
  tokensError: "Couldn't load tokens.",
  noTokens: "No font tokens",
  detach: "Detach token",
};

const DEFAULT_ICONS: FontPickerIcons = {
  close: <IconX />,
  sources: <IconAdjustmentsHorizontal />,
  addFont: <IconPlus />,
  search: <IconSearch />,
  check: <IconCheck />,
};

const DEFAULT_OPTIONS: readonly FontFamilySelectOption[] =
  FONT_FAMILY_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label ?? displayFontFamilyName(option.value),
  }));

const OFFLINE_CATALOG: GoogleFontCatalogState = { status: "idle" };
const ROW_HEIGHT = 24;
const LIST_HEIGHT = 368;
const POPUP_CLEARANCE = 448 + 8;
const SCREEN_ROWS = Math.ceil(LIST_HEIGHT / ROW_HEIGHT);
const OVERSCAN = 4;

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
 * Picks a font for text. The trigger is a field that names the font; its
 * popover has a Fonts tab, which searches the Google Fonts catalog and the
 * caller's fonts with every name drawn in its own face, and a Tokens tab with
 * the design's font-family tokens. A menu narrows the fonts to one source, and
 * "Add font" hands off to the host's upload. Arrow keys move through the list
 * from the search field and Enter chooses.
 *
 * @import import { FontPicker } from "@agent-native/toolkit/ui/base-ui/font-picker";
 */
const FontPicker = React.forwardRef<HTMLButtonElement, FontPickerProps>(
  (props, ref) => {
    const [
      attributes,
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
    const popupTheme = popupProps?.["data-app-theme"];
    const [open, setOpen] = React.useState(false);
    const [side, setSide] = React.useState<"bottom" | "left" | "right">(
      "bottom",
    );
    const triggerRef = React.useRef<HTMLButtonElement | null>(null);
    const setTriggerRef = React.useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );
    const [tab, setTab] = React.useState<FontPickerTab>("fonts");
    const [source, setSource] = React.useState<FontPickerSource>("all");
    const [search, setSearch] = React.useState("");
    const [activeIndex, setActiveIndex] = React.useState(-1);
    const [scrollTop, setScrollTop] = React.useState(0);
    const viewportRef = React.useRef<HTMLDivElement>(null);
    const searchRef = React.useRef<HTMLInputElement>(null);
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
    const activeTab: FontPickerTab = tokens === undefined ? "fonts" : tab;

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
    const selectedIn = (list: readonly FontPickerRow[], inTab: FontPickerTab) =>
      list.findIndex((row) =>
        row.kind !== "option"
          ? false
          : inTab === "tokens"
            ? selectedVar !== undefined && row.value === `var(${selectedVar})`
            : selectedKey !== "" && firstFamilyKey(row.value) === selectedKey,
      );
    const rows: readonly FontPickerRow[] =
      activeTab === "fonts" ? fontRows : tokenRows;
    const selectedIndex = selectedIn(rows, activeTab);

    const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const last = Math.min(
      rows.length,
      Math.ceil((scrollTop + LIST_HEIGHT) / ROW_HEIGHT) + OVERSCAN,
    );
    const visibleRows = rows.slice(first, last);

    const noteScroll = useFontPreviewPrefetch({
      open: open && googleFonts,
      rows,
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
      if (!viewport) return;
      const top = index * ROW_HEIGHT;
      let next = viewport.scrollTop;
      if (center) next = top - (LIST_HEIGHT - ROW_HEIGHT) / 2;
      else if (top < next) next = top;
      else if (top + ROW_HEIGHT > next + LIST_HEIGHT) {
        next = top + ROW_HEIGHT - LIST_HEIGHT;
      }
      next = Math.max(0, next);
      viewport.scrollTop = next;
      setScrollTop(next);
    };

    const firstOptionIndex = (
      list: readonly FontPickerRow[],
      from: number,
      step: 1 | -1,
    ) => {
      for (let index = from; index >= 0 && index < list.length; index += step) {
        if (list[index]?.kind === "option") return index;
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
        setScrollTop(0);
        return;
      }
      if (googleFonts && catalog === undefined) void loadGoogleFontCatalog();
      const nextTab: FontPickerTab =
        selectedVar !== undefined && tokens !== undefined ? "tokens" : "fonts";
      setTab(nextTab);
      const list = nextTab === "fonts" ? fontRows : tokenRows;
      const selected = selectedIn(list, nextTab);
      const index = selected >= 0 ? selected : firstOptionIndex(list, 0, 1);
      setActiveIndex(index);
      requestAnimationFrame(() => scrollToIndex(Math.max(index, 0), true));
    };

    const choose = (nextValue: string) => {
      if (nextValue === DETACH_KEY) onDetach?.();
      else onValueChange(nextValue);
      changeOpen(false);
    };

    const effectiveActive =
      activeIndex === -2 ? firstOptionIndex(rows, 0, 1) : activeIndex;

    const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (isComposingKey(event)) return;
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
        if (row?.kind === "option") {
          event.preventDefault();
          choose(row.value);
        }
      }
    };

    const activeRowId =
      effectiveActive >= 0 && rows[effectiveActive]?.kind === "option"
        ? `${listId}-${effectiveActive}`
        : undefined;

    const status = (() => {
      if (activeTab === "tokens") {
        if (tokens?.status === "loading") {
          return { state: "loading", text: labels.tokensLoading } as const;
        }
        if (tokens?.status === "error") {
          return { state: "error", text: labels.tokensError } as const;
        }
        if (rows.length === 0) {
          return { state: "empty", text: labels.noTokens } as const;
        }
        return null;
      }
      return rows.length === 0
        ? ({ state: "empty", text: labels.noFonts } as const)
        : null;
    })();

    return (
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger
          ref={setTriggerRef}
          {...rest}
          {...attributes}
          title={rest.title ?? selectedLabel}
          className={cn("select-trigger font-picker", className)}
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
            warm();
          }}
        >
          <span className="select-value">{selectedLabel}</span>
          <span className="select-icon" aria-hidden>
            <IconChevronDown />
          </span>
        </PopoverTrigger>
        <PopoverPopup
          {...popupProps}
          className={cn("font-picker-popup", popupProps?.className)}
          side={side}
          align="start"
          sideOffset={8}
          collisionAvoidance={{
            side: "shift",
            align: "shift",
            fallbackAxisSide: "none",
          }}
          dir={rest.dir}
          aria-label={labels.popup}
          initialFocus={searchRef}
        >
          <FontPickerHeader
            label={labels.popup}
            tabs={
              tokens === undefined
                ? undefined
                : [
                    { value: "fonts" as const, label: labels.fonts },
                    { value: "tokens" as const, label: labels.tokens },
                  ]
            }
            value={activeTab}
            onValueChange={(next) => {
              setTab(next);
              resetList();
            }}
            closeLabel={labels.close}
            closeIcon={icons.close}
          />
          <div className="font-picker-toolbar">
            <Input
              ref={searchRef}
              className="font-picker-search"
              role="combobox"
              aria-label={labels.search}
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeRowId}
              placeholder={labels.search}
              value={search}
              onValueChange={(next) => {
                setSearch(next);
                resetList();
              }}
              onKeyDown={onSearchKeyDown}
            >
              <InputSlot side="left" aria-hidden>
                {icons.search}
              </InputSlot>
            </Input>
            <div className="font-picker-actions">
              {activeTab === "fonts" ? (
                <Menu>
                  <MenuTrigger
                    render={<IconButton variant="ghost" color="gray" />}
                    aria-label={labels.sources}
                  >
                    {icons.sources}
                  </MenuTrigger>
                  <MenuPopup
                    align="end"
                    {...(popupTheme ? { "data-app-theme": popupTheme } : {})}
                  >
                    <MenuRadioGroup
                      value={source}
                      onValueChange={(next) => {
                        if (
                          next === "all" ||
                          next === "google" ||
                          next === "design"
                        ) {
                          setSource(next);
                          resetList();
                        }
                      }}
                    >
                      <MenuRadioItem value="all" indicator="check">
                        {labels.allFonts}
                      </MenuRadioItem>
                      <MenuRadioItem value="google" indicator="check">
                        {labels.googleFonts}
                      </MenuRadioItem>
                      <MenuRadioItem value="design" indicator="check">
                        {labels.inThisDesign}
                      </MenuRadioItem>
                    </MenuRadioGroup>
                  </MenuPopup>
                </Menu>
              ) : null}
              {onUpload ? (
                <IconButton
                  variant="ghost"
                  color="gray"
                  aria-label={labels.addFont}
                  disabled={uploading}
                  onClick={() => {
                    changeOpen(false);
                    onUpload();
                  }}
                >
                  {icons.addFont}
                </IconButton>
              ) : null}
            </div>
          </div>
          {activeTab === "fonts" && catalogState.status === "error" ? (
            <p role="status" className="font-picker-note">
              {labels.catalogUnavailable}
            </p>
          ) : null}
          <div
            ref={viewportRef}
            id={listId}
            role="listbox"
            aria-label={activeTab === "fonts" ? labels.fonts : labels.tokens}
            className="font-picker-list"
            onScroll={(event) => {
              const next = event.currentTarget.scrollTop;
              noteScroll(next);
              setScrollTop(next);
            }}
          >
            {status ? (
              <FontPickerStatus state={status.state}>
                {status.text}
              </FontPickerStatus>
            ) : (
              <div
                className="font-picker-rows"
                style={{ height: rows.length * ROW_HEIGHT }}
              >
                {visibleRows.map((row, offset) => {
                  const index = first + offset;
                  const style = { top: index * ROW_HEIGHT };
                  if (row.kind === "header") {
                    return (
                      <div
                        key={row.key}
                        role="presentation"
                        className="font-picker-heading"
                        style={style}
                      >
                        {row.label}
                      </div>
                    );
                  }
                  const selected = index === selectedIndex;
                  return (
                    <div
                      key={row.key}
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={selected}
                      data-highlighted={
                        index === effectiveActive ? "" : undefined
                      }
                      data-font-family={row.font?.family}
                      data-custom-font-option={row.custom ? "" : undefined}
                      className="font-picker-row"
                      style={style}
                      onMouseMove={() => {
                        if (index !== effectiveActive) setActiveIndex(index);
                      }}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(row.value)}
                    >
                      <span className="font-picker-check" aria-hidden>
                        {selected ? icons.check : null}
                      </span>
                      {googleFonts ? (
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
                })}
              </div>
            )}
          </div>
        </PopoverPopup>
      </Popover>
    );
  },
);
FontPicker.displayName = "FontPicker";

export { FontPicker };
