import { useT } from "@agent-native/core/client/i18n";
import { IconBrandGoogle } from "@tabler/icons-react";

import { Button } from "@/components/house/forms";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";

import "./CalendarBlockingConnectDialog.css";

function renderDescriptionWithEmail(text: string, email: string) {
  if (!email) return text;
  const index = text.indexOf(email);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <strong>{email}</strong>
      {text.slice(index + email.length)}
    </>
  );
}

export function CalendarConnectCalendarDialog({
  open,
  email,
  onContinueWithGoogle,
  onLearnMore,
}: {
  open: boolean;
  email: string | null | undefined;
  onContinueWithGoogle: () => void;
  onLearnMore?: () => void;
}) {
  const t = useT();
  const accountEmail = email?.trim() || null;
  const product = t("calendarStudio.appName", { defaultValue: "Calendar" });
  return (
    <Dialog open={open}>
      <DialogContent
        className="calendar-connect-calendar-dialog"
        hideClose
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {t("calendarStudio.connectCalendarDialogTitle", {
              defaultValue: "Connect your calendar",
            })}
          </DialogTitle>
          <DialogDescription>
            {accountEmail
              ? renderDescriptionWithEmail(
                  t("calendarStudio.connectCalendarDialogDescription", {
                    defaultValue:
                      "Connect your first calendar account to start using {{product}}. You will remain logged in as {{email}}.",
                    email: accountEmail,
                    product,
                  }),
                  accountEmail,
                )
              : t("calendarStudio.connectCalendarDialogDescriptionNoEmail", {
                  defaultValue:
                    "Connect your first calendar account to start using {{product}}.",
                  product,
                })}
          </DialogDescription>
        </DialogHeader>
        <div className="calendar-provider-options">
          <Button
            className="calendar-provider-option"
            onClick={onContinueWithGoogle}
            type="button"
            variant="outline"
          >
            <IconBrandGoogle size={18} />
            <span>
              {t("calendarStudio.continueWithGoogle", {
                defaultValue: "Continue with Google",
              })}
            </span>
          </Button>
          {/* Apple and Outlook used to sit here as disabled "Coming soon" rows. Steve 11/6: a
 disabled coming-soon control is never an answer to a tester report — a control we
 cannot back must not ship. Neither provider has an integration (iCloud needs CalDAV
 with an app-specific password, Outlook needs a Microsoft Graph OAuth app), so those
 credentials are a NEED for the orchestrator and the rows are gone until the backing
 exists. */}
        </div>
        <div className="calendar-connect-calendar-footer">
          <a
            className="calendar-settings-action-link"
            href={CALENDAR_HELP_LINKS.connectCalendar}
            onClick={onLearnMore}
            rel="noreferrer"
            target="_blank"
          >
            {t("calendarStudio.learnMore", { defaultValue: "Learn more" })}
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
