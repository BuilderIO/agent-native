import { defineAction, fail } from "@agent-native/core/action";
import {
  ACTION_CHAT_UI_RECORD_CHANGE_RENDERER,
  normalizeActionChangeResult,
} from "@agent-native/core/action-ui";
import {
  EXPECTED_REVISION_DESCRIPTION,
  isSameRecord,
  saveIfCurrent,
} from "@agent-native/core/save-conflict/server";
import { assertAccess } from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireFormsPermission } from "../server/lib/app-roles.js";
import { applyFieldOps, fieldsRevision } from "../server/lib/merge-fields.js";
import { invalidatePublicFormCache } from "../server/lib/public-form-ssr.js";
import {
  assertValidFields,
  normalizePersistedFields,
} from "../server/lib/validate-fields.js";
import { formFieldSchema } from "../shared/field-schema.js";
import type { FormField } from "../shared/types.js";
import { assertPublishableForm } from "./lib/assert-publishable-form.js";

const LOCK_KEY = "__formsFieldPatchLocks" as const;
type GlobalWithLocks = typeof globalThis & {
  [LOCK_KEY]?: Map<string, Promise<unknown>>;
};
const globalRef = globalThis as GlobalWithLocks;
if (!globalRef[LOCK_KEY]) {
  globalRef[LOCK_KEY] = new Map<string, Promise<unknown>>();
}
const formLocks: Map<string, Promise<unknown>> = globalRef[LOCK_KEY]!;

export function withFormLock<T>(
  formId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = formLocks.get(formId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  formLocks.set(formId, next);
  next
    .finally(() => {
      if (formLocks.get(formId) === next) formLocks.delete(formId);
    })
    .catch(() => {});
  return next;
}

const fieldOpSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("upsert"),
    // `id` is optional on create-form (auto-generated from the label) but the
    // merge keys on it, so an id-less upsert would append a field that then
    // fails validation.
    field: formFieldSchema
      .extend({
        id: formFieldSchema.shape.id
          .unwrap()
          .describe(
            "Stable field id: an existing id replaces that field, a new id appends one.",
          ),
      })
      .describe(
        "Complete field object, with `id` set to the field being replaced (see the field schema's own per-property descriptions for what each property means per type). Never use shorthand strings. This REPLACES the whole field, so never rebuild one from view-screen's preview: it caps options and sets optionsTruncated when it did. Read the field with get-form first, or the options past the cap are deleted.",
      ),
  }),
  z.object({
    op: z.literal("remove"),
    id: z.string(),
  }),
  z.object({
    op: z.literal("reorder"),
    ids: z.array(z.string()),
  }),
]);

export default defineAction({
  authorize: requireFormsPermission("forms.edit", "id"),
  access: {
    scope: "resource",
    resource: { type: "form", idFrom: "id", level: "editor" },
    permission: "forms.edit",
    allowOwnerBypass: true,
  },
  description:
    "Apply granular field operations (upsert/remove/reorder) to a form using a server-side read-modify-write merge. Concurrent edits to different fields both survive. Before adding or restyling a field, read the form with `get-form` and follow its theme and the other fields' label, required, and help-text conventions so the new field matches its siblings.",
  schema: z.object({
    id: z.string().describe("Form ID"),
    expectedRevision: z
      .string()
      .optional()
      .describe(
        `${EXPECTED_REVISION_DESCRIPTION} Required for everything except adding a new field.`,
      ),
    ops: z
      .array(fieldOpSchema)
      .describe(
        "Array of field ops (a JSON string of the same array is also accepted). Each op is {op:'upsert',field:{...}} | {op:'remove',id:string} | {op:'reorder',ids:string[]}",
      ),
  }),
  chatUI: {
    renderer: ACTION_CHAT_UI_RECORD_CHANGE_RENDERER,
    when: (_args, result) => normalizeActionChangeResult(result) !== null,
    projectResult: (_args, result) => normalizeActionChangeResult(result),
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    await assertAccess("form", args.id, "editor");

    return withFormLock(args.id, async () => {
      const db = getDb();
      const ops = args.ops as Parameters<typeof applyFieldOps>[1];
      let now = "";

      const { outcome, current } = await saveIfCurrent({
        record: "form_fields",
        expectedRevision: args.expectedRevision,
        // Adding a field can't undo another writer's edit. The one exception, a
        // caller reusing an ID someone removed, only brings that field back.
        requireRevision: ({ value }) =>
          ops.some(
            (op) =>
              op.op !== "upsert" ||
              value.some((field) => field.id === op.field.id),
          ),
        read: async () => {
          const rows = await db
            .select()
            .from(schema.forms)
            .where(eq(schema.forms.id, args.id))
            .limit(1);

          const existing = rows.shift();
          if (!existing) {
            fail(`Form ${args.id} not found`, {
              errorCode: "form_not_found",
              statusCode: 404,
            });
          }

          let value: FormField[];
          try {
            value = normalizePersistedFields(
              JSON.parse(existing.fields),
            ) as FormField[];
          } catch {
            fail("Cannot update fields because saved fields are invalid", {
              errorCode: "invalid_existing_fields",
            });
          }
          return {
            value,
            revision: fieldsRevision(existing.fields),
            existing,
          };
        },
        isSameSave: (fields: FormField[]) =>
          isSameRecord(applyFieldOps(fields, ops), fields),
        write: async ({ value, existing }) => {
          const nextFields = applyFieldOps(value, ops);
          assertValidFields(nextFields);
          if (existing.status === "published") {
            assertPublishableForm(nextFields);
          }
          now = new Date().toISOString();
          return db
            .update(schema.forms)
            .set({ fields: JSON.stringify(nextFields), updatedAt: now })
            .where(
              and(
                eq(schema.forms.id, args.id),
                eq(schema.forms.fields, existing.fields),
                eq(schema.forms.updatedAt, existing.updatedAt),
              ),
            )
            .returning({ id: schema.forms.id });
        },
      });

      if (outcome === "already_applied") {
        return {
          id: args.id,
          fields: current.value,
          updatedAt: current.existing.updatedAt,
          revision: current.revision,
        };
      }

      const currentFields = current.value;
      const nextFields = applyFieldOps(currentFields, ops);
      invalidatePublicFormCache(current.existing);
      const editTypes = Array.from(new Set(ops.map((op) => String(op.op))));
      track(
        "form_edited",
        {
          app_name: "forms",
          template_name: "forms",
          output_id: args.id,
          output_type: "form",
          form_id: args.id,
          edit_type: editTypes.length === 1 ? editTypes[0] : "mixed",
          field_count: nextFields.length,
        },
        ctx,
      );
      const priorFieldIds = new Set(currentFields.map((field) => field.id));
      const addedFollowUps = nextFields
        .map((field, index) => ({ field, index }))
        .filter(
          ({ field }) => field.conditional && !priorFieldIds.has(field.id),
        );
      const followUp =
        addedFollowUps.length === 1 ? addedFollowUps[0] : undefined;
      const change = followUp
        ? {
            verb: "created" as const,
            kind: "form-follow-up",
            title: followUp.field.label,
            detail: `#${followUp.index + 1}`,
            url: `/forms/${encodeURIComponent(args.id)}?tab=edit`,
          }
        : undefined;
      return {
        id: args.id,
        fields: nextFields,
        updatedAt: now,
        revision: fieldsRevision(JSON.stringify(nextFields)),
        ...(change ? { change } : {}),
      };
    });
  },
});
