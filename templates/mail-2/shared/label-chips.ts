export interface LabelCatalogEntry {
  id: string;
  name: string;
  type?: "system" | "user";
  identity?: string;
  color?:
    | { backgroundColor?: string | undefined; textColor?: string | undefined }
    | undefined;
}

export interface LabelChip {
  id: string;
  text: string;
  background: string;
  foreground?: string;
}

// Auto labels live under a bracketed namespace whose leaf group is `ai`, so a
// namespace that was renamed later still maps to the same chips.
const AUTO_LABEL_PREFIX = /^\[[^\]]+\]\/ai\//i;
const DIRECT_BRACKETED_AUTO_LABEL_PATTERN = /^\[[^\]]+\]\/([^/]+)$/i;
const KNOWN_AUTO_LABEL_NAMES = new Set([
  "automated notifications",
  "notifications",
  "pitch",
  "pitches",
  "respond",
  "to respond",
  "calendar",
  "calendar management",
  "marketing",
  "news",
  "newsletters",
  "fyi",
  "waiting",
  "awaiting reply",
  "social",
]);

function extractAutoLabelText(name: string): string | null {
  if (AUTO_LABEL_PREFIX.test(name)) {
    const raw = name.replace(AUTO_LABEL_PREFIX, "");
    const text = raw.replace(/_/g, " ").trim();
    return text || null;
  }
  const direct = DIRECT_BRACKETED_AUTO_LABEL_PATTERN.exec(name.trim());
  const raw = direct?.[1]?.replace(/_/g, " ").trim();
  if (raw && KNOWN_AUTO_LABEL_NAMES.has(raw.toLowerCase())) return raw;
  return null;
}

export function isAutoLabelName(name: string): boolean {
  return extractAutoLabelText(name) !== null;
}

// Fixed palette an auto label falls back to when its Gmail label carries no color.
const AUTO_LABEL_PALETTE = [
  "#b0bdd1",
  "#ccc6c3",
  "#f3b9da",
  "#bdd1b0",
  "#c5bbda",
  "#bbc5ef",
  "#efc5ad",
  "#d3b9c5",
] as const;

// High-volume auto labels the list omits (the thread header still shows them).
const LIST_QUIET_LABELS = new Set(["automated notifications"]);

export const LABEL_CHIP_FOREGROUND = "hsl(var(--background))";

function nameHash(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = ((hash << 5) - hash + name.charCodeAt(index)) | 0;
  }
  return hash;
}

/** Palette color for an auto label name; stable across sessions and accounts. */
export function autoLabelColor(name: string) {
  return AUTO_LABEL_PALETTE[
    Math.abs(nameHash(name.toLowerCase())) % AUTO_LABEL_PALETTE.length
  ]!;
}

/** Chips shown for a thread: its auto labels, in label order, once per text. */
function collectLabelChips(
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  options: {
    surface?: "thread" | "list";
    includeQuiet?: boolean;
  } = {},
): LabelChip[] {
  if (!labelIds?.length || !catalog?.length) return [];
  const byId = new Map(catalog.map((entry) => [entry.id, entry]));
  const seen = new Set<string>();
  const chips: LabelChip[] = [];
  for (const id of labelIds) {
    const entry = byId.get(id);
    const text = entry ? extractAutoLabelText(entry.name) : null;
    if (!entry || !text || seen.has(text.toLowerCase())) continue;
    if (
      options.surface === "list" &&
      !options.includeQuiet &&
      LIST_QUIET_LABELS.has(text.toLowerCase())
    )
      continue;
    seen.add(text.toLowerCase());
    chips.push({
      id,
      text,
      background: entry.color?.backgroundColor || autoLabelColor(entry.name),
    });
  }
  return chips;
}

/**
 * Shared inbox finishing pass: optional user labels, provider order, text
 * de-duplication and display-label exclusion. Legacy and source-derived inbox
 * helpers share this so their ordering and exclusions stay identical.
 */
