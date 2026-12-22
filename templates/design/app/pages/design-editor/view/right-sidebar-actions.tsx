import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ChatBubbleIcon } from "@radix-ui/react-icons";
import type { ReactElement } from "react";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";

export function renderRightSidebarActions({
  editorCore,
  editorHistory,
  renderPendingNodeRewriteControl,
  presenceControl,
  fusionAppControl,
  renderShareControl,
  localPreviewRow,
  commentsPanel,
  commentsInSheet,
  reviewUnreadCount,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  renderPendingNodeRewriteControl: (compact: boolean) => ReactElement | null;
  presenceControl: ReactElement | null;
  fusionAppControl?: ReactElement | null;
  renderShareControl: (dense: boolean) => ReactElement | null;
  localPreviewRow: ReactElement | null;
  commentsPanel: ReactElement | null;
  commentsInSheet: boolean;
  reviewUnreadCount: number;
}) {
  const { t, hostEmbeddedEditor } = editorCore;
  const {
    rightSidebarWidth,
    commentsPanelOpen,
    setCommentsPanelOpen,
    isMobileViewport,
  } = editorHistory;

  const rightToolbarCompact = isMobileViewport || rightSidebarWidth < 320;
  const hasUnreadComments = reviewUnreadCount > 0;
  const commentsLabel = t("designEditor.columnHead.comments");
  const unreadCommentsLabel = t("designEditor.columnHead.unreadComments");
  const commentsAccessibleName = hasUnreadComments
    ? `${commentsLabel}, ${unreadCommentsLabel}`
    : commentsLabel;

  const commentsOpen = commentsPanelOpen && !commentsInSheet;
  const commentsToggle = commentsPanel ? (
    <Popover
      open={commentsOpen}
      onOpenChange={(open) => setCommentsPanelOpen(open)}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  type="button"
                  variant={commentsOpen ? "soft" : "ghost"}
                  color="gray"
                  size="md"
                  data-design-comments-toggle
                  aria-label={commentsAccessibleName}
                  className="relative shrink-0"
                />
              }
            />
          }
        >
          <ChatBubbleIcon aria-hidden="true" />
          {hasUnreadComments ? (
            <Badge
              dot
              color="accent"
              aria-hidden="true"
              data-design-comments-unread-dot
              className="absolute end-px top-px"
            />
          ) : null}
        </TooltipTrigger>
        <TooltipPopup>{commentsLabel}</TooltipPopup>
      </Tooltip>
      <PopoverPopup
        padding="none"
        align="end"
        width={360}
        data-design-comments-panel
        aria-label={commentsLabel}
        initialFocus={focusFirstCommentThread}
        className="flex h-89.5 max-h-[var(--available-height)] flex-col overflow-hidden"
      >
        {commentsPanel}
      </PopoverPopup>
    </Popover>
  ) : null;
  return (
    <div
      data-design-chrome-region="right-toolbar"
      className="shrink-0 bg-surface-nav"
    >
      <div
        data-design-chrome-region="right-toolbar-actions"
        className="flex h-12 min-w-0 items-center gap-1 ps-2 pe-2"
      >
        {hostEmbeddedEditor ? null : presenceControl}

        <div className="ms-auto flex min-w-0 shrink-0 items-center gap-2">
          {renderPendingNodeRewriteControl(rightToolbarCompact)}
          {commentsToggle}
          {fusionAppControl}
          {renderShareControl(true)}
        </div>
      </div>

      {localPreviewRow ? (
        <div className="min-w-0 px-2 pb-1">{localPreviewRow}</div>
      ) : null}
    </div>
  );
}

function focusFirstCommentThread(): HTMLElement | boolean {
  const popup = document.querySelector<HTMLElement>(
    "[data-design-comments-panel]",
  );
  return (
    popup?.querySelector<HTMLElement>("[data-review-thread-row]") ??
    popup ??
    false
  );
}
