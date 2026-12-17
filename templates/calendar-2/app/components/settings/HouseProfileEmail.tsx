import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { useEmailChange } from "@agent-native/toolkit/app/settings/account/account-hooks";
import { useState } from "react";

import { useFormDialog } from "@/components/house/dialogs";
import { Button, Input } from "@/components/house/forms";

import { settingsShellKey } from "./settings-shell-key";

export function HouseProfileEmail() {
  const { session, status } = useSession();
  return status === "authenticated" && session?.email ? (
    <EmailEditor key={session.email} email={session.email} />
  ) : null;
}

function EmailEditor({ email }: { email: string }) {
  const t = useT();

  const available = useOrg().data?.emailConfigured !== false;
  const { pending, status, setStatus, submit } = useEmailChange();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const next = value.trim();
  const canSend =
    available &&
    !pending &&
    !!next &&
    next.toLowerCase() !== email.toLowerCase();
  const { Dialog, DialogContent, DialogTitle, DialogHeader, DialogFooter } =
    useFormDialog();
  return (
    <div id="email" className="calendar-preferences-email">
      <div>
        <div className="calendar-settings-field-label">
          {t(settingsShellKey("settingsShell.account.email"))}
        </div>
        <p className="calendar-settings-description" role="status">
          {!open && status === "sent"
            ? t(settingsShellKey("settingsShell.account.emailChangeSent"))
            : available
              ? email
              : t(
                  settingsShellKey(
                    "settingsShell.account.emailDeliveryUnavailable",
                  ),
                )}
        </p>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <Button
          type="button"
          disabled={!available}
          variant="outline"
          onClick={() => {
            setValue("");
            setStatus("idle");
            setOpen(true);
          }}
        >
          {t(settingsShellKey("settingsShell.account.change"))}
        </Button>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {t(settingsShellKey("settingsShell.account.changeEmail"))}
            </DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (canSend)
                void submit(next).then((sent) => {
                  if (sent) setOpen(false);
                });
            }}
          >
            <label className="grid gap-2">
              {t(settingsShellKey("settingsShell.account.newEmail"))}
              <Input
                id="agent-native-new-email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                readOnly={pending}
                value={value}
                onChange={(event) => {
                  setValue(event.currentTarget.value);
                  setStatus("idle");
                }}
              />
            </label>
            {status === "error" && (
              <p className="text-destructive" role="alert">
                {t(settingsShellKey("settingsShell.account.emailChangeError"))}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setOpen(false)}
              >
                {t("calendarStudio.cancel")}
              </Button>
              <Button type="submit" disabled={!canSend}>
                {t(
                  settingsShellKey(
                    pending
                      ? "settingsShell.account.sending"
                      : "settingsShell.account.sendConfirmation",
                  ),
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
