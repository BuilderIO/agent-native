import { useT } from "@agent-native/core/client/i18n";
import { IconBrandGoogle } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/house/forms";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  googleConnectFailureCopy,
  type GoogleConnectUnavailable,
} from "@/lib/calendar-google-connect";

import "./CalendarBlockingConnectDialog.css";

function renderDescriptionWithEmail(text: string, email: string | null) {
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

/**
 * The state with no calendar account: a blocking dialog, not a dismissible notice.
 *
 * Source draws `blockingConnectCalendarDialog` with its title, the account that stays signed in, the
 * provider buttons and its "Learn more" / "Log out" / "Switch account" actions. The Apple and Outlook
 * buttons need their own OAuth integrations, which this template does not have, so only the Google path
 * ships here rather than two buttons that cannot work.
 */
export function CalendarBlockingConnectDialog({
  accountEmail,
  connectFailure = null,
  onConnectGoogle,
  onLearnMore,
  onLogOut,
  onSwitchAccount,
  open,
}: {
  accountEmail: string | null;
  connectFailure?: GoogleConnectUnavailable | null;
  onConnectGoogle: () => void;
  onLearnMore: () => void;
  onLogOut: () => void | Promise<void>;
  onSwitchAccount: () => void | Promise<void>;
  open: boolean;
}) {
  const t = useT();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const signingOutRef = useRef(false);
  const signOutGeneration = useRef(0);
  useEffect(
    () => () => {
      signOutGeneration.current++;
    },
    [],
  );
  useEffect(() => {
    if (!open) {
      signOutGeneration.current++;
      signingOutRef.current = false;
      setSigningOut(false);
      setSignOutFailed(false);
    }
  }, [open]);
  const runSignOut = (action: () => void | Promise<void>) => {
    if (signingOutRef.current) return;
    const set = (value: boolean) => {
      signingOutRef.current = value;
      setSigningOut(value);
    };
    setSignOutFailed(false);
    set(true);
    const generation = ++signOutGeneration.current;
    const fail = () => {
      if (generation !== signOutGeneration.current) return;
      set(false);
      setSignOutFailed(true);
    };
    try {
      const result = action();
      if (result && typeof (result as Promise<void>).then === "function") {
        void (result as Promise<void>).then(() => {
          if (generation !== signOutGeneration.current) return;
          set(false);
        }, fail);
      } else {
        set(false);
      }
    } catch {
      fail();
    }
  };
  const connectFailureCopy = googleConnectFailureCopy(t, connectFailure);
  return (
    <Dialog open={open} modal={false}>
      <DialogContent
        aria-modal="true"
        aria-describedby="calendar-blocking-connect-description"
        aria-labelledby="calendar-blocking-connect-title"
        className="calendar-blocking-connect-dialog"
        hideClose
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle id="calendar-blocking-connect-title">
            {t("calendarStudio.blockingConnectTitle", {
              defaultValue: "Connect your calendar",
            })}
          </DialogTitle>
          <DialogDescription id="calendar-blocking-connect-description">
            {accountEmail
              ? renderDescriptionWithEmail(
                  t("calendarStudio.blockingConnectDescription", {
                    defaultValue:
                      "Connect your first calendar account to start using Calendar. You will remain logged in as {{email}}.",
                    email: accountEmail,
                  }),
                  accountEmail,
                )
              : t("calendarStudio.blockingConnectDescriptionNoEmail", {
                  defaultValue:
                    "Connect your first calendar account to start using Calendar.",
                })}
          </DialogDescription>
        </DialogHeader>
        <div className="calendar-blocking-connect-actions">
          <Button onClick={onConnectGoogle} type="button">
            <IconBrandGoogle size={18} aria-hidden="true" />
            {t("calendarStudio.blockingConnectGoogle", {
              defaultValue: "Continue with Google",
            })}
          </Button>
          <Button onClick={onLearnMore} type="button" variant="ghost">
            {t("calendarStudio.blockingConnectLearnMore", {
              defaultValue: "Learn more",
            })}
          </Button>
        </div>
        {connectFailureCopy ? (
          <div
            className="calendar-blocking-connect-failure flex flex-col gap-0.5 text-sm text-muted-foreground"
            data-connect-failure={connectFailure}
            role="alert"
          >
            <p>{connectFailureCopy.title}</p>
            <p>{connectFailureCopy.hint}</p>
          </div>
        ) : null}
        {signOutFailed ? (
          <p role="alert">{t("calendarStudio.blockingConnectSignOutFailed")}</p>
        ) : null}
        <DialogFooter className="calendar-blocking-connect-footer">
          <Button
            disabled={signingOut}
            onClick={() => runSignOut(onSwitchAccount)}
            type="button"
            variant="ghost"
          >
            {t("calendarStudio.blockingConnectSwitchAccount", {
              defaultValue: "Switch account",
            })}
          </Button>
          <Button
            disabled={signingOut}
            onClick={() => runSignOut(onLogOut)}
            type="button"
            variant="ghost"
          >
            {t("calendarStudio.blockingConnectLogOut", {
              defaultValue: "Log out",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
