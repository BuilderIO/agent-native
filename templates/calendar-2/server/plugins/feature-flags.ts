import { createFeatureFlagsPlugin } from "@agent-native/core/server";

import { CALENDAR_2_FEATURE_FLAGS } from "../../shared/feature-flags.js";

export default createFeatureFlagsPlugin({ flags: CALENDAR_2_FEATURE_FLAGS });
