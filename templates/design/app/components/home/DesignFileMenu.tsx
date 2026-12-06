import { useT } from "@agent-native/core/client/i18n";
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";

import type { DesignRecentGridItem } from "./DesignRecentGrid";

export function DesignFileMenu({
  targets,
  archived = false,
  onOpen,
  onRename,
  renamingIds = [],
  onDuplicate,
  onArchive,
  onRestore,
  onDelete,
}: {
  targets: readonly DesignRecentGridItem[];
  archived?: boolean;
  onOpen: (id: string) => void;
  onRename?: (design: DesignRecentGridItem) => void;
  renamingIds?: readonly string[];
  onDuplicate?: (id: string) => void;
  onArchive?: (ids: string[]) => void;
  onRestore?: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
}) {
  const t = useT();
  const ids = targets.map((design) => design.id);
  const single = targets.length === 1 ? targets[0] : undefined;
  const copyLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(
        new URL(`/design/${id}`, window.location.origin).toString(),
      );
      toast.add({ type: "success", title: t("home.linkCopied") });
    } catch {
      toast.add({ type: "error", title: t("home.copyLinkFailed") });
    }
  };
  return (
    <>
      {single ? (
        <>
          <ContextMenuItem onClick={() => onOpen(single.id)}>
            {t("home.open")}
          </ContextMenuItem>
          {onRename ? (
            <ContextMenuItem
              disabled={renamingIds.includes(single.id)}
              onClick={() => setTimeout(() => onRename(single))}
            >
              {t("home.rename")}
            </ContextMenuItem>
          ) : null}
          {onDuplicate ? (
            <ContextMenuItem onClick={() => onDuplicate(single.id)}>
              {t("home.duplicate")}
            </ContextMenuItem>
          ) : null}
          <ContextMenuItem onClick={() => void copyLink(single.id)}>
            {t("home.copyLink")}
          </ContextMenuItem>
          <ContextMenuSeparator />
        </>
      ) : null}
      {archived ? (
        onRestore ? (
          <ContextMenuItem onClick={() => onRestore(ids)}>
            {t("home.restoreDesign")}
          </ContextMenuItem>
        ) : null
      ) : onArchive ? (
        <ContextMenuItem onClick={() => onArchive(ids)}>
          {t("home.archiveDesign")}
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        color="danger"
        onClick={() => setTimeout(() => onDelete(ids))}
      >
        {t("home.delete")}
      </ContextMenuItem>
    </>
  );
}
