import { useT } from "@agent-native/core/client/i18n";
import { mcpConnectHostLabel } from "@agent-native/core/shared/mcp-connect-content";
import type { TiptapComposerHandle } from "@agent-native/toolkit/composer";
import { isCommentAnchorBlockType } from "@shared/comment-block-anchor";
import {
  commentMentionsForText,
  isT3AgentMention,
  t3AgentName,
} from "@shared/comment-mentions";
import { IconDots } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useCreateComment,
  useDeleteComment,
  useEditComment,
  useReactToComment,
  type Comment,
} from "@/hooks/use-comments";

import { AgentAvatar, modelDisplayName } from "./agent-identity";
import { draftImages, draftMention, useCommentDraft } from "./comment-drafts";
import { CommentComposer } from "./CommentComposer";
import { CommentConfirmDialog } from "./CommentConfirmDialog";
import type { CommentIdentity } from "./CommentIdentity";
import { CommentImages } from "./CommentImages";
import { AddReactionButton, CommentReactionChips } from "./CommentReactions";
import {
  CommentAgentBadge,
  CommentAvatar,
  CommentIconButton,
  CommentQuietActions,
  CommentRow,
  renderCommentBody,
  useCommentTimestamp,
} from "./CommentRow";
import { T3AgentRequestLine } from "./T3AgentRequestLine";

/** Why delete-comment refused, by its error code. */
const DELETE_REFUSALS: Record<string, string> = {
  comment_thread_changed: "comments.deleteRefusedReplied",
  comment_synced_with_notion: "comments.deleteRefusedNotion",
  comment_ai_already_active: "comments.deleteRefusedAiWorking",
  comment_ai_suggestion_pending: "comments.deleteRefusedAiSuggestion",
  comment_thread_busy: "comments.deleteRefusedBusy",
};

/**
 * What takes focus once a delete has removed a comment's row, menu and all:
 * the thread a deleted reply was in, or the thread after (or before) a
 * deleted one.
 */
function focusAfterDelete(
  row: HTMLElement | null,
  deletesThread: boolean,
): HTMLElement | null {
  const card = row?.closest<HTMLElement>("[data-thread-card]");
  if (!card || !deletesThread) return card ?? null;
  const cards = [
    ...(card
      .closest("[data-comments-sidebar]")
      ?.querySelectorAll<HTMLElement>("[data-thread-card]") ?? []),
  ];
  const index = cards.indexOf(card);
  if (index < 0) return null;
  return (
    cards.find((_, at) => at === index + 1) ??
    cards.find((_, at) => at === index - 1) ??
    null
  );
}

export function getAiCommentSource(
  submissionSource: string | null | undefined,
): "mcp" | "agent" | "t3-code" | null {
  return submissionSource === "mcp" ||
    submissionSource === "agent" ||
    submissionSource === "t3-code"
    ? submissionSource
    : null;
}

/**
 * The pill on a comment or suggested edit an agent wrote, through MCP or the
 * in-app agent. It names the outside agent, such as Claude Code, when its MCP
 * client said which it was, and reads "Agent" otherwise. The author is still
 * the accountable person; the tooltip says so.
 */
export function AgentAttributionBadge({
  source,
  authorName,
  client,
  model,
}: {
  source: "mcp" | "agent" | "t3-code";
  authorName: string;
  /** The MCP host id the agent's client reported, such as `claude-code`. */
  client?: string | null | undefined;
  model?: string | null | undefined;
}) {
  const t = useT();
  const attribution = t("comments.aiAttribution", { name: authorName });
  const sourceLabel = t(
    source === "mcp"
      ? "comments.aiSourceMcp"
      : source === "t3-code"
        ? "comments.aiSourceT3Code"
        : "comments.aiSourceAgent",
  );
  const clientLabel =
    source === "t3-code"
      ? (t3AgentName(client) ?? mcpConnectHostLabel(client) ?? null)
      : source === "mcp"
        ? (mcpConnectHostLabel(client) ?? null)
        : null;
  const modelLabel = model ? modelDisplayName(model) : null;
  const title = modelLabel ?? clientLabel;

  return (
    <span
      data-comment-ai-attribution={source}
      data-comment-ai-client={clientLabel ? client : undefined}
      className="contents"
    >
      <CommentAgentBadge
        label={clientLabel ?? undefined}
        ariaLabel={[clientLabel, attribution, sourceLabel, modelLabel]
          .filter(Boolean)
          .join(". ")}
        details={
          <span className="grid gap-0.5">
            {title ? <span className="font-medium">{title}</span> : null}
            <span>{attribution}</span>
            <span className="text-muted-foreground">{sourceLabel}</span>
          </span>
        }
      />
    </span>
  );
}

