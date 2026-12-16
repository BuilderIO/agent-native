import { useT } from "@agent-native/core/client/i18n";
import {
  IconCalendar,
  IconCopy,
  IconGift,
  IconHelpCircle,
  IconLink,
  IconSettings,
  IconUserPlus,
} from "@tabler/icons-react";

import { isAllowedMailRecipient } from "../../../shared/mail-recipient-policy.js";
import { Button } from "../ui/button";

import "./compose-recipient-context.css";

function isExampleDomainAddress(email: string) {
  return /^[^@\s]+@example\.test$/i.test(email.trim());
}

function canShowComposeRecipient(email: string) {
  return isAllowedMailRecipient(email) || isExampleDomainAddress(email);
}

export function getComposeRecipientContextEmail(
  recipients: readonly string[],
  enabled: boolean,
): string | null {
  if (!enabled) return null;
  return recipients.find(canShowComposeRecipient)?.toLowerCase() ?? null;
}

export function ComposeRecipientContext({ email }: { email: string }) {
  const t = useT();

  if (!canShowComposeRecipient(email)) return null;

  const domain = email.slice(email.lastIndexOf("@") + 1);
  const copy = (value: string) => {
    if (typeof navigator !== "undefined") {
      void navigator.clipboard?.writeText(value);
    }
  };

  return (
    <section className="compose-recipient-context">
      <header className="compose-recipient-context-header group">
        <span className="compose-recipient-context-title">{email}</span>
        <Button
          variant="ghost"
          type="button"
          aria-label={t("common.copy")}
          title={t("common.copy")}
          onClick={() => copy(email)}
          className="compose-recipient-context-copy"
        >
          <IconCopy aria-hidden="true" className="size-3.5" />
        </Button>
      </header>
      <div className="compose-recipient-context-details">
        <div className="compose-recipient-context-row group">
          <span className="compose-recipient-context-address">{email}</span>
          <Button
            variant="ghost"
            type="button"
            aria-label={t("common.copy")}
            title={t("common.copy")}
            onClick={() => copy(email)}
            className="compose-recipient-context-copy"
          >
            <IconCopy aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
        <div className="compose-recipient-context-network">
          <IconLink aria-hidden="true" className="size-4 shrink-0" />
          <span className="compose-recipient-context-domain">{domain}</span>
        </div>
      </div>
      <footer className="compose-recipient-context-footer" aria-hidden="true">
        <span className="mail-search-examples__team">
          <span className="mail-search-examples__team-label">
            {t("mail.searchExamples.createTeam" /* i18n-key-ignore */)}
          </span>
          <IconUserPlus
            aria-hidden="true"
            className="mail-search-examples__team-icon"
          />
        </span>
        <div className="mail-search-examples__actions">
          <span className="mail-search-examples__action mail-search-examples__action--gift">
            <IconGift aria-hidden="true" />
          </span>
          <span className="mail-search-examples__action mail-search-examples__action--help">
            <IconHelpCircle aria-hidden="true" />
          </span>
          <span className="mail-search-examples__action mail-search-examples__action--calendar">
            <IconCalendar aria-hidden="true" />
            <span>31</span>
          </span>
          <span className="mail-search-examples__action mail-search-examples__action--settings">
            <IconSettings aria-hidden="true" />
          </span>
        </div>
      </footer>
      <span
        aria-hidden="true"
        className="mail-search-examples__badge compose-recipient-context-badge"
      >
        4
      </span>
    </section>
  );
}
