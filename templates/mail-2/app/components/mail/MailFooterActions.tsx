import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { canInviteOrgMembers } from "@agent-native/core/org/permissions";
import { BulkInviteForm } from "@agent-native/toolkit/app/org/BulkInviteForm";
import { IconHelpCircle, IconUserPlus } from "@tabler/icons-react";
import { type ReactNode, useId, useState } from "react";
import { useNavigate } from "react-router";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { OPEN_CONTACT_US_EVENT } from "./mail-workflow-keyboard";
import { MailFooterTooltip } from "./MailFooterTooltip";

// A ghost button sets no text color, so the glyph would inherit whatever the
// panel behind it happens to be; the token keeps it readable in both themes.
const FOOTER_ICON_BUTTON_CLASS =
  "size-8 shrink-0 !rounded-none text-muted-foreground hover:text-foreground max-[1200px]:size-6 max-[900px]:size-5 max-[900px]:min-h-11 max-[900px]:min-w-11";

type FooterMenu = "create-team" | null;

type FooterOrgInfo = NonNullable<ReturnType<typeof useOrg>["data"]>;

export function MailFooterActions({
  destination,
  trailing,
}: {
  destination: "mail" | "calendar";
  /** Controls that follow Help, such as the calendar sidebar's Settings. */
  trailing?: ReactNode;
}) {
  // The calendar sidebar has no Create Team, so it never reads the org.
  return destination === "mail" ? (
    <MailFooterActionsWithOrg destination={destination} trailing={trailing} />
  ) : (
    <MailFooterActionsBody
      destination={destination}
      orgInfo={null}
      trailing={trailing}
    />
  );
}

function MailFooterActionsWithOrg({
  destination,
  trailing,
}: {
  destination: "mail" | "calendar";
  trailing?: ReactNode;
}) {
  const orgQuery = useOrg();
  return (
    <MailFooterActionsBody
      destination={destination}
      orgInfo={orgQuery.isSuccess ? orgQuery.data : null}
      trailing={trailing}
    />
  );
}

function MailFooterTeamButton() {
  const t = useT();
  const navigate = useNavigate();
  return (
    <Button
      type="button"
      variant="ghost"
      className="mail-footer-team mr-auto h-8 px-0 text-[13px] font-semibold"
      onClick={() => {
        void navigate(buildSettingsRoute("team"));
      }}
    >
      <span className="mail-footer-team-label mt-0.5 leading-4">
        {t("mail.footer.myTeam")}
      </span>
    </Button>
  );
}

function MailFooterActionsBody({
  destination,
  orgInfo,
  trailing,
}: {
  destination: "mail" | "calendar";
  orgInfo: FooterOrgInfo | null;
  trailing?: ReactNode;
}) {
  const t = useT();
  const createTeamLabelId = useId();
  const contactUsLabelId = useId();
  const [menu, setMenu] = useState<FooterMenu>(null);
  const canCreateTeam = Boolean(
    orgInfo?.orgId && canInviteOrgMembers(orgInfo.role),
  );

  return (
    <div
      className={
        destination === "calendar"
          ? "flex flex-row items-center justify-end gap-1"
          : "mt-2 flex flex-col items-center gap-1"
      }
    >
      {destination === "mail" ? <MailFooterTeamButton /> : null}
      {canCreateTeam ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-labelledby={createTeamLabelId}
          title={t("mail.footer.createTeam")}
          className={`${FOOTER_ICON_BUTTON_CLASS} ${destination === "calendar" ? "mr-auto" : ""}`}
          onClick={() => setMenu("create-team")}
        >
          <span hidden id={createTeamLabelId}>
            {t("mail.footer.createTeam")}
          </span>
          <IconUserPlus
            aria-hidden="true"
            data-mail-footer-icon="invite"
            className="size-4"
          />
        </Button>
      ) : null}
      <MailFooterTooltip content={t("mail.footer.help")}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-labelledby={contactUsLabelId}
          title={t("mail.footer.contactUs")}
          className={FOOTER_ICON_BUTTON_CLASS}
          onClick={() => window.dispatchEvent(new Event(OPEN_CONTACT_US_EVENT))}
        >
          <span hidden id={contactUsLabelId}>
            {t("mail.footer.contactUs")}
          </span>
          <IconHelpCircle
            aria-hidden="true"
            data-mail-footer-icon="help"
            className="size-3"
          />
        </Button>
      </MailFooterTooltip>
      {trailing}
      <Dialog
        open={menu !== null}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          {...(menu === "create-team" ? { overlayClassName: "z-[3002]" } : {})}
          className={menu === "create-team" ? "max-w-xl z-[3003]" : "max-w-sm"}
        >
          <DialogTitle>
            {menu === "create-team" ? t("mail.footer.createTeam") : ""}
          </DialogTitle>
          {menu === "create-team" && orgInfo ? (
            <BulkInviteForm
              currentUserRole={orgInfo.role}
              {...(orgInfo.emailConfigured !== undefined
                ? { emailConfigured: orgInfo.emailConfigured }
                : {})}
              onClose={() => setMenu(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
