import { fail } from "@agent-native/core/action";
import { ZodError } from "zod";

import {
  importantIdentityAddresses,
  importantIdentityAddressesForAliases,
} from "../../shared/mail-important-split.js";
import {
  assertMailQueryAutoLabelsMapped,
  MailSplitQueryError,
} from "../../shared/mail-local-model.js";
import type {
  MailAutoLabelMapping,
  MailSplitConfiguration,
  MailSplitDefinition,
  MailSplitSettings,
} from "../../shared/mail-local-types.js";
import {
  normalizeSplitQuery,
  stripAiMatchTerms,
} from "../../shared/mail-split-definition.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";
import { listGmailLabels } from "./gmail-labels.js";
import { listGmailSendAsForConnection } from "./gmail-send-as.js";
import { readMailAutoLabelSettings } from "./mail-auto-label-settings.js";
import { resolveDefaultMailAccount } from "./mail-default-account.js";
import { projectMailSplitLabelMetadata } from "./mail-split-label-metadata.js";
import {
  MailSplitQueryBudgetError,
  MailSplitQueryConflictError,
  MailSplitSettingsConflictError,
  MailSplitSettingsInvalidError,
  readMailSplitSettings,
  updateMailSplitSettings,
} from "./mail-split-settings.js";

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

export class MailSplitMutationError extends Error {
  constructor(
    message: string,
    readonly errorCode: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "MailSplitMutationError";
  }
}

export type MailSplitMutationPlan<T extends object> = {
  settings: MailSplitSettings;
  result: T;
};

export type MailSplitMutationContext = {
  autoLabelMappings: MailAutoLabelMapping[];
};

type MailSplitWriteInput = Omit<MailSplitSettings, "revision">;

function toWriteInput(settings: MailSplitSettings): MailSplitWriteInput {
  const { revision: _revision, ...write } = settings;
  return write;
}

export async function mutateMailSplitSettings<T extends object>(input: {
  ownerEmail: string;
  accountEmail?: string | undefined;
  plan: (
    settings: MailSplitSettings,
    context: MailSplitMutationContext,
  ) => MailSplitMutationPlan<T>;
}): Promise<MailSplitConfiguration & T> {
  const { ownerEmail } = input;
  const accountEmail =
    input.accountEmail ??
    (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const [{ labels }, autoLabels, aliases] = await Promise.all([
    listGmailLabels({ ownerEmail, accountEmail }),
    readMailAutoLabelSettings(ownerEmail, accountEmail),
    listGmailSendAsForConnection(connection),
  ]);
  const internalAutoLabelIds = new Set(
    autoLabels.labels.flatMap((label) =>
      label.providerId ? [label.providerId] : [],
    ),
  );
  const mappings = autoLabels.labels.flatMap((label) =>
    label.id ? [{ id: label.id, providerId: label.providerId }] : [],
  );

  let attempt = 0;
  for (;;) {
    const current = await readMailSplitSettings(ownerEmail, accountEmail);
    const { settings, result } = input.plan(current, {
      autoLabelMappings: mappings,
    });
    try {
      const saved = await updateMailSplitSettings(
        ownerEmail,
        accountEmail,
        current.revision,
        toWriteInput(settings),
        {
          labels,
          autoLabels: mappings,
          mine: importantIdentityAddresses([
            connection.accountId,
            ...importantIdentityAddressesForAliases(aliases),
          ]),
        },
      );
      return {
        accountEmail,
        settings: saved,
        canUseAutoLabels: autoLabels.canUseAutoLabels,
        labels: projectMailSplitLabelMetadata(labels, internalAutoLabelIds),
        autoLabels: mappings,
        ...result,
      };
    } catch (error) {
      if (error instanceof MailSplitSettingsConflictError && attempt === 0) {
        attempt += 1;
        continue;
      }
      throw error;
    }
  }
}

export function failFromMailSplitError(error: unknown): never {
  if (error instanceof MailSplitMutationError) {
    fail(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
    });
  }
  if (error instanceof MailSplitQueryError) {
    fail(error.message, {
      errorCode: "mail_split_auto_label_unresolved",
      statusCode: 409,
    });
  }
  if (error instanceof ZodError) {
    fail(
      `The split is not valid: ${error.issues.map((issue) => issue.message).join("; ")}`,
      { errorCode: "mail_split_settings_invalid", statusCode: 400 },
    );
  }
  if (error instanceof GmailReadError) {
    fail(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
      ...(error.details ? { details: error.details } : {}),
    });
  }
  if (
    error instanceof MailSplitQueryConflictError ||
    error instanceof MailSplitQueryBudgetError ||
    error instanceof MailSplitSettingsConflictError ||
    error instanceof MailSplitSettingsInvalidError
  ) {
    fail(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
    });
  }
  throw error;
}

