import type { ReactNode } from "react";
import { Link } from "react-router";

export type SettingsNavigationEntry = {
  id: string;
  label: string;
  badge?: string;
  icon?: ReactNode;
  accessory?: ReactNode;
  disabled?: boolean;
};

export type SettingsNavigationSection = {
  id: string;
  label: string;
  icon?: ReactNode;
  entries: SettingsNavigationEntry[];
};

export function SettingsNavigation({
  title,
}: {
  title: string;
  sections: SettingsNavigationSection[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      aria-label={title}
      className="flex min-h-0 flex-1 items-start p-6"
      data-settings-navigation
    >
      <Link
        className="rounded-md px-3 py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-settings-shell-link
        to="/settings"
      >
        {title}
      </Link>
    </nav>
  );
}
