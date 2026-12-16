import {
  COMMENT_DOC_MENTION,
  commentDocToMarkdown,
  commentMarkdownToDoc,
  type CommentDocNode,
} from "@agent-native/core/review/markdown";
import { findCommentMentions } from "@agent-native/core/review/plain-text";
import type { ReviewMention } from "@agent-native/core/review/types";
import type { JSONContent } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export const REVIEW_MENTION_NODE_NAME = COMMENT_DOC_MENTION;

export function reviewMentionLeafText(node: ProseMirrorNode): string {
  return `@${node.attrs.label}`;
}

/**
 * The comment the editor holds, as the Markdown it saves: lines, lists,
 * quotes, code and formatting, each mention chip written as `@label`.
 */
export function serializeReviewComposerDoc(
  doc: ProseMirrorNode,
  source = false,
): string {
  const content = withMentionBoundaries(doc.toJSON());
  if (!source) return commentDocToMarkdown(content);
  return (content.content ?? [])
    .map((line) =>
      (line.content ?? [])
        .map((child) => {
          if (child.type !== REVIEW_MENTION_NODE_NAME) return child.text ?? "";
          if (!child.attrs?.mailto) return `@${String(child.attrs?.label)}`;
          return commentDocToMarkdown({
            type: "doc",
            content: [{ type: "paragraph", content: [child] }],
          });
        })
        .join(""),
    )
    .join("\n");
}

function withMentionBoundaries(content: CommentDocNode): CommentDocNode {
  const visit = (node: CommentDocNode) => {
    const children = node.content;
    if (!children) return;
    const separated: CommentDocNode[] = [];
    for (const [index, child] of children.entries()) {
      const previous = index > 0 ? children[index - 1] : undefined;
      if (
        child.type === REVIEW_MENTION_NODE_NAME &&
        previous?.type === REVIEW_MENTION_NODE_NAME
      )
        separated.push({ type: "text", text: " " });
      separated.push(child);
      if (
        child.type === REVIEW_MENTION_NODE_NAME &&
        previous?.type === "text" &&
        previous.text &&
        /[\p{L}\p{M}\p{N}_]$/u.test(previous.text)
      ) {
        previous.text += " ";
      }
      const next = children.at(index + 1);
      if (
        child.type === REVIEW_MENTION_NODE_NAME &&
        next?.type === "text" &&
        next.text !== undefined &&
        /^[\p{L}\p{M}\p{N}_]/u.test(next.text)
      ) {
        next.text = ` ${next.text}`;
      }
      visit(child);
    }
    node.content = separated;
  };
  visit(content);
  return content;
}

/**
 * The editor's document for a comment's Markdown, opened the way the comment
 * shows. A stored `@label` becomes a chip only as a whole word (longest name
 * first), so `@Sam` is not read inside `@Samantha`; anything else stays text.
 */
export function parseReviewComposerText(
  text: string,
  mentions: readonly ReviewMention[],
  source = false,
): JSONContent {
  if (!source) return commentMarkdownToDoc(text, mentions);
  let line: JSONContent[] = [];
  const content: JSONContent[] = [{ type: "paragraph", content: line }];
  const append = (part: string) => {
    for (const [index, value] of part.split("\n").entries()) {
      if (index) {
        line = [];
        content.push({ type: "paragraph", content: line });
      }
      if (value) line.push({ type: "text", text: value });
    }
  };
  let offset = 0;
  for (const found of findCommentMentions(text, mentions)) {
    if (found.inline || found.at < offset) continue;
    append(text.slice(offset, found.at));
    const { label, email, id } = found.mention;
    line.push({
      type: REVIEW_MENTION_NODE_NAME,
      attrs: { label, email: email ?? null, id: id ?? null },
    });
    offset = found.at + found.source.length;
  }
  append(text.slice(offset));
  return { type: "doc", content };
}

export function needsMarkdownSource(
  text: string,
  mentions: readonly ReviewMention[],
) {
  return commentDocToMarkdown(commentMarkdownToDoc(text, mentions)) !== text;
}