export function CommentAttributionBadge({ comment }: { comment: Comment }) {
  const source = getAiCommentSource(comment.submission_source);
  if (!source) return null;
  return (
    <AgentAttributionBadge
      source={source}
      authorName={
        comment.author_name ?? comment.author_email.replace(/@.*$/, "")
      }
      client={comment.author_client}
      model={comment.author_model}
    />
  );
}

function isT3Tagging(comment: Comment) {
  return comment.mentions.some(isT3AgentMention);
}

export function CommentEntry({
  comment,
  documentId,
  currentUserEmail,
  currentUserName,
  canComment,
  headerActions,
  revealActions = "always",
  replyAction,
  footer,
  body,
  canDeleteThread = false,
  keepsAppliedAiChange = false,
  onOpenAiConversation,
  onCreatedCommentConfirmed,
  onDeletingThread,
}: {
  comment: Comment;
  documentId: string;
  currentUserEmail?: string;
  currentUserName?: string;
  canComment: boolean;
  /**
   * On a thread's first comment, whether its author may delete the thread:
   * no one else has written in it and nothing is working on it.
   */
  canDeleteThread?: boolean;
  /**
   * Whether the AI changed the page from this thread and hasn't undone it.
   * The change stays when the thread goes, but undoing or reviewing it from
   * the thread doesn't, so the confirmation says so.
   */
  keepsAppliedAiChange?: boolean;
  /** Thread-level actions (resolve, accept) shown after this row's menu. */
  headerActions?: ReactNode;
  revealActions?: "always" | "hover";
  /**
   * The panel feed's inline "Reply" action. When set, Reply and the reaction
   * picker sit in one row under the comment instead of in the header.
   */
  replyAction?: ReactNode;
  footer?: ReactNode;
  /** Shown instead of the stored text, which then cannot be edited here. */
  body?: ReactNode;
  onOpenAiConversation?: () => void;
  onCreatedCommentConfirmed?: (operationId: string) => void;
  onDeletingThread?: () => () => void;
}) {
  const t = useT();
  const timestamp = useCommentTimestamp();
  const edit = useEditComment();
  const remove = useDeleteComment();
  const react = useReactToComment();
  const create = useCreateComment({
    email: currentUserEmail ?? null,
    name: currentUserName ?? null,
  });
  const [checking, setChecking] = useState(false);
  const [checkedUnresolvedOperationId, setCheckedUnresolvedOperationId] =
    useState<string | null>(null);
  const sourceDraft = useCommentDraft(
    comment.parent_id ? `reply:${documentId}:${comment.thread_id}` : "pending",
  );
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const savedImages = comment.attachments ?? [];
  const initialDraft = {
    text: comment.content,
    mentions: comment.mentions,
    aiDraft: null,
  };
  const draft = useCommentDraft(`edit:${comment.id}`, initialDraft);
  const editImages = draft.draft.images ?? savedImages;
  const inputRef = useRef<TiptapComposerHandle>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  // Set once a delete lands: where focus goes when the row goes.
  const focusAfterDeleteRef = useRef<HTMLElement | null>(null);
  useEffect(
    () => () => {
      const target = focusAfterDeleteRef.current;
      // Focus was in the row or its dialog, so it fell to the page with them.
      const fell =
        !document.activeElement || document.activeElement === document.body;
      if (target?.isConnected && fell) target.focus({ preventScroll: true });
    },
    [],
  );
  const pending = comment.mutation?.status === "pending";
  const showMutationStatus =
    comment.mutation?.kind !== "resolve" || !comment.parent_id;
  const aiAuthored = comment.actorKind === "agent" && !!comment.author_model;
  const t3Line = isT3Tagging(comment) ? (
    <T3AgentRequestLine commentId={comment.id} />
  ) : null;
  const aiSource = getAiCommentSource(comment.submission_source);
  const personName = comment.author_name ?? comment.author_email.split("@")[0];
  const visibleAuthor =
    aiAuthored && aiSource === "t3-code"
      ? t("comments.t3AgentAuthor", {
          agent:
            t3AgentName(comment.author_client) ??
            mcpConnectHostLabel(comment.author_client) ??
            modelDisplayName(comment.author_model),
          name: personName,
        })
      : aiAuthored
        ? modelDisplayName(comment.author_model)
        : personName;
  const identity: CommentIdentity = aiAuthored
    ? {
        kind: "agent",
        model: comment.author_model ?? null,
        run: {
          effort: comment.author_effort ?? null,
          ranAt: comment.created_at,
          threadId:
            aiSource === "t3-code"
              ? null
              : (comment.submission_thread_id ?? null),
          canOpen:
            !!currentUserEmail &&
            currentUserEmail.toLowerCase() ===
              comment.author_email.toLowerCase(),
        },
        ...(aiSource
          ? {
              onBehalfOf: {
                name:
                  comment.author_name ??
                  comment.author_email.replace(/@.*$/, ""),
                source: aiSource,
                client: comment.author_client,
              },
            }
          : {}),
      }
    : {
        kind: "person",
        email: comment.author_email,
        name: comment.author_name ?? comment.author_email.split("@")[0],
      };
  const canEdit =
    canComment &&
    !!currentUserEmail &&
    currentUserEmail.toLowerCase() === comment.author_email.toLowerCase() &&
    !pending &&
    comment.mutation?.kind !== "create" &&
    body === undefined;
  // A thread's first comment deletes the thread. Notion sync would bring a
  // synced comment back, so those are deleted in Notion.
  const deletesThread = !comment.parent_id;
  const canDelete =
    canEdit &&
    !comment.notion_comment_id &&
    (!deletesThread || canDeleteThread);
  const confirmDelete = async () => {
    // Found now, while this row is still here to start from.
    const nextFocus = focusAfterDelete(menuRef.current, deletesThread);
    const deleteFailed = deletesThread ? onDeletingThread?.() : undefined;
    try {
      await remove.mutateAsync({ id: comment.id, documentId });
      // The dialog hands focus back to this row's menu, which the delete
      // takes away with the row.
      focusAfterDeleteRef.current = nextFocus;
      setConfirmingDelete(false);
    } catch (error) {
      deleteFailed?.();
      const reason =
        DELETE_REFUSALS[
          String((error as { errorCode?: unknown } | null)?.errorCode)
        ];
      toast.error(t("empty.genericError"), {
        description: reason
          ? t(reason)
          : error instanceof Error
            ? error.message
            : undefined,
      });
    }
  };
  const checkSaved = async () => {
    if (!comment.mutation?.ambiguous || checking) return;
    const submitted = sourceDraft.getSubmittedDraft(
      comment.mutation.operationId,
    );
    setChecking(true);
    try {
      const result = await create.reconcileAmbiguous(
        documentId,
        comment.mutation.operationId,
      );
      if (result === "confirmed" && submitted) {
        sourceDraft.clearIfUnchanged(submitted);
      }
      if (result === "confirmed") {
        onCreatedCommentConfirmed?.(comment.mutation.operationId);
      }
      setCheckedUnresolvedOperationId(
        result === "unresolved" ? comment.mutation.operationId : null,
      );
    } catch (error) {
      toast.error(t("empty.genericError"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setChecking(false);
    }
  };
  const retryUnconfirmed = async () => {
    const operationId = comment.mutation?.operationId;
    if (
      !comment.mutation?.ambiguous ||
      checkedUnresolvedOperationId !== operationId ||
      checking ||
      !canComment
    )
      return;
    setChecking(true);
    const blockType = comment.block_type ?? "";
    try {
      await create.mutateAsync({
        clientOperationId: operationId,
        documentId,
        content: comment.content,
        threadId: comment.parent_id ? comment.thread_id : undefined,
        parentId: comment.parent_id ?? undefined,
        // A new thread keeps what it pointed at: a Property, or text in a tab.
        propertyId: comment.parent_id
          ? undefined
          : (comment.property_id ?? undefined),
        databaseId: comment.parent_id
          ? undefined
          : (comment.property_database_id ?? undefined),
        fieldId: comment.parent_id
          ? undefined
          : (comment.field_id ?? undefined),
        ...(!comment.parent_id &&
        comment.block_id &&
        isCommentAnchorBlockType(blockType)
          ? { blockId: comment.block_id, blockType }
          : {}),
        quotedText: comment.quoted_text ?? undefined,
        anchorPrefix: comment.anchor_prefix ?? undefined,
        anchorSuffix: comment.anchor_suffix ?? undefined,
        anchorStartOffset: comment.anchor_start_offset ?? undefined,
        mentions: JSON.stringify(comment.mentions),
        attachments: comment.attachments,
      });
      setCheckedUnresolvedOperationId(null);
      onCreatedCommentConfirmed?.(operationId);
    } catch (error) {
      toast.error(t("empty.genericError"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setChecking(false);
    }
  };
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => menuRef.current?.focus());
  };
  const cancel = () => {
    // An edit on its way out keeps its draft until the save lands.
    if (!edit.isPending) draft.discard();
    close();
  };
  // Compared as a save would store them: the editor reports a mention per
  // pill, the stored comment one per name.
  const imagesEdited =
    draft.draft.images !== undefined &&
    JSON.stringify(draft.draft.images) !== JSON.stringify(savedImages);
  const edited =
    draft.draft.text.trim() !== comment.content.trim() ||
    imagesEdited ||
    commentMentionsForText(
      draft.draft.text,
      draft.draft.mentions.map(draftMention),
    ) !==
      commentMentionsForText(
        comment.content,
        comment.mentions.map(draftMention),
      );
  const save = async () => {
    if (!draft.draft.text.trim() || edit.isPending) return;
    const submitted = draft.draft;
    try {
      await draft.clearOnSuccess(
        submitted,
        edit.mutateAsync(
          {
            id: comment.id,
            documentId,
            content: submitted.text.trim(),
            mentions:
              commentMentionsForText(
                submitted.text,
                submitted.mentions.map(draftMention),
              ) ?? "[]",
            ...(imagesEdited ? { attachments: draftImages(submitted) } : {}),
          },
          {
            onSuccess: close,
            onError: () => inputRef.current?.focus(),
          },
        ),
      );
    } catch (error) {
      toast.error(t("empty.genericError"), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };
  const reactions = comment.reactions ?? [];
  const canReact =
    canComment && !pending && comment.mutation?.kind !== "create";
  const toggleReaction = (reaction: string, active: boolean) =>
    react.mutate(
      { documentId, commentId: comment.id, reaction, active },
      {
        onError: (error) =>
          toast.error(t("empty.genericError"), {
            description: error instanceof Error ? error.message : undefined,
          }),
      },
    );
  const feedLayout = replyAction !== undefined && revealActions === "always";
  const hoverOnly =
    "opacity-0 group-hover/comment:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100";
  const reactionIsQuiet = !feedLayout && revealActions === "always";
  const addReaction =
    canReact && !editing ? (
      <AddReactionButton
        className={reactionIsQuiet ? hoverOnly : undefined}
        onSelect={(reaction) =>
          toggleReaction(
            reaction,
            !reactions.find((entry) => entry.reaction === reaction)
              ?.reactedByMe,
          )
        }
      />
    ) : null;
  const menu =
    (canEdit || onOpenAiConversation) && !editing ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <CommentIconButton
            ref={menuRef}
            aria-label={t("comments.commentActions")}
          >
            <IconDots size={18} />
          </CommentIconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" data-comment-menu>
          <DropdownMenuGroup>
            {canEdit ? (
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                {t("comments.edit")}
              </DropdownMenuItem>
            ) : null}
            {onOpenAiConversation ? (
              <DropdownMenuItem onSelect={onOpenAiConversation}>
                {t("comments.aiOpenConversation")}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
          {canDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setConfirmingDelete(true)}
              >
                {t(
                  deletesThread
                    ? "comments.deleteThread"
                    : "comments.deleteComment",
                )}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;
  const deleteDialog = canDelete ? (
    <CommentConfirmDialog
      open={confirmingDelete}
      onCancel={() => setConfirmingDelete(false)}
      title={t(
        deletesThread
          ? "comments.deleteThreadQuestion"
          : "comments.deleteCommentQuestion",
      )}
      description={t(
        !deletesThread
          ? "comments.deleteCommentDescription"
          : keepsAppliedAiChange
            ? "comments.deleteThreadAiChangeDescription"
            : "comments.deleteThreadDescription",
      )}
      cancelLabel={t("comments.cancel")}
      confirmLabel={
        remove.isPending ? t("comments.deleting") : t("comments.delete")
      }
      onConfirm={() => void confirmDelete()}
      busy={remove.isPending}
      onClosed={() => menuRef.current?.focus()}
    />
  ) : null;
  const time = timestamp(comment.created_at);
  const saveStatus = (
    <>
      {pending && showMutationStatus && (
        <span role="status" className="block text-xs text-muted-foreground">
          {t("comments.saving")}
        </span>
      )}
      {comment.mutation?.ambiguous && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={checking}
            onClick={checkSaved}
          >
            {t("comments.checkSaved")}
          </Button>
          {checkedUnresolvedOperationId === comment.mutation.operationId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={checking || !canComment}
              onClick={retryUnconfirmed}
            >
              {t("comments.retry")}
            </Button>
          )}
        </>
      )}
      {comment.mutation?.status === "error" && showMutationStatus && (
        <span role="alert" className="block text-xs text-destructive">
          {t(
            comment.mutation.ambiguous
              ? "comments.saveUnconfirmed"
              : "empty.genericError",
          )}
        </span>
      )}
    </>
  );
  const hasSaveStatus =
    (pending && showMutationStatus) ||
    comment.mutation?.ambiguous ||
    (comment.mutation?.status === "error" && showMutationStatus);

  return (
    <CommentRow
      data-comment-id={comment.id}
      onClick={(event) => {
        if (
          editing ||
          (event.target as HTMLElement).closest(
            "button, textarea, [contenteditable=true], [role=menuitem]",
          )
        )
          event.stopPropagation();
      }}
      avatar={
        aiAuthored ? (
          <AgentAvatar model={comment.author_model} />
        ) : (
          <CommentAvatar
            email={comment.author_email}
            name={comment.author_name ?? comment.author_email}
          />
        )
      }
      name={visibleAuthor}
      identity={identity}
      badge={
        aiAuthored ? undefined : <CommentAttributionBadge comment={comment} />
      }
      timestamp={{ ...time, dateTime: comment.created_at }}
      actions={
        (!feedLayout && addReaction) || menu || headerActions ? (
          <>
            {reactionIsQuiet && addReaction ? (
              <CommentQuietActions overlay={!!(menu || headerActions)}>
                {addReaction}
              </CommentQuietActions>
            ) : null}
            {revealActions === "hover" ? addReaction : null}
            {menu}
            {deleteDialog}
            {headerActions}
          </>
        ) : null
      }
      revealActions={revealActions}
      footer={
        hasSaveStatus || footer || reactions.length || feedLayout || t3Line ? (
          <div className="grid gap-1.5">
            {saveStatus}
            {t3Line}
            {feedLayout ? (
              <div
                className="flex flex-wrap items-center gap-1"
                data-comment-action-row
              >
                {replyAction}
                {addReaction}
                <CommentReactionChips
                  reactions={reactions}
                  canReact={canReact}
                  onToggle={toggleReaction}
                />
              </div>
            ) : (
              <CommentReactionChips
                reactions={reactions}
                canReact={canReact}
                onToggle={toggleReaction}
              />
            )}
            {footer}
          </div>
        ) : null
      }
    >
      {editing ? (
        <div className="mt-1">
          <CommentComposer
            editing
            ref={inputRef}
            ariaLabel={t("comments.edit")}
            t3Agents={false}
            value={draft.draft.text}
            onChange={draft.setText}
            mentions={draft.draft.mentions}
            onMentionsChange={draft.setMentions}
            images={editImages}
            onImagesChange={draft.setImages}
            imageDocumentId={documentId}
            onSubmit={save}
            onEscape={cancel}
            confirmEscape={edited && !edit.isPending ? "edit" : false}
            autoFocus
            disabled={edit.isPending}
            submitLabel={t("comments.save")}
            onCancel={cancel}
          />
        </div>
      ) : (
        <>
          {body ?? renderCommentBody(comment.content, comment.mentions)}
          <CommentImages images={savedImages} />
        </>
      )}
    </CommentRow>
  );
}
