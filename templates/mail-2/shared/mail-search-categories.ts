const CATEGORY_LABELS = {
  primary: "CATEGORY_PERSONAL",
  social: "CATEGORY_SOCIAL",
  promotions: "CATEGORY_PROMOTIONS",
  updates: "CATEGORY_UPDATES",
  forums: "CATEGORY_FORUMS",
} as const;
const SUPPORTED_CATEGORIES = new Set([
  "primary",
  "social",
  "promotions",
  "updates",
  "forums",
  "reservations",
  "purchases",
]);

export function normalizeMailSearchCategory(value: string) {
  const category = value.toLocaleLowerCase();
  return SUPPORTED_CATEGORIES.has(category) ? category : null;
}

export function mailSearchCategoryLabelId(value: string) {
  const category = normalizeMailSearchCategory(value);
  return category && category in CATEGORY_LABELS
    ? CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS]
    : null;
}

export function mailSearchLabelCategories(labels: readonly string[]) {
  return Object.entries(CATEGORY_LABELS)
    .filter(([, labelId]) =>
      labels.some((label) => label.toUpperCase() === labelId),
    )
    .map(([category]) => category);
}

export function getMailSearchCategories(
  labels: readonly string[],
  explicitCategories?: readonly string[] | null,
) {
  const labelCategories = mailSearchLabelCategories(labels);
  const categories = [
    ...labelCategories,
    ...(explicitCategories ?? []).flatMap((value) => {
      const category = normalizeMailSearchCategory(value);
      return category ? [category] : [];
    }),
  ];

  if (explicitCategories != null) return [...new Set(categories)];
  return categories.length > 0 ? [...new Set(categories)] : null;
}

export function matchesMailSearchCategory(
  labels: readonly string[],
  explicitCategories: readonly string[] | null | undefined,
  value: string,
) {
  const category = normalizeMailSearchCategory(value);
  if (!category) return null;
  if (
    (category === "reservations" || category === "purchases") &&
    explicitCategories == null
  ) {
    return null;
  }

  const categories = getMailSearchCategories(labels, explicitCategories);
  return categories === null ? null : categories.includes(category);
}
