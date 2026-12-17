import { useT } from "@agent-native/core/client/i18n";
import {
  SettingsShellProvider,
  resolveSettingsRoute,
  settingsPageHref,
  settingsPagePath,
  type SettingsShellContextValue,
} from "@agent-native/toolkit/app/settings/shell";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@/components/ui/base-ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/base-ui/dialog";
import { IconMenu2 } from "@tabler/icons-react";
import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router";

import { useCalendarHouseSurface } from "@/components/house/kit";
import { useHouseScope } from "@/components/house/surface";
import { CALENDAR_MODAL_LAYER } from "@/components/ui/modal-layer";

import type { CalendarSettingsShellNavigationSection } from "./CalendarSettingsPages";
import type { CalendarSettingsAppPageDefinition } from "./settings-navigation";
import { settingsShellKey } from "./settings-shell-key";

type Props = {
  pages: readonly CalendarSettingsAppPageDefinition[];
  sections: readonly CalendarSettingsShellNavigationSection[];
  agentToggle?: ReactNode;
  agentPanel?: ReactNode;
  children: (id: string, sub: string | null) => ReactNode;
  fallback: ReactNode;
};

// The Calendar-only compact shell shares the toolkit's URL resolver and
// navigation context. Registered and searchable toolkit pages keep their shell.
export function HouseSettingsShell({
  pages,
  sections,
  agentToggle,
  agentPanel,
  children,
  fallback,
}: Props) {
  const t = useT();
  const scope = useHouseScope("dialogs");
  const surface = useCalendarHouseSurface("dialog", "dialog.surface");
  const location = useLocation();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const { page, sub, anchor, legacy } = resolveSettingsRoute(
    location,
    pages.map((p) => ({ ...p, group: "app" })),
  );
  const active = pages.find((p) => p.id === page);
  const navigate = useCallback<SettingsShellContextValue["navigate"]>(
    (id, child, options) => {
      setOpen(false);
      void go(
        settingsPagePath(id, child) +
          (options?.anchor ? "#" + options.anchor : ""),
        { replace: true },
      );
    },
    [go],
  );
  const value = useMemo<SettingsShellContextValue>(
    () => ({ route: { page, sub }, navigate, setHeader: () => {} }),
    [navigate, page, sub],
  );
  useEffect(() => {
    setOpen(false);
    if (!active?.id || !anchor || legacy) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(anchor)?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [page, sub, anchor, legacy, active?.id]);
  useEffect(() => {
    if (!open) return;
    const desktop = matchMedia("(min-width: 768px)");
    const close = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [open]);
  if (!active || legacy) return fallback;
  const label = (p: CalendarSettingsAppPageDefinition) =>
    p.label ?? (p.labelKey ? t(p.labelKey) : p.id);
  const title = t("calendarStudio.settingsMenu");
  const nav = (
    <nav className="calendar-preferences-links" aria-label={title}>
      {sections.map((section) => (
        <div key={section.id}>
          <h2 className="calendar-preferences-group">{section.label}</h2>
          {section.items.map((item) => {
            if (item.type === "action")
              return (
                <Button
                  key={item.id}
                  data-settings-nav-item={item.id}
                  variant="ghost"
                  color="gray"
                  size="lg"
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                >
                  {item.label}
                </Button>
              );
            const target = pages.find((p) => p.id === item.pageId);
            if (!target) return null;
            const current = item.pageId === page && (item.sub ?? null) === sub;
            return (
              <ButtonLink
                key={item.id}
                data-settings-nav-item={item.id}
                variant="ghost"
                color="gray"
                size="lg"
                href={settingsPageHref(item.pageId, item.sub)}
                aria-current={current ? "page" : undefined}
                onClick={(event) => {
                  if (
                    event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.altKey ||
                    event.shiftKey
                  )
                    return;
                  event.preventDefault();
                  navigate(item.pageId, item.sub);
                }}
              >
                <span>{item.label ?? label(target)}</span>
              </ButtonLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
  return (
    <SettingsShellProvider value={value}>
      <div className="calendar-settings-shell calendar-preferences">
        <div className="calendar-preferences-sidebar">
          <div className="calendar-preferences-heading">{title}</div>
          {nav}
        </div>
        <div className="calendar-preferences-column">
          <header className="calendar-preferences-heading">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger
                render={
                  <IconButton
                    color="gray"
                    variant="ghost"
                    size="lg"
                    className="calendar-preferences-trigger"
                    aria-label={t(settingsShellKey("settingsShell.openNav"))}
                  />
                }
              >
                <IconMenu2 aria-hidden size={18} stroke={1.25} />
              </DialogTrigger>
              <DialogPopup
                {...surface}
                {...scope}
                className="calendar-preferences-mobile"
                data-app-theme="design"
                style={{ zIndex: CALENDAR_MODAL_LAYER + 1 }}
                backdropStyle={{ zIndex: CALENDAR_MODAL_LAYER + 1 }}
                closeLabel={t("calendarStudio.close")}
              >
                <DialogTitle>{title}</DialogTitle>
                {nav}
              </DialogPopup>
            </Dialog>
            <h1>{label(active)}</h1>
            {agentToggle}
          </header>
          <div className="calendar-preferences-body" key={page + (sub ?? "")}>
            {children(active.id, sub)}
          </div>
        </div>
        {agentPanel}
      </div>
    </SettingsShellProvider>
  );
}
