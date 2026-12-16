import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { mailAutoLabelAccountEmailSchema } from "../../../shared/mail-auto-label-settings";
import { MAIL_LOCAL_FIRST } from "../../../shared/mail-feature-flags";
import { enabledMailSplitIds } from "../../../shared/mail-local-model";
import type {
  MailSplitConfiguration,
  MailSplitSettings,
} from "../../../shared/mail-local-types";
import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "../../lib/mail-action-hooks";
import { localizedSplitName } from "../../lib/split-display-name";
import {
  buildMailOnboardingSplitChoices,
  hasMailOnboardingSplitChoiceChanges,
  matchesMailOnboardingChoiceSettings,
  type MailOnboardingSplitChoiceSettings,
} from "./mail-onboarding-split-choices";
import { buildMailOnboardingSplitSetupRows } from "./mail-onboarding-split-setup";
import { MailOnboardingShell } from "./MailOnboardingShell";

type Completion = { accountEmail: string; settings: MailSplitSettings };
type Phase = "idle" | "saving" | "verifying" | "verify-error" | "stopped";

/** How long a prerequisite read may stay pending before the step offers its retry. */
const ONBOARDING_READ_TIMEOUT_MS = 10_000;

export function MailOnboardingSplits({
  accountEmail,
  onContinue,
  onConfigurationVerified,
}: {
  accountEmail: string | null;
  onContinue: () => Promise<void>;
  onConfigurationVerified?: (
    configuration: MailSplitConfiguration,
  ) => Promise<void>;
}) {
  const t = useT();
  const { session, status } = useSession();
  const userId = session?.authUserId ?? session?.userId;
  const orgId = session?.orgId;
  const parsed = mailAutoLabelAccountEmailSchema.safeParse(accountEmail);
  const account = parsed.success ? parsed.data : "";
  const ready =
    status === "authenticated" &&
    Boolean(userId?.trim()) &&
    Boolean(orgId?.trim());
  const feature = useFeatureFlagState(MAIL_LOCAL_FIRST.key);
  const configurable = feature.status === "ready" && feature.enabled;
  const reviewOnly = !account || (feature.status === "ready" && !configurable);
  const client = useQueryClient();
  const key = useMemo(
    () => [
      "action",
      "get-mail-split-config",
      { accountEmail: account },
      userId,
      orgId,
      account,
    ],
    [account, userId, orgId],
  );
  const query = useActionQuery<MailSplitConfiguration>(
    "get-mail-split-config",
    { accountEmail: account },
    {
      enabled: ready && Boolean(account) && configurable,
      queryKeyScope: [userId, orgId, account],
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
      retryOnMount: false,
    },
  );
  const mutation = useActionMutation<
    Completion,
    { accountEmail: string; expectedRevision: number }
  >("complete-mail-split-onboarding", { method: "PUT", retry: false });
  const updateChoices = useActionMutation<
    MailSplitConfiguration,
    {
      accountEmail: string;
      expectedRevision: number;
      settings: MailOnboardingSplitChoiceSettings;
    }
  >("update-mail-split-config", { method: "PUT", retry: false });
  const [phase, setPhase] = useState<Phase>("idle");
  const [readTimedOut, setReadTimedOut] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [choiceDraft, setChoiceDraft] = useState<{
    revision: number;
    deselected: string[];
    turnOffUnified: boolean;
  } | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);
  const readRetry = useRef(0);
  const retryPending = useRef(false);
  const retryMayReplace = useRef(false);
  const acknowledged = useRef<Completion | null>(null);
  const expectedChoices = useRef<MailOnboardingSplitChoiceSettings | null>(
    null,
  );
  useLayoutEffect(() => {
    generation.current += 1;
    readRetry.current += 1;
    retryPending.current = false;
    retryMayReplace.current = false;
    acknowledged.current = null;
    expectedChoices.current = null;
    setChoiceDraft(null);
    busy.current = false;
    setPhase("idle");
    return () => {
      generation.current += 1;
    };
  }, [account, userId, orgId, configurable, ready]);
  const data =
    query.data?.accountEmail.trim().toLowerCase() === account
      ? query.data
      : undefined;
  const reading = query.isLoading || query.isFetching;
  const readFailed = Boolean(query.error) || Boolean(query.data && !data);
  // A prerequisite read that never settles must not hang the step: after the
  // bounded wait the step falls through to the same retry block a failed read
  // shows, instead of an endless "loading" line with Continue held forever.
  const readHung = reading && readTimedOut;
  useEffect(() => {
    if (!reading) {
      setReadTimedOut(false);
      return;
    }
    setReadTimedOut(false);
    const timer = setTimeout(() => {
      retryMayReplace.current = true;
      setReadTimedOut(true);
      if (phase === "verifying")
        void client.cancelQueries({ queryKey: key, exact: true });
    }, ONBOARDING_READ_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [reading, readAttempt, phase, client, key]);
  const pending = phase === "saving" || phase === "verifying";
  const draft =
    choiceDraft?.revision === data?.settings.revision ? choiceDraft : null;
  const choicesChanged = Boolean(
    data &&
    draft &&
    hasMailOnboardingSplitChoiceChanges(
      data.settings,
      draft.deselected,
      draft.turnOffUnified,
    ),
  );
  const readAgain = async () => {
    if (
      !ready ||
      !account ||
      !configurable ||
      (busy.current &&
        !(readHung && retryPending.current && retryMayReplace.current))
    )
      return;
    busy.current = true;
    retryPending.current = true;
    retryMayReplace.current = false;
    const retry = ++readRetry.current;
    const token = generation.current;
    try {
      if (readHung) {
        setReadTimedOut(false);
        setReadAttempt((attempt) => attempt + 1);
        await client.cancelQueries({ queryKey: key, exact: true });
        if (generation.current !== token || readRetry.current !== retry) return;
      }
      const result = await query.refetch();
      if (
        generation.current === token &&
        readRetry.current === retry &&
        !result.error &&
        result.data?.accountEmail.trim().toLowerCase() === account
      ) {
        acknowledged.current = null;
        expectedChoices.current = null;
        setPhase("idle");
      }
    } catch {
      /* The query owns its visible read error. */
    } finally {
      if (generation.current === token && readRetry.current === retry) {
        retryPending.current = false;
        busy.current = false;
      }
    }
  };
  const verify = async (token: number, completion: Completion) => {
    setPhase("verifying");
    const updates = client.getQueryState(key)?.dataUpdateCount ?? 0;
    const result = await query.refetch();
    if (generation.current !== token) return;
    const fresh = (client.getQueryState(key)?.dataUpdateCount ?? 0) > updates;
    const verified = result.data;
    if (
      !fresh ||
      result.error ||
      !verified ||
      verified.accountEmail.trim().toLowerCase() !== account ||
      !verified.settings.onboardingComplete ||
      verified.settings.revision < completion.settings.revision ||
      (expectedChoices.current !== null &&
        !matchesMailOnboardingChoiceSettings(
          expectedChoices.current,
          verified.settings,
        ))
    ) {
      const superseded =
        fresh &&
        !result.error &&
        verified?.accountEmail.trim().toLowerCase() === account &&
        verified.settings.revision > completion.settings.revision;
      setPhase(superseded ? "stopped" : "verify-error");
      return;
    }
    await onConfigurationVerified?.(verified);
    if (generation.current !== token) return;
    await onContinue();
    if (generation.current === token) setPhase("idle");
  };
  const keep = async () => {
    if (
      busy.current ||
      !ready ||
      !account ||
      !configurable ||
      reading ||
      phase === "stopped" ||
      ((!data || readFailed) && !acknowledged.current)
    )
      return;
    busy.current = true;
    const token = generation.current;
    try {
      let completion = acknowledged.current;
      if (!completion) {
        if (!data) return;
        const requested = choicesChanged
          ? buildMailOnboardingSplitChoices(
              data.settings,
              draft?.deselected ?? [],
              draft?.turnOffUnified ?? false,
            )
          : null;
        if (!requested && data.settings.onboardingComplete)
          completion = { accountEmail: account, settings: data.settings };
        else {
          setPhase("saving");
          try {
            completion = requested
              ? await updateChoices.mutateAsync({
                  accountEmail: account,
                  expectedRevision: data.settings.revision,
                  settings: requested,
                })
              : await mutation.mutateAsync({
                  accountEmail: account,
                  expectedRevision: data.settings.revision,
                });
          } catch {
            if (generation.current === token) setPhase("stopped");
            return;
          }
          if (generation.current !== token) return;
          if (
            completion.accountEmail.trim().toLowerCase() !== account ||
            !completion.settings.onboardingComplete ||
            completion.settings.revision <= data.settings.revision ||
            (requested !== null &&
              !matchesMailOnboardingChoiceSettings(
                requested,
                completion.settings,
              ))
          ) {
            setPhase("stopped");
            return;
          }
        }
        expectedChoices.current = requested;
        acknowledged.current = completion;
      }
      try {
        await verify(token, completion);
      } catch {
        if (generation.current === token) setPhase("verify-error");
      }
    } finally {
      if (generation.current === token) busy.current = false;
    }
  };
  if (!ready) return null;
  const activeIds = data ? enabledMailSplitIds(data.settings) : [];
  const active = data
    ? activeIds.flatMap((id) =>
        data.settings.splits.filter((split) => split.externalId === id),
      )
    : [];
  const custom = active.filter((split) => split.type === "custom");
  return (
    <section aria-busy={pending} className="mail-onboarding-configured-splits">
      <MailOnboardingShell
        continueDisabled={
          pending ||
          Boolean(account && feature.status !== "ready") ||
          Boolean(
            account && configurable && (reading || readFailed || !data),
          ) ||
          phase === "stopped"
        }
        continueDisabledReason={t(
          !account
            ? "mail.onboarding.splitsNoAccount"
            : feature.status === "unavailable"
              ? "mail.onboarding.splitsLoadFailed"
              : feature.status === "loading" || (reading && !readHung)
                ? "mail.onboarding.splitsLoading"
                : readFailed || !data
                  ? "mail.onboarding.splitsLoadFailed"
                  : "mail.onboarding.continueWaiting",
        )}
        onContinue={() => {
          if (reviewOnly) {
            if (!busy.current) {
              busy.current = true;
              const token = generation.current;
              void onContinue()
                .catch(() => {
                  /* Parent presents progress failures. */
                })
                .finally(() => {
                  if (generation.current === token) busy.current = false;
                });
            }
          } else void keep();
        }}
        left={
          <div className="mail-onboarding-step">
            <div className="mail-onboarding-step-title">
              <h1 className="mail-onboarding-step-heading">
                {t("mail.onboarding.splitsTitle")}
              </h1>
              <p className="mail-onboarding-step-subtitle">
                {t("mail.onboarding.splitsReviewSubtitle")}
              </p>
            </div>
            {!account ? (
              <p>{t("mail.onboarding.splitsNoAccount")}</p>
            ) : feature.status === "loading" ? (
              <p role="status">{t("mail.onboarding.splitsLoading")}</p>
            ) : feature.status === "unavailable" ? (
              <div role="alert">
                <p>{t("mail.onboarding.splitsLoadFailed")}</p>
                <button
                  type="button"
                  className="mail-onboarding-continue"
                  onClick={() =>
                    void client.invalidateQueries({
                      queryKey: ["action", "get-feature-flags"],
                    })
                  }
                >
                  {t("mail.onboarding.retry")}
                </button>
              </div>
            ) : !configurable ? (
              <p>{t("mail.onboarding.splitsUnavailable")}</p>
            ) : reading && !readHung ? (
              <p role="status">{t("mail.onboarding.splitsLoading")}</p>
            ) : readFailed || readHung || !data ? (
              <div role="alert">
                <p>{t("mail.onboarding.splitsLoadFailed")}</p>
                <button
                  type="button"
                  className="mail-onboarding-continue"
                  onClick={() => void readAgain()}
                >
                  {t("mail.onboarding.retry")}
                </button>
              </div>
            ) : (
              <>
                <div className="mail-onboarding-split-list">
                  {buildMailOnboardingSplitSetupRows(active).map((row) => (
                    <div
                      className="mail-onboarding-split-row"
                      key={row.externalId}
                    >
                      <div className="mail-onboarding-split-row-info">
                        <span
                          className="mail-onboarding-split-row-name"
                          title={row.name}
                        >
                          {row.name}
                        </span>
                        {row.descriptionKey ? (
                          <span
                            className="mail-onboarding-split-row-description"
                            title={t(row.descriptionKey)}
                          >
                            {t(row.descriptionKey)}
                          </span>
                        ) : null}
                      </div>
                      {row.tagKey ? (
                        <div className="mail-onboarding-split-row-actions">
                          <span
                            className="mail-onboarding-split-row-tag"
                            title={t(row.tagKey)}
                          >
                            {t(row.tagKey)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  <p className="mail-onboarding-split-list-footer">
                    {t("mail.onboarding.splitsFooter")}
                  </p>
                </div>
                {custom.length === 0 ? (
                  <p className="mail-onboarding-step-intro">
                    {t("mail.onboarding.splitsNoCustom")}
                  </p>
                ) : null}
                {custom.some((split) => split.query.trim()) ||
                data.settings.unifiedInbox ? (
                  <button
                    type="button"
                    className="mail-onboarding-continue"
                    aria-expanded={Boolean(draft)}
                    aria-controls={
                      draft ? "mail-onboarding-split-choices" : undefined
                    }
                    disabled={phase !== "idle" || Boolean(acknowledged.current)}
                    onClick={() => {
                      if (busy.current || phase !== "idle") return;
                      setChoiceDraft((current) =>
                        current?.revision === data.settings.revision
                          ? null
                          : {
                              revision: data.settings.revision,
                              deselected: [],
                              turnOffUnified: false,
                            },
                      );
                    }}
                  >
                    {t(
                      draft
                        ? "mail.onboarding.splitsCancelChoices"
                        : "mail.onboarding.splitsEditChoices",
                    )}
                  </button>
                ) : null}
                {draft ? (
                  <fieldset
                    id="mail-onboarding-split-choices"
                    className="mail-onboarding-split-choices"
                    disabled={phase !== "idle" || Boolean(acknowledged.current)}
                  >
                    <legend>{t("mail.onboarding.splitsChoiceLegend")}</legend>
                    {custom
                      .filter((split) => split.query.trim())
                      .map((split) => (
                        <label
                          className="mail-onboarding-split-row"
                          key={split.externalId}
                        >
                          <input
                            type="checkbox"
                            disabled={
                              phase !== "idle" || Boolean(acknowledged.current)
                            }
                            aria-label={localizedSplitName(split, t)}
                            checked={
                              !draft.deselected.includes(split.externalId)
                            }
                            onChange={(event) => {
                              if (busy.current) return;
                              const keepEnabled = event.currentTarget.checked;
                              setChoiceDraft((current) =>
                                current?.revision === data.settings.revision
                                  ? {
                                      ...current,
                                      deselected: keepEnabled
                                        ? current.deselected.filter(
                                            (id) => id !== split.externalId,
                                          )
                                        : [
                                            ...new Set([
                                              ...current.deselected,
                                              split.externalId,
                                            ]),
                                          ],
                                    }
                                  : current,
                              );
                            }}
                          />
                          <span>{localizedSplitName(split, t)}</span>
                        </label>
                      ))}
                    {data.settings.unifiedInbox ? (
                      <label className="mail-onboarding-split-row">
                        <input
                          type="checkbox"
                          disabled={
                            phase !== "idle" || Boolean(acknowledged.current)
                          }
                          aria-label={t("mail.onboarding.splitsTurnOffUnified")}
                          checked={draft.turnOffUnified}
                          onChange={(event) => {
                            if (busy.current) return;
                            const turnOffUnified = event.currentTarget.checked;
                            setChoiceDraft((current) =>
                              current?.revision === data.settings.revision
                                ? { ...current, turnOffUnified }
                                : current,
                            );
                          }}
                        />
                        <span>{t("mail.onboarding.splitsTurnOffUnified")}</span>
                      </label>
                    ) : null}
                  </fieldset>
                ) : null}
                <p className="mail-onboarding-step-intro">
                  {t(
                    choicesChanged
                      ? "mail.onboarding.splitsChoiceExplanation"
                      : "mail.onboarding.splitsKeepExplanation",
                  )}
                </p>
              </>
            )}
            {pending ? (
              <p role="status">
                {t(
                  phase === "saving"
                    ? "mail.onboarding.splitsSaving"
                    : "mail.onboarding.splitsVerifying",
                )}
              </p>
            ) : null}
            {phase === "stopped" ? (
              <div role="alert">
                <p>{t("mail.onboarding.splitsSaveStopped")}</p>
                <button
                  type="button"
                  className="mail-onboarding-continue"
                  disabled={reading}
                  onClick={() => void readAgain()}
                >
                  {t("mail.onboarding.splitsReload")}
                </button>
              </div>
            ) : null}
            {phase === "verify-error" ? (
              <div role="alert">
                <p>{t("mail.onboarding.splitsVerifyFailed")}</p>
                <button
                  type="button"
                  className="mail-onboarding-continue"
                  disabled={reading}
                  onClick={() => void keep()}
                >
                  {t("mail.onboarding.splitsVerify")}
                </button>
              </div>
            ) : null}
          </div>
        }
        right={
          <div className="mail-onboarding-labels-explanation">
            <h2>
              {t(
                reviewOnly
                  ? "mail.onboarding.splitsSkipTitle"
                  : choicesChanged
                    ? "mail.onboarding.splitsChoiceTitle"
                    : "mail.onboarding.splitsKeepTitle",
              )}
            </h2>
            <p>
              {t(
                reviewOnly
                  ? "mail.onboarding.splitsSkipExplanation"
                  : choicesChanged
                    ? "mail.onboarding.splitsChoiceExplanation"
                    : "mail.onboarding.splitsKeepExplanation",
              )}
            </p>
          </div>
        }
      />
    </section>
  );
}
