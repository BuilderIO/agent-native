import {
  housePartProps,
  housePortalSurfaceProps,
  type HousePart,
} from "@agent-native/toolkit/app/house";
import { useDesignSystem } from "@agent-native/toolkit/design-system/context";
import type { ComponentType, ReactNode } from "react";

import { MailDialogs, MailInspector, MailMain, MailOnboarding } from "./parts";

export const MAIL_HOUSE_APP_ID = "mail-2";
export const MAIL_HOUSE_THEME = "mail";

export type MailHousePartName =
  | "MailMain"
  | "MailInspector"
  | "MailDialogs"
  | "MailOnboarding";

export type MailHouseSurface =
  | "dialog"
  | "alert"
  | "menu"
  | "popover"
  | "tooltip"
  | "select"
  | "sheet"
  | "command";

const MAIL_HOUSE_SURFACE_PARTS: Partial<Record<MailHouseSurface, HousePart>> = {
  dialog: "dialog.surface",
  alert: "dialog.surface",
  menu: "menu.surface",
  select: "menu.surface",
  popover: "popover.surface",
};

export function useMailHouse(): boolean {
  return useDesignSystem()?.name === "house";
}

export function useMailHouseRoot(region: string) {
  return useMailHouse()
    ? { "data-house-mail": region, "data-app-theme": MAIL_HOUSE_THEME }
    : {};
}

export function mailHouseSurfaceProps(
  isHouse: boolean,
  surface: MailHouseSurface,
): Record<string, string> {
  if (!isHouse) return {};
  const part = MAIL_HOUSE_SURFACE_PARTS[surface];
  return {
    "data-house-mail": "surface",
    "data-house-mail-surface": surface,
    "data-app-theme": MAIL_HOUSE_THEME,
    ...(part
      ? {
          ...housePortalSurfaceProps(
            MAIL_HOUSE_APP_ID,
            true,
            surface,
            MAIL_HOUSE_THEME,
          ),
          ...housePartProps(true, part),
        }
      : {}),
  };
}

export function useMailHouseSurface(surface: MailHouseSurface) {
  return mailHouseSurfaceProps(useMailHouse(), surface);
}

export function mailHouseButtonProps(
  isHouse: boolean,
  variant: string | null | undefined,
): Record<string, string> {
  if (!isHouse) return {};
  const control: HousePart | undefined =
    variant === "outline" || variant === "secondary"
      ? "control.secondary"
      : variant === undefined || variant === null || variant === "default"
        ? "control.primary"
        : undefined;
  return {
    "data-variant":
      variant === "outline" || variant === "outline-destructive"
        ? "outline"
        : variant === "secondary"
          ? "soft"
          : variant === "ghost" ||
              variant === "ghost-inset" ||
              variant === "link"
            ? "ghost"
            : "solid",
    "data-color":
      variant === "destructive" || variant === "outline-destructive"
        ? "danger"
        : variant === "ghost" ||
            variant === "ghost-inset" ||
            variant === "secondary"
          ? "gray"
          : "accent",
    ...(control ? housePartProps(true, control) : {}),
  };
}

export function useMailHouseButton(variant: string | null | undefined) {
  return mailHouseButtonProps(useMailHouse(), variant);
}

const MAIL_HOUSE_PARTS: Record<
  MailHousePartName,
  ComponentType<{ children: ReactNode }>
> = { MailMain, MailInspector, MailDialogs, MailOnboarding };

export function MailHousePart({
  name,
  children,
}: {
  name: MailHousePartName;
  children: ReactNode;
}) {
  const Part = MAIL_HOUSE_PARTS[name];
  return useMailHouse() ? <Part>{children}</Part> : <>{children}</>;
}
