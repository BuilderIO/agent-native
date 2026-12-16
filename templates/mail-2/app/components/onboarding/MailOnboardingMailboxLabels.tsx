import { useT } from "@agent-native/core/client/i18n";

import { mailAutoLabelAccountEmailSchema } from "../../../shared/mail-auto-label-settings";
import { useActionQuery, useSession } from "../../lib/mail-action-hooks";

type MailboxLabels = {
  labels: Array<{ id: string; name: string; type?: "system" | "user" }>;
  paused?: true;
};

// A paused Gmail answers with only system and split labels. That is not the mailbox's label set,
// so it shows as a paused state instead of a list or an empty mailbox.
export function MailOnboardingMailboxLabels({
  accountEmail,
}: {
  accountEmail?: string | null;
}) {
  const t = useT();
  const { session, status } = useSession();
  const userId = session?.authUserId ?? session?.userId;
  const orgId = session?.orgId;
  const account = mailAutoLabelAccountEmailSchema.safeParse(accountEmail);
  const normalizedAccount = account.success ? account.data : "";
  const enabled =
    status === "authenticated" &&
    Boolean(userId?.trim()) &&
    Boolean(orgId?.trim()) &&
    Boolean(normalizedAccount);
  const query = useActionQuery<MailboxLabels>(
    "list-gmail-labels",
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
  if (!enabled) return null;

  const userLabels = (query.data?.labels ?? []).filter(
    (label) => label.type === "user" && label.name.trim(),
  );
  return (
    <section className="mail-onboarding-mailbox-labels">
      <h2 className="mail-onboarding-step-intro">
        {t("mail.onboarding.mailboxLabelsTitle")}
      </h2>
      {query.isLoading || (!query.data && !query.error) ? (
        <p role="status" aria-busy="true">
          {t("mail.onboarding.mailboxLabelsLoading")}
        </p>
      ) : query.error ? (
        <div role="status">
          <p>{t("mail.onboarding.mailboxLabelsUnavailable")}</p>
          <button
            type="button"
            className="mail-onboarding-continue"
            onClick={() => void query.refetch()}
          >
            {t("mail.onboarding.retry")}
          </button>
        </div>
      ) : query.data?.paused ? (
        <p role="status">{t("mail.onboarding.mailboxLabelsPaused")}</p>
      ) : userLabels.length > 0 ? (
        <ul className="mail-onboarding-label-list">
          {userLabels.map((label) => (
            <li key={label.id} className="mail-onboarding-label-item">
              <span>{label.name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t("mail.onboarding.mailboxLabelsNone")}</p>
      )}
    </section>
  );
}
