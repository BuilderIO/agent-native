import { useT } from "@agent-native/core/client/i18n";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { KeyboardEvent } from "react";

import {
  ContextCommands,
  type ContextCommand,
  runMenuShortcut,
} from "@/components/design/context-commands";

import type { DesignRecentGridItem } from "./DesignRecentGrid";

export interface DesignFileActions {
  archived?: boolean;
  onRename?: (design: DesignRecentGridItem) => void;
  renamingIds?: readonly string[];
  onDuplicate?: (id: string) => void;
  onArchive?: (ids: string[]) => void;
  onRestore?: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
}

export function useDesignFileMenu(
  onOpen: (id: string) => void,
  {
    archived,
    onRename,
    renamingIds = [],
    onDuplicate,
    onArchive,
    onRestore,
    onDelete,
  }: DesignFileActions,
) {
  const t = useT();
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
  function commands(
    targets: readonly DesignRecentGridItem[],
  ): ContextCommand[][] {
    const ids = targets.map((design) => design.id);
    const single = targets.length === 1 ? targets[0] : undefined;
    const file: ContextCommand[] = [];
    if (single) {
      file.push({
        label: t("home.open"),
        binding: "enter",
        run: () => onOpen(single.id),
      });
      if (onRename)
        file.push({
          label: t("home.rename"),
          binding: "$mod+r",
          disabled: renamingIds.includes(single.id),
          run: () => setTimeout(() => onRename(single)),
        });
      if (onDuplicate)
        file.push({
          label: t("home.duplicate"),
          binding: "$mod+d",
          run: () => onDuplicate(single.id),
        });
      file.push({
        label: t("home.copyLink"),
        binding: "$mod+c",
        run: () => void copyLink(single.id),
      });
    }
    const archive: ContextCommand[] = [];
    if (archived && onRestore)
      archive.push({
        label: t("home.restoreDesign"),
        run: () => onRestore(ids),
      });
    if (!archived && onArchive)
      archive.push({
        label: t("home.archiveDesign"),
        run: () => onArchive(ids),
      });
    return [
      file,
      archive,
      [
        {
          label: t("home.delete") + "…",
          binding: "delete",
          destructive: true,
          run: () => setTimeout(() => onDelete(ids)),
        },
      ],
    ];
  }
  return {
    renderMenu: (targets: DesignRecentGridItem[]) => (
      <ContextCommands groups={commands(targets)} />
    ),
    onItemKeyDown: (targets: DesignRecentGridItem[], event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.currentTarget === event.target)
        runMenuShortcut(event, commands(targets));
    },
  };
}
