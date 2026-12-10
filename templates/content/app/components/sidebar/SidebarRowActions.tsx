import { appPath } from "@agent-native/core/client/api-path";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { IconDots } from "@tabler/icons-react";
import {
  createContext,
  Fragment,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useSidebarDrawer } from "./sidebar-drawer";

export function sidebarRowTitleFadeClassName(actionCount: 1 | 2) {
  return actionCount === 1
    ? "group-hover:[mask-image:linear-gradient(to_left,transparent_1.5rem,#000_2.5rem)] group-focus-within:[mask-image:linear-gradient(to_left,transparent_1.5rem,#000_2.5rem)]"
    : "group-hover:[mask-image:linear-gradient(to_left,transparent_3rem,#000_4rem)] group-focus-within:[mask-image:linear-gradient(to_left,transparent_3rem,#000_4rem)]";
}

export const sidebarRowActionButtonClassName =
  "flex size-6 items-center justify-center rounded text-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const sidebarDrawerRowActionButtonClassName =
  "h-12 w-11 rounded-md text-muted-foreground";

export const sidebarDrawerRowEndPaddingClassName = "pe-12";

export function SidebarRowActions({ children }: { children: ReactNode }) {
  const drawer = useSidebarDrawer();
  if (drawer) {
    return (
      <div className="pointer-events-none absolute end-0 top-0 z-10 flex h-full items-center [&>*]:pointer-events-auto">
        {children}
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute end-0 top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5 px-0.5 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 has-[[data-state=open]]:pointer-events-auto has-[[data-state=open]]:opacity-100">
      {children}
    </div>
  );
}

export function SidebarRowMenu({
  label,
  onCloseAutoFocus,
  onOpenChange,
  children,
}: {
  label: string;
  onCloseAutoFocus?: (event: Event) => void;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const t = useT();
  const drawer = useSidebarDrawer();
  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            sidebarRowActionButtonClassName,
            drawer && sidebarDrawerRowActionButtonClassName,
          )}
          aria-label={t("sidebar.moreActionsFor", { label })}
        >
          <IconDots size={drawer ? 18 : 14} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-60"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarPinMenuItem({
  pinned,
  onSelect,
}: {
  pinned: boolean;
  onSelect: () => void;
}) {
  const t = useT();
  return (
    <DropdownMenuItem onSelect={onSelect}>
      {pinned ? t("sidebar.unpinFromSidebar") : t("sidebar.pinToSidebar")}
    </DropdownMenuItem>
  );
}

export function sidebarPageLinks(
  documentId: string,
  { localFile = false }: { localFile?: boolean } = {},
) {
  const pagePath = appPath(`/page/${documentId}`);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return {
    href: pagePath,
    shareLink: `${origin}${localFile ? pagePath : appPath(`/p/${documentId}`)}`,
  };
}

export interface SidebarPageActions {
  renamePage: (documentId: string, title: string) => Promise<void>;
  duplicatePage: (documentId: string) => void;
  movePage: (page: {
    documentId: string;
    title: string;
    spaceId: string | null;
  }) => void;
}

const SidebarPageActionsContext = createContext<SidebarPageActions | null>(
  null,
);

export const SidebarPageActionsProvider = SidebarPageActionsContext.Provider;

export function useSidebarPageActions() {
  return useContext(SidebarPageActionsContext);
}

