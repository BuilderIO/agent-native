import { useChatModels } from "@agent-native/core/client/agent-chat";
import { useAvatarUrl } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  DEFAULT_REASONING_EFFORT,
  getReasoningEffortOptionsForModel,
} from "@agent-native/core/shared";
import {
  ReviewCommentComposer,
  type ReviewCommentComposerHandle,
  ReviewCommentImagePicker,
  ReviewCommentImageStrip,
  useReviewCommentImageUpload,
} from "@agent-native/toolkit/app/review";
import {
  PromptComposer,
  type MentionItem,
  type ComposerTextReference,
  type ComposerTextSelection,
  type Reference,
  type TiptapComposerHandle,
} from "@agent-native/toolkit/composer";
import { useFocusWithinThroughPress } from "@agent-native/toolkit/hooks/use-focus-within-through-press";
import { MAX_COMMENT_IMAGES, type CommentImage } from "@shared/comment-images";
import {
  commentMentionKey,
  findCommentMentions,
  followsNameCharacter,
  isMentionNameAt,
  isT3AgentMention,
  literalAtSignTest,
  T3_CODE_MENTION_ENGINE,
  type CommentAgentMention,
} from "@shared/comment-mentions";
import {
  IconArrowUp,
  IconAt,
  IconLoader2,
  IconMoodSmile,
  IconPhoto,
} from "@tabler/icons-react";
import {
  type DragEvent,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useMentionMembers,
  type MentionMember,
} from "@/hooks/use-mention-members";
import {
  discussionThread,
  lastAnsweredThread,
  useT3AgentRequestsContext,
  type T3Agent,
} from "@/hooks/use-t3-agents";
import { cn } from "@/lib/utils";

import { modelDisplayName } from "./agent-identity";
import {
  draftMention,
  sameMentions,
  type MentionEntry,
} from "./comment-drafts";
import {
  COMMENT_IMAGE_ACCEPT,
  commentImageRefusal,
  isStorageUnavailable,
  uploadCommentImage,
  useCommentImageStorage,
} from "./comment-images";
import {
  CommentAiModelList,
  CommentAiSendControl,
  commentAiSelectionKey,
  commentAiSelections,
  connectedCommentAiModel,
  modelAliases,
  type CommentAiMode,
  type CommentAiSelection,
} from "./CommentAiRecipient";
import { CommentConfirmDialog } from "./CommentConfirmDialog";
import { agentMentionMedia, personMentionMedia } from "./CommentIdentity";
import { EmojiPickerPanel } from "./EmojiPicker";
import { imageDisplaySrc } from "./private-media-src";
import { T3ThreadPicker } from "./T3ThreadPicker";

/** The agent a comment is sent to, named the way its chip reads. */
export function aiRecipientMention(
  selection: CommentAiSelection,
): CommentAgentMention {
  return {
    kind: "agent",
    model: selection.model,
    engine: selection.engine,
    provider: selection.provider,
    name: modelDisplayName(selection.model),
  };
}

export function mentionLabel(member: MentionMember): string {
  return member.name?.trim() || member.email.split("@")[0] || member.email;
}

export interface CommentAiSubmitPayload extends CommentAiSelection {
  intent: CommentAiMode;
  effort?: string;
}

export interface CommentAiDraft {
  selection: CommentAiSelection;
  mode: CommentAiMode;
}

/** What Escape would throw away, which picks the confirmation's wording. */
export type CommentDiscardKind = "comment" | "reply" | "edit";

interface CommentComposerProps {
  editing?: boolean;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** Who the draft mentions, one per `@name` chip, in text order. */
  mentions: readonly MentionEntry[];
  /** Called with the chips, in text order, whenever they change. */
  onMentionsChange: (mentions: MentionEntry[]) => void;
  images?: readonly CommentImage[];
  onImagesChange?: (images: CommentImage[]) => void;
  imageDocumentId?: string;
  imageDraftKey?: string;
  onAiSubmit?: (payload: CommentAiSubmitPayload) => void;
  aiDraft?: CommentAiDraft | null;
  onAiDraftChange?: (draft: CommentAiDraft | null) => void;
  aiModelStorageKey?: string;
  t3Agents?: boolean;
  t3Discussion?: string;
  /**
   * The AI can reply or suggest changes but not apply them, as in a Blocks
   * field tab, whose changes are always suggested.
   */
  aiSuggestOnly?: boolean;
  /** Cancels the draft. Open menus close first. */
  onEscape?: () => void;
  /**
   * Set while cancelling would lose unsent text: Escape then asks before
   * calling `onEscape`, worded for this kind of draft.
   */
  confirmEscape?: CommentDiscardKind | false;
  onBlur?: () => void;
  onFocus?: () => void;
  onSelectionChange?: (selection: ComposerTextSelection) => void;
  /** Shows a Cancel button beside Send, for editing or a new comment. */
  onCancel?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  /** Accessible name for the send button. Defaults to "Comment". */
  submitLabel?: string;
  /** Keeps Send disabled even with text, e.g. while the target is invalid. */
  submitDisabled?: boolean;
  /**
   * Rest as a single-line field until focused or filled, the way the reply
   * box sits under a thread. New comments and edits start expanded.
   */
  collapsible?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  className?: string;
}

