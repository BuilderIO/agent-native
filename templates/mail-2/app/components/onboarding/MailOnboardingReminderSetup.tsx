import { useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  MailOnboardingStateSchema,
  type MailOnboardingPatch,
  type MailOnboardingState,
  type MailReminderDefaults,
} from "../../../shared/mail-onboarding-state";
import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { adoptMailReminderDefaults } from "./mail-reminder-defaults";
import { MailOnboardingReminders } from "./MailOnboardingReminders";

type ReadResult = { state: MailOnboardingState | null };
type Phase =
  | "idle"
  | "saving"
  | "verify-error"
  | "apply-error"
  | "verified"
  | "progress-error"
  | "stopped";

export function MailOnboardingReminderSetup({
  onContinue,
}: {
  onContinue: () => Promise<void>;
}) {
  const t = useT();
  const { session, status } = useSession();
  const actor = session?.authUserId ?? session?.userId;
  const orgId = session?.orgId;
  const ready =
    status === "authenticated" && Boolean(actor?.trim() && orgId?.trim());
  const scope = ready ? JSON.stringify([actor, orgId]) : null;
  const current = useRef({ scope, epoch: 0 });
  if (current.current.scope !== scope)
    current.current = { scope, epoch: current.current.epoch + 1 };
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const queryClient = useQueryClient();
  const readsStarted = useRef(0);
  const renderEpoch = current.current.epoch;
  const queryKey = [
    "action",
    "get-mail-onboarding-state",
    {},
    actor,
    orgId,
    "reminder-defaults-setup",
  ];
  const query = useActionQuery<ReadResult>(
    "get-mail-onboarding-state",
    {},
    {
      enabled: ready,
      queryKeyScope: [actor, orgId, "reminder-defaults-setup"],
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      beforeSend: () => {
        if (
          !mounted.current ||
          !ready ||
          current.current.scope !== scope ||
          current.current.epoch !== renderEpoch
        )
          throw new Error("The reminder setup identity is no longer active.");
        readsStarted.current += 1;
        return Promise.resolve();
      },
    },
  );
  const mutation = useActionMutation<
    { state: MailOnboardingState },
    MailOnboardingPatch
  >("update-mail-onboarding-state", { retry: false });
  const [days, setDays] = useState<1 | 2 | 5>(2);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const edited = useRef(false);
  const goal = useRef<{ defaults: MailReminderDefaults; epoch: number } | null>(
    null,
  );
  useEffect(() => {
    goal.current = null;
    busy.current = false;
    edited.current = false;
    setPending(false);
    setPhase("idle");
    setDays(2);
  }, [scope]);
  useEffect(() => {
    if (!edited.current && query.data?.state?.reminderDefaults)
      setDays(query.data.state.reminderDefaults.days);
  }, [query.data]);

  const isCurrent = (epoch: number) =>
    mounted.current &&
    ready &&
    scope !== null &&
    current.current.scope === scope &&
    current.current.epoch === epoch;

  const applyAndContinue = async (
    attempt: NonNullable<typeof goal.current>,
  ) => {
    if (!isCurrent(attempt.epoch) || !actor || !orgId) return;
    try {
      adoptMailReminderDefaults(actor, orgId, attempt.defaults, {
        force: true,
      });
    } catch {
      if (isCurrent(attempt.epoch)) setPhase("apply-error");
      return;
    }
    if (!isCurrent(attempt.epoch)) return;
    setPhase("verified");
    try {
      await onContinue();
    } catch {
      if (isCurrent(attempt.epoch)) setPhase("progress-error");
    }
  };

  const verifyAndContinue = async (
    attempt: NonNullable<typeof goal.current>,
  ) => {
    if (!isCurrent(attempt.epoch)) return;
    try {
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (!isCurrent(attempt.epoch)) return;
      const before = queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0;
      const dispatchedBefore = readsStarted.current;
      const result = await query.refetch();
      const after = queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0;
      if (!isCurrent(attempt.epoch)) return;
      const parsed = MailOnboardingStateSchema.safeParse(result.data?.state);
      if (
        result.error ||
        after <= before ||
        readsStarted.current <= dispatchedBefore ||
        !parsed.success ||
        parsed.data.reminderDefaults?.days !== attempt.defaults.days
      )
        throw new Error("Saved reminder defaults were not freshly verified.");
    } catch {
      if (isCurrent(attempt.epoch)) setPhase("verify-error");
      return;
    }
    await applyAndContinue(attempt);
  };

  const proceed = async () => {
    if (
      busy.current ||
      !ready ||
      query.isLoading ||
      query.isFetching ||
      (query.error &&
        phase !== "verify-error" &&
        phase !== "apply-error" &&
        phase !== "progress-error") ||
      phase === "stopped"
    )
      return;
    const epoch = current.current.epoch;
    if (!isCurrent(epoch)) return;
    busy.current = true;
    setPending(true);
    try {
      if (phase === "verified" || phase === "progress-error") {
        try {
          await onContinue();
        } catch {
          if (isCurrent(epoch)) setPhase("progress-error");
        }
        return;
      }
      if (phase === "apply-error" && goal.current) {
        await applyAndContinue(goal.current);
        return;
      }
      if (phase === "verify-error" && goal.current) {
        await verifyAndContinue(goal.current);
        return;
      }
      const attempt = {
        defaults: { days, weekdaysOnly: true } as const,
        epoch,
      };
      goal.current = attempt;
      setPhase("saving");
      try {
        await mutation.mutateAsync({ reminderDefaults: attempt.defaults });
      } catch {
        if (isCurrent(epoch)) setPhase("stopped");
        return;
      }
      if (isCurrent(epoch)) await verifyAndContinue(attempt);
    } finally {
      if (isCurrent(epoch)) {
        busy.current = false;
        setPending(false);
      }
    }
  };

  if (!ready) return null;
  const problem =
    phase === "stopped"
      ? "mail.onboarding.reminderSaveStopped"
      : phase === "verify-error"
        ? "mail.onboarding.reminderVerifyFailed"
        : phase === "apply-error"
          ? "mail.onboarding.reminderApplyFailed"
          : phase === "progress-error"
            ? "mail.onboarding.saveFailed"
            : null;
  return (
    <div className="mail-onboarding-reminder-setup">
      <MailOnboardingReminders
        days={days}
        onChange={(next) => {
          if (busy.current || (phase !== "idle" && phase !== "verified"))
            return;
          edited.current = true;
          goal.current = null;
          setDays(next);
          setPhase("idle");
        }}
        onContinue={() => void proceed()}
        disabled={
          pending ||
          query.isLoading ||
          query.isFetching ||
          Boolean(query.error) ||
          (phase !== "idle" && phase !== "verified")
        }
        disabledReason={t(problem ?? "mail.onboarding.continueWaiting")}
      />
      {problem ? (
        <div role="alert" className="mail-onboarding-save-error">
          <p>{t(problem)}</p>
          {phase !== "stopped" ? (
            <button
              type="button"
              disabled={pending || query.isFetching}
              className="mail-onboarding-continue"
              onClick={() => void proceed()}
            >
              {t(
                phase === "apply-error"
                  ? "mail.onboarding.reminderApplyRetry"
                  : phase === "progress-error"
                    ? "mail.onboarding.retry"
                    : "mail.onboarding.reminderVerifyRetry",
              )}
            </button>
          ) : null}
        </div>
      ) : null}
      {query.error && !problem ? (
        <div role="alert" className="mail-onboarding-save-error">
          <p>{t("mail.onboarding.loadFailed")}</p>
          <button
            type="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch().catch(() => undefined)}
          >
            {t("mail.onboarding.retry")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
