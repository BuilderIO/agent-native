import { useT } from "@agent-native/core/client/i18n";

import { MailOnboardingShell } from "./MailOnboardingShell";

export type MailOnboardingReminderDays = 1 | 2 | 5;

const CHOICES: readonly {
  days: MailOnboardingReminderDays;
  labelKey:
    | "mail.onboarding.reminderOneDay"
    | "mail.onboarding.reminderTwoDays"
    | "mail.onboarding.reminderFiveDays";
}[] = [
  { days: 1, labelKey: "mail.onboarding.reminderOneDay" },
  { days: 2, labelKey: "mail.onboarding.reminderTwoDays" },
  { days: 5, labelKey: "mail.onboarding.reminderFiveDays" },
];

export function MailOnboardingReminders({
  days,
  onChange,
  onContinue,
  disabled = false,
  disabledReason,
}: {
  days: MailOnboardingReminderDays;
  onChange: (days: MailOnboardingReminderDays) => void;
  onContinue: () => void;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const t = useT();

  return (
    <MailOnboardingShell
      continueDisabled={disabled}
      {...(disabledReason ? { continueDisabledReason: disabledReason } : {})}
      onContinue={onContinue}
      left={
        <section className="mail-onboarding-step">
          <div className="mail-onboarding-step-title">
            <h1 className="mail-onboarding-step-heading">
              {t("mail.onboarding.reminderTitle")}
            </h1>
            <p className="mail-onboarding-step-subtitle">
              {t("mail.onboarding.reminderSubtitle")}
            </p>
          </div>
          <fieldset
            className="mail-onboarding-split-choices mail-onboarding-step-cards"
            disabled={disabled}
          >
            <legend>{t("mail.onboarding.reminderTitle")}</legend>
            {CHOICES.map((choice) => (
              <label
                className="mail-onboarding-split-row mail-onboarding-split-row--toggleable"
                key={choice.days}
              >
                <input
                  type="radio"
                  name="mail-onboarding-reminder-days"
                  value={choice.days}
                  checked={days === choice.days}
                  disabled={disabled}
                  onChange={() => onChange(choice.days)}
                />
                <span>{t(choice.labelKey)}</span>
                {choice.days === 2 ? (
                  <span className="mail-onboarding-split-row-tag">
                    {t("mail.onboarding.reminderRecommended")}
                  </span>
                ) : null}
              </label>
            ))}
          </fieldset>
          <p className="mail-onboarding-step-intro">
            {t("mail.onboarding.reminderWeekdays")}
          </p>
        </section>
      }
      right={
        <div className="mail-onboarding-mock">
          <div className="mail-onboarding-mock-card">
            <p className="mail-onboarding-mock-label">
              {t("mail.onboarding.reminderWeekdays")}
            </p>
            <div
              aria-hidden="true"
              style={{
                alignItems: "center",
                display: "flex",
                gap: 16,
                justifyContent: "center",
                minHeight: 160,
              }}
            >
              <span
                style={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 16,
                  color: "hsl(var(--foreground))",
                  fontSize: 48,
                  fontWeight: 600,
                  lineHeight: "64px",
                  minWidth: 80,
                  padding: "12px 18px",
                  textAlign: "center",
                }}
              >
                {days}
              </span>
              <span
                style={{
                  color: "hsl(var(--muted-foreground))",
                  fontSize: 14,
                  lineHeight: "22px",
                  maxWidth: 150,
                }}
              >
                {t("mail.onboarding.reminderWeekdays")}
              </span>
            </div>
          </div>
        </div>
      }
    />
  );
}
