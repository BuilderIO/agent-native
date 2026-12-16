import { useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { IconCheck, IconCopy, IconShare } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { useKeyContext } from "../../lib/key-dispatcher";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { resolveShareParticipants } from "./share-participants";
import {
  absoluteShareUrl,
  type MailShareLink,
  type MailShareState,
} from "./use-mail-share";

export type ShareConversationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A draft share also shares the conversation it replies to. */
  kind: "thread" | "draft";
  standaloneDraft?: boolean;
  state: MailShareState;
  busy: boolean;
  /** Creates the link when there is none, then returns it. */
  onShare: (participants?: string[]) => Promise<{
    token: string;
    path: string;
    url: string;
  }>;
  onStop: () => Promise<void>;
  /** Reads the share state again after it could not be loaded. */
  onRetry: () => Promise<unknown> | void;
  /** Confirms a finished step in the workspace notification slot. */
  onNotice?: (message: string) => void;
  /** Opens straight on the stop-sharing confirmation; Cancel then closes. */
  confirmStopOnOpen?: boolean;
};

export function ShareConversationDialog({
  open,
  onOpenChange,
  kind,
  standaloneDraft = false,
  state,
  busy,
  onShare,
  onStop,
  onRetry,
  onNotice,
  confirmStopOnOpen = false,
}: ShareConversationDialogProps) {
  const t = useT();
  const [confirmingStop, setConfirmingStop] = useState(
    open && confirmStopOnOpen,
  );
  const [copied, setCopied] = useState(false);
  const [participantQuery, setParticipantQuery] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const draft = kind === "draft";
  // The link the share just returned. It outranks the state read, which can
  // fail after the share itself succeeded.
  const [madeLink, setMadeLink] = useState<MailShareLink | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);
  const sessionRef = useRef(0);
  const disabled = busy || submitting;
  useEffect(() => {
    if (!open) {
      sessionRef.current += 1;
      setConfirmingStop(false);
      setCopied(false);
      setParticipantQuery("");
      setFailure(null);
      setMadeLink(null);
      return;
    }
    if (confirmStopOnOpen) setConfirmingStop(true);
  }, [open, confirmStopOnOpen]);
  useEffect(() => {
    sessionRef.current += 1;
    setMadeLink(null);
    setCopied(false);
    setParticipantQuery("");
    setFailure(null);
  }, [kind]);
  const readPath =
    state.status === "shared"
      ? state.path
      : state.status === "private"
        ? null
        : undefined;
  const previousRead = useRef(readPath);
  useEffect(() => {
    if (readPath === undefined || readPath === previousRead.current) return;
    previousRead.current = readPath;
    if (madeLink && madeLink.path !== readPath) {
      setMadeLink(null);
      setCopied(false);
    }
  }, [readPath, madeLink]);
  const link = madeLink ?? (state.status === "shared" ? state : null);
  const loadFailed = state.status === "unavailable" && !link;
  const participants = resolveShareParticipants(participantQuery);

  const finishClose = () => {
    sessionRef.current += 1;
    setConfirmingStop(false);
    setCopied(false);
    setParticipantQuery("");
    setFailure(null);
    setMadeLink(null);
    onOpenChange(false);
  };

  const close = (next: boolean) => {
    if (!next) {
      if (inFlightRef.current || busy) return;
      finishClose();
      return;
    }
    onOpenChange(next);
  };

  const copyLink = async () => {
    if (inFlightRef.current || busy) return;
    const session = sessionRef.current;
    inFlightRef.current = true;
    setSubmitting(true);
    setCopied(false);
    setFailure(null);
    try {
      // Only reuse a conversation link created here, never a cached read.
      const made =
        madeLink && !draft && participants.length === 0
          ? madeLink
          : await onShare(participants);
      if (sessionRef.current !== session) return;
      setMadeLink(made);
      const copiedToClipboard = await writeClipboardText(
        absoluteShareUrl(made),
      );
      if (sessionRef.current !== session) return;
      if (!copiedToClipboard) {
        setFailure(t("mail.workspace.copyFailed"));
        return;
      }
      setCopied(true);
      onNotice?.(t("mail.workspace.sharing.linkCopiedToClipboard"));
    } catch {
      if (sessionRef.current !== session) return;
      setFailure(
        draft
          ? t("mail.workspace.sharing.shareDraftFailed")
          : t("mail.workspace.sharing.shareFailed"),
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const retryLoad = async () => {
    if (inFlightRef.current || busy) return;
    const session = sessionRef.current;
    inFlightRef.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await onRetry();
    } catch {
      if (sessionRef.current !== session) return;
      setFailure(t("mail.workspace.sharing.loadFailed"));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const stopSharing = async () => {
    if (inFlightRef.current || busy) return;
    const session = sessionRef.current;
    inFlightRef.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await onStop();
      if (sessionRef.current !== session) return;
      onNotice?.(t("mail.workspace.sharing.stopped"));
      inFlightRef.current = false;
      setSubmitting(false);
      finishClose();
      return;
    } catch {
      if (sessionRef.current !== session) return;
      if (!confirmStopOnOpen) setConfirmingStop(false);
      setFailure(t("mail.workspace.sharing.stopFailed"));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  // Handle the chord before the workspace suppresses the browser Save command.
  const contentRef = useRef<HTMLDivElement>(null);
  useKeyContext(
    "overlay",
    open,
    (event) => {
      // The share shortcut pressed again copies the link, as in the chord.
      if (
        event.target instanceof Node &&
        contentRef.current?.contains(event.target) &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        !event.repeat &&
        !event.isComposing &&
        event.key.toLowerCase() === "s" &&
        !confirmingStop &&
        !loadFailed
      ) {
        event.preventDefault();
        if (!disabled) void copyLink();
      }
    },
    { editable: true },
  );
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        ref={contentRef}
        aria-describedby={undefined}
        className="mail-compose-options-dialog mail-compose-options-dialog--share"
        motion="instant"
        overlayClassName="mail-compose-options-overlay"
        onEscapeKeyDown={(event) => {
          if (event.isComposing) return;
          if (inFlightRef.current || busy) {
            event.preventDefault();
            return;
          }
          if (confirmingStop && !confirmStopOnOpen) {
            event.preventDefault();
            setConfirmingStop(false);
            return;
          }
          if (participantQuery) {
            event.preventDefault();
            setParticipantQuery("");
          }
        }}
      >
        {confirmingStop ? (
          <>
            <div className="mail-compose-options-heading">
              <IconShare aria-hidden="true" className="size-4" />
              <DialogTitle className="mail-compose-options-title">
                {draft
                  ? t("mail.workspace.sharing.stopTitleDraft")
                  : t("mail.workspace.sharing.stopTitleConversation")}
              </DialogTitle>
            </div>
            <div className="mail-compose-options-divider" />
            <p className="mail-compose-options-empty">
              {draft
                ? t("mail.workspace.sharing.stopTextDraft")
                : t("mail.workspace.sharing.stopTextConversation")}
            </p>
            {failure ? (
              <p role="alert" className="mail-compose-options-empty">
                {failure}
              </p>
            ) : null}
            <div className="mail-compose-options-actions">
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={() =>
                  confirmStopOnOpen ? close(false) : setConfirmingStop(false)
                }
              >
                {t("mail.workspace.sharing.cancel")}
              </Button>
              <Button
                type="button"
                disabled={disabled}
                onClick={() => void stopSharing()}
              >
                {t("mail.workspace.sharing.stopSharing")}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mail-compose-options-heading">
              <IconShare aria-hidden="true" className="size-4" />
              <DialogTitle className="mail-compose-options-title">
                {standaloneDraft
                  ? t("mail.compose.shareDraft")
                  : draft
                    ? t("mail.workspace.sharing.shareDraftAndConversation")
                    : t("mail.workspace.sharing.shareConversation")}
              </DialogTitle>
            </div>
            <div className="mail-compose-options-divider" />
            <p className="mail-compose-options-empty">
              {t("mail.workspace.sharing.intro")}
            </p>
            <Input
              aria-label={t("mail.workspace.sharing.participantQuery")}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              className="mail-compose-options-input"
              placeholder={t("mail.workspace.sharing.participantQuery")}
              value={participantQuery}
              onChange={(event) =>
                setParticipantQuery(event.currentTarget.value)
              }
            />
            {participants.length ? (
              <ul
                className="flex flex-wrap gap-1 text-[12px] leading-4 text-muted-foreground"
                data-mail-share-participants
              >
                {participants.map((participant) => (
                  <li
                    key={participant}
                    className="rounded bg-muted px-2 py-0.5"
                  >
                    {participant}
                  </li>
                ))}
              </ul>
            ) : null}
            {link ? (
              <input
                aria-label={t("mail.workspace.sharing.copyLink")}
                className="mail-compose-options-link"
                readOnly
                value={absoluteShareUrl(link)}
                onFocus={(event) => event.currentTarget.select()}
              />
            ) : null}
            {failure || loadFailed ? (
              <p role="alert" className="mail-compose-options-empty">
                {failure ?? t("mail.workspace.sharing.loadFailed")}
              </p>
            ) : null}
            <div className="mail-compose-options-actions">
              {link ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => {
                    setFailure(null);
                    setConfirmingStop(true);
                  }}
                >
                  {t("mail.workspace.sharing.stopSharing")}
                </Button>
              ) : null}
              {loadFailed ? (
                <Button
                  type="button"
                  disabled={disabled}
                  onClick={() => void retryLoad()}
                >
                  {t("mail.workspace.sharing.tryAgain")}
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={disabled}
                  onClick={() => void copyLink()}
                >
                  {copied && link ? (
                    <IconCheck aria-hidden="true" className="size-4" />
                  ) : (
                    <IconCopy aria-hidden="true" className="size-4" />
                  )}
                  {copied && link
                    ? t("mail.workspace.sharing.linkCopied")
                    : link
                      ? t("mail.workspace.sharing.copyLink")
                      : t("mail.workspace.sharing.createLink")}
                </Button>
              )}
            </div>
            <span role="status" aria-live="polite" className="sr-only">
              {copied && link ? t("mail.workspace.sharing.linkCopied") : ""}
            </span>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
