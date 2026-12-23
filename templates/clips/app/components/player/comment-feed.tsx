import { useT } from "@agent-native/core/client/i18n";
import type { ReviewMention } from "@agent-native/core/review/types";

import type { MentionMember } from "../../hooks/use-mention-members";
import { ClipCommentBox, type ClipImageDraft } from "./clip-comment-box";

export interface CommentSubmissionWidgetProps {
  imageDraft?: ClipImageDraft | undefined;
  draft: string;
  onDraftChange: (value: string) => void;
  mentions: readonly ReviewMention[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  members: readonly MentionMember[];
  onSubmit: () => void;
}

export function CommentSubmissionWidget({
  imageDraft,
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
        imageDraft={imageDraft}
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
