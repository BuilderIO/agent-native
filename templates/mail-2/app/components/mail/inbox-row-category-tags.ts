import type { InboxThreadItem } from "./types.js";

export function inboxRowCategoryTags(
  item: InboxThreadItem,
  splits: readonly { id: string; name: string }[],
): string[] {
  const tags: string[] = [];
  const categories = (item.categories ?? []).map((value) =>
    value.toLowerCase(),
  );
  const labels = item.labels.map((value) => value.toLowerCase());
  if (
    categories.some((value) => /calendar|event|invite/.test(value)) ||
    labels.some((value) => /calendar|invite/.test(value))
  )
    tags.push("Calendar");
  if (item.sortingImportant || labels.some((value) => value === "important"))
    tags.push("Important");
  if (labels.some((value) => /(^|_)vip($|_)/.test(value))) tags.push("VIP");
  const categoryNames: Array<[RegExp, string]> = [
    [/news|newsletter/, "News"],
    [/receipt|purchase/, "Receipts"],
  ];
  for (const [pattern, name] of categoryNames) {
    if (categories.some((value) => pattern.test(value))) tags.push(name);
  }
  const matchingSplit = splits.find(
    (split) =>
      split.id !== "important" &&
      split.id !== "other" &&
      (split.id === item.id || labels.includes(split.id.toLowerCase())),
  );
  if (matchingSplit && !tags.includes(matchingSplit.name))
    tags.push(matchingSplit.name);
  return tags.slice(0, 2);
}
