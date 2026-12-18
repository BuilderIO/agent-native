import type { Icon } from "@tabler/icons-react";
import { NodeViewWrapper } from "@tiptap/react";

/**
 * The placeholder a page shown in a chat draws for audio or video it can't
 * load, matching the one a picture shows.
 */
export function BrokenMedia({
  icon: MediaIcon,
  label,
}: {
  icon: Icon;
  label: string;
}) {
  return (
    <NodeViewWrapper className="media-block-wrapper" data-drag-handle>
      <div className="media-block">
        <div className="media-block__broken" role="img" aria-label={label}>
          <MediaIcon className="media-block__broken-icon" aria-hidden />
          <div className="media-block__broken-copy">
            <span className="media-block__broken-title">{label}</span>
          </div>
        </div>
      </div>
    </NodeViewWrapper>
  );
}
