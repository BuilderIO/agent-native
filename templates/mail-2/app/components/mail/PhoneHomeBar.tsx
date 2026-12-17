import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useT } from "@agent-native/core/client/i18n";
import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import {
  IconArrowLeft,
  IconCalendar,
  IconChevronLeft,
  IconFilePencil,
  IconMail,
  IconMailFilled,
  IconMenu2,
  IconMessageCircle,
  IconPencil,
  IconSearch,
  IconSettings,
  IconSparkles,
  IconUser,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { MAIL_REFERENCE_PHONE_HOME_BAR } from "../../../shared/mail-feature-flags.js";
import { useMailLab } from "../../hooks/use-mail-lab";
import { isNativeMobileApp } from "../../lib/native-mobile-app";
import { useMailExperience } from "../experience/MailExperienceProvider";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { calendarAppHref } from "./calendar-app-href";
import { MailAccountAvatar } from "./MailAccountAvatar";
import {
  TOUCH_TABLET_PORTRAIT_QUERY,
  useMediaQuery,
  usePhoneViewportQuery,
} from "./use-mail-viewport";
import { useMobileScrollChromeHidden } from "./use-mobile-scroll-chrome";

import "./phone-shell.css";
import "./floating-mail-shell.css";

export const PHONE_ASK_AI_EVENT = "mail-phone-toggle-ask-ai";

export { isNativeMobileApp };

export function useIsNativeMobileApp(): boolean {
  const [nativeMobile, setNativeMobile] = useState(false);
  useEffect(() => {
    setNativeMobile(isNativeMobileApp());
  }, []);
  return nativeMobile;
}

export function usePhoneShell() {
  return usePhoneViewportQuery();
}

export function useReferencePhoneHomeBar() {
  return useFeatureFlagState(MAIL_REFERENCE_PHONE_HOME_BAR.key).enabled;
}

// The bottom chrome slides away while a list scrolls down and returns on
// scroll up. Scroll events do not bubble, so listen in the capture phase.
function useScrollHidden(active: boolean) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!active) {
      setHidden(false);
      return;
    }
    const anchor = new WeakMap<EventTarget, number>();
    let hiddenNow = false;
    const commitHidden = (next: boolean) => {
      if (hiddenNow === next) return;
      hiddenNow = next;
      setHidden(next);
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest(".mail-workspace")) return;
      const top = target.scrollTop;
      const previous = anchor.get(target);
      if (previous === undefined) {
        anchor.set(target, top);
        if (top <= 24) commitHidden(false);
        return;
      }
      if (top <= 24) {
        anchor.set(target, top);
        commitHidden(false);
        return;
      }
      if (!hiddenNow) {
        if (top < previous) {
          anchor.set(target, top);
        } else if (top - previous >= 4) {
          anchor.set(target, top);
          commitHidden(true);
        }
      } else if (top > previous) {
        anchor.set(target, top);
      } else if (previous - top >= 4) {
        anchor.set(target, top);
        commitHidden(false);
      }
    };
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [active]);
  return hidden;
}

interface PhoneHomeBarProps {
  destination: "mail" | "calendar";
  // Tabs show on the Mail and Calendar roots only; every other route owns
  // the whole screen.
  visible: boolean;
  // Split chips sit above the bar on the Inbox root only.
  inboxRoot: boolean;
  referenceHomeBar?: boolean;
  scrollHidden?: boolean | undefined;
  actionsInList?: boolean | undefined;
  showFloatingCalendar?: boolean | undefined;
  floating?:
    | {
        accountEmail?: string | null;
        avatarUrl?: string | undefined;
        onSwitchAccount?: (() => void) | undefined;
        onOpenAccounts?: (() => void) | undefined;
        searchOpen: boolean;
        onBack?: (() => void) | undefined;
        onAskAi: () => void;
        onCompose: () => void;
        onOpenDrafts?: (() => void) | undefined;
      }
    | undefined;
  onMail: () => void;
  onCalendar: () => void;
  onSearch: () => void;
  onOpenFolders: () => void;
  onOpenSettings: () => void;
}

export function PhoneHomeBar(props: PhoneHomeBarProps) {
  if (props.referenceHomeBar !== undefined) {
    return (
      <PhoneHomeBarContent
        {...props}
        referenceHomeBar={props.referenceHomeBar}
      />
    );
  }
  return <PhoneHomeBarWithFlag {...props} />;
}

function PhoneHomeBarWithFlag(
  props: Omit<PhoneHomeBarProps, "referenceHomeBar">,
) {
  const referenceHomeBar = useReferencePhoneHomeBar();
  return <PhoneHomeBarContent {...props} referenceHomeBar={referenceHomeBar} />;
}

