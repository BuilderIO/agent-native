import { useT } from "@agent-native/core/client/i18n";
import { createContext, useContext } from "react";
import { Link } from "react-router";

import { MAIL_ADD_ACCOUNTS_PATH } from "../../lib/settings-panel-path";
import { Button } from "../ui/button";

const MailConnectGmailContext = createContext<(() => void) | undefined>(
  undefined,
);

const connectActionClassName =
  "h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export const MailConnectGmailProvider = MailConnectGmailContext.Provider;

export function useMailConnectGmail() {
  return useContext(MailConnectGmailContext);
}

export function MailConnectGmailPrompt({
  onConnect,
}: {
  onConnect?: (() => void) | undefined;
}) {
  const t = useT();
  const contextConnect = useMailConnectGmail();
  const connect = onConnect ?? contextConnect;
  return (
    <div
      className="flex flex-col items-start gap-2"
      data-mail-connect-gmail-prompt
    >
      <p role="status" className="m-0 text-sm text-muted-foreground">
        {t("mail.workspace.noAccountConnected")}
      </p>
      {connect ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={connect}
          data-mail-connect-gmail
          className={connectActionClassName}
        >
          {t("mail.workspace.connectGmail")}
        </Button>
      ) : (
        <Button
          asChild
          variant="ghost"
          size="sm"
          data-mail-connect-gmail
          className={connectActionClassName}
        >
          <Link to={MAIL_ADD_ACCOUNTS_PATH}>
            {t("mail.workspace.connectGmail")}
          </Link>
        </Button>
      )}
    </div>
  );
}
