import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  ReviewCommentImageStrip,
  useReviewCommentDraft,
  type ReviewCommentImage,
} from "@agent-native/toolkit/app/review";
import { IconMessagePlus } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { isCommentKeyUsed, newCommentKey } from "@/lib/comment-key";
import { cn } from "@/lib/utils";

import { COMMENT_ACCESS_TOKEN_HEADER } from "../../../shared/comment-access";
import { ClipCommentBox, type ClipImageDraft } from "./clip-comment-box";
import { msToClock } from "./scrubber";

interface TimestampedCommentButtonProps {
  enableComments: boolean;
  canComment: boolean;
  onOpen: () => void;
  className?: string;
}

export function TimestampedCommentButton({
  enableComments,
  canComment,
  onOpen,
  className,
}: TimestampedCommentButtonProps) {
  const t = useT();
  if (!enableComments || !canComment) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn("gap-1.5", className)}
      onClick={onOpen}
    >
      <IconMessagePlus className="h-4 w-4" />
      {t("commentsPanel.commentButton")}
    </Button>
  );
}

type AddCommentVars = {
  recordingId: string;
  content: string;
  attachments?: ReviewCommentImage[];
  videoTimestampMs: number;
  idempotencyKey: string;
};

type FailedSend = { key: number; vars: AddCommentVars };

interface TimestampedCommentBarProps {
  currentUserEmail?: string | null | undefined;
  orgId?: string | null | undefined;
  commentAccessToken?: string;
  getCommentAccessToken?:
    | ((refusedToken?: string | null) => Promise<string | null | undefined>)
    | undefined;
  recordingId: string;
  atMs: number;
  open?: boolean;
  onClose: () => void;
  onAdded?: () => void;
  className?: string;
  draft?: string;
  onDraftChange?: (value: string) => void;
  portalContainer?: HTMLElement | null | undefined;
}

export function TimestampedCommentBar(props: TimestampedCommentBarProps) {
  return (
    <PlayerCommentDraft
      key={JSON.stringify([
        props.recordingId,
        props.orgId,
        props.currentUserEmail,
      ])}
      {...props}
    />
  );
}

function PlayerCommentDraft({
  currentUserEmail,
  orgId,
  commentAccessToken,
  getCommentAccessToken,
  recordingId,
  atMs,
  open = true,
  onClose,
  onAdded,
  className,
  draft: controlledDraft,
  onDraftChange,
  portalContainer,
}: TimestampedCommentBarProps) {
  const playerDraft = useReviewCommentDraft(
    {
      resourceType: "recording",
      resourceId: recordingId,
      userEmail: currentUserEmail,
      orgId,
    },
    "player",
  );
  const draft = controlledDraft ?? playerDraft.draft.text;
  const setDraft = onDraftChange ?? playerDraft.setText;
  const draftRef = useRef(draft);
  const { images } = playerDraft.draft;
  const { setImages } = playerDraft;
  const imagesRef = useRef(images);
  useEffect(() => {
    draftRef.current = draft;
    imagesRef.current = images;
  }, [draft, images]);

  const commentAccessTokenRef = useRef<string | null | undefined>(
    commentAccessToken,
  );
  useEffect(() => {
    commentAccessTokenRef.current = commentAccessToken;
  }, [commentAccessToken]);
  const refusedCommentAccessTokenRef = useRef<string | null | undefined>(
    undefined,
  );
  // Toasts do not paint over real fullscreen, so failure shows in the bar.
  const [failed, setFailed] = useState(false);
  const [failedSends, setFailedSends] = useState<FailedSend[]>([]);
  const failedSendKeyRef = useRef(0);
  const unsentRef = useRef<AddCommentVars | null>(null);
  // Every mutate() posts again, and isPending reaches render a tick late.
  const sendingRef = useRef(false);
  const addComment = useActionMutation("add-comment", {
    headers: () =>
      commentAccessTokenRef.current
        ? { [COMMENT_ACCESS_TOKEN_HEADER]: commentAccessTokenRef.current }
        : undefined,
    onMutate: async () => {
      if (getCommentAccessToken) {
        commentAccessTokenRef.current = await getCommentAccessToken(
          refusedCommentAccessTokenRef.current,
        );
      }
    },
    onError: (error) => {
      if (isCommentKeyUsed(error)) return;
      refusedCommentAccessTokenRef.current = commentAccessTokenRef.current;
    },
    onSettled: () => {
      sendingRef.current = false;
    },
  });

  const submit = () => {
    const content = draft.trim();
    if ((!content && !images.length) || sendingRef.current) return;
    const stillCurrent = () =>
      draftRef.current.trim() === content && imagesRef.current === images;
    sendingRef.current = true;
    setFailed(false);
    const unsent = unsentRef.current;
    const vars =
      unsent?.recordingId === recordingId &&
      unsent.content === content &&
      (unsent.attachments ?? null) === (images.length ? images : null) &&
      unsent.videoTimestampMs === atMs
        ? unsent
        : {
            recordingId,
            content,
            ...(images.length ? { attachments: images } : {}),
            videoTimestampMs: atMs,
            idempotencyKey: newCommentKey(),
          };
    unsentRef.current = vars;
    addComment.mutate(vars, {
      onSuccess: () => {
        if (unsentRef.current === vars) unsentRef.current = null;
        onAdded?.();
        // The textarea stays editable while this sends, so newer text is
        // the next draft, not this posted one.
        if (!stillCurrent()) return;
        setImages([]);
        setDraft("");
        onClose();
      },
      // Newer text keeps the composer, so this one waits beside it, at the
      // time it was written for.
      onError: (error) => {
        if (isCommentKeyUsed(error)) {
          if (unsentRef.current === vars) unsentRef.current = null;
          onAdded?.();
          if (!stillCurrent()) return;
          setImages([]);
          setDraft("");
          onClose();
          return;
        }
        if (stillCurrent()) {
          setFailed(true);
          return;
        }
        if (unsentRef.current === vars) unsentRef.current = null;
        failedSendKeyRef.current += 1;
        const failedSend = { key: failedSendKeyRef.current, vars };
        setFailedSends((list) => [...list, failedSend]);
      },
    });
  };

  const dropFailedSend = (failedSend: FailedSend) =>
    setFailedSends((list) => list.filter((entry) => entry !== failedSend));

  const retry = (failedSend: FailedSend) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    const posted = () => {
      onAdded?.();
      dropFailedSend(failedSend);
    };
    addComment.mutate(failedSend.vars, {
      onSuccess: posted,
      onError: (error) => {
        if (isCommentKeyUsed(error)) posted();
      },
    });
  };

  // Closing the composer, or moving it into or out of the player, remounts the
  // fields, so the send stays out here where a pending one survives both.
  if (!open) return null;
  const fields = (
    <TimestampedCommentFields
      imageDraft={{
        imageTarget: playerDraft.target,
        images,
        onImagesChange: (next) => {
          setImages(next);
          setFailed(false);
        },
      }}
      draft={draft}
      onDraftChange={(value) => {
        setDraft(value);
        setFailed(false);
      }}
      failed={failed}
      failedSends={failedSends}
      retrying={
        addComment.isPending
          ? failedSends.find((entry) => entry.vars === addComment.variables)
          : undefined
      }
      onRetry={retry}
      onDelete={dropFailedSend}
      pending={addComment.isPending}
      atMs={atMs}
      onSubmit={submit}
      onClose={onClose}
      className={className}
    />
  );
  return portalContainer ? createPortal(fields, portalContainer) : fields;
}

