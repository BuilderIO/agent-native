import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  ContextMenu,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import {
  FileCard,
  FileCardFooter,
  FileCardGrid,
  FileCardMedia,
  FileCardSubtitle,
  FileCardText,
  FileCardTitle,
  FileCardTrailing,
} from "@agent-native/toolkit/ui/base-ui/file-card";
import type { KeyboardEvent, ReactNode } from "react";

import { DesignThumbnail } from "@/components/design/DesignThumbnail";
import {
  formatAbsoluteDateTime,
  formatRelativeTime,
} from "@/lib/format-edited";

import {
  DesignPresenceAvatars,
  type DesignActivePerson,
} from "./DesignPresenceAvatars";

export interface DesignRecentGridItem {
  id: string;
  title: string;
  updatedAt?: string;
  createdAt?: string;
  previewHtml?: string | null;
}

export function DesignRecentGrid<T extends DesignRecentGridItem>({
  items,
  selectedIds,
  onSelectedIdsChange,
  onOpen,
  onIntent,
  presence,
  renderMenu,
  onItemKeyDown,
}: {
  items: readonly T[];
  selectedIds: ReadonlySet<string>;
  onSelectedIdsChange: (ids: Set<string>) => void;
  onOpen: (id: string) => void;
  onIntent?: ((id: string) => void) | undefined;
  presence?:
    | Readonly<Record<string, readonly DesignActivePerson[]>>
    | undefined;
  renderMenu: (targets: T[]) => ReactNode;
  onItemKeyDown: (targets: T[], event: KeyboardEvent) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const targetsFor = (item: T): T[] =>
    selectedIds.has(item.id)
      ? items.filter((candidate) => selectedIds.has(candidate.id))
      : [item];
  return (
    <FileCardGrid
      aria-label={t("home.recent")}
      selectedIds={selectedIds}
      onSelectedIdsChange={onSelectedIdsChange}
      onOpen={onOpen}
    >
      {items.map((item) => {
        const edited = item.updatedAt || item.createdAt;
        const people = presence?.[item.id] ?? [];
        return (
          <ContextMenu key={item.id}>
            <ContextMenuTrigger
              render={
                <FileCard
                  fileId={item.id}
                  onPointerEnter={() => onIntent?.(item.id)}
                  onPointerDown={() => onIntent?.(item.id)}
                  onFocus={() => onIntent?.(item.id)}
                  onKeyDown={(event) => onItemKeyDown(targetsFor(item), event)}
                />
              }
            >
              <FileCardMedia>
                <DesignThumbnail
                  html={item.previewHtml ?? null}
                  designId={item.id}
                  className="h-full w-full"
                  fit="cover"
                />
              </FileCardMedia>
              <FileCardFooter>
                <FileCardText>
                  <FileCardTitle>{item.title}</FileCardTitle>
                  <FileCardSubtitle
                    title={formatAbsoluteDateTime(edited, locale)}
                  >
                    {edited
                      ? t("home.edited", {
                          time: formatRelativeTime(edited, locale),
                        })
                      : ""}
                  </FileCardSubtitle>
                </FileCardText>
                {people.length > 0 ? (
                  <FileCardTrailing>
                    <DesignPresenceAvatars people={people} focusable={false} />
                  </FileCardTrailing>
                ) : null}
              </FileCardFooter>
            </ContextMenuTrigger>
            <ContextMenuPopup size="sm">
              {renderMenu(targetsFor(item))}
            </ContextMenuPopup>
          </ContextMenu>
        );
      })}
    </FileCardGrid>
  );
}
