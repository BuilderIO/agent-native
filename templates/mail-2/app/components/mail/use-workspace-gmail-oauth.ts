import { trackEvent } from "@agent-native/core/client/analytics";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  startWorkspaceProviderOAuth,
  watchWorkspaceConnectionCompletion,
  WORKSPACE_CONNECTION_COMPLETION_RETURN,
  workspaceProviderOAuthUrl,
  type WorkspaceProviderOAuthOptions,
} from "@agent-native/core/client/integrations";
import { openOAuthPopup } from "@agent-native/core/client/oauth-popup";
import { useCallback, useRef } from "react";
import { toast } from "sonner";

import { GOOGLE_CONTACTS_SCOPES } from "../../../shared/contact-profile";
import type { GmailOAuthNotice } from "../../i18n/messages/gmail-oauth";
import { stripMailSearchQueryFromPath } from "../../lib/mail-search-query";
import { closeGmailOAuthSetup, openGmailOAuthSetup } from "./gmail-oauth-setup";

const DEMO_INBOX_PARAMS = [
  "sample",
  "thread",
  "threadId",
  "selected",
  "selectedDraft",
  "draftId",
  "compose",
];

function gmailReturnPath(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  if (params.get("sample") !== "1" || params.get("account")?.trim())
    return stripMailSearchQueryFromPath(`${pathname}${search}`);
  for (const key of DEMO_INBOX_PARAMS) params.delete(key);
  const query = params.toString();
  return stripMailSearchQueryFromPath(
    query ? `${pathname}?${query}` : pathname,
  );
}

export function useStartMailGmailOAuth() {
  const t = useT();
  const { data: availability, refetch } = useActionQuery(
    "get-gmail-oauth-availability",
    {},
    { method: "GET", retry: false, staleTime: 30_000 },
  );
  const checking = useRef(false);
  const activePopup = useRef<Window | null>(null);

  return useCallback(
    async (
      options: Omit<WorkspaceProviderOAuthOptions, "appId"> & {
        returnPath: string;
      },
    ) => {
      if (
        checking.current ||
        (activePopup.current && !activePopup.current.closed)
      )
        return;
      const showError = (reason: GmailOAuthNotice, id?: string | number) =>
        toast.error(
          t(`mail.gmailOAuth.${reason}`),
          id === undefined ? undefined : { id },
        );

      const framed = window.top !== window.self;
      const popup = framed
        ? openOAuthPopup({ features: "width=640,height=760" })
        : null;
      if (framed && !popup) {
        showError("popupBlocked");
        return;
      }
      activePopup.current = popup;

      checking.current = true;
      const id = toast.loading(t("mail.workspace.checkingGmailConnection"));
      const beginOAuth = () => {
        toast.dismiss(id);
        const oauthOptions = { appId: "mail-2", ...options };
        if (!popup?.closed && !options.targetAccountEmail) {
          trackEvent("launch_app_connect_started", { provider: "gmail" });
        }
        if (!popup) {
          startWorkspaceProviderOAuth("gmail", oauthOptions);
        } else if (!popup.closed) {
          const startUrl = new URL(
            workspaceProviderOAuthUrl("gmail", {
              ...oauthOptions,
              serverReturnPath: WORKSPACE_CONNECTION_COMPLETION_RETURN,
            }),
            window.location.href,
          );
          popup.location.assign(startUrl.href);
          watchWorkspaceConnectionCompletion(
            popup,
            () => window.location.assign(options.returnPath),
            startUrl.origin,
          );
        }
      };
      const setupKnown = availability?.configured === false;
      try {
        if (availability?.configured === true) {
          beginOAuth();
          return;
        }
        if (setupKnown) openGmailOAuthSetup();
        const { data } = await refetch({
          cancelRefetch: false,
          throwOnError: true,
        });
        if (data?.configured === false) {
          toast.dismiss(id);
          popup?.close();
          if (!setupKnown) openGmailOAuthSetup();
          return;
        }
        if (data?.configured !== true)
          throw new Error("Missing Gmail availability");
        if (setupKnown) closeGmailOAuthSetup();
        beginOAuth();
      } catch {
        popup?.close();
        if (setupKnown) closeGmailOAuthSetup();
        showError("checkFailed", id);
      } finally {
        checking.current = false;
      }
    },
    [availability, refetch, t],
  );
}

export function useWorkspaceGmailOAuth({
  pathname,
  search,
  reconnectAccountEmail,
  beforeLeave,
}: {
  pathname: string;
  search: string;
  reconnectAccountEmail: string | undefined;
  beforeLeave?: ((leave: () => void) => void) | undefined;
}) {
  const startMailGmailOAuth = useStartMailGmailOAuth();
  const startGmailOAuth = useCallback(
    (options: { targetAccountEmail?: string } = {}) => {
      void startMailGmailOAuth({
        returnPath: gmailReturnPath(pathname, search),
        // Mail is personal data. A Gmail connection belongs to the member who
        // connected it, never to the whole organization or app audience.
        scope: "user",
        requestedScopes: [
          "openid",
          "email",
          // The profile scope is what makes Google's userinfo answer carry the
          // account's picture, so the connection stores its avatar at connect
          // time and every mailbox row shows its own Google photo.
          "profile",
          "https://www.googleapis.com/auth/gmail.modify",
        ],
        optionalScopes: GOOGLE_CONTACTS_SCOPES,
        ...options,
      });
    },
    [pathname, search, startMailGmailOAuth],
  );

  const leaveThrough = useCallback(
    (leave: () => void) => (beforeLeave ? beforeLeave(leave) : leave()),
    [beforeLeave],
  );
  const connectGmail = useCallback(
    () => leaveThrough(() => startGmailOAuth()),
    [leaveThrough, startGmailOAuth],
  );
  const reconnectGmail = useCallback(() => {
    if (!reconnectAccountEmail) return;
    leaveThrough(() =>
      startGmailOAuth({ targetAccountEmail: reconnectAccountEmail }),
    );
  }, [leaveThrough, reconnectAccountEmail, startGmailOAuth]);

  return { connectGmail, reconnectGmail };
}
