import { useT } from "@agent-native/core/client/i18n";
import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";
import { IconLink } from "@tabler/icons-react";

import { MailHousePart, useMailHouseRoot } from "../../house/mail-house";
import { useSession } from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";
import { composeRecipientContactItem } from "./compose-recipient-contact";
import { ContactAvatar, visibleContactDomain } from "./ContactProfileDetails";

import "./compose-context-profile.css";

const PANE_CLASS =
  "mail-context-panel mail-context-panel-compose RightPane layout-RightPane flex-col border-l";

export function ComposeContextPane({
  composeRecipient,
}: {
  composeRecipient?: string | null | undefined;
}) {
  const t = useT();
  const { session } = useSession();
  const email = session?.email?.trim();
  const houseRoot = useMailHouseRoot("inspector");
  const recipientEmail =
    composeRecipientContactItem(composeRecipient)?.fromEmail;
  if (
    !email ||
    (recipientEmail && recipientEmail.toLowerCase() !== email.toLowerCase())
  ) {
    return (
      <MailHousePart name="MailInspector">
        <div
          {...houseRoot}
          aria-hidden="true"
          className={`${PANE_CLASS} mail-context-panel-background-only`}
        />
      </MailHousePart>
    );
  }
  const name = session?.name?.trim() || email;
  const domain = visibleContactDomain(email);
  return (
    <MailHousePart name="MailInspector">
      <div
        {...houseRoot}
        data-testid="compose-own-profile"
        className={PANE_CLASS}
      >
        <header className="mail-context-header mail-compose-profile-header flex h-20 shrink-0 items-center px-9 max-[1200px]:px-5">
          <div className="ContactPane-name isSelectable min-w-0 truncate text-base font-normal leading-5 text-foreground">
            <span>{name}</span>
          </div>
        </header>
        <div className="mail-context-body pt-0">
          <div className="ContactPane-header-container flex gap-[13px] pb-4">
            <div className="ContactPane-image">
              <ContactAvatar
                name={name}
                ownProfile
                {...(session?.image ? { photoUrl: session.image } : {})}
              />
            </div>
            <div className="ContactPane-header-name flex min-w-0 w-full flex-col pt-1">
              <span className="ContactPane-email mail-compose-profile-email block w-fit max-w-full truncate break-all text-[12px] font-bold leading-4 text-foreground">
                {email}
              </span>
            </div>
          </div>
          <div className="ContactPane-button-container">
            <Button
              variant="outline"
              type="button"
              onClick={() => openSettingsPage("profile")}
              className="ContactPane-edit-profile-button mail-compose-profile-edit"
            >
              {t("mail.context.editProfile")}
            </Button>
          </div>
          {domain ? (
            <a
              href={`https://${domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ContactPane-url mail-compose-profile-website"
            >
              <IconLink aria-hidden="true" />
              <span>{domain}</span>
            </a>
          ) : null}
        </div>
      </div>
    </MailHousePart>
  );
}
