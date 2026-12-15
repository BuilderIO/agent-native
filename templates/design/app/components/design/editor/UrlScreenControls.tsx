import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  IconButton,
  IconButtonLink,
} from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ExternalLinkIcon, ReloadIcon } from "@radix-ui/react-icons";

import { cn } from "@/lib/utils";
import type { UrlScreen } from "@/pages/design-editor/derive/url-screen";

import {
  TOP_BAR_ICON_BUTTON_CLASS,
  TopBarIconAction,
  TopBarRouteLabel,
  TopBarStatusDot,
} from "./top-bar-controls";

/**
 * The top bar's centre while a URL screen is active in Design: the screen's
 * name and route, Reload, and Open in browser. It is a reading, not a picker:
 * switching screens from here has no Design-mode path today.
 */
export function UrlScreenControls({
  screen,
  onReload,
  className,
}: {
  screen: UrlScreen;
  onReload: () => void;
  className?: string;
}) {
  const t = useT();
  const openLabel = t("designEditor.topBar.openInBrowser");
  return (
    <div
      data-design-url-screen-controls
      className={cn("flex min-w-0 items-center gap-2", className)}
    >
      <Badge
        variant="outline"
        color="gray"
        data-design-url-screen-route
        title={screen.url}
        className="w-66 min-w-24 max-w-full shrink"
      >
        <TopBarStatusDot />
        <TopBarRouteLabel title={screen.title} route={screen.route} />
      </Badge>
      <div className="hidden shrink-0 items-center sm:flex">
        <TopBarIconAction
          label={t("designEditor.responsiveInteract.reload")}
          onClick={onReload}
        >
          <ReloadIcon />
        </TopBarIconAction>
        <Tooltip>
          {screen.openUrl ? (
            <TooltipTrigger
              render={
                <IconButtonLink
                  data-design-url-screen-open
                  href={screen.openUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="ghost"
                  aria-label={openLabel}
                  className={TOP_BAR_ICON_BUTTON_CLASS}
                />
              }
            >
              <ExternalLinkIcon />
            </TooltipTrigger>
          ) : (
            <TooltipTrigger
              render={<span tabIndex={0} className="inline-flex" />}
            >
              <IconButton
                type="button"
                variant="ghost"
                disabled
                aria-label={openLabel}
                className={TOP_BAR_ICON_BUTTON_CLASS}
                color="gray"
              >
                <ExternalLinkIcon />
              </IconButton>
            </TooltipTrigger>
          )}
          <TooltipPopup side="bottom">{openLabel}</TooltipPopup>
        </Tooltip>
      </div>
    </div>
  );
}
