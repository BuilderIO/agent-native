import { useSyncExternalStore } from "react";

import {
  ALREADY_LINKED_ERROR_CODE,
  CONSENT_DECLINED_ERROR_CODE,
  CONNECT_FAILED_ERROR_CODE,
} from "../../../shared/account-link-error";

type AccountLinkError =
  | { kind: "already-linked"; account: string | null }
  | { kind: "consent-declined" }
  | { kind: "failed" };

let linkError: AccountLinkError | null = null;
const listeners = new Set<() => void>();

function publish(next: AccountLinkError | null) {
  linkError = next;
  for (const listener of listeners) listener();
}

export function reportAccountLinkError(
  code: string | null,
  account: string | null = null,
) {
  if (code === ALREADY_LINKED_ERROR_CODE)
    publish({ kind: "already-linked", account });
  else if (code === CONSENT_DECLINED_ERROR_CODE)
    publish({ kind: "consent-declined" });
  else if (code === CONNECT_FAILED_ERROR_CODE) publish({ kind: "failed" });
}

export function clearAccountLinkError() {
  publish(null);
}

export function useAccountLinkError(): AccountLinkError | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => linkError,
    () => null,
  );
}
