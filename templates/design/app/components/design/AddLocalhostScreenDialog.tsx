import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  Autocomplete,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@agent-native/toolkit/ui/base-ui/autocomplete";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  IconDeviceDesktop,
  IconDeviceMobile,
  IconPlus,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

type ViewportChoice = "desktop" | "mobile";

const VIEWPORT_SIZES: Record<
  ViewportChoice,
  { width: number; height: number }
> = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
};

interface LocalhostRouteOption {
  path: string;
  title?: string;
}

interface RouteChoice extends LocalhostRouteOption {
  custom: boolean;
}

function normalizeCustomPath(value: string): string {
  if (!value || /^https?:\/\//i.test(value)) return value;
  return value.startsWith("/") ? value : `/${value}`;
}

export interface AddLocalhostScreenDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designId: string;
  pageId?: string;
  connectionId?: string;
  fallbackPaths?: string[];
  position?: { x: number; y: number };
}

export function AddLocalhostScreenDialog({
  open,
  onOpenChange,
  designId,
  pageId,
  connectionId,
  fallbackPaths,
  position,
}: AddLocalhostScreenDialogProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [viewport, setViewport] = useState<ViewportChoice>("desktop");
  const [selectedConnectionId, setSelectedConnectionId] = useState(
    connectionId ?? "",
  );

  const {
    data: connectionResult,
    error: connectionError,
    isFetching: connectionsFetching,
  } = useActionQuery<{
    connections?: Array<{
      id: string;
      name?: string | null;
      devServerUrl?: string | null;
      routes?: Array<{ path: string; title?: string }>;
    }>;
  }>(
    "list-localhost-connections",
    { designId, ...(connectionId ? { id: connectionId } : {}) },
    { enabled: open },
  );

  useEffect(() => {
    if (!open) return;
    if (connectionId) {
      setSelectedConnectionId(connectionId);
      return;
    }
    const connections = connectionResult?.connections ?? [];
    if (connections.length === 1) {
      setSelectedConnectionId(connections[0]?.id ?? "");
    }
  }, [connectionId, connectionResult?.connections, open]);

  const effectiveConnectionId = connectionId || selectedConnectionId;
  const availableConnections = connectionResult?.connections ?? [];
  const selectedConnection = availableConnections.find(
    (connection) => connection.id === effectiveConnectionId,
  );
  const canAddRoutes =
    !connectionsFetching && !connectionError && Boolean(selectedConnection);

  const routes = useMemo<LocalhostRouteOption[]>(() => {
    if (!canAddRoutes || !selectedConnection) return [];
    const manifestRoutes = selectedConnection?.routes;
    if (manifestRoutes && manifestRoutes.length > 0) {
      return manifestRoutes.map((route) => ({
        path: route.path,
        title: route.title,
      }));
    }
    return selectedConnection
      ? (fallbackPaths ?? []).map((path) => ({ path }))
      : [];
  }, [canAddRoutes, fallbackPaths, selectedConnection]);

  const filteredRoutes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return routes;
    return routes.filter(
      (route) =>
        route.path.toLowerCase().includes(query) ||
        route.title?.toLowerCase().includes(query),
    );
  }, [routes, search]);

  const customPath = normalizeCustomPath(search.trim());
  const showCustomPathOption =
    canAddRoutes &&
    customPath.length > 0 &&
    !routes.some((route) => route.path === customPath);
  const showNoLocalConnectionHint =
    !connectionsFetching &&
    !connectionError &&
    availableConnections.length === 0 &&
    search.trim().length === 0;
  const showNoDiscoveredRoutes =
    !connectionsFetching &&
    !connectionError &&
    Boolean(selectedConnection) &&
    routes.length === 0 &&
    search.trim().length === 0;
  const showNoRoutes =
    search.trim().length > 0 &&
    !connectionsFetching &&
    !connectionError &&
    filteredRoutes.length === 0 &&
    !showCustomPathOption &&
    (availableConnections.length === 0 || Boolean(selectedConnection));

  const choices: RouteChoice[] = [
    ...filteredRoutes.map((route) => ({ ...route, custom: false })),
    ...(showCustomPathOption ? [{ path: customPath, custom: true }] : []),
  ];
  const connectionItems = availableConnections.map((connection) => ({
    value: connection.id,
    label: connection.name || connection.devServerUrl || connection.id,
  }));
  let emptyMessage: string | null = null;
  if (connectionError) emptyMessage = t("common.genericError");
  else if (showNoLocalConnectionHint) {
    emptyMessage = t("designEditor.import.localDescription");
  } else if (showNoDiscoveredRoutes) {
    emptyMessage = t("designEditor.addLocalhostScreen.noDiscoveredRoutes");
  } else if (showNoRoutes) {
    emptyMessage = t("designEditor.addLocalhostScreen.noRoutes");
  }

  const addScreensMutation = useActionMutation("add-localhost-screens");

  const handleAdd = (path: string) => {
    if (
      !canAddRoutes ||
      addScreensMutation.isPending ||
      !effectiveConnectionId
    ) {
      return;
    }
    const { width, height } = VIEWPORT_SIZES[viewport];
    addScreensMutation.mutate(
      {
        designId,
        ...(pageId ? { pageId } : {}),
        connectionId: effectiveConnectionId,
        routes: [
          { path, width, height, x: position?.x ?? 0, y: position?.y ?? 0 },
        ],
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-design"],
          });
          toast.add({
            type: "success",
            title: t("designEditor.addLocalhostScreen.added"),
          });
          setSearch("");
          onOpenChange(false);
        },
        onError: (error) => {
          toast.add({
            type: "error",
            title:
              error instanceof Error
                ? error.message
                : t("designEditor.addLocalhostScreen.addFailed"),
          });
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSearch("");
        onOpenChange(next);
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("designEditor.addLocalhostScreen.title")}
          </DialogTitle>
          <DialogDescription>
            {t("designEditor.addLocalhostScreen.description")}
          </DialogDescription>
        </DialogHeader>
        <SegmentedControl
          size="sm"
          aria-label={t("designEditor.addLocalhostScreen.title")}
          value={viewport}
          onValueChange={(next) =>
            setViewport(next === "mobile" ? "mobile" : "desktop")
          }
        >
          <SegmentedControlItem value="desktop">
            <IconDeviceDesktop />
            {t("designEditor.addLocalhostScreen.viewportDesktop")}
          </SegmentedControlItem>
          <SegmentedControlItem value="mobile">
            <IconDeviceMobile />
            {t("designEditor.addLocalhostScreen.viewportMobile")}
          </SegmentedControlItem>
        </SegmentedControl>
        {availableConnections.length > 1 && !connectionId ? (
          <Select
            size="sm"
            value={selectedConnectionId || null}
            items={connectionItems}
            aria-label={t("editPanel.screenSource.chooseLocalApp")}
            onValueChange={(value) => setSelectedConnectionId(value ?? "")}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={t("editPanel.screenSource.chooseLocalApp")}
              />
            </SelectTrigger>
            <SelectPopup>
              {connectionItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        ) : null}
        <Autocomplete
          aria-label={t("designEditor.addLocalhostScreen.searchPlaceholder")}
          items={choices}
          filter={null}
          inline
          open
          value={search}
          itemToStringValue={(choice: RouteChoice) => choice.path}
          onValueChange={(value, details) => {
            if (details.reason !== "item-press") setSearch(value);
          }}
        >
          <AutocompleteInput
            placeholder={t("designEditor.addLocalhostScreen.searchPlaceholder")}
          />
          {connectionsFetching ? (
            <div aria-hidden="true" className="flex flex-col gap-3 py-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex flex-col gap-2 px-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
          ) : null}
          <AutocompleteEmpty role={connectionError ? "alert" : undefined}>
            {emptyMessage}
          </AutocompleteEmpty>
          <AutocompleteList>
            {(choice: RouteChoice) => (
              <AutocompleteItem
                key={choice.custom ? `custom:${choice.path}` : choice.path}
                value={choice}
                className={cn(
                  choice.custom && filteredRoutes.length > 0 && "mt-1",
                )}
                onClick={() => handleAdd(choice.path)}
              >
                {choice.custom ? (
                  <>
                    <IconPlus />
                    {t("designEditor.addLocalhostScreen.useCustomPath", {
                      path: choice.path,
                    })}
                  </>
                ) : (
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{choice.path}</span>
                    {choice.title ? (
                      <span className="truncate">{choice.title}</span>
                    ) : null}
                  </span>
                )}
              </AutocompleteItem>
            )}
          </AutocompleteList>
        </Autocomplete>
      </DialogPopup>
    </Dialog>
  );
}
