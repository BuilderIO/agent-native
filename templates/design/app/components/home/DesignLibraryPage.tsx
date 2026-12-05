import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useSetPageTitle } from "@agent-native/toolkit/app-shell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";

import { QueryErrorState } from "@/components/QueryErrorState";
import { useDesignArchive } from "@/hooks/use-design-archive";
import {
  readStoredDesignFilter,
  writeStoredDesignFilter,
  type DesignFilter,
} from "@/lib/design-filter";
import {
  readDesignLibraryPrefs,
  writeDesignLibraryPrefs,
  type DesignLibraryPrefs,
} from "@/lib/design-library-prefs";
import { warmDesignOpen } from "@/lib/design-open-prefetch";

import { DesignFileMenu } from "./DesignFileMenu";
import { DesignLibraryControls } from "./DesignLibraryControls";
import {
  DesignLibraryItems,
  DesignLibrarySkeleton,
} from "./DesignLibraryItems";
import { type DesignActivePerson } from "./DesignPresenceAvatars";

const PAGE_SIZE = 50;
const SEARCH_MAX_LENGTH = 200;
const PRESENCE_LIMIT = 24;

interface LibraryDesign {
  id: string;
  title: string;
  updatedAt?: string;
  createdAt?: string;
  previewHtml?: string | null;
}

interface LibraryResult {
  totalPages: number;
  designs: LibraryDesign[];
}

export function DesignLibraryPage({ archived }: { archived: boolean }) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const designArchive = useDesignArchive();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<DesignFilter>(
    () => readStoredDesignFilter() ?? "all",
  );
  const [prefs, setPrefs] = useState<DesignLibraryPrefs>(
    readDesignLibraryPrefs,
  );
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const deleteMutation = useActionMutation("delete-design", {
    errorNotification: "shared",
  });
  useSetPageTitle(archived ? t("navigation.archive") : t("navigation.files"));

  const updatePrefs = (change: Partial<DesignLibraryPrefs>) => {
    const next = { ...prefs, ...change };
    setPrefs(next);
    writeDesignLibraryPrefs(next);
    if (change.view === undefined) setPage(1);
  };

  const normalizedSearch = search.trim().slice(0, SEARCH_MAX_LENGTH);
  const params = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      archived,
      createdBy:
        filter === "mine" ? "me" : filter === "not-mine" ? "not-me" : "all",
      search: normalizedSearch || undefined,
      sortBy: prefs.sortBy,
      order: prefs.order,
      includePreview: "true",
    }),
    [archived, filter, normalizedSearch, page, prefs.order, prefs.sortBy],
  );
  const { data, isLoading, isError, isFetching, refetch } =
    useActionQuery<LibraryResult>("list-designs", params);
  const designs = data?.designs ?? [];
  const totalPages = data?.totalPages ?? 1;

  const presenceIds = useMemo(
    () =>
      designs
        .slice(0, PRESENCE_LIMIT)
        .map((design) => design.id)
        .join(","),
    [designs],
  );
  const presence = useActionQuery<{
    presence: Record<string, DesignActivePerson[]>;
  }>(
    "list-design-presence",
    { designIds: presenceIds },
    { enabled: presenceIds.length > 0, refetchInterval: 20_000 },
  );

  useEffect(() => {
    setSelectedIds((current) => {
      if (current.size === 0) return current;
      const visible = new Set(designs.map((design) => design.id));
      const next = new Set([...current].filter((id) => visible.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [designs]);

  const archiveSelected = (ids: string[]) => {
    ids.forEach((id) => designArchive.archive(id));
    setSelectedIds(new Set());
  };
  const restoreSelected = (ids: string[]) => {
    ids.forEach((id) => designArchive.restore(id));
    setSelectedIds(new Set());
  };

  const confirmDelete = () => {
    const ids = new Set(deleteIds);
    if (ids.size === 0) return;
    setDeleteIds([]);
    setSelectedIds(new Set());
    queryClient.setQueryData<LibraryResult>(
      ["action", "list-designs", params],
      (old) =>
        old && { ...old, designs: old.designs.filter((d) => !ids.has(d.id)) },
    );
    void Promise.allSettled(
      [...ids].map((id) => deleteMutation.mutateAsync({ id } as never)),
    ).then(() =>
      queryClient.invalidateQueries({ queryKey: ["action", "list-designs"] }),
    );
  };

  return (
    <div className="mx-auto grid w-full max-w-[63rem] gap-4 px-4 pb-6 pt-16 sm:px-6 lg:px-8">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
        <div className="w-full min-w-0 sm:w-64 sm:shrink-0">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t("home.searchPlaceholder")}
            aria-label={t("home.searchPlaceholder")}
            maxLength={SEARCH_MAX_LENGTH}
            size="md"
            className="w-full"
          >
            <InputSlot>
              <IconSearch aria-hidden />
            </InputSlot>
          </Input>
        </div>
        <DesignLibraryControls
          filter={filter}
          onFilterChange={(value) => {
            setFilter(value);
            writeStoredDesignFilter(value);
            setPage(1);
          }}
          prefs={prefs}
          onPrefsChange={updatePrefs}
        />
      </div>
      {isLoading ? (
        <DesignLibrarySkeleton view={prefs.view} />
      ) : isError ? (
        <QueryErrorState onRetry={() => void refetch()} retrying={isFetching} />
      ) : designs.length === 0 ? (
        normalizedSearch ? (
          <Card aria-live="polite" className="grid gap-1 text-center">
            <Heading as="h2" textStyle="label-strong">
              {t("home.searchNoResultsTitle")}
            </Heading>
            <Text as="p" className="text-fg-muted">
              {t("home.searchNoResultsDescription")}
            </Text>
          </Card>
        ) : (
          <Callout color="gray">
            <CalloutText>
              {archived ? t("home.archiveEmpty") : t("home.filesEmpty")}
            </CalloutText>
          </Callout>
        )
      ) : (
        <DesignLibraryItems
          view={prefs.view}
          items={designs}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onOpen={(id) => void navigate(`/design/${id}`)}
          onIntent={warmDesignOpen}
          presence={presence.data?.presence}
          renderMenu={(targets) => (
            <DesignFileMenu
              targets={targets}
              archived={archived}
              onOpen={(id) => void navigate(`/design/${id}`)}
              onArchive={archiveSelected}
              onRestore={restoreSelected}
              onDelete={setDeleteIds}
            />
          )}
        />
      )}
      {totalPages > 1 ? (
        <nav
          aria-label={t("home.paginationPage", { page, totalPages })}
          className="mt-2 flex flex-col gap-3"
        >
          <Separator />
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              color="gray"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1 || isFetching}
            >
              <IconChevronLeft />
              {t("home.paginationPrevious")}
            </Button>
            <Text
              as="span"
              textStyle="caption"
              aria-live="polite"
              className="text-fg-muted"
            >
              {t("home.paginationPage", { page, totalPages })}
            </Text>
            <Button
              variant="outline"
              size="sm"
              color="gray"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages || isFetching}
            >
              {t("home.paginationNext")}
              <IconChevronRight />
            </Button>
          </div>
        </nav>
      ) : null}
      <AlertDialog
        open={deleteIds.length > 0}
        onOpenChange={(open) => {
          if (!open) setDeleteIds([]);
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteIds.length > 1
                ? t("home.deleteDesignsTitle", { count: deleteIds.length })
                : t("home.deleteDesignTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteIds.length > 1
                ? t("home.deleteDesignsDescription", {
                    count: deleteIds.length,
                  })
                : t("home.deleteDesignDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              variant="solid"
              color="danger"
            >
              {t("home.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  );
}
