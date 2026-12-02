import { z } from "zod";

export const onboardingConfig = z.object({
  builderSignupExperimentId: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .default("design_builder_signup_v1"),
  builderSignupExperiment: z.boolean().default(false),
  builderSignupHostedHosts: z
    .array(
      z
        .string()
        .regex(
          /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/,
        ),
    )
    .default([])
    .meta({
      doc: "Exact hostnames where automatic Builder setup at signup is on, such as an app's hosted production and beta hosts.",
    }),
  builderSignupAutomaticPercent: z.number().int().min(0).max(100).default(50),
  builderSignupExperimentOverride: z.boolean().optional().meta({
    env: "BUILDER_SIGNUP_EXPERIMENT",
    doc: "Enable the pre-signup automatic Builder account experiment for this app.",
  }),
  builderHeadlessAuthSecret: z.string().min(32).optional().meta({
    env: "BUILDER_HEADLESS_AUTH_SECRET",
    doc: "Secret that signs headless Builder authorization requests for Design signups. At least 32 characters; the flagged path is off without it.",
  }),
  anStudioBuilderAccount: z.string().email().optional().meta({
    env: "AN_STUDIO_BUILDER_ACCOUNT",
    doc: "Email of the AN account whose Builder OAuth grant is the AN Studio service account. AN Studio Fusion calls are off without it.",
  }),
  firstRunCreditsExperiment: z.enum(["v1", "v2"]).default("v1"),
  firstRunCreditsExperimentOverride: z.literal("v1").optional().meta({
    env: "FIRST_RUN_CREDITS_EXPERIMENT",
    doc: "Roll back the first-run credits experiment to v1 for this deployment.",
  }),
  sharedCompletion: z
    .object({
      enabled: z.boolean().default(false).meta({
        env: "ONBOARDING_SHARED_COMPLETION",
        doc: "Share first-run onboarding completion across sibling apps on the configured parent cookie domain.",
      }),
    })
    .prefault({}),
});
