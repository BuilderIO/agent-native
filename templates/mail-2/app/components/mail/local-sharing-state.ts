import {
  resolveDraftShareStatus,
  type MailDraftSharing,
  type MailDraftShareStatus,
} from "../../../shared/mail-draft-collaboration.js";

export type LocalShareTarget = {
  id: string;
  kind: "conversation" | "draft";
};

export type LocalSharingState = {
  conversationIds: readonly string[];
  draftIds: readonly string[];
  draftSharing?: Readonly<Record<string, MailDraftSharing>>;
};

export const EMPTY_LOCAL_SHARING_STATE: LocalSharingState = {
  conversationIds: [],
  draftIds: [],
  draftSharing: {},
};

export type LocalShareCommand = {
  id: string;
  label: string;
  shared: boolean;
  shareStatus: MailDraftShareStatus;
  canToggleShare: boolean;
  target: LocalShareTarget;
};

export type LocalShareCommandLabels = {
  shareConversation: string;
  stopSharingConversation: string;
  shareDraft: string;
  unshareDraft: string;
};

export type VisibleLocalShareCommandOptions = {
  query: string;
  conversationId?: string | null;
  draftId?: string | null;
  state: LocalSharingState;
  labels: LocalShareCommandLabels;
  /**
   * Provider-backed draft ids normally stay out of the local sample surface.
   * The app opts in once draft sharing is action-backed, so a connected draft
   * can still offer a share command without changing the sample-only default.
   */
  allowProviderDrafts?: boolean;
};

function isSampleResourceId(id: string) {
  return /^sample-[a-z0-9-]+$/i.test(id);
}

/**
 * A draft is locally shared when its active sharing record exists (or, for a
 * legacy record-less state, when its id is listed). A revoked record is not
 * shared even while its id is still listed, so this agrees with
 * {@link localShareStatus}.
 */
export function isLocallyShared(
  state: LocalSharingState,
  target: LocalShareTarget,
) {
  if (target.kind === "draft") {
    const record = state.draftSharing?.[target.id];
    if (record) return Boolean(!record.unsharedAt);
    return state.draftIds.includes(target.id);
  }
  return state.conversationIds.includes(target.id);
}

/**
 * Resolves the collaboration status of a locally shared resource. Drafts use
 * the sharing record (writer = `team-mine`, reader = `team-shared`); a draft
 * shared by a teammate cannot be toggled from here. A conversation is either
 * shared by the viewer or private.
 */
export function localShareStatus(
  state: LocalSharingState,
  target: LocalShareTarget,
): { status: MailDraftShareStatus; canToggle: boolean } {
  if (target.kind === "draft") {
    const record = state.draftSharing?.[target.id];
    const status = record
      ? resolveDraftShareStatus(record)
      : state.draftIds.includes(target.id)
        ? "team-mine"
        : "private";
    return { status, canToggle: status !== "team-shared" };
  }
  const status = isLocallyShared(state, target) ? "team-mine" : "private";
  return { status, canToggle: true };
}

export function setLocalSharingEnabled(
  state: LocalSharingState,
  target: LocalShareTarget,
  enabled: boolean,
): LocalSharingState {
  if (!isSampleResourceId(target.id)) return state;

  const field = target.kind === "conversation" ? "conversationIds" : "draftIds";
  const currentIds = state[field];
  const listed = currentIds.includes(target.id);

  if (target.kind !== "draft") {
    if (listed === enabled) return state;
    return {
      ...state,
      [field]: enabled
        ? [...currentIds, target.id]
        : currentIds.filter((id) => id !== target.id),
    };
  }

  const draftSharing = { ...(state.draftSharing ?? {}) };
  const record = draftSharing[target.id];
  const active = Boolean(record && !record.unsharedAt);
  if (enabled) {
    // Reconcile a legacy listed draft that has no active record yet.
    if (listed && active) return state;
    draftSharing[target.id] = { by: "", accessRole: "writer" };
    return {
      ...state,
      [field]: listed ? currentIds : [...currentIds, target.id],
      draftSharing,
    };
  }
  if (!listed && !record) return state;
  delete draftSharing[target.id];
  return {
    ...state,
    [field]: currentIds.filter((id) => id !== target.id),
    draftSharing,
  };
}

export function getVisibleLocalShareCommands({
  query,
  conversationId,
  draftId,
  state,
  labels,
  allowProviderDrafts = false,
}: VisibleLocalShareCommandOptions): LocalShareCommand[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return [];

  const candidates: LocalShareCommand[] = [];

  if (conversationId && isSampleResourceId(conversationId)) {
    const target = { kind: "conversation", id: conversationId } as const;
    const shared = isLocallyShared(state, target);
    const { status, canToggle } = localShareStatus(state, target);
    if (canToggle) {
      candidates.push({
        id: "local-sharing:conversation",
        label: shared
          ? labels.stopSharingConversation
          : labels.shareConversation,
        shared,
        shareStatus: status,
        canToggleShare: canToggle,
        target,
      });
    }
  }

  const draftAllowed =
    Boolean(draftId) &&
    (isSampleResourceId(draftId!) || (allowProviderDrafts && draftId!.trim()));
  if (draftId && draftAllowed) {
    const target = { kind: "draft", id: draftId } as const;
    const shared = isLocallyShared(state, target);
    const { status, canToggle } = localShareStatus(state, target);
    if (canToggle) {
      candidates.push({
        id: "local-sharing:draft",
        label: shared ? labels.unshareDraft : labels.shareDraft,
        shared,
        shareStatus: status,
        canToggleShare: canToggle,
        target,
      });
    }
  }

  return candidates.filter((command) =>
    command.label.toLocaleLowerCase().includes(normalizedQuery),
  );
}
