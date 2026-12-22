import { useT } from "@agent-native/core/client/i18n";
import {
  useHeaderTitle,
  useHeaderActions,
} from "@agent-native/toolkit/app-shell";
import { AgentToggleButton } from "@agent-native/toolkit/app/chat";
import { useLocation } from "react-router";

const pageTitles: Record<string, string> = {
  "/": "header.forms",
  "/forms": "header.forms",
  "/settings": "header.settings",
};

function resolveTitle(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname];

  if (pathname.startsWith("/forms/") && pathname.endsWith("/responses")) {
    return "header.responses";
  }
  if (pathname.startsWith("/forms/")) return "header.form";
  if (pathname.startsWith("/extensions")) return "header.extensions";

  return "header.forms";
}

export function Header() {
  const location = useLocation();
  const title = useHeaderTitle();
  const actions = useHeaderActions();
  const t = useT();

  return (
    <header className="forms-page-header h-12 gap-3 bg-background pe-4 lg:px-6">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {title ?? (
          <h1 className="text-lg font-semibold tracking-tight truncate">
            {t(resolveTitle(location.pathname))}
          </h1>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {actions}
        <AgentToggleButton />
      </div>
    </header>
  );
}
