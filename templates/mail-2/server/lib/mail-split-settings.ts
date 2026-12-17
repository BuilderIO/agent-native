import { randomUUID } from "node:crypto";

import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  assertValidMailSplitQuery,
  buildMailLabelsBySlug,
  createDefaultMailSplitSettings,
  discoverBracketedAutoLabelMappings,
  mailLabelSlug,
  parseLocalMailQuery,
  type MailLocalQueryNode,
} from "../../shared/mail-local-model.js";
import type {
  MailSplitDefinition,
  MailSplitSettings,
} from "../../shared/mail-local-types.js";
import {
  composeAiSplitQuery,
  findEquivalentSplitQuery,
  normalizeSplitQuery,
} from "../../shared/mail-split-definition.js";
import { isMailSplitPresetName } from "../../shared/mail-split-presets.js";
import {
  mailSplitSaveExceedsBudget,
  type MailSplitQueryContext,
} from "../../shared/mail-split-query-budget.js";

const RESERVED_CUSTOM_SPLIT_IDS = new Set([
  "inbox",
  "important",
  "other",
  "vip",
  "team",
  "news",
  "docs",
  "shared",
]);

const ACCOUNT_EMAIL = z
  .string()
  .trim()
  .email()
  .transform((email) => email.toLowerCase());

const splitDefinitionSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    externalId: z.string().trim().min(1).max(128),
    type: z.enum(["important", "other", "inbox", "custom", "reminders"]),
    name: z.string().trim().min(1).max(100),
    query: z.string().max(7800),
    aiPrompt: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .optional()
      .describe(
        "Plain-language filter for a split whose rule is semantic (people vs bots, importance, topic). Mail's AI filter judges each collected thread against it in the background; never approximate it with sender or '[bot]' text matching. Put any cheap prefilter (for example from:notifications@github.com) in query.",
      ),
    isDisabled: z.boolean(),
    leaveThreadsInImportantOther: z.boolean(),
    leaveThreadsChosen: z.boolean().optional(),
    hideWhenEmpty: z.boolean(),
    calendarClassification: z.boolean().optional(),
    templateId: z.string().trim().min(1).max(128).nullable(),
    labelIds: z.array(z.string().trim().min(1).max(256)).max(100),
    createdAt: z.number().int().nonnegative().optional(),
    updatedAt: z.number().int().nonnegative().optional(),
  })
  .strict();

const mailSplitSettingsWriteBaseSchema = z
  .object({
    version: z.literal(1),
    unifiedInbox: z.boolean(),
    onboardingComplete: z.boolean(),
    splits: z.array(splitDefinitionSchema).max(100),
    order: z.array(z.string().trim().min(1).max(128)).max(100),
  })
  .strict();

function validateMailSplitSettings(
  settings: z.infer<typeof mailSplitSettingsWriteBaseSchema>,
  context: z.RefinementCtx,
) {
  const ids = new Set<string>();
  const externalIds = new Set<string>();
  const splitsByExternalId = new Map<string, MailSplitDefinition>();

  for (const [index, split] of settings.splits.entries()) {
    if (ids.has(split.id)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Split IDs must be unique.",
        path: ["splits", index, "id"],
      });
    }
    ids.add(split.id);

    if (externalIds.has(split.externalId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Split external IDs must be unique.",
        path: ["splits", index, "externalId"],
      });
    }
    externalIds.add(split.externalId);
    splitsByExternalId.set(split.externalId, split);

    if (split.calendarClassification && split.type !== "custom") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Calendar classification requires a custom split.",
        path: ["splits", index, "calendarClassification"],
      });
    }

    if (split.type === "custom" || split.type === "reminders") {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(split.externalId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Custom split IDs must be lowercase slugs.",
          path: ["splits", index, "externalId"],
        });
      }
      if (
        RESERVED_CUSTOM_SPLIT_IDS.has(split.externalId) ||
        (RESERVED_CUSTOM_SPLIT_IDS.has(split.name.toLowerCase()) &&
          !(
            split.type === "custom" &&
            isMailSplitPresetName(split.name, split.templateId)
          ))
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "This split ID is reserved.",
          path: ["splits", index, "externalId"],
        });
      }
    } else if (split.externalId !== split.type) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Built-in split IDs must match their type.",
        path: ["splits", index, "externalId"],
      });
    }

    if (split.labelIds.length !== new Set(split.labelIds).size) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A split cannot include the same label twice.",
        path: ["splits", index, "labelIds"],
      });
    }

    try {
      assertValidMailSplitQuery(split.query);
    } catch (error) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          error instanceof Error
            ? error.message
            : "This split query is not supported locally.",
        path: ["splits", index, "query"],
      });
    }
  }

  for (const builtin of ["important", "other", "inbox"] as const) {
    const split = splitsByExternalId.get(builtin);
    if (!split || split.type !== builtin) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `The ${builtin} built-in split must be present.`,
        path: ["splits"],
      });
    }
  }

  const orderedIds = new Set<string>();
  for (const [index, externalId] of settings.order.entries()) {
    if (orderedIds.has(externalId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Split order entries must be unique.",
        path: ["order", index],
      });
    }
    orderedIds.add(externalId);
    if (!splitsByExternalId.has(externalId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Split order entries must reference configured splits.",
        path: ["order", index],
      });
    }
  }
  for (const required of ["important", "other"]) {
    if (!orderedIds.has(required)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `The ${required} split must remain in the split order.`,
        path: ["order"],
      });
    }
  }
  for (const split of settings.splits) {
    if (
      (split.type === "custom" || split.type === "reminders") &&
      !orderedIds.has(split.externalId)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Every custom split must appear in the split order.",
        path: ["order"],
      });
    }
  }
}

