import { createFeatureFlagsPlugin } from "@agent-native/core/server";

import { MAIL_BOT_WHISPER } from "../../shared/feature-flags.js";

export default createFeatureFlagsPlugin({ flags: [MAIL_BOT_WHISPER] });
