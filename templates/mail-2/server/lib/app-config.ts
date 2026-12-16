import { defineAppConfigSection } from "@agent-native/core/app-config";
import { z } from "zod";

/**
 * Deployment-level config for Mail 2, never a user setting. Readers import this
 * module, so the section is registered before its first read no matter which
 * plugin loads first. Gmail has no pause switch: each mailbox syncs once and
 * writes go through the outbox.
 */
export const mail2Config = defineAppConfigSection(
  "mail2",
  z.object({
    modPublisherEmails: z.array(z.string().email()).default([]).meta({
      env: "MAIL2_MOD_PUBLISHER_EMAILS",
      doc: "Mail users invited to submit versions to the public mod store.",
    }),
    modReviewerEmails: z.array(z.string().email()).default([]).meta({
      env: "MAIL2_MOD_REVIEWER_EMAILS",
      doc: "Mail moderators who can approve a reviewed version or revoke a store listing.",
    }),
    gmailForegroundActions: z.array(z.string().min(1)).default([]).meta({
      doc: "Actions allowed to establish a provider foreground scope after browser-session verification. Unlisted actions remain background.",
    }),
  }),
);

declare module "@agent-native/core/server" {
  interface AppConfigSections {
    mail2: typeof mail2Config.schema;
  }
}
