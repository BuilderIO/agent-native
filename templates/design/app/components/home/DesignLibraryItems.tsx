import type { ComponentProps } from "react";

import type { DesignLibraryView } from "@/lib/design-library-prefs";

import { type DesignFileActions, useDesignFileMenu } from "./DesignFileMenu";
import {
  DesignRecentGrid,
  type DesignRecentGridItem,
} from "./DesignRecentGrid";
import { DesignRecentSkeleton } from "./DesignRecentSkeleton";
import {
  DesignRecentTable,
  DesignRecentTableSkeleton,
  type DesignRecentTableItem,
} from "./DesignRecentTable";

type Items = DesignRecentGridItem & DesignRecentTableItem;

export function DesignLibraryItems<T extends Items>({
  view,
  actions,
  ...props
}: { view: DesignLibraryView; actions: DesignFileActions } & Omit<
  ComponentProps<typeof DesignRecentTable<T>>,
  "renderMenu" | "onItemKeyDown"
>) {
  const menu = useDesignFileMenu(props.onOpen, actions);
  return view === "list" ? (
    <DesignRecentTable {...props} {...menu} />
  ) : (
    <DesignRecentGrid {...props} {...menu} />
  );
}

export function DesignLibrarySkeleton({ view }: { view: DesignLibraryView }) {
  return view === "list" ? (
    <DesignRecentTableSkeleton />
  ) : (
    <DesignRecentSkeleton />
  );
}
