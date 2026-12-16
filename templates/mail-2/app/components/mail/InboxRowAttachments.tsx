import {
  IconChevronLeft,
  IconChevronRight,
  IconFile,
  IconFileTypePdf,
  IconPhoto,
} from "@tabler/icons-react";
import { useLayoutEffect, useRef, useState } from "react";

import type { InboxAttachmentMetadata } from "../../../shared/inbox-threads";
import {
  ATTACHMENT_CARD_GUTTER,
  ATTACHMENT_CARD_WIDTH,
  ATTACHMENT_STRIP_START,
  attachmentStripBack,
  attachmentStripCanGoBack,
  attachmentStripCanGoForward,
  attachmentStripForward,
} from "./inbox-row-attachments";

function AttachmentIcon({ mimeType }: { mimeType?: string | null }) {
  if (mimeType?.startsWith("image/"))
    return <IconPhoto aria-hidden="true" className="size-4" />;
  if (mimeType === "application/pdf")
    return <IconFileTypePdf aria-hidden="true" className="size-4" />;
  return <IconFile aria-hidden="true" className="size-4" />;
}

export function InboxRowAttachments({
  attachments,
  showArrows,
  previousLabel,
  nextLabel,
  onOpen,
}: {
  attachments: InboxAttachmentMetadata[];
  showArrows: boolean;
  previousLabel: string;
  nextLabel: string;
  onOpen: () => void;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [strip, setStrip] = useState(ATTACHMENT_STRIP_START);
  const [widths, setWidths] = useState({ outer: 0, inner: 0 });

  useLayoutEffect(() => {
    const outer = outerRef.current?.offsetWidth ?? 0;
    const inner = innerRef.current?.offsetWidth ?? 0;
    setWidths((current) =>
      current.outer === outer && current.inner === inner
        ? current
        : { outer, inner },
    );
  });

  const canBack = showArrows && attachmentStripCanGoBack(strip);
  const canForward =
    showArrows &&
    attachmentStripCanGoForward(strip, widths.outer, widths.inner);

  return (
    <div
      className="mail-row-attachments"
      ref={outerRef}
      data-more-before={canBack ? "true" : undefined}
    >
      <div
        className="mail-row-attachments-inner"
        ref={innerRef}
        style={
          strip.offset > 0
            ? { transform: `translate3d(-${strip.offset}px, 0, 0)` }
            : undefined
        }
      >
        {attachments.map((attachment, index) => (
          <button
            key={`${attachment.filename}-${index}`}
            type="button"
            className="mail-row-attachment-card"
            style={{
              width: ATTACHMENT_CARD_WIDTH,
              marginRight: ATTACHMENT_CARD_GUTTER,
            }}
            title={attachment.filename}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey) return;
              event.stopPropagation();
              onOpen();
            }}
          >
            <AttachmentIcon
              {...(attachment.mimeType !== undefined
                ? { mimeType: attachment.mimeType }
                : {})}
            />
            <span className="truncate">{attachment.filename}</span>
          </button>
        ))}
      </div>
      {canBack ? (
        <button
          type="button"
          aria-label={previousLabel}
          className="mail-row-attachments-arrow"
          data-side="left"
          onClick={(event) => {
            event.stopPropagation();
            setStrip(attachmentStripBack(strip, widths.outer));
          }}
        >
          <IconChevronLeft aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      {canForward ? (
        <button
          type="button"
          aria-label={nextLabel}
          className="mail-row-attachments-arrow"
          data-side="right"
          onClick={(event) => {
            event.stopPropagation();
            setStrip(attachmentStripForward(strip, widths.outer, widths.inner));
          }}
        >
          <IconChevronRight aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
