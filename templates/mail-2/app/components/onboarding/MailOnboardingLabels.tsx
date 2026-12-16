import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import {
  mailAutoLabelAccountEmailSchema,
  type MailAutoLabelSettings,
} from "../../../shared/mail-auto-label-settings";
import { useActionQuery, useSession } from "../../lib/mail-action-hooks";

export function MailOnboardingLabels({
  accountEmail,
  onStateChange,
}: {
  accountEmail?: string | null;
  // The host owns the Continue control, so this step reports its label read state through
  // onStateChange. While labels are pending or have failed, the host holds the flow instead of
  // continuing past a failed read.
  onStateChange?: (state: { pending: boolean; failed: boolean }) => void;
}) {
  const t = useT();
  const { session, status } = useSession();
  const userId = session?.authUserId ?? session?.userId;
  const orgId = session?.orgId;
  const account = mailAutoLabelAccountEmailSchema.safeParse(accountEmail);
  const normalizedAccount = account.success ? account.data : "";
  const authenticated =
    status === "authenticated" &&
    Boolean(userId?.trim()) &&
    Boolean(orgId?.trim());
  const enabled = authenticated && Boolean(normalizedAccount);
  const query = useActionQuery<MailAutoLabelSettings>(
    "get-mail-auto-label-settings",
    { accountEmail: normalizedAccount },
    {
      enabled,
      queryKeyScope: [userId, orgId, normalizedAccount],
      retry: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
      retryOnMount: false,
    },
  );
  const scope = JSON.stringify([userId, orgId, normalizedAccount]);
  const retryTicket = useRef<symbol | null>(null);
  const [retryingScope, setRetryingScope] = useState<string | null>(null);
  useEffect(() => {
    retryTicket.current = null;
    setRetryingScope(null);
    return () => {
      retryTicket.current = null;
    };
  }, [scope]);
  const retry = async () => {
    if (!enabled || retryTicket.current) return;
    const ticket = Symbol();
    retryTicket.current = ticket;
    setRetryingScope(scope);
    try {
      await query.refetch();
    } catch {
      // The failed read stays visible until another deliberate retry.
    } finally {
      if (retryTicket.current === ticket) {
        retryTicket.current = null;
        setRetryingScope(null);
      }
    }
  };

  const currentData =
    query.data?.accountEmail.trim().toLowerCase() === normalizedAccount
      ? query.data
      : undefined;
  const failed =
    authenticated &&
    (Boolean(query.error) || Boolean(query.data && !currentData));
  const pending =
    !enabled ||
    query.isLoading ||
    query.isFetching ||
    retryingScope === scope ||
    (!currentData && !failed);

  useEffect(() => {
    onStateChange?.({ pending, failed });
  }, [onStateChange, pending, failed]);

  if (!authenticated) return null;

  return (
    <section className="mail-onboarding-labels">
      <div className="mail-onboarding-step-title">
        <h1 className="mail-onboarding-step-heading">
          {t("mail.onboarding.labelsTitle")}
        </h1>
        <p className="mail-onboarding-step-subtitle">
          {t("mail.onboarding.labelsSubtitle")}
        </p>
      </div>
      {!normalizedAccount ? (
        <p>{t("mail.onboarding.labelsNoAccount")}</p>
      ) : pending || (!currentData && !failed) ? (
        <p role="status" aria-busy="true">
          {t("mail.onboarding.labelsLoading")}
        </p>
      ) : failed ? (
        <div role="alert">
          <p>{t("mail.onboarding.labelsLoadFailed")}</p>
          <button
            type="button"
            className="mail-onboarding-continue"
            onClick={() => void retry()}
          >
            {t("mail.onboarding.retry")}
          </button>
        </div>
      ) : (
        <>
          {currentData && currentData.labels.length > 0 ? (
            <ul className="mail-onboarding-label-list">
              {currentData.labels.map((label) => (
                <li
                  key={label.id ?? label.name}
                  className="mail-onboarding-label-item"
                >
                  <span>{label.name}</span>
                  <span>
                    {t(
                      label.providerId
                        ? "mail.onboarding.labelsMapped"
                        : "mail.onboarding.labelsUnmapped",
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mail-onboarding-step-intro">
            {t("mail.onboarding.labelsReadOnly")}
          </p>
        </>
      )}
    </section>
  );
}
