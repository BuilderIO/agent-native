import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  customViewIdSchema,
  customViewItemIds,
  type CustomViewSection,
} from "@agent-native/toolkit/app/house/custom-views";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { GmailDraftListPage } from "../../../server/lib/gmail-draft-list";
import type {
  MailCustomViewResult,
  MailCustomViewStatus,
} from "../../../shared/mail-custom-view";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail";
import type { MailLocalStore } from "../../lib/mail-local-store";
import type { InboxThreadItem } from "./types";

export function useMailCustomView({
  viewId,
  accountEmail,
  viewerScope,
  signedIn,
  inboxRows,
  store,
  updateParams,
}: {
  viewId: string | null;
  accountEmail: string;
  viewerScope: readonly unknown[];
  signedIn: boolean;
  inboxRows?: readonly InboxThreadItem[] | undefined;
  store: MailLocalStore | null;
  updateParams: (params: Record<string, string | null>) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const validId = customViewIdSchema.safeParse(viewId);
  const query = useActionQuery<MailCustomViewResult>(
    "get-custom-view",
    { viewId: validId.success ? validId.data : "" },
    {
      method: "GET",
      enabled: validId.success && signedIn,
      queryKeyScope: viewerScope,
      retry: false,
    },
  );
  const draftQuery = useActionQuery<GmailDraftListPage>(
    "list-gmail-drafts",
    { accountEmail },
    {
      method: "GET",
      enabled:
        query.data?.status === "ok" &&
        signedIn &&
        accountEmail !== SAMPLE_MAIL_ACCOUNT,
      queryKeyScope: viewerScope,
      retry: false,
    },
  );
  const [collapsed, setCollapsed] = useState<{
    viewId: string;
    ids: Set<string>;
  }>();
  const [saving, setSaving] = useState<{ viewId: string; sectionId: string }>();
  const [dismissedId, setDismissedId] = useState<string>();
  const [expiredId, setExpiredId] = useState<string>();
  const view = query.data?.status === "ok" ? query.data.view : undefined;

  useEffect(() => {
    if (!view) return;
    const timeout = window.setTimeout(
      () => setExpiredId(view.id),
      Math.max(Date.parse(view.expiresAt) - Date.now(), 0),
    );
    return () => window.clearTimeout(timeout);
  }, [view]);

  if (viewId === null) return null;
  const accountMatches =
    view?.accountEmail.toLowerCase() === accountEmail.toLowerCase();
  const status = (() => {
    if (!validId.success || query.isError) return "unavailable";
    if (dismissedId === viewId) return "dismissed";
    if (expiredId === viewId) return "expired";
    if (!query.data) return "loading";
    if (query.data.status === "not_found") return "unavailable";
    if (view && !accountMatches) return "unavailable";
    return query.data.status;
  })();

  const activeView = status === "ok" ? view : undefined;
  const itemIds = activeView ? customViewItemIds(activeView) : [];
  const requested = new Set(itemIds);
  const savedRows = query.data?.status === "ok" ? query.data.items : [];
  const scopedStore =
    accountMatches && store?.scope.accountEmail === view.accountEmail
      ? store
      : null;
  const cached = new Map(
    [
      ...savedRows,
      ...(inboxRows ?? []).filter((item) => requested.has(item.threadId)),
    ].map((item) => [item.threadId, item]),
  );
  if (scopedStore) {
    for (const item of scopedStore.getItemsByThreadIds(itemIds)) {
      cached.set(item.threadId, item);
    }
  }
  const byId = new Map(
    (
      scopedStore?.overlayItems([...cached.values()]) ?? [...cached.values()]
    ).map((item) => [item.threadId, item]),
  );
  const placed = new Set<string>();
  const sections = (activeView?.sections ?? []).map((section) => ({
    ...section,
    collapsed: collapsed?.viewId === viewId && collapsed.ids.has(section.id),
    items: section.itemIds.flatMap((id) => {
      const item = byId.get(id);
      if (!item || placed.has(id)) return [];
      placed.add(id);
      return [item];
    }),
  }));
  const items = sections.flatMap((section) =>
    section.collapsed ? [] : section.items,
  );

  function toggleSection(id: string) {
    if (viewId === null) return;
    setCollapsed((current) => {
      const ids = new Set(current?.viewId === viewId ? current.ids : undefined);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return { viewId, ids };
    });
  }

  function leave() {
    updateParams(
      activeView?.mode === "highlight"
        ? { cv: null }
        : { cv: null, selected: null, thread: null },
    );
  }

  async function dismiss() {
    if (!activeView) {
      leave();
      return;
    }
    const { id, accountEmail: account } = activeView;
    setDismissedId(id);
    leave();
    try {
      const result = await callAction<{ status: MailCustomViewStatus }>(
        "manage-custom-view",
        { viewId: id, operation: "dismiss" },
        { method: "POST" },
      );
      if (result.status !== "dismissed") {
        toast.error(t("mail.customView.unavailable"));
        return;
      }
      toast(t("mail.customView.dismissed"), {
        duration: 8_000,
        action: {
          label: t("mail.compose.undo"),
          onClick: () => void restore(id, account),
        },
      });
    } catch (error) {
      console.warn("[mail] Custom View could not be dismissed", error);
      setDismissedId(undefined);
      updateParams({ cv: id, account, destination: "mail" });
      toast.error(t("mail.customView.dismissFailed"));
    }
  }

  async function restore(id: string, account: string) {
    try {
      const result = await callAction<{ status: MailCustomViewStatus }>(
        "manage-custom-view",
        { viewId: id, operation: "undo" },
        { method: "POST" },
      );
      if (result.status !== "ok") {
        toast.error(
          t(
            result.status === "expired"
              ? "mail.customView.expired"
              : "mail.customView.unavailable",
          ),
        );
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: ["action", "get-custom-view"],
        refetchType: "none",
      });
      setDismissedId(undefined);
      updateParams({
        cv: id,
        account,
        destination: "mail",
        folder: null,
        search: null,
        filters: null,
        thread: null,
        selected: null,
      });
    } catch (error) {
      console.warn("[mail] Custom View could not be restored", error);
      toast.error(t("mail.customView.unavailable"));
    }
  }

  async function saveFilter(section: CustomViewSection) {
    if (!activeView || !section.rule || saving) return;
    setSaving({ viewId: activeView.id, sectionId: section.id });
    try {
      await callAction(
        "add-mail-split",
        {
          accountEmail: activeView.accountEmail,
          name: section.label,
          aiPrompt: section.rule,
        },
        { method: "POST" },
      );
      toast.success(t("mail.inbox.splitCreated"));
    } catch (error) {
      console.warn("[mail] Custom View filter could not be saved", error);
      toast.error(t("mail.inbox.splitCreateFailed"));
    } finally {
      setSaving(undefined);
    }
  }

  return {
    id: activeView?.id,
    mode: activeView?.mode,
    pointIds: activeView?.mode === "highlight" ? requested : undefined,
    accountEmail,
    drafts: draftQuery.data?.drafts ?? [],
    repliedThreadIds: new Set(activeView?.repliedThreadIds),
    title: activeView?.title,
    status,
    items,
    selectedItems: byId,
    sections,
    missingCount: itemIds.filter((id) => !byId.has(id)).length,
    savingSectionId: saving?.viewId === viewId ? saving.sectionId : undefined,
    dismiss,
    toggleSection,
    saveFilter,
  };
}

export type MailCustomViewState = NonNullable<
  ReturnType<typeof useMailCustomView>
>;