export const mailSplitSettingsWriteSchema =
  mailSplitSettingsWriteBaseSchema.superRefine(validateMailSplitSettings);

const mailSplitSettingsStoredSchema = z
  .object({
    ...mailSplitSettingsWriteBaseSchema.shape,
    revision: z.number().int().nonnegative(),
  })
  .strict()
  .superRefine(validateMailSplitSettings);

export const mailSplitAccountEmailSchema = ACCOUNT_EMAIL;

export const mailSplitSettingsKey = (accountEmail: string) =>
  `mail-2.split-settings.v1:${ACCOUNT_EMAIL.parse(accountEmail)}`;

export class MailSplitSettingsConflictError extends Error {
  readonly errorCode = "mail_split_settings_stale";
  readonly statusCode = 409;

  constructor() {
    super("Mail split settings changed. Reload them before saving again.");
    this.name = "MailSplitSettingsConflictError";
  }
}

export class MailSplitSettingsInvalidError extends Error {
  readonly errorCode = "mail_split_settings_invalid";
  readonly statusCode = 500;
  readonly causeError: unknown;

  constructor(cause?: unknown) {
    super("Stored mail split settings are invalid.");
    this.name = "MailSplitSettingsInvalidError";
    this.causeError = cause;
  }
}

export class MailSplitQueryConflictError extends Error {
  readonly errorCode = "mail_split_query_conflict";
  readonly statusCode = 409;

  constructor(splitName: string, equivalentSplitName: string) {
    super(
      `"${splitName}" uses the same query as "${equivalentSplitName}". Two splits cannot match the same conversations.`,
    );
    this.name = "MailSplitQueryConflictError";
  }
}

export class MailSplitQueryBudgetError extends Error {
  readonly errorCode = "mail_split_query_budget";
  readonly statusCode = 409;

  constructor() {
    super(
      "Your Split Inbox queries exceed the length limit. Remove a split or include fewer contacts in each one.",
    );
    this.name = "MailSplitQueryBudgetError";
  }
}

function parseStoredMailSplitSettings(value: unknown): MailSplitSettings {
  try {
    return mailSplitSettingsStoredSchema.parse(value) as MailSplitSettings;
  } catch (error) {
    throw new MailSplitSettingsInvalidError(error);
  }
}

