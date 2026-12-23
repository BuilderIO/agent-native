import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  useReviewComments,
  useSetReviewThreadUnread,
  useSetReviewThreadsUnread,
} from "@agent-native/core/client/review";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import type {
  ReviewComment,
  ReviewCommentNotificationMode,
  ReviewThreadPreference,
} from "@agent-native/core/review";
import {
  buildReviewThreads,
  type ReviewThread,
} from "@agent-native/toolkit/app/review";
import {
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Menu,
  MenuCheckboxItem,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuShortcut,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { ThreadRowList } from "@agent-native/toolkit/ui/base-ui/thread-row";
import {
  DotsHorizontalIcon,
  MagnifyingGlassIcon,
  MixerHorizontalIcon,
} from "@radix-ui/react-icons";
import { useCallback, useMemo, useState, type CSSProperties } from "react";

import { useShortcutLabel } from "@/hooks/use-shortcut-label";
import { useViewSettings } from "@/hooks/use-view-settings";
import { cn } from "@/lib/utils";

import { reviewNodeReference } from "../../../shared/review-node-reference";
import { ReviewThreadRow } from "./ReviewThreadRow";

export interface ReviewCommentsPanelScreen {
  id: string;
  name: string;
  /** Set only for a localhost or live-URL screen, e.g. `/home`. */
  route?: string | null | undefined;
}

export interface ReviewCommentsPanelProps {
  designId: string;
  canComment: boolean;
  currentUserEmail?: string | null;
  currentTargetId?: string | null;
  selectedNodeIds?: readonly string[];
  /** Canvas order. Threads on any other id are listed under the board group. */
  screens: ReviewCommentsPanelScreen[];
  signInHref?: string;
  onSelectThread?: (thread: ReviewThread) => void;
  onHide?: () => void;
  activeThreadId?: string | null;
  className?: string;
}

const SORT_MENU_STYLE = {
  "--menu-compact-min-width": "14rem",
} as CSSProperties;
const MORE_MENU_STYLE = {
  "--menu-compact-min-width": "15rem",
} as CSSProperties;

export type ReviewThreadSort = "date" | "unread";

export function ReviewCommentsPanel({
  designId,
  canComment,
  currentUserEmail,
  currentTargetId,
  selectedNodeIds,
  screens,
  signInHref,
  onSelectThread,
  onHide,
  activeThreadId,
  className,
}: ReviewCommentsPanelProps) {
  const t = useT();
  const hideShortcut = useShortcutLabel("shift+c");
  const [search, setSearch] = useState("");
  const viewSettings = useViewSettings({ enabled: Boolean(currentUserEmail) });
  const showResolved = viewSettings.settings.showResolvedComments;
  const setShowResolved = (next: boolean) =>
    viewSettings.update({ showResolvedComments: next });
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyCurrentPage, setOnlyCurrentPage] = useState(false);
  const [onlySelectedLayer, setOnlySelectedLayer] = useState(false);
  const [sortBy, setSortBy] = useState<ReviewThreadSort>("date");
  const notificationMode = useActionQuery<{
    mode: ReviewCommentNotificationMode;
  }>("get-comment-notification-mode", undefined, {
    enabled: Boolean(currentUserEmail),
  });
  const setNotificationMode = useActionMutation<
    { mode: ReviewCommentNotificationMode },
    { mode: ReviewCommentNotificationMode }
  >("set-comment-notification-mode", {
    method: "PUT",
    errorNotification: "shared",
  });
  const setUnread = useSetReviewThreadUnread();
  const setUnreadBulk = useSetReviewThreadsUnread();
  const reviewState = useReviewComments({
    resourceType: "design",
    resourceId: designId,
    includeResolved: true,
    newestFirst: true,
    limit: 500,
  });
  const hasCurrentTarget = currentTargetId !== undefined;
  const reviewPreferences = reviewState.data?.discussion?.threadPreferences;
  const unreadThreadIds = useMemo(
    () =>
      getUnreadReviewThreadIds(
        reviewState.data?.comments ?? [],
        reviewPreferences ?? {},
      ),
    [reviewPreferences, reviewState.data?.comments],
  );
  const canSetThreadPreferences = Boolean(
    reviewState.data?.discussion?.canSetThreadPreferences,
  );
  const normalizedUserEmail = currentUserEmail?.trim().toLowerCase() || null;
  const threads = useMemo(
    () => buildReviewThreads(reviewState.data?.comments ?? []),
    [reviewState.data?.comments],
  );
  const visibleThreads = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pageTargetId =
      onlyCurrentPage && hasCurrentTarget ? currentTargetId : undefined;
    return threads
      .filter((thread) => showResolved || thread.root.status !== "resolved")
      .filter(
        (thread) =>
          pageTargetId === undefined ||
          (thread.root.targetId ?? null) === pageTargetId,
      )
      .filter((thread) => {
        if (!onlySelectedLayer || !selectedNodeIds?.length) return true;
        const nodeId = reviewNodeReference(thread.root).targetNodeId;
        return nodeId !== null && selectedNodeIds.includes(nodeId);
      })
      .filter((thread) => {
        if (!onlyMine) return true;
        if (!normalizedUserEmail) return false;
        return threadComments(thread).some(
          (comment) =>
            comment.authorEmail?.trim().toLowerCase() === normalizedUserEmail,
        );
      })
      .filter((thread) => {
        if (!query) return true;
        return threadComments(thread)
          .map((comment) => comment.body)
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
      .sort((left, right) =>
        compareReviewThreads(left, right, sortBy, reviewPreferences ?? {}),
      );
  }, [
    currentTargetId,
    hasCurrentTarget,
    normalizedUserEmail,
    onlyCurrentPage,
    onlyMine,
    onlySelectedLayer,
    selectedNodeIds,
    reviewPreferences,
    search,
    showResolved,
    sortBy,
    threads,
  ]);
  const screenNames = useMemo(
    () => new Map(screens.map((screen) => [screen.id, screen.name])),
    [screens],
  );

  const markThreadRead = useCallback(
    (threadId: string) => {
      if (
        !canSetThreadPreferences ||
        setUnread.isPending ||
        setUnreadBulk.isPending
      )
        return;
      setUnread.mutate(
        {
          resourceType: "design",
          resourceId: designId,
          threadId,
          unread: false,
        },
        {
          onError: (error) =>
            reportWriteFailure(error, { label: t("common.genericError") }),
        },
      );
    },
    [canSetThreadPreferences, designId, setUnread, setUnreadBulk, t],
  );
  const markAllRead = useCallback(() => {
    if (
      !canSetThreadPreferences ||
      setUnread.isPending ||
      setUnreadBulk.isPending ||
      unreadThreadIds.size === 0
    )
      return;
    setUnreadBulk.mutate(
      {
        resourceType: "design",
        resourceId: designId,
        threadIds: [...unreadThreadIds],
        unread: false,
      },
      {
        onError: (error) =>
          reportWriteFailure(error, { label: t("common.genericError") }),
      },
    );
  }, [
    canSetThreadPreferences,
    designId,
    setUnread,
    setUnreadBulk,
    t,
    unreadThreadIds,
  ]);
  const handleSelectThread = useCallback(
    (thread: ReviewThread) => {
      if (unreadThreadIds.has(thread.root.threadId)) {
        markThreadRead(thread.root.threadId);
      }
      onSelectThread?.(thread);
    },
    [markThreadRead, onSelectThread, unreadThreadIds],
  );
  const loading = reviewState.isLoading;
  const failed = reviewState.isError;

  return (
    <div
      data-review-comments-panel
      className={cn("flex min-h-0 flex-1 flex-col", className)}
    >
      {!canComment && !normalizedUserEmail && signInHref ? (
        <ButtonLink
          href={signInHref}
          variant="outline"
          size="sm"
          className="mx-2 mt-2 shrink-0"
        >
          {t("review.signInToComment")}
        </ButtonLink>
      ) : null}

      <Text role="status" className="sr-only">
        {loading || failed
          ? null
          : t("review.threadsCount", { count: visibleThreads.length })}
      </Text>

      <div className="box-border flex h-12 shrink-0 items-center gap-1 border-b border-line-subtle p-2">
        <Input
          size="lg"
          radius="large"
          style={
            { "--input-background": "var(--surface-nav)" } as CSSProperties
          }
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder={t("review.searchPlaceholder")}
          aria-label={t("review.search")}
          className="min-w-0 flex-1"
        >
          <InputSlot>
            <MagnifyingGlassIcon aria-hidden />
          </InputSlot>
        </Input>
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                size="lg"
                className="shrink-0"
                aria-label={t("review.filter")}
              />
            }
          >
            <MixerHorizontalIcon />
          </MenuTrigger>
          <MenuPopup size="sm" align="end" style={SORT_MENU_STYLE}>
            <MenuRadioGroup
              value={sortBy}
              onValueChange={(value) => setSortBy(value as ReviewThreadSort)}
            >
              <MenuRadioItem value="date" indicator="check">
                {t("review.sortByDate")}
              </MenuRadioItem>
              <MenuRadioItem value="unread" indicator="check">
                {t("review.sortByUnread")}
              </MenuRadioItem>
            </MenuRadioGroup>
            <MenuSeparator />
            <MenuCheckboxItem
              checked={showResolved}
              onCheckedChange={setShowResolved}
            >
              {t("review.showResolved")}
            </MenuCheckboxItem>
            <MenuCheckboxItem
              checked={onlyMine}
              onCheckedChange={setOnlyMine}
              disabled={!normalizedUserEmail}
            >
              {t("review.onlyYours")}
            </MenuCheckboxItem>
            <MenuCheckboxItem
              checked={onlyCurrentPage}
              onCheckedChange={setOnlyCurrentPage}
              disabled={!hasCurrentTarget}
            >
              {t("review.currentPage")}
            </MenuCheckboxItem>
            <MenuCheckboxItem
              checked={onlySelectedLayer}
              onCheckedChange={setOnlySelectedLayer}
              disabled={!selectedNodeIds?.length}
            >
              {t("review.selectedLayer")}
            </MenuCheckboxItem>
          </MenuPopup>
        </Menu>
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                size="lg"
                className="shrink-0"
                aria-label={t("review.moreActions")}
              />
            }
          >
            <DotsHorizontalIcon />
          </MenuTrigger>
          <MenuPopup size="sm" align="end" style={MORE_MENU_STYLE}>
            {onHide ? (
              <>
                <MenuItem
                  onClick={onHide}
                  trailing={<MenuShortcut>{hideShortcut}</MenuShortcut>}
                >
                  {t("canvasMenu.toggleCommentsHide")}
                </MenuItem>
                <MenuSeparator />
              </>
            ) : null}
            <MenuGroupLabel>{t("review.notifications")}</MenuGroupLabel>
            <MenuRadioGroup
              value={notificationMode.data?.mode ?? "all"}
              onValueChange={(mode) =>
                setNotificationMode.mutate({
                  mode: mode as ReviewCommentNotificationMode,
                })
              }
            >
              <MenuRadioItem
                value="all"
                indicator="check"
                disabled={!normalizedUserEmail}
              >
                {t("review.notificationsAll")}
              </MenuRadioItem>
              <MenuRadioItem
                value="mentions"
                indicator="check"
                disabled={!normalizedUserEmail}
              >
                {t("review.notificationsMentions")}
              </MenuRadioItem>
              <MenuRadioItem
                value="none"
                indicator="check"
                disabled={!normalizedUserEmail}
              >
                {t("review.notificationsNone")}
              </MenuRadioItem>
            </MenuRadioGroup>
            <MenuSeparator />
            <MenuItem
              onClick={markAllRead}
              disabled={!canSetThreadPreferences || unreadThreadIds.size === 0}
            >
              {t("review.markAllRead")}
            </MenuItem>
          </MenuPopup>
        </Menu>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {failed ? (
          <Text
            as="p"
            role="alert"
            textStyle="caption"
            color="danger"
            align="center"
            className="px-4 py-6"
          >
            {t("common.genericError")}
          </Text>
        ) : loading ? (
          <ReviewThreadsSkeleton label={t("review.loading")} />
        ) : visibleThreads.length ? (
          <ThreadRowList>
            {visibleThreads.map((thread) => (
              <li key={thread.root.threadId}>
                <ReviewThreadRow
                  thread={thread}
                  unread={unreadThreadIds.has(thread.root.threadId)}
                  active={activeThreadId === thread.root.threadId}
                  pageName={screenNames.get(thread.root.targetId ?? "") ?? null}
                  onSelect={handleSelectThread}
                />
              </li>
            ))}
          </ThreadRowList>
        ) : (
          <Text
            as="p"
            textStyle="caption"
            color="gray"
            align="center"
            className="px-4 py-6"
          >
            {t("review.emptyState")}
          </Text>
        )}
      </div>
    </div>
  );
}

function ReviewThreadsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-2 px-4 py-2">
          <div className="w-4 shrink-0">
            <Skeleton />
          </div>
          <div className="min-w-0 flex-1">
            <Skeleton />
          </div>
          <div className="w-10 shrink-0">
            <Skeleton />
          </div>
        </div>
      ))}
    </div>
  );
}

function threadComments(thread: ReviewThread): ReviewComment[] {
  return [thread.root, ...thread.replies];
}

export function getUnreadReviewThreadIds(
  comments: ReviewComment[],
  preferences: Record<string, ReviewThreadPreference>,
): Set<string> {
  return new Set(
    comments
      .filter(
        (comment) =>
          comment.parentCommentId === null &&
          preferences[comment.threadId]?.unread,
      )
      .map((comment) => comment.threadId),
  );
}

export function compareReviewThreads(
  left: ReviewThread,
  right: ReviewThread,
  sortBy: ReviewThreadSort,
  preferences: Record<string, ReviewThreadPreference>,
): number {
  if (sortBy === "unread") {
    const leftUnread = Boolean(preferences[left.root.threadId]?.unread);
    const rightUnread = Boolean(preferences[right.root.threadId]?.unread);
    if (leftUnread !== rightUnread) return leftUnread ? -1 : 1;
  }
  return Date.parse(right.root.createdAt) - Date.parse(left.root.createdAt);
}
