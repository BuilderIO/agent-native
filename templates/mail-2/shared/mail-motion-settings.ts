import { z } from "zod";

import { mailAutoLabelAccountEmailSchema } from "./mail-auto-label-settings.js";

export const mailMotionInputSchema = z
  .object({ accountEmail: mailAutoLabelAccountEmailSchema })
  .strict();
export const mailMotionUpdateSchema = mailMotionInputSchema.extend({
  reduceMotion: z.boolean(),
});
export const mailMotionSettingsKey = (accountEmail: string) =>
  `mail-motion:${accountEmail.toLowerCase()}`;