const AI_REFERENCE_TYPE = "content-comment-ai-recipient";
/** An agent an existing comment mentions; unlike the recipient, it sends nothing. */
const AGENT_REFERENCE_TYPE = "content-comment-agent";
const T3_REFERENCE_TYPE = "content-comment-t3-agent";
const MEMBER_REFERENCE_TYPE = "content-comment-member";
const AI_SIGN_IN_REFERENCE_TYPE = "content-comment-ai-sign-in";
const NO_IMAGES: readonly CommentImage[] = [];
const NO_T3_AGENTS: readonly T3Agent[] = [];

function isFileDrag(event: DragEvent) {
  return Array.from(event.dataTransfer.types).includes("Files");
}
/** Avatar lookups are per-person requests; bound them for large orgs. */
const MEMBER_AVATAR_PROBE_LIMIT = 40;

function providerMedia(selection: CommentAiSelection) {
  return agentMentionMedia(
    selection.model,
    selection.engine,
    selection.provider,
  );
}

/**
 * A draft can carry its mode over from text the AI could apply changes to;
 * where it can only suggest, that mode lets the AI choose instead.
 */
function sendableAiMode(mode: CommentAiMode, suggestOnly = false) {
  return suggestOnly && mode === "apply-resolve" ? "auto" : mode;
}

function aiReference(draft: CommentAiDraft) {
  return {
    label: modelDisplayName(draft.selection.model),
    icon: "agent",
    media: providerMedia(draft.selection),
    source: "content",
    refType: AI_REFERENCE_TYPE,
    refId: commentAiSelectionKey(draft.selection),
    metadata: { selection: draft.selection },
  };
}

/** Reads the same as the chip a picked member item makes. */
function memberReference(person: { email: string; name: string }) {
  return {
    label: person.name,
    media: personMentionMedia(person.email, person.name, undefined),
    source: "content",
    refType: MEMBER_REFERENCE_TYPE,
    refId: person.email,
    metadata: { email: person.email, name: person.name },
  };
}

function agentReference(agent: CommentAgentMention) {
  return {
    label: agent.name,
    icon: "agent",
    media: agentMentionMedia(agent.model, agent.engine, agent.provider),
    source: "content",
    refType: AGENT_REFERENCE_TYPE,
    refId: commentMentionKey(agent),
    metadata: { mention: agent },
  };
}

function t3Reference(mention: CommentAgentMention) {
  return {
    label: mention.name,
    icon: "agent",
    media: agentMentionMedia(mention.model, mention.engine, mention.provider),
    source: "content",
    refType: T3_REFERENCE_TYPE,
    refId: mention.model,
    metadata: { mention },
  };
}

function t3Mention(
  agent: { kind: string; name: string },
  thread: string | null | undefined,
): CommentAgentMention {
  return {
    kind: "agent",
    model: agent.kind,
    engine: T3_CODE_MENTION_ENGINE,
    provider: "T3 Code",
    name: agent.name,
    ...(thread ? { thread } : {}),
  };
}

/**
 * The chips a draft's plain text stands for, each at the `@name` its mention
 * resolves to; an agent's chip is the AI recipient when it is that agent. A
 * restored or edited draft gets its chips back this way, so the chips are
 * always who it mentions.
 */
function textReferences(
  text: string,
  mentions: readonly MentionEntry[],
  aiDraft: CommentAiDraft | null,
): ComposerTextReference[] {
  const recipient =
    aiDraft && commentMentionKey(aiRecipientMention(aiDraft.selection));
  const references: ComposerTextReference[] = findCommentMentions(
    text,
    mentions.map(draftMention),
  ).map(({ start, name, mention }) => ({
    start,
    end: start + 1 + name.length,
    reference:
      mention.kind === "person"
        ? memberReference(mention)
        : isT3AgentMention(mention)
          ? t3Reference(mention)
          : aiDraft && commentMentionKey(mention) === recipient
            ? aiReference(aiDraft)
            : agentReference(mention),
  }));
  if (
    !aiDraft ||
    references.some(({ reference }) => reference.refType === AI_REFERENCE_TYPE)
  )
    return references;
  // A draft saved before its mentions listed the AI chip. That chip was
  // appended after the text, so at the end it can follow a word directly.
  const ai = aiReference(aiDraft);
  const isLiteral = literalAtSignTest(text);
  for (
    let start = text.indexOf(`@${ai.label}`);
    start >= 0;
    start = text.indexOf(`@${ai.label}`, start + 1)
  ) {
    const end = start + 1 + ai.label.length;
    if (
      !isLiteral(start) &&
      (!followsNameCharacter(text, start) || !text.slice(end).trim()) &&
      isMentionNameAt(text, start, ai.label) &&
      !references.some(
        (reference) => reference.start < end && start < reference.end,
      )
    ) {
      references.push({ start, end, reference: ai });
      break;
    }
  }
  return references;
}

/** Reports one member's avatar URL; renders nothing. */
function MemberAvatarProbe({
  email,
  onUrl,
}: {
  email: string;
  onUrl: (email: string, url: string | null) => void;
}) {
  const url = useAvatarUrl(email);
  useEffect(() => onUrl(email, url), [email, url, onUrl]);
  return null;
}

function ComposerToolButton({
  label,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            "inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
            className,
          )}
          {...props}
        />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export const CommentComposer = forwardRef<
  TiptapComposerHandle,
  CommentComposerProps
