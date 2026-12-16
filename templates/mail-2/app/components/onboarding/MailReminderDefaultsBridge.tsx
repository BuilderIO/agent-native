import { useT } from "@agent-native/core/client/i18n";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  MailOnboardingStateSchema,
  type MailOnboardingState,
  type MailReminderDefaults,
  type MailReminderSettingKey,
} from "../../../shared/mail-onboarding-state";
import { MailHousePart, useMailHouseRoot } from "../../house/mail-house";
import {
  isTerminalActionError,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { adoptMailReminderDefaults } from "./mail-reminder-defaults";

type OnboardingReadResult = {
  state: MailOnboardingState | null;
  savedReminderSettings?: MailReminderSettingKey[];
};

function adopt(
  actor: string,
  orgId: string,
  defaults: MailReminderDefaults,
  savedSettings: MailReminderSettingKey[] | undefined,
) {
  if (savedSettings)
    adoptMailReminderDefaults(actor, orgId, defaults, { savedSettings });
  else adoptMailReminderDefaults(actor, orgId, defaults);
}

const SUPERSEDED_MESSAGE =
  "Reminder defaults identity changed before the read.";
function isSupersededRead(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause)
    if (e.message === SUPERSEDED_MESSAGE) return true;
  return false;
}

export function MailReminderDefaultsBridge() {
  const t = useT();
  const { session, status } = useSession();
  const actor = session?.authUserId ?? session?.userId;
  const normalizedActor = actor?.trim() ?? "";
  const normalizedOrgId = session?.orgId?.trim() ?? "";
  const verified =
    status === "authenticated" && Boolean(normalizedActor && normalizedOrgId);
  const scope = verified
    ? JSON.stringify([normalizedActor, normalizedOrgId])
    : null;
  // Retain refused identities across account switches within this mounted bridge.
  const stoppedScopes = useRef(new Set<string>());
  const activation = useRef({ scope, generation: 0 });
  if (activation.current.scope !== scope)
    activation.current = {
      scope,
      generation: activation.current.generation + 1,
    };
  const mounted = useRef(true);
  const [, setStopRevision] = useState(0);
  const stopScope = useCallback((failedScope: string) => {
    if (stoppedScopes.current.has(failedScope)) return;
    stoppedScopes.current.add(failedScope);
    if (mounted.current) setStopRevision((revision) => revision + 1);
  }, []);
  const [unavailableScope, setUnavailableScope] = useState<string | null>(null);
  const supersededRetryGeneration = useRef<number | null>(null);
  const generation = activation.current.generation;
  const beforeSend = useCallback(() => {
    if (
      !mounted.current ||
      !scope ||
      stoppedScopes.current.has(scope) ||
      activation.current.scope !== scope ||
      activation.current.generation !== generation
    )
      throw new Error(SUPERSEDED_MESSAGE);
    return Promise.resolve();
  }, [generation, scope]);
  const query = useActionQuery<OnboardingReadResult>(
    "get-mail-onboarding-state",
    {},
    {
      enabled: verified && !stoppedScopes.current.has(scope ?? ""),
      queryKeyScope: [
        normalizedActor,
        normalizedOrgId,
        "reminder-defaults-bridge",
      ],
      beforeSend,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
      retryOnMount: false,
    },
  );

  const newlyStopped = Boolean(
    scope &&
    query.error &&
    isTerminalActionError(query.error) &&
    !stoppedScopes.current.has(scope),
  );
  if (scope && newlyStopped) stoppedScopes.current.add(scope);
  const stopped = scope !== null && stoppedScopes.current.has(scope);

  useEffect(() => {
    if (newlyStopped) setStopRevision((revision) => revision + 1);
  }, [newlyStopped]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setUnavailableScope(null);
  }, [scope]);

  useEffect(() => {
    if (!scope || !verified || stopped || query.isLoading || query.isFetching)
      return;
    if (query.error) {
      if (
        isSupersededRead(query.error) &&
        supersededRetryGeneration.current !== generation
      ) {
        supersededRetryGeneration.current = generation;
        void query.refetch().catch(() => {});
        return;
      }
      setUnavailableScope(scope);
      return;
    }
    if (query.data?.state == null) return;
    const parsed = MailOnboardingStateSchema.safeParse(query.data.state);
    if (!parsed.success) {
      setUnavailableScope(scope);
      return;
    }
    const defaults = parsed.data.reminderDefaults;
    if (!defaults) return;
    if (activation.current.scope !== scope) return;
    try {
      adopt(
        normalizedActor,
        normalizedOrgId,
        defaults,
        query.data.savedReminderSettings,
      );
      setUnavailableScope((current) => (current === scope ? null : current));
    } catch {
      setUnavailableScope(scope);
    }
  }, [
    normalizedActor,
    normalizedOrgId,
    query.data,
    generation,
    query.error,
    query.isFetching,
    query.isLoading,
    query.refetch,
    scope,
    stopped,
    verified,
  ]);

  const retry = useCallback(async () => {
    const retryScope = scope;
    if (!retryScope || !verified || stoppedScopes.current.has(retryScope))
      return;
    const retryGeneration = activation.current.generation;
    let result: Awaited<ReturnType<typeof query.refetch>>;
    try {
      result = await query.refetch();
    } catch (error) {
      if (isTerminalActionError(error)) stopScope(retryScope);
      if (
        mounted.current &&
        activation.current.scope === retryScope &&
        activation.current.generation === retryGeneration
      )
        setUnavailableScope(retryScope);
      return;
    }
    try {
      // A refusal belongs to the dispatched identity even if it has since changed.
      if (result.error && isTerminalActionError(result.error))
        stopScope(retryScope);
      if (
        !mounted.current ||
        activation.current.scope !== retryScope ||
        activation.current.generation !== retryGeneration ||
        stoppedScopes.current.has(retryScope)
      )
        return;
      if (result.error) {
        setUnavailableScope(retryScope);
        return;
      }
      if (result.data?.state == null) {
        setUnavailableScope(null);
        return;
      }
      const parsed = MailOnboardingStateSchema.safeParse(result.data.state);
      if (!parsed.success) {
        setUnavailableScope(retryScope);
        return;
      }
      const defaults = parsed.data.reminderDefaults;
      if (!defaults) {
        setUnavailableScope(null);
        return;
      }
      adopt(
        normalizedActor,
        normalizedOrgId,
        defaults,
        result.data.savedReminderSettings,
      );
      setUnavailableScope(null);
    } catch {
      if (
        mounted.current &&
        activation.current.scope === retryScope &&
        activation.current.generation === retryGeneration
      ) {
        setUnavailableScope(retryScope);
      }
    }
  }, [
    normalizedActor,
    normalizedOrgId,
    query.refetch,
    scope,
    stopScope,
    verified,
  ]);

  const houseRoot = useMailHouseRoot("onboarding");
  if (!scope) return null;
  if (stopped)
    return (
      <MailHousePart name="MailOnboarding">
        <section
          {...houseRoot}
          role="alert"
          aria-live="polite"
          data-floating-window
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-md border bg-card px-3 py-2 text-sm text-foreground shadow-md"
        >
          <p>{t("mail.onboarding.reminderReadStopped")}</p>
        </section>
      </MailHousePart>
    );
  if (unavailableScope !== scope) return null;
  return (
    <MailHousePart name="MailOnboarding">
      <section
        {...houseRoot}
        role="alert"
        aria-live="polite"
        data-floating-window
        className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-md border bg-card px-3 py-2 text-sm text-foreground shadow-md"
      >
        <p>{t("mail.onboarding.reminderPreferencesUnavailable")}</p>
        <button
          type="button"
          className="mail-onboarding-continue"
          onClick={() => void retry()}
        >
          {t("mail.onboarding.retry")}
        </button>
      </section>
    </MailHousePart>
  );
}
