import { useSyncExternalStore } from "react";

import {
  MAIL_LAB_IDS,
  getMailLabSnapshot,
  subscribeMailLabs,
  type MailLabId,
} from "../../shared/mail-labs";

/** Whether a mail lab is on; re-renders the caller when it changes. */
export function useMailLab(id: MailLabId): boolean {
  return useSyncExternalStore(
    subscribeMailLabs,
    () => getMailLabSnapshot(id),
    () => getMailLabSnapshot(id),
  );
}

/** Changes whenever any lab flips; a memo dependency for sync registry reads. */
export function useMailLabsKey(): string {
  return useSyncExternalStore(
    subscribeMailLabs,
    () => MAIL_LAB_IDS.filter((id) => getMailLabSnapshot(id)).join(","),
    () => MAIL_LAB_IDS.filter((id) => getMailLabSnapshot(id)).join(","),
  );
}
