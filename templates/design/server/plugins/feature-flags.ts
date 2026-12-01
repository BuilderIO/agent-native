import { createFeatureFlagsPlugin } from "@agent-native/core/server";

import {
  DESIGN_APP_PROJECTS,
  FULL_APP_BUILDING,
} from "../../shared/full-app.js";

export default createFeatureFlagsPlugin({
  flags: [FULL_APP_BUILDING, DESIGN_APP_PROJECTS],
});
