type AccountKeyEvent = Pick<
  KeyboardEvent,
  | "key"
  | "metaKey"
  | "ctrlKey"
  | "altKey"
  | "shiftKey"
  | "defaultPrevented"
  | "isComposing"
>;

/** Opens account setup without starting provider authorization. */
export function isAddAccountShortcut(
  event: AccountKeyEvent & Partial<Pick<KeyboardEvent, "code">>,
  platform: string,
): boolean {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    (event.key !== "0" && event.code !== "Digit0")
  )
    return false;
  return platform.includes("Mac")
    ? event.ctrlKey && !event.altKey && !event.shiftKey
    : event.altKey && event.shiftKey && !event.ctrlKey;
}

/** Returns the zero-based account position for a global account chord. */
export function accountShortcutIndex(
  event: AccountKeyEvent & Partial<Pick<KeyboardEvent, "code">>,
  platform: string,
  appVersion: string,
): number | null {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.shiftKey
  )
    return null;

  const digit = /^[1-9]$/.test(event.key)
    ? Number(event.key)
    : event.code && /^Digit([1-9])$/.test(event.code)
      ? Number(event.code.slice(5))
      : null;
  if (digit === null) return null;

  const control =
    platform.includes("Mac") || appVersion.toLowerCase().includes("cros");
  if (control ? !event.ctrlKey || event.altKey : !event.altKey || event.ctrlKey)
    return null;

  return digit - 1;
}

const PRESERVED_ACCOUNT_SWITCH_SPLITS = new Set([
  "inbox",
  "important",
  "other",
]);

export function accountSwitchParams(
  accountEmail: string,
  currentPanel: string | null = null,
  currentSplitId: string | null = null,
): Record<string, string | null> {
  const preservedSplit =
    currentSplitId && PRESERVED_ACCOUNT_SWITCH_SPLITS.has(currentSplitId)
      ? currentSplitId
      : null;
  return {
    account: accountEmail,
    ...(currentPanel === "contact" ? { panel: null, panelReturn: null } : {}),
    folder: null,
    split: preservedSplit,
    humanSplit: null,
    search: null,
    filters: null,
    selectedDraft: null,
    selected: null,
    thread: null,
    threadId: null,
    draftMessageId: null,
    compose: null,
    draftId: null,
    getMeToZero: null,
    createEvent: null,
    composeMode: null,
    bulkActions: null,
  };
}

export function addAccountShortcutKeys(
  platform: string = typeof navigator === "undefined" ? "" : navigator.platform,
): string[] {
  return platform.includes("Mac") ? ["control", "0"] : ["Alt", "Shift", "0"];
}

export function accountShortcutModifier(
  platform: string = typeof navigator === "undefined" ? "" : navigator.platform,
  appVersion: string = typeof navigator === "undefined"
    ? ""
    : navigator.appVersion,
): string {
  if (platform.includes("Mac")) return "control";
  return appVersion.toLowerCase().includes("cros") ? "Ctrl" : "Alt";
}
