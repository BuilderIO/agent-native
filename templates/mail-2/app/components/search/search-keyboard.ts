export type SearchFieldKeyAction =
  | { type: "escape" }
  | { type: "highlight"; index: number | null }
  | { type: "accept"; index: number }
  | { type: "submit-suggestion"; index: number }
  | { type: "consume" }
  | { type: "focus-results" }
  | { type: "open-assistant" }
  | { type: "submit" };

export interface SearchFieldKeyOptions {
  caretAtEnd?: boolean;
  queryEmpty?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  platform?: string;
  assistantAvailable?: boolean;
}

function isEscapeKey(key: string, options: SearchFieldKeyOptions) {
  if (key === "Escape") return true;

  const hasNoModifiers =
    !options.ctrlKey &&
    !options.altKey &&
    !options.metaKey &&
    !options.shiftKey;
  if (key === "`") return hasNoModifiers;

  return (
    key === "[" &&
    options.platform?.includes("Mac") === true &&
    options.ctrlKey === true &&
    !options.altKey &&
    !options.metaKey &&
    !options.shiftKey
  );
}

function getVerticalNavigationKey(
  key: string,
  options: SearchFieldKeyOptions,
): "ArrowDown" | "ArrowUp" | null {
  const hasNoModifiers =
    !options.ctrlKey &&
    !options.altKey &&
    !options.metaKey &&
    !options.shiftKey;
  if (hasNoModifiers && (key === "ArrowDown" || key === "ArrowUp")) {
    return key;
  }

  const hasPlatformNavigationModifier = options.platform?.includes("Mac")
    ? options.ctrlKey
    : options.altKey;
  if (!hasPlatformNavigationModifier) return null;
  if (key === "j" || key === "n") return "ArrowDown";
  if (key === "k" || key === "p") return "ArrowUp";
  return null;
}

export function getSearchFieldKeyAction(
  key: string,
  selectedIndex: number | null,
  suggestionCount: number,
  options: SearchFieldKeyOptions = {},
): SearchFieldKeyAction | null {
  const hasSelectedSuggestion =
    selectedIndex !== null &&
    selectedIndex >= 0 &&
    selectedIndex < suggestionCount;
  const selectedOrFirstIndex = hasSelectedSuggestion ? (selectedIndex ?? 0) : 0;

  if (isEscapeKey(key, options)) return { type: "escape" };

  const verticalNavigationKey = getVerticalNavigationKey(key, options);
  if (verticalNavigationKey === "ArrowDown") {
    if (suggestionCount === 0) return { type: "focus-results" };
    if (selectedIndex === null || selectedIndex < 0) {
      return { type: "highlight", index: 0 };
    }
    return {
      type: "highlight",
      index: selectedIndex < suggestionCount - 1 ? selectedIndex + 1 : null,
    };
  }

  if (verticalNavigationKey === "ArrowUp") {
    if (suggestionCount === 0) return { type: "consume" };
    if (selectedIndex === null || selectedIndex < 0) {
      return { type: "highlight", index: suggestionCount - 1 };
    }
    return {
      type: "highlight",
      index: selectedIndex === 0 ? null : selectedIndex - 1,
    };
  }

  if (key === "ArrowRight") {
    if (
      options.shiftKey ||
      options.ctrlKey ||
      options.altKey ||
      options.metaKey
    )
      return null;
    if (!options.caretAtEnd) return null;
    if (options.queryEmpty && !hasSelectedSuggestion) return null;
    return suggestionCount > 0
      ? { type: "accept", index: selectedOrFirstIndex }
      : null;
  }

  if (key === "Tab") {
    return suggestionCount > 0
      ? { type: "accept", index: selectedOrFirstIndex }
      : null;
  }

  if (key === "Enter") {
    if (options.shiftKey && options.assistantAvailable) {
      return { type: "open-assistant" };
    }
    return hasSelectedSuggestion
      ? { type: "submit-suggestion", index: selectedOrFirstIndex }
      : { type: "submit" };
  }

  return null;
}