export function SidebarPageMenu({
  documentId,
  title,
  href,
  shareLink,
  pinned,
  onTogglePin,
  onRename,
  onDuplicate,
  onMove,
  onRemoveFromRecent,
  onMoveToTrash,
  onAddChildPage,
  onAddChildDatabase,
}: {
  documentId: string;
  title: string;
  href: string;
  shareLink: string;
  pinned?: boolean;
  onTogglePin?: () => void;
  onRename?: () => void;
  onDuplicate?: () => void;
  onMove?: () => void;
  onRemoveFromRecent?: () => void;
  onMoveToTrash?: () => void;
  onAddChildPage?: (() => void) | undefined;
  onAddChildDatabase?: (() => void) | undefined;
}) {
  const t = useT();
  const pendingRenameRef = useRef(false);
  const addChildLabelId = useId();
  const [open, setOpen] = useState(false);

  async function copyLink() {
    if (await writeClipboardText(shareLink)) {
      toast.success(t("editor.toolbar.copiedPageLink"));
    } else {
      toast.error(t("editor.toolbar.couldNotCopyLink"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
    }
  }

  const groups: ReactNode[][] = [
    onAddChildPage
      ? [
          <DropdownMenuGroup key="add-child" aria-labelledby={addChildLabelId}>
            <DropdownMenuLabel
              id={addChildLabelId}
              className="text-xs font-medium text-muted-foreground"
            >
              {t("sidebar.addChild")}
            </DropdownMenuLabel>
            <DropdownMenuItem onSelect={onAddChildPage}>
              {t("sidebar.page")}
            </DropdownMenuItem>
            {onAddChildDatabase ? (
              <DropdownMenuItem onSelect={onAddChildDatabase}>
                {t("sidebar.database")}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>,
        ]
      : [],
    onTogglePin && pinned !== undefined
      ? [
          <SidebarPinMenuItem
            key="pin"
            pinned={pinned}
            onSelect={onTogglePin}
          />,
        ]
      : [],
    [
      <DropdownMenuItem key="copy" onSelect={() => void copyLink()}>
        {t("sidebar.copyLink")}
      </DropdownMenuItem>,
      <DropdownMenuItem key="open" asChild>
        <a href={href} target="_blank" rel="noopener noreferrer">
          {t("sidebar.openInNewTab")}
        </a>
      </DropdownMenuItem>,
    ],
    [
      onRename ? (
        <DropdownMenuItem
          key="rename"
          onSelect={() => {
            pendingRenameRef.current = true;
          }}
        >
          {t("sidebar.rename")}
        </DropdownMenuItem>
      ) : null,
      onDuplicate ? (
        <DropdownMenuItem key="duplicate" onSelect={onDuplicate}>
          {t("sidebar.duplicate")}
        </DropdownMenuItem>
      ) : null,
      onMove ? (
        <DropdownMenuItem key="move" onSelect={onMove}>
          {t("sidebar.moveTo")}
        </DropdownMenuItem>
      ) : null,
    ].filter(Boolean),
    [
      onRemoveFromRecent ? (
        <DropdownMenuItem key="forget" onSelect={onRemoveFromRecent}>
          {t("sidebar.removeFromRecent")}
        </DropdownMenuItem>
      ) : null,
      onMoveToTrash ? (
        <DropdownMenuItem
          key="trash"
          className="text-destructive focus:text-destructive"
          onSelect={onMoveToTrash}
        >
          {t("sidebar.moveToTrash")}
        </DropdownMenuItem>
      ) : null,
    ].filter(Boolean),
  ].filter((group) => group.length > 0);

  return (
    <SidebarRowMenu
      label={title}
      onOpenChange={setOpen}
      onCloseAutoFocus={(event) => {
        if (!pendingRenameRef.current) return;
        pendingRenameRef.current = false;
        event.preventDefault();
        onRename?.();
      }}
    >
      {groups.map((group, index) => (
        <Fragment key={index}>
          {index > 0 ? <DropdownMenuSeparator /> : null}
          {group}
        </Fragment>
      ))}
      <DropdownMenuSeparator />
      <SidebarPageActivity documentId={documentId} enabled={open} />
    </SidebarRowMenu>
  );
}

function SidebarPageActivity({
  documentId,
  enabled,
}: {
  documentId: string;
  enabled: boolean;
}) {
  const t = useT();
  const { formatDate } = useFormatters();
  const activity = useActionQuery(
    "get-document-activity",
    { id: documentId },
    { enabled },
  );
  if (activity.isError) return null;
  const data = activity.data;
  const editor = data?.updatedByName ?? data?.updatedBy ?? null;
  return (
    <div
      className="grid gap-0.5 px-2 py-1.5 text-xs text-muted-foreground"
      data-sidebar-page-activity
    >
      {data ? (
        <>
          <span className="truncate">
            {editor
              ? t("sidebar.lastEditedBy", { name: editor })
              : t("sidebar.lastEdited")}
          </span>
          <span className="tabular-nums">
            {formatDate(data.updatedAt, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
        </>
      ) : (
        <>
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3.5 w-1/2" />
        </>
      )}
    </div>
  );
}
