import { defineAppConfig } from "@agent-native/core/server";

import "../app-config.js";
import manifest from "../../app.manifest.js";

export default defineAppConfig({
  app: { homePath: "/" },
  manifest,
});
