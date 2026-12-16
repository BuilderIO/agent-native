import { useIsHouseSkin } from "@agent-native/toolkit/app/house";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import { useMailExperience } from "../experience/MailExperienceProvider";

export const FLOATING_MAIL_SHELL_QUERY =
  "(pointer: coarse) and (max-width: 1280px)";
export const PHONE_VIEWPORT_QUERY = "(max-width: 767px)";
export const TOUCH_TABLET_PORTRAIT_QUERY =
  "(pointer: coarse) and (min-width: 768px) and (max-width: 1199px) and (orientation: portrait)";
export const DUO_VIEWPORT_QUERY = "(min-width: 768px) and (max-width: 1199px)";
export const DUO_TOUCH_QUERY =
  "(pointer: coarse) and (min-width: 768px) and (max-width: 1280px)";
const WIDE_TABLET_TOUCH_QUERY =
  "(1280px < width < 1366px) and (pointer: coarse)";
const DOCKED_CONTACT_QUERY =
  "(min-width: 820px) and (max-width: 1023px) and (pointer: fine)";
export const DESKTOP_VIEWPORT_QUERY = "(min-width: 1200px)";
export const COMPACT_OR_DUO_VIEWPORT_QUERY = "(max-width: 1199px)";

const serverSnapshot = () => false;

export function useMediaQuery(query: string): boolean {
  const media = useMemo(
    () =>
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(query)
        : null,
    [query],
  );
  const subscribe = useCallback(
    (onChange: () => void) => {
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    [media],
  );
  const snapshot = useCallback(() => media?.matches ?? false, [media]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

export function usePhoneViewportQuery(): boolean {
  return useMediaQuery(PHONE_VIEWPORT_QUERY);
}

export function useOriginalDuoCompose(): boolean {
  const tablet = useMediaQuery(
    `${DUO_TOUCH_QUERY}, ${WIDE_TABLET_TOUCH_QUERY}`,
  );
  const isHouse = useIsHouseSkin();
  return tablet && !isHouse;
}

export function useDuoViewport(): boolean {
  return useMediaQuery(DUO_VIEWPORT_QUERY);
}

export function useCompactOrDuoViewport(): boolean {
  return useMediaQuery(COMPACT_OR_DUO_VIEWPORT_QUERY);
}

export function useDockedContactPanel(): boolean {
  const fits = useMediaQuery(DOCKED_CONTACT_QUERY);
  const isHouse = useIsHouseSkin();
  const experience = useMailExperience();
  const original = experience?.data
    ? experience.data.values["mail-2.native-workspace"] === false
    : experience?.isError === false;
  return fits && !isHouse && original;
}

export function useDesktopViewport(): boolean {
  return useMediaQuery(DESKTOP_VIEWPORT_QUERY);
}

export function useFloatingMailShell(referenceHomeBar: boolean): boolean {
  const touchViewport = useMediaQuery(FLOATING_MAIL_SHELL_QUERY);
  const wideTablet = useMediaQuery(WIDE_TABLET_TOUCH_QUERY);
  const isHouse = useIsHouseSkin();
  return (touchViewport || (wideTablet && !isHouse)) && !referenceHomeBar;
}
