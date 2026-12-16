import { z } from "zod";

import { mailAutoLabelAccountEmailSchema } from "./mail-auto-label-settings.js";

export const mailAutoAdvanceInputSchema = z
  .object({ accountEmail: mailAutoLabelAccountEmailSchema })
  .strict();
export const mailAutoAdvanceValueSchema = z.enum(["down", "up", "off"]);
export const mailAutoAdvanceUpdateSchema = mailAutoAdvanceInputSchema.extend({
  autoAdvance: mailAutoAdvanceValueSchema,
});
export const mailAutoAdvanceSettingsKey = (accountEmail: string) =>
  `mail-auto-advance:${accountEmail.toLowerCase()}`;
