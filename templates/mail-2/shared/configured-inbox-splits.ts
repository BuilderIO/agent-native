import type { InboxSplit } from "./inbox-threads.js";
import type { MailSplitSettings } from "./mail-local-types.js";
import { visibleSplitOrder } from "./mail-visible-split-order.js";

export function configuredInboxSplits(
  settings: MailSplitSettings,
  counts: readonly {
    id: string;
    name?: string;
    total?: number;
    unread?: number;
    complete?: boolean;
    hasMore?: boolean;
    capped?: boolean;
  }[],
): InboxSplit[] {
  const enabled = settings.splits.filter((split) => !split.isDisabled);
  const ids = visibleSplitOrder(settings);
  return ids.flatMap((id) => {
    const definition = enabled.find((split) => split.externalId === id);
    if (!definition) return [];
    const count = counts.find((split) => split.id === id);
    return [
      {
        id,
        name: definition.name,
        total: count?.total ?? 0,
        unread: count?.unread ?? 0,
        complete: count?.complete ?? false,
        ...(count?.hasMore ? { hasMore: true } : {}),
        ...(count?.capped ? { capped: true } : {}),
      },
    ];
  });
}

export function resolveInboxSplitId(
  value: string,
  splits: readonly { id: string; name?: string | undefined }[],
  definitions: MailSplitSettings["splits"] = [],
): string {
  if (value === "inbox") return value;
  const name = value.trim().toLowerCase();
  const definition = definitions.find(
    (split) => split.id === value && !split.isDisabled,
  );
  return (
    splits.find((split) => split.id === value)?.id ??
    splits.find((split) => split.id === definition?.externalId)?.id ??
    splits.find((split) => split.name?.toLowerCase() === name)?.id ??
    splits.find((split) => split.id === "important")?.id ??
    splits.find((split) => split.id === "inbox")?.id ??
    "important"
  );
}
