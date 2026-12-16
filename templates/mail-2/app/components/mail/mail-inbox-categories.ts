export const MAIL_INBOX_CATEGORIES = [
  {
    folderId: "category-primary",
    labelKey: "mail.categories.primary",
    query: "in:inbox category:primary",
  },
  {
    folderId: "category-social",
    labelKey: "mail.categories.social",
    query: "in:inbox category:social",
  },
  {
    folderId: "category-promotions",
    labelKey: "mail.categories.promotions",
    query: "in:inbox category:promotions",
  },
  {
    folderId: "category-updates",
    labelKey: "mail.categories.updates",
    query: "in:inbox category:updates",
  },
  {
    folderId: "category-forums",
    labelKey: "mail.categories.forums",
    query: "in:inbox category:forums",
  },
] as const;

export function inboxCategoryForFolder(folderId: string | null) {
  return MAIL_INBOX_CATEGORIES.find(
    (category) => category.folderId === folderId,
  );
}
