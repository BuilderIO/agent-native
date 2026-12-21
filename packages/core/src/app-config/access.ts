import { z } from "zod";

export const accessConfig = z.object({
  allowedEmailDomains: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/),
    )
    .default([])
    .meta({
      env: "AUTH_ALLOWED_EMAIL_DOMAINS",
      doc: "Restrict account admission and sessions to verified addresses in these exact email domains. Empty allows any domain.",
    }),
  signup: z.enum(["open", "invited", "app"]).default("open").meta({
    env: "AUTH_SIGNUP",
    doc: "Whether new accounts can sign up openly, need an organization invitation, an allowed email domain, or bootstrap-admin status (invited), or need a signup policy the app registers to admit them (app).",
  }),
  orgCreation: z.enum(["open", "closed", "restricted"]).default("open").meta({
    env: "ORG_CREATION",
    doc: "Whether authenticated users can create organizations. Closed deployments allow only configured bootstrap admins to create the canonical org. Restricted deployments let the verified accounts allowed by the organization creation policy the app registers create any number of organizations, or verified bootstrap admins when no policy is registered.",
  }),
  autoCreateDefaultOrg: z.boolean().default(true).meta({
    env: "AUTO_CREATE_DEFAULT_ORG",
    doc: "Whether a user without memberships gets a personal default org. Ignored unless organization creation is open.",
  }),
  memberInvitations: z
    .enum(["admins", "members", "org-setting"])
    .default("admins")
    .meta({
      doc: "Who may invite organization members. admins (default): only owners and admins. members: any member. org-setting: any member until an admin turns on only-admins-can-invite for the organization. Admin invitations always stay owner-only. Set from server code only; a request can never select it.",
    }),
  bootstrapAdmins: z.array(z.string().email()).default([]).meta({
    env: "AUTH_BOOTSTRAP_ADMINS",
    doc: "Comma-separated verified email addresses allowed to bootstrap the workspace organization.",
  }),
  sso: z
    .object({
      enabled: z.boolean().default(false).meta({
        env: "AUTH_SSO",
        doc: "Enable opt-in organization SSO provider management.",
      }),
    })
    .prefault({}),
  scim: z
    .object({
      enabled: z.boolean().default(false).meta({
        env: "AUTH_SCIM",
        doc: "Enable opt-in organization SCIM provisioning.",
      }),
      credentialHashSecret: z.string().min(32).optional().meta({
        env: "AUTH_SCIM_CREDENTIAL_HASH_SECRET",
        doc: "Independent secret used to hash framework-managed SCIM bearer credentials.",
      }),
    })
    .prefault({}),
});
