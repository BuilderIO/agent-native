import type { MailSplitSettings } from "./mail-local-types.js";

/** The saved order without ids that no longer exist and without duplicates. */
function savedSplitOrder(settings: MailSplitSettings): string[] {
  const known = new Set(settings.splits.map((split) => split.externalId));
  const seen = new Set<string>();
  return settings.order.filter((id) => {
    if (!known.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function sameSplitOrder(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((id, index) => id === right[index])
  );
}

/** Resolve the active inbox view's position among enabled custom splits. */
export function visibleSplitOrder(settings: MailSplitSettings): string[] {
  const byId = new Map(
    settings.splits.map((split) => [split.externalId, split]),
  );
  const order = savedSplitOrder(settings);
  const custom = order.filter((id) => {
    const split = byId.get(id)!;
    return (
      (split.type === "custom" || split.type === "reminders") &&
      !split.isDisabled
    );
  });
  if (!settings.unifiedInbox) {
    return order.filter((id) => id !== "inbox" && !byId.get(id)!.isDisabled);
  }
  const inbox = order.indexOf("inbox");
  const important = order.indexOf("important");
  const position =
    inbox >= 0 && important >= 0 && inbox < important
      ? custom.filter((id) => order.indexOf(id) < inbox).length
      : 0;
  custom.splice(position, 0, "inbox");
  return custom;
}

/**
 * Persist a new unified inbox order built from the order the editor displays.
 *
 * Every id the user did not move keeps the slot it already holds, so a split
 * that is turned off stays between the splits it was saved between instead of
 * jumping to the front of the order. The moved splits take the slots the
 * displayed splits already occupied, in their new order, which keeps the
 * inbox's rank relative to the enabled custom splits exact.
 *
 * The inbox only counts its saved position while it precedes Important, so
 * when the requested rank lands behind a saved Important the reconciliation
 * moves Important to just after the inbox rather than reshuffling the splits
 * the user did not move.
 */
export function reorderVisibleSplits(
  settings: MailSplitSettings,
  nextVisible: readonly string[],
): string[] {
  const order = savedSplitOrder(settings);
  const visible = visibleSplitOrder(settings);
  const requested =
    nextVisible.includes("inbox") &&
    nextVisible.length === visible.length &&
    new Set(nextVisible).size === nextVisible.length &&
    nextVisible.every((id) => visible.includes(id));
  if (!requested) return order;

  const customIds = nextVisible.filter((id) => id !== "inbox");
  const inboxRank = nextVisible.indexOf("inbox");
  const withoutInbox = order.filter((id) => id !== "inbox");
  const customSlots = withoutInbox.flatMap((id, index) =>
    visible.includes(id) ? [index] : [],
  );
  const nextOrder = [...withoutInbox];
  customIds.forEach((id, rank) => {
    nextOrder[customSlots[rank]!] = id;
  });

  // The inbox may only sit in the gap its rank allows: after the last custom
  // split that now precedes it and before the first one that now follows it.
  const earliest = inboxRank === 0 ? 0 : customSlots[inboxRank - 1]! + 1;
  const latestGap =
    inboxRank === customIds.length
      ? withoutInbox.length
      : customSlots[inboxRank]!;
  const savedInbox = order.indexOf("inbox");
  const placeInbox = (limit: number) => {
    const latest = Math.min(latestGap, limit);
    const insertAt =
      savedInbox >= earliest && savedInbox <= latest ? savedInbox : latest;
    return [
      ...nextOrder.slice(0, insertAt),
      "inbox",
      ...nextOrder.slice(insertAt),
    ];
  };
  const expresses = (candidate: readonly string[]) =>
    sameSplitOrder(visibleSplitOrder({ ...settings, order: [...candidate] }), [
      ...nextVisible,
    ]);

  const importantIndex = withoutInbox.indexOf("important");
  const preferred = placeInbox(importantIndex < 0 ? latestGap : importantIndex);
  if (expresses(preferred)) return preferred;
  const repositioned = placeInbox(latestGap);
  if (importantIndex < 0) return expresses(repositioned) ? repositioned : order;
  const reconciled = repositioned.filter((id) => id !== "important");
  reconciled.splice(reconciled.indexOf("inbox") + 1, 0, "important");
  return expresses(reconciled) ? reconciled : order;
}
