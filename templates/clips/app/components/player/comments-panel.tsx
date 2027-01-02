import {
  useActionMutation,
  useAvatarUrl,
} from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import type { ReviewMention } from "@agent-native/core/review/types";
import {
  CommentBody,
  MAX_REVIEW_COMMENT_IMAGES,
  ReviewCommentAttachmentStrip,
  ReviewCommentMenu,
  ReviewReactionBar,
  reviewCommentEditAttachments,
  reviewCommentHiddenAttachments,
  reviewCommentImages,
  useReviewCommentDraft,
  type ReviewCommentImage,
} from "@agent-native/toolkit/app/review";
import {
  IconArrowBackUp,
  IconCircleCheck,
  IconMessageCircle,
  IconCornerDownRight,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { isCommentKeyUsed, newCommentKey } from "@/lib/comment-key";
import { cn } from "@/lib/utils";

import { COMMENT_ACCESS_TOKEN_HEADER } from "../../../shared/comment-access";
import {
  displayCommentMentions,
  mentionsForCommentText,
  type CommentMention,
  type CommentMentionDisplay,
} from "../../../shared/comment-mentions";
import {
  useMentionMembers,
  type MentionMember,
} from "../../hooks/use-mention-members";
import {
  ClipCommentBox,
  type ClipImageDraft,
  clipCommentMentions,
  clipReviewMentions,
} from "./clip-comment-box";
import { CommentSubmissionWidget } from "./comment-feed";
import { REACTION_EMOJIS } from "./reaction-emojis";
import { msToClock } from "./scrubber";

function makeTempId() {
  return `temp_${newCommentKey()}`;
}

function resendIdentity(vars: object) {
  return JSON.stringify({
    ...vars,
    idempotencyKey: undefined,
    authorName: undefined,
  });
}

type CommentsLens = {
  selectComments: (data: unknown) => Comment[] | undefined;
  applyComments: (data: unknown, next: Comment[]) => unknown;
};

type CommentsMutationContext = {
  type: "add" | "reaction" | "remove" | "update";
  tempId?: string;
  commentId?: string;
  emoji?: string;
  reactionKey?: string;
  operationToken?: number;
  removed?: Comment[];
};

type ReactionState = {
  confirmedUsers: string[];
  confirmedToken: number;
  latestToken: number;
  pending: Map<number, { optimisticUsers: string[] }>;
  authoritativeUsers?: string[];
  authoritativeToken?: number;
};

type EditState = {
  confirmed: Comment;
  confirmedToken: number;
  latestToken: number;
  pending: Map<number, Comment>;
  authoritative?: Comment;
  authoritativeToken?: number;
};

type SentDraft = {
  value: string;
  images: ReviewCommentImage[];
  restore: () => void;
  replyTo: Comment | null;
};

type AddCommentVars = {
  content: string;
  attachments?: ReviewCommentImage[];
  videoTimestampMs?: number | undefined;
  threadId?: string | undefined;
  parentId?: string | undefined;
  mentions?: unknown;
  idempotencyKey?: string | undefined;
};

type FailedSend = {
  comment: Comment;
  vars: object;
};

const defaultLens: CommentsLens = {
  selectComments: (data) =>
    (data as { comments?: Comment[] } | undefined)?.comments,
  applyComments: (data, next) =>
    data ? { ...(data as object), comments: next } : data,
};

export interface Comment {
  id: string;
  threadId: string;
  parentId: string | null;
  authorEmail: string | null;
  authorName: string | null;
  content: string;
  attachments?: ReviewCommentImage[];
  mentions?: CommentMentionDisplay[];
  videoTimestampMs: number;
  emojiReactionsJson: string;
  resolved?: boolean;
  createdAt: string;
  updatedAt: string;
}

function commentMedia(comment: Pick<Comment, "attachments">) {
  return { metadata: { attachments: comment.attachments ?? [] } };
}

const MAX_COMMENT_REPLY_DEPTH = 2;

type CommentThreadNode = {
  comment: Comment;
  children: CommentThreadNode[];
};

function buildCommentThread(comments: Comment[]): CommentThreadNode | null {
  if (comments.length === 0) return null;

  const nodes = new Map<string, CommentThreadNode>();
  for (const comment of comments) {
    nodes.set(comment.id, { comment, children: [] });
  }

  const rootComment = comments.find((comment) => comment.parentId == null);
  const root = nodes.get(rootComment?.id ?? comments[0].id);
  if (!root) return null;

  for (const comment of comments) {
    const node = nodes.get(comment.id);
    if (!node || node === root) continue;
    const parent = comment.parentId ? nodes.get(comment.parentId) : null;
    (parent && parent !== node ? parent.children : root.children).push(node);
  }

  return root;
}

export function commentIdsDeletedWith(comments: Comment[], id: string) {
  const target = comments.find((comment) => comment.id === id);
  if (!target) return new Set<string>();
  return new Set(
    target.parentId
      ? [target.id]
      : comments
          .filter((comment) => comment.threadId === target.threadId)
          .map((comment) => comment.id),
  );
}

function markThreadResolved(threadId: string | undefined, resolved: boolean) {
  return (list: Comment[]) =>
    list.map((comment) =>
      comment.threadId === threadId ? { ...comment, resolved } : comment,
    );
}

function updateReactionUsers(
  raw: string,
  emoji: string,
  users: string[],
): string {
  const reactions = parseReactions(raw);
  if (users.length === 0) delete reactions[emoji];
  else reactions[emoji] = users;
  return JSON.stringify(reactions);
}

export interface CommentsPanelProps {
  recordingId: string;
  orgId?: string | null | undefined;
  commentAccessToken?: string;
  getCommentAccessToken?: (
    refusedToken?: string | null,
  ) => Promise<string | null | undefined>;
  comments: Comment[];
  currentMs: number;
  getCurrentMs?: (() => number) | undefined;
  currentUserEmail?: string;
  currentUserName?: string;
  enableComments: boolean;
  canComment: boolean;
  /**
   * Lets the viewer delete comments they wrote. Defaults to `canComment`; an
   * owner reviewing history with comments off may delete without commenting.
   */
  canDeleteOwnComments?: boolean;
  canReopenAnyThread?: boolean;
  onSeek: (ms: number) => void;
  queryKey: readonly unknown[];
  selectComments?: CommentsLens["selectComments"];
  applyComments?: CommentsLens["applyComments"];
  onUnauthenticated?: (intent: "comment" | "react") => void;
  presentation?: "default" | "share" | "inline";
}

export function CommentsPanel(props: CommentsPanelProps) {
  return (
    <RecordingComments
      key={JSON.stringify([
        props.recordingId,
        props.orgId,
        props.currentUserEmail,
      ])}
      {...props}
    />
  );
}

function RecordingComments(props: CommentsPanelProps) {
  const {
    recordingId,
    comments,
    currentMs,
    getCurrentMs,
    currentUserEmail,
    currentUserName,
    enableComments,
    canComment,
    canDeleteOwnComments = canComment,
    canReopenAnyThread = false,
    onSeek,
    onUnauthenticated,
    queryKey,
    selectComments = defaultLens.selectComments,
    applyComments = defaultLens.applyComments,
    presentation = "default",
  } = props;
  const commentAccessTokenRef = useRef<string | null | undefined>(
    props.commentAccessToken,
  );
  useEffect(() => {
    commentAccessTokenRef.current = props.commentAccessToken;
  }, [props.commentAccessToken]);
  const refusedCommentAccessTokenRef = useRef<string | null | undefined>(
    undefined,
  );
  const commentHeaders = () =>
    commentAccessTokenRef.current
      ? { [COMMENT_ACCESS_TOKEN_HEADER]: commentAccessTokenRef.current }
      : undefined;
  const refuseCommentAccess = () => {
    refusedCommentAccessTokenRef.current = commentAccessTokenRef.current;
  };
  const isSignedIn = !!currentUserEmail;
  const isSharePresentation = presentation === "share";
  const isInlinePresentation = presentation === "inline";
  const isConversationPresentation =
    isSharePresentation || isInlinePresentation;
  const t = useT();
  const formatters = useFormatters();
  const scope = {
    resourceType: "recording",
    resourceId: recordingId,
    userEmail: currentUserEmail,
    orgId: props.orgId,
  };
  const newDraft = useReviewCommentDraft(scope, "new");
  const {
    text: draft,
    mentions: draftMentions,
    images: draftImages,
    context,
  } = newDraft.draft;
  // A comment belongs to the frame on screen when typing starts, not when it
  // is sent.
  const draftAtMs =
    typeof context === "number" && Number.isSafeInteger(context) && context >= 0
      ? context
      : null;
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const reply = useReviewCommentDraft(
    scope,
    replyTo ? `reply:${replyTo.id}` : null,
  );
  const {
    text: replyDraft,
    mentions: replyMentions,
    images: replyImages,
  } = reply.draft;
  const [visibleComments, setVisibleComments] = useState(comments);
  const visibleCommentsRef = useRef(visibleComments);
  const reactionStatesRef = useRef(new Map<string, ReactionState>());
  const reactionSequenceRef = useRef(0);
  const editStatesRef = useRef(new Map<string, EditState>());
  const editSequenceRef = useRef(0);
  const successfulDeletionIdsRef = useRef(new Set<string>());
  const [openedEdit, setOpenedEdit] = useState<Comment | null>(null);
  const [replyFocusRequest, setReplyFocusRequest] = useState(0);
  const editingId = openedEdit?.id;
  const originalImages = useMemo(
    () => (openedEdit ? reviewCommentImages(commentMedia(openedEdit)) : []),
    [openedEdit],
  );
  const edit = useReviewCommentDraft(
    scope,
    editingId ? `edit:${editingId}` : null,
    {
      text: openedEdit?.content ?? "",
      mentions: clipReviewMentions(openedEdit?.mentions),
      images: originalImages,
    },
  );
  const {
    text: editDraft,
    mentions: editMentions,
    images: editImages,
  } = edit.draft;
  const sentEdits = useRef(
    new Map<string, { vars: object; restore: () => void }>(),
  );
  // Composers clear on send, so a failed add needs what was sent to put back.
  const sentDraftsRef = useRef(new WeakMap<object, SentDraft>());
  const resendKeysRef = useRef(
    new Map<"comment" | "reply", { vars: string; key: string }>(),
  );
  const composerDraftsRef = useRef({
    comment: draft,
    reply: replyDraft,
    draftImages,
    replyImages,
    replyTo,
  });
  useEffect(() => {
    composerDraftsRef.current = {
      comment: draft,
      reply: replyDraft,
      replyTo,
      draftImages,
      replyImages,
    };
  }, [draft, replyDraft, replyTo, draftImages, replyImages]);
  const [sendFailed, setSendFailed] = useState<"comment" | "reply" | null>(
    null,
  );
  const [failedSends, setFailedSends] = useState<FailedSend[]>([]);
  const clearSendFailed = (composer: "comment" | "reply") =>
    setSendFailed((failed) => (failed === composer ? null : failed));
  const { data: mentionMembers = [] } = useMentionMembers(
    recordingId,
    isSignedIn,
  );
  const selectedEditMentions = useMemo(
    () => commentMentions(editDraft, editMentions),
    [editDraft, editMentions],
  );

  const queryClient = useQueryClient();

  useEffect(() => {
    visibleCommentsRef.current = comments;
    setVisibleComments(comments);
  }, [comments]);

  const patchComments = (updater: (prev: Comment[]) => Comment[]) => {
    const nextVisible = updater(visibleCommentsRef.current);
    visibleCommentsRef.current = nextVisible;
    setVisibleComments(nextVisible);
    queryClient.setQueryData(queryKey, (old: unknown) => {
      if (!old) return old;
      const current = selectComments(old) ?? [];
      return applyComments(old, updater(current));
    });
  };

  // A renewal refetches this query, so queries are cancelled only after it
  // settles, and its response can replace the optimistic change: `show` runs
  // again afterward and must be idempotent.
  const prepareCommentWrite = async (show: () => void, undo: () => void) => {
    if (props.getCommentAccessToken) {
      const proof = props.getCommentAccessToken(
        refusedCommentAccessTokenRef.current,
      );
      show();
      try {
        commentAccessTokenRef.current = await proof;
      } catch (error) {
        undo();
        throw error;
      }
    }
    await queryClient.cancelQueries({ queryKey });
    show();
  };

  const reconcileReactionMutation = (
    ctx: CommentsMutationContext | undefined,
    serverUsers?: string[],
    succeeded = false,
  ) => {
    if (
      !ctx?.reactionKey ||
      !ctx.operationToken ||
      !ctx.commentId ||
      !ctx.emoji
    ) {
      return;
    }
    const state = reactionStatesRef.current.get(ctx.reactionKey);
    if (!state) return;

    const token = ctx.operationToken;
    if (succeeded) {
      if (serverUsers && token >= state.confirmedToken) {
        state.confirmedUsers = serverUsers;
        state.confirmedToken = token;
      }
      if (token === state.latestToken && serverUsers) {
        state.authoritativeUsers = serverUsers;
        state.authoritativeToken = token;
      }
    }
    state.pending.delete(token);

    const pendingEntry = Array.from(state.pending.entries()).sort(
      ([left], [right]) => right - left,
    )[0];
    const users =
      pendingEntry &&
      (!state.authoritativeToken || pendingEntry[0] > state.authoritativeToken)
        ? pendingEntry[1].optimisticUsers
        : (state.authoritativeUsers ?? state.confirmedUsers);
    patchComments((list) =>
      list.map((comment) =>
        comment.id === ctx.commentId
          ? {
              ...comment,
              emojiReactionsJson: updateReactionUsers(
                comment.emojiReactionsJson,
                ctx.emoji!,
                users,
              ),
            }
          : comment,
      ),
    );

    if (state.pending.size === 0) {
      void queryClient.invalidateQueries({ queryKey });
      reactionStatesRef.current.delete(ctx.reactionKey);
    }
  };

  const reconcileEditMutation = (
    ctx: CommentsMutationContext | undefined,
    data?: {
      id?: string;
      content?: string;
      attachments?: ReviewCommentImage[];
      mentions?: CommentMentionDisplay[];
      updatedAt?: string;
    },
    succeeded = false,
  ) => {
    if (!ctx?.commentId || !ctx.operationToken) return;
    const state = editStatesRef.current.get(ctx.commentId);
    if (!state) return;

    const token = ctx.operationToken;
    if (succeeded && data?.content !== undefined && data.updatedAt) {
      const serverComment: Comment = {
        ...state.confirmed,
        content: data.content,
        ...(data.attachments !== undefined
          ? { attachments: data.attachments }
          : {}),
        ...(data.mentions !== undefined ? { mentions: data.mentions } : {}),
        updatedAt: data.updatedAt,
      };
      if (token >= state.confirmedToken) {
        state.confirmed = serverComment;
        state.confirmedToken = token;
      }
      if (token === state.latestToken) {
        state.authoritative = serverComment;
        state.authoritativeToken = token;
      }
    }
    state.pending.delete(token);

    const pendingEntry = Array.from(state.pending.entries()).sort(
      ([left], [right]) => right - left,
    )[0];
    const projection =
      pendingEntry &&
      (!state.authoritativeToken || pendingEntry[0] > state.authoritativeToken)
        ? pendingEntry[1]
        : (state.authoritative ?? state.confirmed);
    patchComments((list) =>
      list.map((comment) =>
        comment.id === ctx.commentId
          ? {
              ...comment,
              ...projection,
              attachments: projection.attachments ?? [],
              mentions: projection.mentions ?? [],
              emojiReactionsJson: comment.emojiReactionsJson,
            }
          : comment,
      ),
    );

    if (state.pending.size === 0) {
      void queryClient.invalidateQueries({ queryKey });
      editStatesRef.current.delete(ctx.commentId);
    }
  };

  const rollbackComments = (ctx: CommentsMutationContext | undefined) => {
    if (!ctx) return;
    if (ctx.type === "add" && ctx.tempId) {
      patchComments((list) =>
        list.filter((comment) => comment.id !== ctx.tempId),
      );
      return;
    }
    if (ctx.type === "remove" && ctx.removed) {
      patchComments((list) =>
        list.filter(
          (comment) => !successfulDeletionIdsRef.current.has(comment.id),
        ),
      );
      void queryClient.invalidateQueries({ queryKey });
      return;
    }
  };

  const optimisticComment = (vars: AddCommentVars): Comment => {
    const id = makeTempId();
    const now = new Date().toISOString();
    return {
      id,
      threadId: vars.threadId ?? id,
      parentId: vars.parentId ?? null,
      authorEmail: currentUserEmail ?? "",
      authorName: currentUserName ?? null,
      content: vars.content,
      ...(vars.attachments ? { attachments: vars.attachments } : {}),
      mentions: displayCommentMentions(vars.mentions),
      videoTimestampMs: vars.videoTimestampMs ?? 0,
      emojiReactionsJson: "{}",
      createdAt: now,
      updatedAt: now,
    };
  };

  // Text typed, or a reply opened on another comment, since the send wins over
  // the failed draft, which then waits in the feed to be retried.
  const restoreSentDraft = (vars: AddCommentVars) => {
    const sent = sentDraftsRef.current.get(vars);
    if (!sent) return;
    const composer = sent.replyTo ? "reply" : "comment";
    const live = composerDraftsRef.current;
    const replyingElsewhere =
      sent.replyTo && live.replyTo && live.replyTo.id !== sent.replyTo.id;
    const liveImages = sent.replyTo ? live.replyImages : live.draftImages;
    if (live[composer].trim() || liveImages.length || replyingElsewhere) {
      const failed = { comment: optimisticComment(vars), vars };
      setFailedSends((list) => [...list, failed]);
      return;
    }
    setSendFailed(composer);
    live[composer] = sent.value;
    if (vars.idempotencyKey) {
      resendKeysRef.current.set(composer, {
        vars: resendIdentity(vars),
        key: vars.idempotencyKey,
      });
    }
    sent.restore();
    if (sent.replyTo) {
      setReplyTo(sent.replyTo);
      live.replyImages = sent.images;
    } else {
      live.draftImages = sent.images;
    }
  };

  const addComment = useActionMutation("add-comment", {
    headers: commentHeaders,
    errorNotification: "caller",
    onMutate: async (vars: any) => {
      const optimistic = optimisticComment(vars);
      const tempId = optimistic.id;
      const context = { type: "add", tempId } satisfies CommentsMutationContext;
      await prepareCommentWrite(
        () =>
          patchComments((list) =>
            list.some((comment) => comment.id === tempId)
              ? list
              : [...list, optimistic],
          ),
        () => rollbackComments(context),
      );
      return context;
    },
    onError: (err, vars, ctx) => {
      if (isCommentKeyUsed(err)) {
        rollbackComments(ctx as CommentsMutationContext | undefined);
        void queryClient.invalidateQueries({ queryKey });
        return;
      }
      reportWriteFailure(err);
      refuseCommentAccess();
      rollbackComments(ctx as CommentsMutationContext | undefined);
      restoreSentDraft(vars);
    },
    onSuccess: (data: any, _vars, ctx: any) => {
      if (!ctx?.tempId || !data?.id) return;
      patchComments((list) =>
        list.some((c) => c.id === data.id)
          ? list.filter((c) => c.id !== ctx.tempId)
          : list.map((c) =>
              c.id === ctx.tempId
                ? { ...c, id: data.id, threadId: data.threadId ?? c.threadId }
                : c,
            ),
      );
    },
  });

  const reactToComment = useActionMutation("react-to-comment", {
    headers: commentHeaders,
    errorNotification: "shared",
    onMutate: async (vars: any) => {
      const currentUser = currentUserEmail;
      if (!currentUser) {
        await prepareCommentWrite(
          () => {},
          () => {},
        );
        return {
          type: "reaction",
          commentId: vars.commentId,
          emoji: vars.emoji,
        } satisfies CommentsMutationContext;
      }
      const currentComment = visibleCommentsRef.current.find(
        (comment) => comment.id === vars.commentId,
      );
      const previousUsers = currentComment
        ? (parseReactions(currentComment.emojiReactionsJson)[vars.emoji] ?? [])
        : [];
      const optimisticUsers = previousUsers.includes(currentUser)
        ? previousUsers.filter((email) => email !== currentUser)
        : [...previousUsers, currentUser];
      const reactionKey = `${vars.commentId}\u0000${vars.emoji}`;
      const operationToken = ++reactionSequenceRef.current;
      const state =
        reactionStatesRef.current.get(reactionKey) ??
        (() => {
          const next: ReactionState = {
            confirmedUsers: previousUsers,
            confirmedToken: 0,
            latestToken: operationToken,
            pending: new Map(),
          };
          reactionStatesRef.current.set(reactionKey, next);
          return next;
        })();
      state.latestToken = operationToken;
      state.pending.set(operationToken, { optimisticUsers });
      const context = {
        type: "reaction",
        commentId: vars.commentId,
        emoji: vars.emoji,
        reactionKey,
        operationToken,
      } satisfies CommentsMutationContext;
      await prepareCommentWrite(
        () =>
          patchComments((commentList) =>
            commentList.map((comment) =>
              comment.id === vars.commentId
                ? {
                    ...comment,
                    emojiReactionsJson: updateReactionUsers(
                      comment.emojiReactionsJson,
                      vars.emoji,
                      optimisticUsers,
                    ),
                  }
                : comment,
            ),
          ),
        () => reconcileReactionMutation(context, undefined, false),
      );
      return context;
    },
    onError: (_err, _vars, ctx: any) => {
      refuseCommentAccess();
      reconcileReactionMutation(ctx, undefined, false);
    },
    onSuccess: (data: any, _vars: any, ctx: any) => {
      const users = ctx?.emoji
        ? (data?.reactions?.[ctx.emoji] ?? [])
        : undefined;
      reconcileReactionMutation(
        ctx,
        Array.isArray(users) ? users : undefined,
        true,
      );
    },
  });

  const remove = useActionMutation("delete-comment", {
    headers: commentHeaders,
    errorNotification: "shared",
    onMutate: async (vars: any) => {
      const current = visibleCommentsRef.current;
      const removedIds = commentIdsDeletedWith(current, vars.id);
      const removed = current.filter((comment) => removedIds.has(comment.id));
      const withoutRemoved = (list: Comment[]) =>
        list.filter((comment) => !removedIds.has(comment.id));
      await prepareCommentWrite(
        () => patchComments(withoutRemoved),
        () => patchComments((list) => [...withoutRemoved(list), ...removed]),
      );
      return {
        type: "remove",
        removed,
      } satisfies CommentsMutationContext;
    },
    onError: (_err, _vars, ctx: any) => {
      refuseCommentAccess();
      rollbackComments(ctx);
    },
    onSuccess: (data: any, _vars: any, ctx: any) => {
      const deletedIds = Array.isArray(data?.deletedCommentIds)
        ? data.deletedCommentIds
        : (ctx?.removed ?? []).map((comment: Comment) => comment.id);
      deletedIds.forEach((id: string) =>
        successfulDeletionIdsRef.current.add(id),
      );
      patchComments((list) =>
        list.filter(
          (comment) => !successfulDeletionIdsRef.current.has(comment.id),
        ),
      );
    },
  });

  const updateComment = useActionMutation("update-comment", {
    headers: commentHeaders,
    errorNotification: "shared",
    onMutate: async (vars: any) => {
      const updatedAt = new Date().toISOString();
      const current = visibleCommentsRef.current.find(
        (comment) => comment.id === vars.id,
      );
      const operationToken = ++editSequenceRef.current;
      if (current) {
        const state =
          editStatesRef.current.get(vars.id) ??
          (() => {
            const next: EditState = {
              confirmed: current,
              confirmedToken: 0,
              latestToken: operationToken,
              pending: new Map(),
            };
            editStatesRef.current.set(vars.id, next);
            return next;
          })();
        state.latestToken = operationToken;
        state.pending.set(operationToken, {
          ...current,
          content: vars.content,
          ...(vars.attachments ? { attachments: vars.attachments } : {}),
          ...(vars.mentions === undefined
            ? {}
            : { mentions: displayCommentMentions(vars.mentions) }),
          updatedAt,
        });
      }
      const context = {
        type: "update",
        commentId: vars.id,
        operationToken,
      } satisfies CommentsMutationContext;
      await prepareCommentWrite(
        () =>
          patchComments((list) =>
            list.map((comment) =>
              comment.id === vars.id
                ? {
                    ...comment,
                    content: vars.content,
                    ...(vars.attachments
                      ? { attachments: vars.attachments }
                      : {}),
                    ...(vars.mentions === undefined
                      ? {}
                      : { mentions: displayCommentMentions(vars.mentions) }),
                    updatedAt,
                  }
                : comment,
            ),
          ),
        () => reconcileEditMutation(context, undefined, false),
      );
      return context;
    },
    onError: (_err, vars: any, ctx: any) => {
      refuseCommentAccess();
      reconcileEditMutation(ctx, undefined, false);
      const sent = sentEdits.current.get(vars.id);
      if (sent && sent.vars === vars) sent.restore();
    },
    onSuccess: (data: any, _vars: any, ctx: any) => {
      reconcileEditMutation(ctx, data, true);
    },
    onSettled: (_data, _error, vars: { id: string }) => {
      if (sentEdits.current.get(vars.id)?.vars === vars)
        sentEdits.current.delete(vars.id);
    },
  });

  const threadOf = (commentId: string) =>
    visibleCommentsRef.current.find((comment) => comment.id === commentId)
      ?.threadId;

  const changeResolution = useActionMutation<
    undefined,
    { id: string; resolved: boolean }
  >("resolve-comment", {
    headers: commentHeaders,
    errorNotification: "shared",
    onMutate: async (vars) => {
      const threadId = threadOf(vars.id);
      await prepareCommentWrite(
        () => patchComments(markThreadResolved(threadId, vars.resolved)),
        () => patchComments(markThreadResolved(threadId, !vars.resolved)),
      );
    },
    onError: (_err, vars) => {
      refuseCommentAccess();
      patchComments(markThreadResolved(threadOf(vars.id), !vars.resolved));
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const mayChangeResolution = (root: Comment) =>
    canComment &&
    isSignedIn &&
    !root.id.startsWith("temp_") &&
    (canReopenAnyThread ||
      (root.authorEmail ?? "").trim().toLowerCase() ===
        currentUserEmail.trim().toLowerCase());

  // Failed sends stay out of the query cache, so a refetch cannot drop them.
  const threads = useMemo(() => {
    const map = new Map<string, Comment[]>();
    [
      ...visibleComments,
      ...failedSends.map((failed) => failed.comment),
    ].forEach((c) => {
      const list = map.get(c.threadId) ?? [];
      list.push(c);
      map.set(c.threadId, list);
    });
    return Array.from(map.values()).map((list) =>
      list.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
  }, [visibleComments, failedSends]);

  const sortedThreads = useMemo(
    () =>
      threads.slice().sort((a, b) => {
        return (a[0]?.videoTimestampMs ?? 0) - (b[0]?.videoTimestampMs ?? 0);
      }),
    [threads],
  );

  const threadRoots = useMemo(
    () =>
      sortedThreads
        .map(buildCommentThread)
        .filter((root): root is CommentThreadNode => root !== null),
    [sortedThreads],
  );

  function submitDraft(value: string, target: Comment | null) {
    if (!canComment) return;
    const text = value.trim();
    const images = target ? replyImages : draftImages;
    if (!text && !images.length) return;
    if (!isSignedIn && onUnauthenticated) {
      onUnauthenticated("comment");
      return;
    }
    const unkeyed = target
      ? {
          recordingId,
          ...(images.length ? { attachments: images } : {}),
          content: text,
          videoTimestampMs: target.videoTimestampMs,
          threadId: target.threadId,
          parentId: target.id,
          ...mentionArgs(value, replyMentions),
          ...(currentUserName ? { authorName: currentUserName } : {}),
        }
      : {
          recordingId,
          ...(images.length ? { attachments: images } : {}),
          content: text,
          videoTimestampMs: draftAtMs ?? getCurrentMs?.() ?? currentMs,
          ...mentionArgs(value, draftMentions),
          ...(currentUserName ? { authorName: currentUserName } : {}),
        };
    const composer = target ? "reply" : "comment";
    const resend = resendKeysRef.current.get(composer);
    resendKeysRef.current.delete(composer);
    const vars = {
      ...unkeyed,
      idempotencyKey:
        resend?.vars === resendIdentity(unkeyed) ? resend.key : newCommentKey(),
    };
    const activeDraft = target ? reply : newDraft;
    sentDraftsRef.current.set(vars, {
      value,
      images,
      restore: () => activeDraft.update(activeDraft.draft),
      replyTo: target,
    });
    activeDraft.clear();
    if (target) setReplyTo(null);
    clearSendFailed(composer);
    addComment.mutate(vars);
  }

  function dropFailedSend(failed: FailedSend) {
    setFailedSends((list) => list.filter((entry) => entry !== failed));
  }

  function retryFailedSend(failed: FailedSend) {
    dropFailedSend(failed);
    addComment.mutate(failed.vars);
  }

  function openReply(comment: Comment) {
    if (!canComment) {
      if (!isSignedIn && onUnauthenticated) {
        onUnauthenticated("comment");
      }
      return;
    }
    if (!isSignedIn && onUnauthenticated) {
      onUnauthenticated("comment");
      return;
    }
    setReplyTo(comment);
    if (replyTo?.id !== comment.id) clearSendFailed("reply");
    setReplyFocusRequest((request) => request + 1);
  }

  function startEditing(comment: Comment) {
    if (!canComment) return;
    sentEdits.current.delete(comment.id);
    setOpenedEdit(comment);
  }

  function cancelEditing() {
    edit.clear();
    setOpenedEdit(null);
  }

  const imagesChanged =
    originalImages.length !== editImages.length ||
    originalImages.some((image, index) => image.url !== editImages[index]?.url);

  function submitEdit(comment: Comment) {
    if (!canComment) return;
    const content = editDraft.trim();
    if (!content && !editImages.length) return;
    if (
      !imagesChanged &&
      content === comment.content &&
      selectedEditMentions.length === 0
    ) {
      cancelEditing();
      return;
    }
    cancelEditing();
    const vars = {
      id: comment.id,
      content,
      ...(imagesChanged
        ? {
            attachments: reviewCommentEditAttachments(
              commentMedia(openedEdit ?? comment),
              commentMedia(comment),
              editImages,
            ),
          }
        : {}),
      ...mentionArgs(editDraft, editMentions),
    };
    sentEdits.current.set(comment.id, {
      vars,
      restore: () => {
        const current = visibleCommentsRef.current.find(
          (item) => item.id === comment.id,
        );
        if (!current || current.content !== comment.content) return;
        edit.update(edit.draft);
        setOpenedEdit((active) => active ?? current);
      },
    });
    updateComment.mutate(vars);
  }

  function changeDraft(
    change: { text: string } | { images: ReviewCommentImage[] },
  ) {
    const hasContent =
      ("text" in change ? change.text : draft).trim() ||
      ("images" in change ? change.images : draftImages).length;
    newDraft.update({
      ...change,
      context: hasContent
        ? (draftAtMs ?? getCurrentMs?.() ?? currentMs)
        : undefined,
    });
    clearSendFailed("comment");
  }

  const sendFailedAlert = (
    <p
      role="alert"
      className={cn(
        "text-[11px] text-destructive",
        isConversationPresentation ? "px-1 pt-1.5" : "px-4 pb-3",
      )}
    >
      {t("notificationsRoute.sendFailed")}
    </p>
  );

  const composer = (
    <>
      <CommentComposer
        imageDraft={
          isSignedIn && canComment
            ? {
                images: draftImages,
                imageTarget: newDraft.target,
                onImagesChange: (images) => changeDraft({ images }),
              }
            : undefined
        }
        draft={draft}
        currentMs={draftAtMs ?? currentMs}
        currentUserEmail={currentUserEmail}
        currentUserName={currentUserName}
        isSignedIn={isSignedIn}
        isConversationPresentation={isConversationPresentation}
        isInlinePresentation={isInlinePresentation}
        enableComments={enableComments}
        canComment={canComment}
        onDraftChange={(text) => changeDraft({ text })}
        mentions={draftMentions}
        onMentionsChange={newDraft.setMentions}
        members={mentionMembers}
        onSubmit={() => submitDraft(draft, null)}
        onUnauthenticated={onUnauthenticated}
      />
      {sendFailed === "comment" ? sendFailedAlert : null}
    </>
  );

  const renderCommentNode = (
    node: CommentThreadNode,
    depth: number,
    threadResolved: boolean,
    ancestors = new Set<string>(),
  ): ReactNode => {
    if (ancestors.has(node.comment.id)) return null;
    const nextAncestors = new Set(ancestors).add(node.comment.id);
    const replyAllowed = depth < MAX_COMMENT_REPLY_DEPTH;
    const childDepth = Math.min(depth + 1, MAX_COMMENT_REPLY_DEPTH);
    const failedSend = failedSends.find(
      (failed) => failed.comment === node.comment,
    );
    return (
      <li
        key={node.comment.id}
        className={cn(depth === 0 && !isInlinePresentation && "px-3")}
      >
        <CommentCard
          comment={node.comment}
          formatRelativeTime={formatters.formatRelativeTime}
          currentUserEmail={currentUserEmail}
          canComment={canComment}
          canDelete={canDeleteOwnComments}
          onSeek={onSeek}
          onReply={() => openReply(node.comment)}
          onDelete={(id) => remove.mutate({ id })}
          isEditing={canComment && editingId === node.comment.id}
          editImageDraft={
            editingId === node.comment.id
              ? {
                  images: editImages,
                  imageTarget: edit.target,
                  onImagesChange: edit.setImages,
                  maxImages: Math.max(
                    0,
                    MAX_REVIEW_COMMENT_IMAGES -
                      reviewCommentHiddenAttachments(commentMedia(node.comment))
                        .length,
                  ),
                }
              : undefined
          }
          imagesChanged={imagesChanged}
          editDraft={editDraft}
          onEditDraftChange={edit.setText}
          editMentions={editMentions}
          onEditMentionsChange={edit.setMentions}
          hasSelectedEditMentions={selectedEditMentions.length > 0}
          members={mentionMembers}
          onStartEdit={() => startEditing(node.comment)}
          onCancelEdit={cancelEditing}
          onSaveEdit={() => submitEdit(node.comment)}
          onReact={(commentId, emoji) =>
            reactToComment.mutate({ commentId, emoji })
          }
          onUnauthenticated={onUnauthenticated}
          canReply={replyAllowed && !threadResolved}
          threadResolved={depth === 0 && threadResolved}
          onChangeResolution={
            depth === 0 && mayChangeResolution(node.comment)
              ? () =>
                  changeResolution.mutate({
                    id: node.comment.id,
                    resolved: !threadResolved,
                  })
              : undefined
          }
          resolving={
            changeResolution.isPending &&
            changeResolution.variables.id === node.comment.id
          }
          isReply={depth > 0}
          sendFailure={
            failedSend
              ? {
                  onRetry: canComment
                    ? () => retryFailedSend(failedSend)
                    : undefined,
                  onDelete: () => dropFailedSend(failedSend),
                }
              : undefined
          }
        />
        {canComment &&
        replyAllowed &&
        !threadResolved &&
        replyTo?.id === node.comment.id ? (
          <div className="ps-8">
            <InlineReplyComposer
              key={replyFocusRequest}
              imageDraft={{
                images: replyImages,
                imageTarget: reply.target,
                onImagesChange: (images) => {
                  reply.setImages(images);
                  clearSendFailed("reply");
                },
              }}
              draft={replyDraft}
              currentUserEmail={currentUserEmail}
              currentUserName={currentUserName}
              onDraftChange={(value) => {
                reply.setText(value);
                clearSendFailed("reply");
              }}
              mentions={replyMentions}
              onMentionsChange={reply.setMentions}
              members={mentionMembers}
              onCancel={() => {
                reply.clear();
                setReplyTo(null);
                clearSendFailed("reply");
              }}
              onSubmit={() => submitDraft(replyDraft, replyTo)}
            />
            {sendFailed === "reply" ? sendFailedAlert : null}
          </div>
        ) : null}
        {node.children.length > 0 ? (
          <ul
            className={cn(
              "flex flex-col gap-0",
              depth >= MAX_COMMENT_REPLY_DEPTH ? "ps-0" : "ps-8",
            )}
          >
            {node.children.map((child) =>
              renderCommentNode(
                child,
                childDepth,
                threadResolved,
                nextAncestors,
              ),
            )}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-transparent">
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto",
          isInlinePresentation && "overscroll-contain",
          isSharePresentation && "flex min-h-0 flex-col",
        )}
      >
        {threadRoots.length === 0 ? (
          <EmptyCommentsState
            enableComments={enableComments}
            isSharePresentation={isSharePresentation}
          />
        ) : (
          <ul
            className={cn(
              "flex flex-col gap-5",
              isInlinePresentation && "gap-0 pb-16",
            )}
          >
            {threadRoots.map((root) =>
              renderCommentNode(root, 0, Boolean(root.comment.resolved)),
            )}
          </ul>
        )}
      </div>

      {isInlinePresentation && enableComments ? (
        <div className="pointer-events-none relative z-10 -mt-16 shrink-0 bg-transparent pt-16">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 z-0 h-16 bg-gradient-to-b from-background/0 to-background lg:from-background/0 lg:to-background"
          />
          <div className="pointer-events-auto relative z-10 bg-background">
            {composer}
          </div>
        </div>
      ) : isSharePresentation && enableComments ? (
        <div className="px-4 py-4">{composer}</div>
      ) : !isSharePresentation && !isInlinePresentation ? (
        composer
      ) : null}
    </div>
  );
}

function EmptyCommentsState({
  enableComments,
  isSharePresentation,
}: {
  enableComments: boolean;
  isSharePresentation: boolean;
}) {
  const t = useT();
  if (!enableComments) {
    return (
      <Empty
        className={cn(
          "gap-2 rounded-none px-8 py-10",
          isSharePresentation ? "flex-1" : "min-h-full",
        )}
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconMessageCircle />
          </EmptyMedia>
          <EmptyTitle className="text-sm font-medium text-muted-foreground">
            {t("commentsPanel.disabled")}
          </EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Empty
      className={cn(
        "gap-2 rounded-none px-8 py-10",
        isSharePresentation ? "flex-1" : "min-h-full",
      )}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconMessageCircle />
        </EmptyMedia>
        <EmptyTitle className="text-sm font-medium text-muted-foreground">
          {t("commentsPanel.beFirst")}
        </EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

function CommentComposer({
  imageDraft,
  draft,
  currentMs,
  currentUserEmail,
  currentUserName,
  isSignedIn,
  isConversationPresentation,
  isInlinePresentation,
  enableComments,
  canComment,
  onDraftChange,
  mentions,
  onMentionsChange,
  members,
  onSubmit,
  onUnauthenticated,
}: {
  imageDraft?: ClipImageDraft | undefined;
  draft: string;
  currentMs: number;
  currentUserEmail?: string | undefined;
  currentUserName?: string | undefined;
  isSignedIn: boolean;
  isConversationPresentation: boolean;
  isInlinePresentation: boolean;
  enableComments: boolean;
  canComment: boolean;
  onDraftChange: (value: string) => void;
  mentions: readonly ReviewMention[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  members: readonly MentionMember[];
  onSubmit: () => void;
  onUnauthenticated?: ((intent: "comment" | "react") => void) | undefined;
}) {
  const t = useT();
  const avatarUrl = useAvatarUrl(currentUserEmail);
  if (!enableComments) {
    return (
      <div className="p-3 text-xs text-muted-foreground">
        {t("commentsPanel.disabled")}
      </div>
    );
  }

  if (!canComment && isSignedIn) return null;

  if (!isSignedIn && onUnauthenticated) {
    return (
      <Button
        type="button"
        variant="outline"
        className="w-full justify-start text-muted-foreground"
        onClick={() => onUnauthenticated("comment")}
      >
        {t("commentsPanel.signInToComment")}
      </Button>
    );
  }

  if (isInlinePresentation) {
    return (
      <CommentSubmissionWidget
        imageDraft={imageDraft}
        draft={draft}
        onDraftChange={onDraftChange}
        mentions={mentions}
        onMentionsChange={onMentionsChange}
        members={members}
        onSubmit={onSubmit}
      />
    );
  }

  const box = (
    <ClipCommentBox
      imageDraft={imageDraft}
      value={draft}
      onChange={onDraftChange}
      mentions={mentions}
      onMentionsChange={onMentionsChange}
      members={members}
      onSubmit={onSubmit}
      placeholder={t("commentsPanel.leaveComment")}
      commentLabel={t("commentsPanel.commentButton")}
      className="flex-1"
    />
  );

  if (!isConversationPresentation) {
    return (
      <div className="space-y-2 p-3">
        <div className="px-1 text-[11px] text-muted-foreground">
          {t("commentsPanel.commentAt")}{" "}
          <span className="font-mono">{msToClock(currentMs)}</span>
        </div>
        {box}
      </div>
    );
  }

  const displayName =
    currentUserName || currentUserEmail || t("recordingInsights.anonymous");
  return (
    <div className="flex items-start gap-2">
      <Avatar className="mt-1.5 size-7 shrink-0">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
        <AvatarFallback className="bg-primary/15 text-xs text-primary">
          {initials(displayName)}
        </AvatarFallback>
      </Avatar>
      {box}
    </div>
  );
}

function InlineReplyComposer({
  imageDraft,
  draft,
  currentUserEmail,
  currentUserName,
  onDraftChange,
  mentions,
  onMentionsChange,
  members,
  onCancel,
  onSubmit,
}: {
  imageDraft: ClipImageDraft;
  draft: string;
  currentUserEmail?: string;
  currentUserName?: string;
  onDraftChange: (value: string) => void;
  mentions: readonly ReviewMention[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  members: readonly MentionMember[];
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const t = useT();
  const avatarUrl = useAvatarUrl(currentUserEmail);
  const displayName =
    currentUserName || currentUserEmail || t("recordingInsights.anonymous");

  return (
    <div className="flex items-start gap-2.5">
      <Avatar className="mt-2 size-6 shrink-0">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName} /> : null}
        <AvatarFallback className="bg-primary/15 text-[10px] text-primary">
          {initials(displayName)}
        </AvatarFallback>
      </Avatar>
      <ClipCommentBox
        imageDraft={imageDraft}
        variant="reply"
        autoFocus
        value={draft}
        onChange={onDraftChange}
        mentions={mentions}
        onMentionsChange={onMentionsChange}
        members={members}
        onSubmit={onSubmit}
        placeholder={t("commentsPanel.writeReply")}
        commentLabel={t("commentsPanel.reply")}
        onEscape={onCancel}
        className="flex-1"
      />
    </div>
  );
}

function InlineEditComposer({
  imageDraft,
  imagesChanged,
  draft,
  originalContent,
  onDraftChange,
  mentions,
  onMentionsChange,
  hasSelectedMentions,
  members,
  onCancel,
  onSubmit,
}: {
  imageDraft?: ClipImageDraft | undefined;
  imagesChanged: boolean;
  draft: string;
  originalContent: string;
  onDraftChange: (value: string) => void;
  mentions: readonly ReviewMention[];
  onMentionsChange: (mentions: ReviewMention[]) => void;
  hasSelectedMentions: boolean;
  members: readonly MentionMember[];
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const t = useT();

  return (
    <div className="mt-2 grid gap-1">
      <ClipCommentBox
        imageDraft={imageDraft}
        autoFocus
        value={draft}
        onChange={onDraftChange}
        mentions={mentions}
        onMentionsChange={onMentionsChange}
        members={members}
        onSubmit={onSubmit}
        placeholder={t("commentsPanel.editComment")}
        commentLabel={t("common.save")}
        submitDisabled={
          draft.trim() === originalContent.trim() &&
          !hasSelectedMentions &&
          !imagesChanged
        }
        onEscape={onCancel}
      />
      <div className="flex justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}

function CommentCard({
  editImageDraft,
  imagesChanged,
  comment,
  formatRelativeTime,
  currentUserEmail,
  canComment,
  canDelete,
  editDraft,
  isEditing,
  onSeek,
  onReply,
  onDelete,
  onEditDraftChange,
  editMentions,
  onEditMentionsChange,
  hasSelectedEditMentions,
  members,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onReact,
  onUnauthenticated,
  canReply = true,
  threadResolved = false,
  onChangeResolution,
  resolving,
  isReply,
  sendFailure,
}: {
  comment: Comment;
  editImageDraft?: ClipImageDraft | undefined;
  imagesChanged: boolean;
  formatRelativeTime: ReturnType<typeof useFormatters>["formatRelativeTime"];
  currentUserEmail?: string;
  canComment: boolean;
  canDelete: boolean;
  editDraft: string;
  isEditing: boolean;
  onSeek: (ms: number) => void;
  onReply: () => void;
  onDelete: (id: string) => void;
  onEditDraftChange: (value: string) => void;
  editMentions: readonly ReviewMention[];
  onEditMentionsChange: (mentions: ReviewMention[]) => void;
  hasSelectedEditMentions: boolean;
  members: readonly MentionMember[];
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onReact: (commentId: string, emoji: string) => void;
  onUnauthenticated?: (intent: "comment" | "react") => void;
  canReply?: boolean;
  threadResolved?: boolean;
  onChangeResolution?: (() => void) | undefined;
  resolving: boolean;
  isReply?: boolean;
  sendFailure?: { onRetry?: (() => void) | undefined; onDelete: () => void };
}) {
  const t = useT();
  const reactions = parseReactions(comment.emojiReactionsJson);
  const isOwner =
    !!currentUserEmail &&
    (comment.authorEmail ?? "").trim().toLowerCase() ===
      currentUserEmail.trim().toLowerCase();
  const canParticipate =
    canComment || (!currentUserEmail && Boolean(onUnauthenticated));

  const avatarUrl = useAvatarUrl(comment.authorEmail);
  const commentAuthor =
    comment.authorName ||
    (comment.authorEmail ?? "").split("@")[0] ||
    t("recordingInsights.anonymous");

  return (
    <div className="group/comment flex items-start gap-2 pt-2">
      <Avatar className="size-6 shrink-0">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt={commentAuthor} /> : null}
        <AvatarFallback className="bg-primary text-[10px] text-primary-foreground">
          {initials(commentAuthor)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex h-6 items-center gap-1.5">
          <span className="min-w-0 truncate text-sm font-medium leading-5 text-foreground">
            {commentAuthor}
          </span>
          <span className="text-xs leading-4 text-muted-foreground">
            {relativeTime(comment.createdAt, formatRelativeTime)}
          </span>
          {threadResolved ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs leading-4 text-muted-foreground">
              <IconCircleCheck className="size-3" />
              {t("commentsPanel.resolved")}
            </span>
          ) : null}
          {!isReply ? (
            <button
              type="button"
              onClick={() => onSeek(comment.videoTimestampMs)}
              className="ms-auto rounded-sm font-mono text-xs leading-4 text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {msToClock(comment.videoTimestampMs)}
            </button>
          ) : null}
        </div>
        {isEditing ? (
          <InlineEditComposer
            imageDraft={editImageDraft}
            imagesChanged={imagesChanged}
            draft={editDraft}
            originalContent={comment.content}
            onDraftChange={onEditDraftChange}
            mentions={editMentions}
            onMentionsChange={onEditMentionsChange}
            hasSelectedMentions={hasSelectedEditMentions}
            members={members}
            onCancel={onCancelEdit}
            onSubmit={onSaveEdit}
          />
        ) : (
          <>
            <CommentBody
              body={comment.content}
              mentions={comment.mentions?.map(({ name }) => ({ label: name }))}
              className="mt-0.5 text-sm leading-5 text-foreground [overflow-wrap:anywhere]"
              linkClassName="text-link underline-offset-2 hover:underline"
            />
            <ReviewCommentAttachmentStrip comment={commentMedia(comment)} />

            {sendFailure ? (
              <div className="mt-1 flex min-h-7 items-center gap-0.5 text-xs">
                <p role="alert" className="me-1 text-destructive">
                  {t("notificationsRoute.sendFailed")}
                </p>
                {sendFailure.onRetry ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={sendFailure.onRetry}
                    className="h-7 rounded-md px-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    {t("libraryGrid.retry")}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={sendFailure.onDelete}
                  className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  {t("commentsPanel.delete")}
                </Button>
              </div>
            ) : (
              <div
                data-comment-actions
                className="mt-1 flex min-h-7 min-w-0 flex-nowrap items-center gap-0.5 overflow-x-auto text-xs text-muted-foreground"
              >
                {canParticipate && canReply ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onReply}
                    className="h-7 gap-1.5 rounded-md px-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    <IconCornerDownRight className="size-3" />
                    {t("commentsPanel.reply")}
                  </Button>
                ) : null}

                {onChangeResolution ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onChangeResolution}
                    disabled={resolving}
                    className="h-7 gap-1.5 rounded-md px-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    {threadResolved ? (
                      <IconArrowBackUp className="size-3" />
                    ) : (
                      <IconCircleCheck className="size-3" />
                    )}
                    {threadResolved
                      ? t("commentsPanel.unresolve")
                      : t("commentsPanel.resolve")}
                  </Button>
                ) : null}

                <ReviewReactionBar
                  reactions={Object.entries(reactions).map(
                    ([reaction, users]) => ({
                      reaction,
                      count: users.length,
                      reactedByMe:
                        !!currentUserEmail && users.includes(currentUserEmail),
                    }),
                  )}
                  choices={REACTION_EMOJIS}
                  canReact={canParticipate}
                  showSingleCount
                  className="flex-nowrap"
                  addButtonClassName="text-foreground hover:bg-accent hover:text-accent-foreground"
                  chipClassName="h-7 min-w-7 shrink-0 px-1.5 font-normal aria-pressed:text-primary"
                  addReactionLabel={t("commentsPanel.react")}
                  reactionLabel={({ emoji, count }) =>
                    `${t("commentsPanel.react")} ${emoji} (${count})`
                  }
                  onReact={(emoji) => {
                    if (!currentUserEmail) {
                      onUnauthenticated?.("react");
                      return;
                    }
                    onReact(comment.id, emoji);
                  }}
                />

                {isOwner && (canComment || canDelete) ? (
                  <ReviewCommentMenu
                    onEdit={canComment ? onStartEdit : undefined}
                    onDelete={
                      canDelete ? () => onDelete(comment.id) : undefined
                    }
                    moreActionsLabel={t("commentsPanel.moreActions", {
                      author: commentAuthor,
                    })}
                    editLabel={t("commentsPanel.editComment")}
                    deleteLabel={t("commentsPanel.delete")}
                    className="pointer-events-none ms-auto size-7 rounded-md text-muted-foreground opacity-0 transition-opacity [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto group-hover/comment:pointer-events-auto group-hover/comment:opacity-100 group-focus-within/comment:pointer-events-auto group-focus-within/comment:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-accent hover:text-accent-foreground"
                  />
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function parseReactions(raw: string): Record<string, string[]> {
  try {
    const v = JSON.parse(raw ?? "{}");
    if (v && typeof v === "object") return v as Record<string, string[]>;
  } catch {}
  return {};
}

function commentMentions(
  text: string,
  mentions: readonly ReviewMention[],
): CommentMention[] {
  return mentionsForCommentText(text, clipCommentMentions(text, mentions));
}

function mentionArgs(
  text: string,
  mentions: readonly ReviewMention[],
): { mentions?: CommentMention[] } {
  const present = commentMentions(text, mentions);
  return present.length > 0 ? { mentions: present } : {};
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function relativeTime(
  iso: string,
  formatRelativeTime: ReturnType<typeof useFormatters>["formatRelativeTime"],
  now = Date.now(),
): string {
  const timestamp = new Date(iso).getTime();
  if (!Number.isFinite(timestamp)) return "";

  const deltaSeconds = (timestamp - now) / 1000;
  const absoluteSeconds = Math.abs(deltaSeconds);
  if (absoluteSeconds < 60) {
    return formatRelativeTime(0, "second", { numeric: "auto" });
  }
  if (absoluteSeconds < 3600) {
    return formatRelativeTime(Math.trunc(deltaSeconds / 60), "minute");
  }
  if (absoluteSeconds < 86400) {
    return formatRelativeTime(Math.trunc(deltaSeconds / 3600), "hour");
  }
  if (absoluteSeconds < 30 * 86400) {
    return formatRelativeTime(Math.trunc(deltaSeconds / 86400), "day");
  }
  if (absoluteSeconds < 365 * 86400) {
    return formatRelativeTime(Math.trunc(deltaSeconds / (30 * 86400)), "month");
  }
  return formatRelativeTime(Math.trunc(deltaSeconds / (365 * 86400)), "year");
}
