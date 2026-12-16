import { z } from "zod";

const VIEW_LIFETIME_MS = 24 * 60 * 60 * 1_000;
const VIEW_LIMIT = 25;

export const customViewIdSchema = z.uuid();

export const customViewSectionInputSchema = z.object({
  label: z.string().trim().min(1).max(100).describe("Section heading"),
  description: z.string().trim().min(1).max(500).optional(),
  itemIds: z
    .array(z.string().trim().min(1).max(256))
    .max(100)
    .describe("Exact item IDs in display order"),
  rule: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .optional()
    .describe("Reusable plain-language rule for future items in this section"),
});

const sectionSchema = customViewSectionInputSchema.extend({
  id: customViewIdSchema,
});

function withinItemLimit(sections: ReadonlyArray<{ itemIds: string[] }>) {
  return new Set(sections.flatMap((section) => section.itemIds)).size <= 100;
}

const titleSchema = z.string().trim().min(1).max(100);
const itemLimitMessage = "A Custom View can contain at most 100 unique items.";

export const customViewModeSchema = z.enum(["bundle", "highlight"]);

export const customViewStatusSchema = z.enum([
  "ok",
  "dismissed",
  "expired",
  "not_found",
]);

export const customViewInputSchema = z
  .object({
    title: titleSchema.describe("Title shown above the curated list"),
    mode: customViewModeSchema.optional(),
    sections: z.array(customViewSectionInputSchema).min(1).max(8),
  })
  .refine(({ sections }) => withinItemLimit(sections), {
    path: ["sections"],
    message: itemLimitMessage,
  });

export const customViewSchema = z
  .object({
    id: customViewIdSchema,
    app: z.string().min(1).max(100),
    title: titleSchema,
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    dismissedAt: z.iso.datetime().nullable(),
    mode: customViewModeSchema,
    sections: z.array(sectionSchema).min(1).max(8),
  })
  .refine(({ sections }) => withinItemLimit(sections), {
    path: ["sections"],
    message: itemLimitMessage,
  });

export type CustomView = z.infer<typeof customViewSchema>;
export type CustomViewInput = z.infer<typeof customViewInputSchema>;
export type CustomViewSection = z.infer<typeof sectionSchema>;

export function createCustomView(
  app: string,
  input: CustomViewInput,
  mode: CustomView["mode"] = input.mode ?? "bundle",
  now = Date.now(),
): CustomView {
  return customViewSchema.parse({
    ...input,
    app,
    mode,
    id: crypto.randomUUID(),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + VIEW_LIFETIME_MS).toISOString(),
    dismissedAt: null,
    sections: input.sections.map((section) => ({
      ...section,
      id: crypto.randomUUID(),
      itemIds: [...new Set(section.itemIds)],
    })),
  });
}

export function customViewItemIds(view: CustomView): string[] {
  return [...new Set(view.sections.flatMap((section) => section.itemIds))];
}

type StateEntry = Record<string, unknown>;

interface CustomViewState {
  read(key: string): Promise<StateEntry | null>;
  compareAndSet(
    key: string,
    expected: StateEntry | null,
    next: StateEntry,
  ): Promise<boolean>;
}

type ReadResult<View> =
  | { status: "ok"; view: View }
  | { status: "dismissed"; view: View }
  | { status: "expired"; view: View }
  | { status: "not_found" };

export function createCustomViewStore<View extends CustomView>(
  app: string,
  state: CustomViewState,
  schema: z.ZodType<View>,
) {
  const key = `custom-views:${app}`;
  const entrySchema = z.object({ views: z.array(schema).max(VIEW_LIMIT) });
  const load = async () => {
    const entry = await state.read(key);
    return {
      entry,
      views: entry === null ? [] : entrySchema.parse(entry).views,
    };
  };

  const expired = (view: View, now: number) =>
    Date.parse(view.expiresAt) <= now;
  const find = (views: View[], id: string, now: number): ReadResult<View> => {
    const view = views.find((candidate) => candidate.id === id);
    if (!view) return { status: "not_found" };
    if (expired(view, now)) return { status: "expired", view };
    if (view.dismissedAt) return { status: "dismissed", view };
    return { status: "ok", view };
  };

  async function update<Result>(
    apply: (views: View[]) => { views: View[]; result: Result },
  ): Promise<Result> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await load();
      const next = apply(current.views);
      if (
        next.views === current.views ||
        (await state.compareAndSet(key, current.entry, { views: next.views }))
      ) {
        return next.result;
      }
    }
    throw new Error("Custom Views kept changing. Try again.");
  }

  function setDismissed(id: string, dismissed: boolean, now: number) {
    return update((views) => {
      const current = find(views, id, now);
      if (
        current.status !== (dismissed ? "ok" : "dismissed") ||
        !("view" in current)
      ) {
        return { views, result: current };
      }
      const view = {
        ...current.view,
        dismissedAt: dismissed ? new Date(now).toISOString() : null,
      };
      const next = views.map((candidate) =>
        candidate.id === id ? view : candidate,
      );
      return { views: next, result: find(next, id, now) };
    });
  }

  return {
    async create(view: View, now = Date.now()) {
      const parsed = schema.parse(view);
      if (parsed.app !== app || expired(parsed, now))
        throw new Error(
          "Custom View does not belong to this app or has expired.",
        );
      return update((views) => {
        const existing = views.find((candidate) => candidate.id === parsed.id);
        if (existing) return { views, result: existing };
        return {
          views: [parsed, ...views.filter((item) => !expired(item, now))].slice(
            0,
            VIEW_LIMIT,
          ),
          result: parsed,
        };
      });
    },
    async read(id: string, now = Date.now()) {
      return find((await load()).views, id, now);
    },
    updateActive(
      id: string,
      transform: (view: View) => View,
      now = Date.now(),
    ) {
      return update((views) => {
        const current = find(views, id, now);
        if (current.status !== "ok") return { views, result: current };
        const updated = transform(current.view);
        if (updated === current.view) return { views, result: current };
        const view = schema.parse({ ...updated, id, app });
        const next = views.map((candidate) =>
          candidate.id === id ? view : candidate,
        );
        return { views: next, result: find(next, id, now) };
      });
    },
    dismiss: (id: string, now = Date.now()) => setDismissed(id, true, now),
    undo: (id: string, now = Date.now()) => setDismissed(id, false, now),
    prune(now = Date.now()) {
      return update((views) => {
        const kept = views.filter((view) => !expired(view, now));
        const removed = views.length - kept.length;
        return { views: removed ? kept : views, result: removed };
      });
    },
  };
}

export const manageCustomViewInputSchema = z.object({
  viewId: customViewIdSchema,
  operation: z.enum(["dismiss", "undo"]),
});

export const manageCustomViewResultSchema = z.object({
  status: customViewStatusSchema,
});

export const customViewReceiptSchema = z.object({
  label: z.string(),
  undo: z
    .object({
      action: z.string(),
      args: z.record(z.string(), z.unknown()).optional(),
      label: z.string().optional(),
    })
    .optional(),
});

export function actionReceipt(
  label: string,
  undo?: NonNullable<z.infer<typeof customViewReceiptSchema>["undo"]>,
) {
  return { label, ...(undo ? { undo } : {}) };
}

export function customViewReceipt(
  view: Pick<CustomView, "id" | "title">,
  scope?: { workspaceId: string },
) {
  return actionReceipt(view.title, {
    action: "manage-custom-view",
    args: { ...scope, operation: "dismiss", viewId: view.id },
  });
}
