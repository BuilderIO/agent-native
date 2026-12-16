import {
  isLabStateEnabled,
  useLabStates,
} from "@agent-native/core/client/labs";
import { useEffect } from "react";

import {
  mailLabStatesFromUser,
  MAIL_LAB_DEFINITIONS,
  MAIL_LAB_IDS,
  setMailLabStates,
} from "../../shared/mail-labs";

/** Mounted once at the root: copies the user's lab states into the store. */
export function MailLabsSync() {
  const states = useLabStates();
  useEffect(() => {
    setMailLabStates(
      mailLabStatesFromUser(
        Object.fromEntries(
          MAIL_LAB_IDS.map((id) => {
            const key = MAIL_LAB_DEFINITIONS[id].key;
            return [
              key,
              states[key] === undefined
                ? undefined
                : isLabStateEnabled(states, key),
            ];
          }),
        ),
      ),
    );
  }, [states]);
  return null;
}
