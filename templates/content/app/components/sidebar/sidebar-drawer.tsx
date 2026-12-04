import { createContext, useContext, type ReactNode } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";

export const SidebarDrawerContext = createContext(false);

export function useSidebarDrawer() {
  return useContext(SidebarDrawerContext);
}

export function SidebarListFrame({ children }: { children: ReactNode }) {
  const drawer = useSidebarDrawer();
  if (drawer) return children;
  return (
    <ScrollArea className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]]:!overflow-x-hidden">
      <div className="w-full min-w-0 py-2">{children}</div>
    </ScrollArea>
  );
}

export function SidebarDrawerList({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-0 flex-1">
      <ScrollArea className="h-full [&_[data-radix-scroll-area-viewport]]:!overflow-x-hidden">
        <div className="w-full min-w-0 pb-7 pt-1">{children}</div>
      </ScrollArea>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-sidebar from-20% to-transparent"
      />
    </div>
  );
}
