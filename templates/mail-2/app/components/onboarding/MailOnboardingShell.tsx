import { useT } from "@agent-native/core/client/i18n";
import { createContext, useContext, useId, type ReactNode } from "react";

export const MailOnboardingSkipContext = createContext<{
  skip: () => void;
  disabled: boolean;
} | null>(null);

export function MailOnboardingShell({
  left,
  right,
  onContinue,
  continueDisabled,
  continueDisabledReason,
  keepRightWhenNarrow,
}: {
  left: ReactNode;
  right: ReactNode;
  onContinue: () => void;
  continueDisabled?: boolean;
  continueDisabledReason?: string;
  keepRightWhenNarrow?: boolean;
}) {
  const t = useT();
  const skipAction = useContext(MailOnboardingSkipContext);
  const reasonId = useId();
  const reason = continueDisabled ? continueDisabledReason : undefined;
  return (
    <div
      className={`mail-onboarding-shell${
        keepRightWhenNarrow ? " mail-onboarding-shell--stacked" : ""
      }`}
    >
      <div className="mail-onboarding-shell-pane mail-onboarding-shell-pane--left">
        <div className="mail-onboarding-shell-content">{left}</div>
        <div className="mail-onboarding-shell-footer">
          {reason && (
            <p
              id={reasonId}
              className="mail-onboarding-step-intro"
              role="status"
            >
              {reason}
            </p>
          )}
          {skipAction ? (
            <button
              type="button"
              className="mail-onboarding-skip"
              disabled={skipAction.disabled}
              onClick={skipAction.skip}
            >
              {t("mail.onboarding.skip")}
            </button>
          ) : null}
          <button
            type="button"
            className="mail-onboarding-continue"
            disabled={continueDisabled}
            title={reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={onContinue}
          >
            {t("mail.onboarding.continue")}
          </button>
        </div>
      </div>
      <div className="mail-onboarding-shell-pane mail-onboarding-shell-pane--right">
        {right}
      </div>
    </div>
  );
}
