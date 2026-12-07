import type { ComponentProps } from "react";

import type { DesignLibraryView } from "@/lib/design-library-prefs";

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
  ...props
}: { view: DesignLibraryView } & ComponentProps<typeof DesignRecentTable<T>>) {
  return view === "list" ? (
    <DesignRecentTable {...props} />
  ) : (
    <DesignRecentGrid {...props} />
  );
}

export function DesignLibrarySkeleton({ view }: { view: DesignLibraryView }) {
  return view === "list" ? (
    <DesignRecentTableSkeleton />
  ) : (
    <DesignRecentSkeleton />
  );
}
