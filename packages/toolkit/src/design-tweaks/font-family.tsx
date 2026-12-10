import { CheckIcon, ChevronDownIcon } from "@radix-ui/react-icons";
import type { ComponentPropsWithoutRef, KeyboardEvent } from "react";
import { useId, useMemo, useRef, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover.js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select.js";
import { cn } from "../utils.js";
import {
  buildFontPickerRows,
  displayFontFamilyName,
  firstFamilyKey,
  type FontFamilyPickerLabels,
  type FontFamilySelectOption,
  FontPickerRowLabel,
  useFontPreviewPrefetch,
  useWarmWhenIdle,
  warmFontPickerPreviews,
} from "./font-picker-support.js";
import {
  type GoogleFontCatalogState,
  loadGoogleFontCatalog,
  useGoogleFontCatalog,
  useGoogleFontPreviewVersion,
} from "./google-fonts.js";
export * from "./font-picker-support.js";

export interface VisualFontFamilyPickerProps {
  label: string;
  value: string;
  options: readonly FontFamilySelectOption[];
  onChange: (value: string) => void;
  className?: string;
  contentProps?: Omit<
    ComponentPropsWithoutRef<typeof SelectContent>,
    "children"
  > &
    Partial<Record<`data-${string}`, string | undefined>>;
  mixed?: boolean;
  mixedLabel: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /**
   * The Google Fonts catalog. Defaults to the shared catalog the app
   * registered with `setGoogleFontCatalogLoader`; while it loads (or when it
   * fails) the picker lists `options`.
   */
  catalog?: GoogleFontCatalogState;
  /** Fonts already used by the document or its design system, listed first. */
  documentFonts?: readonly string[];
  labels?: FontFamilyPickerLabels;
}

const FONT_ROW_HEIGHT = 28;
const FONT_LIST_HEIGHT = 280;
const FONT_LIST_OVERSCAN = 4;
const SCREEN_ROWS = Math.ceil(FONT_LIST_HEIGHT / FONT_ROW_HEIGHT);
function SearchableFontFamilyPicker({
  label,
  value,
  options,
  onChange,
  className,
  contentProps,
  mixed,
  selectedLabel,
  searchPlaceholder,
  catalog,
  documentFonts,
  labels,
}: Omit<VisualFontFamilyPickerProps, "mixedLabel" | "searchable" | "mixed"> & {
  mixed: boolean;
  selectedLabel: string;
  searchPlaceholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [scrollTop, setScrollTop] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const sharedCatalog = useGoogleFontCatalog();
  const catalogState = catalog ?? sharedCatalog;
  const catalogFonts =
    catalogState.status === "ready" ? catalogState.fonts : undefined;
  useGoogleFontPreviewVersion();

  // Callers usually pass fresh arrays and label objects each render; key the
  // row build on their contents so the full catalog is not rebuilt per render.
  const documentFontsKey = (documentFonts ?? []).join("\n");
  const optionsKey = options
    .map((option) => `${option.value}\t${option.label}`)
    .join("\n");
  const documentLabel = labels?.documentFonts;
  const allLabel = labels?.allFonts;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const rows = useMemo(
    () =>
      buildFontPickerRows({
        options: optionsRef.current,
        catalogFonts,
        documentFonts: documentFontsKey ? documentFontsKey.split("\n") : [],
        search,
        labels: {
          ...(documentLabel !== undefined
            ? { documentFonts: documentLabel }
            : {}),
          ...(allLabel !== undefined ? { allFonts: allLabel } : {}),
        },
      }),
    [
      optionsKey,
      catalogFonts,
      documentFontsKey,
      search,
      documentLabel,
      allLabel,
    ],
  );
  const selectedKey = mixed ? "" : firstFamilyKey(value);
  const selectedIndex = rows.findIndex(
    (row) => row.kind === "option" && firstFamilyKey(row.value) === selectedKey,
  );

  const listHeight = Math.min(FONT_LIST_HEIGHT, rows.length * FONT_ROW_HEIGHT);
  const first = Math.max(
    0,
    Math.floor(scrollTop / FONT_ROW_HEIGHT) - FONT_LIST_OVERSCAN,
  );
  const last = Math.min(
    rows.length,
    Math.ceil((scrollTop + FONT_LIST_HEIGHT) / FONT_ROW_HEIGHT) +
      FONT_LIST_OVERSCAN,
  );
  const visibleRows = rows.slice(first, last);

  const noteScroll = useFontPreviewPrefetch({
    open,
    rows,
    first,
    last,
    search,
    screenRows: SCREEN_ROWS,
  });

  // Warm the first screens before the list opens, so it opens loaded.
  const warm = () =>
    warmFontPickerPreviews({
      options,
      documentFonts: documentFontsKey ? documentFontsKey.split("\n") : [],
      selectedKey,
      screenRows: SCREEN_ROWS,
      ...(catalog !== undefined ? { catalog } : {}),
    });
  useWarmWhenIdle(warm);

  const scrollToIndex = (index: number, center = false) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const top = index * FONT_ROW_HEIGHT;
    let next = viewport.scrollTop;
    if (center) next = top - (FONT_LIST_HEIGHT - FONT_ROW_HEIGHT) / 2;
    else if (top < next) next = top;
    else if (top + FONT_ROW_HEIGHT > next + FONT_LIST_HEIGHT) {
      next = top + FONT_ROW_HEIGHT - FONT_LIST_HEIGHT;
    }
    next = Math.max(0, next);
    viewport.scrollTop = next;
    setScrollTop(next);
  };

  const firstOptionIndex = (from: number, step: 1 | -1) => {
    for (let index = from; index >= 0 && index < rows.length; index += step) {
      if (rows[index]?.kind === "option") return index;
    }
    return -1;
  };

  const choose = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setSearch("");
  };

  const onOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadGoogleFontCatalog();
      const index = selectedIndex >= 0 ? selectedIndex : firstOptionIndex(0, 1);
      setActiveIndex(index);
      // The list mounts with the popover; position it on the next frame.
      requestAnimationFrame(() => scrollToIndex(Math.max(index, 0), true));
    } else {
      setSearch("");
      setScrollTop(0);
    }
  };

  const onSearchChange = (next: string) => {
    setSearch(next);
    setActiveIndex(-2);
    const viewport = viewportRef.current;
    if (viewport) viewport.scrollTop = 0;
    setScrollTop(0);
  };
  // After a search edit the first match becomes active.
  const effectiveActive =
    activeIndex === -2 ? firstOptionIndex(0, 1) : activeIndex;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const start =
        effectiveActive < 0
          ? step === 1
            ? 0
            : rows.length - 1
          : effectiveActive + step;
      const next = firstOptionIndex(start, step);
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

  const {
    className: contentClassName,
    position: selectPosition,
    ...popoverContentProps
  } = contentProps ?? {};
  void selectPosition;
  const typedPopoverProps = popoverContentProps as ComponentPropsWithoutRef<
    typeof PopoverContent
  >;
  const activeRowId =
    effectiveActive >= 0 && rows[effectiveActive]?.kind === "option"
      ? `${listId}-${effectiveActive}`
      : undefined;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-expanded={open}
          title={selectedLabel}
          data-font-family-picker
          onPointerEnter={warm}
          onPointerDown={warm}
          onFocus={warm}
          className={cn(
            "flex h-6 w-full items-center justify-between gap-1 text-left",
            className,
          )}
        >
          <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
          <ChevronDownIcon className="size-3 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        {...typedPopoverProps}
        align={typedPopoverProps.align ?? "start"}
        className={cn(
          "w-[var(--radix-popover-trigger-width)] min-w-56 p-0",
          contentClassName,
        )}
      >
        <input
          role="combobox"
          aria-label={searchPlaceholder}
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeRowId}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={onKeyDown}
          className="h-8 w-full border-b border-border bg-transparent px-2.5 text-xs outline-none placeholder:text-muted-foreground"
        />
        {catalogState.status === "error" && labels?.catalogUnavailable ? (
          <p
            role="status"
            data-font-catalog-unavailable
            className="border-b border-border px-2.5 py-1.5 text-[11px] text-muted-foreground"
          >
            {labels.catalogUnavailable}
          </p>
        ) : null}
        <div
          ref={viewportRef}
          id={listId}
          role="listbox"
          aria-label={label}
          className="overflow-y-auto overscroll-contain"
          style={{ height: listHeight }}
          onScroll={(event) => {
            const next = event.currentTarget.scrollTop;
            noteScroll(next);
            setScrollTop(next);
          }}
        >
          <div
            className="relative"
            style={{ height: rows.length * FONT_ROW_HEIGHT }}
          >
            {visibleRows.map((row, offset) => {
              const index = first + offset;
              const style = {
                top: index * FONT_ROW_HEIGHT,
                height: FONT_ROW_HEIGHT,
              };
              if (row.kind === "header") {
                return (
                  <div
                    key={row.key}
                    role="presentation"
                    className="absolute inset-x-0 flex items-end px-2.5 pb-1 text-[11px] font-medium text-muted-foreground"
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
                  data-active={index === effectiveActive ? "" : undefined}
                  data-font-family={row.font?.family}
                  data-custom-font-option={row.custom ? "" : undefined}
                  className="absolute inset-x-1 flex cursor-pointer items-center justify-between gap-2 rounded-sm px-1.5 text-[13px] data-[active]:bg-accent data-[active]:text-accent-foreground"
                  style={style}
                  onMouseMove={() => {
                    if (index !== effectiveActive) setActiveIndex(index);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(row.value)}
                >
                  <FontPickerRowLabel row={row} />
                  {selected ? (
                    <CheckIcon className="size-3 shrink-0 opacity-70" />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function VisualFontFamilyPicker({
  label,
  value,
  options,
  onChange,
  className,
  contentProps,
  mixed = false,
  mixedLabel,
  searchable = false,
  searchPlaceholder = "Search",
  catalog,
  documentFonts,
  labels,
}: VisualFontFamilyPickerProps) {
  const selectValue = mixed ? "__mixed_font_family__" : value;
  const unknown =
    !mixed && !options.some((option) => option.value === value)
      ? { value, label: displayFontFamilyName(value) }
      : null;
  const selectedLabel = mixed
    ? mixedLabel
    : (options.find((option) => option.value === value)?.label ??
      unknown?.label ??
      displayFontFamilyName(value));
  if (searchable) {
    return (
      <SearchableFontFamilyPicker
        label={label}
        value={value}
        options={options}
        onChange={onChange}
        mixed={mixed}
        selectedLabel={selectedLabel}
        searchPlaceholder={searchPlaceholder}
        {...(className !== undefined ? { className } : {})}
        {...(contentProps !== undefined ? { contentProps } : {})}
        {...(catalog !== undefined ? { catalog } : {})}
        {...(documentFonts !== undefined ? { documentFonts } : {})}
        {...(labels !== undefined ? { labels } : {})}
      />
    );
  }
  return (
    <Select value={selectValue} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        className={cn("h-6 w-full px-1.5 text-[11px]", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent {...contentProps}>
        {mixed ? (
          <SelectItem
            value="__mixed_font_family__"
            disabled
            className="!text-[11px] text-muted-foreground"
          >
            {mixedLabel}
          </SelectItem>
        ) : null}
        {unknown ? (
          <SelectItem value={unknown.value} className="!text-[11px]">
            {unknown.label}
          </SelectItem>
        ) : null}
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="!text-[11px]"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
