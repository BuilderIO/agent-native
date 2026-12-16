import { createFeatureFlagsPlugin } from "@agent-native/core/server";

import { MAIL_NATIVE_WORKSPACE } from "../../shared/experience-deviations.js";
import {
  MAIL_COMPOSE_DOCK,
  MAIL_IMPORTANCE_INBOX,
  MAIL_LOCAL_FIRST,
  MAIL_REFERENCE_EMBEDDED_RAIL,
  MAIL_REFERENCE_PHONE_HOME_BAR,
  MAIL_SPLIT_READING_PANE,
  MAIL_UNANSWERED_QUESTIONS,
} from "../../shared/mail-feature-flags.js";

export default createFeatureFlagsPlugin({
  flags: [
    MAIL_COMPOSE_DOCK,
    MAIL_LOCAL_FIRST,
    MAIL_IMPORTANCE_INBOX,
    MAIL_NATIVE_WORKSPACE,
    MAIL_REFERENCE_EMBEDDED_RAIL,
    MAIL_REFERENCE_PHONE_HOME_BAR,
    MAIL_SPLIT_READING_PANE,
    MAIL_UNANSWERED_QUESTIONS,
  ],
});
