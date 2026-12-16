import { useT } from "@agent-native/core/client/i18n";
import { IconCheck } from "@tabler/icons-react";

import { Button } from "../ui/button";

export function MailCustomViewDraft({
  draft,
  onOpen,
}: {
  draft: { to: string; snippet: string };
  onOpen: () => void;
}) {
  const t = useT();
  return (
    <Button
      variant="ghost"
      type="button"
      className="mx-4 my-1 min-w-0 max-w-[calc(100%-2rem)] justify-start gap-2"
      onClick={onOpen}
    >
      <span className="mail-compose-status">{t("mail.compose.draft")}</span>
      <span className="truncate">
        {t("mail.compose.to")}: {draft.to}
      </span>
      <span className="truncate text-muted-foreground">{draft.snippet}</span>
    </Button>
  );
}

export function MailCustomViewReplied() {
  const t = useT();
  return (
    <span
      role="status"
      className="mx-4 my-1 inline-flex items-center gap-1 text-xs text-[color:var(--success-9,hsl(var(--foreground)))]"
    >
      <IconCheck size={14} aria-hidden />
      {t("mail.snippetSurface.replied" /* i18n-key-ignore */)}
    </span>
  );
}