export async function readMailSplitSettings(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailSplitSettings> {
  const stored = await getUserSetting(
    ownerEmail,
    mailSplitSettingsKey(accountEmail),
  );
  const settings =
    stored === null
      ? createDefaultMailSplitSettings()
      : withChosenSplitDefaults(parseStoredMailSplitSettings(stored));
  return settings;
}

/**
 * The split defaults an account that never chose them should be read with. A custom split defaults to
 * the restrictive value, so each matching thread leaves Important and Other instead of also staying
 * in them. A split the account did choose keeps the saved value, including an explicit `true`.
 */
export function withChosenSplitDefaults(
  settings: MailSplitSettings,
): MailSplitSettings {
  return {
    ...settings,
    splits: settings.splits.map((split) =>
      (split.type === "custom" || split.type === "reminders") &&
      split.leaveThreadsChosen !== true
        ? { ...split, leaveThreadsInImportantOther: false }
        : split,
    ),
  };
}

function resolveSplitQueryLabelIds(
  query: string,
  queryContext: MailSplitQueryContext,
): string[] {
  const expression = parseLocalMailQuery(query);
  if (!expression) return [];
  const labelsBySlug = buildMailLabelsBySlug(queryContext.labels ?? []);
  const autoLabelProviderById = new Map(
    (queryContext.autoLabels ?? []).flatMap((entry) =>
      entry.providerId ? [[entry.id, entry.providerId] as const] : [],
    ),
  );
  const resolved = new Set<string>();
  const visit = (node: MailLocalQueryNode): void => {
    if (node.kind === "not") {
      visit(node.child);
      return;
    }
    if (node.kind === "and" || node.kind === "or") {
      node.children.forEach(visit);
      return;
    }
    const match = /^([a-z][a-z0-9_-]*):(.*)$/i.exec(node.value);
    if (!match) return;
    const field = match[1]?.toLowerCase() ?? "";
    const raw = match[2] ?? "";
    const value = /^"[\s\S]*"$/.test(raw) ? raw.slice(1, -1) : raw;
    if (!value) return;
    if (field === "label" || field === "l") {
      const id = labelsBySlug.get(mailLabelSlug(value));
      if (id) resolved.add(id);
      return;
    }
    if (field === "autolabel" || field === "splitlabel") {
      const providerId = autoLabelProviderById.get(value);
      if (providerId) {
        resolved.add(labelsBySlug.get(mailLabelSlug(providerId)) ?? providerId);
      }
    }
  };
  visit(expression);
  return [...resolved];
}

function labelIdsQuery(labelIds: readonly string[]): string {
  return labelIds.map((id) => `label:"${id.replaceAll('"', "")}"`).join(" OR ");
}

export async function updateMailSplitSettings(
  ownerEmail: string,
  accountEmail: string,
  expectedRevision: number,
  settings: z.input<typeof mailSplitSettingsWriteSchema>,
  queryContext: MailSplitQueryContext = {},
): Promise<MailSplitSettings> {
  const parsed = mailSplitSettingsWriteSchema.parse(settings);
  const effectiveAutoLabels = discoverBracketedAutoLabelMappings(
    queryContext.labels ?? [],
    (queryContext.autoLabels ?? []).map((entry) => ({
      id: entry.id,
      name: entry.id,
      providerId: entry.providerId,
    })),
  ).map(({ id, providerId }) => ({ id, providerId }));
  const effectiveQueryContext: MailSplitQueryContext = {
    ...queryContext,
    autoLabels: effectiveAutoLabels,
  };
  const candidate = {
    ...parsed,
    splits: parsed.splits.map((split) => {
      const nextQuery = split.aiPrompt
        ? composeAiSplitQuery(split.query, split.externalId)
        : !split.query.trim() &&
            (split.type === "custom" || split.type === "reminders") &&
            split.labelIds.length > 0
          ? labelIdsQuery(split.labelIds)
          : split.query;
      const resolvedLabelIds =
        split.type === "custom" || split.type === "reminders"
          ? resolveSplitQueryLabelIds(nextQuery, effectiveQueryContext)
          : [];
      const mergedLabelIds =
        resolvedLabelIds.length > 0
          ? [...new Set([...split.labelIds, ...resolvedLabelIds])].slice(0, 100)
          : split.labelIds;
      return {
        ...split,
        query: nextQuery,
        labelIds: mergedLabelIds,
      };
    }),
  };
  const key = mailSplitSettingsKey(accountEmail);
  const saved = await mutateUserSetting(ownerEmail, key, (current) => {
    // Compare against the settings the account actually sees: an un-chosen
    // split reads permissive, so flipping it to restrictive is a real choice.
    const previous =
      current === null
        ? createDefaultMailSplitSettings()
        : withChosenSplitDefaults(parseStoredMailSplitSettings(current));
    if (previous.revision !== expectedRevision) {
      throw new MailSplitSettingsConflictError();
    }

    if (
      mailSplitSaveExceedsBudget(
        previous.splits,
        candidate.splits,
        effectiveQueryContext,
      )
    ) {
      throw new MailSplitQueryBudgetError();
    }

    const previousByExternalId = new Map(
      previous.splits.map((split) => [split.externalId, split]),
    );
    for (const split of candidate.splits) {
      if (split.type !== "custom" && split.type !== "reminders") continue;
      const prior = previousByExternalId.get(split.externalId);
      if (
        prior &&
        normalizeSplitQuery(prior.query) === normalizeSplitQuery(split.query)
      ) {
        continue;
      }
      const equivalent = findEquivalentSplitQuery(
        split.query,
        candidate.splits,
        split.externalId,
      );
      if (equivalent) {
        throw new MailSplitQueryConflictError(split.name, equivalent.name);
      }
    }
    const now = Date.now();
    const splits = candidate.splits.map((split) => {
      const prior = previousByExternalId.get(split.externalId);
      const routingChanged =
        !prior ||
        prior.type !== split.type ||
        prior.query.trim() !== split.query.trim() ||
        prior.aiPrompt !== split.aiPrompt ||
        prior.isDisabled !== split.isDisabled ||
        !!prior.calendarClassification !== !!split.calendarClassification ||
        prior.leaveThreadsInImportantOther !==
          split.leaveThreadsInImportantOther;
      const metadataChanged =
        prior !== undefined &&
        (prior.name !== split.name ||
          prior.hideWhenEmpty !== split.hideWhenEmpty ||
          prior.labelIds.length !== split.labelIds.length ||
          prior.labelIds.some((id, index) => id !== split.labelIds[index]));
      // A split's "leave threads in Important and Other" value counts as chosen
      // once the writer changes it or keeps a value it already chose. A split the
      // account never touched keeps the default, so the read path leaves its
      // threads in Important and Other.
      const chosen =
        split.leaveThreadsChosen === true ||
        prior?.leaveThreadsChosen === true ||
        !prior ||
        prior.leaveThreadsInImportantOther !==
          split.leaveThreadsInImportantOther;
      const createdAt =
        split.createdAt ??
        prior?.createdAt ??
        (!prior && (split.type === "custom" || split.type === "reminders")
          ? now
          : undefined);
      const updatedAt = prior
        ? routingChanged || metadataChanged
          ? (split.updatedAt ?? now)
          : (split.updatedAt ?? prior.updatedAt)
        : split.updatedAt;
      return {
        ...split,
        id: prior ? (routingChanged ? randomUUID() : prior.id) : split.id,
        ...(chosen ? { leaveThreadsChosen: true } : {}),
        ...(createdAt !== undefined ? { createdAt } : {}),
        ...(updatedAt !== undefined ? { updatedAt } : {}),
      };
    });
    const splitByExternalId = new Map(
      splits.map((split) => [split.externalId, split]),
    );
    const requestedOrder = [...candidate.order];
    const order = [
      ...requestedOrder.filter(
        (externalId) => !splitByExternalId.get(externalId)?.isDisabled,
      ),
      ...requestedOrder.filter(
        (externalId) => splitByExternalId.get(externalId)?.isDisabled,
      ),
    ];

    return {
      version: 1,
      revision: previous.revision + 1,
      unifiedInbox: candidate.unifiedInbox,
      onboardingComplete: candidate.onboardingComplete,
      splits,
      order,
    };
  });
  return withChosenSplitDefaults(parseStoredMailSplitSettings(saved));
}

export async function completeMailSplitOnboarding(
  ownerEmail: string,
  accountEmail: string,
  expectedRevision: number,
): Promise<MailSplitSettings> {
  const saved = await mutateUserSetting(
    ownerEmail,
    mailSplitSettingsKey(accountEmail),
    (current) => {
      const previous =
        current === null
          ? createDefaultMailSplitSettings()
          : parseStoredMailSplitSettings(current);
      if (previous.revision !== expectedRevision) {
        throw new MailSplitSettingsConflictError();
      }
      return {
        ...previous,
        onboardingComplete: true,
        revision: previous.revision + 1,
      };
    },
  );
  return parseStoredMailSplitSettings(saved);
}