>(function CommentComposer(
  {
    value,
    onChange,
    onSubmit,
    mentions,
    onMentionsChange,
    images = NO_IMAGES,
    onImagesChange,
    imageDocumentId,
    imageDraftKey,
    onAiSubmit,
    aiDraft = null,
    onAiDraftChange,
    aiModelStorageKey,
    aiSuggestOnly,
    t3Agents: t3AgentsEnabled = true,
    editing = false,
    t3Discussion,
    onEscape,
    confirmEscape = false,
    onBlur,
    onFocus,
    onSelectionChange,
    onCancel,
    placeholder,
    ariaLabel,
    submitLabel,
    submitDisabled = false,
    collapsible = false,
    autoFocus,
    disabled = false,
    className,
  },
  forwardedRef,
) {
  const t = useT();
  const membersQuery = useMentionMembers();
  const members = membersQuery.data ?? [];
  const { agents: ownT3Agents, requests: t3Requests } =
    useT3AgentRequestsContext();
  const t3Agents = t3AgentsEnabled ? ownT3Agents : NO_T3_AGENTS;
  const [t3ThreadTitles, setT3ThreadTitles] = useState<Record<string, string>>(
    {},
  );
  const wrapperRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<TiptapComposerHandle>(null);
  const reviewRef = useRef<ReviewCommentComposerHandle>(null);
  const editAgents = useRef(new Map<string, CommentAgentMention>());
  useEffect(() => {
    if (!editing) return;
    for (const entry of mentions) {
      if (entry.kind === "agent")
        editAgents.current.set(commentMentionKey(entry), entry);
    }
  }, [editing, mentions]);
  const focusComposer = () => {
    if (editing) reviewRef.current?.focus("keep");
    else composerRef.current?.focus();
  };
  const [composerReady, setComposerReady] = useState(false);
  const bindComposer = useCallback((handle: TiptapComposerHandle | null) => {
    composerRef.current = handle;
    if (handle) setComposerReady(true);
  }, []);
  const [initialReferences] = useState(() =>
    textReferences(value, mentions, aiDraft),
  );
  const aiReferenceSeen = useRef(false);
  const hydratingControlledText = useRef(false);
  const lastEditorValue = useRef(value);
  const aiEnabled = Boolean(onAiSubmit && onAiDraftChange && aiModelStorageKey);
  const models = useChatModels({
    enabled: aiEnabled,
    storageKey: aiModelStorageKey ?? null,
    unavailableSelectionPolicy: "require-explicit",
  });
  const aiDraftRef = useRef(aiDraft);
  const onAiDraftChangeRef = useRef(onAiDraftChange);
  const mentionsRef = useRef(mentions);
  const onMentionsChangeRef = useRef(onMentionsChange);
  const onModelChangeRef = useRef(models.onModelChange);
  aiDraftRef.current = aiDraft;
  onAiDraftChangeRef.current = onAiDraftChange;
  mentionsRef.current = mentions;
  onMentionsChangeRef.current = onMentionsChange;
  onModelChangeRef.current = models.onModelChange;

  // Escape cancels the draft, asking first while it holds unsent text.
  const [confirmingDiscard, setConfirmingDiscard] =
    useState<CommentDiscardKind | null>(null);
  const discardedRef = useRef(false);
  // Keep editing puts the cursor back where it was, not at the end.
  const keptSelectionRef =
    useRef<ReturnType<TiptapComposerHandle["getSelection"]>>(null);
  const escapeRef = useRef<() => void>(() => {});
  escapeRef.current = () => {
    if (!confirmEscape) {
      onEscape?.();
      return;
    }
    keptSelectionRef.current =
      reviewRef.current?.getSelection() ??
      composerRef.current?.getSelection() ??
      null;
    setConfirmingDiscard(confirmEscape);
  };
  const escape = useCallback(() => escapeRef.current(), []);
  const discard = () => {
    discardedRef.current = true;
    setConfirmingDiscard(null);
    onEscape?.();
  };

  const { focused, focusWithinProps } = useFocusWithinThroughPress(wrapperRef);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [modelMenuRect, setModelMenuRect] = useState<DOMRect | null>(null);
  // The Escape that closes the model menu; it must not cancel the draft too.
  const modelMenuEscapeRef = useRef<KeyboardEvent | null>(null);
  const [avatarUrls, setAvatarUrls] = useState<Record<string, string | null>>(
    {},
  );
  const reportAvatarUrl = useCallback(
    (email: string, url: string | null) =>
      setAvatarUrls((current) =>
        current[email] === url ? current : { ...current, [email]: url },
      ),
    [],
  );

  const imagesOn = Boolean(onImagesChange && imageDocumentId);
  const storageConfigured = useCommentImageStorage(imagesOn);
  const [storageMissing, setStorageMissing] = useState(false);
  const imageStorageOff = storageConfigured === false || storageMissing;
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const imageUpload = useReviewCommentImageUpload({
    images,
    onImagesChange: imagesOn ? onImagesChange : undefined,
    upload: (file) => uploadCommentImage(file, imageDocumentId ?? ""),
    onUploadError: (error) => {
      if (isStorageUnavailable(error)) setStorageMissing(true);
      setImageNotice(
        isStorageUnavailable(error)
          ? t("comments.imagesNeedStorage")
          : t("comments.imageUploadFailed"),
      );
    },
    disabled: disabled || imageStorageOff,
    maxImages: MAX_COMMENT_IMAGES,
    target:
      imageDraftKey === undefined
        ? imageDocumentId
        : `${imageDocumentId ?? ""}#${imageDraftKey}`,
  });
  const takeImageFiles = (files: readonly File[]): boolean => {
    if (!imagesOn || !files.length) return false;
    if (disabled) return true;
    if (imageStorageOff) {
      setImageNotice(t("comments.imagesNeedStorage"));
      return true;
    }
    const refusals = files.map(commentImageRefusal);
    const accepted = files.filter((_, index) => refusals[index] === null);
    setImageNotice(
      refusals.includes("type")
        ? t("comments.imageTypeUnsupported")
        : refusals.includes("size")
          ? t("comments.imageTooLarge")
          : accepted.length > imageUpload.remaining
            ? t("comments.imageLimit", { count: MAX_COMMENT_IMAGES })
            : null,
    );
    if (accepted.length) imageUpload.addFiles(accepted);
    return true;
  };
  const pasteImages = (clipboard: DataTransfer): boolean => {
    if (clipboard.getData("text/plain")) return false;
    const files = Array.from(clipboard.files).filter((file) =>
      file.type.startsWith("image/"),
    );
    return files.length > 0 && takeImageFiles(files);
  };

  const hasText = value.trim().length > 0;
  const expanded =
    !collapsible ||
    focused ||
    emojiOpen ||
    modelMenuRect !== null ||
    hasText ||
    images.length > 0 ||
    imageUpload.uploading ||
    Boolean(aiDraft);

  useImperativeHandle(forwardedRef, () => ({
    focus: (options) => {
      if (editing) reviewRef.current?.focus("keep");
      else composerRef.current?.focus(options);
    },
    insertText: (text) => composerRef.current?.insertText(text),
    insertTextAtCursor: (text) =>
      composerRef.current?.insertTextAtCursor?.(text),
    setText: (text) => composerRef.current?.setText(text),
    insertReference: (reference) =>
      composerRef.current?.insertReference(reference),
    replaceReference: (refType, reference) =>
      composerRef.current?.replaceReference(refType, reference),
    getSelection: () =>
      reviewRef.current?.getSelection() ??
      composerRef.current?.getSelection() ??
      null,
    setSelection: (start, end, direction, options) => {
      if (editing)
        reviewRef.current?.setSelection({
          start,
          end: end ?? start,
          direction: direction ?? "none",
        });
      else composerRef.current?.setSelection(start, end, direction, options);
    },
    dismissPopover: () => composerRef.current?.dismissPopover() ?? false,
    submitWithText: (text) =>
      composerRef.current?.submitWithText(text) ?? Promise.resolve(false),
    addAttachment: (file) =>
      composerRef.current?.addAttachment(file) ?? Promise.resolve(undefined),
  }));

  const aiRecipientModel = aiDraft
    ? connectedCommentAiModel(models.configuredModels, aiDraft.selection)
    : null;
  const aiRecipient = aiDraft
    ? {
        ...aiDraft.selection,
        model: aiRecipientModel ?? aiDraft.selection.model,
      }
    : null;
  const listedPick = models.unavailableSelection
    ? (aiRecipient ?? models.defaultSelection)
    : null;
  const listedModel = listedPick?.model ?? models.selectedModel;
  const listedEngine = listedPick?.engine ?? models.selectedEngine;
  const connectedModels = useMemo<CommentAiSelection[]>(
    () =>
      commentAiSelections(models.configuredModels ?? [], {
        model: listedModel,
        engine: listedEngine,
      }),
    [listedEngine, listedModel, models.configuredModels],
  );
  const aiRecipientKey = aiRecipient
    ? commentAiSelectionKey(aiRecipient)
    : null;
  const aiRecipientConnected = aiRecipientModel !== null;
  const modelSwitchable =
    aiRecipientKey !== null &&
    connectedModels.some(
      (selection) => commentAiSelectionKey(selection) !== aiRecipientKey,
    );
  const aiRecipientMissing =
    Boolean(aiDraft) &&
    !aiRecipientConnected &&
    (Boolean(models.unavailableSelection) ||
      (models.selectionReady && models.configuredModels.length > 0));
  const aiRecipientReady =
    !models.isLoading &&
    !aiRecipientMissing &&
    (models.selectionReady ||
      (Boolean(models.unavailableSelection) && aiRecipientConnected));

  const mentionItems = useMemo<MentionItem[]>(() => {
    const memberItems = members.map((member) => {
      const label = mentionLabel(member);
      return {
        id: `member:${member.email}`,
        label,
        description: member.email,
        section: t("comments.mentionPeople"),
        source: "content",
        refType: MEMBER_REFERENCE_TYPE,
        refId: member.email,
        media: personMentionMedia(
          member.email,
          label,
          avatarUrls[member.email],
        ),
        metadata: { email: member.email, name: label },
      };
    });
    const t3Items = t3Agents.map((agent) => {
      const last =
        discussionThread(t3Requests, agent.kind, t3Discussion) ??
        lastAnsweredThread(t3Requests, agent.kind);
      const mention = t3Mention(agent, last?.threadId);
      return {
        ...t3Reference(mention),
        id: `t3:${agent.kind}`,
        description: t("comments.t3AgentDescription"),
        replaceExisting: true,
        section: t("comments.mentionYourAgents"),
      };
    });
    if (!aiEnabled) return [...memberItems, ...t3Items];
    const agentsSection = t("comments.mentionAgents");
    if (!models.isLoading && models.configuredModels.length === 0) {
      const available =
        (models.availableModels as typeof models.availableModels | undefined) ??
        [];
      const savedPick = {
        model: models.unavailableSelection?.model ?? models.selectedModel,
        engine: models.unavailableSelection?.engine ?? models.selectedEngine,
      };
      const selectedGroups = available.filter(
        (group) => group.engine === savedPick.engine,
      );
      return [
        ...memberItems,
        ...commentAiSelections(
          selectedGroups.length > 0 ? selectedGroups : available,
          savedPick,
        ).map((selection) => ({
          id: `ai-sign-in:${commentAiSelectionKey(selection)}`,
          label: modelDisplayName(selection.model),
          description: t("comments.aiSignInToUse"),
          section: agentsSection,
          source: "content",
          refType: AI_SIGN_IN_REFERENCE_TYPE,
          media: providerMedia(selection),
        })),
        ...t3Items,
      ];
    }
    const fallback = models.unavailableSelection
      ? models.defaultSelection
      : null;
    const fallbackGroup = fallback
      ? models.configuredModels.find(
          (group) =>
            group.engine === fallback.engine &&
            group.models.includes(fallback.model),
        )
      : undefined;
    const mentionModels =
      fallback && fallbackGroup
        ? connectedModels.map((selection) =>
            modelDisplayName(selection.model) ===
            modelDisplayName(fallback.model)
              ? { ...fallback, provider: fallbackGroup.label }
              : selection,
          )
        : connectedModels;
    const aiItems = mentionModels.map((selection) => ({
      id: `ai:${commentAiSelectionKey(selection)}`,
      label: modelDisplayName(selection.model),
      description: selection.provider,
      aliases: modelAliases(selection.model),
      replaceExisting: true,
      section: agentsSection,
      source: "content",
      refType: AI_REFERENCE_TYPE,
      refId: commentAiSelectionKey(selection),
      media: providerMedia(selection),
      metadata: { selection },
    }));
    const selected = models.selectionReady
      ? mentionModels.find(
          (candidate) =>
            candidate.model === models.selectedModel &&
            candidate.engine === models.selectedEngine,
        )
      : fallback
        ? (mentionModels.find(
            (candidate) =>
              candidate.model === fallback.model &&
              candidate.engine === fallback.engine,
          ) ??
          mentionModels.find(
            (candidate) =>
              modelDisplayName(candidate.model) ===
              modelDisplayName(fallback.model),
          ))
        : undefined;
    const selectedKey = selected ? commentAiSelectionKey(selected) : null;
    // "@ai" finds the selected model under its own name, so it is listed once.
    return [
      ...memberItems,
      ...aiItems
        .filter((item) => item.refId === selectedKey)
        .map((item) => ({ ...item, aliases: [...item.aliases, "AI"] })),
      ...aiItems.filter((item) => item.refId !== selectedKey),
      ...t3Items,
    ];
  }, [
    aiEnabled,
    avatarUrls,
    connectedModels,
    members,
    t3Agents,
    t3Discussion,
    t3Requests,
    models.availableModels,
    models.configuredModels,
    models.defaultSelection,
    models.isLoading,
    models.selectedEngine,
    models.selectedModel,
    models.selectionReady,
    models.unavailableSelection,
    t,
  ]);

  useEffect(() => {
    if (!composerReady || (!aiDraft && !aiReferenceSeen.current)) return;
    const timer = setTimeout(() => {
      composerRef.current?.replaceReference(
        AI_REFERENCE_TYPE,
        aiDraft ? aiReference(aiDraft) : null,
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [aiDraft, composerReady]);

  useEffect(() => {
    if (!composerReady || value === lastEditorValue.current) return;
    lastEditorValue.current = value;
    hydratingControlledText.current = true;
    const currentAiDraft = aiDraftRef.current;
    composerRef.current?.setText(
      value,
      textReferences(value, mentionsRef.current, currentAiDraft),
      { preventScroll: true },
    );
    if (currentAiDraft) {
      composerRef.current?.replaceReference(
        AI_REFERENCE_TYPE,
        aiReference(currentAiDraft),
      );
    }
    hydratingControlledText.current = false;
  }, [composerReady, value]);

  const handleReferencesChange = useCallback((references: Reference[]) => {
    if (
      references.some(
        (reference) => reference.refType === AI_SIGN_IN_REFERENCE_TYPE,
      )
    ) {
      setTimeout(() => {
        flushSync(() =>
          composerRef.current?.replaceReference(
            AI_SIGN_IN_REFERENCE_TYPE,
            null,
          ),
        );
        window.dispatchEvent(
          new CustomEvent("agent-panel:open-settings", {
            detail: { section: "llm" },
          }),
        );
      });
      return;
    }
    const currentAiDraft = aiDraftRef.current;
    const aiReferences = references.filter(
      (reference) => reference.refType === AI_REFERENCE_TYPE,
    );
    const selectionOf = (reference: Reference) =>
      (reference.metadata as { selection?: CommentAiSelection } | undefined)
        ?.selection;
    // References arrive in document order; the newest pill is the one that
    // differs from the current draft.
    const ai =
      aiReferences.find((reference) => {
        const selection = selectionOf(reference);
        return (
          selection &&
          currentAiDraft &&
          commentAiSelectionKey(selection) !==
            commentAiSelectionKey(currentAiDraft.selection)
        );
      }) ?? aiReferences[aiReferences.length - 1];
    if (ai) aiReferenceSeen.current = true;
    if (ai) {
      const selection = selectionOf(ai);
      const selectionChanged =
        selection &&
        (!currentAiDraft ||
          selection.model !== currentAiDraft.selection.model ||
          selection.engine !== currentAiDraft.selection.engine ||
          selection.provider !== currentAiDraft.selection.provider);
      if (selectionChanged) {
        const nextDraft = {
          selection,
          mode: currentAiDraft?.mode ?? ("auto" as const),
        };
        aiDraftRef.current = nextDraft;
        onModelChangeRef.current(selection.model, selection.engine);
        onAiDraftChangeRef.current?.(nextDraft);
      }
      // A comment goes to one model. However a second model pill got in
      // (typed, pasted, or restored), keep only the newest one.
      const kept = aiDraftRef.current;
      if (aiReferences.length > 1 && kept) {
        setTimeout(() =>
          composerRef.current?.replaceReference(
            AI_REFERENCE_TYPE,
            aiReference(kept),
          ),
        );
      }
    } else if (
      !hydratingControlledText.current &&
      currentAiDraft &&
      aiReferenceSeen.current
    ) {
      aiReferenceSeen.current = false;
      aiDraftRef.current = null;
      onAiDraftChangeRef.current?.(null);
    }
    const mentions = references.flatMap((reference): MentionEntry[] => {
      if (reference.refType === MEMBER_REFERENCE_TYPE && reference.refId)
        return [{ email: reference.refId, name: reference.name }];
      const selection = selectionOf(reference);
      if (reference.refType === AI_REFERENCE_TYPE && selection)
        return [aiRecipientMention(selection)];
      const agent = (
        reference.metadata as { mention?: CommentAgentMention } | undefined
      )?.mention;
      return (reference.refType === AGENT_REFERENCE_TYPE ||
        reference.refType === T3_REFERENCE_TYPE) &&
        agent
        ? [agent]
        : [];
    });
    if (!sameMentions(mentions, mentionsRef.current)) {
      mentionsRef.current = mentions;
      onMentionsChangeRef.current(mentions);
    }
  }, []);

  const changeModel = (selection: CommentAiSelection) => {
    setModelMenuRect(null);
    if (!aiDraft) return;
    models.onModelChange(selection.model, selection.engine);
    onAiDraftChange?.({ ...aiDraft, selection });
    requestAnimationFrame(() => composerRef.current?.focus());
  };

  const taggedT3Agent = t3Agents.length
    ? mentions.map(draftMention).find(isT3AgentMention)
    : undefined;

  const canSend =
    hasText && !disabled && !submitDisabled && !imageUpload.uploading;
  const submitAi = () => {
    if (!aiDraft || !onAiSubmit || !canSend || !aiRecipientReady) return;
    const { engine } = aiDraft.selection;
    const model = aiRecipientModel ?? aiDraft.selection.model;
    let effort = models.selectedEffort;
    if (model !== models.selectedModel || engine !== models.selectedEngine) {
      if (!getReasoningEffortOptionsForModel(model).includes(effort))
        effort = DEFAULT_REASONING_EFFORT;
      models.onModelChange(model, engine);
    }
    onAiSubmit({
      ...aiDraft.selection,
      model,
      intent: sendableAiMode(aiDraft.mode, aiSuggestOnly),
      effort,
    });
  };
  // One send path for Enter and the button, so an AI recipient can never be
  // bypassed by a second, human-only submit control.
  const submit = () => {
    if (canSend) setImageNotice(null);
    if (aiDraft) submitAi();
    else if (canSend) onSubmit();
  };
  const sendLabel = submitLabel ?? t("comments.submit");

  const toolbar = expanded ? (
    <div className="flex items-center gap-0.5" data-comment-composer-tools>
      <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
        <PopoverTrigger asChild>
          <ComposerToolButton
            label={t("comments.addEmoji")}
            disabled={disabled}
          >
            <IconMoodSmile size={18} />
          </ComposerToolButton>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-80 p-0"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusComposer();
          }}
        >
          <EmojiPickerPanel
            autoFocus={emojiOpen}
            onSelect={(emoji) => {
              setEmojiOpen(false);
              requestAnimationFrame(() => {
                if (editing) reviewRef.current?.typeText(emoji);
                else composerRef.current?.insertTextAtCursor?.(emoji);
              });
            }}
          />
        </PopoverContent>
      </Popover>
      <ComposerToolButton
        label={t("comments.mentionSomeone")}
        disabled={disabled}
        onClick={() => {
          if (editing) reviewRef.current?.openMention();
          else composerRef.current?.insertTextAtCursor?.("@");
        }}
      >
        <IconAt size={18} />
      </ComposerToolButton>
      {imagesOn ? (
        <ReviewCommentImagePicker
          accept={COMMENT_IMAGE_ACCEPT}
          disabled={disabled || imageStorageOff || imageUpload.remaining === 0}
          onFiles={takeImageFiles}
        >
          {(open) => (
            <ComposerToolButton
              label={
                imageStorageOff
                  ? t("comments.imagesNeedStorage")
                  : imageUpload.uploading
                    ? t("comments.uploadingImage")
                    : t("comments.attachImage")
              }
              data-comment-image-button
              aria-disabled={imageStorageOff || undefined}
              className={cn(
                imageStorageOff && "opacity-40 hover:bg-transparent",
              )}
              disabled={disabled || imageUpload.remaining === 0}
              onClick={() => {
                if (imageStorageOff)
                  setImageNotice(t("comments.imagesNeedStorage"));
                else open();
              }}
            >
              {imageUpload.uploading ? (
                <IconLoader2 size={18} className="animate-spin" />
              ) : (
                <IconPhoto size={18} />
              )}
            </ComposerToolButton>
          )}
        </ReviewCommentImagePicker>
      ) : null}
    </div>
  ) : null;

  const imageStrip =
    imagesOn && (images.length > 0 || imageUpload.uploading) ? (
      <div
        className="flex flex-wrap items-center gap-1.5"
        data-comment-composer-images
      >
        <ReviewCommentImageStrip
          images={images.map((image) => ({
            ...image,
            url: imageDisplaySrc(image.url),
          }))}
          onRemove={(index) =>
            onImagesChange?.(images.filter((_, current) => current !== index))
          }
          focusEditor={focusComposer}
          removeLabel={t("comments.removeImage")}
          disabled={disabled}
        />
        {imageUpload.uploading ? (
          <span
            role="status"
            className="inline-flex size-10 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground"
          >
            <IconLoader2 size={16} className="animate-spin" />
            <span className="sr-only">{t("comments.uploadingImage")}</span>
          </span>
        ) : null}
      </div>
    ) : null;

  const sendControl = aiDraft ? (
    <CommentAiSendControl
      mode={sendableAiMode(aiDraft.mode, aiSuggestOnly)}
      disabled={!canSend || !aiRecipientReady}
      suggestOnly={aiSuggestOnly}
      onModeChange={(mode) => onAiDraftChange?.({ ...aiDraft, mode })}
      onSubmit={submitAi}
      returnFocus={() => composerRef.current?.focus()}
    />
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={sendLabel}
          data-comment-send
          disabled={!canSend}
          onMouseDown={(event) => event.preventDefault()}
          onClick={submit}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:bg-muted-foreground/45"
        >
          <IconArrowUp size={16} stroke={2.25} />
        </button>
      </TooltipTrigger>
      <TooltipContent>{sendLabel}</TooltipContent>
    </Tooltip>
  );

  const actions = (
    <div className="ms-auto flex shrink-0 items-center gap-1">
      {onCancel && expanded ? (
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className="h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
        >
          {t("comments.cancel")}
        </button>
      ) : null}
      {sendControl}
    </div>
  );

  return (
    <div
      ref={wrapperRef}
      data-comment-composer
      data-state={expanded ? "expanded" : "resting"}
      data-model-switchable={modelSwitchable ? "" : undefined}
      className={cn("relative min-w-0", className)}
      {...focusWithinProps}
      onPasteCapture={(event) => {
        if (!editing || !imagesOn || !pasteImages(event.clipboardData)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onDragOverCapture={(event) => {
        if (!imagesOn || !isFileDrag(event)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onDropCapture={(event) => {
        if (!imagesOn || !isFileDrag(event)) return;
        event.preventDefault();
        event.stopPropagation();
        takeImageFiles(Array.from(event.dataTransfer.files));
      }}
      onClickCapture={(event) => {
        if (!modelSwitchable) return;
        const pill = (event.target as HTMLElement).closest<HTMLElement>(
          `[data-mention-ref-type="${AI_REFERENCE_TYPE}"]`,
        );
        if (!pill) return;
        event.preventDefault();
        setModelMenuRect(pill.getBoundingClientRect());
      }}
      onKeyDownCapture={(event) => {
        if (event.key !== "Escape" || !event.defaultPrevented) return;
        // The discard dialog's own Escape reaches here through its portal.
        if (!wrapperRef.current?.contains(event.target as Node)) return;
        if (
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229
        ) {
          event.stopPropagation();
          return;
        }
        // The model menu keeps focus in the editor and closes on this
        // Escape before it reaches here.
        if (event.nativeEvent === modelMenuEscapeRef.current) {
          event.stopPropagation();
          return;
        }
        if (!composerRef.current?.dismissPopover()) escape();
        event.stopPropagation();
      }}
    >
      {editing ? (
        <ReviewCommentComposer
          composerRef={reviewRef}
          value={value}
          onChange={onChange}
          onSubmit={submit}
          onEscape={onEscape ? escape : undefined}
          onSelectionChange={onSelectionChange}
          autoFocus={autoFocus}
          disabled={disabled}
          submitDisabled={!canSend}
          placeholder={placeholder ?? ariaLabel}
          textareaProps={{ "aria-label": ariaLabel }}
          commentLabel={sendLabel}
          commentAction={actions}
          commentToolsEnd={toolbar}
          attachments={imageStrip}
          mentionTracking="chips"
          mentionOptions={members.map((member) => ({
            label: mentionLabel(member),
            email: member.email,
          }))}
          mentionOptionsLoading={membersQuery.isLoading}
          mentionOptionsFailed={membersQuery.isError}
          mentionFailedLabel={t("comments.mentionPeopleLoadFailed")}
          noMentionsLabel={t("comments.noMentionMatches")}
          mentionLabel={t("comments.mentionSomeone")}
          formatLabels={{
            toolbar: t("comments.formatToolbar"),
            bold: t("editor.bold"),
            italic: t("editor.italic"),
            strike: t("editor.strikethrough"),
            code: t("editor.code"),
            link: t("editor.link"),
            linkField: t("comments.linkAddress"),
            linkPlaceholder: t("editor.pasteLink"),
            applyLink: t("comments.applyLink"),
            removeLink: t("editor.removeLink"),
          }}
          mentions={findCommentMentions(value, mentions.map(draftMention)).map(
            ({ start, mention, name }) =>
              mention.kind === "agent"
                ? { label: name, at: start, id: commentMentionKey(mention) }
                : { label: name, at: start, email: mention.email },
          )}
          onMentionsChange={(chips) => {
            const next = chips.flatMap((chip): MentionEntry[] => {
              if (chip.email) return [{ name: chip.label, email: chip.email }];
              const agent = chip.id && editAgents.current.get(chip.id);
              return agent ? [agent] : [];
            });
            if (!sameMentions(next, mentions)) onMentionsChange(next);
          }}
        />
      ) : (
        <PromptComposer
          composerRef={bindComposer}
          initialText={value}
          initialTextKey="comment-composer-controlled"
          initialReferences={initialReferences}
          onTextChange={(text) => {
            if (text === lastEditorValue.current) return;
            lastEditorValue.current = text;
            onChange(text);
          }}
          onSubmit={submit}
          mentionItems={mentionItems}
          {...(membersQuery.isError
            ? { mentionItemsError: t("comments.mentionPeopleLoadFailed") }
            : {})}
          onRetryMentionItems={() => void membersQuery.refetch()}
          mentionPopoverDensity="stacked"
          includeDefaultMentionSearch={false}
          onReferencesChange={handleReferencesChange}
          {...(imagesOn ? { onPasteContext: pasteImages } : {})}
          headerSlot={imageStrip}
          {...(onEscape ? { onEscape: escape } : {})}
          {...(onFocus ? { onFocus } : {})}
          {...(onBlur ? { onBlur } : {})}
          {...(onSelectionChange ? { onSelectionChange } : {})}
          {...(placeholder !== undefined ? { placeholder } : {})}
          {...(ariaLabel !== undefined ? { ariaLabel } : {})}
          autoFocus={autoFocus ?? false}
          disabled={disabled}
          submissionDisabled={imageUpload.uploading}
          attachmentsEnabled={false}
          plusMenuMode="hidden"
          voiceEnabled={false}
          showModelSelector={false}
          showAutoModelOption={false}
          layoutVariant="compact"
          toolbarSlot={toolbar}
          actionButton={actions}
          className="comment-composer-area"
          rootClassName="comment-composer-root min-w-0"
        />
      )}
      {editing && membersQuery.isError ? (
        <div role="alert" className="mt-1 text-xs text-muted-foreground">
          {t("comments.mentionPeopleLoadFailed")}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void membersQuery.refetch()}
          >
            {t("comments.retry")}
          </button>
        </div>
      ) : null}
      {taggedT3Agent ? (
        <div className="mt-1 flex min-w-0" data-t3-thread-choice>
          <T3ThreadPicker
            mention={taggedT3Agent}
            discussionId={t3Discussion}
            threadTitle={
              taggedT3Agent.thread
                ? (t3ThreadTitles[taggedT3Agent.thread] ?? null)
                : null
            }
            onChange={(choice) => {
              if (choice.threadId && choice.title) {
                const { threadId, title } = choice;
                setT3ThreadTitles((titles) => ({
                  ...titles,
                  [threadId]: title,
                }));
              }
              composerRef.current?.replaceReference(
                T3_REFERENCE_TYPE,
                t3Reference(
                  t3Mention(
                    { kind: taggedT3Agent.model, name: taggedT3Agent.name },
                    choice.threadId,
                  ),
                ),
              );
            }}
            onClose={() => composerRef.current?.focus()}
          />
        </div>
      ) : null}
      {aiEnabled && aiDraft && aiRecipientMissing ? (
        <span
          role="status"
          data-comment-ai-model-missing
          className="mt-1 block text-xs text-muted-foreground"
        >
          {modelSwitchable
            ? t("comments.aiModelNotConnected", {
                model: modelDisplayName(aiDraft.selection.model),
              })
            : t("comments.aiModelNotConnectedAlone", {
                model: modelDisplayName(aiDraft.selection.model),
              })}
        </span>
      ) : null}
      {imageNotice ? (
        <span
          role="alert"
          data-comment-image-notice
          className="mt-1 block text-xs text-destructive"
        >
          {imageNotice}
        </span>
      ) : null}
      {!editing &&
        members
          .slice(0, MEMBER_AVATAR_PROBE_LIMIT)
          .map((member) => (
            <MemberAvatarProbe
              key={member.email}
              email={member.email}
              onUrl={reportAvatarUrl}
            />
          ))}
      <Popover
        open={modelMenuRect !== null}
        onOpenChange={(open) => {
          if (!open) setModelMenuRect(null);
        }}
      >
        <PopoverAnchor
          virtualRef={{
            current: {
              getBoundingClientRect: () =>
                modelMenuRect ?? new DOMRect(0, 0, 0, 0),
            },
          }}
        />
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-64 p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            modelMenuEscapeRef.current = event;
          }}
        >
          <CommentAiModelList
            models={connectedModels}
            selected={aiDraft?.selection ?? null}
            onSelect={changeModel}
          />
        </PopoverContent>
      </Popover>
      {/* Escape then Enter discards; a second Escape keeps the draft. */}
      <CommentConfirmDialog
        open={confirmingDiscard !== null}
        onCancel={() => setConfirmingDiscard(null)}
        title={
          confirmingDiscard === "edit"
            ? t("comments.discardEditQuestion")
            : confirmingDiscard === "reply"
              ? t("comments.discardReplyQuestion")
              : t("comments.discardCommentQuestion")
        }
        description={
          confirmingDiscard === "edit"
            ? t("comments.discardEditDescription")
            : t("comments.discardDescription")
        }
        cancelLabel={t("comments.keepEditing")}
        confirmLabel={t("comments.discard")}
        onConfirm={discard}
        onClosed={() => {
          // After a discard the caller decides where focus goes.
          if (discardedRef.current) {
            discardedRef.current = false;
            return;
          }
          const selection = keptSelectionRef.current;
          if (selection && reviewRef.current) {
            reviewRef.current.setSelection(selection);
          } else if (selection) {
            composerRef.current?.setSelection(
              selection.start,
              selection.end,
              selection.direction,
            );
          } else {
            focusComposer();
          }
        }}
      />
    </div>
  );
});
