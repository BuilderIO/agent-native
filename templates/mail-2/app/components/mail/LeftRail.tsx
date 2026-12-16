import {
  housePartProps,
  useHousePart,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import { useT } from "@agent-native/core/client/i18n";
import {
  AppSidebar,
  AppSidebarFooter,
  AppSidebarHeader,
  useAppSidebar,
} from "@agent-native/toolkit/app-shell";
import { AppSidebar as WorkspaceSidebar } from "@agent-native/toolkit/app/shared/AppSidebar";
import {
  IconArrowLeft,
  IconCalendar,
  IconMail,
  IconMessageCircle,
  IconSettings,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";

import { useMailLab } from "../../hooks/use-mail-lab";
import { useMailExperience } from "../experience/MailExperienceProvider";
import { Button } from "../ui/button";
import { calendarAppHref } from "./calendar-app-href";
import { canOpenMailCalendar } from "./mail-workspace-route";
import { MailFooterKeycapRow, MailFooterTooltip } from "./MailFooterTooltip";

import "./thread-header.css";

export function shouldHideMailLeftRail(
  embeddedParam: string | null,
  framed: boolean,
) {
  return embeddedParam === "1" || framed;
}

const railCalendarMark = (
  <svg
    aria-hidden="true"
    className="mail-left-rail-original-glyph"
    width="14"
    height="12"
    viewBox="0 0 14 12"
    fill="none"
  >
    <rect
      x="0.5"
      y="0.5"
      width="13"
      height="11"
      rx="0.5"
      stroke="currentColor"
    />
    <path d="M1 1h12v2.5H1z" fill="currentColor" />
    <path
      d="M4.5 5.5h2v1.75h-1.5m1.5 0V9h-2m3.75-2.75 1-.75V9"
      stroke="currentColor"
      strokeWidth="0.75"
    />
  </svg>
);

export function LeftRail({
  destination,
  askAiOpen,
  nativeCollapsed,
  onNativeCollapsedChange,
  backgroundOnly = false,
  searchSurface = false,
  onToggleAskAi,
  onNavigate,
  onToggleFolderSwitcher,
  folderSwitcherOpen = false,
  onToggleSettings,
  settingsOpen = false,
  showBackArea = false,
  onBack,
}: {
  destination: "mail" | "calendar";
  nativeCollapsed?: boolean;
  onNativeCollapsedChange?: (collapsed: boolean) => void;
  askAiOpen: boolean;
  backgroundOnly?: boolean;
  searchSurface?: boolean;
  onToggleAskAi: () => void;
  onNavigate: (destination: "mail" | "calendar") => void;
  onToggleFolderSwitcher?: () => void;
  folderSwitcherOpen?: boolean;
  onToggleSettings?: () => void;
  settingsOpen?: boolean;
  showBackArea?: boolean;
  onBack?: () => void;
}) {
  const calendarLab = useMailLab("calendar");
  const t = useT();
  const isHouse = useIsHouseSkin();
  const sidebarPart = useHousePart("shell.sidebar");
  const sidebarHeaderPart = useHousePart("shell.sidebar-header");
  const sidebarSectionPart = useHousePart("shell.sidebar-section");
  const native =
    useMailExperience()?.data?.values["mail-2.native-workspace"] === true;
  const [routeSearchParams, setRouteSearchParams] = useSearchParams();
  const framed = typeof window !== "undefined" && window.self !== window.top;
  const localCalendar = canOpenMailCalendar(routeSearchParams, calendarLab);
  const sampleThreadSurface =
    destination === "mail" &&
    routeSearchParams.get("sample") === "1" &&
    Boolean(routeSearchParams.get("thread"));
  const sampleRailSurface = searchSurface || sampleThreadSurface;

  if (shouldHideMailLeftRail(routeSearchParams.get("embedded"), framed)) {
    return null;
  }

  if (backgroundOnly) {
    return (
      <nav aria-hidden="true" className="mail-left-rail-background-only" />
    );
  }

  const navigation = {
    agent: { label: t("mail.askAi.title"), onClick: onToggleAskAi },
    mail: {
      label: t("mail.navigation.mail"),
      onClick: () => {
        if (routeSearchParams.get("search") === "1") {
          const next = new URLSearchParams(routeSearchParams);
          next.delete("search");
          setRouteSearchParams(next, { replace: true });
        }
        if (destination !== "mail" || settingsOpen) onNavigate("mail");
        else if (folderSwitcherOpen) onToggleFolderSwitcher?.();
      },
    },
    calendar: {
      label: t("mail.navigation.calendar"),
      onClick: () => onNavigate("calendar"),
    },
    settings: {
      label: t("mail.context.settings"),
      ...(onToggleSettings ? { onClick: onToggleSettings } : {}),
    },
  };

  if (native) {
    return (
      <WorkspaceSidebar
        aria-label={t("mail.navigation.main")}
        className="mail-native-rail relative z-[30] [&_nav_button]:min-h-9 [&_nav_button]:text-start"
        headerContent={<></>}
        {...(nativeCollapsed !== undefined
          ? { collapsed: nativeCollapsed }
          : {})}
        {...(onNativeCollapsedChange
          ? { onCollapsedChange: onNativeCollapsedChange }
          : {})}
        appId="mail-2"
        showBadge={false}
        footerContent={
          <AppSidebarFooter
            feedback={null}
            footerExtras={
              <>
                {showBackArea && onBack ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("mail.thread.backToInbox")}
                    onClick={onBack}
                  >
                    <IconArrowLeft className="size-4" />
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={navigation.agent.label}
                  onClick={navigation.agent.onClick}
                >
                  <IconMessageCircle className="size-4" />
                </Button>
                {localCalendar ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={navigation.calendar.label}
                    data-rail-app="calendar"
                    onClick={navigation.calendar.onClick}
                  >
                    <IconCalendar className="size-4" />
                  </Button>
                ) : (
                  <Button asChild variant="ghost" size="icon">
                    <a
                      href={calendarAppHref()}
                      aria-label={`${t("mail.navigation.calendar")} (2)`}
                      data-rail-app="calendar"
                      title={`${t("mail.navigation.calendar")} (2)`}
                    >
                      <IconCalendar aria-hidden="true" className="size-4" />
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={navigation.settings.label}
                  onClick={navigation.settings.onClick}
                >
                  <IconSettings className="size-4" />
                </Button>
              </>
            }
            expandLabel={t("experience.expandSidebar")}
            collapseLabel={t("experience.collapseSidebar")}
          />
        }
      >
        <NativeFolderSlot
          collapsedShortcut={
            <Button
              variant="ghost"
              size="icon"
              aria-label={navigation.mail.label}
              data-rail-app="mail"
              onClick={navigation.mail.onClick}
            >
              <IconMail className="size-4" />
            </Button>
          }
        />
      </WorkspaceSidebar>
    );
  }

  return (
    <AppSidebar
      collapsed
      collapsible={false}
      aria-label={t("mail.navigation.main")}
      className={`mail-left-rail relative z-[30] flex max-md:!hidden !w-10 md:!w-10 shrink-0 border-e-0 border-r border-border/70 ${
        sampleThreadSurface
          ? "!bg-[var(--conversation-surface)]"
          : "!bg-background"
      } p-0 transition-none [&_nav]:!gap-0 [&_nav]:!px-0 [&_nav]:!py-0 ${
        sampleRailSurface ? "mail-left-rail-sample-surface" : ""
      } ${sampleThreadSurface ? "mail-left-rail-thread-surface" : ""} ${
        destination === "calendar" ? "mail-left-rail-calendar-surface" : ""
      }`}
      headerContent={
        <AppSidebarHeader
          brandLink={<span className="hidden" />}
          className="h-0 border-0 p-0"
        />
      }
      footerContent={<></>}
    >
      <div
        {...sidebarPart}
        className="mail-left-rail-inner flex min-h-full w-full flex-col items-center pt-7"
      >
        <MailFooterTooltip
          side="right"
          content={
            <span className="flex flex-col gap-1">
              <MailFooterKeycapRow label={t("mail.askAi.title")} keys={["?"]} />
              <MailFooterKeycapRow
                label={t("mail.askAi.newConversation")}
                keys={["\u2318", "shift", "J"]}
              />
            </span>
          }
        >
          <Button
            variant="ghost"
            type="button"
            aria-label={
              askAiOpen ? t("mail.askAi.close") : t("mail.askAi.title")
            }
            aria-pressed={askAiOpen}
            title={askAiOpen ? t("mail.askAi.close") : t("mail.askAi.title")}
            onClick={navigation.agent.onClick}
            {...sidebarHeaderPart}
            className={`mail-left-rail-sparkle-button flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
              askAiOpen
                ? "mail-left-rail-ai-active bg-accent text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            <IconMessageCircle
              aria-hidden="true"
              className="mail-left-rail-sparkle size-4"
              strokeWidth={1.6}
            />
            {!sampleRailSurface && (
              <svg
                aria-hidden="true"
                className="mail-left-rail-original-glyph mail-left-rail-ai-mark"
                width="11"
                height="12"
                viewBox="0 0 11 12"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M.8 5.6C1 4.1 2 3.4 3.8 3.4c2 0 2.9.8 2.9 2.7v3.6c0 .7.3.8.9.5l.1 1c-1.3.6-2.3.3-2.5-.7-.6.7-1.4 1-2.4 1C1.2 11.5.5 10.6.5 9.4c0-2 1.9-2.7 4.5-2.6v-.6c0-1-.2-1.5-1.3-1.5-.9 0-1.2.4-1.4 1.2L.8 5.6ZM5 8c-2-.2-2.8.2-2.8 1.2 0 .7.5 1.1 1.2 1.1.6 0 1.2-.3 1.6-.8V8ZM9 3.6h1.7v7.8H9zM11 1.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0Z"
                />
              </svg>
            )}
          </Button>
        </MailFooterTooltip>
        <div
          {...sidebarSectionPart}
          className={
            sampleRailSurface
              ? "mail-left-rail-sample-nav-group"
              : "mail-left-rail-nav-group"
          }
        >
          <div
            aria-hidden="true"
            className="mail-left-rail-active-highlight"
            data-active-app={destination}
          />
          <MailFooterTooltip
            side="right"
            content={
              <MailFooterKeycapRow
                label={t("mail.navigation.mail")}
                keys={["1"]}
              />
            }
          >
            <Button
              variant="ghost"
              type="button"
              aria-keyshortcuts="1"
              aria-label={`${t("mail.navigation.mail")} (1)`}
              data-rail-app="mail"
              aria-current={destination === "mail" ? "page" : undefined}
              {...housePartProps(isHouse, "shell.sidebar-item", {
                active: destination === "mail",
              })}
              title={`${t("mail.navigation.mail")} (1)`}
              onClick={navigation.mail.onClick}
              className={`mail-left-rail-app-button flex items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                sampleRailSurface ? "h-7 w-7" : "h-6 w-6"
              } ${
                destination === "mail"
                  ? "mail-left-rail-app-button-active text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <IconMail
                aria-hidden="true"
                className={
                  sampleRailSurface
                    ? "mail-left-rail-mail-glyph relative top-[-0.5px] h-5 w-[23px]"
                    : "size-[15px]"
                }
              />
              {!sampleRailSurface && (
                <svg
                  aria-hidden="true"
                  className="mail-left-rail-original-glyph"
                  width="14"
                  height="12"
                  viewBox="0 0 14 12"
                  fill="none"
                  stroke="currentColor"
                >
                  <rect x="0.55" y="0.55" width="12.9" height="9.9" rx="0.65" />
                  <path d="m1 1 6 5 6-5" />
                </svg>
              )}
            </Button>
          </MailFooterTooltip>
          {localCalendar ? (
            <MailFooterTooltip
              side="right"
              content={
                <MailFooterKeycapRow
                  label={t("mail.navigation.calendar")}
                  keys={["2"]}
                />
              }
            >
              <Button
                variant="ghost"
                type="button"
                aria-keyshortcuts="2"
                aria-label={`${t("mail.navigation.calendar")} (2)`}
                data-rail-app="calendar"
                aria-current={destination === "calendar" ? "page" : undefined}
                {...housePartProps(isHouse, "shell.sidebar-item", {
                  active: destination === "calendar",
                })}
                title={`${t("mail.navigation.calendar")} (2)`}
                onClick={navigation.calendar.onClick}
                className={`mail-left-rail-app-button flex items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  sampleRailSurface ? "h-7 w-7" : "h-6 w-6"
                } ${
                  destination === "calendar"
                    ? "mail-left-rail-app-button-active text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <IconCalendar
                  aria-hidden="true"
                  className={
                    sampleRailSurface
                      ? "mail-left-rail-calendar-glyph size-[17px]"
                      : "size-[15px]"
                  }
                />
                {!sampleRailSurface && railCalendarMark}
              </Button>
            </MailFooterTooltip>
          ) : (
            <MailFooterTooltip
              side="right"
              content={
                <MailFooterKeycapRow
                  label={t("mail.navigation.calendar")}
                  keys={["2"]}
                />
              }
            >
              <Button
                asChild
                variant="ghost"
                {...housePartProps(isHouse, "shell.sidebar-item", {
                  active: false,
                })}
                className={`mail-left-rail-app-button flex items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  sampleRailSurface ? "h-7 w-7" : "h-6 w-6"
                }`}
              >
                <a
                  href={calendarAppHref()}
                  aria-label={`${t("mail.navigation.calendar")} (2)`}
                  data-rail-app="calendar"
                  title={`${t("mail.navigation.calendar")} (2)`}
                >
                  <IconCalendar aria-hidden="true" className="size-[15px]" />
                  {!sampleRailSurface && railCalendarMark}
                </a>
              </Button>
            </MailFooterTooltip>
          )}
        </div>
        <Button
          variant="ghost"
          type="button"
          aria-label={t("mail.context.settings")}
          data-mail-settings-trigger
          title={t("mail.context.settings")}
          onClick={navigation.settings.onClick}
          className="mail-mobile-settings hidden h-8 w-9 items-center justify-center"
        >
          <IconSettings aria-hidden="true" className="size-[17px]" />
        </Button>
        {showBackArea ? (
          <button
            type="button"
            aria-label={t("mail.thread.backToInbox")}
            onClick={onBack}
            className="mail-left-rail-back mt-3 flex min-h-8 w-full shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <IconArrowLeft aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <span className="flex-1" />
        )}
      </div>
    </AppSidebar>
  );
}

function NativeFolderSlot({
  collapsedShortcut,
}: {
  collapsedShortcut: ReactNode;
}) {
  const { collapsed } = useAppSidebar();
  return collapsed ? collapsedShortcut : null;
}
