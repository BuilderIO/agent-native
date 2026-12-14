import { useLocale, useT } from "@agent-native/core/client/i18n";
import { emailToColor, emailToName } from "@agent-native/toolkit/collab-ui";
import {
  Avatar,
  AvatarFallback,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import {
  ContextMenu,
  ContextMenuPopup,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import {
  FileTable,
  FileTableRow,
} from "@agent-native/toolkit/ui/base-ui/file-table";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  TableBody,
  TableCell,
  TableColumnHeaderCell,
  TableFile,
  TableHeader,
  TableMedia,
  TableRow,
} from "@agent-native/toolkit/ui/base-ui/table";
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
import type { DesignRecentGridItem } from "./DesignRecentGrid";

export interface DesignRecentTableItem extends DesignRecentGridItem {
  ownerEmail?: string | null;
  ownerName?: string | null;
}

const SKELETON_ROWS = 6;

function HeaderRow() {
  const t = useT();
  return (
    <TableHeader>
      <TableRow>
        <TableColumnHeaderCell>{t("home.columnName")}</TableColumnHeaderCell>
        <TableColumnHeaderCell>{t("home.columnEdited")}</TableColumnHeaderCell>
        <TableColumnHeaderCell>{t("home.columnCreated")}</TableColumnHeaderCell>
        <TableColumnHeaderCell>
          {t("home.columnCreatedBy")}
        </TableColumnHeaderCell>
        <TableColumnHeaderCell>{t("home.columnActive")}</TableColumnHeaderCell>
      </TableRow>
    </TableHeader>
  );
}

export function DesignRecentTable<T extends DesignRecentTableItem>({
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
    <FileTable
      aria-label={t("home.recent")}
      selectedIds={selectedIds}
      onSelectedIdsChange={onSelectedIdsChange}
      onOpen={onOpen}
    >
      <HeaderRow />
      <TableBody>
        {items.map((item) => {
          const edited = item.updatedAt || item.createdAt;
          const people = presence?.[item.id] ?? [];
          const owner =
            item.ownerName ||
            (item.ownerEmail ? emailToName(item.ownerEmail) : "");
          return (
            <ContextMenu key={item.id}>
              <ContextMenuTrigger
                render={
                  <FileTableRow
                    fileId={item.id}
                    onPointerEnter={() => onIntent?.(item.id)}
                    onPointerDown={() => onIntent?.(item.id)}
                    onFocus={() => onIntent?.(item.id)}
                    onKeyDown={(event) =>
                      onItemKeyDown(targetsFor(item), event)
                    }
                  />
                }
              >
                <TableCell>
                  <TableFile>
                    <TableMedia>
                      <DesignThumbnail
                        html={item.previewHtml ?? null}
                        designId={item.id}
                        className="h-full w-full"
                        fit="cover"
                      />
                    </TableMedia>
                    <span className="min-w-0 truncate font-medium">
                      {item.title}
                    </span>
                  </TableFile>
                </TableCell>
                <TableCell title={formatAbsoluteDateTime(edited, locale)}>
                  {formatRelativeTime(edited, locale)}
                </TableCell>
                <TableCell
                  title={formatAbsoluteDateTime(item.createdAt, locale)}
                >
                  {formatRelativeTime(item.createdAt, locale)}
                </TableCell>
                <TableCell>
                  {owner ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar>
                        <AvatarFallback
                          /* guard:allow-raw-color — initials sit on a generated user color, not a themed surface */
                          className="text-white"
                          style={{
                            backgroundColor: emailToColor(
                              item.ownerEmail ?? owner,
                            ),
                          }}
                        >
                          {owner.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 truncate">{owner}</span>
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>
                  <DesignPresenceAvatars people={people} focusable={false} />
                </TableCell>
              </ContextMenuTrigger>
              <ContextMenuPopup size="sm">
                {renderMenu(targetsFor(item))}
              </ContextMenuPopup>
            </ContextMenu>
          );
        })}
      </TableBody>
    </FileTable>
  );
}

export function DesignRecentTableSkeleton() {
  return (
    <FileTable
      aria-busy="true"
      selectedIds={new Set()}
      onSelectedIdsChange={() => {}}
      onOpen={() => {}}
    >
      <HeaderRow />
      <TableBody>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <TableRow key={index} align="center" aria-hidden>
            <TableCell>
              <TableFile>
                <TableMedia>
                  <Skeleton />
                </TableMedia>
                <Skeleton className="w-32" />
              </TableFile>
            </TableCell>
            <TableCell>
              <Skeleton className="w-16" />
            </TableCell>
            <TableCell>
              <Skeleton className="w-16" />
            </TableCell>
            <TableCell>
              <Skeleton className="w-24" />
            </TableCell>
            <TableCell />
          </TableRow>
        ))}
      </TableBody>
    </FileTable>
  );
}
