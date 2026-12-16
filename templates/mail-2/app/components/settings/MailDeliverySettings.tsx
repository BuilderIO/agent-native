import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";

import type { MailConnectionState } from "../../../shared/mail-connection-state";
import type { MailDeliverySettings as DeliverySettings } from "../../../shared/mail-delivery-settings";
import { useActionQuery, useSession } from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";

export const MAIL_DELIVERY_SETTINGS_PAGE = "mail-settings-forwarding";

export function MailDeliverySettings() {
  const t = useT();
  const { session } = useSession();
  const [selectedEmail, setSelectedEmail] = useState("");
  const accountQuery = useActionQuery<MailConnectionState>(
    "get-mail-connection-state",
    {},
    { enabled: Boolean(session?.email), queryKeyScope: [session?.email] },
  );
  const connected = (accountQuery.data?.accounts ?? []).filter(
    ({ status }) => status === "connected",
  );
  const selected = accountQuery.isError
    ? undefined
    : (connected.find((account) => account.accountEmail === selectedEmail) ??
      (connected.length === 1 ? connected[0] : undefined));
  const settings = useActionQuery<DeliverySettings>(
    "get-mail-delivery-settings",
    { accountEmail: selected?.accountEmail },
    {
      enabled: Boolean(session?.email && selected),
      method: "GET",
      uiOnly: true,
      queryKeyScope: [session?.email, selected?.connectionId ?? null],
      staleTime: 60_000,
    },
  );
  const enabledLabel = (value: boolean | null) => {
    if (value === null)
      return t("mail.delivery.unavailable" /* i18n-key-ignore */, {
        defaultValue: "Unavailable",
      });
    if (value)
      return t("mail.delivery.enabled" /* i18n-key-ignore */, {
        defaultValue: "Enabled",
      });
    return t("mail.delivery.disabled" /* i18n-key-ignore */, {
      defaultValue: "Disabled",
    });
  };
  const data = settings.isError ? undefined : settings.data;
  const incomplete =
    data && Object.values(data).some((value) => value === null);
  const popLabel =
    data?.pop === "allMail"
      ? t("mail.delivery.popAll" /* i18n-key-ignore */, {
          defaultValue: "Enabled for all mail",
        })
      : data?.pop === "fromNowOn"
        ? t("mail.delivery.popNew" /* i18n-key-ignore */, {
            defaultValue: "Enabled for new mail",
          })
        : enabledLabel(data?.pop === "disabled" ? false : null);

  return (
    <section className="grid max-w-2xl gap-4">
      {accountQuery.isError ? (
        <div className="flex flex-wrap items-center gap-2" role="alert">
          <span>{t("mail.workspace.gmailConnectionCheckFailed")}</span>
          <Button variant="outline" onClick={() => void accountQuery.refetch()}>
            {t("mail.inbox.tryAgain")}
          </Button>
        </div>
      ) : accountQuery.isPending && session?.email ? (
        <p role="status">{t("mail.workspace.checkingGmailConnection")}</p>
      ) : connected.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("mail.delivery.noAccount" /* i18n-key-ignore */, {
            defaultValue:
              "Connect a Gmail account to see its delivery settings.",
          })}
        </p>
      ) : connected.length > 1 ? (
        <label className="grid max-w-md gap-2 text-sm font-medium">
          {t("mail.inbox.account")}
          <select
            className="min-w-0 rounded-md border bg-background px-3 py-2"
            value={selected?.accountEmail ?? ""}
            onChange={(event) => setSelectedEmail(event.target.value)}
          >
            <option value="" disabled>
              {t("mail.inbox.chooseGmailAccount")}
            </option>
            {connected.map((account) => (
              <option key={account.accountEmail} value={account.accountEmail}>
                {account.accountEmail}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {selected && settings.isPending ? (
        <p role="status">
          {t("mail.delivery.loading" /* i18n-key-ignore */, {
            defaultValue: "Loading delivery settings…",
          })}
        </p>
      ) : null}

      {selected && (settings.isError || incomplete) ? (
        <div className="flex flex-wrap items-center gap-2" role="alert">
          <span>
            {t("mail.delivery.loadFailed" /* i18n-key-ignore */, {
              defaultValue: "Some delivery settings could not be loaded.",
            })}
          </span>
          <Button variant="outline" onClick={() => void settings.refetch()}>
            {t("mail.inbox.tryAgain")}
          </Button>
        </div>
      ) : null}

      {selected && data ? (
        <dl className="divide-y rounded-lg border text-sm">
          <div className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <dt>
              {t("mail.delivery.forwarding" /* i18n-key-ignore */, {
                defaultValue: "Forwarding",
              })}
            </dt>
            <dd>{enabledLabel(data.forwarding)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <dt>
              {t("mail.delivery.pop" /* i18n-key-ignore */, {
                defaultValue: "POP download",
              })}
            </dt>
            <dd>{popLabel}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <dt>
              {t("mail.delivery.imap" /* i18n-key-ignore */, {
                defaultValue: "IMAP access",
              })}
            </dt>
            <dd>{enabledLabel(data.imap)}</dd>
          </div>
        </dl>
      ) : null}

      <a
        className="w-fit text-sm text-primary underline-offset-4 hover:underline"
        href="https://mail.google.com/mail/#settings/fwdandpop"
        rel="noreferrer"
        target="_blank"
      >
        {t("mail.delivery.manageInGmail" /* i18n-key-ignore */, {
          defaultValue: "Manage delivery settings in Gmail",
        })}
      </a>
    </section>
  );
}
