import { useT } from "@agent-native/core/client/i18n";
import { IconHelpCircle, IconX } from "@tabler/icons-react";
import { Link } from "react-router";

import { useFormDialog } from "@/components/house/dialogs";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";

import "./CalendarSchedulingTutorial.css";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";

export function CalendarSchedulingTutorial({
  open,
  onOpenChange,
  returnFocusElement,
  onCreateLink,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusElement: HTMLElement | null;
  onCreateLink?: (() => void) | undefined;
}) {
  const { Dialog, DialogContent, DialogDescription, DialogTitle } =
    useFormDialog();
  const house = useIsHouseSkin();
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="calendar-scheduling-tutorial"
        {...(!house && { style: { top: "40%", translate: "-50% -40%" } })}
        hideClose
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          if (returnFocusElement?.isConnected) {
            event.preventDefault();
            returnFocusElement.focus();
          }
        }}
      >
        <header className="calendar-scheduling-tutorial-header">
          <DialogTitle>
            {t("calendarStudio.welcomeChecklist.scheduling")}
          </DialogTitle>
          <div className="calendar-scheduling-tutorial-actions">
            <Link
              to={CALENDAR_HELP_LINKS.schedulingHelp}
              target="_blank"
              rel="noopener noreferrer"
              title={t("calendarStudio.schedulingTutorial.help")}
              aria-label={t("calendarStudio.schedulingTutorial.help")}
            >
              <IconHelpCircle size={12} aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-label={t("calendarStudio.close")}
              onClick={() => {
                onOpenChange(false);
              }}
            >
              <IconX size={18} aria-hidden="true" />
            </button>
          </div>
        </header>
        <DialogDescription className="sr-only">
          {t("calendarStudio.schedulingTutorial.description")}
        </DialogDescription>
        <div className="calendar-scheduling-tutorial-body">
          <div
            className="calendar-scheduling-tutorial-scene"
            role="img"
            aria-label={t("calendarStudio.schedulingTutorial.description")}
          >
            <div
              className="calendar-scheduling-tutorial-calendar"
              aria-hidden="true"
            >
              {Array.from({ length: 35 }, (_, index) => (
                <span key={index} />
              ))}
              <i className="calendar-scheduling-tutorial-range" />
              <i className="calendar-scheduling-tutorial-booking" />
            </div>
            <ol className="calendar-scheduling-tutorial-steps">
              <li>{t("calendarStudio.schedulingTutorial.choose")}</li>
              <li>{t("calendarStudio.schedulingTutorial.share")}</li>
              <li>{t("calendarStudio.schedulingTutorial.book")}</li>
            </ol>
          </div>
        </div>
        {onCreateLink ? (
          <footer className="calendar-scheduling-tutorial-footer">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onCreateLink();
              }}
            >
              {t("calendarStudio.scheduling.createSchedulingLink")}
            </Button>
          </footer>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
