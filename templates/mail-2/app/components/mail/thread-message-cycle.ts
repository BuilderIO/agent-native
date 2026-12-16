import { messageShadowRoots } from "./message-shadowbox";

type CollapsibleItem = {
  id: string;
  isTrashed?: boolean;
  draftId?: string | null;
  isShared?: boolean;
};

// The last item outside the trash always stays open: it is the one the reader
// came to see, so collapsing it would leave the thread empty. Drafts and
// shared items never collapse.
export function canCollapseItem(
  item: CollapsibleItem | undefined,
  items: readonly CollapsibleItem[],
) {
  if (!item || item.draftId || item.isShared) return false;
  const lastReal = [...items].reverse().find((other) => !other.isTrashed);
  return Boolean(lastReal) && lastReal!.id !== item.id;
}

export function canCollapseThreadMessage(
  messages: readonly {
    id: string;
    labelIds?: string[];
    mailData?: { sharing?: { sharedAt?: number; unsharedAt?: number } };
  }[],
  messageId: string,
  showTrashedMessageMarkers = true,
) {
  const items = messages.map((message) => ({
    id: message.id,
    isTrashed:
      showTrashedMessageMarkers && Boolean(message.labelIds?.includes("TRASH")),
    draftId: message.labelIds?.includes("DRAFT") ? message.id : null,
    isShared:
      !!message.mailData?.sharing?.sharedAt &&
      !message.mailData.sharing.unsharedAt,
  }));
  return canCollapseItem(
    items.find((item) => item.id === messageId),
    items,
  );
}

export type MessageExpansionState = {
  expanded: boolean;
  canCollapse: boolean;
  trashed: boolean;
  hasQuote: boolean;
  quoteShown: boolean;
};

export type MessageExpansionChange = {
  expanded: boolean;
  toggleQuote: boolean;
};

// Plain open/close of a message: trashed messages always toggle, everything
// else only when it may be collapsed.
export function toggleMessageExpansion(
  state: Pick<MessageExpansionState, "expanded" | "canCollapse" | "trashed">,
): MessageExpansionChange {
  const allowed = state.trashed || state.canCollapse;
  return {
    expanded: allowed ? !state.expanded : state.expanded,
    toggleQuote: false,
  };
}

// One press of the cycle key: a message with quoted text steps through
// "open", "quote shown" and "closed again" instead of flipping straight shut.
export function cycleMessageExpansion(
  state: MessageExpansionState,
): MessageExpansionChange {
  if (!state.hasQuote) return toggleMessageExpansion(state);
  if (!state.canCollapse) {
    return { expanded: state.expanded, toggleQuote: true };
  }
  if (!state.expanded) return { expanded: true, toggleQuote: false };
  return { expanded: !state.quoteShown, toggleQuote: true };
}

export function messageQuoteDisclosures(
  section: ParentNode | null | undefined,
): HTMLDetailsElement[] {
  if (!section) return [];
  const found = Array.from(
    section.querySelectorAll<HTMLDetailsElement>(
      "details.mail-message-plain-quote",
    ),
  );
  for (const root of messageShadowRoots(section))
    found.push(
      ...root.querySelectorAll<HTMLDetailsElement>("details[data-mail-quote]"),
    );
  return found;
}
