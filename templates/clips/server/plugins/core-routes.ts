import { createCoreRoutesPlugin } from "@agent-native/core/server";

import { canReadRecordingState } from "../lib/recording-state-access.js";

export default createCoreRoutesPlugin({
  applicationStateReadFilter: canReadRecordingState,
  googleOAuthManagedConnection: "required",
});
