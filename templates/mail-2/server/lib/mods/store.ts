import { getAppConfig } from "@agent-native/core/app-config";
import { modStorePermissions } from "@agent-native/toolkit/app/house/mod-store-server";
import { createModStore } from "@agent-native/toolkit/app/house/mods-store";

import {
  MOD_APP,
  MOD_BUILD,
  MOD_WRITE,
  checkModManifest,
  checkModSubmission,
  modManifestSchema,
} from "../../../shared/mods.js";
import { isQaMailbox } from "../../../shared/qa-identity.js";
import { getDb } from "../../db/index.js";
import "../app-config.js";
import { reviewMod } from "./review.js";

type ModStoreOptions = Parameters<typeof createModStore>[0];

export const {
  modStoreAvailable,
  modViewer,
  activeModViewer,
  listMods,
  readModLayout,
  createModDraft,
  installMod,
  purgeExpiredModRecords,
  manageModInstall,
  readModRecord,
  setModRecord,
  submitMod,
  retryModReview,
  moderateMod,
} = createModStore({
  app: MOD_APP,
  appName: "Mail",
  build: MOD_BUILD,
  recordPermission: MOD_WRITE,
  // The toolkit resolves its own drizzle-orm peer copy, so the same database type is not identical across the package boundary.
  getDb: getDb as unknown as ModStoreOptions["getDb"],
  permissionsFor: (email) => {
    const config = getAppConfig();
    const publishers = config.mail2.modPublisherEmails;
    const trustedQaEmails = [
      ...publishers,
      ...config.experienceProfiles.referenceEmails,
    ];
    const qa =
      isQaMailbox(email) &&
      (email.endsWith("@builder.io") ||
        trustedQaEmails.some(
          (candidate) => candidate.trim().toLowerCase() === email,
        ));
    return modStorePermissions({
      email,
      qa,
      publishers,
      reviewers: config.mail2.modReviewerEmails,
    });
  },
  checkModManifest,
  checkModSubmission,
  parseManifest: (input) => modManifestSchema.parse(input),
  reviewMod,
});
