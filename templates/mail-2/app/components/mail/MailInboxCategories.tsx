import { useT } from "@agent-native/core/client/i18n";

import { MAIL_INBOX_CATEGORIES } from "./mail-inbox-categories";

export function MailInboxCategories({
  activeFolder,
  onSelectFolder,
}: {
  activeFolder: string;
  onSelectFolder: (folderId: string, query: string) => void;
}) {
  const t = useT();

  return (
    <nav
      aria-label={t("mail.categories.title")}
      className="flex min-w-0 shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-3 py-1"
      data-mail-inbox-categories
    >
      {MAIL_INBOX_CATEGORIES.map(({ folderId, labelKey, query }) => (
        <button
          aria-current={activeFolder === folderId ? "page" : undefined}
          className="min-h-9 shrink-0 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground max-md:min-h-11"
          key={folderId}
          onClick={() => onSelectFolder(folderId, query)}
          type="button"
        >
          {t(labelKey)}
        </button>
      ))}
    </nav>
  );
}
