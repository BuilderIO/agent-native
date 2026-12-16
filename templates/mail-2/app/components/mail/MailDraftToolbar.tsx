import { useT } from "@agent-native/core/client/i18n";
import { IconPencil, IconSearch, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button } from "../ui/button";
import { PhoneAskAiIconButton, PhoneAskAiPill } from "./PhoneHomeBar";

const iconButtonClass =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

export function MailDraftToolbar({
  searchOpen,
  searchLabel,
  searchInput,
  onCompose,
  onToggleSearch,
}: {
  searchOpen: boolean;
  searchLabel: string;
  searchInput: ReactNode;
  onCompose: () => void;
  onToggleSearch: () => void;
}) {
  const t = useT();
  return (
    <div className="mail-inbox-toolbar flex shrink-0 items-center gap-2 pl-2">
      {searchOpen ? <PhoneAskAiIconButton /> : <PhoneAskAiPill />}
      {!searchOpen ? (
        <Button
          aria-label={t("mail.navigation.compose")}
          className={iconButtonClass}
          data-drafts-compose-button
          onClick={onCompose}
          title={t("mail.navigation.compose")}
          type="button"
          variant="ghost"
        >
          <IconPencil aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      <Button
        aria-label={searchOpen ? t("mail.workspace.closeSearch") : searchLabel}
        className={`${iconButtonClass} mail-inbox-search-toggle`}
        onClick={onToggleSearch}
        title={searchOpen ? t("mail.workspace.closeSearch") : searchLabel}
        type="button"
        variant="ghost"
      >
        {searchOpen ? (
          <IconX aria-hidden="true" className="size-4" />
        ) : (
          <IconSearch aria-hidden="true" className="size-4" />
        )}
      </Button>
      {searchOpen ? (
        <div className="mail-inbox-search-control flex h-7 w-[170px] max-w-[min(170px,45vw)] min-w-0 items-center gap-1.5 border-b border-border focus-within:border-primary">
          <IconSearch
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          {searchInput}
        </div>
      ) : null}
    </div>
  );
}
