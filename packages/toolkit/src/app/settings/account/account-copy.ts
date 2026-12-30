import type {
  PasswordValidationError,
  TwoFactorError,
  TwoFactorErrorFallback,
} from "./account-hooks.js";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const TWO_FACTOR_FALLBACK_KEYS: Record<TwoFactorErrorFallback, string> = {
  load: "settings.twoFactorLoadError",
  setup: "settings.twoFactorSetupError",
  code: "settings.twoFactorCodeError",
  disable: "settings.twoFactorDisableError",
};

export function twoFactorErrorText(t: Translate, error: TwoFactorError) {
  return error.message ?? t(TWO_FACTOR_FALLBACK_KEYS[error.fallback]);
}

export function passwordErrorText(
  t: Translate,
  form: {
    validationError: PasswordValidationError | null;
    saveFailed: boolean;
  },
): string | undefined {
  if (form.validationError === "length") return t("settings.passwordMinLength");
  if (form.validationError === "mismatch")
    return t("settings.passwordMismatch");
  return form.saveFailed ? t("settings.passwordSaveError") : undefined;
}
