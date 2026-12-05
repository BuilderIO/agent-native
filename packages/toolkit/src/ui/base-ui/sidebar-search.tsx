import { IconSearch } from "@tabler/icons-react";
import * as React from "react";

import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteItemMedia,
  AutocompleteItemSkeleton,
  AutocompleteItemSubtitle,
  AutocompleteItemText,
  AutocompleteItemTitle,
  AutocompleteList,
  AutocompletePopup,
  AutocompleteStatus,
} from "./autocomplete.js";
import { InputSlot } from "./input.js";
import { Kbd } from "./kbd.js";

export interface SidebarSearchResult {
  id: string;
  title: string;
  /** A muted line under the title, such as when it was last edited. */
  subtitle?: string;
  /** The thumbnail at the start of the row. */
  media?: React.ReactNode;
}

interface ResultGroup {
  value: string;
  items: readonly SidebarSearchResult[];
}

export interface SidebarSearchProps {
  "aria-label": string;
  placeholder?: string;
  /** The shortcut that focuses the field, shown at its end, such as ⌘F. */
  shortcut?: string;
  /** A label over the results, such as Recents while the field is empty. */
  heading?: React.ReactNode;
  results: readonly SidebarSearchResult[];
  /** Shows loading rows while there are no results yet. */
  loading?: boolean;
  /** Shown when nothing matches. */
  empty: React.ReactNode;
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (result: SidebarSearchResult) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  maxLength?: number;
  /** Open as soon as the field takes focus. */
  openOnFocus?: boolean;
  /** How many loading rows to show; 5 unless set. */
  loadingRows?: number;
}

/**
 * A search field for the sidebar's account group that finds items in place.
 * Focusing it lists suggestions in a popup under the field; typing narrows
 * them, the arrow keys move the active row and Enter or a press selects it.
 * Results are the caller's, so it filters on a server as readily as in memory.
 * On the collapsed rail it is just its icon, and pressing it opens the same
 * popup.
 *
 * @import import { SidebarSearch } from "@agent-native/toolkit/ui/base-ui/sidebar-search";
 */
function SidebarSearch({
  "aria-label": label,
  placeholder,
  shortcut,
  heading,
  results,
  loading = false,
  empty,
  query,
  onQueryChange,
  onSelect,
  inputRef,
  maxLength,
  openOnFocus = true,
  loadingRows = 5,
}: SidebarSearchProps) {
  const [open, setOpen] = React.useState(false);
  const input = React.useRef<HTMLInputElement | null>(null);
  const setInput = React.useCallback(
    (node: HTMLInputElement | null) => {
      input.current = node;
      if (typeof inputRef === "function") inputRef(node);
      else if (inputRef) inputRef.current = node;
    },
    [inputRef],
  );
  const groups = React.useMemo<ResultGroup[]>(
    () => (results.length === 0 ? [] : [{ value: "results", items: results }]),
    [results],
  );
  const showLoading = loading && results.length === 0;
  const select = (result: SidebarSearchResult) => {
    setOpen(false);
    onQueryChange("");
    input.current?.blur();
    onSelect(result);
  };
  return (
    <Autocomplete<ResultGroup>
      aria-label={label}
      items={groups}
      mode="none"
      autoHighlight
      openOnInputClick
      open={open}
      onOpenChange={setOpen}
      value={query}
      onValueChange={(next, details) => {
        if (details.reason === "item-press") return;
        onQueryChange(next);
      }}
    >
      <AutocompleteInput
        ref={setInput}
        aria-label={label}
        placeholder={placeholder ?? label}
        size="lg"
        radius="large"
        className="sidebar-search"
        maxLength={maxLength}
        onFocus={openOnFocus ? () => setOpen(true) : undefined}
      >
        <InputSlot side="left">
          <IconSearch aria-hidden />
        </InputSlot>
        {shortcut ? (
          <InputSlot side="right">
            <Kbd>{shortcut}</Kbd>
          </InputSlot>
        ) : null}
      </AutocompleteInput>
      <AutocompletePopup layout="media" align="start">
        <AutocompleteStatus>
          {showLoading
            ? Array.from({ length: loadingRows }, (_, index) => (
                <AutocompleteItemSkeleton key={index} />
              ))
            : null}
        </AutocompleteStatus>
        <AutocompleteEmpty>{loading ? null : empty}</AutocompleteEmpty>
        <AutocompleteList>
          {(group: ResultGroup) => (
            <AutocompleteGroup key={group.value} items={group.items}>
              {heading ? (
                <AutocompleteGroupLabel>{heading}</AutocompleteGroupLabel>
              ) : null}
              <AutocompleteCollection>
                {(result: SidebarSearchResult) => (
                  <AutocompleteItem
                    key={result.id}
                    value={result}
                    onClick={() => select(result)}
                  >
                    {result.media === undefined ? null : (
                      <AutocompleteItemMedia>
                        {result.media}
                      </AutocompleteItemMedia>
                    )}
                    <AutocompleteItemText>
                      <AutocompleteItemTitle>
                        {result.title}
                      </AutocompleteItemTitle>
                      {result.subtitle ? (
                        <AutocompleteItemSubtitle>
                          {result.subtitle}
                        </AutocompleteItemSubtitle>
                      ) : null}
                    </AutocompleteItemText>
                  </AutocompleteItem>
                )}
              </AutocompleteCollection>
            </AutocompleteGroup>
          )}
        </AutocompleteList>
      </AutocompletePopup>
    </Autocomplete>
  );
}

export { SidebarSearch };