function TimestampedCommentFields({
  imageDraft,
  draft,
  onDraftChange,
  failed,
  failedSends,
  retrying,
  onRetry,
  onDelete,
  pending,
  atMs,
  onSubmit,
  onClose,
  className,
}: {
  imageDraft: ClipImageDraft;
  draft: string;
  onDraftChange: (value: string) => void;
  failed: boolean;
  failedSends: FailedSend[];
  retrying: FailedSend | undefined;
  onRetry: (failedSend: FailedSend) => void;
  onDelete: (failedSend: FailedSend) => void;
  pending: boolean;
  atMs: number;
  onSubmit: () => void;
  onClose: () => void;
  className?: string | undefined;
}) {
  const t = useT();
  const barRef = useRef<HTMLDivElement | null>(null);
  const commentAt = `${t("commentsPanel.commentAt")} ${msToClock(atMs)}`;

  return (
    <div
      ref={barRef}
      data-player-ui
      // Fullscreen puts this beside z-40 playback cards and the z-50 CTA. The
      // player surface is select-none, and Safari then refuses typing in any
      // field inside it.
      className={cn(
        "absolute inset-x-0 bottom-0 z-[45] select-text p-3 sm:p-4",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-lg rounded-xl bg-background/95 p-2 shadow-lg ring-1 ring-foreground/10 backdrop-blur">
        {failedSends.length > 0 ? (
          <ul className="mb-1 max-h-32 overflow-y-auto border-b border-border px-2 pb-1">
            {failedSends.map((failedSend) => (
              <li key={failedSend.key}>
                <ReviewCommentImageStrip
                  images={failedSend.vars.attachments ?? []}
                />
                <p className="truncate text-sm leading-5 text-foreground">
                  {failedSend.vars.content}
                </p>
                <div className="flex min-h-7 items-center gap-0.5 text-xs">
                  <span className="me-1 font-mono tabular-nums text-muted-foreground">
                    {msToClock(failedSend.vars.videoTimestampMs)}
                  </span>
                  {failedSend === retrying ? null : (
                    <p role="alert" className="me-1 text-destructive">
                      {t("notificationsRoute.sendFailed")}
                    </p>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => onRetry(failedSend)}
                    className="h-7 rounded-md px-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    {t("libraryGrid.retry")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={failedSend === retrying}
                    onClick={() => {
                      onDelete(failedSend);
                      barRef.current
                        ?.querySelector<HTMLElement>('[role="textbox"]')
                        ?.focus();
                    }}
                    className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    {t("commentsPanel.delete")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <ClipCommentBox
          imageDraft={imageDraft}
          autoFocus
          value={draft}
          onChange={onDraftChange}
          onSubmit={onSubmit}
          onEscape={onClose}
          placeholder={t("commentsPanel.composerPlaceholder")}
          commentLabel={commentAt}
          showCommentTools={false}
          toolsEnd={
            <span className="ps-1 text-[11px] text-muted-foreground">
              {t("commentsPanel.commentAt")}{" "}
              <span className="font-mono tabular-nums">{msToClock(atMs)}</span>
            </span>
          }
          submitting={pending && !retrying}
          submitDisabled={pending}
        />
        {failed ? (
          <p role="alert" className="px-2 pt-1 text-[11px] text-destructive">
            {t("notificationsRoute.sendFailed")}
          </p>
        ) : null}
        <div className="mt-1 flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={onClose}
          >
            {t("common.cancel")}
          </Button>
        </div>
      </div>
    </div>
  );
}
