import { fileURLToPath } from "node:url";

import {
  getBuilderUploadCredentialStatus,
  registerFileUploadProvider,
} from "@agent-native/core/file-upload";
import {
  defineNitroPlugin,
  getConfiguredAppBasePath,
} from "@agent-native/core/server";

import {
  createCalendarProfilePhotoStorageProvider,
  shouldUseCalendarProfilePhotoFallback,
} from "../calendar-profile-photo-storage.js";

export default defineNitroPlugin(() => {
  if (!import.meta.env?.DEV) return;

  let provider = createCalendarProfilePhotoStorageProvider({
    storageDir: fileURLToPath(
      new URL("../../data/uploads/calendar-profile-photos/", import.meta.url),
    ),
    appBasePath: getConfiguredAppBasePath(),
    shouldUseFallback: async () =>
      shouldUseCalendarProfilePhotoFallback(
        provider,
        getBuilderUploadCredentialStatus,
      ),
  });
  registerFileUploadProvider(provider);
});
