import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";

import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";

export function MailPendingArchive({ accountEmail }: { accountEmail: string }) {
  const t = useT();
  const query = useActionQuery(
    "list-mail-pending-changes",
    {},
    { uiOnly: true },
  );
  const decide = useActionMutation("decide-mail-pending-change", {
    uiOnly: true,
  });
  const [error, setError] = useState<string | null>(null);
  const changes = query.data?.changes ?? [];

  return changes.map(({ id, payload }) => {
    if (payload.kind !== "archive" || payload.accountEmail !== accountEmail)
      return null;
    const resolve = async (decision: "approve" | "dismiss") => {
      setError(null);
      try {
        await decide.mutateAsync({ id, decision });
        await query.refetch();
      } catch (failure) {
        setError(
          actionErrorMessage(failure) ?? t("mail.autoArchive.saveFailed"),
        );
        await query.refetch();
      }
    };
    return (
      <div
        key={id}
        data-mail-pending-archive
        className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2"
      >
        <span className="mr-auto text-sm text-foreground">
          {t("mail.autoArchive.wouldArchive", {
            total: payload.threadIds.length,
          })}
        </span>
        <Button
          size="sm"
          variant="ghost"
          disabled={decide.isPending}
          onClick={() => void resolve("dismiss")}
        >
          {t("mail.autoArchive.cancel")}
        </Button>
        <Button
          size="sm"
          disabled={decide.isPending}
          onClick={() => void resolve("approve")}
        >
          {t("mail.thread.markDoneAction")}
        </Button>
        {error ? (
          <span role="alert" className="basis-full text-xs text-destructive">
            {error}
          </span>
        ) : null}
      </div>
    );
  });
}
