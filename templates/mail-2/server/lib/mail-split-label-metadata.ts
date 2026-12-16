import type { MailLabelReference } from "../../shared/mail-local-types.js";

const INTERNAL_AI_LABEL_NAME = /^\[[^\]]+\]\/AI\//i;

export function projectMailSplitLabelMetadata(
  labels: readonly MailLabelReference[],
  internalAutoLabelIds: ReadonlySet<string>,
): MailLabelReference[] {
  return labels.map((label) => ({
    ...label,
    hidden:
      internalAutoLabelIds.has(label.id) ||
      INTERNAL_AI_LABEL_NAME.test(label.name),
  }));
}
