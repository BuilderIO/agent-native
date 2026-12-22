import { useT } from "@agent-native/core/client/i18n";
import type { DocumentSourceInfo } from "@shared/api";

export type GitHubWriteBackNoteInfo = NonNullable<
  NonNullable<DocumentSourceInfo["githubWriteBack"]>["note"]
>;

const NOTE_KEYS = {
  waiting: "editor.githubWriteBackWaitingReason",
  refused: "editor.githubWriteBackRefusedReason",
} as const satisfies Record<GitHubWriteBackNoteInfo["reason"], string>;

export function GitHubWriteBackNote({
  note,
}: {
  note: GitHubWriteBackNoteInfo;
}) {
  const t = useT();
  return (
    <>
      {t(NOTE_KEYS[note.reason])} <bdi lang="en">{note.message}</bdi>
      {note.line === undefined
        ? null
        : ` ${t("editor.githubWriteBackLine", { line: note.line })}`}
    </>
  );
}
