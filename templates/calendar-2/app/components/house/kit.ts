import {
  housePartProps,
  useHouseAppRoot,
  useHousePart,
  useHousePortalSurface,
  useIsHouseSkin,
  type HousePart,
  type HouseSurfaceKind,
} from "@agent-native/toolkit/app/house";

export { housePartProps, useHousePart, useIsHouseSkin };

export const CALENDAR_HOUSE_APP_ID = "calendar-2";
export const CALENDAR_HOUSE_THEME = "calendar";

export function useCalendarHouseRoot(): Record<string, string> {
  const root = useHouseAppRoot(CALENDAR_HOUSE_APP_ID, CALENDAR_HOUSE_THEME);
  const part = useHousePart("shell.root");
  return { ...root, ...part };
}

export function useCalendarHouseSurface(
  kind: HouseSurfaceKind,
  part: HousePart,
): Record<string, string> {
  const surface = useHousePortalSurface(
    kind,
    CALENDAR_HOUSE_APP_ID,
    CALENDAR_HOUSE_THEME,
  );
  const partProps = useHousePart(part);
  return { ...surface, ...partProps };
}
