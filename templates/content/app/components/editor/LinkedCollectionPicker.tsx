import { useT } from "@agent-native/core/client/i18n";
import type { ContentDatabaseSummary } from "@shared/api";
import { IconLayoutGrid } from "@tabler/icons-react";
import { useState } from "react";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useContentDatabases } from "@/hooks/use-content-database";

export function matchingLinkedCollections(
  collections: ContentDatabaseSummary[],
  search: string,
) {
  const needle = search.trim().toLocaleLowerCase();
  if (!needle) return collections;
  return collections.filter((collection) =>
    collection.title.toLocaleLowerCase().includes(needle),
  );
}

export function LinkedCollectionPicker({
  position,
  onPick,
  onCancel,
}: {
  position: {
    top?: number | undefined;
    bottom?: number | undefined;
    left: number;
  };
  onPick: (collection: ContentDatabaseSummary) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [search, setSearch] = useState("");
  const query = useContentDatabases({ enabled: true });
  const collections = matchingLinkedCollections(
    query.data?.databases ?? [],
    search,
  );

  return (
    <Popover
      open
      onOpenChange={(open: boolean) => {
        if (!open) onCancel();
      }}
    >
      <PopoverTrigger asChild>
        <span
          className="pointer-events-none absolute size-0"
          style={{
            top: position.top,
            bottom: position.bottom,
            left: Math.min(position.left, 16),
          }}
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side={position.top === undefined ? "top" : "bottom"}
        className="w-[calc(100vw-2rem)] max-w-sm p-0"
      >
        <Command shouldFilter={false}>
          <CommandInput
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder={t("editor.slash.linkedViewSearch")}
            aria-label={t("editor.slash.linkedViewSearch")}
          />
          <CommandList className="max-h-72">
            {query.isLoading ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                {t("editor.slash.linkedViewLoading")}
              </p>
            ) : query.isError ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                {t("editor.slash.linkedViewLoadFailed")}
              </p>
            ) : (
              <CommandEmpty>{t("editor.slash.linkedViewEmpty")}</CommandEmpty>
            )}
            {collections.map((collection) => (
              <CommandItem
                key={collection.databaseId}
                value={collection.databaseId}
                onSelect={() => onPick(collection)}
                className="gap-2"
              >
                <IconLayoutGrid
                  size={14}
                  className="shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1 truncate">
                  {collection.title || t("editor.untitledDatabase")}
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
