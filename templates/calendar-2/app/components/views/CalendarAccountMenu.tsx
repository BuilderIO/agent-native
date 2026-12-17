import {
  AccountNavigation,
  AccountIdentity,
} from "@agent-native/toolkit/app/house/account-navigation";
import { useT } from "@agent-native/core/client/i18n";
import { signOut } from "@agent-native/core/client/sign-out";
import { sonnerToast } from "@/components/ui/sonner";
import { IconCheck, IconPlus, IconUser } from "@tabler/icons-react";

import { useIsHouseSkin } from "@/components/house/kit";
import { CALENDAR_SHORTCUT_DISPLAY_CATALOG } from "@/components/shortcuts/shortcut-catalog";
import {
  Avatar as DefaultAvatar,
  AvatarFallback as DefaultFallback,
  AvatarImage as DefaultImage,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

import { houseToolbarMenu, defaultToolbarMenu } from "./CalendarToolbarMenu";

export function calendarShortcutLabel(
  id: "commandMenu" | "goToSettings" | "createEvent",
): string {
  const definition = CALENDAR_SHORTCUT_DISPLAY_CATALOG.find(
    (shortcut) => shortcut.id === id,
  );
  if (!definition) {
    throw new Error(`Missing display shortcut for ${id}.`);
  }
  return definition.shortcut;
}

/**
 * Menu rows render a shortcut as separate key parts joined by a space: the
 * source builds these badges with `parts.join(" ")`, so a modifier and its key
 * are one space apart ("⌘ K") while a bare key stays on its own ("C").
 */
function menuShortcutLabel(
  id: "commandMenu" | "goToSettings" | "createEvent",
): string {
  return calendarShortcutLabel(id).replace(/^([⌘⇧⌥⌃]+)(.+)$/u, "$1 $2");
}

export function accountInitial(...candidates: string[]): string {
  const source = candidates.map((value) => value.trim()).find(Boolean) ?? "";
  const [first] = Array.from(source);
  return first ? first.toLocaleUpperCase() : "";
}

export interface CalendarAccountMenuProps {
  profileName: string;
  profileEmail: string;
  profileImageUrl: string | null;
  onOpenProfileSettings: () => void;
  onOpenCommandMenu: () => void;
  onOpenSettings: () => void;
  onOpenPrint?: (() => void) | undefined;
  onOpenTimeInsights?: (() => void) | undefined;
  onPrefetchSettings?: (() => void) | undefined;
  onOpenCalendarAccounts: () => void;
  onAddCalendarAccount?: (() => void) | undefined;
  /** Connected calendar accounts beyond the signed-in profile, listed under it in the submenu. */
  connectedAccounts?: readonly { id: string; label: string }[] | undefined;
  /** Class on the avatar trigger; the toolbar and the sidebar footer style it differently. */
  triggerClassName: string;
  /** Where the menu opens relative to the trigger. */
  side?: "top" | "bottom";
  /** Shown beside the avatar inside the trigger (the sidebar footer row). */
  showLabel?: boolean;
}

/** The account menu shared by the toolbar avatar and the phone sidebar footer. */
export function CalendarAccountMenu({
  profileName,
  profileEmail,
  profileImageUrl,
  onOpenProfileSettings,
  onOpenCommandMenu,
  onOpenSettings,
  onOpenPrint,
  onOpenTimeInsights,
  onPrefetchSettings,
  onOpenCalendarAccounts,
  onAddCalendarAccount,
  connectedAccounts,
  triggerClassName,
  side = "bottom",
  showLabel = false,
}: CalendarAccountMenuProps) {
  const t = useT();
  const isHouse = useIsHouseSkin();
  const Menu = isHouse ? houseToolbarMenu : defaultToolbarMenu;
  const profileInitial = accountInitial(profileName, profileEmail);
  const label =
    profileName ||
    profileEmail ||
    t("calendarStudio.settings.navigation.profile");
  const accountName =
    profileName && profileEmail && profileName !== profileEmail
      ? profileName + " " + profileEmail
      : label;
  function renderAvatar(
    initial: string,
    image: string | null,
    position: "trigger" | "current" | "connected",
  ) {
    return (
      <DefaultAvatar
        className={
          position === "trigger" ? "calendar-account-avatar h-6 w-6" : "h-5 w-5"
        }
        aria-hidden="true"
      >
        {image ? <DefaultImage src={image} /> : null}
        <DefaultFallback>
          {initial || (position !== "connected" && <IconUser size={14} />)}
        </DefaultFallback>
      </DefaultAvatar>
    );
  }
  const identity = (showEmail: boolean) => (
    <span className="flex min-w-0 flex-col">
      <span className="truncate">{label}</span>
      {showEmail && profileEmail ? (
        <span className="truncate text-xs text-muted-foreground">
          {profileEmail}
        </span>
      ) : null}
    </span>
  );
  return (
    <Menu.Root
      onOpenChange={(open) => {
        if (open) onPrefetchSettings?.();
      }}
    >
      {isHouse ? (
        <AccountNavigation
          className="calendar-profile-nav"
          navigationLabel={t("calendarStudio.commandGroups.accounts")}
          triggerClassName={triggerClassName}
          label={label}
          image={profileImageUrl}
        />
      ) : (
        <Menu.Trigger>
          <Button
            className={triggerClassName}
            type="button"
            variant="ghost"
            size={showLabel ? "sm" : "icon-sm"}
            aria-label={label}
          >
            {renderAvatar(profileInitial, profileImageUrl, "trigger")}
            {showLabel ? <span className="truncate">{label}</span> : null}
          </Button>
        </Menu.Trigger>
      )}
      {/* Source: the account avatar menu container sets `min-width: 220px`; the
 shared dropdown default renders it 192px wide. */}
      <Menu.Popup
        side={side}
        {...(isHouse
          ? {
              align: "start" as const,
              sideOffset: 6,
              collisionPadding: 12,
              "aria-label": t("calendarStudio.commandGroups.accounts"),
              className: "calendar-toolbar-profile-popup",
            }
          : {
              align: "end" as const,
              sideOffset: 8,
              className: "min-w-[220px]",
            })}
      >
        {/* Design's two labels are a single profile action in Calendar. */}
        {isHouse && (
          <>
            <Menu.Item
              className="calendar-account-menu-profile"
              aria-label={accountName}
              onSelect={() => onOpenProfileSettings()}
            >
              <AccountIdentity
                caption={t("calendarStudio.signedInAs")}
                address={profileEmail || label}
              />
            </Menu.Item>
            <Menu.Separator />
          </>
        )}
        <Menu.Group>
          {!isHouse && (
            <Menu.Item onSelect={() => onOpenProfileSettings()}>
              {identity(Boolean(profileName && profileName !== profileEmail))}
            </Menu.Item>
          )}
          <Menu.Item
            trailing={
              <Menu.Shortcut>{menuShortcutLabel("commandMenu")}</Menu.Shortcut>
            }
            onSelect={() => onOpenCommandMenu()}
          >
            {t("calendarStudio.commandMenuEllipsis")}
          </Menu.Item>
          <Menu.Item
            trailing={
              <Menu.Shortcut>{menuShortcutLabel("goToSettings")}</Menu.Shortcut>
            }
            onSelect={() => onOpenSettings()}
          >
            {t("calendarStudio.settingsMenu")}
          </Menu.Item>
          {onOpenPrint ? (
            <Menu.Item onSelect={onOpenPrint}>
              {t("calendarStudio.print")}
            </Menu.Item>
          ) : null}
          {onOpenTimeInsights ? (
            <Menu.Item onSelect={onOpenTimeInsights}>
              {t("calendarStudio.insights.title")}
            </Menu.Item>
          ) : null}
          <Menu.Item onSelect={() => onOpenCalendarAccounts()}>
            {t("calendarStudio.manageCalendarAccounts")}
          </Menu.Item>
          {/* Source: the signed-in accounts live inside a submenu item whose label is
 the section name, with the current account checked as its first row and
 "Add another account" as its last row (62a734…js:61742-61800). Team-QA rows 73
 and 176 flagged our inline section label and stray add row as deltas. */}
          <Menu.Sub>
            <Menu.SubTrigger>
              {t("calendarStudio.commandGroups.accounts")}
            </Menu.SubTrigger>
            <Menu.SubPopup>
              <Menu.Item
                className="calendar-account-menu-current"
                aria-current="true"
                aria-label={isHouse ? accountName : undefined}
                leading={
                  isHouse ? (
                    <IconCheck aria-hidden="true" />
                  ) : (
                    renderAvatar(profileInitial, profileImageUrl, "current")
                  )
                }
                trailing={
                  isHouse ? undefined : (
                    <IconCheck
                      aria-hidden="true"
                      className="ms-auto shrink-0"
                      size={16}
                    />
                  )
                }
              >
                {isHouse ? (
                  <span className="truncate">{profileEmail || label}</span>
                ) : (
                  identity(true)
                )}
              </Menu.Item>
              {(connectedAccounts ?? [])
                .filter(
                  (account) =>
                    account.label.toLowerCase() !== profileEmail.toLowerCase(),
                )
                .map((account) => (
                  <Menu.Item
                    key={account.id}
                    className="calendar-account-menu-connected"
                    leading={
                      isHouse
                        ? undefined
                        : renderAvatar(
                            accountInitial(account.label),
                            null,
                            "connected",
                          )
                    }
                    onSelect={() => onOpenCalendarAccounts()}
                  >
                    <span className="truncate">{account.label}</span>
                  </Menu.Item>
                ))}
              {onAddCalendarAccount ? (
                <>
                  {isHouse && <Menu.Separator />}
                  <Menu.Item
                    leading={
                      isHouse ? undefined : (
                        <IconPlus aria-hidden="true" size={16} />
                      )
                    }
                    onSelect={() => onAddCalendarAccount()}
                  >
                    {t("calendarStudio.addAnotherAccount")}
                  </Menu.Item>
                </>
              ) : null}
            </Menu.SubPopup>
          </Menu.Sub>
        </Menu.Group>
        {isHouse && <Menu.Separator />}
        <Menu.Item
          onSelect={() =>
            void signOut().catch(() =>
              sonnerToast.error(t("agentChat.auth.logOutFailed")),
            )
          }
        >
          {t("agentChat.auth.logOut")}
        </Menu.Item>
      </Menu.Popup>
    </Menu.Root>
  );
}
