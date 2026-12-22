import { z } from "zod";

export const modStatusSchema = z.enum([
  "draft",
  "reviewing",
  "approved",
  "rejected",
  "revoked",
]);

export const modReviewVerdictSchema = z.enum([
  "pending",
  "pass",
  "reject",
  "unavailable",
]);
export type ModReviewVerdict = z.infer<typeof modReviewVerdictSchema>;

export const modIdSchema = z.uuid();
export const modTitleSchema = z.string().trim().min(1).max(60);
export const modDescriptionSchema = z.string().trim().max(200);
export const modIntentSchema = z.string().trim().min(1).max(500);
export const modStoreAccessSchema = z.object({ available: z.boolean() });
export type ModStoreAccess = z.infer<typeof modStoreAccessSchema>;

export type ModStoreTab = "store" | "mine" | "review";

export const modSummaryBaseSchema = z.object({
  id: modIdSchema,
  versionId: modIdSchema,
  title: modTitleSchema,
  description: modDescriptionSchema,
  status: modStatusSchema,
  reasons: z.array(z.string().max(300)).max(8),
  awaitingModerator: z.boolean(),
  owned: z.boolean(),
  humanRejected: z.boolean(),
  reviewIntent: modIntentSchema.optional(),
  reviewVerdict: modReviewVerdictSchema.optional(),
});

export type ModStoreSummary<Manifest> = z.infer<typeof modSummaryBaseSchema> & {
  manifest: Manifest;
};

const modCatalogBaseSchema = z.object({
  nextMineCursor: modIdSchema.nullable(),
  nextStoreCursor: modIdSchema.nullable(),
  canPublish: z.boolean(),
  canReview: z.boolean(),
});

export type ModStoreListing<Manifest> = ModStoreSummary<Manifest> & {
  installCount: number;
};

export type ModStoreInstall<Manifest> = ModStoreSummary<Manifest> & {
  installed: boolean;
  position: number;
};

export type ModStoreLayout<Manifest> = {
  installs: ModStoreInstall<Manifest>[];
};

export type ModStoreCatalog<Manifest> = z.infer<typeof modCatalogBaseSchema> & {
  mine: ModStoreSummary<Manifest>[];
  store: ModStoreListing<Manifest>[];
  draft: ModStoreSummary<Manifest> | null;
  review: ModStoreSummary<Manifest>[];
};

export function defineModStoreSchemas<Manifest extends z.ZodType>(
  manifest: Manifest,
) {
  const summary = modSummaryBaseSchema.extend({ manifest });
  const listing = summary.extend({
    installCount: z.number().int().nonnegative(),
  });
  const install = summary.extend({
    installed: z.boolean(),
    position: z.number().int(),
  });

  return {
    summary,
    listing,
    install,
    layout: z.object({ installs: z.array(install) }),
    catalog: modCatalogBaseSchema.extend({
      mine: z.array(summary),
      store: z.array(listing),
      draft: summary.nullable(),
      review: z.array(summary),
    }),
  };
}
