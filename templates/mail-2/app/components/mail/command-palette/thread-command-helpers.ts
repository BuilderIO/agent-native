import {
  INBOX_LABEL,
  PERSONAL_CATEGORY_LABEL,
  SOCIAL_CATEGORY_LABEL,
} from "../../../../shared/mail-important-split";
import type {
  InboxMessageAttachment,
  InboxThreadMessage,
} from "../../../../shared/thread-detail";
import type { MoveLabelDelta } from "../use-workspace-bulk-actions";

export function conversationThreadUrl(input: {
  origin: string;
  basePath: string;
  threadId: string;
  accountEmail?: string | null;
  sample?: boolean;
}): string {
  const url = new URL(
    `${input.basePath}/thread/${encodeURIComponent(input.threadId)}`,
    input.origin,
  );
  if (input.accountEmail) url.searchParams.set("account", input.accountEmail);
  if (input.sample) url.searchParams.set("sample", "1");
  return url.toString();
}

/** The link as the confirmation shows it: without the scheme or the fragment. */
export function privateLinkLabel(url: string): string {
  return url.replace(/^https?:\/\//, "").split("#")[0]!;
}

/** The message's attachments a reader can copy: inline images are not attachments. */
export function copyableAttachments(
  message: Pick<InboxThreadMessage, "attachments"> | undefined,
): InboxMessageAttachment[] {
  return (message?.attachments ?? []).filter(
    (attachment) => !attachment.inline,
  );
}

/** One attachment name per line. */
export function attachmentsText(
  attachments: readonly InboxMessageAttachment[],
): string {
  return attachments.map((attachment) => attachment.name).join("\n");
}

const IMPORTANCE_DESTINATION_NAME = {
  important: "Important",
  other: "Other",
} as const;

export function importanceDestinationName(
  destination: "important" | "other",
): string {
  return IMPORTANCE_DESTINATION_NAME[destination];
}

/**
 * Whether the thread sits in the Important or the Other split, read from the
 * labels the split rule reads. Undefined outside the inbox, where neither move
 * applies.
 */
export function threadImportance(
  labels: readonly string[],
): { important: boolean; other: boolean } | undefined {
  if (!labels.includes(INBOX_LABEL)) return undefined;
  const important = labels.includes(PERSONAL_CATEGORY_LABEL);
  return { important, other: !important };
}

const SAMPLE_SPLIT_IMPORTANT_LABEL = "SPLIT_IMPORTANT";
const SAMPLE_SPLIT_OTHER_LABEL = "SPLIT_OTHER";

export function sampleThreadImportance(
  labels: readonly string[],
): { important: boolean; other: boolean } | undefined {
  if (!labels.includes(INBOX_LABEL)) return undefined;
  if (labels.includes(SAMPLE_SPLIT_IMPORTANT_LABEL))
    return { important: true, other: false };
  if (labels.includes(SAMPLE_SPLIT_OTHER_LABEL))
    return { important: false, other: true };
  return undefined;
}

/**
 * The label changes that move a conversation between the two splits. The split
 * rule keys on the personal and social categories, so Important adds the
 * personal category and Other removes it and adds the social category, which
 * the rule excludes outright. The inverse restores exactly what the thread had.
 */
export function importanceMove(
  labels: readonly string[],
  destination: "important" | "other",
): { forward: MoveLabelDelta; inverse: MoveLabelDelta } {
  const has = (label: string) => labels.includes(label);
  const forward: MoveLabelDelta =
    destination === "important"
      ? {
          addLabelIds: [PERSONAL_CATEGORY_LABEL],
          removeLabelIds: [SOCIAL_CATEGORY_LABEL],
        }
      : {
          addLabelIds: [SOCIAL_CATEGORY_LABEL],
          removeLabelIds: [PERSONAL_CATEGORY_LABEL],
        };
  return {
    forward,
    inverse: {
      addLabelIds: forward.removeLabelIds.filter(has),
      removeLabelIds: forward.addLabelIds.filter((label) => !has(label)),
    },
  };
}
