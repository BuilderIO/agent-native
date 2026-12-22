import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useLocale } from "@agent-native/core/client/i18n";
import { useSession } from "@agent-native/core/client/use-session";
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowUp,
  IconChevronRight,
  IconDots,
  IconRefresh,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "../../ui/badge";
import type { Button as ToolkitButton } from "../../ui/button";
import {
  Dialog,
  DialogClose,
  type DialogContent as ToolkitDialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { Input } from "../../ui/input";
import { Skeleton } from "../../ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { cn } from "../../utils";
import { housePartProps, useHousePart, useIsHouseSkin } from "./index.js";
import type {
  ModReviewVerdict,
  ModStoreAccess,
  ModStoreCatalog,
  ModStoreLayout,
  ModStoreSummary,
  ModStoreTab,
} from "./mod-store.js";

type Management = "remove" | "delete-data" | "move-up" | "move-down";
type Decision = "approve" | "reject" | "revoke";
type Translate = (key: string, options?: Record<string, unknown>) => string;

type StoreManifest = {
  permissions: readonly string[];
  mount: { slot: string };
};

const tabLabels = {
  store: "browse",
  mine: "mine",
  review: "review",
} as const;

export function useModStoreAvailable(enabled = true) {
  const { session, status } = useSession();
  const signedIn = status === "authenticated";
  const access = useActionQuery<ModStoreAccess>(
    "mods-access",
    {},
    {
      enabled: enabled && signedIn,
      queryKeyScope: [session?.userId ?? session?.email],
    },
  );
  return (
    enabled && signedIn && !access.isError && access.data?.available === true
  );
}

export function useModStoreLayout<Manifest>(enabled = true) {
  return useActionQuery<ModStoreLayout<Manifest>>(
    "mods-layout",
    {},
    {
      enabled,
      refetchInterval: 25_000,
    },
  );
}

export function ModStore<Manifest extends StoreManifest>({
  close,
  closeLabel,
  draftId,
  directReview,
  onAskAgent,
  onSurfaceChange,
  renderPreview,
  renderTilePreview,
  t,
  tabClassName,
  Button,
  DialogContent,
}: {
  close: () => void;
  closeLabel: string;
  draftId: string | undefined;
  directReview: boolean;
  onAskAgent: (prompt: string) => void;
  onSurfaceChange: (tab: ModStoreTab, previewId?: string | null) => void;
  renderPreview: (mod: ModStoreSummary<Manifest>) => ReactNode;
  renderTilePreview: (mod: ModStoreSummary<Manifest>) => ReactNode;
  t: Translate;
  tabClassName?: string;
  Button: typeof ToolkitButton;
  DialogContent: typeof ToolkitDialogContent;
}) {
  const { locale } = useLocale();
  const queryClient = useQueryClient();
  const isHouse = useIsHouseSkin();
  const segmentedPart = useHousePart("nav.segmented");
  const [requestedTab, setTab] = useState<ModStoreTab>(
    draftId ? "mine" : directReview ? "review" : "store",
  );
  const [selectedId, setSelectedId] = useState<string | null>(draftId ?? null);
  const [mineCursors, setMineCursors] = useState<string[]>([]);
  const [storeCursors, setStoreCursors] = useState<string[]>([]);
  const [decision, setDecision] = useState<
    "reject" | "revoke" | "delete-data" | null
  >(null);
  const [reason, setReason] = useState("");
  const [submitId, setSubmitId] = useState<string | null>(null);
  const [installId, setInstallId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mineCursor = mineCursors.at(-1);
  const storeCursor = storeCursors.at(-1);
  const catalog = useActionQuery<ModStoreCatalog<Manifest>>("mods-catalog", {
    ...(mineCursor ? { mineCursor } : {}),
    ...(storeCursor ? { storeCursor } : {}),
    ...(draftId ? { draftId } : {}),
  });
  const canReview = catalog.data?.canReview;
  const tab = requestedTab === "review" && !canReview ? "store" : requestedTab;
  useEffect(() => {
    if (directReview && !draftId && canReview !== undefined) {
      onSurfaceChange(canReview ? "review" : "store");
    }
  }, [canReview, directReview, draftId, onSurfaceChange]);
  const layout = useModStoreLayout<Manifest>();
  const install = useActionMutation<
    ModStoreLayout<Manifest>,
    { versionId: string }
  >("mods-install");
  const manage = useActionMutation<
    ModStoreLayout<Manifest>,
    { id: string; operation: Management }
  >("mods-manage-install");
  const submit = useActionMutation<
    ModStoreSummary<Manifest>,
    { versionId: string }
  >("mods-submit");
  const retryReview = useActionMutation<
    ModStoreSummary<Manifest>,
    { versionId: string }
  >("mods-retry-review");
  const moderate = useActionMutation<
    { ok: true },
    { versionId: string; decision: Decision; reason: string }
  >("mods-moderate");

  const source =
    tab === "store"
      ? catalog.data?.store
      : tab === "review"
        ? catalog.data?.review
        : catalog.data?.mine;
  const selected =
    source?.find((item) => item.id === selectedId) ??
    (tab === "mine"
      ? ((catalog.data?.draft?.id === selectedId
          ? catalog.data.draft
          : undefined) ??
        layout.data?.installs.find((item) => item.id === selectedId))
      : undefined);
  const installed = layout.data?.installs.find(
    (item) => item.id === selectedId,
  );
  const isMine = selected?.owned ?? false;
  const pending =
    install.isPending ||
    manage.isPending ||
    submit.isPending ||
    retryReview.isPending ||
    moderate.isPending;
  const rows = [
    ...(catalog.data?.mine ?? []),
    ...(!mineCursor
      ? (layout.data?.installs.filter(
          (item) => !catalog.data?.mine.some((own) => own.id === item.id),
        ) ?? [])
      : []),
  ];

  const browseGrid = useRef<HTMLUListElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const openedTile = useRef<string | null>(null);
  const selectedModId = selected?.id;

  useEffect(() => {
    const opener = openedTile.current;
    if (tab !== "store" || !opener) return;
    if (selectedModId) {
      backButton.current?.focus();
    } else {
      browseGrid.current
        ?.querySelector<HTMLButtonElement>(
          `[data-mod-details="${CSS.escape(opener)}"]`,
        )
        ?.focus();
      openedTile.current = null;
    }
  }, [selectedModId, tab]);

  function select(id: string | null, nextTab = tab) {
    setSelectedId(id);
    setDecision(null);
    setError(null);
    setReason("");
    onSurfaceChange(nextTab, id);
  }

  async function run(operation: () => Promise<unknown>) {
    setError(null);
    try {
      await operation();
      setDecision(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("error"));
    }
  }

  function updateLayout(result: ModStoreLayout<Manifest>) {
    queryClient.setQueryData(["action", "mods-layout", {}], result);
  }

  const createButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => onAskAgent(t("createPrompt"))}
    >
      <IconSparkles aria-hidden="true" />
      {t("create")}
    </Button>
  );

  async function installListing(item: ModStoreSummary<Manifest>) {
    setInstallId(item.id);
    try {
      updateLayout(await install.mutateAsync({ versionId: item.versionId }));
      toast.success(t("added", { title: item.title }));
    } finally {
      setInstallId(null);
    }
  }

  const renderRows = (items: ModStoreSummary<Manifest>[], empty: string) =>
    items.length ? (
      <ul className="-ms-2 grid gap-1">
        {items.map((item) => {
          const entry = layout.data?.installs.find(
            (install) => install.id === item.id,
          );
          return (
            <li key={item.id} className="grid min-h-14">
              <Button
                type="button"
                variant="ghost"
                onClick={() => select(item.id)}
                // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
                className="flex h-auto min-w-0 justify-start gap-3 self-stretch px-2 py-2 text-start"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {item.title}
                  </span>
                  {item.description ? (
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {item.description}
                    </span>
                  ) : null}
                </span>
                {entry && tab !== "review" && item.status !== "revoked" ? (
                  <Badge variant="secondary">
                    {t(entry.installed ? "installed" : "removed")}
                  </Badge>
                ) : null}
                {tab === "review" ? (
                  <ReviewVerdict verdict={item.reviewVerdict} t={t} />
                ) : item.status !== "approved" &&
                  (item.status !== "draft" || !entry) ? (
                  <ModStatus
                    status={submitId === item.id ? "reviewing" : item.status}
                    t={t}
                  />
                ) : null}
                <IconChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                />
              </Button>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>
    );

  const storeItems = catalog.data?.store ?? [];
  const storeTiles = storeItems.length ? (
    <ul ref={browseGrid} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {storeItems.map((item) => {
        const shownAsInstalled =
          layout.data?.installs.some(
            (entry) => entry.id === item.id && entry.installed,
          ) || installId === item.id;
        return (
          <li
            key={item.id}
            className="relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
          >
            {renderTilePreview(item)}
            <div className="flex flex-1 flex-col justify-between gap-2 px-3.5 pt-2.5 pb-3">
              <Button
                type="button"
                variant="ghost"
                data-mod-details={item.id}
                onClick={() => {
                  openedTile.current = item.id;
                  select(item.id);
                }}
                // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
                className="static -mx-1 flex h-auto min-w-0 flex-col items-stretch gap-0.5 px-1 py-0 text-start hover:bg-transparent after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                <span className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate font-semibold">{item.title}</span>
                  <IconChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                  />
                </span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {item.description}
                </span>
              </Button>
              <div className="flex items-center justify-between gap-2">
                <dl
                  className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground"
                  title={t("installCount")}
                >
                  <IconArrowUp aria-hidden="true" className="size-3" />
                  <dt className="sr-only">{t("installCount")}</dt>
                  <dd>{item.installCount.toLocaleString(locale)}</dd>
                </dl>
                <Button
                  type="button"
                  size="sm"
                  variant={shownAsInstalled ? "secondary" : "outline"}
                  // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
                  className="relative z-10 max-md:min-h-11"
                  aria-busy={installId === item.id}
                  aria-disabled={shownAsInstalled || undefined}
                  disabled={!shownAsInstalled && (pending || !layout.data)}
                  onClick={
                    shownAsInstalled
                      ? undefined
                      : () => void run(() => installListing(item))
                  }
                >
                  {t(shownAsInstalled ? "installed" : "install")}
                </Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="py-8 text-center text-sm text-muted-foreground">
      {t("emptyStore")}
    </p>
  );

  const isInstalled = Boolean(installed?.installed);
  const revoked = selected?.status === "revoked";
  const showSubmit = Boolean(
    selected &&
    isMine &&
    isInstalled &&
    catalog.data?.canPublish &&
    !selected.humanRejected &&
    (selected.status === "draft" ||
      selected.status === "rejected" ||
      (selected.status === "reviewing" && !selected.awaitingModerator)),
  );
  const canRevoke = Boolean(
    selected?.status === "approved" && (isMine || catalog.data?.canReview),
  );
  const canDeleteData = Boolean(installed && tab === "mine");

  const dialogContent = (
    <DialogContent
      className={cn(
        "max-h-[85dvh] w-[calc(100%-2rem)] gap-4 overflow-y-auto max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:pb-8 sm:p-6",
        tab === "store" && !selected
          ? "max-w-2xl sm:max-h-[94dvh]"
          : "max-w-xl",
      )}
      hideClose
      onEscapeKeyDown={(event) => event.stopPropagation()}
    >
      <DialogHeader>
        <div className="flex min-w-0 items-center gap-2">
          {selected ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
              className="-ms-2 size-8 shrink-0 max-md:size-11"
              ref={backButton}
              aria-label={t("back")}
              title={t("back")}
              onClick={() => select(null)}
            >
              <IconArrowLeft aria-hidden="true" className="rtl:rotate-180" />
            </Button>
          ) : null}
          <DialogTitle className="min-w-0 break-words text-start">
            {selected?.title ?? t("title")}
          </DialogTitle>
          <DialogClose asChild>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost-inset"
              // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
              className="ms-auto shrink-0 max-md:size-11"
              aria-label={closeLabel}
            >
              <IconX aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
      </DialogHeader>
      {catalog.isPending || layout.isPending ? (
        <div className="grid gap-2" aria-busy="true">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : catalog.isError || layout.isError ? (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-sm text-destructive">
            {t("loadError")}
          </p>
          <Button
            variant="outline"
            type="button"
            onClick={() => {
              void catalog.refetch();
              void layout.refetch();
            }}
          >
            {t("retry")}
          </Button>
        </div>
      ) : selected ? (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 flex-1 break-words text-sm text-muted-foreground">
              {selected.description}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {installed && tab !== "review" ? (
                <Badge role="status" variant="secondary">
                  {t(installed.installed ? "installed" : "removed")}
                </Badge>
              ) : null}
              {tab === "review" ? (
                <ReviewVerdict verdict={selected.reviewVerdict} t={t} />
              ) : submitId === selected.id ? (
                <ModStatus status="reviewing" t={t} />
              ) : selected.status !== "approved" &&
                (selected.status !== "draft" || !installed) ? (
                <ModStatus status={selected.status} t={t} />
              ) : null}
            </div>
          </div>
          <Fragment key={selected.versionId}>
            {renderPreview(selected)}
          </Fragment>
          <p className="text-xs text-muted-foreground">
            {t(
              selected.manifest.permissions.length
                ? "permissionWrite"
                : "permissionNone",
            )}
            {isMine && tab !== "review" && selected.status === "draft"
              ? ` ${t("privateNote")}`
              : null}
          </p>
          {selected.reviewIntent && (tab === "review" || showSubmit) ? (
            <div className="grid gap-1">
              <h4 className="text-xs font-medium">{t("originalRequest")}</h4>
              <p className="break-words text-sm text-muted-foreground">
                {selected.reviewIntent}
              </p>
            </div>
          ) : null}
          {tab !== "review" && selected.awaitingModerator ? (
            <p className="text-sm" role="status">
              {t("awaitingModerator")}
            </p>
          ) : null}
          {selected.reasons.length ? (
            <div className="grid gap-1" role="status">
              <h4 className="text-xs font-medium">{t("reviewNotes")}</h4>
              {selected.reasons.map((item, index) => (
                <p
                  key={index}
                  className="break-words text-sm text-muted-foreground"
                >
                  {item}
                </p>
              ))}
            </div>
          ) : null}
          {installed && !installed.installed && !revoked ? (
            <p className="text-sm text-muted-foreground">
              {t("restoreWindow")}
            </p>
          ) : null}
          {showSubmit ? (
            <p className="text-xs text-muted-foreground">{t("submitHint")}</p>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {decision ? (
            <form
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  if (decision === "delete-data") {
                    updateLayout(
                      await manage.mutateAsync({
                        id: selected.id,
                        operation: decision,
                      }),
                    );
                  } else {
                    await moderate.mutateAsync({
                      versionId: selected.versionId,
                      decision,
                      reason,
                    });
                    if (tab !== "mine") select(null);
                  }
                });
              }}
            >
              {decision === "delete-data" ? (
                <p className="text-sm">{t("deleteConfirm")}</p>
              ) : (
                <Input
                  aria-label={t("reason")}
                  placeholder={t("reason")}
                  required
                  maxLength={240}
                  value={reason}
                  onChange={(event) => setReason(event.currentTarget.value)}
                />
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={
                    pending || (decision !== "delete-data" && !reason.trim())
                  }
                >
                  {t("confirm")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDecision(null)}
                >
                  {t("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {tab === "review" ? (
                <>
                  <Button
                    type="button"
                    disabled={pending || !selected.awaitingModerator}
                    onClick={() =>
                      void run(async () => {
                        await moderate.mutateAsync({
                          versionId: selected.versionId,
                          decision: "approve",
                          reason: "",
                        });
                        select(null);
                      })
                    }
                  >
                    {t("approve")}
                  </Button>
                  {selected.status === "reviewing" &&
                  !selected.awaitingModerator ? (
                    <Button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void run(() =>
                          retryReview.mutateAsync({
                            versionId: selected.versionId,
                          }),
                        )
                      }
                    >
                      {t("retry")}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setDecision("reject")}
                  >
                    {t("reject")}
                  </Button>
                </>
              ) : (
                <>
                  {isMine && selected.status === "rejected" ? (
                    <Button
                      type="button"
                      variant={showSubmit ? "outline" : "default"}
                      onClick={() =>
                        onAskAgent(
                          t("revisePrompt", {
                            id: selected.id,
                          }),
                        )
                      }
                    >
                      <IconSparkles aria-hidden="true" />
                      {t("revise")}
                    </Button>
                  ) : null}
                  {isInstalled ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          updateLayout(
                            await manage.mutateAsync({
                              id: selected.id,
                              operation: "remove",
                            }),
                          );
                        })
                      }
                    >
                      {t("remove")}
                    </Button>
                  ) : !revoked ? (
                    <Button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          await installListing(selected);
                          close();
                        })
                      }
                    >
                      {t(installed ? "restore" : isMine ? "apply" : "install")}
                    </Button>
                  ) : null}
                  {showSubmit ? (
                    <Button
                      type="button"
                      variant="default"
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          setSubmitId(selected.id);
                          try {
                            await submit.mutateAsync({
                              versionId: selected.versionId,
                            });
                            await catalog.refetch();
                          } finally {
                            setSubmitId(null);
                          }
                        })
                      }
                    >
                      {t(selected.status === "draft" ? "publish" : "resubmit")}
                    </Button>
                  ) : null}
                  {isInstalled && tab === "mine" && !revoked ? (
                    <OrderButtons
                      Button={Button}
                      t={t}
                      layout={layout.data}
                      item={selected}
                      disabled={pending}
                      move={(operation) =>
                        void run(async () => {
                          updateLayout(
                            await manage.mutateAsync({
                              id: selected.id,
                              operation,
                            }),
                          );
                        })
                      }
                    />
                  ) : null}
                </>
              )}
              {canRevoke || canDeleteData ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="ms-auto"
                      aria-label={t("more")}
                      disabled={pending}
                    >
                      <IconDots aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {canRevoke ? (
                      <DropdownMenuItem onSelect={() => setDecision("revoke")}>
                        {t("revoke")}
                      </DropdownMenuItem>
                    ) : null}
                    {canDeleteData ? (
                      <DropdownMenuItem
                        className="text-destructive"
                        onSelect={() => setDecision("delete-data")}
                      >
                        {t("deleteData")}
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (value !== "mine" && value !== "store" && value !== "review")
              return;
            setTab(value);
            select(null, value);
          }}
          className="min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList
              {...segmentedPart}
              // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
              className="h-auto min-h-9 min-w-0 max-w-full flex-wrap justify-start gap-1"
            >
              {(["store", "mine", "review"] as const).map((value) =>
                value !== "review" || catalog.data.canReview ? (
                  <TabsTrigger
                    key={value}
                    value={value}
                    {...housePartProps(isHouse, "nav.segmented-item", {
                      active: tab === value,
                    })}
                    asChild
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      // guard:allow-part-geometry mod store tiles and touch targets size their own hit areas
                      className={cn("max-md:min-h-11", tabClassName)}
                    >
                      {t(tabLabels[value])}
                    </Button>
                  </TabsTrigger>
                ) : null,
              )}
            </TabsList>
            {tab === "review" ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("refreshQueue")}
                title={t("refreshQueue")}
                disabled={catalog.isFetching}
                onClick={() => void catalog.refetch()}
              >
                <IconRefresh aria-hidden="true" />
              </Button>
            ) : (
              createButton
            )}
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <TabsContent value="store" className="mt-3">
            {storeTiles}
            <CatalogPagination
              Button={Button}
              t={t}
              cursors={storeCursors}
              setCursors={setStoreCursors}
              next={catalog.data.nextStoreCursor}
              busy={catalog.isFetching}
            />
          </TabsContent>
          <TabsContent value="mine" className="mt-3">
            {renderRows(rows, t("emptyMine"))}
            <CatalogPagination
              Button={Button}
              t={t}
              cursors={mineCursors}
              setCursors={setMineCursors}
              next={catalog.data.nextMineCursor}
              busy={catalog.isFetching}
            />
          </TabsContent>
          <TabsContent value="review" className="mt-3">
            {renderRows(catalog.data.review, t("emptyReview"))}
          </TabsContent>
        </Tabs>
      )}
      <DialogDescription className="sr-only">
        {t("dialogDescription")}
      </DialogDescription>
    </DialogContent>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      {dialogContent}
    </Dialog>
  );
}

