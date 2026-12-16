import { useT } from "@agent-native/core/client/i18n";
import { docsUrl } from "@agent-native/core/shared/docs-url";
import { useEffect, useState } from "react";

import { Command, CommandItem, CommandList } from "../ui/command";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { PaletteResultList } from "./command-palette/PaletteResultList";
import { PaletteCommandHeader } from "./command-palette/PaletteSelectedThread";
import {
  OPEN_CONTACT_US_EVENT,
  OPEN_FEEDBACK_EVENT,
} from "./mail-workflow-keyboard";

const CONTACT_US_ROWS: ReadonlyArray<{
  id: string;
  labelKey: string;
  href: string;
}> = [
  {
    id: "help-center",
    labelKey: "mail.footer.helpCenter",
    href: docsUrl("getting-started"),
  },
  { id: "feedback", labelKey: "mail.footer.shareFeedback", href: "" },
  { id: "how-do-i", labelKey: "mail.footer.howDoI", href: docsUrl("") },
];

export function MailContactUsDialog() {
  const t = useT();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CONTACT_US_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CONTACT_US_EVENT, onOpen);
  }, []);
  if (!open) return null;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && setOpen(false)}>
      <DialogContent
        className="mail-command-dialog-content"
        container={
          typeof document === "undefined"
            ? undefined
            : (document.querySelector<HTMLElement>(
                ".mail-command-dialog-portal",
              ) ?? undefined)
        }
        overlayClassName="mail-command-dialog-overlay"
        hideClose
      >
        <DialogTitle className="sr-only">
          {t("mail.footer.contactUs")}
        </DialogTitle>
        <Command
          loop
          className="mail-command-root"
          tabIndex={0}
          ref={(node) => node?.focus()}
        >
          <div className="mail-command-content">
            <PaletteCommandHeader title={t("mail.footer.contactUs")} />
            <PaletteResultList>
              <CommandList className="mail-command-list">
                {CONTACT_US_ROWS.map((row) => (
                  <CommandItem
                    key={row.id}
                    className="mail-command-result-item mail-palette-result-row mail-contact-row"
                    onSelect={() => {
                      setOpen(false);
                      if (row.id === "feedback") {
                        window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT));
                        return;
                      }
                      window.open(row.href, "_blank", "noopener,noreferrer");
                    }}
                  >
                    {t(row.labelKey)}
                  </CommandItem>
                ))}
              </CommandList>
            </PaletteResultList>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
