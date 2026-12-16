import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";

import { priorityFeedbackSchema } from "../../shared/priority-instructions";
import {
  applyServerMailSettings,
  setMailPreferencesWriter,
  type MailSettings,
} from "../components/settings/mail-settings-store";
import { useActionMutation, useActionQuery } from "../lib/mail-action-hooks";

type MailPreferencesResult = {
  preferences?: Partial<MailSettings> & { priorityFeedback?: unknown };
};

export function useMailPreferencesSync(enabled: boolean) {
  const query = useActionQuery<MailPreferencesResult>(
    "get-mail-preferences",
    undefined,
    { method: "GET", enabled },
  );
  const update = useActionMutation<
    MailPreferencesResult,
    { preferences: Partial<MailSettings> }
  >("update-mail-preferences", { skipActionQueryInvalidation: true });
  const t = useT();
  const updateRef = useRef(update.mutateAsync);
  updateRef.current = update.mutateAsync;
  const failureMessageRef = useRef("");
  failureMessageRef.current = t("mail-settings.save-error");
  const retryLabelRef = useRef("");
  retryLabelRef.current = t("mail.inbox.tryAgain", {
    defaultValue: "Try again",
  });
  useEffect(() => {
    const writer = (patch: Partial<MailSettings>, retry: () => void) =>
      updateRef.current({ preferences: patch }).catch((error: unknown) => {
        toast.error(failureMessageRef.current, {
          action: { label: retryLabelRef.current, onClick: retry },
        });
        throw error;
      });
    setMailPreferencesWriter(writer);
    return () => setMailPreferencesWriter(undefined);
  }, []);
  useEffect(() => {
    if (!query.data?.preferences) return;
    applyServerMailSettings(query.data.preferences);
  }, [query.data]);
  const feedback = query.data?.preferences?.priorityFeedback;
  return useMemo(() => {
    const overrides = new Set<string>();
    for (const { threadId, signal } of priorityFeedbackSchema.parse(
      feedback ?? [],
    )) {
      if (signal === "higher") overrides.add(threadId);
      if (signal === "lower") overrides.delete(threadId);
    }
    return overrides;
  }, [feedback]);
}
