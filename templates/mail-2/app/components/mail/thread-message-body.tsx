import { FALLBACK_READER_LOCALE } from "@agent-native/toolkit/app/shared/reader-locale";
import { Fragment, memo, type ReactNode } from "react";

import {
  formatDetectedMessageDate,
  segmentMessageDates,
} from "./message-date-detection";

export interface ThreadMessageBodyHighlightRange {
  start: number;
  end: number;
}

export interface ThreadMessageBodyProps {
  text: string;
  /** The message's own timestamp, used to resolve relative date phrases. */
  anchorDate?: Date | string | number | undefined;
  /** The reader's locale for detected-date titles. */
  locale?: string;
  /** Optional character range to highlight verbatim in the message body. */
  highlightRange?: ThreadMessageBodyHighlightRange | undefined;
}

const HAS_MARKDOWN_RE = /(^|\n)#{1,6} +\S|\*\*[^*\n]+\*\*/;
const INLINE_TOKEN_RE = /(\*\*[^*\n]+\*\*|`[^`\n]+`)/g;
const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.+)$/;
const QUOTED_LINE_RE = /^\s*>/;
const CRLF_RE = /\r\n?/g;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const DETAILS_TAG_RE = /<\/?(?:details|summary)(?:\s[^>]*)?>/gi;

function anchorKey(anchorDate: Date | string | number | undefined) {
  return anchorDate instanceof Date ? anchorDate.getTime() : anchorDate;
}

function areThreadMessageBodyPropsEqual(
  prev: ThreadMessageBodyProps,
  next: ThreadMessageBodyProps,
): boolean {
  return (
    prev.text === next.text &&
    prev.locale === next.locale &&
    prev.highlightRange?.start === next.highlightRange?.start &&
    prev.highlightRange?.end === next.highlightRange?.end &&
    Object.is(anchorKey(prev.anchorDate), anchorKey(next.anchorDate))
  );
}

function resolveAnchorDate(
  anchorDate: Date | string | number | undefined,
): Date | undefined {
  if (anchorDate === undefined) return undefined;
  return anchorDate instanceof Date ? anchorDate : new Date(anchorDate);
}

function dateNodes(
  text: string,
  anchorDate: Date | undefined,
  locale: string,
): ReactNode {
  const segments = segmentMessageDates(text, anchorDate);
  if (segments.length === 1 && segments[0]?.kind === "text") return text;
  return segments.map((segment, index) => {
    if (segment.kind !== "date") {
      return <Fragment key={index}>{segment.text}</Fragment>;
    }
    return (
      <time
        className="mail-detected-date"
        data-message-date={segment.isoDate ?? undefined}
        dateTime={segment.isoDate ?? undefined}
        key={index}
        title={
          segment.date
            ? formatDetectedMessageDate(segment.date, locale)
            : undefined
        }
      >
        {segment.text}
      </time>
    );
  });
}

function inlineText(
  line: string,
  anchorDate: Date | undefined,
  quoted: boolean,
  locale: string,
) {
  return line.split(INLINE_TOKEN_RE).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      const inner = part.slice(2, -2);
      return (
        <strong key={index}>
          {quoted ? inner : dateNodes(inner, anchorDate, locale)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return (
      <Fragment key={index}>
        {quoted ? part : dateNodes(part, anchorDate, locale)}
      </Fragment>
    );
  });
}

function renderHighlightedPlainText(
  text: string,
  anchorDate: Date | undefined,
  locale: string,
  highlightRange: ThreadMessageBodyHighlightRange | undefined,
): ReactNode {
  if (
    !highlightRange ||
    highlightRange.start < 0 ||
    highlightRange.end <= highlightRange.start ||
    highlightRange.start >= text.length
  ) {
    return <>{dateNodes(text, anchorDate, locale)}</>;
  }
  const start = Math.max(0, Math.min(text.length, highlightRange.start));
  const end = Math.max(start, Math.min(text.length, highlightRange.end));
  if (end <= start) return <>{dateNodes(text, anchorDate, locale)}</>;
  const before = text.slice(0, start);
  const match = text.slice(start, end);
  const after = text.slice(end);
  return (
    <>
      {before ? dateNodes(before, anchorDate, locale) : null}
      <mark
        className="mail-question-source-highlight"
        data-question-source-active="true"
      >
        {dateNodes(match, anchorDate, locale)}
      </mark>
      {after ? dateNodes(after, anchorDate, locale) : null}
    </>
  );
}

function ThreadMessageBodyImpl({
  text,
  anchorDate,
  locale = FALLBACK_READER_LOCALE,
  highlightRange,
}: ThreadMessageBodyProps) {
  const resolvedAnchor = resolveAnchorDate(anchorDate);
  if (!HAS_MARKDOWN_RE.test(text))
    return renderHighlightedPlainText(
      text,
      resolvedAnchor,
      locale,
      highlightRange,
    );
  const lines = text
    .replace(CRLF_RE, "\n")
    .replace(HTML_COMMENT_RE, "")
    .replace(DETAILS_TAG_RE, "")
    .split("\n");
  return lines.map((line, index) => {
    const heading = HEADING_RE.exec(line);
    if (heading)
      return (
        <div className="mail-message-markdown-heading" key={index}>
          {inlineText(heading[2] ?? "", resolvedAnchor, false, locale)}
        </div>
      );
    const quoted = QUOTED_LINE_RE.test(line);
    return (
      <Fragment key={index}>
        {inlineText(line, resolvedAnchor, quoted, locale)}
        {index < lines.length - 1 ? "\n" : null}
      </Fragment>
    );
  });
}

export const ThreadMessageBody = memo(
  ThreadMessageBodyImpl,
  areThreadMessageBodyPropsEqual,
);
ThreadMessageBody.displayName = "ThreadMessageBody";
