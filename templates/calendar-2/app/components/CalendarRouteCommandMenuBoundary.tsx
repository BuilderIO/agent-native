import { useCommandMenuShortcut } from "@agent-native/toolkit/hooks/use-command-menu-shortcut";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useMatches } from "react-router";

const RouteCommandMenu = lazy(() => import("./CalendarRouteCommandMenu"));

export function CalendarRouteCommandMenuBoundary({
  studioOwnsMenu,
}: {
  studioOwnsMenu: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [activated, setActivated] = useState(false);
  const matches = useMatches();
  const studioMatches = matches.some(
    (match) => match.id === "routes/studio-shell",
  );
  const standalonePermissions = matches.some(
    (match) => match.id === "routes/google-permissions",
  );
  const ownsMenu = studioOwnsMenu || studioMatches;
  const fallbackAvailable = !ownsMenu && !standalonePermissions;
  useEffect(() => {
    if (!fallbackAvailable) {
      setOpen(false);
      setActivated(false);
    }
  }, [fallbackAvailable]);
  useCommandMenuShortcut(
    useCallback(() => {
      if (fallbackAvailable) {
        setActivated(true);
        setOpen(true);
      }
    }, [fallbackAvailable]),
  );
  // Child dialogs belong to this instance and must survive closing the command menu.
  return !fallbackAvailable || !activated ? null : (
    <Suspense fallback={null}>
      <RouteCommandMenu open={open} onOpenChange={setOpen} />
    </Suspense>
  );
}
