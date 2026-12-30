import { useEffect, useState, type ReactNode } from "react";

import { useIsMobile } from "../../hooks/use-mobile";
import { Sheet, SheetContent, SheetTitle } from "../../ui/sheet";
import { useIsHouseSkin } from "./index";

export function useHouseMobileNav(): boolean {
  const house = useIsHouseSkin();
  const mobile = useIsMobile();
  return house && mobile;
}

export function HouseMobileDrawer({
  open,
  onOpenChange,
  label,
  navigationKey,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  navigationKey: string;
  children: ReactNode;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => onOpenChange(false), [navigationKey, onOpenChange]);

  return (
    <div data-house-mobile-nav="" ref={setHost}>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="left"
          container={host}
          showClose={false}
          aria-describedby={undefined}
          data-house-mobile-drawer=""
          onClickCapture={(event) => {
            if ((event.target as Element).closest("a[href]")) {
              onOpenChange(false);
            }
          }}
        >
          <SheetTitle className="sr-only">{label}</SheetTitle>
          {children}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function HouseMobileBar({
  label,
  icon,
  title,
  navigationKey,
  children,
}: {
  label: string;
  icon: ReactNode;
  title?: string;
  navigationKey: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div data-house-mobile-bar="">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {icon}
      </button>
      {title ? <span data-house-mobile-title="">{title}</span> : null}
      <HouseMobileDrawer
        open={open}
        onOpenChange={setOpen}
        label={label}
        navigationKey={navigationKey}
      >
        {children(() => setOpen(false))}
      </HouseMobileDrawer>
    </div>
  );
}