function finalizeInboxChips(
  chips: LabelChip[],
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  displayLabel: string | undefined,
  options: {
    includeUserLabels?: boolean;
    userLabelFallback: (entry: LabelCatalogEntry) => string;
  },
): LabelChip[] {
  if (options.includeUserLabels && labelIds && catalog) {
    const autoIds = new Set(chips.map((chip) => chip.id));
    const byId = new Map(catalog.map((entry) => [entry.id, entry]));
    for (const id of labelIds) {
      const entry = byId.get(id);
      if (
        !entry ||
        autoIds.has(id) ||
        entry.type !== "user" ||
        entry.identity ||
        /^\[[^\]]+\]\//.test(entry.name)
      )
        continue;
      const text = entry.name.replace(/^\[\d+\.\s*(.+?)\]$/, "$1").trim();
      if (text)
        chips.push({
          id,
          text,
          background:
            entry.color?.backgroundColor || options.userLabelFallback(entry),
        });
    }
  }
  const byId = new Map(catalog?.map((entry) => [entry.id, entry]));
  const order = new Map(labelIds?.map((id, index) => [id, index]));
  chips.sort(
    (left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0),
  );
  const seen = new Set(displayLabel ? [displayLabel.trim().toLowerCase()] : []);
  return chips
    .filter((chip) => {
      const normalized = chip.text.trim().toLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    })
    .map((chip) => {
      const foreground = byId.get(chip.id)?.color?.textColor;
      return foreground ? { ...chip, foreground } : chip;
    });
}

/** Compatibility helper for thread details and single-chip list previews. */
export function labelChipsForThread(
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  options: { surface?: "thread" | "list" } = {},
): LabelChip[] {
  const chips = collectLabelChips(labelIds, catalog, options);
  if (options.surface === "list") return chips.slice(0, 1);
  return finalizeInboxChips(chips, labelIds, catalog, undefined, {
    includeUserLabels: true,
    userLabelFallback: (entry) => autoLabelColor(entry.name),
  });
}

/** Compatibility inbox helper kept for legacy list preview consumers. */
export function labelChipsForInbox(
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  displayLabel?: string,
  options: { includeUserLabels?: boolean } = {},
): LabelChip[] {
  const chips = collectLabelChips(labelIds, catalog, { surface: "list" });
  return finalizeInboxChips(chips, labelIds, catalog, displayLabel, {
    includeUserLabels: options.includeUserLabels ?? false,
    userLabelFallback: () => "#b0bdd1",
  });
}

/**
 * Source-derived inbox labels for the real list: every visible auto label (no
 * quiet-name suppression) plus optional ordinary user labels. Missing colors
 * hash the full provider name; provider background/text colors take precedence.
 */
export function visibleInboxLabels(
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  displayLabel?: string,
  options: { includeUserLabels?: boolean } = {},
): LabelChip[] {
  const chips = collectLabelChips(labelIds, catalog, {
    surface: "list",
    includeQuiet: true,
  });
  return finalizeInboxChips(chips, labelIds, catalog, displayLabel, {
    includeUserLabels: options.includeUserLabels ?? false,
    userLabelFallback: (entry) => autoLabelColor(entry.name),
  });
}

/** Resolve the existing row action label against its provider metadata. */
export function inboxDisplayLabelColor(
  displayLabel: string | undefined,
  labelIds: readonly string[],
  catalog: readonly LabelCatalogEntry[] | undefined,
): LabelCatalogEntry["color"] {
  if (!displayLabel) return undefined;
  const normalized = displayLabel.trim().toLocaleLowerCase();
  const match = catalog?.find((label) => {
    if (!labelIds.includes(label.id)) return false;
    const extracted = extractAutoLabelText(label.name);
    const text = (
      extracted ??
      label.name
        .replace(/^\[\d+\.\s*(.+?)\]$/, "$1")
        .replace(/_/g, " ")
        .trim()
    ).toLocaleLowerCase();
    return text === normalized;
  });
  if (!match) return undefined;
  if (match.color?.backgroundColor) return match.color;
  return { ...match.color, backgroundColor: autoLabelColor(match.name) };
}
