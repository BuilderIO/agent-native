import { useT } from "@agent-native/core/client/i18n";
import { IconSend, IconX } from "@tabler/icons-react";

import "./CalendarInviteSection.css";

export type CalendarInviteContact = {
  email: string;
  displayName: string;
};

type Props = {
  contacts?: readonly CalendarInviteContact[] | undefined;
  onDismiss: () => void;
  onInviteGeneric: () => void;
  onInviteContact?: ((contact: CalendarInviteContact) => void) | undefined;
  onDismissContact?: ((contact: CalendarInviteContact) => void) | undefined;
};

export function CalendarInviteSection({
  contacts = [],
  onDismiss,
  onInviteGeneric,
  onInviteContact,
  onDismissContact,
}: Props) {
  const t = useT();
  return (
    <section
      className="calendar-invite"
      aria-label={t("calendarStudio.inviteSection.ariaLabel")}
    >
      <header className="calendar-invite-header">
        <h3>{t("calendarStudio.inviteSection.heading")}</h3>
        <button
          type="button"
          className="calendar-invite-dismiss"
          onClick={onDismiss}
          aria-label={t("calendarStudio.inviteSection.dismiss")}
        >
          <IconX size={14} aria-hidden="true" />
        </button>
      </header>
      <div className="calendar-invite-card">
        <p className="calendar-invite-card-title">
          {t("calendarStudio.inviteSection.title")}
        </p>
        {contacts.length > 0 ? (
          <ul className="calendar-invite-contacts">
            {contacts.map((contact) => (
              <li key={contact.email} className="calendar-invite-contact">
                <span className="calendar-invite-contact-name">
                  {contact.displayName || contact.email}
                </span>
                <button
                  type="button"
                  className="calendar-invite-contact-invite"
                  onClick={() => onInviteContact?.(contact)}
                >
                  {t("calendarStudio.inviteSection.invite")}
                </button>
                <button
                  type="button"
                  className="calendar-invite-contact-dismiss"
                  onClick={() => onDismissContact?.(contact)}
                  aria-label={t(
                    "calendarStudio.inviteSection.dismissSuggestion",
                    {
                      name: contact.displayName || contact.email,
                    },
                  )}
                >
                  <IconX size={12} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            className="calendar-invite-generic"
            onClick={onInviteGeneric}
          >
            <span>{t("calendarStudio.inviteSection.inviteFriend")}</span>
            <IconSend size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