export function PhoneHomeActions({
  onBack,
  onAskAi,
  onCompose,
  onOpenDrafts,
  onOpenFolders,
  scrollHidden,
  inboxTop,
  title,
}: {
  onBack?: (() => void) | undefined;
  onAskAi?: (() => void) | undefined;
  onCompose: () => void;
  onOpenDrafts?: (() => void) | undefined;
  onOpenFolders: () => void;
  scrollHidden: boolean;
  inboxTop?: boolean;
  title?: string | undefined;
}) {
  const t = useT();
  const tabletPortrait = useMediaQuery(TOUCH_TABLET_PORTRAIT_QUERY);
  const house = useIsHouseSkin();
  const referenceProfile = useMailExperience()?.data?.profile === "reference";
  const showDraftsButton = Boolean(onOpenDrafts && !house && !referenceProfile);
  const AskAiIcon = tabletPortrait || !house ? IconSparkles : IconMessageCircle;
  const composeButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-mail-compose
      className="mail-floating-action size-11 rounded-full"
      aria-label={t("mail.navigation.compose")}
      onClick={onCompose}
    >
      <IconPencil aria-hidden="true" />
    </Button>
  );
  return (
    <div
      className="mail-floating-actions"
      data-mobile-chrome-hidden={scrollHidden ? "true" : "false"}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="mail-floating-action size-11 rounded-full"
        aria-label={t(
          onBack ? "mail.thread.backToInbox" : "mail.navigation.switchFolders",
        )}
        onClick={onBack ?? onOpenFolders}
      >
        {onBack ? (
          referenceProfile ? (
            <IconChevronLeft aria-hidden="true" className="size-5" />
          ) : (
            <IconArrowLeft aria-hidden="true" />
          )
        ) : (
          <IconMenu2 aria-hidden="true" />
        )}
      </Button>
      {inboxTop ? (
        <button
          type="button"
          className="mail-inbox-scroll-top"
          aria-label={t("mail.navigation.scrollToTop" /* i18n-key-ignore */, {
            defaultValue: "Scroll to top",
          })}
          disabled={scrollHidden}
          onClick={(event) => {
            const list = event.currentTarget
              .closest(".mail-workspace")
              ?.querySelector<HTMLElement>(
                '[data-mail-list-pane]:not([aria-hidden="true"], [data-under-compose]) :is(.mobile-inbox-list, .mail-density-list, .compiled-inbox-list):not([data-search-results])',
              );
            if (list) list.scrollTop = 0;
          }}
        >
          {title ? <span className="mail-floating-title">{title}</span> : null}
        </button>
      ) : title ? (
        <span className="mail-floating-title">{title}</span>
      ) : null}
      {onAskAi ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mail-floating-action size-11 rounded-full"
          aria-label={t("mail.askAi.title")}
          onClick={onAskAi}
        >
          <AskAiIcon aria-hidden="true" />
        </Button>
      ) : null}
      {showDraftsButton ? (
        <div className="mail-floating-action-group">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mail-floating-action size-11 rounded-full"
            aria-label={t("mail.workspace.draftsTitle")}
            onClick={onOpenDrafts}
          >
            <IconFilePencil aria-hidden="true" />
          </Button>
          {composeButton}
        </div>
      ) : (
        composeButton
      )}
    </div>
  );
}

