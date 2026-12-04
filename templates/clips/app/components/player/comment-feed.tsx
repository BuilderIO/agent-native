import { useT } from "@agent-native/core/client/i18n";
import type { ReviewMention } from "@agent-native/core/review/types";

import type { MentionMember } from "../../hooks/use-mention-members";
import { ClipCommentBox } from "./clip-comment-box";

export interface CommentSubmissionWidgetProps {
  draft: string;
  onDraftChange: (value: string) => void;
  mentions: readonly ReviewMention[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  members: readonly MentionMember[];
  onSubmit: () => void;
}

export function CommentSubmissionWidget({
  draft,
  onDraftChange,
  mentions,
  onMentionsChange,
  members,
  onSubmit,
}: CommentSubmissionWidgetProps) {
  const t = useT();

  return (
    <div className="comment-widget-shadow w-full px-2.5 py-3">
      <ClipCommentBox
        value={draft}
        onChange={onDraftChange}
        mentions={mentions}
        onMentionsChange={onMentionsChange}
        members={members}
        onSubmit={onSubmit}
        placeholder={t("commentsPanel.leaveComment")}
        commentLabel={t("commentsPanel.commentButton")}
      />
    </div>
  );
}
