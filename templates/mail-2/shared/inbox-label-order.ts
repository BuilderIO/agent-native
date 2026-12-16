import { visibleInboxLabels, type LabelCatalogEntry } from "./label-chips";

/** Visible list chips, ordered independently of provider response order. */
export function orderedInboxLabels(
  labelIds: readonly string[] | undefined,
  catalog: readonly LabelCatalogEntry[] | undefined,
  displayLabel?: string,
  options: { includeUserLabels?: boolean } = {},
) {
  const names = new Map(catalog?.map((label) => [label.id, label.name]));
  const chips = visibleInboxLabels(labelIds, catalog, displayLabel, options);
  return chips.sort((left, right) => {
    const leftName = names.get(left.id) ?? left.text;
    const rightName = names.get(right.id) ?? right.text;
    const leftNumber = canonicalLabelNumber(leftName);
    const rightNumber = canonicalLabelNumber(rightName);
    if (leftNumber !== null && rightNumber !== null)
      return leftNumber - rightNumber;
    if (leftNumber !== null) return -1;
    if (rightNumber !== null) return 1;
    return leftName.localeCompare(rightName);
  });
}

function canonicalLabelNumber(name: string): number | null {
  const value = Number(name);
  return Number.isNaN(value) || String(value) !== name.trim() ? null : value;
}
