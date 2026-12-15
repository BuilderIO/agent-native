import { useT } from "@agent-native/core/client/i18n";
import { findCommentMentions } from "@agent-native/core/review/plain-text";
import type { ReviewMention } from "@agent-native/core/review/types";
import {
  ReviewCommentComposer,
  type ReviewMentionOption,
} from "@agent-native/toolkit/app/review";
import { useMemo, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type {
  CommentMention,
  CommentMentionDisplay,
} from "../../../shared/comment-mentions";
import type { MentionMember } from "../../hooks/use-mention-members";

const NO_MEMBERS: readonly MentionMember[] = [];
const NO_MENTIONS: readonly ReviewMention[] = [];

export function mentionLabel(member: MentionMember): string {
  return member.name?.trim() || member.email.split("@")[0] || member.email;
}

export function clipCommentMentions(
  text: string,
  mentions: readonly ReviewMention[],
): CommentMention[] {
  const picked = new Map<string, CommentMention>();
  const withEmail = mentions.filter((mention) => mention.email?.trim());
  for (const { mention, inline } of findCommentMentions(text, withEmail)) {
    const email = mention.email?.trim();
    if (inline || !email || picked.has(email.toLowerCase())) continue;
    picked.set(email.toLowerCase(), { email, name: mention.label });
  }
  return [...picked.values()];
}

export function clipReviewMentions(
  mentions: readonly (CommentMention | CommentMentionDisplay)[] | undefined,
): ReviewMention[] {
  return (mentions ?? []).map((mention) =>
    "email" in mention
      ? { label: mention.name, email: mention.email }
      : { label: mention.name },
  );
}

export interface ClipCommentBoxProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  commentLabel: string;
  ariaLabel?: string | undefined;
  mentions?: readonly ReviewMention[] | undefined;
  onMentionsChange?: ((mentions: ReviewMention[]) => void) | undefined;
  members?: readonly MentionMember[] | undefined;
  variant?: "expanded" | "reply";
  showCommentTools?: boolean;
  toolsEnd?: ReactNode;
  autoFocus?: boolean;
  submitting?: boolean;
  submitDisabled?: boolean;
  onEscape?: (() => void) | undefined;
  className?: string | undefined;
}

export function ClipCommentBox({
  value,
  onChange,
  onSubmit,
  placeholder,
  commentLabel,
  ariaLabel = placeholder,
  mentions = NO_MENTIONS,
  onMentionsChange,
  members = NO_MEMBERS,
  variant = "expanded",
  showCommentTools = true,
  toolsEnd,
  autoFocus = false,
  submitting = false,
  submitDisabled = false,
  onEscape,
  className,
}: ClipCommentBoxProps) {
  const t = useT();
  const mentionOptions = useMemo<ReviewMentionOption[]>(
    () =>
      onMentionsChange
        ? members.map((member) => ({
            label: mentionLabel(member),
            email: member.email,
          }))
        : [],
    [members, onMentionsChange],
  );
  return (
    <ReviewCommentComposer
      variant={variant}
      value={value}
      onChange={onChange}
      mentions={mentions}
      onMentionsChange={onMentionsChange}
      mentionOptions={mentionOptions}
      showCommentTools={showCommentTools}
      commentToolsEnd={toolsEnd}
      emojiLabel={t("commentsPanel.addEmoji")}
      mentionLabel={t("commentsPanel.mention")}
      noMentionsLabel={t("commentsPanel.noMatchingMembers")}
      formatLabels={{
        toolbar: t("commentsPanel.format.toolbar"),
        bold: t("commentsPanel.format.bold"),
        italic: t("commentsPanel.format.italic"),
        strike: t("commentsPanel.format.strike"),
        code: t("commentsPanel.format.code"),
        link: t("commentsPanel.format.link"),
        linkField: t("commentsPanel.format.linkField"),
        linkPlaceholder: t("commentsPanel.format.linkPlaceholder"),
        applyLink: t("commentsPanel.format.applyLink"),
        removeLink: t("commentsPanel.format.removeLink"),
      }}
      autoFocus={autoFocus}
      submitDisabled={submitDisabled}
      submittingTarget={submitting ? "human" : null}
      onSubmit={() => onSubmit()}
      commentLabel={commentLabel}
      placeholder={placeholder}
      onEscape={onEscape}
      textareaProps={{ "aria-label": ariaLabel }}
      className={cn("min-w-0 max-sm:[&_[role=textbox]]:text-base", className)}
    />
  );
}
