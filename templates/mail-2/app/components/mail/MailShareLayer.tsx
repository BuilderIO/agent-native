import { lazy, Suspense, useEffect, useRef, useState } from "react";

import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { useMailShare } from "./use-mail-share";

const ShareConversationDialog = lazy(() =>
  import("./ShareConversationDialog").then((module) => ({
    default: module.ShareConversationDialog,
  })),
);

/** Dispatched by the palette (which unmounts as it closes) to open the dialog. */
export const SHARE_CONVERSATION_EVENT = "mail:share-conversation";

/**
 * The share dialog and its Cmd/Ctrl+S shortcut. The palette region is mounted
 * only while the palette is open, so the dialog lives here, always mounted, and
 * the palette asks for it with an event.
 */
export function MailShareLayer({
  enabled,
  accountEmail,
  openThreadId,
  composeOpen,
  onNotice,
}: {
  /** True for a connected mailbox, the only source with real conversations. */
  enabled: boolean;
  accountEmail: string | null | undefined;
  /** The conversation open in the reading pane, if any. */
  openThreadId: string | null;
  composeOpen: boolean;
  onNotice?: ((message: string) => void) | undefined;
}) {
  const [threadId, setThreadId] = useState<string | null>(null);
  useEffect(() => setThreadId(null), [accountEmail]);
  useEffect(() => {
    if (!enabled) return;
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ threadId?: string } | null>)
        .detail;
      if (detail?.threadId) setThreadId(detail.threadId);
    };
    window.addEventListener(SHARE_CONVERSATION_EVENT, onOpen);
    return () => window.removeEventListener(SHARE_CONVERSATION_EVENT, onOpen);
  }, [enabled]);

  // Cmd/Ctrl+S in an open conversation opens the dialog; pressed again inside
  // it, the dialog copies the link (the Copy Link to Shared Conversation chord).
  const shortcutThreadRef = useRef<string | null>(null);
  shortcutThreadRef.current =
    enabled && accountEmail && !composeOpen ? openThreadId : null;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (info.overlayOpen) return;
      const target = shortcutThreadRef.current;
      if (!target) return;
      const mac = navigator.platform.includes("Mac");
      const primary = mac
        ? event.metaKey && !event.ctrlKey
        : event.ctrlKey && !event.metaKey;
      if (
        !primary ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "s" ||
        event.defaultPrevented
      )
        return;
      const source = event.target;
      if (
        source instanceof HTMLElement &&
        (source.isContentEditable ||
          /^(input|textarea|select)$/i.test(source.tagName))
      )
        return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      setThreadId(target);
    };
    return registerKeyHandler(onKeyDown);
  }, []);

  if (!enabled || threadId === null) return null;
  return (
    <Suspense fallback={null}>
      <ThreadShareDialog
        accountEmail={accountEmail}
        threadId={threadId}
        onClose={() => setThreadId(null)}
        onNotice={onNotice}
      />
    </Suspense>
  );
}

// Mounted only while the dialog is open, so the share query never runs for a
// workspace nobody is sharing from.
function ThreadShareDialog({
  accountEmail,
  threadId,
  onClose,
  onNotice,
}: {
  accountEmail: string | null | undefined;
  threadId: string;
  onClose: () => void;
  onNotice?: ((message: string) => void) | undefined;
}) {
  const share = useMailShare({ kind: "thread", accountEmail, threadId });
  return (
    <ShareConversationDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      kind="thread"
      state={share.state}
      busy={share.busy}
      onShare={share.share}
      onStop={share.stop}
      onRetry={share.refresh}
      {...(onNotice ? { onNotice } : {})}
    />
  );
}
