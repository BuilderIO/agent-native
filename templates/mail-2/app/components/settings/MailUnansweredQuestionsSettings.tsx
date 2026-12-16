import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";

import { MAIL_UNANSWERED_QUESTIONS } from "../../../shared/mail-feature-flags";
import { Switch } from "../ui/switch";

export function MailUnansweredQuestionsSettings() {
  const t = useT();
  const flag = useFeatureFlagState(MAIL_UNANSWERED_QUESTIONS.key);
  const client = useQueryClient();
  const modsOn = useModsOn();
  const [pending, setPending] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  const labelId = useId();
  const enabled = optimistic ?? flag.enabled;

  async function toggle(next: boolean) {
    setError(false);
    setPending(true);
    setOptimistic(next);
    try {
      await callAction("set-unanswered-questions-mod", { enabled: next });
      await client.invalidateQueries(
        { queryKey: ["action", "get-feature-flags"] },
        { throwOnError: true },
      );
    } catch {
      setError(true);
    } finally {
      setPending(false);
      setOptimistic(null);
    }
  }

  return (
    <div
      className="space-y-2"
      data-testid="mail-unanswered-questions-settings"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2">
        <div className="space-y-0.5">
          <label id={labelId} className="text-sm font-medium">
            {t("mail.unansweredQuestions.title")}
          </label>
          <p className="text-xs text-muted-foreground">
            {t("mail.unansweredQuestions.settingsDescription")}
          </p>
        </div>
        <Switch
          aria-labelledby={labelId}
          data-testid="mail-unanswered-questions-toggle"
          checked={enabled}
          disabled={!modsOn || flag.status !== "ready" || pending}
          onCheckedChange={(value) => void toggle(value)}
        />
      </div>
      {error || flag.status === "unavailable" ? (
        <p className="text-xs text-destructive" role="alert">
          {t("mail.unansweredQuestions.settingsError")}
        </p>
      ) : null}
    </div>
  );
}
