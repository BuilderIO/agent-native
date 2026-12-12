import {
  ReviewAuthorAvatar,
  type ReviewAgentKind,
} from "@agent-native/toolkit/app/review";
import {
  CommentPin,
  CommentPinAvatar,
  CommentPinCount,
} from "@agent-native/toolkit/ui/base-ui/comment-pin";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { CheckCircledIcon } from "@radix-ui/react-icons";
import type { ComponentPropsWithRef } from "react";

export interface ReviewPinAuthor {
  name?: string | null;
  email?: string | null;
  agent?: { kind: ReviewAgentKind } | null;
}

export const MAX_REVIEW_PIN_AUTHORS = 3;

export function ReviewPinBadge({
  authors,
  count,
  selected = false,
  resolved = false,
  unread = false,
  pending = false,
  peeking = false,
  ariaLabel,
  className,
  ...buttonProps
}: {
  authors: ReviewPinAuthor[];
  // Total comments in the thread. A count of one is implied by the avatar.
  count?: number;
  selected?: boolean;
  resolved?: boolean;
  unread?: boolean | undefined;
  pending?: boolean;
  peeking?: boolean;
  ariaLabel: string;
  className?: string;
} & Omit<ComponentPropsWithRef<"button">, "children" | "color">) {
  const shownAuthors = uniqueReviewPinAuthors(authors).slice(
    0,
    MAX_REVIEW_PIN_AUTHORS,
  );
  const showCount = count !== undefined && count > 1;
  return (
    <CommentPin
      aria-label={ariaLabel}
      unread={unread}
      selected={selected}
      resolved={resolved}
      peeking={peeking}
      className={className}
      {...buttonProps}
    >
      {pending ? (
        <Spinner />
      ) : (
        shownAuthors.map((author, index) => (
          <CommentPinAvatar key={authorKey(author) ?? index}>
            <ReviewAuthorAvatar
              name={author.name?.trim() || author.email?.trim() || ""}
              email={author.email}
              agent={author.agent}
              size={24}
              decorative
            />
          </CommentPinAvatar>
        ))
      )}
      {showCount && !pending ? (
        <CommentPinCount>{count}</CommentPinCount>
      ) : null}
      {resolved && !pending ? (
        <CheckCircledIcon aria-hidden="true" data-review-pin-resolved-check />
      ) : null}
    </CommentPin>
  );
}

export function uniqueReviewPinAuthors(
  authors: ReviewPinAuthor[],
): ReviewPinAuthor[] {
  const seen = new Set<string>();
  return authors.filter((author, index) => {
    const key = authorKey(author) ?? `index:${index}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// An agent's comments carry its owner's email, so two agents of one owner share
// it; an agent is told apart by its name.
function authorKey(author: ReviewPinAuthor): string | null {
  const name = author.name?.trim().toLowerCase();
  if (author.agent) return `agent:${name || author.agent.kind}`;
  const identity = author.email?.trim().toLowerCase() || name;
  return identity ? `person:${identity}` : null;
}
