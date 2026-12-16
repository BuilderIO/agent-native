import type { MailSplitSettings } from "../../../shared/mail-local-types";

export type MailOnboardingSplitChoiceSettings = Omit<
  MailSplitSettings,
  "revision"
>;

export function buildMailOnboardingSplitChoices(
  settings: MailSplitSettings,
  deselectedExternalIds: readonly string[],
  turnOffUnifiedInbox: boolean,
): MailOnboardingSplitChoiceSettings {
  const requestedIds = new Set(deselectedExternalIds);
  if (requestedIds.size !== deselectedExternalIds.length) {
    throw new Error("A split can only be deselected once.");
  }

  const eligible = new Map(
    settings.splits
      .filter(
        (split) =>
          split.type === "custom" &&
          !split.isDisabled &&
          Boolean(split.query.trim()),
      )
      .map((split) => [split.externalId, split]),
  );
  for (const externalId of requestedIds) {
    if (!eligible.has(externalId)) {
      throw new Error("Only enabled custom query splits can be deselected.");
    }
  }
  if (turnOffUnifiedInbox && !settings.unifiedInbox) {
    throw new Error("Unified Inbox can only be turned off when it is enabled.");
  }

  return {
    version: settings.version,
    unifiedInbox: settings.unifiedInbox && !turnOffUnifiedInbox,
    onboardingComplete: true,
    splits: settings.splits.map((split) =>
      requestedIds.has(split.externalId)
        ? { ...split, labelIds: [...split.labelIds], isDisabled: true }
        : { ...split, labelIds: [...split.labelIds] },
    ),
    order: [...settings.order],
  };
}

export function hasMailOnboardingSplitChoiceChanges(
  settings: MailSplitSettings,
  deselectedExternalIds: readonly string[],
  turnOffUnifiedInbox: boolean,
): boolean {
  const candidate = buildMailOnboardingSplitChoices(
    settings,
    deselectedExternalIds,
    turnOffUnifiedInbox,
  );
  return (
    candidate.unifiedInbox !== settings.unifiedInbox ||
    candidate.splits.some(
      (split, index) => split.isDisabled !== settings.splits[index]?.isDisabled,
    )
  );
}

export function matchesMailOnboardingChoiceSettings(
  expected: MailOnboardingSplitChoiceSettings,
  actual: MailSplitSettings,
): boolean {
  if (
    !expected.onboardingComplete ||
    !actual.onboardingComplete ||
    stableJson(actual.version) !== stableJson(expected.version) ||
    actual.unifiedInbox !== expected.unifiedInbox ||
    actual.splits.length !== expected.splits.length
  ) {
    return false;
  }

  const actualByExternalId = new Map(
    actual.splits.map((split) => [split.externalId, split]),
  );
  for (const expectedSplit of expected.splits) {
    const actualSplit = actualByExternalId.get(expectedSplit.externalId);
    if (!actualSplit) return false;
    const expectedMetadata = withoutRoutingId(expectedSplit);
    const actualMetadata = withoutRoutingId(actualSplit);
    if (expectedMetadata.updatedAt === undefined)
      delete actualMetadata.updatedAt;
    if (
      (expectedSplit.type === "custom" || expectedSplit.type === "reminders") &&
      expectedSplit.labelIds.every((id) => actualSplit.labelIds.includes(id))
    )
      actualMetadata.labelIds = expectedMetadata.labelIds;
    if (stableJson(actualMetadata) !== stableJson(expectedMetadata)) {
      return false;
    }
  }

  return (
    stableJson(canonicalOrder(expected)) === stableJson(canonicalOrder(actual))
  );
}

function canonicalOrder(settings: Pick<MailSplitSettings, "splits" | "order">) {
  const disabled = new Set(
    settings.splits
      .filter((split) => split.isDisabled)
      .map((split) => split.externalId),
  );
  return [
    ...settings.order.filter((externalId) => !disabled.has(externalId)),
    ...settings.order.filter((externalId) => disabled.has(externalId)),
  ];
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
      .join(",")}}`;
  }
  return `${JSON.stringify(value)}`;
}

function withoutRoutingId<T extends { id: string }>(value: T): Omit<T, "id"> {
  const { id: _id, ...metadata } = value;
  return metadata;
}