function CatalogPagination({
  Button,
  t,
  cursors,
  setCursors,
  next,
  busy,
}: {
  Button: typeof ToolkitButton;
  t: Translate;
  cursors: string[];
  setCursors: (cursors: string[]) => void;
  next: string | null;
  busy: boolean;
}) {
  if (!cursors.length && !next) return null;
  return (
    <div className="flex justify-end gap-2 pt-3">
      {cursors.length > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => setCursors(cursors.slice(0, -1))}
        >
          {t("back")}
        </Button>
      ) : null}
      {next ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => setCursors([...cursors, next])}
        >
          {t("nextPage")}
        </Button>
      ) : null}
    </div>
  );
}

function ModStatus({
  status,
  t,
}: {
  status: ModStoreSummary<unknown>["status"];
  t: Translate;
}) {
  return (
    <Badge
      role="status"
      variant={
        status === "rejected" || status === "revoked"
          ? "destructive"
          : "secondary"
      }
    >
      {t(`status.${status}`)}
    </Badge>
  );
}

function OrderButtons<Manifest extends StoreManifest>({
  Button,
  t,
  layout,
  item,
  disabled,
  move,
}: {
  Button: typeof ToolkitButton;
  t: Translate;
  layout: ModStoreLayout<Manifest> | undefined;
  item: ModStoreSummary<Manifest>;
  disabled: boolean;
  move: (operation: "move-up" | "move-down") => void;
}) {
  const peers =
    layout?.installs.filter(
      (entry) =>
        entry.installed &&
        entry.status !== "revoked" &&
        entry.manifest.mount.slot === item.manifest.mount.slot,
    ) ?? [];
  const index = peers.findIndex((entry) => entry.id === item.id);
  if (peers.length < 2) return null;
  const button = (
    direction: "move-up" | "move-down",
    icon: ReactNode,
    label: string,
    blocked: boolean,
  ) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => move(direction)}
      aria-label={label}
      title={label}
      disabled={disabled || blocked}
    >
      {icon}
    </Button>
  );
  return (
    <>
      {button(
        "move-up",
        <IconArrowUp aria-hidden="true" />,
        t("moveUp"),
        index < 1,
      )}
      {button(
        "move-down",
        <IconArrowDown aria-hidden="true" />,
        t("moveDown"),
        index >= peers.length - 1,
      )}
    </>
  );
}

function ReviewVerdict({
  verdict = "pending",
  t,
}: {
  verdict: ModReviewVerdict | undefined;
  t: Translate;
}) {
  return (
    <Badge
      variant={verdict === "reject" ? "destructive" : "secondary"}
      className="whitespace-normal text-start"
    >
      {t(`reviewVerdict.${verdict}`)}
    </Badge>
  );
}
