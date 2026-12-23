import { useT } from "@agent-native/core/client/i18n";
import { NodeViewWrapper } from "@tiptap/react";
import type { ReactNode } from "react";

export function WorkingCopyMediaPlaceholder({
  icon,
  label,
}: {
  icon: ReactNode;
  label?: string | undefined;
}) {
  const t = useT();
  const message = label ?? t("localFiles.workingCopyLocalMediaHidden");
  return (
    <NodeViewWrapper
      className="media-block-wrapper"
      data-drag-handle
      data-working-copy-media-hidden
    >
      <div
        className="media-empty-block__trigger media-empty-block__trigger--static"
        role="img"
        aria-label={message}
        contentEditable={false}
      >
        {icon}
        <span>{message}</span>
      </div>
    </NodeViewWrapper>
  );
}
