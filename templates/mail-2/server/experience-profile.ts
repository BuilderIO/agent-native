import { z } from "zod";

import { referenceExperienceAvailable } from "../app/lib/skin-access.js";
import { experienceDeviations } from "../shared/experience-deviations.js";

const profileSchema = z.enum(["reference", "agent-native"]);

export const mailExperiencePreferenceSchema = z.object({
  profile: profileSchema,
});
export const mailExperienceStateSchema = z.object({
  profile: profileSchema,
  savedProfile: profileSchema.nullable(),
  referenceAvailable: z.boolean(),
  mods: z.boolean(),
  values: z.record(z.string(), z.boolean()),
});

export const experienceProfileOptions = {
  appId: "mail-2",
  deviations: experienceDeviations,
  canUseReference: referenceExperienceAvailable,
};
