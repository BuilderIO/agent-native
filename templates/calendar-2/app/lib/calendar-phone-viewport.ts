export const calendarTabletWidthShell: boolean = true;

const phoneWidthQuery = "(max-width: 700px)";
const mobilePortraitWidthQuery = "(max-width: 768px)";
const touchMobilePortraitQuery = "(max-width: 768px) and (pointer: coarse)";
const wideTouchPaneQuery =
  "(min-width: 701px) and (max-width: 1100px) and (orientation: landscape) and (pointer: coarse)";
const wideTouchPortraitQuery =
  "(min-width: 701px) and (max-width: 1100px) and (orientation: portrait) and (pointer: coarse)";
export const calendarTabletWidthQuery =
  "(min-width: 701px) and (max-width: 960px) and (pointer: fine)";

const portraitTabletEditorQuery =
  "(min-width: 769px) and (max-width: 1100px) and (orientation: portrait) and (pointer: coarse)";

export function isCalendarPortraitTabletEditorViewport() {
  return window.matchMedia(portraitTabletEditorQuery).matches;
}

const portraitPhoneQuery = "(max-width: 700px) and (orientation: portrait)";

export function isCalendarPortraitPhoneViewport() {
  return window.matchMedia(portraitPhoneQuery).matches;
}

const compactWelcomeChecklistQuery =
  "(min-width: 701px) and (max-width: 1439px)";

export function isCalendarCompactWelcomeChecklistViewport() {
  return window.matchMedia(compactWelcomeChecklistQuery).matches;
}

const calendarViewportQueries = [
  compactWelcomeChecklistQuery,
  portraitTabletEditorQuery,
  portraitPhoneQuery,
  phoneWidthQuery,
  mobilePortraitWidthQuery,
  touchMobilePortraitQuery,
  wideTouchPaneQuery,
  wideTouchPortraitQuery,
  calendarTabletWidthQuery,
];

export function isCalendarPhoneWidthViewport() {
  return window.matchMedia(phoneWidthQuery).matches;
}

export function isCalendarWideTouchPaneViewport() {
  return window.matchMedia(wideTouchPaneQuery).matches;
}

export function isCalendarTabletShellViewport() {
  return (
    window.matchMedia(wideTouchPortraitQuery).matches ||
    (calendarTabletWidthShell &&
      window.matchMedia(calendarTabletWidthQuery).matches)
  );
}

export function isCalendarPhoneViewport() {
  return (
    window.matchMedia(phoneWidthQuery).matches ||
    isCalendarWideTouchPaneViewport() ||
    isCalendarTabletShellViewport()
  );
}

export function isCalendarMobilePortraitViewport() {
  return (
    window.matchMedia(mobilePortraitWidthQuery).matches ||
    isCalendarWideTouchPaneViewport() ||
    isCalendarTabletShellViewport()
  );
}

export function isCalendarTouchMobilePortraitViewport() {
  return (
    window.matchMedia(touchMobilePortraitQuery).matches ||
    isCalendarWideTouchPaneViewport() ||
    isCalendarTabletShellViewport()
  );
}

export function subscribeCalendarViewport(onChange: () => void) {
  const mediaQueries = calendarViewportQueries.map((query) =>
    window.matchMedia(query),
  );
  for (const media of mediaQueries) media.addEventListener("change", onChange);
  return () => {
    for (const media of mediaQueries)
      media.removeEventListener("change", onChange);
  };
}

export function isReferenceTabletShell(): boolean {
  return false;
}
