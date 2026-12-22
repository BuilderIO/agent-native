import { useT } from "@agent-native/core/client/i18n";
import type { ContentDatabaseItem } from "@shared/api";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { PropertyUrlLink } from "../DocumentProperties";
import {
  GitHubWriteBackNote,
  type GitHubWriteBackNoteInfo,
} from "../GitHubWriteBackNote";

const NOTE_LABEL_KEYS = {
  waiting: "editor.githubWriteBackWaiting",
  refused: "editor.githubWriteBackRefused",
} as const satisfies Record<GitHubWriteBackNoteInfo["reason"], string>;

export function DatabaseRowGitHubWriteBack({
  item,
}: {
  item: ContentDatabaseItem;
}) {
  const t = useT();
  const { pullRequest, note } = item.document.source?.githubWriteBack ?? {};
  if (!pullRequest && !note) return null;
  const noteLabel = note ? t(NOTE_LABEL_KEYS[note.reason]) : "";
  return (
    <span
      className="flex min-w-0 flex-wrap items-center gap-x-1 text-xs text-muted-foreground"
      data-database-row-github=""
    >
      {pullRequest ? (
        <PropertyUrlLink
          href={pullRequest.url}
          className="min-w-0 px-1 leading-6 break-words hover:text-foreground"
        >
          {t("editor.githubWriteBackInPullRequest", {
            number: pullRequest.number,
          })}
        </PropertyUrlLink>
      ) : null}
      {note ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="min-w-0 rounded-sm px-1 text-start leading-6 break-words underline decoration-dotted underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              aria-label={`${noteLabel}: ${item.document.title || "Untitled"}`}
              onClick={(event) => event.stopPropagation()}
            >
              {noteLabel}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-80 text-xs break-words"
            aria-label={noteLabel}
          >
            <GitHubWriteBackNote note={note} />
          </PopoverContent>
        </Popover>
      ) : null}
    </span>
  );
}