function PhoneHomeBarContent({
  destination,
  visible,
  inboxRoot,
  referenceHomeBar,
  scrollHidden,
  actionsInList,
  showFloatingCalendar,
  floating,
  onMail,
  onCalendar,
  onSearch,
  onOpenFolders,
  onOpenSettings,
}: Omit<PhoneHomeBarProps, "referenceHomeBar"> & {
  referenceHomeBar: boolean;
}) {
  const calendarLab = useMailLab("calendar");
  const house = useIsHouseSkin();
  const referenceProfile = useMailExperience()?.data?.profile === "reference";
  const t = useT();
  const phone = usePhoneShell();
  const nativeMobile = useIsNativeMobileApp();
  const active = visible && (Boolean(floating) || (phone && referenceHomeBar));
  const hidden = useScrollHidden(active && !floating);
  const ownMobileChromeHidden = useMobileScrollChromeHidden({
    active:
      active &&
      Boolean(floating) &&
      phone &&
      !floating?.searchOpen &&
      scrollHidden === undefined,
  });
  const mobileChromeHidden = floating
    ? (scrollHidden ?? ownMobileChromeHidden)
    : false;
  if (!active) return null;

  const tabClass =
    "mail-phone-home-tab flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[11px] leading-none text-muted-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground";

  const tabLabelClass = floating ? "max-w-full truncate px-1" : "sr-only";
  const calendarIcon =
    referenceProfile && !house && floating ? (
      <svg
        aria-hidden="true"
        className="size-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M8 3.5v4m8-4v4M4 9h16m-10 7 4-3" />
      </svg>
    ) : (
      <IconCalendar aria-hidden="true" className="size-5" />
    );

  return (
    <>
      {floating && !actionsInList ? (
        <PhoneHomeActions
          {...floating}
          onAskAi={nativeMobile ? undefined : floating.onAskAi}
          onOpenFolders={onOpenFolders}
          scrollHidden={mobileChromeHidden}
          inboxTop={
            phone && inboxRoot && !floating.searchOpen && !floating.onBack
          }
          title={
            house && !floating.onBack ? t("mail.navigation.mail") : undefined
          }
        />
      ) : null}
      <nav
        aria-label={t("mail.navigation.main")}
        className={floating ? "mail-floating-nav" : "mail-phone-home-bar"}
        data-phone-home-bar
        data-search-open={floating?.searchOpen || undefined}
        data-hidden={hidden ? "true" : "false"}
        data-mobile-chrome-hidden={
          floating ? (mobileChromeHidden ? "true" : "false") : undefined
        }
        data-inbox-root={inboxRoot ? "true" : "false"}
      >
        <div className="mail-phone-home-pill" role="group">
          <Button
            variant="ghost"
            type="button"
            className={tabClass}
            aria-current={
              destination === "mail" && !floating?.searchOpen
                ? "page"
                : undefined
            }
            onClick={onMail}
          >
            {referenceProfile &&
            Boolean(floating) &&
            destination === "mail" &&
            !floating?.searchOpen ? (
              <IconMailFilled aria-hidden="true" className="size-5" />
            ) : (
              <IconMail aria-hidden="true" className="size-5" />
            )}
            <span className={tabLabelClass}>{t("mail.navigation.mail")}</span>
          </Button>
          {floating && !showFloatingCalendar ? null : calendarLab ? (
            <Button
              variant="ghost"
              type="button"
              className={tabClass}
              aria-current={destination === "calendar" ? "page" : undefined}
              onClick={onCalendar}
            >
              {calendarIcon}
              <span className="sr-only">{t("mail.navigation.calendar")}</span>
            </Button>
          ) : (
            <Button asChild variant="ghost" className={tabClass}>
              <a href={calendarAppHref()}>
                {calendarIcon}
                <span className="sr-only">{t("mail.navigation.calendar")}</span>
              </a>
            </Button>
          )}
          <Button
            variant="ghost"
            type="button"
            className={tabClass}
            aria-current={floating?.searchOpen ? "page" : undefined}
            onClick={onSearch}
          >
            {referenceProfile && !house && floating?.searchOpen ? (
              <svg
                aria-hidden="true"
                className="size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              >
                <circle cx="10.5" cy="10.5" r="6" />
                <circle
                  cx="10.5"
                  cy="10.5"
                  r="3.5"
                  fill="currentColor"
                  stroke="none"
                />
                <path d="m15 15 4 4" />
              </svg>
            ) : (
              <IconSearch aria-hidden="true" className="size-5" />
            )}
            <span className={tabLabelClass}>{t("mail.navigation.search")}</span>
          </Button>
        </div>
        {floating?.onSwitchAccount || floating?.onOpenAccounts ? (
          <Button
            variant="ghost"
            type="button"
            aria-label={t("mail.workspace.switchAccount")}
            aria-haspopup={floating.onOpenAccounts ? "dialog" : undefined}
            className="mail-phone-home-avatar size-11 shrink-0 rounded-full p-0"
            onClick={floating.onSwitchAccount ?? floating.onOpenAccounts}
          >
            <MailAccountAvatar
              email={floating.accountEmail}
              imageUrl={floating.avatarUrl}
              preferProfileInitial
            />
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                type="button"
                aria-label={t("mail.navigation.you")}
                title={t("mail.navigation.you")}
                className="mail-phone-home-avatar size-11 shrink-0 rounded-full p-0"
              >
                {floating ? (
                  <MailAccountAvatar
                    email={floating.accountEmail}
                    imageUrl={floating.avatarUrl}
                    preferProfileInitial
                  />
                ) : (
                  <IconUser aria-hidden="true" className="size-5" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="min-w-44">
              <DropdownMenuItem className="min-h-11" onSelect={onOpenFolders}>
                <IconMenu2 aria-hidden="true" className="size-4" />
                {t("mail.navigation.switchFolders")}
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11" onSelect={onOpenSettings}>
                <IconSettings aria-hidden="true" className="size-4" />
                {t("mail.context.settings")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </nav>
    </>
  );
}

// Lives in the inbox toolbar; the workspace owns Ask AI state and listens.
export function PhoneAskAiPill() {
  const t = useT();
  const nativeMobile = useIsNativeMobileApp();
  if (nativeMobile) return null;
  return (
    <Button
      variant="ghost"
      type="button"
      className="mail-phone-ask-ai min-h-11 shrink-0 items-center gap-1 rounded-full border border-border px-3 text-sm"
      onClick={() => window.dispatchEvent(new Event(PHONE_ASK_AI_EVENT))}
    >
      <IconMessageCircle aria-hidden="true" className="size-4" />
      <span className="sr-only">{t("mail.askAi.title")}</span>
    </Button>
  );
}

export function PhoneAskAiIconButton() {
  const t = useT();
  const nativeMobile = useIsNativeMobileApp();
  if (nativeMobile) return null;
  return (
    <Button
      variant="ghost"
      type="button"
      aria-label={t("mail.askAi.title")}
      title={t("mail.askAi.title")}
      className="mail-phone-ask-ai--compact shrink-0 text-muted-foreground hover:text-foreground"
      onClick={() => window.dispatchEvent(new Event(PHONE_ASK_AI_EVENT))}
    >
      <IconMessageCircle aria-hidden="true" className="size-4" />
    </Button>
  );
}
