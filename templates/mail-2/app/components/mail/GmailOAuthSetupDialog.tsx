import { oauthRedirectUri } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { saveIntegrationEnvVars } from "@agent-native/core/client/integrations";
import { IconExternalLink } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  GMAIL_OAUTH_SETUP_CLOSE_EVENT,
  GMAIL_OAUTH_SETUP_EVENT,
} from "./gmail-oauth-setup";

const GOOGLE_CREDENTIALS_URL =
  "https://console.cloud.google.com/apis/credentials";

export function GmailOAuthSetupHost({
  onConfigured,
  onOpenChange,
}: {
  onConfigured: () => void;
  onOpenChange?: ((open: boolean) => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const notify = useRef(onOpenChange);
  useEffect(() => {
    notify.current = onOpenChange;
  }, [onOpenChange]);
  useEffect(() => {
    const openSetup = () => {
      setOpen(true);
      notify.current?.(true);
    };
    const closeSetup = () => {
      setOpen(false);
      notify.current?.(false);
    };
    window.addEventListener(GMAIL_OAUTH_SETUP_EVENT, openSetup);
    window.addEventListener(GMAIL_OAUTH_SETUP_CLOSE_EVENT, closeSetup);
    return () => {
      window.removeEventListener(GMAIL_OAUTH_SETUP_EVENT, openSetup);
      window.removeEventListener(GMAIL_OAUTH_SETUP_CLOSE_EVENT, closeSetup);
    };
  }, []);
  return (
    <GmailOAuthSetupDialog
      onConfigured={onConfigured}
      onOpenChange={(next) => {
        setOpen(next);
        notify.current?.(next);
      }}
      open={open}
    />
  );
}

export function GmailOAuthSetupDialog({
  open,
  onOpenChange,
  onConfigured,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfigured: () => void;
}) {
  const t = useT();
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const ready = Boolean(clientId.trim() && clientSecret.trim());
  const redirectUri = oauthRedirectUri("/_agent-native/google/callback");
  const attempt = useRef(0);
  useEffect(() => {
    if (open) return;
    attempt.current += 1;
    setClientId("");
    setClientSecret("");
    setSaving(false);
    setSaveError(false);
  }, [open]);

  const save = async () => {
    if (!ready || saving) return;
    const started = attempt.current;
    setSaving(true);
    setSaveError(false);
    try {
      await saveIntegrationEnvVars([
        { key: "GOOGLE_CLIENT_ID", value: clientId.trim() },
        { key: "GOOGLE_CLIENT_SECRET", value: clientSecret.trim() },
      ]);
      if (attempt.current !== started) return;
      setClientId("");
      setClientSecret("");
      setSaving(false);
      onOpenChange(false);
      onConfigured();
    } catch {
      if (attempt.current !== started) return;
      setSaving(false);
      setSaveError(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={t("mail.accounts.close", { defaultValue: "Close" })}
        data-gmail-oauth-setup
      >
        <DialogTitle>
          {t("mail.gmailOAuth.setupTitle" /* i18n-key-ignore */, {
            defaultValue: "Connect Gmail",
          })}
        </DialogTitle>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          {t("mail.gmailOAuth.setupIntro" /* i18n-key-ignore */, {
            defaultValue:
              "Gmail sign-in needs a Google OAuth client for this deployment. Add the client ID and secret from a Google Cloud OAuth app, then connect the mailbox.",
          })}
        </p>
        <a
          className="inline-flex items-center gap-1 text-[12px] text-primary underline-offset-4 hover:underline"
          href={GOOGLE_CREDENTIALS_URL}
          rel="noreferrer"
          target="_blank"
        >
          {t("mail.gmailOAuth.setupConsole" /* i18n-key-ignore */, {
            defaultValue: "Open Google Cloud credentials",
          })}
          <IconExternalLink aria-hidden="true" className="size-3" />
        </a>
        <div className="mt-1 space-y-1">
          <p className="text-[12px] text-muted-foreground">
            {t("mail.gmailOAuth.setupRedirectLabel" /* i18n-key-ignore */, {
              defaultValue: "Authorized redirect URI",
            })}
          </p>
          <code
            className="block select-all break-all rounded-sm border border-border bg-muted/40 px-2 py-1 text-[11px] text-foreground"
            data-gmail-oauth-redirect
          >
            {redirectUri}
          </code>
        </div>
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label className="mt-2 flex flex-col gap-1 text-[12px] text-foreground">
            {t("mail.gmailOAuth.setupClientId" /* i18n-key-ignore */, {
              defaultValue: "Client ID",
            })}
            <input
              autoComplete="off"
              className="h-8 rounded-sm border border-border bg-background px-2 text-[12px] text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              data-gmail-oauth-client-id
              onChange={(event) => setClientId(event.target.value)}
              spellCheck={false}
              value={clientId}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-foreground">
            {t("mail.gmailOAuth.setupClientSecret" /* i18n-key-ignore */, {
              defaultValue: "Client secret",
            })}
            <input
              autoComplete="off"
              className="h-8 rounded-sm border border-border bg-background px-2 text-[12px] text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              data-gmail-oauth-client-secret
              onChange={(event) => setClientSecret(event.target.value)}
              spellCheck={false}
              type="password"
              value={clientSecret}
            />
          </label>
          {saveError ? (
            <p className="text-[12px] text-destructive" role="alert">
              {t("mail.gmailOAuth.setupSaveFailed" /* i18n-key-ignore */, {
                defaultValue:
                  "Could not save the Google OAuth client. Check that you can manage workspace secrets, then try again.",
              })}
            </p>
          ) : null}
          <div className="mt-1 flex items-center justify-between gap-2">
            <Link
              className="text-[12px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              data-gmail-oauth-demo
              onClick={() => onOpenChange(false)}
              to="/home?sample=1"
            >
              {t("mail.gmailOAuth.setupDemo" /* i18n-key-ignore */, {
                defaultValue: "Explore the demo inbox instead",
              })}
            </Link>
            <Button
              data-gmail-oauth-save
              disabled={!ready || saving}
              size="sm"
              type="submit"
            >
              {saving
                ? t("mail.gmailOAuth.saving" /* i18n-key-ignore */, {
                    defaultValue: "Saving…",
                  })
                : t("mail.gmailOAuth.setupSave" /* i18n-key-ignore */, {
                    defaultValue: "Save and connect",
                  })}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