function normalizeName(name: string) {
  return name.trim().toLowerCase();
}

const isCustom = (split: MailSplitDefinition) => split.type === "custom";
const isRemovable = (split: MailSplitDefinition) =>
  split.type === "custom" || split.type === "reminders";

export function resolveCustomSplitsToRemove(
  settings: MailSplitSettings,
  reference: string,
): MailSplitDefinition[] {
  const ref = reference.trim();
  const byExternalId = settings.splits.filter((s) => s.externalId === ref);
  const byId = settings.splits.filter((s) => s.id === ref);
  const byName = settings.splits.filter(
    (s) => normalizeName(s.name) === normalizeName(ref),
  );
  const customByName = byName.filter(isRemovable);
  const matches = byExternalId.length
    ? byExternalId
    : byId.length
      ? byId
      : customByName.length
        ? customByName
        : byName;

  if (matches.length === 0) {
    const names = settings.splits.filter(isRemovable).map((s) => `"${s.name}"`);
    throw new MailSplitMutationError(
      names.length
        ? `No Mail split matches "${ref}". Custom splits: ${names.join(", ")}.`
        : `No Mail split matches "${ref}". There are no custom splits to remove.`,
      "mail_split_not_found",
      404,
    );
  }
  const builtIn = matches.find((s) => !isRemovable(s));
  if (builtIn) {
    throw new MailSplitMutationError(
      `"${builtIn.name}" is a built-in split and cannot be removed. Only custom splits can be removed; to hide a built-in, disable it with update-mail-split-config.`,
      "mail_split_builtin",
      400,
    );
  }
  return matches;
}

export function planRemoveMailSplit(
  settings: MailSplitSettings,
  reference: string,
): MailSplitMutationPlan<{ removed: string[] }> {
  const matches = resolveCustomSplitsToRemove(settings, reference);
  const removedIds = new Set(matches.map((s) => s.externalId));
  return {
    settings: {
      ...settings,
      splits: settings.splits.filter((s) => !removedIds.has(s.externalId)),
      order: settings.order.filter((id) => !removedIds.has(id)),
    },
    result: { removed: matches.map((s) => s.name) },
  };
}

export async function removeMailSplit(input: {
  ownerEmail: string;
  accountEmail?: string | undefined;
  split: string;
}) {
  return mutateMailSplitSettings({
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail,
    plan: (settings) => planRemoveMailSplit(settings, input.split),
  });
}

function slugForName(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  return slug || "custom-split";
}

