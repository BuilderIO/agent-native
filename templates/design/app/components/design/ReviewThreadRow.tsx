import { useFormatters, useT } from "@agent-native/core/client/i18n";
import type { ReviewComment } from "@agent-native/core/review";
import {
  CommentBody,
  formatReviewCommentRelativeTime,
  resolveReviewAgent,
  ReviewAuthorAvatar,
  type ReviewThread,
} from "@agent-native/toolkit/app/review";
import { AvatarGroup } from "@agent-native/toolkit/ui/base-ui/avatar";
import {
  ThreadRow,
  ThreadRowBody,
  ThreadRowFooter,
  ThreadRowHeader,
  ThreadRowIndicator,
  ThreadRowMedia,
  ThreadRowMeta,
} from "@agent-native/toolkit/ui/base-ui/thread-row";
import { CheckCircledIcon } from "@radix-ui/react-icons";

export interface ReviewThreadRowProps {
  thread: ReviewThread;
  unread: boolean;
  active: boolean;
  pageName?: string | null | undefined;
  onSelect: (thread: ReviewThread) => void;
}

const MAX_AVATARS = 3;

export function ReviewThreadRow({
  thread,
  unread,
  active,
  pageName,
  onSelect,
}: ReviewThreadRowProps) {
  const t = useT();
  const formatters = useFormatters();
  const { root, replies } = thread;
  const resolved = root.status === "resolved";
  const rootAuthor = authorOf(root, t);
  const participants = uniqueAuthors([root, ...replies], t).slice(
    0,
    MAX_AVATARS,
  );
  const lastReply =
    replies.length > 0 ? replies[replies.length - 1] : undefined;
  const screenReaderName = [
    rootAuthor.name,
    unread ? t("review.unread") : null,
    resolved ? t("review.resolved") : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" ");

  return (
    <ThreadRow
      onClick={() => onSelect(thread)}
      selected={active}
      unread={unread}
      data-review-thread-row
      data-review-thread-id={root.threadId}
      data-review-thread-unread={unread ? "true" : undefined}
      aria-current={active ? "true" : undefined}
    >
      <span className="sr-only">{screenReaderName}</span>
      <ThreadRowHeader>
        <ThreadRowMedia>
          <AvatarGroup aria-hidden="true">
            {participants.map((author) => (
              <ReviewAuthorAvatar
                key={author.key}
                name={author.name}
                email={author.email}
                agent={author.agent}
                size={20}
                decorative
              />
            ))}
          </AvatarGroup>
        </ThreadRowMedia>
        {resolved || unread ? (
          <ThreadRowIndicator dot={!resolved && unread}>
            {resolved ? <CheckCircledIcon aria-hidden="true" /> : null}
          </ThreadRowIndicator>
        ) : null}
      </ThreadRowHeader>
      <ThreadRowMeta>
        <span>{rootAuthor.name}</span>
        <time dateTime={root.createdAt}>
          {formatReviewCommentRelativeTime(root.createdAt, formatters)}
        </time>
        {pageName ? (
          <>
            <span aria-hidden="true">{"·"}</span>
            <span>{pageName}</span>
          </>
        ) : null}
      </ThreadRowMeta>
      <ThreadRowBody>
        <CommentBody compact body={root.body} mentions={root.mentions} />
      </ThreadRowBody>
      {lastReply ? (
        <ThreadRowFooter>
          <span>{t("review.repliesCount", { count: replies.length })}</span>{" "}
          {"·"} {authorOf(lastReply, t).name}{" "}
          {formatReviewCommentRelativeTime(lastReply.createdAt, formatters)}
        </ThreadRowFooter>
      ) : null}
    </ThreadRow>
  );
}

interface ThreadAuthor {
  key: string;
  name: string;
  email: string | null | undefined;
  agent: ReturnType<typeof resolveReviewAgent>;
}

function authorOf(
  comment: ReviewComment,
  t: ReturnType<typeof useT>,
): ThreadAuthor {
  const agent = resolveReviewAgent({
    createdBy: comment.createdBy,
    authorName: comment.authorName,
  });
  const name =
    comment.authorName?.trim() ||
    (agent ? null : comment.authorEmail?.trim()) ||
    (agent ? t("review.agentBadge") : t("review.reviewer"));
  return {
    key: `${agent ? "agent" : "person"}:${comment.authorEmail ?? name}`,
    name,
    email: comment.authorEmail,
    agent,
  };
}

function uniqueAuthors(
  comments: readonly ReviewComment[],
  t: ReturnType<typeof useT>,
): ThreadAuthor[] {
  const seen = new Map<string, ThreadAuthor>();
  for (const comment of comments) {
    const author = authorOf(comment, t);
    if (!seen.has(author.key)) seen.set(author.key, author);
  }
  return [...seen.values()];
}
