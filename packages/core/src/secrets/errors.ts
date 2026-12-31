import type { SecretScope } from "./register.js";

export const APP_SECRET_UNREADABLE_ERROR_CODE = "app_secret_unreadable";
export const APP_SECRET_KEY_MISMATCH_ERROR_CODE = "app_secret_key_mismatch";

export class AppSecretDecryptionError extends Error {
  readonly errorCode = APP_SECRET_UNREADABLE_ERROR_CODE;
  readonly expected = true;
  readonly credential?: string;
  readonly details?: { credential: string };
  readonly #ref?: { scope: SecretScope; scopeId: string };

  constructor(ref?: { key?: string; scope?: SecretScope; scopeId?: string }) {
    super(
      ref?.key
        ? `${ref.key} is saved, but this deployment can't decrypt it. An app maintainer needs to save it again.`
        : "A saved connection could not be decrypted.",
    );
    this.name = "AppSecretDecryptionError";
    if (ref?.key) {
      this.credential = ref.key;
      this.details = { credential: ref.key };
    }
    if (ref?.scope && ref.scopeId !== undefined) {
      this.#ref = { scope: ref.scope, scopeId: ref.scopeId };
    }
  }

  get scope(): SecretScope | undefined {
    return this.#ref?.scope;
  }

  get scopeId(): string | undefined {
    return this.#ref?.scopeId;
  }
}