function uniqueExternalId(
  name: string,
  splits: readonly MailSplitDefinition[],
) {
  const used = new Set(splits.map((s) => s.externalId));
  const slug = slugForName(name);
  const base = RESERVED_CUSTOM_SPLIT_IDS.has(slug) ? `custom-${slug}` : slug;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export type AddMailSplitFields = {
  name: string;
  aiPrompt?: string | undefined;
  query?: string | undefined;
  labelIds?: string[] | undefined;
};

function isHumanGithubRule(prompt: string): boolean {
  const words = prompt
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^(?:(?:github\s+)?(?:emails?|mail|notifications?)\s+)?(?:written\s+)?(?:by|from)\s+(?:(?:a|real|a real)\s+)?(?:person|people|humans?)(?:\s+not\s+(?:(?:a\s+)?bots?|(?:a\s+)?bots?\s+or\s+automated\s+notifications?))?$/.test(
    words,
  );
}

export function planAddMailSplit(
  settings: MailSplitSettings,
  fields: AddMailSplitFields,
  context: MailSplitMutationContext,
): MailSplitMutationPlan<{
  split: { id: string; externalId: string; name: string };
}> {
  const name = fields.name.trim();
  const reservedName = RESERVED_CUSTOM_SPLIT_IDS.has(name.toLowerCase());
  if (reservedName) {
    throw new MailSplitMutationError(
      `"${name}" is a reserved split name. Choose a different name.`,
      "mail_split_reserved_name",
      400,
    );
  }
  const existing = settings.splits.find(
    (s) => isCustom(s) && normalizeName(s.name) === normalizeName(name),
  );
  const equivalent =
    !existing && fields.aiPrompt && !fields.labelIds?.length
      ? settings.splits.find(
          (s) =>
            isCustom(s) &&
            !s.isDisabled &&
            !s.labelIds.length &&
            (s.aiPrompt?.trim().toLowerCase().replace(/\s+/g, " ") ===
              fields.aiPrompt?.trim().toLowerCase().replace(/\s+/g, " ") ||
              (normalizeSplitQuery(fields.query ?? "") === "from:github.com" &&
                !!s.aiPrompt &&
                isHumanGithubRule(s.aiPrompt) &&
                isHumanGithubRule(fields.aiPrompt!))) &&
            normalizeSplitQuery(stripAiMatchTerms(s.query)) ===
              normalizeSplitQuery(fields.query ?? ""),
        )
      : undefined;
  if (equivalent) {
    return {
      settings,
      result: {
        split: {
          id: equivalent.id,
          externalId: equivalent.externalId,
          name: equivalent.name,
        },
      },
    };
  }
  if (
    !existing &&
    !fields.aiPrompt &&
    !fields.query &&
    !fields.labelIds?.length
  ) {
    throw new MailSplitMutationError(
      "A split needs an aiPrompt, a query, or labelIds.",
      "mail_split_empty_rule",
      400,
    );
  }
  const query = fields.query?.trim();
  if (query) assertMailQueryAutoLabelsMapped(query, context.autoLabelMappings);

  const now = Date.now();
  if (existing) {
    const updated: MailSplitDefinition = {
      ...existing,
      ...(fields.aiPrompt ? { aiPrompt: fields.aiPrompt } : {}),
      ...(query ? { query } : {}),
      ...(fields.labelIds ? { labelIds: [...fields.labelIds] } : {}),
      updatedAt: now,
    };
    return {
      settings: {
        ...settings,
        splits: settings.splits.map((s) =>
          s.externalId === existing.externalId ? updated : s,
        ),
      },
      result: {
        split: {
          id: updated.id,
          externalId: updated.externalId,
          name: updated.name,
        },
      },
    };
  }

  const externalId = uniqueExternalId(name, settings.splits);
  const split: MailSplitDefinition = {
    id: `draft-${externalId}`,
    externalId,
    type: "custom",
    name,
    query: query ?? "",
    ...(fields.aiPrompt ? { aiPrompt: fields.aiPrompt } : {}),
    isDisabled: false,
    leaveThreadsInImportantOther: false,
    hideWhenEmpty: false,
    templateId: null,
    labelIds: fields.labelIds ? [...fields.labelIds] : [],
    createdAt: now,
  };
  const order = [...settings.order];
  const otherIndex = order.indexOf("other");
  order.splice(otherIndex === -1 ? order.length : otherIndex, 0, externalId);
  return {
    settings: { ...settings, splits: [...settings.splits, split], order },
    result: {
      split: { id: split.id, externalId: split.externalId, name: split.name },
    },
  };
}

export async function addMailSplit(input: {
  ownerEmail: string;
  accountEmail?: string | undefined;
  fields: AddMailSplitFields;
}) {
  return mutateMailSplitSettings({
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail,
    plan: (settings, context) =>
      planAddMailSplit(settings, input.fields, context),
  });
}
